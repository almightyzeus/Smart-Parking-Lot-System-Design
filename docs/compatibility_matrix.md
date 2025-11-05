# Compatibility Matrix: Vehicle Type -> Spot Size

This matrix shows which vehicle sizes can park in which spot sizes. The rules are conservative: a larger spot can accept a smaller vehicle if needed, but the allocation algorithm prefers the smallest compatible spot available.

| Vehicle Type | Compatible Spot Sizes (preferred order) |
|--------------|-----------------------------------------|
| MOTORCYCLE   | MOTORCYCLE, CAR, BUS                    |
| CAR          | CAR, BUS                                |
| BUS          | BUS                                     |

Notes:
- Preference ordering is important to reduce wasted space.
- For special spots (EV charging, handicapped), treat them as separate spot types with own compatibility rules.
