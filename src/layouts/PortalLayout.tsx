import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertOctagon,
  ArrowLeftRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  Database,
  DollarSign,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PackageCheck,
  Pill,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sun,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import type { PreviewDatabaseState } from '../utils/seedData';

interface PortalLayoutProps {
  data: PreviewDatabaseState;
  children: React.ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function PortalLayout({ data, children }: PortalLayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const isHoRole = user?.role === 'SUPER_ADMIN' || user?.role === 'HEAD_OFFICE_MANAGER';
  const branchMatch = location.pathname.match(/^\/branch\/([^/]+)/);
  const activeBranchId = branchMatch ? branchMatch[1] : user?.branchId || 'BR-001';
  const isBranchPortal = location.pathname.startsWith('/branch/');
  const activeBranch = data.branches.find((b) => b.id === activeBranchId) ?? data.branches[0];

  const hoNav: NavItem[] = [
    { to: '/ho/dashboard', label: 'Overview Dashboard', icon: LayoutDashboard },
    { to: '/ho/catalogue', label: 'Medicine Catalogue', icon: Pill },
    { to: '/ho/branches', label: 'Branch Management', icon: Building2 },
    { to: '/ho/inventory', label: 'Global Inventory', icon: Boxes },
    { to: '/ho/batches', label: 'Batch Management', icon: Database },
    { to: '/ho/expiry', label: 'Expiry Management', icon: CalendarClock },
    { to: '/ho/pricing', label: 'Regional Pricing', icon: DollarSign },
    { to: '/ho/transfers', label: 'Stock Transfers', icon: ArrowLeftRight },
    { to: '/ho/recalls', label: 'Medicine Recalls', icon: AlertOctagon },
    { to: '/ho/reorders', label: 'Reorder Engine', icon: PackageCheck },
    { to: '/ho/reports', label: 'Sales Reports', icon: BarChart3 },
    { to: '/ho/sync-monitor', label: 'Sync Monitor', icon: RefreshCw },
    { to: '/ho/conflicts', label: 'Conflict Resolution', icon: ShieldAlert },
    { to: '/ho/audit', label: 'Audit Logs', icon: ScrollText },
    { to: '/ho/users', label: 'User Management', icon: Users },
    { to: '/ho/settings', label: 'Settings', icon: Settings },
  ];

  const branchNav: NavItem[] = [
    { to: `/branch/${activeBranchId}/dashboard`, label: 'Branch Dashboard', icon: LayoutDashboard },
    { to: `/branch/${activeBranchId}/pos`, label: 'Point of Sale', icon: ShoppingCart },
    { to: `/branch/${activeBranchId}/inventory`, label: 'Local Inventory', icon: Boxes },
    { to: `/branch/${activeBranchId}/batches`, label: 'Medicine Batches', icon: Database },
    { to: `/branch/${activeBranchId}/receiving`, label: 'Stock Receiving', icon: PackageCheck },
    { to: `/branch/${activeBranchId}/counts`, label: 'Stock Counts', icon: ClipboardCheck },
    { to: `/branch/${activeBranchId}/returns`, label: 'Sales Returns', icon: RotateCcw },
    { to: `/branch/${activeBranchId}/transfers`, label: 'Stock Transfers', icon: ArrowLeftRight },
    { to: `/branch/${activeBranchId}/prescriptions`, label: 'Prescription Register', icon: FileText },
    { to: `/branch/${activeBranchId}/expiry`, label: 'Expiry Alerts', icon: CalendarClock },
    { to: `/branch/${activeBranchId}/recalls`, label: 'Medicine Recalls', icon: AlertOctagon },
    { to: `/branch/${activeBranchId}/sync`, label: 'Sync Center', icon: RefreshCw },
    { to: `/branch/${activeBranchId}/sales`, label: 'Sales History', icon: History },
    { to: `/branch/${activeBranchId}/reports`, label: 'Branch Reports', icon: FileSpreadsheet },
    { to: `/branch/${activeBranchId}/settings`, label: 'Branch Settings', icon: Settings },
  ];

  const visibleNav = isBranchPortal || !isHoRole ? branchNav : hoNav;

  const breadcrumb = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts[0] === 'qa-status') return ['Academic QA', 'Compliance & Test Matrix'];
    if (parts[0] === 'ho') {
      const found = hoNav.find((n) => n.to === location.pathname);
      return ['Head Office', found?.label ?? 'Portal'];
    }
    if (parts[0] === 'branch') {
      const found = branchNav.find((n) => n.to === location.pathname);
      return [activeBranch?.name ?? activeBranchId, found?.label ?? 'POS'];
    }
    return ['PharmaSync'];
  }, [location.pathname, activeBranch, activeBranchId]);

  const notifications = useMemo(() => {
    const items: Array<{ id: string; title: string; detail: string; to: string }> = [];
    const unresolvedConflicts = data.conflicts.filter((c) => !c.resolved);
    if (unresolvedConflicts.length > 0) {
      items.push({
        id: 'n-conf',
        title: `${unresolvedConflicts.length} unresolved sync conflicts`,
        detail: unresolvedConflicts[0].detail,
        to: '/ho/conflicts',
      });
    }
    if (data.recalls.length > 0) {
      items.push({
        id: 'n-rec',
        title: `${data.recalls.length} active batch recall`,
        detail: `${data.recalls[0].batchNumber} · ${data.recalls[0].reason}`,
        to: isBranchPortal ? `/branch/${activeBranchId}/recalls` : '/ho/recalls',
      });
    }
    const pendingOps = data.outbox.filter((o) => o.status !== 'ACKNOWLEDGED');
    if (pendingOps.length > 0) {
      items.push({
        id: 'n-sync',
        title: `${pendingOps.length} pending outbox operations`,
        detail: 'Awaiting branch reconnection & checkpoint acknowledgment',
        to: isBranchPortal ? `/branch/${activeBranchId}/sync` : '/ho/sync-monitor',
      });
    }
    return items;
  }, [data, isBranchPortal, activeBranchId]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const meds = data.medicines
      .filter(
        (m) =>
          m.brandName.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.barcode.includes(q) ||
          m.sku.toLowerCase().includes(q)
      )
      .slice(0, 6)
      .map((m) => ({
        id: m.id,
        label: `${m.brandName} (${m.strength})`,
        meta: `${m.genericName} · ${m.barcode}`,
        to: isBranchPortal ? `/branch/${activeBranchId}/pos` : '/ho/catalogue',
      }));
    const brs = data.branches
      .filter((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q))
      .map((b) => ({
        id: b.id,
        label: b.name,
        meta: `${b.code} · ${b.connectionState}`,
        to: `/branch/${b.id}/dashboard`,
      }));
    return [...brs, ...meds];
  }, [searchTerm, data.medicines, data.branches, isBranchPortal, activeBranchId]);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-150 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-14 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Link
            to={isHoRole ? '/ho/dashboard' : `/branch/${activeBranchId}/pos`}
            className="flex items-center gap-2.5 font-display font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap overflow-hidden"
          >
            <span className="w-7 h-7 rounded-md bg-emerald-700 text-white flex items-center justify-center text-xs font-mono shrink-0">
              PS
            </span>
            {!collapsed && <span className="text-base tracking-tight">PharmaSync</span>}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        {/* Portal Context Switcher */}
        {!collapsed && (
          <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 space-y-2">
            {isHoRole && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md">
                <button
                  type="button"
                  onClick={() => navigate('/ho/dashboard')}
                  className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    !isBranchPortal && location.pathname !== '/qa-status'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Head Office
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/branch/${activeBranchId}/pos`)}
                  className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    isBranchPortal
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  Branch POS
                </button>
              </div>
            )}

            {(isBranchPortal || !isHoRole) && (
              <div>
                <label htmlFor="branch-switcher" className="sr-only">
                  Select Pharmacy Branch
                </label>
                <select
                  id="branch-switcher"
                  value={activeBranchId}
                  disabled={!isHoRole}
                  onChange={(e) => navigate(`/branch/${e.target.value}/pos`)}
                  className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-800 dark:text-slate-200 disabled:opacity-75"
                >
                  {data.branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} · {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="Portal Navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
            <NavLink
              to="/qa-status"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`
              }
            >
              <FlaskConical className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Academic QA Matrix</span>}
            </NavLink>
          </div>
        </nav>

        {!collapsed && (
          <div className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            Preview Runtime Simulation · v{data.catalogueVersion}
          </div>
        )}
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              {breadcrumb.map((part, idx) => (
                <React.Fragment key={idx}>
                  {idx > 0 && <span className="text-slate-400">/</span>}
                  <span
                    className={`truncate ${
                      idx === breadcrumb.length - 1
                        ? 'font-semibold text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {part}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isBranchPortal && activeBranch && (
              <Link
                to={`/branch/${activeBranch.id}/sync`}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border whitespace-nowrap ${
                  activeBranch.connectionState === 'ONLINE'
                    ? 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/40'
                    : 'border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 bg-red-50/50 dark:bg-red-950/40'
                }`}
              >
                {activeBranch.connectionState === 'ONLINE' ? (
                  <Wifi className="w-3.5 h-3.5" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5" />
                )}
                <span>{activeBranch.connectionState}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Global search"
              className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Search</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg p-3 z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                    <span className="text-xs font-semibold">Operational Alerts</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      aria-label="Close notifications"
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="py-4 text-xs text-slate-500 text-center">All systems nominal</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.to);
                          }}
                          className="w-full text-left py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 px-1 rounded"
                        >
                          <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {n.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {n.detail}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Activity className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span className="hidden sm:inline max-w-[140px] truncate">{user?.fullName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-lg p-2 z-50">
                  <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {user?.fullName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {user?.role} {user?.branchId ? `· ${user.branchId}` : '· Chain-Wide'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setProfileOpen(false);
                      await logout();
                      navigate('/login');
                    }}
                    className="w-full mt-1 flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Search"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search medicines, barcodes, SKUs, or branches..."
                className="flex-1 bg-transparent text-sm outline-none text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {searchTerm.trim() === '' ? (
                <div className="p-4 text-xs text-slate-500">
                  Type a medicine brand, generic name, barcode (e.g. 8901234560001), or branch name.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">No matches found</div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchTerm('');
                      navigate(res.to);
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {res.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{res.meta}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
