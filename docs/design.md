# Design Document - Smart Parking Lot (LLD)

## Summary
This design implements a backend that:
- Automatically assigns parking spots by vehicle size and optionally by closeness.
- Records entry/exit times and calculates fees.
- Maintains real-time availability via Redis and WebSockets.
- Handles concurrency via Redis atomic ops + DB compare-and-set and transactions.

## Components
- API Gateway: handles auth, rate-limiting, routing.
- App Servers: core business logic (spot allocation, transactions).
- Redis: available spot sorted sets, counters, optional locks.
- PostgreSQL: persistent data for spots, vehicles, transactions, rate plans.
- Kafka: event streaming for analytics/audit (optional).
- WebSocket/SSE: real-time updates to UI.

## Allocation approaches
1. **Fast allocation (capacity-focused)**: Redis LIST per size/floor, LPOP to get any available spot quickly.
2. **Closest allocation (distance-aware)**: Redis ZSET per size/floor keyed by distance; ZPOPMIN to get nearest spot.

## Concurrency & Safety
- Always perform DB conditional updates: `UPDATE ... WHERE status='AVAILABLE'` to claim.
- Use Redis atomic pops to reduce DB contention.
- On DB failures, push spot back into Redis to avoid leaks.
- Use small retry/backoff on contention; limit retries to avoid hotspots.

## Fee Calculation
- Rates configurable via `rate_plan` table.
- Charge = base_fee + ceil((duration - base_minutes)/60) * per_hour_rate
- Charge = base_fee_rupees + ceil((duration - base_minutes)/60) * per_hour_rupees
- All monetary values stored in rupees (NUMERIC with 2 decimal places).

## Monitoring & Testing
- Prometheus metrics and structured logs.
- CI integration tests using Testcontainers for Postgres & Redis.
- Load test with concurrent gate events (k6/locust).
