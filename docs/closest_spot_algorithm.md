# Closest-Spot Allocation Algorithm (distance-aware)

## Overview
To allocate the *closest* compatible spot for an incoming vehicle, we use the gate/entry coordinates (x_gate,y_gate) and a spatial index of available spots. For fast, concurrent allocation we store available spots in Redis sorted sets where the score is the precomputed distance from the gate (or dynamic distance if multiple gates exist).

## Data structures
- PostgreSQL: parking_spot table with x_coord, y_coord and status.
- Redis:
  - `available:<spot_size>:<floor_id>` -> sorted set of `spotId` with score = distance_from_gate (meters)
  - `available:counts` -> hash of counts per size/floor for quick summaries

## Steps
1. When a vehicle approaches gate G (with coords xG,yG), determine vehicle type VT.
2. Choose compatibility sizes list (e.g., for CAR -> [CAR, BUS]).
3. For each size in compatibility list:
   a. Query Redis ZRANGEBYSCORE or ZPOPMIN on `available:<size>:<floor>` (or across floors) to get nearest spot(s).
   b. Attempt to claim the spot atomically in DB: `UPDATE parking_spot SET status='OCCUPIED' WHERE id=$1 AND status='AVAILABLE' RETURNING id`.
   c. If claim succeeds, remove from Redis (ZREM) and create parking_transaction in DB within same transaction.
   d. If claim fails (ROWCOUNT=0), the spot was taken — retry by fetching next candidate from Redis.
4. If no spot found across sizes/floors, respond `No spots available`.

## Redis usage patterns
- Populate `available:<size>:<floor>` with scores computed as Euclidean distance or Manhattan distance depending on layout.
- If many gates exist, maintain per-gate sorted sets computed with gate-specific distances; or compute distance at query time (costlier).
- Use ZPOPMIN for atomic pop of the smallest-score member, but remember ZPOPMIN pops the member (so ensure DB commit; on DB failure push back).

## Pseudocode (simplified)
```
function assignClosestSpot(vehicleType, gateCoords, preferredFloors=null):
  sizes = compatibility_list(vehicleType)
  for size in sizes:
    floors = preferredFloors or ALL_FLOORS_ORDERED_BY_PROXIMITY(gateCoords)
    for floor in floors:
      key = "available:" + size + ":" + floor
      // atomically pop the nearest spot id
      spotId = redis.zpopmin(key)  // returns (spotId, score) or null
      while spotId:
         if tryClaimInDB(spotId):
            createTransaction(spotId, vehicle)
            return spotId
         else:
            // someone else claimed — try next from redis
            spotId = redis.zpopmin(key)
  return null
```
