'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Monitor, Moon, Shield, Sun, User } from 'lucide-react';
import { AppSidebar } from '@/components/AppSidebar';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/hooks/useAuth';
import { useTheme, type ThemeMode } from '@/hooks/useTheme';

export default function SettingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09090b]">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  const themeOptions: Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-[#09090b]">
      <AppSidebar />

      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 max-w-4xl mx-auto w-full space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Manage your appearance preferences and account details.
          </p>
        </div>

        {/* Appearance */}
        <Card className="p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Appearance
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Choose how ViralLens looks on your device.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 max-w-md">
            {themeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTheme(opt.id)}
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </Card>

        {/* Account Profile */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <User className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Account Profile
            </h2>
          </div>

          <dl className="grid gap-4 sm:grid-cols-2 pt-2 text-sm">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <dt className="text-xs font-medium text-slate-500 dark:text-zinc-400">Full Name</dt>
              <dd className="mt-1 font-semibold text-slate-900 dark:text-zinc-100">{user.name}</dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
              <dt className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Email Address
              </dt>
              <dd className="mt-1 font-semibold text-slate-900 dark:text-zinc-100">{user.email}</dd>
            </div>
          </dl>
        </Card>

        {/* Privacy */}
        <Card className="p-6 flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Shield className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Private Workspace Isolation
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
              Your uploaded PDFs and chat history are scoped exclusively to your account. Deleting
              any document permanently removes it from your library and future search results.
            </p>
          </div>
        </Card>
      </main>
    </div>
  );
}

