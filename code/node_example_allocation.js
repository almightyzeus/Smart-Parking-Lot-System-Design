// Pseudocode Node.js allocation (distance-aware, simplified)
// Note: This is illustrative and omits error handling, auth, and many production details.

const { Pool } = require('pg');
const Redis = require('ioredis');
const pool = new Pool();
const redis = new Redis();

async function assignClosestSpot(license_plate, vehicle_type, gate) {
  // upsert vehicle
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const vRes = await client.query(
      'INSERT INTO vehicle(license_plate,type) VALUES ($1,$2) ON CONFLICT (license_plate) DO UPDATE SET type=EXCLUDED.type RETURNING id',
      [license_plate, vehicle_type]
    );
    const vehicleId = vRes.rows[0].id;

    const sizes = compatibilityList(vehicle_type); // e.g., ['CAR','BUS']

    for (const size of sizes) {
      const floors = await getPreferredFloors(gate); // ordering of floors by proximity to gate
      for (const floor of floors) {
        const key = `available:${size}:${floor}`;
        // ZPOPMIN pops nearest spot atomically
        const popped = await redis.zpopmin(key, 1);
        if (!popped || popped.length === 0) continue;
        const spotId = popped[0][0];

        // Try claim in DB
        const upd = await client.query(
          `UPDATE parking_spot SET status='OCCUPIED', updated_at=now() WHERE id=$1 AND status='AVAILABLE' RETURNING id, floor_id, spot_code`,
          [spotId]
        );
        if (upd.rowCount === 0) {
          // someone else claimed the spot, try next
          continue;
        }

        // Create transaction
        const ticket = generateTicket();
        await client.query(
          `INSERT INTO parking_transaction(ticket_code, vehicle_id, spot_id, entry_time) VALUES ($1,$2,$3,now())`,
          [ticket, vehicleId, spotId]
        );
        await client.query('COMMIT');
        // publish event, websocket, etc.
        return { ticket, spot: upd.rows[0] };
      }
    }
    await client.query('ROLLBACK');
    return null; // no spots
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

function compatibilityList(vehicleType) {
  const map = {
    'MOTORCYCLE': ['MOTORCYCLE','CAR','BUS'],
    'CAR': ['CAR','BUS'],
    'BUS': ['BUS']
  };
  return map[vehicleType] || [];
}

function generateTicket() {
  return 'TKT-' + Date.now();
}
