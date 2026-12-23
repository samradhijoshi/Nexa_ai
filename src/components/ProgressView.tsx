import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardSummary, User } from '../types.ts';

interface ProgressViewProps {
  user: User | null;
  summary: DashboardSummary | null;
  onRequireAuth: () => void;
}

export function ProgressView({ user, summary, onRequireAuth }: ProgressViewProps) {
  if (!user || !summary) {
    return (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center max-w-lg mx-auto space-y-4">
        <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
          Progress Tracker
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Sign in to inspect your real-time study completion, weekly focus activity, quiz scores, and career readiness metrics.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
        >
          Sign in to view analytics
        </button>
      </div>
    );
  }

  const { metrics, weeklyActivity, skillsProgress, quizHistory } = summary;
  const quizSeries = quizHistory.map((q, idx) => ({
    label: `Q${idx + 1}`,
    pct: q.total > 0 ? Math.round((q.score / q.total) * 100) : 0,
    category: q.category === 'cybersecurity' ? 'Security' : 'Learning',
  }));

  const breakdown = [
    { label: 'Daily Tasks', done: metrics.tasksDone, total: metrics.tasksTotal },
    { label: 'Study Sessions', done: metrics.plansDone, total: metrics.plansTotal },
    { label: 'Career Roadmap', done: metrics.careerDone, total: metrics.careerTotal },
    { label: 'DSA Patterns', done: metrics.dsaDone, total: metrics.dsaTotal },
    { label: 'Cyber Security', done: metrics.securityDone, total: metrics.securityTotal },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Progress Tracker
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Live metrics updated automatically as you finish tasks, quizzes, focus blocks, and roadmap milestones.
        </p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Overall completion', value: `${metrics.overallProgress}%`, sub: 'Across 4 core pillars' },
          { label: 'Total focus time', value: `${metrics.focusMinutes}m`, sub: `${metrics.focusToday}m today` },
          { label: 'Quiz average', value: `${metrics.quizAveragePct}%`, sub: `${metrics.quizAttempts} attempts` },
          { label: 'Notes & AI turns', value: `${metrics.notesCount + metrics.chatCount}`, sub: `${metrics.notesCount} notes · ${metrics.chatCount} msgs` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {item.value}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-1">
            Weekly activity
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
            Focus minutes and daily habits completed per day
          </p>
          <div className="h-64 w-full min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyActivity} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                <Area type="monotone" dataKey="focusMinutes" name="Focus (min)" stroke="#2563eb" fill="#2563eb" fillOpacity={0.15} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Module milestones
          </h3>
          <div className="space-y-4">
            {breakdown.map((row) => {
              const pct = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{row.label}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {row.done}/{row.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Skills readiness
          </h3>
          <div className="h-60 w-full min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={skillsProgress} layout="vertical" margin={{ top: 0, right: 16, left: 24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={115} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                <Bar dataKey="proficiency" name="Proficiency %" fill="#6d28d9" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Quiz performance history
          </h3>
          {quizSeries.length === 0 ? (
            <p className="py-12 text-sm text-slate-500 dark:text-slate-400">
              Complete a quiz in Smart Learning or Cyber Security to populate your performance trend.
            </p>
          ) : (
            <div className="h-60 w-full min-h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quizSeries} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                  <Bar dataKey="pct" name="Score %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
