import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'nexa.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    major TEXT NOT NULL DEFAULT 'Computer Science',
    daily_goal_minutes INTEGER NOT NULL DEFAULT 120,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS study_plans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject TEXT NOT NULL,
    topic TEXT NOT NULL,
    day_of_week TEXT NOT NULL,
    time_slot TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL DEFAULT 60,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
    due_date TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS habits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    target_per_week INTEGER NOT NULL DEFAULT 5,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS habit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    habit_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    log_date TEXT NOT NULL,
    UNIQUE(habit_id, log_date),
    FOREIGN KEY (habit_id) REFERENCES habits(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    event_date TEXT NOT NULL,
    event_time TEXT NOT NULL DEFAULT '09:00',
    category TEXT NOT NULL DEFAULT 'Study',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pomodoro_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT 'Focus Session',
    minutes INTEGER NOT NULL DEFAULT 25,
    completed_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS module_progress (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    module TEXT NOT NULL CHECK (module IN ('career', 'security', 'dsa', 'skill')),
    item_key TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    proficiency INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, module, item_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id);
  CREATE INDEX IF NOT EXISTS idx_notes_user ON notes(user_id);
  CREATE INDEX IF NOT EXISTS idx_plans_user ON study_plans(user_id);
  CREATE INDEX IF NOT EXISTS idx_chat_user ON chat_messages(user_id);
  CREATE INDEX IF NOT EXISTS idx_quiz_user ON quiz_attempts(user_id);
  CREATE INDEX IF NOT EXISTS idx_events_user ON calendar_events(user_id);
  CREATE INDEX IF NOT EXISTS idx_pomo_user ON pomodoro_sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`);

export interface QuizQuestion {
  id: string;
  category: 'smart-learning' | 'cybersecurity';
  topic: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export const QUIZ_BANK: QuizQuestion[] = [
  {
    id: 'sl-1',
    category: 'smart-learning',
    topic: 'Data Structures',
    question: 'What is the average time complexity of searching for a key in a well-sized hash table?',
    options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
    answerIndex: 0,
    explanation: 'A hash function maps keys directly to bucket indices, enabling constant-time average lookup when collisions are low.',
  },
  {
    id: 'sl-2',
    category: 'smart-learning',
    topic: 'Operating Systems',
    question: 'Which scheduling algorithm can lead to starvation if high-priority processes continuously arrive?',
    options: ['Round Robin', 'First-Come First-Served', 'Priority Scheduling', 'Shortest Job Next (equal burst)'],
    answerIndex: 2,
    explanation: 'Strict priority scheduling always picks the highest-priority ready process, potentially starving low-priority tasks unless aging is applied.',
  },
  {
    id: 'sl-3',
    category: 'smart-learning',
    topic: 'Database Systems',
    question: 'Which normal form removes partial dependencies on a composite primary key?',
    options: ['1NF', '2NF', '3NF', 'BCNF'],
    answerIndex: 1,
    explanation: 'Second Normal Form (2NF) requires that every non-prime attribute depends on the entire composite primary key, not just part of it.',
  },
  {
    id: 'sl-4',
    category: 'smart-learning',
    topic: 'Algorithms',
    question: 'Which graph traversal algorithm uses a queue and finds the shortest path in unweighted graphs?',
    options: ['Depth-First Search', 'Breadth-First Search', 'Kruskal’s Algorithm', 'Topological Sort'],
    answerIndex: 1,
    explanation: 'BFS explores vertices layer by layer using a FIFO queue, guaranteeing the shortest edge-count path in unweighted graphs.',
  },
  {
    id: 'sl-5',
    category: 'smart-learning',
    topic: 'Study Science',
    question: 'Which revision method consistently produces the strongest long-term retention for exams?',
    options: ['Rereading highlighted notes', 'Active recall with spaced repetition', 'Marathon single-night cramming', 'Copying slides word-for-word'],
    answerIndex: 1,
    explanation: 'Retrieving answers from memory across expanding intervals strengthens neural recall pathways far better than passive review.',
  },
  {
    id: 'cs-1',
    category: 'cybersecurity',
    topic: 'Core Principles',
    question: 'In the CIA triad of information security, what does Integrity guarantee?',
    options: ['Data is encrypted from all viewers', 'Data remains accurate and unaltered without authorization', 'Servers run with zero latency', 'Users never forget passwords'],
    answerIndex: 1,
    explanation: 'Integrity ensures information cannot be modified improperly or without detection, commonly verified with hashes and digital signatures.',
  },
  {
    id: 'cs-2',
    category: 'cybersecurity',
    topic: 'Networking',
    question: 'Which port is conventionally used by HTTPS encrypted web traffic?',
    options: ['22', '53', '80', '443'],
    answerIndex: 3,
    explanation: 'HTTPS runs HTTP over TLS on TCP port 443, whereas unencrypted HTTP defaults to port 80.',
  },
  {
    id: 'cs-3',
    category: 'cybersecurity',
    topic: 'Web Security',
    question: 'What is the most reliable primary defense against SQL injection?',
    options: ['Hiding database errors from users', 'Parameterized queries (prepared statements)', 'Blocking spaces in search inputs', 'Using POST instead of GET'],
    answerIndex: 1,
    explanation: 'Parameterized queries separate SQL structure from user-supplied data so input can never alter the query syntax.',
  },
  {
    id: 'cs-4',
    category: 'cybersecurity',
    topic: 'Authentication',
    question: 'Why should password hashes always include a unique per-user salt?',
    options: ['To shorten the stored password length', 'To prevent rainbow table attacks and hide duplicate passwords', 'To allow decrypting forgotten passwords', 'To speed up login queries'],
    answerIndex: 1,
    explanation: 'A unique salt ensures identical passwords produce completely different hashes, defeating precomputed lookup tables.',
  },
  {
    id: 'cs-5',
    category: 'cybersecurity',
    topic: 'Log Analysis',
    question: 'Dozens of failed SSH login entries from one IP address within a few seconds most commonly indicate:',
    options: ['Normal DNS caching', 'A brute-force or credential-stuffing attempt', 'A routine browser update', 'Disk defragmentation'],
    answerIndex: 1,
    explanation: 'Rapid consecutive authentication failures from the same source IP are a classic indicator of automated password guessing.',
  },
];

export const CAREER_ROADMAP = [
  { key: 'foundation-cs', phase: 'Phase 1', title: 'Core CS & Programming Fluency', summary: 'Master one primary language, Git version control, and basic complexity analysis.' },
  { key: 'dsa-patterns', phase: 'Phase 1', title: 'Data Structures & Problem Solving', summary: 'Solve 100+ structured problems across arrays, trees, graphs, and dynamic programming.' },
  { key: 'fullstack-build', phase: 'Phase 2', title: 'Ship 2 Full-Stack Portfolio Projects', summary: 'Design, document, test, and deploy real apps with REST APIs, auth, and persistent storage.' },
  { key: 'system-basics', phase: 'Phase 2', title: 'System Design & Databases', summary: 'Learn caching, indexing, API design, horizontal scaling, and clean schema modeling.' },
  { key: 'resume-linkedin', phase: 'Phase 3', title: 'Impact-Driven Resume & GitHub', summary: 'Quantify project outcomes, polish READMEs, and tailor resumes per internship role.' },
  { key: 'mock-interviews', phase: 'Phase 3', title: 'Technical & HR Mock Interviews', summary: 'Practice STAR behavioral stories and live whiteboarding with timed explanations.' },
];

export const SKILLS_CATALOG = [
  { key: 'python', name: 'Python', area: 'Programming' },
  { key: 'typescript', name: 'TypeScript / JS', area: 'Web Engineering' },
  { key: 'sql', name: 'SQL & Relational DBs', area: 'Backend' },
  { key: 'git', name: 'Git & GitHub Workflows', area: 'Tooling' },
  { key: 'dsa', name: 'Algorithms & DSA', area: 'Problem Solving' },
  { key: 'security', name: 'Web & API Security', area: 'Defense' },
];

export const DSA_TOPICS = [
  { key: 'arrays-hashing', title: 'Arrays & Hashing', count: '18 core patterns' },
  { key: 'two-pointers', title: 'Two Pointers & Sliding Window', count: '14 core patterns' },
  { key: 'stacks-queues', title: 'Stacks, Queues & Linked Lists', count: '16 core patterns' },
  { key: 'trees-bst', title: 'Binary Trees & BST Traversal', count: '20 core patterns' },
  { key: 'graphs-bfs-dfs', title: 'Graphs (BFS, DFS, Dijkstra)', count: '15 core patterns' },
  { key: 'dynamic-programming', title: 'Dynamic Programming & Greedy', count: '22 core patterns' },
];

export const SECURITY_ROADMAP = [
  { key: 'sec-cia', stage: 'Stage 1', title: 'Security Foundations & CIA Triad', summary: 'Confidentiality, integrity, availability, least privilege, and threat modeling.' },
  { key: 'sec-net', stage: 'Stage 1', title: 'Networking Fundamentals', summary: 'TCP/IP model, DNS resolution, HTTP/HTTPS, TLS handshakes, and firewalls.' },
  { key: 'sec-linux', stage: 'Stage 2', title: 'Linux Permissions & Hardening', summary: 'Users, groups, SSH key auth, systemd services, and firewall basics.' },
  { key: 'sec-owasp', stage: 'Stage 2', title: 'OWASP Top 10 Defensive Concepts', summary: 'Understand injection, broken access control, XSS, CSRF, and safe mitigations.' },
  { key: 'sec-python', stage: 'Stage 3', title: 'Python for Defensive Automation', summary: 'Parse logs, validate hashes, check file integrity, and automate security reports.' },
  { key: 'sec-logs', stage: 'Stage 3', title: 'Log Analysis & Incident Triage', summary: 'Read auth, proxy, and server logs to identify anomalies and draft timelines.' },
];

export function seedStarterWorkspace(userId: number): void {
  const existingTasks = db.prepare('SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ?').get(userId) as { cnt: number };
  if (existingTasks.cnt > 0) return;

  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const insertTask = db.prepare('INSERT INTO tasks (user_id, title, category, priority, due_date, completed) VALUES (?, ?, ?, ?, ?, ?)');
  insertTask.run(userId, 'Review Graph BFS and DFS notes', 'Smart Learning', 'high', today, 1);
  insertTask.run(userId, 'Complete 2 sliding window DSA problems', 'Career Growth', 'medium', today, 0);
  insertTask.run(userId, 'Analyze sample auth logs in Cyber Lab', 'Cyber Security', 'medium', tomorrow, 0);
  insertTask.run(userId, 'Refine GitHub README for semester project', 'Career Growth', 'low', tomorrow, 0);

  const insertPlan = db.prepare('INSERT INTO study_plans (user_id, subject, topic, day_of_week, time_slot, duration_minutes, completed) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insertPlan.run(userId, 'Data Structures', 'Trees, Heaps & Priority Queues', 'Monday', '09:00', 90, 1);
  insertPlan.run(userId, 'Operating Systems', 'CPU Scheduling & Deadlocks', 'Tuesday', '10:30', 60, 0);
  insertPlan.run(userId, 'Computer Networks', 'TCP Handshake, DNS & TLS', 'Wednesday', '14:00', 75, 0);
  insertPlan.run(userId, 'Database Systems', 'Normalization & Indexing', 'Thursday', '11:00', 60, 0);
  insertPlan.run(userId, 'Cyber Security', 'OWASP Top 10 & Log Triage', 'Friday', '15:00', 90, 0);

  const insertHabit = db.prepare('INSERT INTO habits (user_id, title, target_per_week) VALUES (?, ?, ?)');
  const h1 = Number(insertHabit.run(userId, 'Daily 25m deep focus block', 6).lastInsertRowid);
  const h2 = Number(insertHabit.run(userId, 'Solve one coding problem', 5).lastInsertRowid);
  insertHabit.run(userId, 'Summarize key lecture takeaways', 5);

  const insertHabitLog = db.prepare('INSERT OR IGNORE INTO habit_logs (habit_id, user_id, log_date) VALUES (?, ?, ?)');
  insertHabitLog.run(h1, userId, today);
  insertHabitLog.run(h2, userId, today);

  const insertNote = db.prepare('INSERT INTO notes (user_id, subject, title, content) VALUES (?, ?, ?, ?)');
  insertNote.run(
    userId,
    'Data Structures',
    'BFS vs DFS Quick Reference',
    'Use BFS (Queue) for shortest paths in unweighted graphs and level-order tree traversal. Use DFS (Stack/Recursion) for topological sorting, cycle detection, and connected components.'
  );
  insertNote.run(
    userId,
    'Cyber Security',
    'HTTP Security Headers Checklist',
    'Content-Security-Policy reduces XSS risk. Strict-Transport-Security enforces HTTPS. HttpOnly and SameSite protect session cookies from script access and unintended cross-site sending.'
  );

  const insertEvent = db.prepare('INSERT INTO calendar_events (user_id, title, event_date, event_time, category) VALUES (?, ?, ?, ?, ?)');
  insertEvent.run(userId, 'Algorithms Quiz Review', today, '17:00', 'Exam Prep');
  insertEvent.run(userId, 'Resume Workshop', tomorrow, '14:00', 'Career');
}
