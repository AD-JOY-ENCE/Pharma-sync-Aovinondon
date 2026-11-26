# Quality Attribute Utility Tree & Mini-ATAM Analysis (C7)

## Quality Attribute Utility Tree (8 Concrete Scenarios)

| Quality Attribute | Refinement | Scenario ID & Concrete Specification | Priority (Business / Technical) |
|---|---|---|---|
| **Availability / Offline Continuity** | Uninterrupted POS | **QA1-S1**: Branch loses WAN connectivity for 72 simulated hours; 5,000 sales complete locally and sync within 5 minutes of reconnection with 0 lost/duplicated sales. | (High, High) |
| **Consistency / Convergence** | Partition Reconciliation | **QA2-S1**: Across 3 branches executing random disconnects, sales, receipts, transfers, and recalls, post-sync stock equals `Opening + Receipts - Sales + Returns + NetTransfers +/- Adjustments`. | (High, High) |
| **Performance** | Checkout Latency | **QA3-S1**: 5-item mixed-unit POS checkout completes in `< 300 ms` at p95 under 10 concurrent virtual users. | (High, Medium) |
| **Performance** | Barcode Lookup | **QA3-S2**: USB keyboard scanner barcode lookup returns medicine + eligible FEFO stock in `< 50 ms`. | (High, Low) |
| **Safety** | Expired & Recalled Exclusion | **QA4-S1**: Checkout attempts for expired batches or locally known recalled batches are 100% rejected (`0` unsafe sales). | (High, High) |
| **Safety** | Prescription Enforcement | **QA4-S2**: Checkout attempts for Rx-only items lacking prescriber registration, patient name, or valid date are 100% rejected. | (High, High) |
| **Efficiency / Low Bandwidth** | Throttled Sync | **QA5-S1**: 800 queued sales sync over a 256 kbps throttled link within `60 seconds`, resuming cleanly after mid-transfer interruption without resending acknowledged ops. | (Medium, High) |
| **Modifiability & Security** | Boundary & RBAC Isolation | **C6-S1**: ArchUnit enforces zero compile-time coupling between `head-office` and `branch-pos`; unauthenticated/unauthorized role calls return HTTP 401/403. | (Medium, Medium) |

## Mini-ATAM: Sensitivity Points & Trade-Off Points

1. **Sensitivity Point 1 — Sync Batch Size (`pharmasync.branch.sync-batch-size`)**:
   - Increasing batch size reduces HTTP round-trip overhead at 256 kbps (helps QA5), but increases memory footprint and partial-failure blast radius if a connection drops mid-payload. Tuned to `50` operations per batch with HTTP gzip compression.
2. **Sensitivity Point 2 — Clock Skew on Official Recall Timestamp**:
   - Branch clocks may drift relative to Head Office. Post-recall sale detection compares Head Office `officialRecallAt` against operation creation timestamp while documenting clock-skew tolerance; recall enforcement at the branch begins deterministically as soon as the `BatchRecalledEvent` is persisted locally.
3. **Trade-Off Point 1 — Availability vs. Strong Consistency (ADR-01)**:
   - Choosing local H2 checkout availability trades away cross-branch instant stock locking. Concurrent offline consumption of shared inventory is resolved deterministically via `NegativeStockStrategy` (`StockCountTask` creation) rather than blocking patients at the counter.
4. **Trade-Off Point 2 — BCrypt Cost Factor (`12`) vs. Offline Login Latency**:
   - Higher BCrypt work factors strengthen offline credential hashes against brute force on stolen branch terminals, at ~250ms CPU cost per login (acceptable once per shift, never applied to per-sale API calls).
