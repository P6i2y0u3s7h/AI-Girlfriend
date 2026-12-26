import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  AudioWaveform,
  Brain,
  Check,
  CheckCheck,
  Copy,
  Globe,
  Loader2,
  Mic,
  MicOff,
  MoreVertical,
  Pause,
  Pencil,
  PhoneCall,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Share2,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import {
  AishaAvatar,
  mapMoodToAvatarState,
  type AvatarState,
} from '../components/ui/AishaAvatar';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';
import { useBond } from '../context/BondContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useSeorinaVoice } from '../hooks/useSeorinaVoice';
import { DEFAULT_PERSONALITY } from '../data/mockData';
import { aiService, type ChatLanguage } from '../services/aiService';
import { databaseService } from '../services/databaseService';
import {
  extractCandidateMemories,
  selectRelevantMemories,
  type MemoryCandidate,
} from '../services/memoryService';
import { detectMoodWithGrok, type EmotionalMood } from '../services/moodService';
import type { PersonalityConfig } from '../types';
import type { ConversationRow, MemoryRow, MessageRow } from '../types/database';

interface UIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  persisted?: boolean;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const languages: ChatLanguage[] = ['Auto', 'English', 'Hinglish', 'Hindi'];

const promptStarters = [
  'Hey Seorina, mera din kaisa raha bataun?',
  'Tell me something cute to smile about ✨',
  'Let’s talk about late-night songs 🎧',
];

export function ChatPage() {
  const { user, profile, isConfigured } = useAuth();
  const { awardXp } = useBond();
  const [personality] = useLocalStorage<PersonalityConfig>(
    'aisha-personality',
    DEFAULT_PERSONALITY
  );

  const userName = profile?.username || user?.email?.split('@')[0] || 'You';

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
  const [deepThink, setDeepThink] = useState(false);
  const [attachedFileName, setAttachedFileName] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showThreadsMobile, setShowThreadsMobile] = useState(false);

  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reactions, setReactions] = useState<Record<string, 'like' | 'dislike' | null>>({});
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isWaitingFirstToken, setIsWaitingFirstToken] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedMessages, setLastFailedMessages] = useState<UIMessage[] | null>(null);

  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [isListeningMic, setIsListeningMic] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const submittingRef = useRef(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const sttLang =
    language === 'Hindi' ? 'hi-IN' : language === 'English' ? 'en-US' : 'en-IN';
  const voice = useSeorinaVoice(sttLang);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2000);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  useEffect(() => {
    if (!voice.isSpeaking && playingMsgId) {
      setPlayingMsgId(null);
    }
  }, [voice.isSpeaking, playingMsgId]);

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
      .catch(() => {});

    databaseService
      .listMemories()
      .then((rows) => {
        if (active) setMemories(rows);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {}
    };
  }, []);

  const handleToggleMicInput = () => {
    if (isListeningMic) {
      try {
        recognitionRef.current?.stop();
      } catch {}
      setIsListeningMic(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setErrorMsg('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    setErrorMsg(null);
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = sttLang;

    const baseDraft = draft ? `${draft.trim()} ` : '';
    rec.onresult = (event) => {
      let spoken = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        spoken += event.results[i][0]?.transcript ?? '';
      }
      setDraft((baseDraft + spoken).trimStart());
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Please allow mic access.');
      }
      setIsListeningMic(false);
    };

    rec.onend = () => setIsListeningMic(false);

    recognitionRef.current = rec;
    setIsListeningMic(true);
    try {
      rec.start();
    } catch {
      setIsListeningMic(false);
    }
  };

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachedFileName(file.name);
    if (fileInputRef.current) fileInputRef.current.value = '';
    showToast(`Attached ${file.name}`);
  };

  const handlePlayMessage = (msg: UIMessage) => {
    if (playingMsgId === msg.id && voice.isSpeaking) {
      voice.togglePause();
      return;
    }
    setPlayingMsgId(msg.id);
    voice.speak(msg.content, {
      mood: moodTrackingEnabled ? currentMood : undefined,
      matureMode: Boolean(personality.matureMode),
      onEnd: () => setPlayingMsgId(null),
    });
  };

  const handleCopy = async (msg: UIMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      showToast('Copied to clipboard');
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      showToast('Could not copy text');
    }
  };

  const handleShare = async (msg: UIMessage) => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Seorina AI', text: msg.content });
        return;
      } catch {}
    }
    await handleCopy(msg);
  };

  const handleReaction = (id: string, value: 'like' | 'dislike') => {
    setReactions((prev) => ({
      ...prev,
      [id]: prev[id] === value ? null : value,
    }));
  };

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
      void awardXp('save_memory');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setSavingMemoryId(null);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setIsWaitingFirstToken(false);
  };

  const handleNewConversation = () => {
    handleStop();
    voice.stop();
    setErrorMsg(null);
    setLastFailedMessages(null);
    setMessages([]);
    setActiveConversationId(null);
    setShowThreadsMobile(false);
    setMenuOpen(false);
  };

  const handleSelectConversation = (conv: ConversationRow) => {
    if (conv.id === activeConversationId) {
      setShowThreadsMobile(false);
      return;
    }
    handleStop();
    voice.stop();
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
      setMenuOpen(false);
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
      const latestUserMsg =
        [...historyForApi].reverse().find((m) => m.role === 'user')?.content ?? '';
      const relevantMemories = memoryEnabled
        ? selectRelevantMemories(memories, latestUserMsg, 8).map((m) => ({
            memory_type: m.memory_type,
            memory_content: m.memory_content,
          }))
        : [];

      const recentWindow = historyForApi
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-12)
        .map((m, idx, arr) => ({
          role: m.role,
          content:
            deepThink && idx === arr.length - 1 && m.role === 'user'
              ? `[Please think carefully and give a thoughtful, nuanced reply]\n${m.content}`
              : m.content,
        }));

      streamedText = await aiService.streamChat({
        conversationId: conversationId ?? undefined,
        messages: recentWindow,
        memories: relevantMemories,
        detectedMood: moodForTurn ?? (moodTrackingEnabled ? currentMood : undefined),
        language,
        personality,
        matureMode: Boolean(personality.matureMode),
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

      let finalMsgId = assistantTempId;

      if (streamedText.trim() && conversationId && user && isConfigured) {
        const saved = await databaseService.addMessage({
          conversation_id: conversationId,
          user_id: user.id,
          role: 'assistant',
          content: streamedText,
        });
        finalMsgId = saved.id;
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

      if (streamedText.trim() && voice.autoSpeak && !voice.muted && voice.isSupported) {
        setPlayingMsgId(finalMsgId);
        voice.speak(streamedText, {
          mood: moodForTurn ?? (moodTrackingEnabled ? currentMood : undefined),
          matureMode: Boolean(personality.matureMode),
          onEnd: () => setPlayingMsgId(null),
        });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      if (insertedPlaceholder && !streamedText) {
        setMessages((prev) => prev.filter((m) => m.id !== assistantTempId));
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to receive response from Groq API.'
      );
      setLastFailedMessages(historyForApi);
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsGenerating(false);
      setIsWaitingFirstToken(false);
    }
  };

  const handleSend = async (e?: FormEvent, overrideText?: string) => {
    e?.preventDefault();
    const raw = (overrideText ?? draft).trim();
    if (!raw || isGenerating || submittingRef.current) return;

    submittingRef.current = true;
    const isTouchDevice =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches;

    try {
      const finalContent = attachedFileName
        ? `${raw}\n\n[Attached file reference: ${attachedFileName}]`
        : raw;

      if (isListeningMic) {
        try {
          recognitionRef.current?.stop();
        } catch {}
        setIsListeningMic(false);
      }

      setDraft('');
      setAttachedFileName(null);
      setErrorMsg(null);
      setLastFailedMessages(null);

      let convId = activeConversationId;

      if (isConfigured && user && !convId) {
        try {
          const title = raw.length > 42 ? `${raw.slice(0, 42)}…` : raw;
          const created = await databaseService.createConversation(user.id, title);
          convId = created.id;
          setActiveConversationId(created.id);
          setConversations((prev) => [created, ...prev]);
        } catch (err) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Failed to create conversation.'
          );
          setDraft(raw);
          return;
        }
      }

      const tempUserId = `user-temp-${Date.now()}`;
      const userMsg: UIMessage = {
        id: tempUserId,
        role: 'user',
        content: finalContent,
        created_at: new Date().toISOString(),
      };

      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      scrollToBottom();

      if (memoryEnabled && isConfigured && user) {
        const candidates = extractCandidateMemories(raw, memories);
        if (candidates.length > 0) {
          setPendingMemories((prev) => [...candidates, ...prev].slice(0, 3));
        }
      }

      if (isConfigured && user && convId) {
        try {
          const saved = await databaseService.addMessage({
            conversation_id: convId,
            user_id: user.id,
            role: 'user',
            content: finalContent,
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

      let detectedMood: EmotionalMood | undefined;
      if (moodTrackingEnabled && isConfigured && user) {
        const detected = await detectMoodWithGrok(raw);
        if (detected) {
          detectedMood = detected;
          setCurrentMood(detected);
          void databaseService
            .logMood({ user_id: user.id, mood: detected })
            .catch(() => {});
        }
      }

      await runStream(nextHistory, convId, detectedMood);
      void awardXp('first_chat');
    } finally {
      submittingRef.current = false;
      if (!isTouchDevice) {
        window.requestAnimationFrame(() => {
          textareaRef.current?.focus();
        });
      }
    }
  };

  const handleRewriteAction = () => {
    const trimmed = draft.trim();
    if (!trimmed) {
      showToast('Type a message first to rewrite it');
      textareaRef.current?.focus();
      return;
    }
    void handleSend(
      undefined,
      `Please rewrite this message to sound warmer, clearer, and more natural:\n"${trimmed}"`
    );
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      if (!draft.trim() || isGenerating || submittingRef.current) return;
      void handleSend();
    }
  };

  const handleRegenerate = async (targetMsgId?: string) => {
    if (isGenerating || messages.length === 0) return;

    const targetIndex = targetMsgId
      ? messages.findIndex((m) => m.id === targetMsgId)
      : messages.length - 1;
    const idx = targetIndex >= 0 ? targetIndex : messages.length - 1;
    const target = messages[idx];
    const baseHistory =
      target.role === 'assistant' ? messages.slice(0, idx) : messages.slice(0, idx + 1);
    if (baseHistory.length === 0) return;

    if (target.role === 'assistant') {
      setMessages(baseHistory);
      if (target.persisted && isConfigured) {
        try {
          await databaseService.deleteMessage(target.id);
        } catch {}
      }
    }

    await runStream(baseHistory, activeConversationId);
  };

  const handleDeleteMessage = async (msg: UIMessage) => {
    if (playingMsgId === msg.id) {
      voice.stop();
      setPlayingMsgId(null);
    }
    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    if (msg.persisted && isConfigured) {
      try {
        await databaseService.deleteMessage(msg.id);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not delete message.');
      }
    }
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

  const formatTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  };

  const avatarState: AvatarState = isListeningMic
    ? 'listening'
    : voice.isSpeaking && !voice.isPaused
      ? 'talking'
      : isWaitingFirstToken
        ? 'thinking'
        : isGenerating
          ? 'talking'
          : mapMoodToAvatarState(currentMood);

  const statusText = isListeningMic
    ? 'Listening...'
    : voice.isSpeaking && !voice.isPaused
      ? 'Speaking...'
      : isWaitingFirstToken
        ? 'Thinking...'
        : isGenerating
          ? 'Replying...'
          : 'Online • Ready to chat';

  const lastAssistantId = [...filteredMessages]
    .reverse()
    .find((m) => m.role === 'assistant')?.id;

  return (
    <AppLayout
      title="AI Chat"
      subtitle="Talk naturally with Seorina"
      hideHeader
      fullBleed
    >
      <div className="relative flex h-[100dvh] w-full overflow-hidden bg-[#FAF7FF]">
        {/* Soft flowing lavender wave background matching reference */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 800"
          preserveAspectRatio="none"
          className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-55"
        >
          <path
            d="M0,180 C280,80 560,290 920,140 C1080,80 1150,110 1200,130 L1200,0 L0,0 Z"
            fill="#F0EAFF"
          />
          <path
            d="M0,620 C260,510 560,720 900,560 C1050,490 1140,540 1200,570 L1200,800 L0,800 Z"
            fill="#EFE7FF"
          />
          <path
            d="M0,420 C320,330 660,510 1000,380 C1100,340 1160,360 1200,375 L1200,520 C880,620 500,450 0,530 Z"
            fill="#F5EEFF"
          />
        </svg>

        {/* Conversation History Sidebar (Desktop fixed inside chat + Mobile Drawer) */}
        <aside
          className={`${
            showThreadsMobile ? 'flex' : 'hidden'
          } fixed inset-y-0 left-0 z-40 w-72 flex-col border-r border-[#E9DDFC] bg-white/98 backdrop-blur-2xl md:static md:flex md:bg-white/65`}
        >
          <div className="flex items-center justify-between border-b border-[#E9DDFC] p-3.5">
            <h2 className="text-sm font-bold text-[#191329]">Chats</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleNewConversation}
                className="glow-button inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                New
              </button>
              <button
                type="button"
                onClick={() => setShowThreadsMobile(false)}
                aria-label="Close history"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E9DDFC] text-[#766B87] md:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {loadingThreads ? (
              <div className="flex items-center justify-center py-10 text-xs text-[#766B87]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#9333EA]" />
                Loading chats...
              </div>
            ) : conversations.length === 0 ? (
              <p className="px-2 py-8 text-center text-xs text-[#766B87]">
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
                        ? 'border-[#D8B4FE] bg-[#F2EBFF]'
                        : 'border-transparent hover:bg-[#F8F6FF]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectConversation(conv)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-[#191329]">
                        {conv.title}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[#766B87]">
                        {new Date(conv.updated_at).toLocaleDateString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(conv.id)}
                      title="Delete conversation"
                      className="rounded-lg p-1 text-[#766B87] opacity-0 transition-opacity hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Main Chat Column */}
        <div className="relative z-10 flex flex-1 flex-col min-w-0">
          {/* Single Clean Sticky Header + Centered Status Pill */}
          <header className="sticky top-0 z-20 border-b border-[#E9DDFC]/80 bg-white/82 px-3 pt-2.5 pb-2 backdrop-blur-xl sm:px-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Link
                  to="/dashboard"
                  aria-label="Back to dashboard"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E9DDFC] bg-white text-[#191329] shadow-xs hover:bg-[#F2EBFF]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <AishaAvatar
                  size="md"
                  state={avatarState}
                  speechEnergy={voice.speechEnergy}
                  showStatus
                />
                <div className="min-w-0">
                  <h1 className="truncate text-base font-extrabold text-[#191329] leading-tight">
                    Seorina AI <span aria-hidden="true">💜</span>
                  </h1>
                  <p className="truncate text-[11px] font-medium text-[#766B87]">
                    Your AI Companion
                  </p>
                </div>
              </div>

              <div className="relative flex items-center gap-2">
                <Link
                  to="/voice"
                  aria-label="Start voice call"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E9DDFC] bg-[#F2EBFF] text-[#9333EA] transition-colors hover:bg-[#E9D5FF]"
                >
                  <PhoneCall className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-label="Chat menu"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E9DDFC] bg-white text-[#191329] hover:bg-[#F2EBFF]"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-11 right-0 z-30 w-52 rounded-2xl border border-[#E9DDFC] bg-white p-1.5 shadow-[0_14px_34px_-10px_rgba(147,51,234,0.24)]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setShowThreadsMobile(true);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#191329] hover:bg-[#F2EBFF] md:hidden"
                      >
                        <AudioWaveform className="h-3.5 w-3.5 text-[#9333EA]" />
                        Conversation history
                      </button>
                      <button
                        type="button"
                        onClick={handleNewConversation}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#191329] hover:bg-[#F2EBFF]"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#9333EA]" />
                        New conversation
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSearch((v) => !v);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#191329] hover:bg-[#F2EBFF]"
                      >
                        <Search className="h-3.5 w-3.5 text-[#9333EA]" />
                        Search messages
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          voice.setAutoSpeak(!voice.autoSpeak);
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#191329] hover:bg-[#F2EBFF]"
                      >
                        {voice.autoSpeak ? (
                          <Volume2 className="h-3.5 w-3.5 text-[#EC4899]" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5 text-[#766B87]" />
                        )}
                        Auto-Speak: {voice.autoSpeak ? 'On' : 'Off'}
                      </button>
                      {activeConversationId && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(activeConversationId)}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete chat
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Centered Status Pill matching reference */}
            <div className="mt-2 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#191329] shadow-xs">
                <AudioWaveform className="h-3.5 w-3.5 text-[#9333EA]" />
                <span
                  className={`h-2 w-2 rounded-full ${
                    isListeningMic
                      ? 'bg-[#9333EA] animate-pulse'
                      : isWaitingFirstToken
                        ? 'bg-[#C084FC] animate-pulse'
                        : voice.isSpeaking || isGenerating
                          ? 'bg-[#EC4899] animate-pulse'
                          : 'bg-emerald-500'
                  }`}
                />
                {statusText}
              </span>
            </div>
          </header>

          {/* Expandable Search */}
          <AnimatePresence>
            {showSearch && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-b border-[#E9DDFC] bg-white/95 px-4 py-2"
              >
                <div className="relative mx-auto max-w-2xl">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#766B87]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search messages..."
                    autoFocus
                    className="w-full rounded-xl border border-[#E9DDFC] bg-[#FAF7FF] py-2 pr-8 pl-9 text-xs text-[#191329] outline-none focus:border-[#9333EA]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#766B87]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Toast */}
          <AnimatePresence>
            {toastMsg && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="pointer-events-none fixed top-24 left-1/2 z-40 -translate-x-1/2 rounded-full border border-[#D8B4FE] bg-white px-4 py-1.5 text-xs font-semibold text-[#7E22CE] shadow-md"
              >
                {toastMsg}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-4">
              {!isConfigured && (
                <NoticeBanner
                  title="Configuration Required"
                  message="Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env and deploy supabase/functions/chat with GROQ_API_KEY."
                />
              )}

              {loadingMessages ? (
                <div className="flex items-center justify-center py-14 text-sm text-[#766B87]">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#9333EA]" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <AishaAvatar
                    size="xl"
                    state={avatarState}
                    speechEnergy={voice.speechEnergy}
                    showStateBadge
                  />
                  <h3 className="mt-4 text-lg font-extrabold text-[#191329]">
                    Hey! I’ve been waiting for you 💜
                  </h3>
                  <p className="mt-1 max-w-sm text-xs text-[#766B87]">
                    Chat warmly in English, Hindi, or Hinglish — powered by Groq AI.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2">
                    {promptStarters.map((starter) => (
                      <button
                        key={starter}
                        type="button"
                        onClick={() => setDraft(starter)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-white px-3.5 py-1.5 text-xs font-medium text-[#191329] shadow-xs hover:border-[#C084FC] hover:bg-[#F2EBFF]"
                      >
                        <Sparkles className="h-3 w-3 text-[#EC4899]" />
                        {starter}
                      </button>
                    ))}
                  </div>
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#766B87]">
                  No messages match “{searchQuery}”.
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const isEditing = editingMsgId === msg.id;
                  const isPlayingThis = playingMsgId === msg.id && voice.isSpeaking;
                  const reaction = reactions[msg.id];
                  const isLastAssistant = !isUser && msg.id === lastAssistantId;

                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      className={`group flex items-start gap-2.5 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isUser && (
                        <AishaAvatar
                          size="sm"
                          state={isPlayingThis && !voice.isPaused ? 'talking' : 'idle'}
                          speechEnergy={isPlayingThis ? voice.speechEnergy : 0}
                          className="mt-1"
                        />
                      )}

                      <div
                        className={`flex max-w-[82%] flex-col sm:max-w-[70%] ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`rounded-3xl px-4 py-2.5 text-sm leading-relaxed ${
                            isUser
                              ? 'rounded-tr-md bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#EC4899] text-white shadow-[0_8px_22px_-8px_rgba(147,51,234,0.45)]'
                              : `rounded-tl-md border bg-white/95 text-[#191329] shadow-[0_8px_24px_-14px_rgba(147,51,234,0.18)] ${
                                  isPlayingThis
                                    ? 'border-[#9333EA] ring-2 ring-[#C084FC]/30'
                                    : 'border-[#E9DDFC]'
                                }`
                          }`}
                        >
                          {isEditing ? (
                            <div className="space-y-2">
                              <textarea
                                rows={2}
                                value={editingText}
                                onChange={(e) => setEditingText(e.target.value)}
                                className="w-full min-w-0 rounded-xl border border-white/40 bg-white/20 px-3 py-2 text-sm text-white outline-none"
                              />
                              <div className="flex justify-end gap-2 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setEditingMsgId(null)}
                                  className="rounded-full px-2.5 py-1 text-white/90"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(msg)}
                                  className="rounded-full bg-white/25 px-3 py-1 font-semibold text-white"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="whitespace-pre-wrap break-words">{msg.content}</p>

                              {/* Inside-bubble timestamp & controls matching reference */}
                              <div
                                className={`mt-2 flex items-center gap-2 text-[10px] ${
                                  isUser ? 'justify-end text-white/85' : 'text-[#766B87]'
                                }`}
                              >
                                <span>{formatTime(msg.created_at)}</span>

                                {isUser ? (
                                  <>
                                    {msg.persisted ? (
                                      <CheckCheck className="h-3.5 w-3.5 text-white" />
                                    ) : (
                                      <Check className="h-3 w-3 text-white/85" />
                                    )}
                                  </>
                                ) : (
                                  voice.isSupported && (
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handlePlayMessage(msg)}
                                        title={isPlayingThis && !voice.isPaused ? 'Pause' : 'Play'}
                                        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F2EBFF] text-[#9333EA] transition-colors hover:bg-[#E9D5FF]"
                                      >
                                        {isPlayingThis && !voice.isPaused ? (
                                          <Pause className="h-3 w-3" />
                                        ) : isPlayingThis && voice.isPaused ? (
                                          <Play className="h-3 w-3" />
                                        ) : (
                                          <Volume2 className="h-3 w-3" />
                                        )}
                                      </button>
                                      {isPlayingThis && (
                                        <span className="inline-flex h-4 items-center gap-0.5">
                                          {[0.4, 0.85, 0.55, 1, 0.7, 0.9, 0.5, 0.8].map((w, i) => (
                                            <span
                                              key={i}
                                              className="w-0.5 rounded-full bg-[#9333EA] transition-all duration-100"
                                              style={{
                                                height: voice.isPaused
                                                  ? '4px'
                                                  : `${Math.max(4, voice.speechEnergy * w * 14)}px`,
                                              }}
                                            />
                                          ))}
                                        </span>
                                      )}
                                    </div>
                                  )
                                )}
                              </div>
                            </>
                          )}
                        </div>

                        {/* Floating circular action buttons below latest AI message (matches reference!) */}
                        {!isUser && (
                          <div
                            className={`mt-2 flex items-center gap-1.5 ${
                              isLastAssistant ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                            } transition-opacity`}
                          >
                            {[
                              {
                                label: 'Like',
                                icon: ThumbsUp,
                                active: reaction === 'like',
                                onClick: () => handleReaction(msg.id, 'like'),
                              },
                              {
                                label: 'Dislike',
                                icon: ThumbsDown,
                                active: reaction === 'dislike',
                                onClick: () => handleReaction(msg.id, 'dislike'),
                              },
                              {
                                label: 'Copy',
                                icon: copiedId === msg.id ? Check : Copy,
                                active: copiedId === msg.id,
                                onClick: () => void handleCopy(msg),
                              },
                              {
                                label: 'Regenerate',
                                icon: RefreshCw,
                                active: false,
                                onClick: () => void handleRegenerate(msg.id),
                              },
                              {
                                label: 'Share',
                                icon: Share2,
                                active: false,
                                onClick: () => void handleShare(msg),
                              },
                            ].map(({ label, icon: Icon, active, onClick }) => (
                              <button
                                key={label}
                                type="button"
                                onClick={onClick}
                                title={label}
                                aria-label={label}
                                className={`flex h-8 w-8 items-center justify-center rounded-full border bg-white shadow-xs transition-all hover:scale-105 hover:border-[#C084FC] hover:text-[#9333EA] ${
                                  active
                                    ? 'border-[#9333EA] text-[#9333EA]'
                                    : 'border-[#E9DDFC] text-[#5E5470]'
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5" />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Subtle Edit / Delete on user hover */}
                        {isUser && !isEditing && (
                          <div className="mt-1 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsgId(msg.id);
                                setEditingText(msg.content);
                              }}
                              title="Edit"
                              className="rounded-full p-1 text-[#766B87] hover:bg-white hover:text-[#9333EA]"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteMessage(msg)}
                              title="Delete"
                              className="rounded-full p-1 text-[#766B87] hover:bg-rose-50 hover:text-rose-500"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* User Avatar on right matching reference */}
                      {isUser && (
                        profile?.avatar_url ? (
                          <img
                            src={profile.avatar_url}
                            alt={userName}
                            className="mt-1 h-8 w-8 shrink-0 rounded-full border border-[#E9DDFC] object-cover shadow-xs"
                          />
                        ) : (
                          <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E9DDFC] bg-gradient-to-br from-[#F0EAFF] to-[#FCE7F3] text-xs font-bold text-[#7E22CE] uppercase shadow-xs">
                            {userName.charAt(0)}
                          </div>
                        )
                      )}
                    </motion.div>
                  );
                })
              )}

              {/* Typing / Thinking Indicator */}
              <AnimatePresence>
                {isWaitingFirstToken && (
                  <motion.div
                    key="typing-indicator"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="flex items-center gap-2.5"
                  >
                    <AishaAvatar size="sm" state="thinking" />
                    <div className="inline-flex items-center gap-2 rounded-3xl rounded-tl-md border border-[#E9DDFC] bg-white px-4 py-3 shadow-sm">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#9333EA] animate-bounce [animation-delay:-0.25s]" />
                        <span className="h-2 w-2 rounded-full bg-[#C084FC] animate-bounce [animation-delay:-0.12s]" />
                        <span className="h-2 w-2 rounded-full bg-[#EC4899] animate-bounce" />
                      </span>
                      <span className="text-xs font-medium text-[#766B87]">
                        Seorina is thinking...
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {errorMsg && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                  {lastFailedMessages && (
                    <button
                      type="button"
                      onClick={() => void runStream(lastFailedMessages, activeConversationId)}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-white px-3 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  )}
                </div>
              )}

              <div ref={endRef} />
            </div>
          </div>

          {/* Bottom Floating Action Row + Two-Row Composer Card */}
          <div className="bg-gradient-to-t from-[#FAF7FF] via-[#FAF7FF]/95 to-transparent px-2.5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
            <div className="mx-auto max-w-3xl">
              {/* Memory suggestion pill */}
              {memoryEnabled && pendingMemories.length > 0 && (
                <div className="mb-2 space-y-1.5">
                  {pendingMemories.map((cand) => (
                    <div
                      key={cand.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[#D8B4FE] bg-white px-3 py-1.5 text-xs shadow-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Brain className="h-3.5 w-3.5 shrink-0 text-[#9333EA]" />
                        <span className="truncate text-[#191329]">{cand.memory_content}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={savingMemoryId === cand.id}
                          onClick={() => handleApproveMemory(cand)}
                          className="rounded-full bg-gradient-to-r from-[#9333EA] to-[#EC4899] px-2.5 py-1 text-[10px] font-semibold text-white"
                        >
                          Remember
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingMemories((prev) => prev.filter((c) => c.id !== cand.id))
                          }
                          className="p-0.5 text-[#766B87]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Action Pill Row (Centered, wraps cleanly on small phones) */}
              <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                <Link
                  to="/voice"
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#C084FC] bg-white px-4 py-2 text-xs font-bold text-[#581C87] shadow-[0_6px_16px_-8px_rgba(147,51,234,0.35)] transition-all hover:bg-[#F2EBFF]"
                >
                  <AudioWaveform className="h-4 w-4 text-[#9333EA]" />
                  Voice Mode
                </Link>
                <button
                  type="button"
                  onClick={handleRewriteAction}
                  disabled={isGenerating}
                  className="inline-flex items-center gap-1.5 rounded-2xl border border-[#E9DDFC] bg-white px-4 py-2 text-xs font-bold text-[#191329] shadow-xs transition-all hover:border-[#C084FC] hover:bg-[#F2EBFF] disabled:opacity-50"
                >
                  <Wand2 className="h-4 w-4 text-[#766B87]" />
                  Rewrite
                </button>
              </div>

              {/* Tiny decorative grab handle matching reference */}
              <div className="mx-auto mb-2 h-1 w-8 rounded-full bg-[#D8B4FE]" />

              {attachedFileName && (
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#D8B4FE] bg-white px-3 py-1 text-[11px] font-medium text-[#581C87]">
                  <span className="max-w-[200px] truncate">{attachedFileName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachedFileName(null)}
                    className="hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Two-Row Glowing White Composer Card */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="rounded-[1.6rem] border border-[#E9DDFC] bg-white p-2.5 shadow-[0_12px_36px_-14px_rgba(147,51,234,0.28)] transition-all focus-within:border-[#9333EA] focus-within:ring-4 focus-within:ring-[#C084FC]/20"
              >
                {/* Row 1: Sparkles + Textarea */}
                <div className="flex items-start gap-2 px-1.5 pt-0.5 pb-2">
                  <Sparkles className="mt-1 h-4 w-4 shrink-0 text-[#9333EA]" />
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    disabled={isGenerating}
                    placeholder="Ask anything..."
                    className="max-h-28 flex-1 resize-none bg-transparent text-sm text-[#191329] placeholder-[#9B91AF] outline-none disabled:opacity-60"
                  />
                </div>

                {/* Row 2: + | Deep Think | Auto (HI/EN) | Mic | Send */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2EBFF] pt-2">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Attach file"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2EBFF] text-[#581C87] hover:bg-[#E9D5FF]"
                    >
                      <Plus className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeepThink((v) => !v)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                        deepThink
                          ? 'bg-gradient-to-r from-[#9333EA] to-[#C084FC] text-white shadow-xs'
                          : 'bg-[#F2EBFF] text-[#581C87] hover:bg-[#E9D5FF]'
                      }`}
                    >
                      <Brain className="h-3.5 w-3.5" />
                      <span>Deep Think</span>
                    </button>

                    <label className="relative inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FAF7FF] border border-[#E9DDFC] px-2.5 py-1 text-[11px] font-semibold text-[#5E5470]">
                      <Globe className="h-3 w-3 text-[#766B87]" />
                      <select
                        value={language}
                        onChange={(e) => setLanguage(e.target.value as ChatLanguage)}
                        aria-label="Language"
                        className="bg-transparent pr-1 text-[11px] font-semibold text-[#5E5470] outline-none cursor-pointer"
                      >
                        {languages.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang === 'Auto' ? 'Auto (HI/EN)' : lang}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleMicInput}
                      aria-label={isListeningMic ? 'Stop voice input' : 'Start voice input'}
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition-all ${
                        isListeningMic
                          ? 'bg-[#FCE7F3] text-[#EC4899] ring-2 ring-[#EC4899]/40 animate-pulse'
                          : 'text-[#766B87] hover:bg-[#F2EBFF] hover:text-[#9333EA]'
                      }`}
                    >
                      {isListeningMic ? (
                        <MicOff className="h-4 w-4" />
                      ) : (
                        <Mic className="h-4 w-4" />
                      )}
                    </button>

                    {isGenerating ? (
                      <button
                        type="button"
                        onClick={handleStop}
                        aria-label="Stop generation"
                        className="inline-flex h-9 items-center gap-1 rounded-full bg-rose-500 px-3 text-xs font-semibold text-white"
                      >
                        <Square className="h-3 w-3 fill-current" />
                        Stop
                      </button>
                    ) : (
                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.9 }}
                        disabled={!draft.trim()}
                        aria-label="Send message"
                        className="glow-button flex h-9 w-9 items-center justify-center rounded-full text-white disabled:opacity-45 disabled:shadow-none"
                      >
                        <Send className="h-4 w-4" />
                      </motion.button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
