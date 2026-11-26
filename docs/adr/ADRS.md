# Architecture Decision Records (ADRs) — PharmaSync (C7)

## ADR-01: CAP Theorem Trade-Off — Availability & Partition Tolerance (AP) at Branches with Eventual Convergence
- **Context**: Pharmacy branches operate in regions with intermittent internet outages up to 72 hours. Blocking counter sales during a partition halts patient access to essential medicines.
- **Options Considered**:
  1. Strong global consistency (CP): Require central Head Office lock before dispensing.
  2. Branch availability (AP) with operation-based eventual convergence.
- **Decision**: Choose **Option 2 (AP during partitions, eventual convergence)**. Branches execute sales autonomously against local file-based H2 state and reconcile asynchronously via deterministic conflict resolution.
- **Consequences & Safety Limitations**:
  - **Positive**: Zero counter downtime during network cuts; local checkout p95 latency stays independent of WAN latency.
  - **Limitation**: Two branches or an inter-branch transfer + sale may momentarily diverge, or a branch disconnected prior to a recall cannot know about the recall until its next sync. Mitigated via mandatory post-recall sales flagging (FR7) and automatic stock-count tasks on negative reconciled balances (FR5).
- **Evidence Status**: Verified in TypeScript unit tests (`pharmaEngine.test.ts`) and preview simulation; Java multi-node Testcontainers convergence test scripted in `tests/synchronization/` awaiting local JDK execution.

## ADR-02: Operation-Based Outbox Synchronization with Idempotent Checkpoints vs. Row-Level Overwrites
- **Context**: Naive "last-writer-wins" table row replication silently destroys concurrent branch sales and cannot preserve historical sale prices or audit discrepancies.
- **Options Considered**:
  1. Periodic full-row snapshot replication (UPSERT inventory rows).
  2. Transactional Outbox + Immutable `SyncOperationEnvelope` with `UNIQUE(branch_id, operation_id)` and logical clocks.
- **Decision**: Choose **Option 2**. Every local sale, return, receipt, adjustment, and transfer emits an immutable operation written inside the same `@Transactional` boundary as the business mutation.
- **Consequences**: Lost-ACK network drops are replay-safe because Head Office deduplicates by `(branch_id, operation_id)` and returns the original `serverAckSequence`.
- **Evidence Status**: Implemented in Java (`SyncIngestionService`, `OutboxSyncScheduler`) and live in Preview Runtime (`server.ts`); verified via Playwright Sync Center & Lost-ACK replay tests.

## ADR-03: Embedded File-Based H2 vs. In-Memory H2 or Shared Remote Database for Branch POS
- **Context**: Branch counter data (sales, Rx records, un-synced outbox operations) must survive abrupt machine restarts or power loss during 72-hour offline windows.
- **Options Considered**:
  1. H2 in-memory (`jdbc:h2:mem:...`) — loses all un-synced sales on restart.
  2. Branch connecting directly to central PostgreSQL — breaks offline continuity.
  3. Embedded file-based H2 (`jdbc:h2:file:...`) per branch container/workstation.
- **Decision**: Choose **Option 3 (Embedded file-based H2)** with Flyway schema migrations and Docker named volumes (`branch1_h2`, `branch2_h2`, `branch3_h2`).
- **Consequences**: Zero external DB process per branch workstation, durable persistence across restarts, constrained to single-process access (`AUTO_SERVER=FALSE`).
- **Evidence Status**: Configured in `branch-pos/src/main/resources/application.yml` and `docker-compose.yml`.

## ADR-04: Dual-Layer Safety Enforcement (Backend FEFO & Rx Validation) vs. Frontend-Only Checks
- **Context**: Expired batches, recalled batches, and unverified Rx-only drugs pose severe patient safety hazards (QA4).
- **Options Considered**:
  1. Disable expired/recalled rows only in the React POS UI.
  2. Enforce `FefoBatchPickingStrategy` and `PrescriptionValidator` in `shared-domain` invoked strictly on the backend inside `PosCheckoutService` and `server.ts`.
- **Decision**: Choose **Option 2**. UI filters guide cashiers, while the backend deterministically revalidates expiry against server/controllable `Clock`, batch status, and prescription metadata before committing.
- **Evidence Status**: Verified by `pharmaEngine.test.ts` negative tests and `OfflineSafetyNegativeTest.java`.
