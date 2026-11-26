import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ThemeProvider } from './hooks/useTheme';
import { PortalLayout } from './layouts/PortalLayout';
import { apiClient } from './services/apiClient';
import { LoginPage } from './pages/LoginPage';
import { HoDashboardPage } from './pages/ho/HoDashboardPage';
import {
  HoBatchesPage,
  HoCataloguePage,
  HoExpiryPage,
  HoGlobalInventoryPage,
  HoPricingPage,
} from './pages/ho/HoInventoryPages';
import {
  HoBranchesPage,
  HoRecallsPage,
  HoReordersPage,
  HoReportsPage,
  HoTransfersPage,
} from './pages/ho/HoOperationsPages';
import {
  HoAuditLogsPage,
  HoConflictsPage,
  HoSettingsPage,
  HoSyncMonitorPage,
  HoUsersPage,
} from './pages/ho/HoSyncAdminPages';
import { BranchDashboardPage } from './pages/branch/BranchDashboardPage';
import { PosPage } from './pages/branch/PosPage';
import {
  BranchBatchesPage,
  BranchExpiryPage,
  BranchInventoryPage,
  BranchRecallsPage,
  BranchReceivingPage,
  BranchStockCountsPage,
} from './pages/branch/BranchInventoryPages';
import {
  BranchPrescriptionsPage,
  BranchReportsPage,
  BranchReturnsPage,
  BranchSalesHistoryPage,
  BranchSettingsPage,
  BranchSyncCenterPage,
  BranchTransfersPage,
} from './pages/branch/BranchOperationsPages';
import { QaStatusPage } from './pages/QaStatusPage';
import type { PreviewDatabaseState } from './utils/seedData';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5000,
      retry: 1,
    },
  },
});

function AuthenticatedShell({
  renderContent,
  hoOnly = false,
}: {
  renderContent: (data: PreviewDatabaseState, refresh: () => void, branchIdParam?: string) => React.ReactNode;
  hoOnly?: boolean;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { branchId } = useParams<{ branchId: string }>();

  const stateQuery = useQuery({
    queryKey: ['pharmasync-state', user?.id],
    queryFn: apiClient.getState,
    enabled: Boolean(user),
  });

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const isHo = user.role === 'SUPER_ADMIN' || user.role === 'HEAD_OFFICE_MANAGER';
  if (hoOnly && !isHo) {
    return <Navigate to={`/branch/${user.branchId || 'BR-001'}/pos`} replace />;
  }

  if (!isHo && branchId && user.branchId && branchId !== user.branchId) {
    return <Navigate to={`/branch/${user.branchId}/pos`} replace />;
  }

  if (stateQuery.isLoading || !stateQuery.data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-sm text-slate-500">
        Loading PharmaSync workspace...
      </div>
    );
  }

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['pharmasync-state'] });
  };

  return (
    <PortalLayout data={stateQuery.data}>
      {renderContent(stateQuery.data, refresh, branchId || user.branchId || 'BR-001')}
    </PortalLayout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              {/* Head Office 16 Pages */}
              <Route path="/ho/dashboard" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoDashboardPage data={d} />} />} />
              <Route path="/ho/catalogue" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoCataloguePage data={d} onRefresh={r} />} />} />
              <Route path="/ho/branches" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoBranchesPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/inventory" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoGlobalInventoryPage data={d} />} />} />
              <Route path="/ho/batches" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoBatchesPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/expiry" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoExpiryPage data={d} />} />} />
              <Route path="/ho/pricing" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoPricingPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/transfers" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoTransfersPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/recalls" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoRecallsPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/reorders" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoReordersPage data={d} />} />} />
              <Route path="/ho/reports" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoReportsPage data={d} />} />} />
              <Route path="/ho/sync-monitor" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoSyncMonitorPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/conflicts" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoConflictsPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/audit" element={<AuthenticatedShell hoOnly renderContent={(d) => <HoAuditLogsPage data={d} />} />} />
              <Route path="/ho/users" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoUsersPage data={d} onRefresh={r} />} />} />
              <Route path="/ho/settings" element={<AuthenticatedShell hoOnly renderContent={(d, r) => <HoSettingsPage data={d} onRefresh={r} />} />} />

              {/* Branch POS 15 Pages */}
              <Route path="/branch/:branchId/dashboard" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchDashboardPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/pos" element={<AuthenticatedShell renderContent={(d, r, b) => <PosPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/inventory" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchInventoryPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/batches" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchBatchesPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/receiving" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchReceivingPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/counts" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchStockCountsPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/returns" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchReturnsPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/transfers" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchTransfersPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/prescriptions" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchPrescriptionsPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/expiry" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchExpiryPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/recalls" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchRecallsPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/sync" element={<AuthenticatedShell renderContent={(d, r, b) => <BranchSyncCenterPage branchId={b!} data={d} onRefresh={r} />} />} />
              <Route path="/branch/:branchId/sales" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchSalesHistoryPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/reports" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchReportsPage branchId={b!} data={d} />} />} />
              <Route path="/branch/:branchId/settings" element={<AuthenticatedShell renderContent={(d, _r, b) => <BranchSettingsPage branchId={b!} data={d} />} />} />

              {/* Academic QA Dashboard */}
              <Route path="/qa-status" element={<AuthenticatedShell renderContent={() => <QaStatusPage />} />} />

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
