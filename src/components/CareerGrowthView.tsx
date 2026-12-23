import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { SafeMarkdown } from './SafeMarkdown.tsx';
import type { CurriculumCatalog, ModuleProgressRow, User } from '../types.ts';

interface CareerGrowthViewProps {
  user: User | null;
  catalog: CurriculumCatalog | null;
  onRequireAuth: () => void;
  onProgressChange: () => void;
}

const INTERVIEW_QUESTIONS = {
  hr: [
    'Tell me about a project where you faced a tough deadline or obstacle and how you handled it.',
    'Why are you interested in this internship or engineering role right now?',
    'Describe a time you disagreed with a teammate’s technical approach.',
    'What is a recent mistake you made in code or coursework, and what did it teach you?',
  ],
  technical: [
    'Explain the difference between a process and a thread, including shared memory.',
    'How does indexing speed up SQL queries, and what is the write-time trade-off?',
    'Compare REST API status codes 401 vs 403 and 400 vs 422.',
    'What happens step by step after you enter a URL into your browser?',
  ],
};

export function CareerGrowthView({ user, catalog, onRequireAuth, onProgressChange }: CareerGrowthViewProps) {
  const [tab, setTab] = useState<'roadmap' | 'resume' | 'interviews'>('roadmap');
  const [progress, setProgress] = useState<ModuleProgressRow[]>([]);
  const [targetRole, setTargetRole] = useState('Software Engineering Intern');
  const [resumeText, setResumeText] = useState('');
  const [feedback, setFeedback] = useState('');
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [error, setError] = useState('');

  const loadProgress = async () => {
    if (!user) {
      setProgress([]);
      return;
    }
    try {
      const res = await apiFetch<{ items: ModuleProgressRow[] }>('/api/progress/modules');
      setProgress(res.items);
    } catch {
      // handled silently in secondary load
    }
  };

  useEffect(() => {
    loadProgress();
  }, [user]);

  const isDone = (module: ModuleProgressRow['module'], key: string) =>
    progress.some((p) => p.module === module && p.item_key === key && p.completed === 1);

  const getSkillValue = (key: string) =>
    progress.find((p) => p.module === 'skill' && p.item_key === key)?.proficiency ?? 0;

  const toggleItem = async (module: 'career' | 'dsa', key: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const next = !isDone(module, key);
    await apiFetch('/api/progress/modules', {
      method: 'PUT',
      body: JSON.stringify({ module, item_key: key, completed: next, proficiency: next ? 100 : 0 }),
    });
    await loadProgress();
    onProgressChange();
  };

  const updateSkill = async (key: string, value: number) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setProgress((prev) => {
      const exists = prev.some((p) => p.module === 'skill' && p.item_key === key);
      if (exists) {
        return prev.map((p) =>
          p.module === 'skill' && p.item_key === key ? { ...p, proficiency: value } : p
        );
      }
      return [...prev, { module: 'skill', item_key: key, completed: value >= 80 ? 1 : 0, proficiency: value }];
    });
    await apiFetch('/api/progress/modules', {
      method: 'PUT',
      body: JSON.stringify({ module: 'skill', item_key: key, completed: value >= 80, proficiency: value }),
    });
    onProgressChange();
  };

  const handleResumeReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError('');
    setLoadingFeedback(true);
    try {
      const res = await apiFetch<{ feedback: string }>('/api/ai/resume-review', {
        method: 'POST',
        body: JSON.stringify({ resumeText, targetRole }),
      });
      setFeedback(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review resume.');
    } finally {
      setLoadingFeedback(false);
    }
  };

  const roadmap = catalog?.careerRoadmap ?? [];
  const skills = catalog?.skillsCatalog ?? [];
  const dsa = catalog?.dsaTopics ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Career Growth
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Internship roadmap, skill tracker, DSA checklist, interview prep, and AI resume feedback.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
          {(
            [
              ['roadmap', 'Roadmap & Skills'],
              ['resume', 'Resume Review'],
              ['interviews', 'Interviews'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Career preparation roadmap
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {roadmap.map((step) => {
                const done = isDone('career', step.key);
                return (
                  <li key={step.key} className="py-4 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleItem('career', step.key)}
                      aria-label={done ? `Uncheck ${step.title}` : `Complete ${step.title}`}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors shrink-0"
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{step.phase}</p>
                      <h4 className={`text-sm font-semibold mt-0.5 ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {step.title}
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">{step.summary}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Skill development tracker
              </h3>
              <div className="space-y-4">
                {skills.map((skill) => {
                  const val = getSkillValue(skill.key);
                  return (
                    <div key={skill.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {skill.name} · <span className="text-slate-500 dark:text-slate-400">{skill.area}</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {val}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={val}
                        onChange={(e) => updateSkill(skill.key, Number(e.target.value))}
                        aria-label={`${skill.name} proficiency percentage`}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                DSA practice tracker
              </h3>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dsa.map((item) => {
                  const done = isDone('dsa', item.key);
                  return (
                    <li key={item.key} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleItem('dsa', item.key)}
                        className="flex items-center gap-2.5 text-left min-w-0"
                      >
                        {done ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className={`text-sm truncate ${done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>
                          {item.title}
                        </span>
                      </button>
                      <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">{item.count}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      )}

      {tab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleResumeReview}
            className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                AI Resume Feedback
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Paste project bullets or a short resume draft for concrete recruiter suggestions.
              </p>
            </div>
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target role
              </label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Resume excerpt / project bullets
              </label>
              <textarea
                rows={8}
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                placeholder="Built a student task manager web app using React and Flask. Handled login and database storage..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loadingFeedback}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {loadingFeedback && <Loader2 className="w-4 h-4 animate-spin" />}
              {user ? 'Review with AI' : 'Sign in to review resume'}
            </button>
          </form>

          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-3">
              Feedback report
            </h3>
            {feedback ? (
              <SafeMarkdown content={feedback} />
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Submit a resume excerpt on the left to receive strengths, impact-metric improvements, and a rewritten bullet point tailored to your target role.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'interviews' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                HR & behavioral questions
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Structure answers using Situation, Task, Action, and Result (STAR).
              </p>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {INTERVIEW_QUESTIONS.hr.map((q, i) => (
                <li key={q} className="py-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="font-mono text-xs text-blue-600 dark:text-blue-400 mr-2">0{i + 1}.</span>
                  {q}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Technical fundamentals
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Core CS concepts frequently tested in internship screenings.
              </p>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {INTERVIEW_QUESTIONS.technical.map((q, i) => (
                <li key={q} className="py-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="font-mono text-xs text-violet-600 dark:text-violet-400 mr-2">0{i + 1}.</span>
                  {q}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
