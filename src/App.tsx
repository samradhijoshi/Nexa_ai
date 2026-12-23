import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './lib/api.ts';
import { ThemeProvider } from './lib/theme.tsx';
import { AccountView } from './components/AccountView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CareerGrowthView } from './components/CareerGrowthView.tsx';
import { ChatbotView } from './components/ChatbotView.tsx';
import { CyberSecurityView } from './components/CyberSecurityView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { ProductivityView } from './components/ProductivityView.tsx';
import { ProgressView } from './components/ProgressView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { SmartLearningView } from './components/SmartLearningView.tsx';
import { TopBar } from './components/TopBar.tsx';
import type { CurriculumCatalog, DashboardSummary, NavSection, TaskItem, User } from './types.ts';

function NexaAppShell() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [catalog, setCatalog] = useState<CurriculumCatalog | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');

  const openAuthModal = (mode: 'login' | 'signup') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const refreshWorkspace = useCallback(async () => {
    try {
      const [sumRes, taskRes] = await Promise.all([
        apiFetch<DashboardSummary>('/api/dashboard/summary'),
        apiFetch<{ tasks: TaskItem[] }>('/api/tasks'),
      ]);
      setSummary(sumRes);
      setTasks(taskRes.tasks);
    } catch {
      // ignore if session cleared
    }
  }, []);

  useEffect(() => {
    Promise.all([
      apiFetch<{ user: User | null }>('/api/auth/me').catch(() => ({ user: null })),
      apiFetch<CurriculumCatalog>('/api/catalog/curriculum').catch(() => null),
    ]).then(([meRes, catRes]) => {
      setUser(meRes.user);
      setCatalog(catRes);
      setAuthChecked(true);
    });
  }, []);

  useEffect(() => {
    if (user) {
      refreshWorkspace();
    } else {
      setSummary(null);
      setTasks([]);
    }
  }, [user, refreshWorkspace]);

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setActiveSection('overview');
  };

  const handleAuthSuccess = (signedInUser: User) => {
    setUser(signedInUser);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="font-display text-lg font-semibold text-slate-600 dark:text-slate-300">Loading NEXA AI...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        user={user}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          user={user}
          onOpenMenu={() => setMobileMenuOpen(true)}
          onOpenLogin={() => openAuthModal('login')}
          onOpenSignup={() => openAuthModal('signup')}
          onNavigateChat={() => setActiveSection('chat')}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {activeSection === 'overview' && (
            <OverviewView
              user={user}
              summary={summary}
              tasks={tasks}
              onRefresh={refreshWorkspace}
              onNavigate={setActiveSection}
              onRequireAuth={() => openAuthModal('login')}
            />
          )}
          {activeSection === 'chat' && (
            <ChatbotView user={user} onRequireAuth={() => openAuthModal('login')} />
          )}
          {activeSection === 'learning' && (
            <SmartLearningView
              user={user}
              onRequireAuth={() => openAuthModal('login')}
              onProgressChange={refreshWorkspace}
            />
          )}
          {activeSection === 'career' && (
            <CareerGrowthView
              user={user}
              catalog={catalog}
              onRequireAuth={() => openAuthModal('login')}
              onProgressChange={refreshWorkspace}
            />
          )}
          {activeSection === 'security' && (
            <CyberSecurityView
              user={user}
              catalog={catalog}
              onRequireAuth={() => openAuthModal('login')}
              onProgressChange={refreshWorkspace}
            />
          )}
          {activeSection === 'productivity' && (
            <ProductivityView
              user={user}
              onRequireAuth={() => openAuthModal('login')}
              onProgressChange={refreshWorkspace}
            />
          )}
          {activeSection === 'progress' && (
            <ProgressView
              user={user}
              summary={summary}
              onRequireAuth={() => openAuthModal('login')}
            />
          )}
          {activeSection === 'account' && (
            <AccountView
              user={user}
              summary={summary}
              onUserUpdate={setUser}
              onLogout={handleLogout}
              onRequireAuth={() => openAuthModal('login')}
            />
          )}
        </main>
      </div>

      <AuthModal
        open={authModalOpen}
        mode={authMode}
        onModeChange={setAuthMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <NexaAppShell />
    </ThemeProvider>
  );
}
