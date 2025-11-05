# Smart Parking Lot - Low Level Design (LLD)
 
 This archive contains a full low-level design for a Smart Parking Lot backend, including:
 - Data model (Postgres schema)
 - Allocation algorithms (including distance/closest-spot allocation)
 - Compatibility matrix (vehicle -> spot size mapping)
 - Fee calculation logic and rate plan examples
 - Concurrency handling and Redis usage
 - API endpoints and sample Node.js pseudocode
 - Mermaid diagrams: entry & exit sequence diagrams, ER diagram, and system architecture diagram
 - Additional notes, indexes, and event schemas
 
 Files in this repo:
 - schema/parking.sql
 - docs/design.md
 - docs/compatibility_matrix.md
 - docs/closest_spot_algorithm.md
 - docs/api_endpoints.md
 - docs/RUNNING.md
 - diagrams/entry_sequence.mmd
 - diagrams/exit_sequence.mmd
 - diagrams/er_diagram.mmd
 - diagrams/system_architecture.mmd
 - diagrams/ER_Diagram.png
 - diagrams/Architecture Diagram.png
 - code/node_example_allocation.js
 - code/fee_calculator.js
 - code/test_fee_calc.js
 - README.md

 
 You can render the `.mmd` files with any Mermaid renderer or in VS Code (Mermaid Preview) to view diagrams.
 
 ## Run the example fee calculator (Node.js)
 
 This repository includes a small, standalone fee calculator and test harness to demonstrate the fee logic.
 
 1. Ensure Node.js is installed (v14+ recommended).
 2. From the repository root (Windows cmd.exe) run:
 
 ```
 node code\test_fee_calc.js
 ```
 
 This executes `code/fee_calculator.js` using sample `rate_plan` values. For additional run notes see `docs/RUNNING.md`.
 
 ## Monetary values
 
 Monetary values in the schema and code are stored in rupees using `NUMERIC(10,2)` (two decimal places). See `schema/parking.sql` and `code/fee_calculator.js` for field names and examples.
 - `code/fee_calculator.js` — fee calculator module (returns `feeRupees`).
 - `code/test_fee_calc.js` — example runner that formats and prints sample fees.
 - `docs/RUNNING.md` — minimal instructions for running examples locally.

## API documentation

The API contract for entry and exit flows is available at `docs/api_endpoints.md` — please refer to it for request/response shapes, error codes, idempotency and concurrency notes.

## Diagram previews

Architecture diagram (rendered):

![Architecture Diagram](diagrams/Architecture%20Diagram.png)

ER diagram (rendered):

![ER Diagram](diagrams/ER_Diagram.png)
 
 Notes:
 - The `diagrams/` directory contains Mermaid `.mmd` source files. Some files may include Markdown-style code fences — remove those fences or open the file in a Mermaid-aware preview (VS Code Mermaid Preview) to render correctly.
