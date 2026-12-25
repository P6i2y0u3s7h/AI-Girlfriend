import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Brain,
  Check,
  Loader2,
  Menu,
  Pencil,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { AishaAvatar, mapMoodToAvatarState, type AvatarState } from '../components/ui/AishaAvatar';
import { MoodBadge } from '../components/ui/MoodBadge';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useSeorinaVoice } from '../hooks/useSeorinaVoice';
import { DEFAULT_PERSONALITY, PLACEHOLDER_COMPANION } from '../data/mockData';
import { aiService, type ChatLanguage } from '../services/aiService';
import { databaseService } from '../services/databaseService';
import {
  extractCandidateMemories,
  selectRelevantMemories,
  type MemoryCandidate,
} from '../services/memoryService';
import {
  detectMoodWithGrok,
  MOOD_META,
  type EmotionalMood,
} from '../services/moodService';
import type { PersonalityConfig } from '../types';
import type { ConversationRow, MemoryRow, MessageRow } from '../types/database';

interface UIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  persisted?: boolean;
}

const languages: ChatLanguage[] = ['Auto', 'English', 'Hinglish', 'Hindi'];

const promptStarters = [
  'Hey Seorina, mera din kaisa raha bataun?',
  'Tell me something cute to smile about ✨',
  'Let’s talk about late-night songs 🎧',
];

export function ChatPage() {
  const { user, isConfigured } = useAuth();
  const [personality] = useLocalStorage<PersonalityConfig>(
    'aisha-personality',
    DEFAULT_PERSONALITY
  );

  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(true);
  const [moodTrackingEnabled, setMoodTrackingEnabled] = useState<boolean>(true);
  const [currentMood, setCurrentMood] = useState<EmotionalMood>('neutral');
  const [pendingMemories, setPendingMemories] = useState<MemoryCandidate[]>([]);
  const [savingMemoryId, setSavingMemoryId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [language, setLanguage] = useState<ChatLanguage>('Auto');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isWaitingFirstToken, setIsWaitingFirstToken] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedMessages, setLastFailedMessages] = useState<UIMessage[] | null>(null);
  const [showThreadsMobile, setShowThreadsMobile] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const voice = useSeorinaVoice(
    language === 'Hindi' ? 'hi-IN' : language === 'English' ? 'en-US' : 'en-IN'
  );

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior });
    }, 40);
  }, []);

  const loadMessagesFor = useCallback(
    async (conversationId: string) => {
      if (!isConfigured) return;
      setLoadingMessages(true);
      setErrorMsg(null);
      try {
        const rows: MessageRow[] = await databaseService.listMessages(conversationId);
        setMessages(
          rows.map((r) => ({
            id: r.id,
            role: r.role,
            content: r.content,
            created_at: r.created_at,
            persisted: true,
          }))
        );
        scrollToBottom('auto');
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load messages.');
      } finally {
        setLoadingMessages(false);
      }
    },
    [isConfigured, scrollToBottom]
  );

  // Load conversation history once per user session (avoids redundant refetches on switch)
  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    setLoadingThreads(true);
    databaseService
      .listConversations()
      .then((rows) => {
        if (!active) return;
        setConversations(rows);
        if (rows.length > 0) {
          setActiveConversationId((prev) => {
            if (!prev) {
              void loadMessagesFor(rows[0].id);
              return rows[0].id;
            }
            return prev;
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not load conversation history.'
        );
      })
      .finally(() => {
        if (active) setLoadingThreads(false);
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user, loadMessagesFor]);

  // Load user's saved memories and memory_enabled preference
  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;

    databaseService
      .getPreferences(user.id)
      .then((prefs) => {
        if (!active || !prefs) return;
        setMemoryEnabled(prefs.memory_enabled ?? true);
        setMoodTrackingEnabled(prefs.mood_tracking_enabled ?? true);
      })
      .catch(() => {
        // Leave defaults enabled if migrations 004/005 haven't been executed yet
      });

    databaseService
      .listMemories()
      .then((rows) => {
        if (active) setMemories(rows);
      })
      .catch(() => {
        // Ignore if database isn't ready
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const handleApproveMemory = async (candidate: MemoryCandidate) => {
    if (!user || !isConfigured) return;
    setSavingMemoryId(candidate.id);
    try {
      const saved = await databaseService.createMemory({
        user_id: user.id,
        memory_type: candidate.memory_type,
        memory_content: candidate.memory_content,
        importance: candidate.importance,
      });
      setMemories((prev) => [saved, ...prev]);
      setPendingMemories((prev) => prev.filter((c) => c.id !== candidate.id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setSavingMemoryId(null);
    }
  };

  const handleDismissMemory = (id: string) => {
    setPendingMemories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setIsWaitingFirstToken(false);
  };

  const handleNewConversation = async () => {
    handleStop();
    setErrorMsg(null);
    setLastFailedMessages(null);
    setMessages([]);
    setActiveConversationId(null);
    setShowThreadsMobile(false);
  };

  const handleSelectConversation = (conv: ConversationRow) => {
    if (conv.id === activeConversationId) {
      setShowThreadsMobile(false);
      return;
    }
    handleStop();
    setErrorMsg(null);
    setLastFailedMessages(null);
    setActiveConversationId(conv.id);
    setShowThreadsMobile(false);
    void loadMessagesFor(conv.id);
  };

  const handleDeleteConversation = async (convId: string) => {
    try {
      await databaseService.deleteConversation(convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  };

  const runStream = async (
    historyForApi: UIMessage[],
    conversationId: string | null,
    moodForTurn?: EmotionalMood
  ) => {
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantTempId = `assistant-temp-${Date.now()}`;
    setIsGenerating(true);
    setIsWaitingFirstToken(true);
    setErrorMsg(null);
    setLastFailedMessages(null);

    let streamedText = '';
    let insertedPlaceholder = false;

    try {
      // Retrieve only relevant long-term memories (when memory is enabled)
      const latestUserMsg =
        [...historyForApi].reverse().find((m) => m.role === 'user')?.content ?? '';
      const relevantMemories = memoryEnabled
        ? selectRelevantMemories(memories, latestUserMsg, 8).map((m) => ({
            memory_type: m.memory_type,
            memory_content: m.memory_content,
          }))
        : [];

      // Send only the last 12 messages to keep Grok context focused & fast
      const recentWindow = historyForApi
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      streamedText = await aiService.streamChat({
        conversationId: conversationId ?? undefined,
        messages: recentWindow,
        memories: relevantMemories,
        detectedMood: moodForTurn ?? (moodTrackingEnabled ? currentMood : undefined),
        language,
        personality,
        signal: controller.signal,
        onToken: (delta) => {
          setIsWaitingFirstToken(false);
          if (!insertedPlaceholder) {
            insertedPlaceholder = true;
            setMessages((prev) => [
              ...prev,
              {
                id: assistantTempId,
                role: 'assistant',
                content: delta,
                created_at: new Date().toISOString(),
              },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantTempId ? { ...m, content: m.content + delta } : m
              )
            );
          }
          scrollToBottom('auto');
        },
      });

      // Speak Seorina's reply automatically when auto-speak is enabled
      if (streamedText.trim() && voice.autoSpeak && !voice.muted && voice.isSupported) {
        voice.speak(streamedText, {
          mood: moodForTurn ?? (moodTrackingEnabled ? currentMood : undefined),
        });
      }

      // Persist completed assistant message in Supabase
      if (streamedText.trim() && conversationId && user && isConfigured) {
        const saved = await databaseService.addMessage({
          conversation_id: conversationId,
          user_id: user.id,
          role: 'assistant',
          content: streamedText,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantTempId
              ? {
                  id: saved.id,
                  role: saved.role,
                  content: saved.content,
                  created_at: saved.created_at,
                  persisted: true,
                }
              : m
          )
        );
      }
    } catch (err) {
      if (controller.signal.aborted) {
        // User stopped generation intentionally
        return;
      }
      if (insertedPlaceholder && !streamedText) {
        setMessages((prev) => prev.filter((m) => m.id !== assistantTempId));
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to receive response from Grok API.'
      );
      setLastFailedMessages(historyForApi);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsGenerating(false);
      setIsWaitingFirstToken(false);
    }
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isGenerating) return;

    setDraft('');
    setErrorMsg(null);
    setLastFailedMessages(null);

    let convId = activeConversationId;

    // Create a new conversation in Supabase if none is active
    if (isConfigured && user && !convId) {
      try {
        const title = trimmed.length > 42 ? `${trimmed.slice(0, 42)}…` : trimmed;
        const created = await databaseService.createConversation(user.id, title);
        convId = created.id;
        setActiveConversationId(created.id);
        setConversations((prev) => [created, ...prev]);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to create conversation.'
        );
        setDraft(trimmed);
        return;
      }
    }

    const tempUserId = `user-temp-${Date.now()}`;
    const userMsg: UIMessage = {
      id: tempUserId,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    scrollToBottom();

    // Extract memory candidates (strictly skipping sensitive secrets)
    if (memoryEnabled && isConfigured && user) {
      const candidates = extractCandidateMemories(trimmed, memories);
      if (candidates.length > 0) {
        setPendingMemories((prev) => [...candidates, ...prev].slice(0, 3));
      }
    }

    // Persist user message to Supabase
    if (isConfigured && user && convId) {
      try {
        const saved = await databaseService.addMessage({
          conversation_id: convId,
          user_id: user.id,
          role: 'user',
          content: trimmed,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempUserId
              ? {
                  id: saved.id,
                  role: saved.role,
                  content: saved.content,
                  created_at: saved.created_at,
                  persisted: true,
                }
              : m
          )
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not save message.');
      }
    }

    // Detect emotional mood via Grok and persist to mood_history when enabled
    let detectedMood: EmotionalMood | undefined;
    if (moodTrackingEnabled && isConfigured && user) {
      const detected = await detectMoodWithGrok(trimmed);
      if (detected) {
        detectedMood = detected;
        setCurrentMood(detected);
        void databaseService
          .logMood({ user_id: user.id, mood: detected })
          .catch(() => {
            // Silently ignore if migration 005 isn't applied yet
          });
      }
    }

    await runStream(nextHistory, convId, detectedMood);
  };

  const handleRegenerate = async () => {
    if (isGenerating || messages.length === 0) return;

    const lastIdx = messages.length - 1;
    const last = messages[lastIdx];
    const baseHistory = last.role === 'assistant' ? messages.slice(0, lastIdx) : messages;
    if (baseHistory.length === 0) return;

    if (last.role === 'assistant') {
      setMessages(baseHistory);
      if (last.persisted && isConfigured) {
        try {
          await databaseService.deleteMessage(last.id);
        } catch {
          // Ignore delete errors during regenerate
        }
      }
    }

    await runStream(baseHistory, activeConversationId);
  };

  const handleDeleteMessage = async (msg: UIMessage) => {
    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    if (msg.persisted && isConfigured) {
      try {
        await databaseService.deleteMessage(msg.id);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not delete message.');
      }
    }
  };

  const handleStartEdit = (msg: UIMessage) => {
    setEditingMsgId(msg.id);
    setEditingText(msg.content);
  };

  const handleCancelEdit = () => {
    setEditingMsgId(null);
    setEditingText('');
  };

  const handleSaveEdit = async (msg: UIMessage) => {
    const trimmed = editingText.trim();
    if (!trimmed) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, content: trimmed } : m))
    );
    setEditingMsgId(null);
    setEditingText('');

    if (msg.persisted && isConfigured) {
      try {
        await databaseService.updateMessage(msg.id, trimmed);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update message.');
      }
    }
  };

  const filteredMessages = searchQuery.trim()
    ? messages.filter((m) =>
        m.content.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : messages;

  const handleRetry = async () => {
    if (!lastFailedMessages || isGenerating) return;
    await runStream(lastFailedMessages, activeConversationId);
  };

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const avatarState: AvatarState = isWaitingFirstToken
    ? 'thinking'
    : isGenerating
      ? 'talking'
      : mapMoodToAvatarState(currentMood);

  return (
    <AppLayout
      title="AI Chat"
      subtitle="Streaming conversations powered by Groq API (openai/gpt-oss-120b)"
    >
      <div className="glass-strong relative flex h-[calc(100vh-11rem)] min-h-[560px] overflow-hidden rounded-[2rem]">
        {/* Conversation History Sidebar */}
        <aside
          className={`${
            showThreadsMobile ? 'flex' : 'hidden'
          } absolute inset-y-0 left-0 z-20 w-72 flex-col border-r border-white/[0.08] bg-[#171024]/95 backdrop-blur-2xl md:static md:flex md:bg-[#171024]/45`}
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] p-4">
            <h2 className="text-sm font-semibold text-white">History</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleNewConversation}
                title="New conversation"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-[#C084FC]/30 bg-[#C084FC]/15 px-2.5 text-xs font-medium text-[#E9D5FF] hover:bg-[#C084FC]/25"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
              <button
                type="button"
                onClick={() => setShowThreadsMobile(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 text-[#B8ADC9] md:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
            {loadingThreads ? (
              <div className="flex items-center justify-center py-10 text-xs text-[#8C7EA6]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#C084FC]" />
                Loading chats...
              </div>
            ) : conversations.length === 0 ? (
              <p className="px-2 py-8 text-center text-xs text-[#8C7EA6]">
                No saved conversations yet. Say hi to start one!
              </p>
            ) : (
              conversations.map((conv) => {
                const active = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1 rounded-2xl border p-2.5 transition-all ${
                      active
                        ? 'border-[#C084FC]/35 bg-gradient-to-r from-[#C084FC]/18 to-[#F472B6]/10'
                        : 'border-transparent bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-semibold text-white">
                        {conv.title}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#8C7EA6]">
                        {new Date(conv.updated_at).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(conv.id)}
                      title="Delete conversation"
                      className="rounded-lg p-1 text-[#8C7EA6] opacity-0 transition-opacity hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Chat Canvas */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setShowThreadsMobile(true)}
                aria-label="Show conversation history"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <AishaAvatar size="sm" state={avatarState} showStatus />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-white">
                    {PLACEHOLDER_COMPANION.name}
                  </p>
                  {moodTrackingEnabled ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${MOOD_META[currentMood].colorClass}`}
                    >
                      <span>{MOOD_META[currentMood].emoji}</span>
                      {MOOD_META[currentMood].label}
                    </span>
                  ) : (
                    <MoodBadge mood="affectionate" />
                  )}
                </div>
                <p className="truncate text-[11px] text-[#8C7EA6]">
                  Virtual AI Companion · Powered by Groq API
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => voice.setAutoSpeak(!voice.autoSpeak)}
                title={voice.autoSpeak ? 'Disable auto-speak' : 'Enable auto-speak'}
                aria-label={voice.autoSpeak ? 'Disable auto-speak' : 'Enable auto-speak'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  voice.autoSpeak && !voice.muted
                    ? 'border-[#F472B6]/50 bg-[#F472B6]/20 text-[#FBCFE8]'
                    : 'border-white/12 bg-white/[0.04] text-[#8C7EA6] hover:text-white'
                }`}
              >
                {voice.autoSpeak && !voice.muted ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowSearch((v) => !v);
                  if (showSearch) setSearchQuery('');
                }}
                aria-label="Search chat messages"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  showSearch
                    ? 'border-[#C084FC]/50 bg-[#C084FC]/20 text-white'
                    : 'border-white/12 bg-white/[0.04] text-[#E9D5FF] hover:bg-white/[0.1]'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
              </button>

              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as ChatLanguage)}
                aria-label="Preferred reply language"
                className="rounded-full border border-white/12 bg-[#171024] px-3 py-1.5 text-xs text-[#E9D5FF] outline-none focus:border-[#C084FC]/60"
              >
                {languages.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang === 'Auto' ? 'Auto (HI/EN)' : lang}
                  </option>
                ))}
              </select>

              <Link
                to="/voice"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F472B6]/30 bg-[#F472B6]/12 px-3 py-1.5 text-xs font-medium text-[#FBCFE8] transition-colors hover:bg-[#F472B6]/22"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Voice</span>
              </Link>
            </div>
          </div>

          {/* Expandable Chat Search Bar */}
          {showSearch && (
            <div className="border-b border-white/[0.06] bg-[#0B0714]/55 px-4 py-2.5 sm:px-6">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7EA6]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search messages in this conversation..."
                  autoFocus
                  className="w-full rounded-xl border border-white/10 bg-[#171024] py-2 pr-8 pl-9 text-xs text-white placeholder-[#8C7EA6] outline-none focus:border-[#C084FC]/60"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8C7EA6] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {!isConfigured && (
              <NoticeBanner
                title="Configuration Required"
                message="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, then deploy supabase/functions/chat with GROQ_API_KEY (default model: openai/gpt-oss-120b). See GROQ_SETUP.md."
              />
            )}

            {loadingMessages ? (
              <div className="flex items-center justify-center py-14 text-sm text-[#B8ADC9]">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#C084FC]" />
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <AishaAvatar size="lg" state={avatarState} showStateBadge />
                <h3 className="mt-5 text-lg font-semibold text-white">
                  Hey! I’ve been waiting for you ❤️
                </h3>
                <p className="mt-1.5 max-w-sm text-xs text-[#B8ADC9]">
                  Talk in English, Hindi, or Hinglish — Seorina will respond naturally in your
                  preferred language once your Groq Edge Function is connected.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {promptStarters.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => setDraft(starter)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#E9D5FF] transition-colors hover:border-[#C084FC]/40 hover:bg-[#C084FC]/15"
                    >
                      <Sparkles className="h-3 w-3 text-[#F472B6]" />
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#9E90B8]">
                No messages match “{searchQuery}”.
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const isUser = msg.role === 'user';
                const isEditing = editingMsgId === msg.id;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`group flex items-end gap-2.5 ${
                      isUser ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!isUser && <AishaAvatar size="sm" />}
                    <div
                      className={`relative max-w-[82%] sm:max-w-[70%] rounded-3xl px-4 py-3 text-sm leading-relaxed ${
                        isUser
                          ? 'rounded-br-md bg-gradient-to-br from-[#C084FC] via-[#A855F7] to-[#F472B6] text-white shadow-lg shadow-[#C084FC]/20'
                          : 'rounded-bl-md border border-white/[0.08] bg-white/[0.06] text-[#F3ECFF]'
                      }`}
                    >
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full min-w-[200px] rounded-xl border border-white/25 bg-black/25 px-3 py-2 text-sm text-white outline-none"
                          />
                          <div className="flex justify-end gap-2 text-xs">
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="rounded-full px-2.5 py-1 text-white/80 hover:bg-white/10"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(msg)}
                              className="rounded-full bg-white/20 px-3 py-1 font-semibold text-white hover:bg-white/30"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                          <div
                            className={`mt-1.5 flex items-center gap-2 text-[10px] ${
                              isUser ? 'justify-end text-white/75' : 'text-[#8C7EA6]'
                            }`}
                          >
                            <span>{formatTime(msg.created_at)}</span>
                            {!isUser && voice.isSupported && (
                              <button
                                type="button"
                                onClick={() =>
                                  voice.speak(msg.content, {
                                    mood: moodTrackingEnabled ? currentMood : undefined,
                                  })
                                }
                                title="Listen to Seorina"
                                className="opacity-70 transition-opacity hover:text-[#F472B6] hover:opacity-100"
                              >
                                <Volume2 className="h-3 w-3" />
                              </button>
                            )}
                            {isUser && (
                              <button
                                type="button"
                                onClick={() => handleStartEdit(msg)}
                                title="Edit message"
                                className="opacity-0 transition-opacity hover:text-white group-hover:opacity-100"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteMessage(msg)}
                              title="Delete message"
                              className="opacity-0 transition-opacity hover:text-rose-300 group-hover:opacity-100"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })
            )}

            {/* Typing Indicator */}
            {isWaitingFirstToken && (
              <div className="flex items-end gap-2.5">
                <AishaAvatar size="sm" />
                <div className="inline-flex items-center gap-1.5 rounded-3xl rounded-bl-md border border-white/[0.08] bg-white/[0.06] px-4 py-3.5">
                  <span className="h-2 w-2 rounded-full bg-[#C084FC] animate-bounce [animation-delay:-0.25s]" />
                  <span className="h-2 w-2 rounded-full bg-[#E879F9] animate-bounce [animation-delay:-0.12s]" />
                  <span className="h-2 w-2 rounded-full bg-[#F472B6] animate-bounce" />
                </div>
              </div>
            )}

            {/* Error Banner + Retry */}
            {errorMsg && (
              <div className="mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                {lastFailedMessages && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-300/35 bg-rose-500/20 px-3 py-1 text-[11px] font-semibold text-white hover:bg-rose-500/30"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-white/[0.07] bg-[#0B0714]/45 p-3 sm:p-4">
            {/* Suggested Memories Approval Bar */}
            {memoryEnabled && pendingMemories.length > 0 && (
              <div className="mb-3 space-y-2">
                {pendingMemories.map((cand) => (
                  <div
                    key={cand.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C084FC]/30 bg-[#C084FC]/10 px-3.5 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Brain className="h-3.5 w-3.5 shrink-0 text-[#F472B6]" />
                      <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-[#E9D5FF]">
                        {cand.memory_type}
                      </span>
                      <span className="truncate text-[#F3ECFF]">
                        {cand.memory_content}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={savingMemoryId === cand.id}
                        onClick={() => handleApproveMemory(cand)}
                        className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#C084FC] to-[#F472B6] px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                      >
                        {savingMemoryId === cand.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Check className="h-3 w-3" />
                        )}
                        Remember
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismissMemory(cand.id)}
                        className="rounded-full p-1 text-[#B8ADC9] hover:bg-white/10 hover:text-white"
                        aria-label="Dismiss memory suggestion"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {messages.length > 0 && !isGenerating && (
              <div className="mb-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleRegenerate}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-[#E9D5FF] transition-colors hover:border-[#C084FC]/40 hover:bg-white/[0.08]"
                >
                  <RefreshCw className="h-3 w-3 text-[#F472B6]" />
                  Regenerate
                </button>
              </div>
            )}

            <form onSubmit={handleSend} className="flex items-center gap-2.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={isGenerating}
                placeholder="Type in English, Hindi, or Hinglish..."
                className="flex-1 rounded-2xl border border-white/10 bg-[#171024]/85 px-4 py-3 text-sm text-white placeholder-[#8C7EA6] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20 disabled:opacity-60"
              />
              {isGenerating ? (
                <button
                  type="button"
                  onClick={handleStop}
                  aria-label="Stop generation"
                  className="inline-flex h-11 items-center gap-1.5 rounded-2xl border border-rose-500/40 bg-rose-500/20 px-4 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/30"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="glow-button inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white disabled:opacity-45 disabled:shadow-none"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
