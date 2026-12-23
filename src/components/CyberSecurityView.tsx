import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type {
  CurriculumCatalog,
  LogAnalysisResponse,
  ModuleProgressRow,
  QuizQuestionPublic,
  QuizSubmitResult,
  User,
} from '../types.ts';

interface CyberSecurityViewProps {
  user: User | null;
  catalog: CurriculumCatalog | null;
  onRequireAuth: () => void;
  onProgressChange: () => void;
}

const SAMPLE_LOG = `2026-12-22 10:12:04 sshd[1402]: Failed password for invalid user admin from 203.0.113.42 port 51204 ssh2
2026-12-22 10:12:06 sshd[1404]: Failed password for invalid user admin from 203.0.113.42 port 51208 ssh2
2026-12-22 10:12:09 sshd[1408]: Failed password for root from 203.0.113.42 port 51212 ssh2
2026-12-22 10:14:21 nginx: 198.51.100.7 GET /search?q=' OR 1=1-- HTTP/1.1 400
2026-12-22 10:16:02 app: 192.0.2.15 GET /assets/logo.png HTTP/1.1 200
2026-12-22 10:17:44 app: 198.51.100.19 GET /docs/../../etc/passwd HTTP/1.1 403`;

const PYTHON_SNIPPET = `import re
from collections import Counter

failed_ips = Counter()
pattern = re.compile(r"Failed password.*from (\\d+\\.\\d+\\.\\d+\\.\\d+)")

with open("sample_auth.log", "r", encoding="utf-8") as fh:
    for line in fh:
        match = pattern.search(line)
        if match:
            failed_ips[match.group(1)] += 1

for ip, count in failed_ips.most_common(5):
    print(f"{ip}: {count} failed attempts")`;

export function CyberSecurityView({ user, catalog, onRequireAuth, onProgressChange }: CyberSecurityViewProps) {
  const [tab, setTab] = useState<'roadmap' | 'lab' | 'quiz'>('roadmap');
  const [progress, setProgress] = useState<ModuleProgressRow[]>([]);
  const [logText, setLogText] = useState(SAMPLE_LOG);
  const [analysis, setAnalysis] = useState<LogAnalysisResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const [questions, setQuestions] = useState<QuizQuestionPublic[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ questions: QuizQuestionPublic[] }>('/api/quizzes/questions?category=cybersecurity')
      .then((res) => setQuestions(res.questions))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setProgress([]);
      return;
    }
    apiFetch<{ items: ModuleProgressRow[] }>('/api/progress/modules')
      .then((res) => setProgress(res.items))
      .catch(() => {});
  }, [user]);

  const isDone = (key: string) =>
    progress.some((p) => p.module === 'security' && p.item_key === key && p.completed === 1);

  const toggleStage = async (key: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const next = !isDone(key);
    await apiFetch('/api/progress/modules', {
      method: 'PUT',
      body: JSON.stringify({ module: 'security', item_key: key, completed: next, proficiency: next ? 100 : 0 }),
    });
    const res = await apiFetch<{ items: ModuleProgressRow[] }>('/api/progress/modules');
    setProgress(res.items);
    onProgressChange();
  };

  const handleAnalyzeLog = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setAnalyzing(true);
    setError('');
    try {
      const res = await apiFetch<LogAnalysisResponse>('/api/security/analyze-log', {
        method: 'POST',
        body: JSON.stringify({ logText }),
      });
      setAnalysis(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze log sample.');
    } finally {
      setAnalyzing(false);
    }
  };

  const submitQuiz = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    try {
      const res = await apiFetch<QuizSubmitResult>('/api/quizzes/submit', {
        method: 'POST',
        body: JSON.stringify({ category: 'cybersecurity', answers }),
      });
      setQuizResult(res);
      onProgressChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quiz submission failed.');
    }
  };

  const roadmap = catalog?.securityRoadmap ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white">
            Cyber Security
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Defensive security fundamentals, networking, Python automation, and safe offline log analysis.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 self-start">
          {(
            [
              ['roadmap', 'Roadmap & Concepts'],
              ['lab', 'Log Analysis Lab'],
              ['quiz', 'Security Quiz'],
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

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Defensive learning roadmap
            </h3>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {roadmap.map((step) => {
                const done = isDone(step.key);
                return (
                  <li key={step.key} className="py-4 flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStage(step.key)}
                      className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="w-5 h-5" />
                      )}
                    </button>
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{step.stage}</p>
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
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Python for defensive log parsing
              </h3>
              <pre className="overflow-x-auto rounded-lg bg-slate-900 dark:bg-slate-950 border border-slate-800 p-3.5 text-xs font-mono text-slate-100 leading-5">
                <code>{PYTHON_SNIPPET}</code>
              </pre>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Safe practice resources
              </h3>
              <p>OWASP Top 10 documentation — defensive web vulnerability reference.</p>
              <p>PortSwigger Web Security Academy — authorized sandbox learning labs.</p>
              <p>NIST Cybersecurity Framework — industry risk management standards.</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'lab' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Educational log triage lab
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Inspect sample server or auth log text locally. No external scanning is performed.
              </p>
            </div>
            <textarea
              rows={9}
              value={logText}
              onChange={(e) => setLogText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-950 text-slate-100 p-3 font-mono text-xs leading-5 focus:outline-none focus:ring-2 focus:ring-blue-600/40"
            />
            <button
              type="button"
              onClick={handleAnalyzeLog}
              disabled={analyzing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              {analyzing && <Loader2 className="w-4 h-4 animate-spin" />}
              {user ? 'Analyze sample log' : 'Sign in to run analysis'}
            </button>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Inspection findings
            </h3>
            {!analysis ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Run the analyzer on the sample logs to highlight repeated failed logins, SQLi patterns, XSS markers, or traversal indicators.
              </p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-700 dark:text-slate-300">{analysis.summary}</p>
                {analysis.bruteForceIps.length > 0 && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
                    Repeated failures detected:{' '}
                    {analysis.bruteForceIps.map((b) => `${b.ip} (${b.count} attempts)`).join(', ')}
                  </div>
                )}
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {analysis.findings.map((f, idx) => (
                    <li key={`${f.line}-${idx}`} className="py-2.5 space-y-0.5">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        <span
                          className={
                            f.severity === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : f.severity === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {f.severity.toUpperCase()}
                        </span>{' '}
                        · {f.category} · Line {f.line}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{f.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="max-w-3xl space-y-4">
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
                          if (!quizResult) setAnswers((prev) => ({ ...prev, [q.id]: optIdx }));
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
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                    {result.explanation}
                  </p>
                )}
              </div>
            );
          })}
          <div className="flex items-center gap-3">
            {!quizResult ? (
              <button
                type="button"
                onClick={submitQuiz}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white"
              >
                {user ? 'Submit security quiz' : 'Sign in to submit quiz'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setQuizResult(null);
                }}
                className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-200"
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
      )}
    </div>
  );
}
