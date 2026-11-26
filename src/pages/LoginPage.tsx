import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

export function LoginPage() {
  const { loginWithCredentials, loginWithPreviewAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [username, setUsername] = useState('ho.manager');
  const [password, setPassword] = useState('pharmasync2026');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const previewAccountsQuery = useQuery({
    queryKey: ['preview-accounts'],
    queryFn: apiClient.getPreviewAccounts,
  });

  const routeAfterLogin = (role: string, branchId: string | null) => {
    if (role === 'SUPER_ADMIN' || role === 'HEAD_OFFICE_MANAGER') {
      navigate('/ho/dashboard');
    } else {
      navigate(`/branch/${branchId || 'BR-001'}/pos`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await loginWithCredentials(username, password);
      routeAfterLogin(user.role, user.branchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (userId: string) => {
    setError(null);
    setLoading(true);
    try {
      const user = await loginWithPreviewAccount(userId);
      routeAfterLogin(user.role, user.branchId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col justify-between p-6 lg:p-10">
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 font-display font-bold text-lg">
          <span className="w-8 h-8 rounded-md bg-emerald-700 text-white flex items-center justify-center text-xs font-mono">
            PS
          </span>
          <span>PharmaSync</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {theme === 'dark' ? 'Light Theme' : 'Dark Theme'}
        </button>
      </header>

      <main className="max-w-6xl w-full mx-auto my-8 grid lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Credential Sign-In */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 lg:p-8 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-2">
              CSE 444 · Offline-First Pharmacy Chain System
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Sign in to PharmaSync
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5">
              Connected Pharmacy Management. Even When Offline.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 p-3 rounded-md bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                  Demo password: pharmasync2026
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
              </button>
            </form>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>Scrypt password verification · In-memory Bearer session · Role & branch isolation</span>
          </div>
        </section>

        {/* Right: Preview Mode Quick Account Selector */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 lg:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Preview Mode Account Selector
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  AI Studio preview simulation running Express + persistent store. Production runs Java 21 / Spring Boot 4.x (PostgreSQL + 3 H2 nodes).
                </p>
              </div>
              <span className="text-xs font-mono text-amber-700 dark:text-amber-400 whitespace-nowrap">
                PREVIEW ONLY
              </span>
            </div>

            <div className="mt-4 grid sm:grid-cols-2 gap-3">
              {(previewAccountsQuery.data?.accounts ?? []).map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickLogin(acc.id)}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-md border border-slate-200 dark:border-slate-800 hover:border-emerald-600 dark:hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-950/60 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">{acc.fullName}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {acc.role} {acc.branchId ? `· ${acc.branchId}` : '· All Branches'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                      @{acc.username}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">3 Branch Nodes</div>
              <div className="text-slate-500 dark:text-slate-400">Dhaka · Chattogram · Sylhet</div>
            </div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">FEFO + Rx Safety</div>
              <div className="text-slate-500 dark:text-slate-400">Backend-enforced allocation</div>
            </div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100">Idempotent Outbox</div>
              <div className="text-slate-500 dark:text-slate-400">72h partition tolerant</div>
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-6xl w-full mx-auto text-xs text-slate-500 dark:text-slate-400 flex flex-wrap justify-between gap-2">
        <span>PharmaSync — CSE 444 Software Architecture & Design Patterns</span>
        <span>Exportable Java 21 + Spring Boot 4.x Maven Monorepo</span>
      </footer>
    </div>
  );
}
