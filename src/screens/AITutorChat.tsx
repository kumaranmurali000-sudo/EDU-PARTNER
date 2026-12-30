import React, { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  FileText,
  Info,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { authFetch } from '../lib/firebase';

interface Citation {
  ref: number;
  document: string;
  page: number;
  excerpt: string;
}

interface ThreadRow {
  id: number;
  title: string;
  updatedAt: string;
}

interface ChatMessageRow {
  id: number;
  role: string;
  content: string;
  citationsJson: Citation[];
  createdAt: string;
  pending?: boolean;
}

function cleanMathText(text: string): string {
  return text
    .replace(/\\cdot/g, '·')
    .replace(/\\times/g, '×')
    .replace(/\\log/g, 'log')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\$([^$]+)\$/g, '$1');
}

function renderInlineFormatted(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[0.9em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedMessage({ content }: { content: string }) {
  const lines = cleanMathText(content).split('\n');
  return (
    <div className="space-y-1.5 break-words">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-current opacity-60 shrink-0" />
              <span className="flex-1 min-w-0">{renderInlineFormatted(trimmed.slice(2))}</span>
            </div>
          );
        }
        return (
          <p key={i} className="leading-relaxed">
            {renderInlineFormatted(line)}
          </p>
        );
      })}
    </div>
  );
}

export const AITutorChat: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { navigate, language, showToast } = useApp();
  const queryClient = useQueryClient();
  const isTa = language === 'ta';

  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [pendingUserMsg, setPendingUserMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedMsg, setLastFailedMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [userStartedNew, setUserStartedNew] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const starterPrompts = isTa
    ? [
        'Dijkstra மற்றும் Bellman-Ford வித்தியாசம் என்ன?',
        'Bellman-Ford நேரச் சிக்கலை விளக்கு',
        'Dijkstra எதிர்மறை எடைகளில் ஏன் தோல்வியடைகிறது?',
      ]
    : [
        'Explain Dijkstra vs Bellman-Ford simply',
        'What is the time complexity of Dijkstra?',
        'Quiz me on shortest path algorithms',
      ];

  const { data: threadsData } = useQuery<{ items: ThreadRow[]; provider: string }>({
    queryKey: ['tutor', 'threads'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/tutor/threads');
      if (!res.ok) throw new Error('Unable to load threads');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const { data: docsData } = useQuery<{
    items: Array<{ id: number; filename: string; courseCode: string }>;
  }>({
    queryKey: ['tutor', 'documents'],
    queryFn: async () => {
      const res = await authFetch('/api/v1/tutor/documents');
      if (!res.ok) throw new Error('Unable to load docs');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  useEffect(() => {
    if (!userStartedNew && selectedThreadId === null && threadsData?.items?.[0]) {
      setSelectedThreadId(threadsData.items[0].id);
    }
  }, [threadsData?.items, selectedThreadId, userStartedNew]);

  const { data: messagesData, isLoading: messagesLoading } = useQuery<{ items: ChatMessageRow[] }>({
    queryKey: ['tutor', 'messages', selectedThreadId],
    queryFn: async () => {
      const res = await authFetch(`/api/v1/tutor/threads/${selectedThreadId}/messages`);
      if (!res.ok) throw new Error('Unable to load messages');
      return res.json();
    },
    enabled: isAuthenticated && selectedThreadId !== null,
  });

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await authFetch('/api/v1/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: selectedThreadId,
          message,
          language: isTa ? 'ta' : 'en',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(
          json?.error?.message ||
            (isTa ? 'AI ஆசிரியரைத் தொடர்புகொள்ள முடியவில்லை.' : 'Unable to reach AI Tutor.'),
        );
      }
      return json as { threadId: number; provider: string; message: ChatMessageRow };
    },
    onMutate: (message) => {
      setErrorMsg(null);
      setLastFailedMsg(null);
      setPendingUserMsg(message);
      setInput('');
    },
    onSuccess: async (res) => {
      setPendingUserMsg(null);
      setUserStartedNew(false);
      setSelectedThreadId(res.threadId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tutor', 'threads'] }),
        queryClient.invalidateQueries({ queryKey: ['tutor', 'messages', res.threadId] }),
      ]);
      inputRef.current?.focus();
    },
    onError: (err, message) => {
      setPendingUserMsg(null);
      setLastFailedMsg(message);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isTa
            ? 'பதில் பெறுவதில் பிழை ஏற்பட்டது. மீண்டும் முயற்சிக்கவும்.'
            : 'Something went wrong getting a reply. Please try again.',
      );
    },
  });

  const deleteThreadMutation = useMutation({
    mutationFn: async (threadId: number) => {
      const res = await authFetch(`/api/v1/tutor/threads/${threadId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        throw new Error(isTa ? 'உரையாடலை நீக்க முடியவில்லை.' : 'Unable to delete thread.');
      }
      return threadId;
    },
    onSuccess: async (deletedId) => {
      if (selectedThreadId === deletedId) {
        const remaining = (threadsData?.items ?? []).filter((t) => t.id !== deletedId);
        if (remaining[0]) {
          setSelectedThreadId(remaining[0].id);
          setUserStartedNew(false);
        } else {
          setSelectedThreadId(null);
          setUserStartedNew(true);
        }
      }
      await queryClient.invalidateQueries({ queryKey: ['tutor', 'threads'] });
      showToast(isTa ? 'உரையாடல் நீக்கப்பட்டது.' : 'Study thread deleted.');
    },
  });

  const visibleMessages = messagesData?.items ?? [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [visibleMessages.length, pendingUserMsg, sendMutation.isPending, selectedThreadId]);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !isAuthenticated || sendMutation.isPending) return;
    sendMutation.mutate(trimmed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleNewThread = () => {
    setUserStartedNew(true);
    setSelectedThreadId(null);
    setErrorMsg(null);
    setLastFailedMsg(null);
    setPendingUserMsg(null);
    inputRef.current?.focus();
  };

  const handleCopy = (msg: ChatMessageRow) => {
    navigator.clipboard
      ?.writeText(cleanMathText(msg.content))
      .then(() => {
        setCopiedId(msg.id);
        window.setTimeout(() => setCopiedId((c) => (c === msg.id ? null : c)), 1800);
      })
      .catch(() => {});
  };

  const threads = threadsData?.items ?? [];

  return (
    <div className="flex flex-col gap-3 sm:gap-4 h-[calc(100dvh-12.5rem)] lg:h-[calc(100dvh-7.5rem)] min-h-[320px] w-full min-w-0">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink truncate">
            {isTa ? 'AI ஆசிரியர் அரட்டை' : 'AI Tutor Chat'}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted truncate">
            {isTa
              ? 'உங்கள் பாடக்குறிப்புகள் அடிப்படையில் உடனடி விளக்கங்களைப் பெறுங்கள்.'
              : 'Ask concept questions grounded in your uploaded lecture PDFs.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-brand-soft border border-border px-3 py-1 text-[11px] font-semibold text-brand">
            <Info className="w-3.5 h-3.5" />
            {isTa ? 'மதிப்பீடு மட்டுமே' : 'Estimate, not a guarantee'}
          </span>
          <button
            type="button"
            onClick={() => navigate('syllabus-upload')}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-brand-soft transition-colors"
          >
            <FileText className="w-3.5 h-3.5 text-brand" />
            <span>
              {isTa
                ? `ஆவணங்கள் (${docsData?.items?.length ?? 0})`
                : `Upload Docs (${docsData?.items?.length ?? 0})`}
            </span>
          </button>
        </div>
      </div>

      {/* Main Split Chat Container */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Mobile Compact Thread Bar */}
        <div className="lg:hidden flex items-center gap-2 shrink-0 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={handleNewThread}
            className="inline-flex items-center gap-1 rounded-full bg-brand text-white px-3 py-1.5 text-xs font-semibold shrink-0 hover:opacity-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isTa ? 'புதியது' : 'New'}</span>
          </button>
          {threads.map((t) => (
            <div
              key={t.id}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs border shrink-0 max-w-[200px] ${
                selectedThreadId === t.id
                  ? 'bg-brand-soft text-brand border-brand/30 font-semibold'
                  : 'bg-surface text-ink border-border'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setUserStartedNew(false);
                  setSelectedThreadId(t.id);
                  setErrorMsg(null);
                }}
                className="truncate text-left"
              >
                {t.title}
              </button>
              <button
                type="button"
                aria-label={isTa ? 'உரையாடலை நீக்கு' : 'Delete thread'}
                onClick={() => deleteThreadMutation.mutate(t.id)}
                className="text-ink-muted hover:text-red-500 shrink-0 ml-0.5"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {threadsData?.provider && (
            <span className="ml-auto text-[11px] text-ink-muted shrink-0 whitespace-nowrap pl-1">
              {threadsData.provider}
            </span>
          )}
        </div>

        {/* Desktop Thread Sidebar */}
        <aside className="hidden lg:flex lg:flex-col min-h-0 rounded-[20px] bg-surface border border-border p-4 shadow-sm gap-3">
          <button
            type="button"
            onClick={handleNewThread}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-brand text-white py-2.5 text-xs font-semibold hover:opacity-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {isTa ? 'புதிய படிப்பு உரையாடல்' : 'New Study Thread'}
          </button>

          <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-1">
            {threads.length === 0 ? (
              <p className="text-xs text-ink-muted text-center py-6">
                {isTa
                  ? 'உரையாடலைத் தொடங்க உங்கள் முதல் கேள்வியைக் கேளுங்கள்.'
                  : 'Ask your first question to start a thread.'}
              </p>
            ) : (
              threads.map((t) => (
                <div
                  key={t.id}
                  className={`group flex items-start gap-1.5 rounded-[12px] px-3 py-2.5 text-xs transition ${
                    selectedThreadId === t.id
                      ? 'bg-brand-soft text-brand font-semibold border border-border'
                      : 'text-ink hover:bg-bg border border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setUserStartedNew(false);
                      setSelectedThreadId(t.id);
                      setErrorMsg(null);
                    }}
                    className="flex-1 min-w-0 flex items-start gap-2 text-left"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span className="break-words leading-snug">{t.title}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={isTa ? 'உரையாடலை நீக்கு' : 'Delete thread'}
                    onClick={() => deleteThreadMutation.mutate(t.id)}
                    className="opacity-60 hover:opacity-100 hover:text-red-500 p-0.5 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {threadsData?.provider && (
            <p className="text-[11px] text-ink-muted text-center pt-2 border-t border-border shrink-0">
              {isTa ? 'இயந்திரம்:' : 'Engine:'}{' '}
              <strong className="text-ink uppercase">{threadsData.provider}</strong>
            </p>
          )}
        </aside>

        {/* Bounded Scrollable Chat Panel — Input Always Visible */}
        <section className="flex-1 min-h-0 lg:col-span-3 rounded-[20px] bg-surface border border-border shadow-sm flex flex-col overflow-hidden">
          {/* Scrollable Messages Area */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-4">
            {messagesLoading && selectedThreadId !== null ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-ink-muted">
                <Loader2 className="w-4 h-4 animate-spin text-brand" />
                <span>{isTa ? 'செய்திகள் ஏற்றப்படுகின்றன...' : 'Loading messages...'}</span>
              </div>
            ) : visibleMessages.length === 0 && !pendingUserMsg ? (
              <div className="h-full w-full flex flex-col items-center justify-center text-center py-4 px-3 gap-3">
                <div className="w-11 h-11 rounded-2xl bg-brand-soft flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-brand" />
                </div>
                <div className="w-full space-y-1 flex flex-col items-center">
                  <p className="text-sm sm:text-base font-semibold text-ink">
                    {isTa ? 'சேர்ந்து படிக்கத் தயார்!' : 'Ready to study together!'}
                  </p>
                  <p className="text-xs text-ink-muted w-full max-w-[520px] leading-relaxed">
                    {isTa
                      ? 'கீழே உள்ள கேள்விகளில் ஒன்றைத் தேர்ந்தெடுக்கவும் அல்லது உங்கள் சொந்த கேள்வியைத் தட்டச்சு செய்யவும்.'
                      : 'Tap a quick starter below or type any concept question to get a clear, cited explanation.'}
                  </p>
                </div>
                <div className="w-full flex flex-wrap justify-center gap-2 pt-1 max-w-[680px]">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-full border border-border bg-bg px-4 py-2 text-xs font-medium text-ink hover:bg-brand-soft hover:border-brand/30 hover:text-brand transition-colors whitespace-nowrap max-w-full truncate"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {visibleMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[82%] rounded-[16px] px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'bg-brand text-white'
                          : 'bg-bg border border-border text-ink'
                      }`}
                    >
                      <FormattedMessage content={m.content} />

                      {m.role === 'assistant' && m.citationsJson?.length > 0 && (
                        <div className="mt-3 pt-2 border-t border-border/70 space-y-1.5">
                          <p className="text-[11px] font-bold text-brand uppercase tracking-wide">
                            {isTa ? 'மேற்கோள்கள்' : 'Citations'}
                          </p>
                          {m.citationsJson.map((c) => (
                            <div
                              key={`${m.id}-${c.ref}`}
                              className="rounded-[10px] bg-surface border border-border px-2.5 py-1.5 text-[11px] text-ink-muted leading-snug"
                            >
                              <strong className="text-ink">
                                [{c.ref}] {c.document} ({isTa ? `ப. ${c.page}` : `p. ${c.page}`}):
                              </strong>{' '}
                              {c.excerpt}
                            </div>
                          ))}
                        </div>
                      )}

                      {m.role === 'assistant' && (
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleCopy(m)}
                            className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-brand transition-colors"
                          >
                            {copiedId === m.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-600">
                                  {isTa ? 'நகலெடுக்கப்பட்டது' : 'Copied'}
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>{isTa ? 'நகலெடு' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {pendingUserMsg && (
                  <>
                    <div className="flex justify-end">
                      <div className="max-w-[90%] sm:max-w-[82%] rounded-[16px] px-4 py-3 text-sm bg-brand text-white opacity-90">
                        <p className="leading-relaxed whitespace-pre-wrap">{pendingUserMsg}</p>
                      </div>
                    </div>
                    <div className="flex justify-start">
                      <div className="inline-flex items-center gap-2 rounded-[16px] px-4 py-3 text-xs font-medium bg-bg border border-border text-ink-muted">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-brand" />
                        <span>
                          {isTa
                            ? 'Study Buddy பதில் தயாரிக்கிறது...'
                            : 'Study Buddy is thinking...'}
                        </span>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Inline Error with Retry */}
          {errorMsg && (
            <div className="mx-3 sm:mx-4 mb-2 rounded-[12px] border border-red-300/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 flex items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300 shrink-0">
              <span className="min-w-0 break-words">{errorMsg}</span>
              {lastFailedMsg && (
                <button
                  type="button"
                  onClick={() => sendMessage(lastFailedMsg)}
                  className="inline-flex items-center gap-1 rounded-full bg-red-600 text-white px-2.5 py-1 font-semibold shrink-0 hover:bg-red-700"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{isTa ? 'மீண்டும்' : 'Retry'}</span>
                </button>
              )}
            </div>
          )}

          {/* Always-Visible Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 sm:p-3.5 border-t border-border bg-surface flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sendMutation.isPending}
              placeholder={
                isTa
                  ? 'உங்கள் கேள்வியை இங்கே தட்டச்சு செய்யவும்...'
                  : 'Ask about a concept, formula, or syllabus topic...'
              }
              className="flex-1 min-w-0 rounded-full border border-border bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={sendMutation.isPending || !input.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-brand text-white px-4 sm:px-5 py-2.5 text-sm font-semibold hover:opacity-95 disabled:opacity-50 shrink-0"
            >
              {sendMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {sendMutation.isPending
                  ? isTa
                    ? 'சிந்திக்கிறது...'
                    : 'Thinking...'
                  : isTa
                    ? 'அனுப்பு'
                    : 'Send'}
              </span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
