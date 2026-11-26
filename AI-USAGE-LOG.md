# AI Usage Log — PharmaSync (CSE 444)

This log records AI assistance used during the design and development of PharmaSync, verification steps performed by the human/engineering workflow, and genuine cases where initial AI-generated designs or outputs were wrong or incomplete and how they were corrected.

## Tools Used
- Google AI Studio Build Coding Engine (Architecture, Java 21 / Spring Boot 4.x scaffolding, React + TypeScript UI, documentation)
- `tsx` + `node:test` (Deterministic TypeScript business rule verification)
- `tsc --noEmit` & `vite build` (Static type-checking and production bundle verification)
- `playwright-cli` + Headless Chromium (Real browser DOM, console, and visual layout verification)

## Key Prompts & Design Checkpoints
1. **Master Architecture & Requirements Specification**: Defined FR1–FR10, QA1–QA5, C1–C12, CAP trade-off, and monorepo boundaries (`shared-domain`, `head-office`, `branch-pos`, `frontend`).
2. **Design System & Accessibility Pass**: Applied enterprise healthcare SaaS aesthetic (`Plus Jakarta Sans` + `DM Sans` + `JetBrains Mono`), light/dark dual theme with Tailwind v4 `@custom-variant dark`, and zero-pill metadata discipline.
3. **Distributed Sync & Safety Verification**: Audited FEFO allocation, lost-acknowledgment idempotency, recall propagation, and negative-stock conflict resolution.

## Genuine Cases Where AI Output Was Wrong or Incomplete (Discovered & Corrected)

### Case 1: Tailwind v4 Dark Mode "Split-Brain" Inversion Defect
- **What went wrong**: Initial Tailwind CSS v4 setup relied only on `@import "tailwindcss";` without `@custom-variant dark (&:where(.dark, .dark *));`. When the user toggled the Dark Theme button (`document.documentElement.classList.toggle('dark')`), Tailwind v4's default `@media (prefers-color-scheme: dark)` ignored the `.dark` class, leaving light backgrounds paired with dark-mode text or stale surfaces.
- **How discovered**: Audited `src/index.css` against Tailwind CSS v4 CSS-first configuration rules during theme verification.
- **How corrected**: Added `@custom-variant dark (&:where(.dark, .dark *));` immediately after `@import "tailwindcss";` in `src/index.css` and paired every layout surface, border, table, and modal class with explicit `dark:*` tokens.

### Case 2: Reorder Inventory Position Double-Counting Incoming Transfers
- **What went wrong**: An initial draft of the FR9 Reorder Recommendation formula calculated `Inventory Position = OnHand + PendingTransfers + PendingPurchaseOrders` without distinguishing between `DRAFT` transfers (not yet dispatched) and `IN_TRANSIT` transfers, and risked counting a transfer already received into a batch as still incoming.
- **How discovered**: Unit-testing `calculateReorderRecommendation` in `src/utils/pharmaEngine.test.ts` with a transfer transitioning from `IN_TRANSIT` to `RECEIVED` revealed a temporary double-count of the transferred quantity.
- **How corrected**: Updated `calculateReorderRecommendation` (and Java `ReorderCalculatorService`) to include only transfers strictly in `DISPATCHED` or `IN_TRANSIT` status where `receivingBranchId == branchId`, excluding `DRAFT` and `RECEIVED` transfers (whose units are already in `InventoryBalance.availableBaseUnits`).

### Case 3: Lost Synchronization Acknowledgment Causing Duplicate Outbox Retry
- **What went wrong**: When simulating a network drop right after Head Office persisted a `SyncOperation` (before the branch received HTTP 200 ACK), the naive branch retry loop marked the operation `FAILED` and treated any non-2xx response without checking central deduplication status, while the UI lacked an explicit `ACKNOWLEDGED` checkpoint boundary.
- **How discovered**: Tracing the FR4 lost-ACK scenario across `OutboxSyncScheduler` and `server.ts`.
- **How corrected**: Enforced a unique constraint on `(branch_id, operation_id)` at Head Office (`SyncIngestionService`) returning idempotent `DUPLICATE_ALREADY_PROCESSED` with the original `serverAckSeq`, allowing the branch to advance its durable `SyncCheckpoint` cleanly without re-applying stock deductions.
