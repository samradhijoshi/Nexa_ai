import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, Loader2, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  NoteItem,
  QuizAttempt,
  QuizQuestionPublic,
  QuizSubmitResult,
  StudyPlanItem,
  User,
} from '../types.ts';

interface SmartLearningViewProps {
  user: User | null;
  onRequireAuth: () => void;
  onProgressChange: () => void;
}

type Tab = 'planner' | 'notes' | 'quiz';
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function SmartLearningView({ user, onRequireAuth, onProgressChange }: SmartLearningViewProps) {
  const [tab, setTab] = useState<Tab>('planner');
  const [plans, setPlans] = useState<StudyPlanItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [questions, setQuestions] = useState<QuizQuestionPublic[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [error, setError] = useState('');

  // AI Study Planner state
  const [aiSubjects, setAiSubjects] = useState('Data Structures, Operating Systems, Databases');
  const [aiHours, setAiHours] = useState(2.5);
  const [aiGoal, setAiGoal] = useState('Prepare for midterm exams in 2 weeks');
  const [generating, setGenerating] = useState(false);

  // Manual study slot state
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState('Monday');
  const [timeSlot, setTimeSlot] = useState('09:00');
  const [duration, setDuration] = useState(60);

  // Notes state
  const [noteSubject, setNoteSubject] = useState('');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  // Quiz state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);
  const [aiExplanations, setAiExplanations] = useState<Record<string, string>>({});
  const [explainingId, setExplainingId] = useState<string | null>(null);

  const loadData = async () => {
    setError('');
    try {
      const qRes = await apiFetch<{ questions: QuizQuestionPublic[] }>('/api/quizzes/questions?category=smart-learning');
      setQuestions(qRes.questions);
      if (user) {
        const [pRes, nRes, aRes] = await Promise.all([
          apiFetch<{ plans: StudyPlanItem[] }>('/api/study-plans'),
          apiFetch<{ notes: NoteItem[] }>('/api/notes'),
          apiFetch<{ attempts: QuizAttempt[] }>('/api/quizzes/attempts'),
        ]);
        setPlans(pRes.plans);
        setNotes(nRes.notes);
        setAttempts(aRes.attempts.filter((a) => a.category === 'smart-learning'));
      } else {
        setPlans([]);
        setNotes([]);
        setAttempts([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load learning data.');
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleGeneratePlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const res = await apiFetch<{ plans: StudyPlanItem[] }>('/api/ai/study-plan', {
        method: 'POST',
        body: JSON.stringify({
          subjects: aiSubjects,
          hoursPerDay: Number(aiHours),
          goal: aiGoal,
          saveToTimetable: true,
        }),
      });
      setPlans(res.plans);
      onProgressChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI planner failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddManualPlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!subject.trim() || !topic.trim()) return;
    setError('');
    try {
      await apiFetch('/api/study-plans', {
        method: 'POST',
        body: JSON.stringify({
          subject: subject.trim(),
          topic: topic.trim(),
          day_of_week: dayOfWeek,
          time_slot: timeSlot,
          duration_minutes: Number(duration),
        }),
      });
      setSubject('');
      setTopic('');
      await loadData();
      onProgressChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add study session.');
    }
  };

  const togglePlan = async (plan: StudyPlanItem) => {
    if (!user) return;
    await apiFetch(`/api/study-plans/${plan.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: plan.completed !== 1 }),
    });
    setPlans((prev) => prev.map((p) => (p.id === plan.id ? { ...p, completed: p.completed === 1 ? 0 : 1 } : p)));
    onProgressChange();
  };

  const deletePlan = async (id: number) => {
    await apiFetch(`/api/study-plans/${id}`, { method: 'DELETE' });
    setPlans((prev) => prev.filter((p) => p.id !== id));
    onProgressChange();
  };

  const handleAddNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!noteSubject.trim() || !noteTitle.trim() || !noteContent.trim()) return;
    setError('');
    try {
      await apiFetch('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          subject: noteSubject.trim(),
          title: noteTitle.trim(),
          content: noteContent.trim(),
        }),
      });
      setNoteSubject('');
      setNoteTitle('');
      setNoteContent('');
      await loadData();
      onProgressChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save note.');
    }
  };

  const deleteNote = async (id: number) => {
    await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
    setNotes((prev) => prev.filter((n) => n.id !== id));
    onProgressChange();
  };

  const handleSubmitQuiz = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setError('');
    try {
      const res = await apiFetch<QuizSubmitResult>('/api/quizzes/submit', {
        method: 'POST',
        body: JSON.stringify({ category: 'smart-learning', answers }),
      });
      setQuizResult(res);
      await loadData();
      onProgressChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz submission failed.');
    }
  };

  const handleAskExplanation = async (questionId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setExplainingId(questionId);
    setError('');
    try {
      const res = await apiFetch<{ explanation: string }>('/api/ai/explain', {
        method: 'POST',
        body: JSON.stringify({ questionId }),
      });
      setAiExplanations((prev) => ({ ...prev, [questionId]: res.explanation }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch AI explanation.');
    } finally {
      setExplainingId(null);
    }
  };

  const doneCount = plans.filter((p) => p.completed === 1).length;
  const pct = plans.length > 0 ? Math.round((doneCount / plans.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Smart Learning
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            AI study planner, weekly timetable, structured notes, and daily recall quizzes.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
          {(
            [
              ['planner', 'Study Planner'],
              ['notes', 'Notes'],
              ['quiz', 'Daily Quiz'],
            ] as Array<[Tab, string]>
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

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'planner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-6">
            <form
              onSubmit={handleGeneratePlan}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
            >
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  AI Study Plan Generator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Automatically builds and saves focused weekly timetable blocks.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Subjects
                </label>
                <input
                  type="text"
                  value={aiSubjects}
                  onChange={(e) => setAiSubjects(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Hours / day
                  </label>
                  <input
                    type="number"
                    min="0.5"
                    max="12"
                    step="0.5"
                    value={aiHours}
                    onChange={(e) => setAiHours(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Current completion
                  </label>
                  <div className="h-[38px] flex items-center px-3 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                    {user ? `${pct}%` : '—'}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Learning goal
                </label>
                <input
                  type="text"
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={generating}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                {generating && <Loader2 className="w-4 h-4 animate-spin" />}
                {user ? 'Generate weekly plan' : 'Sign in to generate plan'}
              </button>
            </form>

            <form
              onSubmit={handleAddManualPlan}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3"
            >
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Add timetable slot
              </h3>
              <input
                type="text"
                placeholder="Subject (e.g., Linear Algebra)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                required
              />
              <input
                type="text"
                placeholder="Topic focus"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                required
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={dayOfWeek}
                  onChange={(e) => setDayOfWeek(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {DAYS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                />
                <input
                  type="number"
                  min="15"
                  max="240"
                  step="15"
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add session
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Weekly timetable
              </h3>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {doneCount} / {plans.length} completed
              </span>
            </div>

            {!user ? (
              <p className="py-10 text-sm text-slate-500 dark:text-slate-400">
                Sign in to view and manage your saved weekly timetable.
              </p>
            ) : plans.length === 0 ? (
              <p className="py-10 text-sm text-slate-500 dark:text-slate-400">
                No study sessions yet. Generate one with AI or add a manual slot on the left.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {plans.map((p) => {
                  const done = p.completed === 1;
                  return (
                    <li key={p.id} className="py-3.5 flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => togglePlan(p)}
                          aria-label={done ? 'Mark session incomplete' : 'Mark session complete'}
                          className="mt-0.5 text-slate-400 hover:text-blue-600 transition-colors shrink-0"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-sm font-medium ${done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                            {p.subject} — {p.topic}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            {p.day_of_week} · {p.time_slot} · {p.duration_minutes} min
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deletePlan(p.id)}
                        aria-label={`Delete ${p.subject} session`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddNote}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3"
          >
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">New study note</h3>
            <input
              type="text"
              placeholder="Subject"
              value={noteSubject}
              onChange={(e) => setNoteSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              required
            />
            <input
              type="text"
              placeholder="Note title"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              required
            />
            <textarea
              rows={6}
              placeholder="Write key formulas, concepts, or lecture takeaways..."
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 resize-y"
              required
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {user ? 'Save note' : 'Sign in to save notes'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {!user ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-slate-500 dark:text-slate-400">
                Sign in to access your private subject notes.
              </div>
            ) : notes.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-sm text-slate-500 dark:text-slate-400">
                No notes yet. Save your first revision summary on the left.
              </div>
            ) : (
              notes.map((n) => (
                <article
                  key={n.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {n.subject} · Saved {n.updated_at.slice(0, 10)}
                      </p>
                      <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                        {n.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteNote(n.id)}
                      aria-label={`Delete note ${n.title}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {n.content}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            {questions.map((q, idx) => {
              const result = quizResult?.results.find((r) => r.id === q.id);
              return (
                <div
                  key={q.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Question {idx + 1} · {q.topic}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{q.question}</p>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = answers[q.id] === optIdx;
                      const isCorrectOpt = result && result.answerIndex === optIdx;
                      const isWrongPick = result && picked && !result.correct;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            if (quizResult) return;
                            setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
                          }}
                          className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors ${
                            isCorrectOpt
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                              : isWrongPick
                                ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                                : picked
                                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {result && (
                    <div className="pt-2 space-y-2">
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong className={result.correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                          {result.correct ? 'Correct.' : 'Review:'}
                        </strong>{' '}
                        {result.explanation}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleAskExplanation(q.id)}
                        disabled={explainingId === q.id}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1.5"
                      >
                        {explainingId === q.id && <Loader2 className="w-3 h-3 animate-spin" />}
                        Ask AI for a deeper explanation
                      </button>
                      {aiExplanations[q.id] && (
                        <p className="rounded-lg bg-slate-50 dark:bg-slate-800 p-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                          {aiExplanations[q.id]}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex items-center gap-3">
              {!quizResult ? (
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
                >
                  {user ? 'Submit quiz' : 'Sign in to submit quiz'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setQuizResult(null);
                    setAiExplanations({});
                  }}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Retake quiz
                </button>
              )}
              {quizResult && (
                <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                  Score: {quizResult.score} / {quizResult.total}
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent quiz scores
            </h3>
            {!user || attempts.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Completed quiz scores appear here to track recall progress over time.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.slice(0, 8).map((a) => (
                  <li key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{a.created_at.slice(0, 10)}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {a.score}/{a.total} ({Math.round((a.score / a.total) * 100)}%)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
