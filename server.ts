import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  CAREER_ROADMAP,
  db,
  DSA_TOPICS,
  QUIZ_BANK,
  SECURITY_ROADMAP,
  seedStarterWorkspace,
  SKILLS_CATALOG,
} from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  hashPassword,
  requireAuth,
  resolveSessionUser,
  setSessionCookie,
  verifyCsrfForCookieMutation,
  verifyPassword,
} from './server/auth.ts';
import {
  generateAiStudyPlan,
  generateConceptExplanation,
  generateResumeFeedback,
  generateStudentChatReply,
} from './server/gemini.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(verifyCsrfForCookieMutation);
app.use(resolveSessionUser);

function parseId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function getLastNDays(n: number): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

// ---------- AUTH ROUTES ----------
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  major: z.string().trim().min(2).max(80).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(120),
  password: z.string().min(1, 'Password is required.').max(128),
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = hashPassword(parsed.data.password);
  const major = parsed.data.major || 'Computer Science';
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, major) VALUES (?, ?, ?, ?)')
    .run(parsed.data.name, email, passwordHash, major);
  const userId = Number(result.lastInsertRowid);
  seedStarterWorkspace(userId);

  const token = createSession(userId);
  setSessionCookie(res, token);

  const user = db
    .prepare('SELECT id, name, email, major, daily_goal_minutes, created_at FROM users WHERE id = ?')
    .get(userId);
  res.status(201).json({ user });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login details.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const row = db
    .prepare(
      'SELECT id, name, email, password_hash, major, daily_goal_minutes, created_at FROM users WHERE email = ?'
    )
    .get(email) as
    | {
        id: number;
        name: string;
        email: string;
        password_hash: string;
        major: string;
        daily_goal_minutes: number;
        created_at: string;
      }
    | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  const token = createSession(row.id);
  setSessionCookie(res, token);
  res.json({
    user: {
      id: row.id,
      name: row.name,
      email: row.email,
      major: row.major,
      daily_goal_minutes: row.daily_goal_minutes,
      created_at: row.created_at,
    },
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  if (req.sessionTokenHash) {
    deleteSession(req.sessionTokenHash);
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  res.json({ user: req.user ?? null });
});

app.patch('/api/account/profile', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    major: z.string().trim().min(2).max(80),
    daily_goal_minutes: z.number().int().min(15).max(720),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  db.prepare('UPDATE users SET name = ?, major = ?, daily_goal_minutes = ? WHERE id = ?').run(
    parsed.data.name,
    parsed.data.major,
    parsed.data.daily_goal_minutes,
    req.user!.id
  );
  const updated = db
    .prepare('SELECT id, name, email, major, daily_goal_minutes, created_at FROM users WHERE id = ?')
    .get(req.user!.id);
  res.json({ user: updated });
});

// ---------- PUBLIC CURRICULUM CATALOGS ----------
app.get('/api/quizzes/questions', (req: Request, res: Response) => {
  const category = req.query.category === 'cybersecurity' ? 'cybersecurity' : 'smart-learning';
  const items = QUIZ_BANK.filter((q) => q.category === category).map(({ answerIndex: _a, ...rest }) => rest);
  res.json({ questions: items });
});

app.get('/api/catalog/curriculum', (_req: Request, res: Response) => {
  res.json({
    careerRoadmap: CAREER_ROADMAP,
    skillsCatalog: SKILLS_CATALOG,
    dsaTopics: DSA_TOPICS,
    securityRoadmap: SECURITY_ROADMAP,
  });
});

// ---------- GEMINI AI CHATBOT ----------
app.get('/api/chat/history', requireAuth, (req: Request, res: Response) => {
  const messages = db
    .prepare('SELECT id, role, content, created_at FROM chat_messages WHERE user_id = ? ORDER BY id ASC LIMIT 100')
    .all(req.user!.id);
  res.json({ messages });
});

app.delete('/api/chat/history', requireAuth, (req: Request, res: Response) => {
  db.prepare('DELETE FROM chat_messages WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

app.post('/api/chat', requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({
    message: z.string().trim().min(1, 'Please enter a message.').max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat message.' });
    return;
  }

  const userId = req.user!.id;
  const history = db
    .prepare('SELECT role, content FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 12')
    .all(userId) as Array<{ role: 'user' | 'assistant'; content: string }>;
  history.reverse();

  try {
    const reply = await generateStudentChatReply(parsed.data.message, history, {
      name: req.user!.name,
      major: req.user!.major,
    });

    const userMsgRes = db
      .prepare('INSERT INTO chat_messages (user_id, role, content) VALUES (?, ?, ?)')
      .run(userId, 'user', parsed.data.message);
    const botMsgRes = db
      .prepare('INSERT INTO chat_messages (user_id, role, content) VALUES (?, ?, ?)')
      .run(userId, 'assistant', reply);

    const userMessage = db
      .prepare('SELECT id, role, content, created_at FROM chat_messages WHERE id = ?')
      .get(Number(userMsgRes.lastInsertRowid));
    const assistantMessage = db
      .prepare('SELECT id, role, content, created_at FROM chat_messages WHERE id = ?')
      .get(Number(botMsgRes.lastInsertRowid));

    res.json({ userMessage, assistantMessage });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI right now.';
    res.status(502).json({ error: msg });
  }
});

// ---------- AI STUDY PLANNER, EXPLAINER & RESUME ----------
app.post('/api/ai/study-plan', requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({
    subjects: z.string().trim().min(2).max(240),
    hoursPerDay: z.number().min(0.5).max(12),
    goal: z.string().trim().min(2).max(240),
    saveToTimetable: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter subjects, daily hours (0.5-12), and a learning goal.' });
    return;
  }

  try {
    const generated = await generateAiStudyPlan(
      parsed.data.subjects,
      parsed.data.hoursPerDay,
      parsed.data.goal
    );
    if (parsed.data.saveToTimetable !== false) {
      const insert = db.prepare(
        'INSERT INTO study_plans (user_id, subject, topic, day_of_week, time_slot, duration_minutes, completed) VALUES (?, ?, ?, ?, ?, ?, 0)'
      );
      for (const s of generated) {
        insert.run(req.user!.id, s.subject, s.topic, s.day_of_week, s.time_slot, s.duration_minutes);
      }
    }
    const plans = db
      .prepare('SELECT * FROM study_plans WHERE user_id = ? ORDER BY id DESC')
      .all(req.user!.id);
    res.json({ generated, plans });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Study plan generation failed.' });
  }
});

app.post('/api/ai/explain', requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({ questionId: z.string().min(1).max(40) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid question identifier.' });
    return;
  }
  const q = QUIZ_BANK.find((item) => item.id === parsed.data.questionId);
  if (!q) {
    res.status(404).json({ error: 'Quiz question not found.' });
    return;
  }
  try {
    const explanation = await generateConceptExplanation(q.question, q.options[q.answerIndex], q.topic);
    res.json({ explanation });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to fetch AI explanation.' });
  }
});

app.post('/api/ai/resume-review', requireAuth, async (req: Request, res: Response) => {
  const schema = z.object({
    resumeText: z.string().trim().min(20, 'Paste at least a short resume summary (20+ chars).').max(4000),
    targetRole: z.string().trim().min(2).max(120),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Provide resume details and target role.' });
    return;
  }
  try {
    const feedback = await generateResumeFeedback(parsed.data.resumeText, parsed.data.targetRole);
    res.json({ feedback });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Resume review failed.' });
  }
});

// ---------- STUDY PLANS ----------
app.get('/api/study-plans', requireAuth, (req: Request, res: Response) => {
  const plans = db.prepare('SELECT * FROM study_plans WHERE user_id = ? ORDER BY id DESC').all(req.user!.id);
  res.json({ plans });
});

app.post('/api/study-plans', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    subject: z.string().trim().min(1).max(80),
    topic: z.string().trim().min(1).max(160),
    day_of_week: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
    time_slot: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format.'),
    duration_minutes: z.number().int().min(15).max(300),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid study plan item.' });
    return;
  }
  const result = db
    .prepare(
      'INSERT INTO study_plans (user_id, subject, topic, day_of_week, time_slot, duration_minutes, completed) VALUES (?, ?, ?, ?, ?, ?, 0)'
    )
    .run(
      req.user!.id,
      parsed.data.subject,
      parsed.data.topic,
      parsed.data.day_of_week,
      parsed.data.time_slot,
      parsed.data.duration_minutes
    );
  const plan = db.prepare('SELECT * FROM study_plans WHERE id = ? AND user_id = ?').get(Number(result.lastInsertRowid), req.user!.id);
  res.status(201).json({ plan });
});

app.patch('/api/study-plans/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  const schema = z.object({ completed: z.boolean() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid completion state.' });
    return;
  }
  const info = db
    .prepare('UPDATE study_plans SET completed = ? WHERE id = ? AND user_id = ?')
    .run(parsed.data.completed ? 1 : 0, id, req.user!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Study session not found.' });
    return;
  }
  res.json({ ok: true });
});

app.delete('/api/study-plans/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid ID.' });
    return;
  }
  db.prepare('DELETE FROM study_plans WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

// ---------- NOTES ----------
app.get('/api/notes', requireAuth, (req: Request, res: Response) => {
  const notes = db.prepare('SELECT * FROM notes WHERE user_id = ? ORDER BY updated_at DESC, id DESC').all(req.user!.id);
  res.json({ notes });
});

app.post('/api/notes', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    subject: z.string().trim().min(1).max(60),
    title: z.string().trim().min(1).max(120),
    content: z.string().trim().min(1).max(5000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Fill in subject, title, and note content.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO notes (user_id, subject, title, content) VALUES (?, ?, ?, ?)')
    .run(req.user!.id, parsed.data.subject, parsed.data.title, parsed.data.content);
  const note = db.prepare('SELECT * FROM notes WHERE id = ? AND user_id = ?').get(Number(result.lastInsertRowid), req.user!.id);
  res.status(201).json({ note });
});

app.delete('/api/notes/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid note ID.' });
    return;
  }
  db.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

// ---------- QUIZZES ----------
app.post('/api/quizzes/submit', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    category: z.enum(['smart-learning', 'cybersecurity']),
    answers: z.record(z.string(), z.number().int().min(0).max(3)),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid quiz submission.' });
    return;
  }

  const questions = QUIZ_BANK.filter((q) => q.category === parsed.data.category);
  let score = 0;
  const results = questions.map((q) => {
    const selected = parsed.data.answers[q.id];
    const correct = selected === q.answerIndex;
    if (correct) score++;
    return {
      id: q.id,
      topic: q.topic,
      selectedIndex: selected ?? null,
      answerIndex: q.answerIndex,
      correct,
      explanation: q.explanation,
    };
  });

  db.prepare('INSERT INTO quiz_attempts (user_id, category, score, total) VALUES (?, ?, ?, ?)').run(
    req.user!.id,
    parsed.data.category,
    score,
    questions.length
  );

  res.json({ score, total: questions.length, results });
});

app.get('/api/quizzes/attempts', requireAuth, (req: Request, res: Response) => {
  const attempts = db
    .prepare('SELECT * FROM quiz_attempts WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(req.user!.id);
  res.json({ attempts });
});

// ---------- MODULE PROGRESS (CAREER, SKILLS, DSA, CYBER) ----------
app.get('/api/progress/modules', requireAuth, (req: Request, res: Response) => {
  const rows = db
    .prepare('SELECT module, item_key, completed, proficiency FROM module_progress WHERE user_id = ?')
    .all(req.user!.id);
  res.json({ items: rows });
});

app.put('/api/progress/modules', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    module: z.enum(['career', 'security', 'dsa', 'skill']),
    item_key: z.string().trim().min(1).max(60),
    completed: z.boolean().optional(),
    proficiency: z.number().int().min(0).max(100).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid progress update.' });
    return;
  }

  db.prepare(
    `INSERT INTO module_progress (user_id, module, item_key, completed, proficiency, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, module, item_key) DO UPDATE SET
       completed = excluded.completed,
       proficiency = excluded.proficiency,
       updated_at = datetime('now')`
  ).run(
    req.user!.id,
    parsed.data.module,
    parsed.data.item_key,
    parsed.data.completed ? 1 : 0,
    parsed.data.proficiency ?? (parsed.data.completed ? 100 : 0)
  );
  res.json({ ok: true });
});

// ---------- SAFE EDUCATIONAL LOG ANALYSIS MODULE ----------
app.post('/api/security/analyze-log', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    logText: z.string().trim().min(1, 'Paste at least one log line to inspect.').max(12000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid log text.' });
    return;
  }

  const lines = parsed.data.logText.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 200);
  const ipFailureCount = new Map<string, number>();
  const findings: Array<{ severity: 'low' | 'medium' | 'high'; category: string; line: number; detail: string }> = [];

  lines.forEach((line, idx) => {
    const lower = line.toLowerCase();
    const ipMatch = line.match(/\b(\d{1,3}(?:\.\d{1,3}){3})\b/);
    const ip = ipMatch?.[1];

    if (lower.includes('failed password') || lower.includes('invalid user') || lower.includes('401 unauthorized')) {
      if (ip) ipFailureCount.set(ip, (ipFailureCount.get(ip) || 0) + 1);
      findings.push({
        severity: 'medium',
        category: 'Authentication Failure',
        line: idx + 1,
        detail: ip ? `Failed auth recorded from ${ip}.` : 'Authentication failure event detected.',
      });
    }
    if (/(\bunion\s+select\b|\bor\s+1\s*=\s*1\b|'--|\bdrop\s+table\b)/i.test(line)) {
      findings.push({
        severity: 'high',
        category: 'Possible SQL Injection Pattern',
        line: idx + 1,
        detail: 'Suspicious SQL metacharacters appear in this request log line.',
      });
    }
    if (/(<script|\bjavascript:|onerror=)/i.test(line)) {
      findings.push({
        severity: 'high',
        category: 'Possible XSS Payload',
        line: idx + 1,
        detail: 'Script-like markup detected in log input; verify output escaping.',
      });
    }
    if (/\.\.\/\.\.\//.test(line) || /\/etc\/passwd/i.test(line)) {
      findings.push({
        severity: 'high',
        category: 'Path Traversal Indicator',
        line: idx + 1,
        detail: 'Directory traversal pattern detected in request path.',
      });
    }
    if (lower.includes('500 internal server error') || lower.includes('error')) {
      findings.push({
        severity: 'low',
        category: 'Server Error Event',
        line: idx + 1,
        detail: 'Error-level entry logged; review application stack trace safely.',
      });
    }
  });

  const bruteForceIps = Array.from(ipFailureCount.entries())
    .filter(([, count]) => count >= 3)
    .map(([ip, count]) => ({ ip, count }));

  res.json({
    totalLines: lines.length,
    findings: findings.slice(0, 40),
    bruteForceIps,
    summary:
      findings.length === 0
        ? 'No suspicious patterns matched in the supplied sample log.'
        : `Identified ${findings.length} notable log entries across ${lines.length} lines.`,
  });
});

// ---------- PRODUCTIVITY: TASKS, HABITS, EVENTS, POMODORO ----------
app.get('/api/tasks', requireAuth, (req: Request, res: Response) => {
  const tasks = db.prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY completed ASC, id DESC').all(req.user!.id);
  res.json({ tasks });
});

app.post('/api/tasks', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(1).max(160),
    category: z.string().trim().min(1).max(50).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    due_date: z.string().max(20).optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid task title.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO tasks (user_id, title, category, priority, due_date, completed) VALUES (?, ?, ?, ?, ?, 0)')
    .run(
      req.user!.id,
      parsed.data.title,
      parsed.data.category || 'General',
      parsed.data.priority || 'medium',
      parsed.data.due_date || null
    );
  const task = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(Number(result.lastInsertRowid), req.user!.id);
  res.status(201).json({ task });
});

app.patch('/api/tasks/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }
  const schema = z.object({
    completed: z.boolean().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid update.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, req.user!.id) as
    | { completed: number; priority: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Task not found.' });
    return;
  }
  db.prepare('UPDATE tasks SET completed = ?, priority = ? WHERE id = ? AND user_id = ?').run(
    parsed.data.completed !== undefined ? (parsed.data.completed ? 1 : 0) : existing.completed,
    parsed.data.priority ?? existing.priority,
    id,
    req.user!.id
  );
  const updated = db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(id, req.user!.id);
  res.json({ task: updated });
});

app.delete('/api/tasks/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid task ID.' });
    return;
  }
  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

app.get('/api/habits', requireAuth, (req: Request, res: Response) => {
  const days = getLastNDays(7);
  const habits = db
    .prepare('SELECT id, title, target_per_week, created_at FROM habits WHERE user_id = ? ORDER BY id ASC')
    .all(req.user!.id) as Array<{ id: number; title: string; target_per_week: number; created_at: string }>;
  const logs = db
    .prepare('SELECT habit_id, log_date FROM habit_logs WHERE user_id = ? AND log_date >= ?')
    .all(req.user!.id, days[0]) as Array<{ habit_id: number; log_date: string }>;

  const logSet = new Set(logs.map((l) => `${l.habit_id}:${l.log_date}`));
  res.json({
    days,
    habits: habits.map((h) => ({
      ...h,
      checks: days.map((d) => ({ date: d, done: logSet.has(`${h.id}:${d}`) })),
    })),
  });
});

app.post('/api/habits', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(120),
    target_per_week: z.number().int().min(1).max(7).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid habit title.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO habits (user_id, title, target_per_week) VALUES (?, ?, ?)')
    .run(req.user!.id, parsed.data.title, parsed.data.target_per_week ?? 5);
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

app.post('/api/habits/:id/toggle', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  const schema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
  const parsed = schema.safeParse(req.body);
  if (!id || !parsed.success) {
    res.status(400).json({ error: 'Invalid habit toggle request.' });
    return;
  }
  const owns = db.prepare('SELECT id FROM habits WHERE id = ? AND user_id = ?').get(id, req.user!.id);
  if (!owns) {
    res.status(404).json({ error: 'Habit not found.' });
    return;
  }
  const existing = db
    .prepare('SELECT id FROM habit_logs WHERE habit_id = ? AND user_id = ? AND log_date = ?')
    .get(id, req.user!.id, parsed.data.date);
  if (existing) {
    db.prepare('DELETE FROM habit_logs WHERE habit_id = ? AND user_id = ? AND log_date = ?').run(
      id,
      req.user!.id,
      parsed.data.date
    );
    res.json({ done: false });
  } else {
    db.prepare('INSERT INTO habit_logs (habit_id, user_id, log_date) VALUES (?, ?, ?)').run(
      id,
      req.user!.id,
      parsed.data.date
    );
    res.json({ done: true });
  }
});

app.delete('/api/habits/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid habit ID.' });
    return;
  }
  db.prepare('DELETE FROM habits WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

app.get('/api/events', requireAuth, (req: Request, res: Response) => {
  const events = db
    .prepare('SELECT * FROM calendar_events WHERE user_id = ? ORDER BY event_date ASC, event_time ASC')
    .all(req.user!.id);
  res.json({ events });
});

app.post('/api/events', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    title: z.string().trim().min(1).max(120),
    event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    event_time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    category: z.string().trim().min(1).max(40).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter event title and valid date.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO calendar_events (user_id, title, event_date, event_time, category) VALUES (?, ?, ?, ?, ?)')
    .run(
      req.user!.id,
      parsed.data.title,
      parsed.data.event_date,
      parsed.data.event_time || '09:00',
      parsed.data.category || 'Study'
    );
  const event = db.prepare('SELECT * FROM calendar_events WHERE id = ? AND user_id = ?').get(Number(result.lastInsertRowid), req.user!.id);
  res.status(201).json({ event });
});

app.delete('/api/events/:id', requireAuth, (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(400).json({ error: 'Invalid event ID.' });
    return;
  }
  db.prepare('DELETE FROM calendar_events WHERE id = ? AND user_id = ?').run(id, req.user!.id);
  res.json({ ok: true });
});

app.get('/api/pomodoro/sessions', requireAuth, (req: Request, res: Response) => {
  const sessions = db
    .prepare('SELECT * FROM pomodoro_sessions WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ sessions });
});

app.post('/api/pomodoro/sessions', requireAuth, (req: Request, res: Response) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(100).optional(),
    minutes: z.number().int().min(1).max(180),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid focus session duration.' });
    return;
  }
  const result = db
    .prepare('INSERT INTO pomodoro_sessions (user_id, label, minutes) VALUES (?, ?, ?)')
    .run(req.user!.id, parsed.data.label || 'Focus Session', parsed.data.minutes);
  const session = db
    .prepare('SELECT * FROM pomodoro_sessions WHERE id = ? AND user_id = ?')
    .get(Number(result.lastInsertRowid), req.user!.id);
  res.status(201).json({ session });
});

// ---------- DASHBOARD & PROGRESS ANALYTICS ----------
app.get('/api/dashboard/summary', requireAuth, (req: Request, res: Response) => {
  const userId = req.user!.id;
  const tasksTotal = (db.prepare('SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const tasksDone = (db.prepare('SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ? AND completed = 1').get(userId) as { cnt: number }).cnt;
  const plansTotal = (db.prepare('SELECT COUNT(*) as cnt FROM study_plans WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const plansDone = (db.prepare('SELECT COUNT(*) as cnt FROM study_plans WHERE user_id = ? AND completed = 1').get(userId) as { cnt: number }).cnt;
  const notesCount = (db.prepare('SELECT COUNT(*) as cnt FROM notes WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const chatCount = (db.prepare('SELECT COUNT(*) as cnt FROM chat_messages WHERE user_id = ?').get(userId) as { cnt: number }).cnt;
  const focusMinutes = (
    db.prepare('SELECT COALESCE(SUM(minutes), 0) as total FROM pomodoro_sessions WHERE user_id = ?').get(userId) as { total: number }
  ).total;
  const focusToday = (
    db
      .prepare("SELECT COALESCE(SUM(minutes), 0) as total FROM pomodoro_sessions WHERE user_id = ? AND date(completed_at) = date('now')")
      .get(userId) as { total: number }
  ).total;

  const quizStats = db
    .prepare('SELECT COUNT(*) as attempts, COALESCE(AVG(CAST(score AS FLOAT) / NULLIF(total, 0) * 100), 0) as avgPct FROM quiz_attempts WHERE user_id = ?')
    .get(userId) as { attempts: number; avgPct: number };

  const progressRows = db
    .prepare('SELECT module, item_key, completed, proficiency FROM module_progress WHERE user_id = ?')
    .all(userId) as Array<{ module: string; item_key: string; completed: number; proficiency: number }>;

  const careerDone = progressRows.filter((r) => r.module === 'career' && r.completed === 1).length;
  const securityDone = progressRows.filter((r) => r.module === 'security' && r.completed === 1).length;
  const dsaDone = progressRows.filter((r) => r.module === 'dsa' && r.completed === 1).length;

  const days = getLastNDays(7);
  const habitLogs = db
    .prepare('SELECT log_date, COUNT(*) as cnt FROM habit_logs WHERE user_id = ? AND log_date >= ? GROUP BY log_date')
    .all(userId, days[0]) as Array<{ log_date: string; cnt: number }>;
  const pomoLogs = db
    .prepare('SELECT date(completed_at) as d, SUM(minutes) as mins FROM pomodoro_sessions WHERE user_id = ? AND date(completed_at) >= ? GROUP BY date(completed_at)')
    .all(userId, days[0]) as Array<{ d: string; mins: number }>;
  const taskLogs = db
    .prepare('SELECT date(created_at) as d, SUM(completed) as done FROM tasks WHERE user_id = ? AND date(created_at) >= ? GROUP BY date(created_at)')
    .all(userId, days[0]) as Array<{ d: string; done: number }>;

  const habitMap = new Map(habitLogs.map((h) => [h.log_date, h.cnt]));
  const pomoMap = new Map(pomoLogs.map((p) => [p.d, p.mins]));
  const taskMap = new Map(taskLogs.map((t) => [t.d, t.done]));

  const weeklyActivity = days.map((dateStr) => {
    const label = new Date(dateStr + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short' });
    return {
      date: dateStr,
      day: label,
      focusMinutes: pomoMap.get(dateStr) || 0,
      habits: habitMap.get(dateStr) || 0,
      tasksDone: taskMap.get(dateStr) || 0,
    };
  });

  const skillsProgress = SKILLS_CATALOG.map((s) => {
    const match = progressRows.find((r) => r.module === 'skill' && r.item_key === s.key);
    return { ...s, proficiency: match?.proficiency ?? 0 };
  });

  const overallParts = [
    tasksTotal > 0 ? (tasksDone / tasksTotal) * 100 : 0,
    plansTotal > 0 ? (plansDone / plansTotal) * 100 : 0,
    CAREER_ROADMAP.length > 0 ? (careerDone / CAREER_ROADMAP.length) * 100 : 0,
    SECURITY_ROADMAP.length > 0 ? (securityDone / SECURITY_ROADMAP.length) * 100 : 0,
  ];
  const overallProgress = Math.round(overallParts.reduce((a, b) => a + b, 0) / overallParts.length);

  res.json({
    metrics: {
      overallProgress,
      tasksDone,
      tasksTotal,
      plansDone,
      plansTotal,
      notesCount,
      chatCount,
      focusMinutes,
      focusToday,
      dailyGoalMinutes: req.user!.daily_goal_minutes,
      quizAttempts: quizStats.attempts,
      quizAveragePct: Math.round(quizStats.avgPct),
      careerDone,
      careerTotal: CAREER_ROADMAP.length,
      securityDone,
      securityTotal: SECURITY_ROADMAP.length,
      dsaDone,
      dsaTotal: DSA_TOPICS.length,
    },
    weeklyActivity,
    skillsProgress,
    quizHistory: db
      .prepare('SELECT id, category, score, total, created_at FROM quiz_attempts WHERE user_id = ? ORDER BY id ASC LIMIT 12')
      .all(userId),
  });
});

// Unknown API routes return clean JSON 404
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NEXA AI server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
