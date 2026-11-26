# PharmaSync — Master Project Specification Reference

- **Project Name**: PharmaSync
- **Full Title**: PharmaSync — Offline-First Inventory and Point of Sale for Pharmacy Chains
- **Course**: CSE 444 — Software Architecture and Design Patterns
- **Tagline**: Connected Pharmacy Management. Even When Offline.

## Core Functional Requirements (FR1–FR10)
- **FR1 — Medicine Catalogue**: Generic/brand name, strength, dosage form, manufacturer, category, barcode, SKU, Rx-only flag, active status, regional price lists, and Box -> Strip -> Tablet packaging hierarchy with configurable unit conversions stored in base units (tablets).
- **FR2 — Batch Inventory & Expiry Management**: Batch-tracked inventory with FEFO picking, multi-batch split allocation, strict exclusion of Expired/Recalled/Quarantined batches on backend checkout, 90-day expiry report, and batch state lifecycle (`ACTIVE`, `QUARANTINED`, `RECALLED`, `EXPIRED`).
- **FR3 — Offline Point of Sale**: Search, barcode scan, USB keyboard scanner input, category filter, cart, unit selection, FEFO allocation, discounts, decimal-safe BigDecimal/integer-cents math, atomic local transaction (sale + inventory deduction + Rx + sync outbox), idempotency keys preventing double checkout, 72-hour offline continuity.
- **FR4 — Synchronization Engine**: Operation-based sync (no blind row overwrites) with persistent outbox, idempotent central processing, unique deduplication constraints, durable acknowledgment checkpoints, exponential backoff, resumable batching, logical clock ordering, and central-to-branch catalogue/price/recall propagation.
- **FR5 — Deterministic Conflict Resolution**: Outdated price (preserve sale & amount paid, record price variance & audit), Negative stock after sync (do not discard valid ops, flag negative balance, auto-create StockCountTask, block new sales), Offline recall (preserve pre-sync sales, block future sales, flag post-recall-time sales).
- **FR6 — Stock Transfers**: `DRAFT -> DISPATCHED -> IN_TRANSIT -> RECEIVED`, in-transit preservation, duplicate dispatch/receipt prevention, discrepancy flagging when received != dispatched.
- **FR7 — Medicine Recalls**: Batch recall with reason & official timestamp, branch persistence, open-cart revalidation, sync acknowledgment, post-recall sales report, clock-skew documentation.
- **FR8 — Prescription-Only Sales**: Mandatory prescriber registration number, patient name, prescription date; checkout blocked if missing/invalid; searchable prescription register; PII omitted from logs.
- **FR9 — Reorder Recommendations**: `Reorder Point = Avg Daily Sales (30d) * Lead Time + Safety Stock`; `Suggested Qty = max(0, Reorder Point - Inventory Position)` without double-counting incoming stock.
- **FR10 — Head Office Dashboard**: Consolidated stock by product/batch/branch, last sync timestamp per branch, pending outbox ops, 90-day expiring stock value, stale-data warnings for disconnected branches.

## Quality Attributes (QA1–QA5)
- **QA1 — Offline Continuity**: 72 simulated offline hours, 5,000 sales, sync < 5 min, 0 lost/duplicated sales.
- **QA2 — Convergence**: 3 branches, randomized network cuts + mixed ops -> exact convergence matching `Opening + Receipts - Sales + Returns + NetTransfers +/- Adjustments`.
- **QA3 — Performance**: 5-item checkout < 300ms p95; barcode lookup < 50ms.
- **QA4 — Safety**: 0 expired sales, 0 post-sync recalled sales, 0 Rx-only sales without Rx record.
- **QA5 — Low Bandwidth Sync**: 800 sales @ 256 kbps synced < 60s, resumable without resending acknowledged ops.

## Course Requirements (C1–C12)
- C1: Java 21 LTS, Spring Boot 4.x, Maven multi-module, 1-command Docker Compose (8 GB RAM).
- C2: Profiles, env vars, `@ConfigurationProperties` + validation, `.env.example`, no committed secrets.
- C3: OpenAPI (springdoc), Spring Security, Bean Validation, RFC 9457 Problem Details, pagination, HTTP codes.
- C4: Actuator health/readiness, Micrometer metrics, JSON logging, Trace IDs.
- C5: JUnit 5, slice tests, integration tests, Testcontainers, QA scripts, CI workflow.
- C6: ArchUnit architecture boundary tests.
- C7: C4 Context/Container/Component, ER, Deployment, Sequence diagrams + >=4 ADRs + Utility tree (>=8 scenarios) + Mini-ATAM.
- C8: Design pattern table (Command, Strategy, State, Composite, Observer, Repository, Unit of Work, Adapter).
- C9: Honest Evidence Report per QA.
- C10: Checkpoint Change Request documented process.
- C11: Process evidence & AI Usage Log (including >=2 genuine AI errors discovered & fixed).
- C12: 15-minute live defense guide.
