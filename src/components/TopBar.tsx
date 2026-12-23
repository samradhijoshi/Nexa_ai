import { Menu, Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme.tsx';
import type { NavSection, User } from '../types.ts';

interface TopBarProps {
  activeSection: NavSection;
  user: User | null;
  onOpenMenu: () => void;
  onOpenLogin: () => void;
  onOpenSignup: () => void;
  onNavigateChat: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  chat: 'AI Companion',
  learning: 'Smart Learning',
  career: 'Career Growth',
  security: 'Cyber Security',
  productivity: 'Productivity',
  progress: 'Progress Tracker',
  account: 'My Account',
};

export function TopBar({
  activeSection,
  user,
  onOpenMenu,
  onOpenLogin,
  onOpenSignup,
  onNavigateChat,
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="sticky top-0 z-30 h-16 flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">NEXA AI</span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        {user ? (
          activeSection !== 'chat' && (
            <button
              type="button"
              onClick={onNavigateChat}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              Ask AI Tutor
            </button>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenLogin}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </button>
            <button
              type="button"
              onClick={onOpenSignup}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign up
            </button>
          </>
        )}
      </div>
    </header>
  );
}
