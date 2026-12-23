@echo off
title NEXA AI - Smart Student Companion
echo Starting NEXA AI...
if not exist ".env" (
  echo Creating .env from .env.example...
  copy .env.example .env >nul
  echo Please add your GEMINI_API_KEY in .env before using AI features.
)
if not exist "node_modules" (
  echo Installing dependencies...
  npm install
)
npm run dev
pause
