import { useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Circle, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { CalendarEvent, HabitItem, PomodoroSession, TaskItem, User } from '../types.ts';

interface ProductivityViewProps {
  user: User | null;
  onRequireAuth: () => void;
  onProgressChange: () => void;
}

export function ProductivityView({ user, onRequireAuth, onProgressChange }: ProductivityViewProps) {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [habitDays, setHabitDays] = useState<string[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [sessions, setSessions] = useState<PomodoroSession[]>([]);
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskCategory, setTaskCategory] = useState('Study');

  // Habit form
  const [habitTitle, setHabitTitle] = useState('');

  // Event form
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('10:00');

  // Pomodoro timer
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusLabel, setFocusLabel] = useState('Deep Study Block');
  const [statusNote, setStatusNote] = useState('');

  const loadAll = async () => {
    if (!user) {
      setTasks([]);
      setHabits([]);
      setEvents([]);
      setSessions([]);
      return;
    }
    const [tRes, hRes, eRes, sRes] = await Promise.all([
      apiFetch<{ tasks: TaskItem[] }>('/api/tasks'),
      apiFetch<{ days: string[]; habits: HabitItem[] }>('/api/habits'),
      apiFetch<{ events: CalendarEvent[] }>('/api/events'),
      apiFetch<{ sessions: PomodoroSession[] }>('/api/pomodoro/sessions'),
    ]);
    setTasks(tRes.tasks);
    setHabitDays(hRes.days);
    setHabits(hRes.habits);
    setEvents(eRes.events);
    setSessions(sRes.sessions);
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          if (user) {
            apiFetch('/api/pomodoro/sessions', {
              method: 'POST',
              body: JSON.stringify({ label: focusLabel, minutes: presetMinutes }),
            }).then(() => {
              setStatusNote(`Saved ${presetMinutes}-minute focus session.`);
              loadAll();
              onProgressChange();
            });
          }
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetMinutes, focusLabel, user]);

  const applyPreset = (mins: number) => {
    setRunning(false);
    setPresetMinutes(mins);
    setSecondsLeft(mins * 60);
    setStatusNote('');
  };

  const logCompletedSessionNow = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    await apiFetch('/api/pomodoro/sessions', {
      method: 'POST',
      body: JSON.stringify({ label: focusLabel, minutes: presetMinutes }),
    });
    setStatusNote(`Logged ${presetMinutes}-minute session.`);
    await loadAll();
    onProgressChange();
  };

  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!taskTitle.trim()) return;
    await apiFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title: taskTitle.trim(), priority: taskPriority, category: taskCategory }),
    });
    setTaskTitle('');
    await loadAll();
    onProgressChange();
  };

  const toggleTask = async (task: TaskItem) => {
    await apiFetch(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: task.completed !== 1 }),
    });
    await loadAll();
    onProgressChange();
  };

  const deleteTask = async (id: number) => {
    await apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
    await loadAll();
    onProgressChange();
  };

  const addHabit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!habitTitle.trim()) return;
    await apiFetch('/api/habits', {
      method: 'POST',
      body: JSON.stringify({ title: habitTitle.trim(), target_per_week: 5 }),
    });
    setHabitTitle('');
    await loadAll();
    onProgressChange();
  };

  const toggleHabit = async (habitId: number, date: string) => {
    if (!user) return;
    await apiFetch(`/api/habits/${habitId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    });
    await loadAll();
    onProgressChange();
  };

  const deleteHabit = async (id: number) => {
    await apiFetch(`/api/habits/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const addEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!eventTitle.trim()) return;
    await apiFetch('/api/events', {
      method: 'POST',
      body: JSON.stringify({ title: eventTitle.trim(), event_date: eventDate, event_time: eventTime }),
    });
    setEventTitle('');
    await loadAll();
  };

  const deleteEvent = async (id: number) => {
    await apiFetch(`/api/events/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const visibleTasks = tasks.filter((t) =>
    filter === 'open' ? t.completed === 0 : filter === 'done' ? t.completed === 1 : true
  );
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const totalFocusMinutes = sessions.reduce((acc, s) => acc + s.minutes, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
          Productivity
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Daily task manager, Pomodoro focus timer, habit streak tracker, and upcoming reminders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tasks */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Daily tasks</h3>
            <div className="inline-flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(['all', 'open', 'done'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors ${
                    filter === f
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={addTask} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Add a task or assignment..."
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <select
              value={taskCategory}
              onChange={(e) => setTaskCategory(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="Study">Study</option>
              <option value="Career">Career</option>
              <option value="Security">Security</option>
              <option value="General">General</option>
            </select>
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          {!user ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">Sign in to save and check off daily tasks.</p>
          ) : visibleTasks.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">No tasks in this view.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleTasks.map((task) => {
                const done = task.completed === 1;
                return (
                  <li key={task.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {task.category} · {task.priority} priority
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(task.id)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Pomodoro */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Pomodoro timer</h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {totalFocusMinutes}m logged
            </span>
          </div>

          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {[
              [25, 'Focus 25m'],
              [5, 'Short 5m'],
              [15, 'Break 15m'],
            ].map(([m, label]) => (
              <button
                key={String(m)}
                type="button"
                onClick={() => applyPreset(Number(m))}
                className={`flex-1 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                  presetMinutes === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="text-center py-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800">
            <p className="font-mono text-5xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {mins}:{secs}
            </p>
            <input
              type="text"
              value={focusLabel}
              onChange={(e) => setFocusLabel(e.target.value)}
              aria-label="Focus session label"
              className="mt-3 text-center bg-transparent text-xs text-slate-500 dark:text-slate-400 focus:outline-none border-b border-transparent focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {running ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(presetMinutes * 60);
              }}
              aria-label="Reset timer"
              className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={logCompletedSessionNow}
              className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Log done
            </button>
          </div>
          {statusNote && <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusNote}</p>}
        </section>
      </div>

      {/* Habits & Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 overflow-x-auto">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Habit tracker</h3>
          <form onSubmit={addHabit} className="flex gap-2">
            <input
              type="text"
              placeholder="New daily habit (e.g., Read 15 pages)"
              value={habitTitle}
              onChange={(e) => setHabitTitle(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap"
            >
              Add habit
            </button>
          </form>

          {!user || habits.length === 0 ? (
            <p className="py-4 text-sm text-slate-500 dark:text-slate-400">
              {user ? 'Add your first recurring study habit above.' : 'Sign in to track 7-day study streaks.'}
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Habit</th>
                  {habitDays.map((d) => (
                    <th key={d} className="py-2 px-1.5 text-center font-mono font-medium">
                      {new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'narrow' })}
                    </th>
                  ))}
                  <th className="py-2 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {habits.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 pr-3 text-sm text-slate-800 dark:text-slate-200">{h.title}</td>
                    {h.checks.map((c) => (
                      <td key={c.date} className="py-3 px-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => toggleHabit(h.id, c.date)}
                          aria-label={`${h.title} on ${c.date}`}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                            c.done
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {c.done && <Check className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                    ))}
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteHabit(h.id)}
                        aria-label={`Delete habit ${h.title}`}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">Calendar & reminders</h3>
          <form onSubmit={addEvent} className="space-y-2.5">
            <input
              type="text"
              placeholder="Exam, deadline, or reminder"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
              />
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Add reminder
            </button>
          </form>

          {!user || events.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {user ? 'No upcoming reminders saved.' : 'Sign in to save deadlines and reminders.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {events.map((ev) => (
                <li key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{ev.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {ev.event_date} · {ev.event_time} · {ev.category}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEvent(ev.id)}
                    aria-label={`Delete reminder ${ev.title}`}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
