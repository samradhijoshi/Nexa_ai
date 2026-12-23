import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Loader2, Send, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { SafeMarkdown } from './SafeMarkdown.tsx';
import type { ChatMessage, User } from '../types.ts';

interface ChatbotViewProps {
  user: User | null;
  onRequireAuth: () => void;
}

const SUGGESTED_PROMPTS = [
  'Explain dynamic programming using a simple Fibonacci example.',
  'Create a 3-day revision plan for Operating Systems exams.',
  'How do parameterized SQL queries stop SQL injection?',
  'Give me 5 STAR behavioral interview questions for software interns.',
];

export function ChatbotView({ user, onRequireAuth }: ChatbotViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      return;
    }
    setFetching(true);
    apiFetch<{ messages: ChatMessage[] }>('/api/chat/history')
      .then((res) => setMessages(res.messages))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load chat history.'))
      .finally(() => setFetching(false));
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = async (textToSend?: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    const prompt = (textToSend ?? input).trim();
    if (!prompt || loading) return;

    setError('');
    setInput('');
    setLoading(true);
    const tempUserMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: prompt,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await apiFetch<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ message: prompt }),
      });
      setMessages((prev) => [...prev.filter((m) => m.id !== tempUserMsg.id), res.userMessage, res.assistantMessage]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
      setInput(prompt);
      setError(err instanceof Error ? err.message : 'Failed to reach AI companion.');
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    if (!user || messages.length === 0) return;
    setError('');
    try {
      await apiFetch('/api/chat/history', { method: 'DELETE' });
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear chat.');
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] min-h-[520px] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            NEXA Study Companion
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Coursework explanations · Interview prep · Defensive security guidance
          </p>
        </div>
        {user && messages.length > 0 && (
          <button
            type="button"
            onClick={clearHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear chat
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
        {!user ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto gap-4">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Sign in to start chatting
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Your conversation history is saved privately to your student account so you can revisit explanations before exams.
            </p>
            <button
              type="button"
              onClick={onRequireAuth}
              className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors"
            >
              Sign in to continue
            </button>
          </div>
        ) : fetching ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading chat history...
          </div>
        ) : messages.length === 0 ? (
          <div className="max-w-2xl mx-auto py-8 space-y-6">
            <div className="text-center space-y-2">
              <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                What are you studying today?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Ask a concept question, debug an algorithm idea, or draft an exam review checklist.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  ) : (
                    <SafeMarkdown content={msg.content} />
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                  Thinking through your question...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mb-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
        <div className="max-w-3xl mx-auto flex items-end gap-2.5">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={!user || loading}
            placeholder={user ? 'Ask a question and press Enter to send...' : 'Sign in to ask your study companion'}
            className="flex-1 resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/40 focus:border-blue-600 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={!user || loading || !input.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
