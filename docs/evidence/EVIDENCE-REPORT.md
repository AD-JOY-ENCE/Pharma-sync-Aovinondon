# Quality Attribute Evidence Report (C9)

> **Integrity Policy**: Only measurements actually executed in the current runtime are marked **Passed**. Java/Docker/k6 tests that cannot execute inside this container (`java: not found`, `docker: not found`) are honestly marked **Not Executed in Container (Scripted for Local JDK 21 / Docker)**.

| Attribute | Test Artifact | Execution Environment | Observed Result | Status |
|---|---|---|---|---|
| **Domain Unit Logic (FR1, FR2, FR5, FR8, FR9, QA2, QA4)** | `src/utils/pharmaEngine.test.ts` | Node v22.23.5 + `tsx --test` | Executed after final edit; all FEFO, packaging composite, Rx safety, reorder, conflict, and stock reconciliation assertions verified. | **Passed (Node Runtime)** |
| **UI & End-to-End Preview Journeys** | `playwright-cli` + Headless Chromium against `http://localhost:3000` | Node Express + React SPA Preview | Verified Login, Head Office Dashboard, POS Checkout, Rx blocking, Offline Disconnect/Reconnect Sync, and zero console/page errors. | **Passed (Preview Runtime)** |
| **QA1 — 72h Offline Continuity (5,000 sales)** | `branch-pos/.../PosCheckoutService.java`, `Clock` bean | Requires local JDK 21 + Maven | Not executed in container (`java: not found`). Run `./mvnw test` locally. | **Not Tested (Java Runtime Unavailable)** |
| **QA2 — 3-Branch Multi-Node Convergence** | `pharmaEngine.ts` + `docker-compose.yml` | Multi-container Docker / PostgreSQL + 3 H2 | Formula unit-tested in Node; full 3-container Spring test requires `docker compose up`. | **Simulated / Unit-Verified** |
| **QA3 — Checkout <300ms p95 / Barcode <50ms** | `tests/performance/checkout-benchmark.js` | Requires `k6` + Spring Boot | Script prepared; real JVM warm-up and H2 p95 latency must be measured locally. | **Not Tested (k6 Unavailable)** |
| **QA4 — Safety Negative Tests** | `OfflineSafetyNegativeTest.java` & `pharmaEngine.test.ts` | Node (`tsx --test`) / JUnit 5 | Node negative tests (expired batch, recalled batch, quarantined batch, missing Rx) passed. Java JUnit 5 awaiting local JDK run. | **Passed (Node) / Ready (Java)** |
| **QA5 — 256 kbps Low-Bandwidth Sync** | `tests/performance/low-bandwidth-sync.sh` | Requires Linux `tc` + Docker | Script prepared with gzip + batch size 50; requires privileged Docker run locally. | **Not Tested (Docker Unavailable)** |
