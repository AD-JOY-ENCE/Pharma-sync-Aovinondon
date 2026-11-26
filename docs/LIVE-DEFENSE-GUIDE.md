# PharmaSync — 15-Minute Live Defense Guide (C12)

## Agenda & Timing
1. **0:00–2:30 — Architecture Overview**: Walk through `docs/diagrams/ARCHITECTURE-DIAGRAMS.md` (C4 Container & Deployment: PostgreSQL Head Office + 3 independent file-based H2 Branch POS nodes).
2. **2:30–4:30 — ADR-01 & ADR-02 Walkthrough**: Explain the CAP theorem AP choice for 72h offline branch continuity and why immutable Outbox commands (`UNIQUE(branch_id, operation_id)`) beat row-level overwrites.
3. **4:30–7:00 — Design Patterns in Java**: Show `FefoBatchPickingStrategy` (Strategy), `PackComposite` (Composite), `BatchStatus` (State), `OutboxSyncScheduler` (Command), and `BarcodeScannerAdapter` (Adapter).
4. **7:00–9:30 — Live Offline Sale & Recall Safety Demo**:
   - Open Branch 1 Sync Center -> Disconnect Branch 1.
   - Complete an Rx-only checkout in Branch 1 POS (demonstrate Rx validation blocking checkout when incomplete, FEFO batch selection, printable receipt, and Outbox queue increment).
5. **9:30–12:00 — Reconnection, Convergence & Conflict Resolution**:
   - Reconnect Branch 1 -> Watch queued operation upload idempotently -> Inspect Head Office Sync Monitor & Conflict Resolution (Outdated Price, Negative Stock Task, Post-Recall Sale).
6. **12:00–14:00 — Quality Attribute Evidence & Honest Reporting**: Present `docs/evidence/EVIDENCE-REPORT.md` and `/qa-status`.
7. **14:00–15:00 — Live Instructor Change Request Readiness**: Show clean modular boundaries (`shared-domain`, `pharmaEngine.ts`, ArchUnit) ready for rapid modification.
