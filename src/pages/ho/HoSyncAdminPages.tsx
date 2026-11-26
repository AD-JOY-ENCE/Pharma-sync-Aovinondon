import React, { useState } from 'react';
import { DataTable } from '../../components/DataTable';
import { StatusIndicator } from '../../components/StatusIndicator';
import { apiClient } from '../../services/apiClient';
import type { PreviewDatabaseState } from '../../utils/seedData';
import type { RoleType } from '../../types/pharma';

export function HoSyncMonitorPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);

  const runDemoAction = async (label: string, fn: () => Promise<unknown>) => {
    setFeedback(null);
    try {
      await fn();
      setFeedback(`Completed: ${label}`);
      onRefresh();
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Action failed');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Synchronization Monitor & Demo Controls</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR4 · Operation-based idempotent outbox monitoring · Clearly labeled simulated network controls
        </p>
      </div>

      {/* Simulated Scenario Control Panel */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Simulated Distributed Scenario Controls (Preview Environment)
          </div>
          {feedback && (
            <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
              {feedback}
            </span>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {data.branches.map((br) => (
            <div
              key={br.id}
              className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">{br.code} · {br.name}</span>
                <StatusIndicator status={br.connectionState} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    runDemoAction(`Disconnected ${br.code}`, () =>
                      apiClient.setBranchConnection(br.id, 'OFFLINE')
                    )
                  }
                  className="px-2 py-1 text-[11px] border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950"
                >
                  Disconnect {br.code}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runDemoAction(`Reconnected & Synced ${br.code}`, () =>
                      apiClient.syncBranch(br.id, false)
                    )
                  }
                  className="px-2 py-1 text-[11px] bg-emerald-700 text-white rounded hover:bg-emerald-800"
                >
                  Reconnect & Sync
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runDemoAction(`Simulated offline sale at ${br.code}`, () =>
                      apiClient.simulateOfflineSale(br.id, 'STANDARD_OFFLINE')
                    )
                  }
                  className="px-2 py-1 text-[11px] border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  + Offline Sale
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runDemoAction(`Simulated Outdated-Price Sale at ${br.code}`, () =>
                      apiClient.simulateOfflineSale(br.id, 'OUTDATED_PRICE')
                    )
                  }
                  className="px-2 py-1 text-[11px] border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded"
                >
                  + Outdated Price
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runDemoAction(`Simulated Lost-ACK Sync at ${br.code}`, () =>
                      apiClient.syncBranch(br.id, true)
                    )
                  }
                  className="px-2 py-1 text-[11px] border border-slate-300 dark:border-slate-700 rounded"
                >
                  Interrupt Sync (Lost ACK)
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Outbox & Central Operations Tables */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Pending Branch Outbox Operations ({data.outbox.filter((o) => o.status !== 'ACKNOWLEDGED').length})</h2>
        <DataTable
          rows={data.outbox}
          rowKey={(o) => o.operationId}
          columns={[
            { key: 'id', header: 'Operation ID', render: (o) => <span className="font-mono text-xs">{o.operationId}</span> },
            { key: 'br', header: 'Branch', render: (o) => <span className="font-mono text-xs">{o.branchId}</span> },
            { key: 'type', header: 'Command Type', render: (o) => <span className="font-mono text-xs">{o.operationType}</span> },
            { key: 'clk', header: 'Logical Clock', align: 'right', render: (o) => <span className="font-mono text-xs">{o.logicalClock}</span> },
            { key: 'ret', header: 'Retries', align: 'right', render: (o) => <span className="font-mono text-xs">{o.retryCount}</span> },
            { key: 'st', header: 'Status', render: (o) => <StatusIndicator status={o.status} /> },
          ]}
        />
      </div>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Central Acknowledged Operations Log</h2>
        <DataTable
          rows={data.centralOperations}
          rowKey={(o) => `${o.branchId}-${o.operationId}`}
          columns={[
            { key: 'seq', header: 'Server Ack Seq', render: (o) => <span className="font-mono text-xs">#{o.serverAckSequence ?? '—'}</span> },
            { key: 'id', header: 'Operation ID', render: (o) => <span className="font-mono text-xs">{o.operationId}</span> },
            { key: 'br', header: 'Branch', render: (o) => <span className="font-mono text-xs">{o.branchId}</span> },
            { key: 'type', header: 'Command Type', render: (o) => <span className="font-mono text-xs">{o.operationType}</span> },
            { key: 'ent', header: 'Entity', render: (o) => <span className="font-mono text-xs">{o.entityId}</span> },
            { key: 'st', header: 'Status', render: (o) => <StatusIndicator status={o.status} /> },
          ]}
        />
      </div>
    </div>
  );
}

export function HoConflictsPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Deterministic Conflict Resolution</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          FR5 · Outdated Price Variance · Negative Stock Count Tasks · Offline Post-Recall Sales · Transfer Discrepancies
        </p>
      </div>
      <DataTable
        rows={data.conflicts}
        rowKey={(c) => c.id}
        columns={[
          { key: 'id', header: 'Conflict', render: (c) => <span className="font-mono text-xs">{c.id}</span> },
          { key: 'br', header: 'Branch', render: (c) => <span className="font-mono text-xs">{c.branchId}</span> },
          { key: 'tp', header: 'Type & Strategy', render: (c) => <div><div className="text-xs font-medium">{c.conflictType}</div><div className="text-[11px] font-mono text-slate-500">{c.resolutionStrategy}</div></div> },
          { key: 'dt', header: 'Audit Detail', render: (c) => <span className="text-xs">{c.detail}</span> },
          { key: 'st', header: 'State', render: (c) => <StatusIndicator status={c.resolved ? 'RESOLVED' : 'OPEN'} /> },
          {
            key: 'act',
            header: 'Action',
            render: (c) =>
              !c.resolved ? (
                <button
                  type="button"
                  onClick={async () => { await apiClient.resolveConflict(c.id); onRefresh(); }}
                  className="px-2.5 py-1 text-xs bg-emerald-700 text-white rounded"
                >
                  Mark Reviewed
                </button>
              ) : (
                <span className="text-xs text-slate-400">Archived</span>
              ),
          },
        ]}
      />
    </div>
  );
}

export function HoAuditLogsPage({ data }: { data: PreviewDatabaseState }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Immutable Audit Trail</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Security, stock transitions, recalls, conflicts, and sync checkpoints (patient PII excluded from logs)
        </p>
      </div>
      <DataTable
        rows={data.auditLogs}
        rowKey={(a) => a.id}
        searchPlaceholder="Search actor, action, or summary..."
        searchPredicate={(a, q) =>
          a.actorName.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q)
        }
        columns={[
          { key: 'ts', header: 'Timestamp', render: (a) => <span className="font-mono text-xs">{new Date(a.createdAt).toLocaleString()}</span> },
          { key: 'act', header: 'Actor', render: (a) => <span className="text-xs font-medium">{a.actorName}</span> },
          { key: 'br', header: 'Scope', render: (a) => <span className="font-mono text-xs">{a.branchId ?? 'HEAD_OFFICE'}</span> },
          { key: 'op', header: 'Action', render: (a) => <span className="font-mono text-xs">{a.action}</span> },
          { key: 'sum', header: 'Summary', render: (a) => <span className="text-xs">{a.summary}</span> },
        ]}
      />
    </div>
  );
}

export function HoUsersPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<RoleType>('PHARMACIST_CASHIER');
  const [branchId, setBranchId] = useState('BR-001');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiClient.createUser({
      username,
      fullName,
      role,
      branchId: role === 'SUPER_ADMIN' || role === 'HEAD_OFFICE_MANAGER' ? null : branchId,
    });
    setUsername('');
    setFullName('');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">User & Role Management (RBAC)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Super Admin, Head Office Manager, Branch Manager, and Pharmacist / Cashier accounts
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 grid sm:grid-cols-5 gap-3 items-end"
      >
        <input
          required
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <input
          required
          placeholder="Full Name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as RoleType)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950"
        >
          <option value="PHARMACIST_CASHIER">PHARMACIST_CASHIER</option>
          <option value="BRANCH_MANAGER">BRANCH_MANAGER</option>
          <option value="HEAD_OFFICE_MANAGER">HEAD_OFFICE_MANAGER</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
        </select>
        <select
          value={branchId}
          disabled={role === 'SUPER_ADMIN' || role === 'HEAD_OFFICE_MANAGER'}
          onChange={(e) => setBranchId(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 disabled:opacity-50"
        >
          {data.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded">
          Create Staff User
        </button>
      </form>

      <DataTable
        rows={data.users}
        rowKey={(u) => u.id}
        columns={[
          { key: 'un', header: 'Username', render: (u) => <span className="font-mono text-xs">@{u.username}</span> },
          { key: 'fn', header: 'Full Name', render: (u) => <span className="text-xs font-medium">{u.fullName}</span> },
          { key: 'rl', header: 'Role', render: (u) => <span className="font-mono text-xs">{u.role}</span> },
          { key: 'br', header: 'Assigned Branch', render: (u) => <span className="font-mono text-xs">{u.branchId ?? 'Chain-Wide'}</span> },
          { key: 'st', header: 'Status', render: (u) => <StatusIndicator status={u.active ? 'ACTIVE' : 'INACTIVE'} /> },
        ]}
      />
    </div>
  );
}

export function HoSettingsPage({
  data,
  onRefresh,
}: {
  data: PreviewDatabaseState;
  onRefresh: () => void;
}) {
  const [resetDone, setResetDone] = useState(false);

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold">Head Office System Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Environment-driven Spring Boot & Preview Runtime Configuration
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-slate-500">Central Catalogue Version</div>
            <div className="font-mono font-semibold text-sm mt-0.5">v{data.catalogueVersion}</div>
          </div>
          <div>
            <div className="text-slate-500">Business Date Clock</div>
            <div className="font-mono font-semibold text-sm mt-0.5">{data.businessDate}</div>
          </div>
          <div>
            <div className="text-slate-500">Production Backend Target</div>
            <div className="font-mono mt-0.5">Spring Boot 4.x · PostgreSQL 16</div>
          </div>
          <div>
            <div className="text-slate-500">Branch Persistence Target</div>
            <div className="font-mono mt-0.5">Embedded File-Based H2 (x3 Nodes)</div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100">Reset Preview Demo Dataset</div>
            <div className="text-slate-500">Restores all 3 branches, 52 medicines, and 120+ batches to initial deterministic seed</div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await apiClient.resetDemo();
              setResetDone(true);
              onRefresh();
            }}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            {resetDone ? 'Demo Reset Complete' : 'Reset Demo Data'}
          </button>
        </div>
      </div>
    </div>
  );
}
