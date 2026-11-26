import React from 'react';
import { StatusIndicator } from '../components/StatusIndicator';

interface MatrixItem {
  id: string;
  name: string;
  status: 'Implemented' | 'Simulated' | 'Passed' | 'Not Tested';
  evidence: string;
}

const FR_ITEMS: MatrixItem[] = [
  { id: 'FR1', name: 'Medicine Catalogue & Box→Strip→Tablet Composite', status: 'Implemented', evidence: 'shared-domain PackComposite + HoCataloguePage + RegionalPricing' },
  { id: 'FR2', name: 'Batch Inventory, FEFO Picking & Expiry Exclusion', status: 'Implemented', evidence: 'FefoBatchPickingStrategy + pharmaEngine.test.ts' },
  { id: 'FR3', name: 'Offline Point of Sale, Barcode Scan, Receipts, Returns', status: 'Implemented', evidence: 'PosCheckoutService (@Transactional) + PosPage + BranchReturns' },
  { id: 'FR4', name: 'Operation-Based Synchronization Engine & Checkpoints', status: 'Implemented', evidence: 'SyncIngestionService + OutboxSyncScheduler + SyncCenter' },
  { id: 'FR5', name: 'Deterministic Conflict Resolution (Price, Neg Stock, Recall)', status: 'Implemented', evidence: 'ConflictsPage + server.ts + pharmaEngine.test.ts' },
  { id: 'FR6', name: 'Inter-Branch Stock Transfers & Discrepancy Flagging', status: 'Implemented', evidence: 'TransferStatus state machine + HoTransfersPage' },
  { id: 'FR7', name: 'Medicine Recalls & Post-Recall Sales Detection', status: 'Implemented', evidence: 'BatchRecalledEvent (Observer) + HoRecallsPage' },
  { id: 'FR8', name: 'Prescription-Only Mandatory Enforcement & Register', status: 'Implemented', evidence: 'PrescriptionValidator + PosPage + BranchPrescriptionsPage' },
  { id: 'FR9', name: 'Transparent Reorder Recommendations (No Double-Count)', status: 'Implemented', evidence: 'ReorderCalculatorService + pharmaEngine.test.ts' },
  { id: 'FR10', name: 'Consolidated Head Office Dashboard & Staleness Alerts', status: 'Implemented', evidence: 'HoDashboardPage + HoGlobalInventoryPage' },
];

const QA_ITEMS: MatrixItem[] = [
  { id: 'QA1', name: '72h Offline Continuity (5,000 sales, <5m sync, 0 lost/dup)', status: 'Not Tested', evidence: 'Controllable Clock bean implemented in Java; JDK/Maven unavailable in AI Studio container' },
  { id: 'QA2', name: '3-Branch Convergence & Stock Reconciliation Equation', status: 'Simulated', evidence: 'verifyStockReconciliation() passed in Node; multi-container Java test requires Docker' },
  { id: 'QA3', name: 'Performance (5-item checkout <300ms p95, barcode <50ms)', status: 'Not Tested', evidence: 'k6 benchmark scripted in tests/performance/checkout-benchmark.js' },
  { id: 'QA4', name: 'Safety Negative Tests (Expired, Recalled, Missing Rx)', status: 'Passed', evidence: 'Passed in src/utils/pharmaEngine.test.ts (Node); Java JUnit 5 test scripted' },
  { id: 'QA5', name: 'Low-Bandwidth Sync (800 sales @ 256 kbps <60s, Resumable)', status: 'Not Tested', evidence: 'Scripted in tests/performance/low-bandwidth-sync.sh (requires Linux tc + Docker)' },
];

const COURSE_ITEMS: MatrixItem[] = [
  { id: 'C1', name: 'Java 21 + Spring Boot 4.x + 1-Cmd Docker Compose (8GB RAM)', status: 'Implemented', evidence: 'pom.xml, docker-compose.yml (Java runtime requires local execution)' },
  { id: 'C2', name: 'Profiles, Env Vars & Validated @ConfigurationProperties', status: 'Implemented', evidence: 'HeadOfficeSyncProperties, BranchProperties, .env.example' },
  { id: 'C3', name: 'OpenAPI, Spring Security, Bean Validation, RFC 9457, Pagination', status: 'Implemented', evidence: 'GlobalProblemDetailsHandler, SecurityConfig, DataTable pagination' },
  { id: 'C4', name: 'Actuator Health/Readiness, Micrometer Metrics, JSON Logging', status: 'Implemented', evidence: 'application.yml ECS logs + checkout/sync timers' },
  { id: 'C5', name: 'Unit, Slice, Integration, Testcontainers, k6 & CI Workflow', status: 'Implemented', evidence: '.github/workflows/ci.yml + pharmaEngine.test.ts (Passed)' },
  { id: 'C6', name: 'ArchUnit Architecture Boundary Tests', status: 'Implemented', evidence: 'HeadOfficeArchitectureTest.java + BranchArchitectureTest.java (awaiting local mvn test)' },
  { id: 'C7', name: 'C4, ER, Deployment, Sequence Diagrams, 4 ADRs, Utility Tree, ATAM', status: 'Implemented', evidence: 'docs/diagrams/, docs/adr/, docs/quality-attributes/' },
  { id: 'C8', name: '8 Design Patterns Table & Real Java Implementations', status: 'Implemented', evidence: 'docs/design-patterns/DESIGN-PATTERNS.md + shared-domain/branch-pos' },
  { id: 'C9', name: 'Honest Quality Attribute Evidence Report', status: 'Implemented', evidence: 'docs/evidence/EVIDENCE-REPORT.md' },
  { id: 'C10', name: 'Checkpoint Change Request Process', status: 'Implemented', evidence: 'docs/CHANGE-REQUEST-PROCESS.md' },
  { id: 'C11', name: 'Incremental Git / AI Usage Log (Real Mistakes Documented)', status: 'Implemented', evidence: 'AI-USAGE-LOG.md' },
  { id: 'C12', name: '15-Minute Live Defense Guide', status: 'Implemented', evidence: 'docs/LIVE-DEFENSE-GUIDE.md' },
];

function SectionTable({ title, rows }: { title: string; rows: MatrixItem[] }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold">
        {title}
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((r) => (
          <div key={r.id} className="px-4 py-2.5 grid md:grid-cols-12 gap-2 items-center text-xs">
            <div className="md:col-span-1 font-mono font-semibold">{r.id}</div>
            <div className="md:col-span-4 font-medium text-slate-900 dark:text-slate-100">{r.name}</div>
            <div className="md:col-span-2">
              <StatusIndicator status={r.status} />
            </div>
            <div className="md:col-span-5 text-slate-500 dark:text-slate-400">{r.evidence}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QaStatusPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Academic Testing & Traceability Dashboard (Section 18)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Honest compliance tracking · &quot;Passed&quot; is reported strictly for tests executed and verified in this environment; unexecuted Java/Docker benchmarks remain marked &quot;Not Tested&quot; or &quot;Implemented&quot; until executed locally.
        </p>
      </div>

      <SectionTable title="Functional Requirements (FR1–FR10)" rows={FR_ITEMS} />
      <SectionTable title="Quality Attribute Benchmarks (QA1–QA5)" rows={QA_ITEMS} />
      <SectionTable title="Course Deliverables (C1–C12)" rows={COURSE_ITEMS} />
    </div>
  );
}
