export type NavSection =
  | 'overview'
  | 'chat'
  | 'learning'
  | 'career'
  | 'security'
  | 'productivity'
  | 'progress'
  | 'account';

export interface User {
  id: number;
  name: string;
  email: string;
  major: string;
  daily_goal_minutes: number;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface StudyPlanItem {
  id: number;
  subject: string;
  topic: string;
  day_of_week: string;
  time_slot: string;
  duration_minutes: number;
  completed: number;
}

export interface NoteItem {
  id: number;
  subject: string;
  title: string;
  content: string;
  updated_at: string;
}

export interface QuizQuestionPublic {
  id: string;
  category: 'smart-learning' | 'cybersecurity';
  topic: string;
  question: string;
  options: string[];
  explanation: string;
}

export interface QuizSubmitResult {
  score: number;
  total: number;
  results: Array<{
    id: string;
    topic: string;
    selectedIndex: number | null;
    answerIndex: number;
    correct: boolean;
    explanation: string;
  }>;
}

export interface QuizAttempt {
  id: number;
  category: string;
  score: number;
  total: number;
  created_at: string;
}

export interface TaskItem {
  id: number;
  title: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  due_date: string | null;
  completed: number;
}

export interface HabitItem {
  id: number;
  title: string;
  target_per_week: number;
  checks: Array<{ date: string; done: boolean }>;
}

export interface CalendarEvent {
  id: number;
  title: string;
  event_date: string;
  event_time: string;
  category: string;
}

export interface PomodoroSession {
  id: number;
  label: string;
  minutes: number;
  completed_at: string;
}

export interface ModuleProgressRow {
  module: 'career' | 'security' | 'dsa' | 'skill';
  item_key: string;
  completed: number;
  proficiency: number;
}

export interface CurriculumCatalog {
  careerRoadmap: Array<{ key: string; phase: string; title: string; summary: string }>;
  skillsCatalog: Array<{ key: string; name: string; area: string }>;
  dsaTopics: Array<{ key: string; title: string; count: string }>;
  securityRoadmap: Array<{ key: string; stage: string; title: string; summary: string }>;
}

export interface DashboardSummary {
  metrics: {
    overallProgress: number;
    tasksDone: number;
    tasksTotal: number;
    plansDone: number;
    plansTotal: number;
    notesCount: number;
    chatCount: number;
    focusMinutes: number;
    focusToday: number;
    dailyGoalMinutes: number;
    quizAttempts: number;
    quizAveragePct: number;
    careerDone: number;
    careerTotal: number;
    securityDone: number;
    securityTotal: number;
    dsaDone: number;
    dsaTotal: number;
  };
  weeklyActivity: Array<{
    date: string;
    day: string;
    focusMinutes: number;
    habits: number;
    tasksDone: number;
  }>;
  skillsProgress: Array<{
    key: string;
    name: string;
    area: string;
    proficiency: number;
  }>;
  quizHistory: QuizAttempt[];
}

export interface LogAnalysisResponse {
  totalLines: number;
  findings: Array<{ severity: 'low' | 'medium' | 'high'; category: string; line: number; detail: string }>;
  bruteForceIps: Array<{ ip: string; count: number }>;
  summary: string;
}
