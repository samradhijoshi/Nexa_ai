import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Circle,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../lib/api.ts';
import type { DashboardSummary, NavSection, TaskItem, User } from '../types.ts';

interface OverviewViewProps {
  user: User | null;
  summary: DashboardSummary | null;
  tasks: TaskItem[];
  onRefresh: () => void;
  onNavigate: (section: NavSection) => void;
  onRequireAuth: () => void;
}

const MODULE_CARDS: Array<{
  id: NavSection;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  icon: typeof BookOpen;
}> = [
  {
    id: 'learning',
    title: 'Smart Learning',
    subtitle: 'Planner · Notes · Daily Quizzes',
    description: 'Build weekly timetables with AI, organize subject notes, and test recall with instant explanations.',
    image: '/src/assets/images/module_smart_learning_1798005842767.jpg',
    icon: BookOpen,
  },
  {
    id: 'career',
    title: 'Career Growth',
    subtitle: 'Roadmap · DSA · Resume Review',
    description: 'Track internship readiness, strengthen technical skills, and practice HR and engineering interviews.',
    image: '/src/assets/images/module_career_growth_1798005839996.jpg',
    icon: Briefcase,
  },
  {
    id: 'security',
    title: 'Cyber Security',
    subtitle: 'Foundations · Quizzes · Log Lab',
    description: 'Learn defensive networking, OWASP concepts, and inspect sample authentication logs safely.',
    image: '/src/assets/images/module_cyber_security_1798005843139.jpg',
    icon: ShieldCheck,
  },
];

const GUEST_ACTIVITY = [
  { day: 'Mon', focusMinutes: 45, tasksDone: 2 },
  { day: 'Tue', focusMinutes: 75, tasksDone: 3 },
  { day: 'Wed', focusMinutes: 60, tasksDone: 2 },
  { day: 'Thu', focusMinutes: 90, tasksDone: 4 },
  { day: 'Fri', focusMinutes: 50, tasksDone: 2 },
  { day: 'Sat', focusMinutes: 30, tasksDone: 1 },
  { day: 'Sun', focusMinutes: 65, tasksDone: 3 },
];

function ImageWithFallback({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div className="h-full w-full bg-gradient-to-br from-slate-200 to-indigo-100 dark:from-slate-800 dark:to-indigo-950" />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export function OverviewView({
  user,
  summary,
  tasks,
  onRefresh,
  onNavigate,
  onRequireAuth,
}: OverviewViewProps) {
  const m = summary?.metrics;
  const chartData = user && summary ? summary.weeklyActivity : GUEST_ACTIVITY;
  const todayTasks = tasks.slice(0, 5);

  const toggleTask = async (task: TaskItem) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: task.completed !== 1 }),
    });
    onRefresh();
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 items-stretch">
        <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
              {user ? `${user.major} · Personal workspace` : 'Academic workspace · Powered by Gemini'}
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-white leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {user ? `Welcome back, ${user.name.split(' ')[0]}` : 'Organize studies, skills, and focus in one place'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
              Plan weekly coursework, practice interview fundamentals, inspect defensive security logs, and ask your AI study companion anything.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              Open AI Companion
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('productivity')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Start Focus Timer
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-slate-100 dark:bg-slate-800">
          <ImageWithFallback
            src="/src/assets/images/hero_student_workspace_1798005842013.jpg"
            alt="Minimalist modern university student study desk with laptop and notebook"
          />
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Overall progress</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {user && m ? `${m.overallProgress}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user && m ? `${m.plansDone}/${m.plansTotal} study sessions done` : 'Sign in to track live progress'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Daily focus</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {user && m ? `${m.focusToday}m` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user && m ? `Target ${m.dailyGoalMinutes}m per day` : 'Saved via Pomodoro timer'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tasks completed</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {user && m ? `${m.tasksDone}/${m.tasksTotal}` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user && m ? `${m.notesCount} saved study notes` : 'Task manager ready'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quiz average</p>
          <p className="mt-2 font-mono text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {user && m ? `${m.quizAveragePct}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {user && m ? `${m.quizAttempts} attempts logged` : 'Smart Learning & Security quizzes'}
          </p>
        </div>
      </section>

      {/* Activity Chart & Daily Goals */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Weekly study activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user ? 'Focus minutes recorded over the last 7 days' : 'Sample weekly pattern — sign in for personal tracking'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              View analytics
            </button>
          </div>
          <div className="h-64 w-full min-h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="focusMinutes" name="Focus (min)" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 flex flex-col">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Daily goals</h3>
            <button
              type="button"
              onClick={() => onNavigate('productivity')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Manage tasks
            </button>
          </div>

          {!user ? (
            <div className="flex-1 flex flex-col items-start justify-center gap-3 py-6">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Sign in to manage your personal daily checklist, habits, calendar reminders, and saved Pomodoro sessions.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Open sign-in
              </button>
            </div>
          ) : todayTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-start justify-center gap-3 py-6">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No tasks queued yet. Add your first goal in Productivity.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('productivity')}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
              >
                Add first task
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {todayTasks.map((task) => {
                const done = task.completed === 1;
                return (
                  <li key={task.id} className="py-3 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      aria-label={done ? `Mark ${task.title} incomplete` : `Mark ${task.title} complete`}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shrink-0"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          done ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {task.category} · {task.priority} priority
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Core Modules */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">Core modules</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">Select a module to open its workspace</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {MODULE_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 transition-colors flex flex-col"
              >
                <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <ImageWithFallback src={card.image} alt={card.title} />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{card.subtitle}</p>
                    <h4 className="font-display text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      {card.title}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{card.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                    Open workspace
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
