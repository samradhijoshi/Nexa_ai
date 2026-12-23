import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, LogOut } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { DashboardSummary, User } from '../types.ts';

interface AccountViewProps {
  user: User | null;
  summary: DashboardSummary | null;
  onUserUpdate: (user: User) => void;
  onLogout: () => void;
  onRequireAuth: () => void;
}

export function AccountView({ user, summary, onUserUpdate, onLogout, onRequireAuth }: AccountViewProps) {
  const [name, setName] = useState(user?.name || '');
  const [major, setMajor] = useState(user?.major || 'Computer Science');
  const [dailyGoal, setDailyGoal] = useState(user?.daily_goal_minutes || 120);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name);
      setMajor(user.major);
      setDailyGoal(user.daily_goal_minutes);
    }
  }, [user]);

  if (!user) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center max-w-lg mx-auto space-y-4">
        <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">My Account</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sign in to manage your student profile, daily focus target, and personal learning statistics.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
        >
          Sign in to account
        </button>
      </div>
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const res = await apiFetch<{ user: User }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), major: major.trim(), daily_goal_minutes: Number(dailyGoal) }),
      });
      onUserUpdate(res.user);
      setMessage('Profile preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const m = summary?.metrics;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          My Account
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Your profile and learning records are private to your signed-in account.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email address</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Major / focus</label>
            <input
              type="text"
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Daily focus goal (minutes)
            </label>
            <input
              type="number"
              min="15"
              max="720"
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
              required
            />
          </div>
        </div>

        {message && <p className="text-xs text-emerald-600 dark:text-emerald-400">{message}</p>}
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white transition-colors"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            Save changes
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </form>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          Account statistics
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Member since</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
              {user.created_at.slice(0, 10)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Completed tasks</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
              {m ? m.tasksDone : 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Study notes</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
              {m ? m.notesCount : 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Quiz attempts</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
              {m ? m.quizAttempts : 0}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
