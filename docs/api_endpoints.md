# API Contract — Smart Parking LLD

This document specifies the minimal HTTP API contracts for the entry and exit flows used in the low-level design. The contracts focus on inputs/outputs, error modes, side effects, idempotency, and concurrency considerations.

Authentication
- All endpoints are authenticated via API Gateway. Caller must present a valid bearer token. Gate hardware should authenticate as a machine/client and include `Gate-Id` header.

Common conventions
- Timestamps are ISO8601 strings in UTC.
- Monetary values are in rupees as `NUMERIC(10,2)` and exposed as numbers in JSON (e.g., 2.50).
- All endpoints are JSON over HTTPS.
- Idempotency: clients may send an `Idempotency-Key` header to make retries safe for entry and exit endpoints.

1) POST /api/entry
-------------------
Purpose: allocate a parking spot when a vehicle arrives and issue a ticket.

Request (200 / 201 request):

{
  "plate": "KA-01-AB-1234",      // optional if camera supplies
  "vehicle_type": "CAR",         // MOTORCYCLE | CAR | BUS
  "gate_id": "GATE-1",
  "gate_coords": { "x": 12.3, "y": 45.6 }, // optional, used for closest allocation
}

Response 200 (success):

{
  "ticket": "TKT-1609459200000-0001",
  "spot": { "id": 1234, "spot_code": "F2-045", "floor": 2 },
  "entry_time": "2025-11-05T10:00:00Z"
}

Errors / status codes:
- 400 Bad Request — validation failed (missing vehicle_type and plate).
- 401 Unauthorized — invalid token.
- 403 Forbidden — gate not recognized.
- 503 Service Unavailable — no spot available (client should show a deny/overflow UX).

Side effects and consistency:
- Redis: ZPOPMIN (or ZREM after lookup) from `available:<size>:<floor>` or `available:<size>`.
- DB: create or upsert `vehicle` record and insert `parking_transaction` within a DB transaction. Claim spot via `UPDATE parking_spot SET status='OCCUPIED' WHERE id=$1 AND status='AVAILABLE'` and check rowcount.
- WS/Kafka: publish `spot_assigned` event for UI/analytics.

Idempotency & retries:
- If the client provides `Idempotency-Key`, the server should ensure a retry with same key returns the same ticket if the initial request succeeded.
- If Redis pop succeeds but DB transaction fails, the server must push the spot back into Redis and return 500 so client may retry.

Concurrency notes:
- Use Redis atomic operations (ZPOPMIN) to reduce DB contention. Always perform a DB conditional update (CAS) to confirm the claim.

2) POST /api/exit
------------------
Purpose: record exit time, calculate fee, free the spot, and return the fee to the gate/UI.

Request:

{
  "ticket": "TKT-1609459200000-0001", // OR
  "plate": "KA-01-AB-1234",
  "gate_id": "GATE-1"
}

Response 200 (success):

{
  "ticket": "TKT-1609459200000-0001",
  "fee_rupees": 12.50,
  "exit_time": "2025-11-05T12:15:00Z"
}

Errors / status codes:
- 400 Bad Request — invalid payload (must include ticket or plate).
- 401/403 — auth/gate problems.
- 404 Not Found — ticket not found or already exited.
- 409 Conflict — concurrent modification detected (retry suggested).

Side effects and consistency:
- DB: select active `parking_transaction` for the ticket or latest for the plate, compute fee using `rate_plan` and `calculateFee()`. Within a DB transaction update `parking_transaction` (set `exit_time`, `fee_rupees`, `status='EXITED'`) and set `parking_spot.status='AVAILABLE'`.
- Redis: ZADD spot back into `available:<size>:<floor>` with appropriate score (distance) after DB commit.
- WS/Kafka: publish `spot_freed` event.

Idempotency & retries:
- If an exit request is retried (e.g., due to network), server should detect an already-exited transaction and return the recorded exit_time and fee. Use `Idempotency-Key` or detect by ticket.
- If DB commit succeeds but Redis update fails, ensure a background repair job reconciles Redis sets from DB state.

Concurrency notes:
- Ensure exit flow uses a DB transaction and checks the transaction `status='ACTIVE'` before updating to `EXITED` to avoid double-processing.

3) GET /api/availability (optional)
-----------------------------------
Purpose: quickly return counts per size/floor for UI dashboards.

Response:

{
  "available": {
    "MOTORCYCLE": { "total": 10, "floors": { "1": 3, "2": 7 } },
    "CAR": { "total": 56, "floors": { "1": 20, "2": 36 } }
  },
  "updated_at": "2025-11-05T12:00:00Z"
}

Implementation note: this endpoint should read from a Redis summary hash for low latency; fall back to DB count if Redis is unavailable.

Events / Webhooks
- Event names: `spot_assigned`, `spot_freed`, `transaction_updated`. Publish to Kafka or internal event bus. Payloads should include `spot_id`, `ticket`, `vehicle_id`, `timestamp`.

Operational notes
- Metrics: instrument allocation success, allocation latency, DB cas failures, Redis pop failures, and exit fee calculation times.
- Backfill/repair: provide a periodic reconciliation job that scans `parking_spot`/`parking_transaction` in DB and reconstructs Redis `available:*` sets.

Examples & quick flow
- Entry success: ZPOPMIN -> DB claim (UPDATE ... WHERE status='AVAILABLE') -> INSERT transaction -> COMMIT -> publish -> respond 200.
- Exit success: SELECT tx with status='ACTIVE' -> calculate fee -> BEGIN -> UPDATE transaction (exit_time, fee_rupees, status='EXITED') -> UPDATE spot status to 'AVAILABLE' -> COMMIT -> ZADD -> publish -> respond 200.

Security
- Validate gate identity and rate-limit requests. Sanitize license plate inputs. Do not expose internal IDs in public logs.

Compatibility and backwards-compatibility
- The API uses rupee monetary values. If you migrate from cents, convert values at the DB/migration layer; keep legacy columns during migration window if necessary.

Appendix: sample error JSON

{
  "error": {
    "code": "NO_SPOT_AVAILABLE",
    "message": "No compatible spot available for vehicle type CAR"
  }
}
