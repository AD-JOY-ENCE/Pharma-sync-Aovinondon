# PharmaSync — Project Status

**Last Updated**: 2026-11-26  
**Environment Notice**: Running inside Google AI Studio container (`node v22.23.5`, `java: not found`, `mvn: not found`, `docker: not found`).  
Therefore:
- **React + TypeScript + Express Preview Runtime**: Executed, unit-tested via `node:test`, built via `vite build`, and verified in headless Chromium via `playwright-cli`.
- **Java 21 + Spring Boot 4.x Maven Monorepo**: Complete source code, Flyway SQL migrations, Design Patterns, ArchUnit tests, JUnit 5 tests, Docker Compose, and CI workflows are generated and organized for local VS Code / Docker execution. Java compilation and Maven tests have **not** been executed in this container because JDK/Maven are absent.

## Phase Progress

| Phase | Scope | Status | Notes |
|---|---|---|---|
| **Phase 1** | Architecture, RTM, Monorepo Structure, Design System, Auth & RBAC, HO & Branch Dashboards | **Completed** | All layouts, theme switching, role-based navigation, and dashboards implemented |
| **Phase 2** | FR1 Medicine Catalogue, Packaging Composite, Regional Pricing, FR2 Batch/FEFO/Expiry | **Completed** | Pure FEFO & packaging logic unit-tested; full CRUD & expiry alerts wired |
| **Phase 3** | FR3 Offline POS, Barcode Scanner Input, Checkout Idempotency, FR8 Prescriptions, Receipts, Returns, Receiving, Stock Counts | **Completed** | Atomic local checkout, printable receipt modal, returns, receiving & counts live |
| **Phase 4** | FR4 Operation-Based Sync Engine, Outbox, Logical Clocks, Retry Backoff, FR5 Deterministic Conflict Resolution | **Completed** | Interactive Disconnect/Reconnect, Outbox replay, Lost-Ack handling, 3 Conflict Strategies |
| **Phase 5** | FR6 Stock Transfers, FR7 Recalls, FR9 Reorder Recommendations, FR10 Consolidated Reports | **Completed** | Multi-branch transfers with discrepancy flagging, recall propagation, reorder math |
| **Phase 6** | Spring Security, OpenAPI, RFC 9457, Actuator/Micrometer, ArchUnit, Design Patterns | **Completed (Source)** | Full Java implementations + ArchUnit tests; Spring runtime requires local JDK 21 |
| **Phase 7** | Unit Tests, QA1–QA5 Scripts, Docker Compose, GitHub Actions CI | **Completed (Preview Verified / Java Pending Local Run)** | Node unit tests & Playwright browser verification passed; Java/k6 tests ready for local run |
| **Phase 8** | C4 Diagrams, ER Diagram, Sequence Diagrams, 4 ADRs, Utility Tree, Mini-ATAM, Evidence Report, AI Log, Live Defense Guide | **Completed** | Full academic documentation suite in `/docs` |

## Limitations & Untested Features (Honest Disclosure)
1. **Java Compilation & Maven Test Execution**: Not executed in the Google AI Studio container because `java` and `mvn` binaries are not installed in this Linux sandbox. Run `./mvnw test` or `docker compose up --build` locally to execute JUnit 5, ArchUnit, and Testcontainers suites.
2. **Real 256 kbps Bandwidth Throttling (QA5) & 8 GB RAM Docker Footprint**: Requires local Docker Compose + Linux `tc` / Toxiproxy container execution (`tests/performance/low-bandwidth-sync.sh`).
3. **Preview Runtime Storage**: In the AI Studio preview on port 3000, the Node/Express API uses a persistent JSON file store (`./data/preview-runtime-state.json`) simulating separate Head Office and 3 Branch databases, clearly labeled with a Preview Runtime indicator. In production / Docker deployment, the React SPA connects directly to the Spring Boot 4.x REST APIs (Head Office on PostgreSQL, Branches on file-based H2).
