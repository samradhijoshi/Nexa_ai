# NEXA AI — Smart Student Companion

A full-stack AI student companion built with React, Vite, Tailwind CSS, Express, SQLite (`node:sqlite`), and the Google Gemini API.

## Core Modules

- **Overview Dashboard**: Weekly focus analytics, daily goals checklist, KPI summary, and quick module navigation.
- **AI Companion**: Real-time Gemini chat with persistent per-user history, Enter-to-send, clear chat, and safe markdown formatting.
- **Smart Learning**: AI-generated weekly study planner, manual timetable CRUD, subject notes, and daily quizzes with AI explanations.
- **Career Growth**: Career roadmap, skill proficiency sliders, DSA tracker, HR/technical interview banks, and AI resume feedback.
- **Cyber Security**: Defensive roadmap, Python log-parsing snippet, security quiz, and an offline educational log triage lab.
- **Productivity**: Daily tasks with filters and priorities, Pomodoro focus timer (persisted to SQLite), 7-day habit tracker, and calendar reminders.
- **Progress Tracker**: Dynamic charts driven by live user activity.
- **My Account**: Profile settings, daily study goal target, and account statistics.

## Quick Start (Local)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Run the development server (port 3000):
   ```bash
   npm run dev
   ```
   Or on Windows, double-click `START_NEXA_AI.bat`.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Security Highlights

- Passwords hashed with per-user random salt using `crypto.scryptSync` and verified via `crypto.timingSafeEqual`.
- Opaque session tokens stored hashed (SHA-256) inside SQLite with expiry enforcement.
- Partitioned `HttpOnly; Secure; SameSite=None` session cookies and origin / custom-header CSRF validation on mutations.
- All SQLite queries are parameterized and validated with `zod`.
- `GEMINI_API_KEY` stays strictly on the server inside `process.env`.
