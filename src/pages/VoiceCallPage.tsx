import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  History,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { AishaAvatar, type AvatarState } from '../components/ui/AishaAvatar';
import { useAuth } from '../context/AuthContext';
import { useCallTimer } from '../hooks/useCallTimer';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { useVoiceVisualizer } from '../hooks/useVoiceVisualizer';
import { DEFAULT_PERSONALITY } from '../data/mockData';
import { aiService, type GrokMessageInput } from '../services/aiService';
import { databaseService } from '../services/databaseService';
import type { PersonalityConfig } from '../types';
import type { CallHistoryRow } from '../types/database';

type CallPhase = 'idle' | 'listening' | 'thinking' | 'speaking';

// Minimal typing for browser SpeechRecognition (Web Speech API)
interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const langOptions = [
  { label: 'English (India)', code: 'en-IN', grokLang: 'Hinglish' as const },
  { label: 'English (US)', code: 'en-US', grokLang: 'English' as const },
  { label: 'Hindi (India)', code: 'hi-IN', grokLang: 'Hindi' as const },
];

export function VoiceCallPage() {
  const { user, isConfigured } = useAuth();
  const [personality] = useLocalStorage<PersonalityConfig>(
    'aisha-personality',
    DEFAULT_PERSONALITY
  );

  const [inCall, setInCall] = useState(false);
  const [phase, setPhase] = useState<CallPhase>('idle');
  const [muted, setMuted] = useState(false);
  const [speakerOff, setSpeakerOff] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const [transcript, setTranscript] = useState('');
  const [assistantText, setAssistantText] = useState('');
  const [fallbackInput, setFallbackInput] = useState('');

  // Voice & TTS settings
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('');
  const [speechRate, setSpeechRate] = useState(1.0);
  const [langCode, setLangCode] = useState('en-IN');

  // Side drawer (settings + call history)
  const [drawerTab, setDrawerTab] = useState<'settings' | 'history' | null>(null);
  const [callHistory, setCallHistory] = useState<CallHistoryRow[]>([]);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const historyRef = useRef<GrokMessageInput[]>([]);
  const callStartRef = useRef<number | null>(null);
  const inCallRef = useRef(false);
  const mutedRef = useRef(false);
  const speakerOffRef = useRef(false);
  const phaseRef = useRef<CallPhase>('idle');

  const sttSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const { seconds, formatted } = useCallTimer(inCall);
  const { levels } = useVoiceVisualizer(
    mediaStream,
    inCall && !muted && phase === 'listening',
    18
  );

  useEffect(() => {
    inCallRef.current = inCall;
  }, [inCall]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    speakerOffRef.current = speakerOff;
  }, [speakerOff]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Load available browser TTS voices
  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (list.length > 0 && !selectedVoiceURI) {
        const preferred =
          list.find((v) => /female|samantha|zira|veena|karen|aria/i.test(v.name)) ??
          list.find((v) => v.lang.startsWith('en')) ??
          list[0];
        if (preferred) setSelectedVoiceURI(preferred.voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported, selectedVoiceURI]);

  // Load Supabase call history
  useEffect(() => {
    if (!isConfigured || !user) return;
    databaseService
      .listCallHistory(20)
      .then(setCallHistory)
      .catch(() => {
        // Ignore if table not migrated yet
      });
  }, [isConfigured, user]);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    recognitionRef.current = null;
  }, []);

  const stopSpeech = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
  }, [ttsSupported]);

  const startListening = useCallback(() => {
    if (!inCallRef.current || mutedRef.current) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setPhase('idle');
      return;
    }

    stopRecognition();
    const rec = new Ctor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = langCode;

    let finalUtterance = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalUtterance += ` ${piece}`;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalUtterance || interim).trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setPermissionDenied(true);
        setErrorMsg('Microphone permission was denied. Allow mic access or type below.');
        return;
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setErrorMsg(`Speech recognition error: ${event.error}`);
      }
    };

    rec.onend = () => {
      const spoken = finalUtterance.trim();
      if (spoken && inCallRef.current) {
        void sendToGrokAndSpeak(spoken);
      } else if (inCallRef.current && !mutedRef.current && phaseRef.current === 'listening') {
        // Restart listening smoothly if user paused silently
        window.setTimeout(() => startListening(), 250);
      }
    };

    recognitionRef.current = rec;
    setPhase('listening');
    try {
      rec.start();
    } catch {
      // Ignore start race
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [langCode, stopRecognition]);

  const speakResponse = useCallback(
    (text: string) => {
      if (!ttsSupported || speakerOffRef.current || !text.trim()) {
        if (inCallRef.current && !mutedRef.current && sttSupported) {
          startListening();
        } else {
          setPhase('idle');
        }
        return;
      }

      stopSpeech();
      const utterance = new SpeechSynthesisUtterance(text);
      const chosen = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (chosen) utterance.voice = chosen;
      utterance.lang = langCode;
      utterance.rate = speechRate;
      utterance.pitch = 1.05;

      utterance.onstart = () => setPhase('speaking');
      utterance.onend = () => {
        if (inCallRef.current && !mutedRef.current && sttSupported) {
          startListening();
        } else {
          setPhase('idle');
        }
      };
      utterance.onerror = () => {
        setPhase('idle');
      };

      setPhase('speaking');
      window.speechSynthesis.speak(utterance);
    },
    [
      ttsSupported,
      voices,
      selectedVoiceURI,
      langCode,
      speechRate,
      stopSpeech,
      sttSupported,
      startListening,
    ]
  );

  const sendToGrokAndSpeak = useCallback(
    async (userText: string) => {
      stopRecognition();
      stopSpeech();
      setErrorMsg(null);
      setAssistantText('');
      setPhase('thinking');

      const nextHistory: GrokMessageInput[] = [
        ...historyRef.current,
        { role: 'user' as const, content: userText },
      ].slice(-12);
      historyRef.current = nextHistory;

      const controller = new AbortController();
      abortRef.current = controller;

      const activeLang =
        langOptions.find((l) => l.code === langCode)?.grokLang ?? 'Hinglish';

      try {
        const reply = await aiService.streamChat({
          messages: nextHistory,
          language: activeLang,
          personality,
          signal: controller.signal,
          onToken: (delta) => {
            setAssistantText((prev) => prev + delta);
          },
        });

        if (controller.signal.aborted) return;

        historyRef.current = [
          ...historyRef.current,
          { role: 'assistant' as const, content: reply },
        ].slice(-12);

        speakResponse(reply);
      } catch (err) {
        if (controller.signal.aborted) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'Failed to reach Grok API.'
        );
        setPhase('idle');
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [langCode, personality, speakResponse, stopRecognition, stopSpeech]
  );

  const handleStartCall = async () => {
    setErrorMsg(null);
    setPermissionDenied(false);
    setTranscript('');
    setAssistantText('');
    historyRef.current = [];
    callStartRef.current = Date.now();

    // Request microphone access for Web Audio API waveform
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setMediaStream(stream);
      } catch {
        setPermissionDenied(true);
        setErrorMsg(
          'Microphone permission denied or unavailable. You can still type messages below.'
        );
      }
    }

    setInCall(true);
    inCallRef.current = true;

    if (sttSupported && !mutedRef.current) {
      window.setTimeout(() => startListening(), 150);
    } else if (!sttSupported) {
      setErrorMsg(
        'Browser speech-to-text is unavailable here. Use the text input below to talk with Seorina via Groq + TTS.'
      );
    }
  };

  const handleEndCall = useCallback(async () => {
    const durationSecs = seconds;
    const startedAt = callStartRef.current
      ? new Date(callStartRef.current).toISOString()
      : new Date().toISOString();

    stopRecognition();
    stopSpeech();
    abortRef.current?.abort();
    abortRef.current = null;

    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      setMediaStream(null);
    }

    setInCall(false);
    inCallRef.current = false;
    setPhase('idle');
    setMuted(false);

    // Log call record in Supabase call_history
    if (isConfigured && user && durationSecs > 0) {
      try {
        const selectedVoiceName =
          voices.find((v) => v.voiceURI === selectedVoiceURI)?.name ?? 'Browser Default';
        const logged = await databaseService.logCall({
          user_id: user.id,
          title: 'Voice conversation',
          voice_preset: selectedVoiceName.slice(0, 40),
          duration_seconds: durationSecs,
          mood: 'calm',
          started_at: startedAt,
          ended_at: new Date().toISOString(),
        });
        setCallHistory((prev) => [logged, ...prev]);
      } catch {
        // Ignore if database isn't ready
      }
    }
  }, [
    isConfigured,
    mediaStream,
    seconds,
    selectedVoiceURI,
    stopRecognition,
    stopSpeech,
    user,
    voices,
  ]);

  // Cleanup microphone & TTS on unmount
  useEffect(() => {
    return () => {
      stopRecognition();
      stopSpeech();
      abortRef.current?.abort();
      mediaStream?.getTracks().forEach((t) => t.stop());
    };
  }, [mediaStream, stopRecognition, stopSpeech]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    mutedRef.current = next;
    if (next) {
      stopRecognition();
      if (phase === 'listening') setPhase('idle');
    } else if (inCall && phase !== 'thinking' && phase !== 'speaking') {
      startListening();
    }
  };

  const handleToggleSpeaker = () => {
    const next = !speakerOff;
    setSpeakerOff(next);
    if (next) stopSpeech();
  };

  const handleFallbackSend = (e: FormEvent) => {
    e.preventDefault();
    const text = fallbackInput.trim();
    if (!text || !inCall) return;
    setTranscript(text);
    setFallbackInput('');
    void sendToGrokAndSpeak(text);
  };

  const statusLabel = !inCall
    ? 'Tap to start voice conversation'
    : muted && phase === 'idle'
      ? 'Microphone muted'
      : phase === 'listening'
        ? 'Listening...'
        : phase === 'thinking'
          ? 'Thinking...'
          : phase === 'speaking'
            ? 'Speaking...'
            : 'Ready';

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const avatarState: AvatarState =
    phase === 'speaking'
      ? 'talking'
      : phase === 'listening'
        ? 'listening'
        : phase === 'thinking'
          ? 'thinking'
          : 'idle';

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-[#0B0714] text-white">
      <AmbientBackground />

      {/* Top minimal call bar */}
      <header className="relative z-20 flex h-18 items-center justify-between px-4 sm:px-8">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#E9D5FF] backdrop-blur-md transition-colors hover:bg-white/[0.1]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>

        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 font-mono text-xs text-[#E9D5FF] backdrop-blur-md">
          <Clock className="h-3.5 w-3.5 text-[#F472B6]" />
          {formatted}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setDrawerTab((t) => (t === 'settings' ? null : 'settings'))
            }
            aria-label="Voice settings"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
              drawerTab === 'settings'
                ? 'border-[#C084FC]/50 bg-[#C084FC]/20 text-white'
                : 'border-white/10 bg-white/[0.04] text-[#E9D5FF] hover:bg-white/[0.1]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() =>
              setDrawerTab((t) => (t === 'history' ? null : 'history'))
            }
            aria-label="Call history"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
              drawerTab === 'history'
                ? 'border-[#F472B6]/50 bg-[#F472B6]/20 text-white'
                : 'border-white/10 bg-white/[0.04] text-[#E9D5FF] hover:bg-white/[0.1]'
            }`}
          >
            <History className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Center Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 pb-8 text-center">
        {/* Error / permission alert */}
        {errorMsg && (
          <div className="mb-6 flex w-full max-w-md items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-left text-xs text-rose-200 backdrop-blur-md">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Large Animated Aisha Avatar */}
        <AishaAvatar size="hero" state={avatarState} />

        {/* Name & Live Status */}
        <h1 className="mt-8 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Seorina AI
        </h1>
        <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-1 text-xs font-medium text-[#E9D5FF] backdrop-blur-md">
          <span
            className={`h-2 w-2 rounded-full ${
              phase === 'listening'
                ? 'bg-[#C084FC] animate-pulse'
                : phase === 'thinking'
                  ? 'bg-[#E879F9] animate-pulse'
                  : phase === 'speaking'
                    ? 'bg-[#F472B6] animate-pulse'
                    : 'bg-[#8C7EA6]'
            }`}
          />
          {statusLabel}
        </p>

        {/* Web Audio API Waveform */}
        <div className="mt-7 flex h-12 items-center justify-center gap-1.5">
          {levels.map((level, i) => {
            const speakingWave =
              phase === 'speaking'
                ? 0.28 + Math.abs(Math.sin((i + 1) * 0.7)) * 0.65
                : level;
            return (
              <motion.span
                key={i}
                animate={
                  phase === 'speaking'
                    ? { scaleY: [0.22, speakingWave, 0.28] }
                    : { scaleY: level }
                }
                transition={
                  phase === 'speaking'
                    ? {
                        duration: 0.7 + (i % 4) * 0.14,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                    : { duration: 0.08 }
                }
                className="h-10 w-1.5 origin-center rounded-full bg-gradient-to-t from-[#C084FC] to-[#F472B6]"
              />
            );
          })}
        </div>

        {/* Live Transcript / Response Area */}
        <div className="mt-6 min-h-[76px] w-full max-w-lg space-y-2">
          {transcript && (
            <p className="text-xs text-[#B8ADC9]">
              <span className="font-semibold text-[#E9D5FF]">You: </span>
              {transcript}
            </p>
          )}
          {assistantText && (
            <p className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm leading-relaxed text-white backdrop-blur-md">
              {assistantText}
            </p>
          )}
        </div>

        {/* Fallback text input when STT unavailable or mic denied */}
        {inCall && (!sttSupported || permissionDenied) && (
          <form
            onSubmit={handleFallbackSend}
            className="mt-4 flex w-full max-w-md items-center gap-2"
          >
            <input
              type="text"
              value={fallbackInput}
              onChange={(e) => setFallbackInput(e.target.value)}
              placeholder="Type your message to speak with Seorina..."
              className="flex-1 rounded-full border border-white/15 bg-[#171024]/85 px-4 py-2.5 text-xs text-white placeholder-[#8C7EA6] outline-none focus:border-[#C084FC]/60"
            />
            <button
              type="submit"
              className="glow-button inline-flex h-10 w-10 items-center justify-center rounded-full text-white"
              aria-label="Send voice fallback text"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        )}
      </main>

      {/* Bottom Controls */}
      <footer className="relative z-20 flex items-center justify-center gap-5 px-4 pb-10">
        <button
          type="button"
          onClick={handleToggleMute}
          disabled={!inCall}
          aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
          className={`flex h-14 w-14 items-center justify-center rounded-full border backdrop-blur-md transition-all disabled:opacity-40 ${
            muted
              ? 'border-[#F472B6]/50 bg-[#F472B6]/20 text-[#FBCFE8]'
              : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
          }`}
        >
          {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
        </button>

        {inCall ? (
          <button
            type="button"
            onClick={handleEndCall}
            aria-label="End call"
            className="inline-flex h-16 items-center gap-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 px-8 text-sm font-semibold text-white shadow-[0_0_32px_rgba(244,63,94,0.45)] transition-transform hover:scale-105"
          >
            <PhoneOff className="h-5 w-5" />
            End Call
          </button>
        ) : (
          <button
            type="button"
            onClick={handleStartCall}
            aria-label="Start voice call"
            className="glow-button inline-flex h-16 items-center gap-2.5 rounded-full px-9 text-sm font-semibold text-white"
          >
            <PhoneCall className="h-5 w-5" />
            Start Voice Call
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleSpeaker}
          aria-label={speakerOff ? 'Unmute speaker' : 'Mute speaker'}
          className={`flex h-14 w-14 items-center justify-center rounded-full border backdrop-blur-md transition-all ${
            speakerOff
              ? 'border-[#C084FC]/50 bg-[#C084FC]/20 text-[#E9D5FF]'
              : 'border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
          }`}
        >
          {speakerOff ? (
            <VolumeX className="h-6 w-6" />
          ) : (
            <Volume2 className="h-6 w-6" />
          )}
        </button>
      </footer>

      {/* Settings / Call History Slide-over Drawer */}
      <AnimatePresence>
        {drawerTab && (
          <motion.aside
            initial={{ x: 340, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 340, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="glass-strong fixed inset-y-0 right-0 z-30 w-80 max-w-[90vw] overflow-y-auto border-l border-white/10 p-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                {drawerTab === 'settings' ? 'Voice Settings' : 'Call History'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerTab(null)}
                className="rounded-xl p-1.5 text-[#8C7EA6] hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {drawerTab === 'settings' ? (
              <div className="space-y-5 text-xs">
                <div>
                  <label className="mb-1.5 block font-medium text-[#E9D5FF]">
                    Recognition Language
                  </label>
                  <select
                    value={langCode}
                    onChange={(e) => setLangCode(e.target.value)}
                    className="w-full rounded-2xl border border-white/10 bg-[#171024] px-3 py-2.5 text-white outline-none focus:border-[#C084FC]/60"
                  >
                    {langOptions.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block font-medium text-[#E9D5FF]">
                    Speech Voice (Browser TTS)
                  </label>
                  {voices.length === 0 ? (
                    <p className="text-[#8C7EA6]">
                      No browser speech voices detected yet.
                    </p>
                  ) : (
                    <select
                      value={selectedVoiceURI}
                      onChange={(e) => setSelectedVoiceURI(e.target.value)}
                      className="w-full rounded-2xl border border-white/10 bg-[#171024] px-3 py-2.5 text-white outline-none focus:border-[#C084FC]/60"
                    >
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between font-medium text-[#E9D5FF]">
                    <span>Voice Speed</span>
                    <span>{speechRate.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.4}
                    step={0.05}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="aisha-slider"
                  />
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5 text-[11px] leading-relaxed text-[#B8ADC9]">
                  Pipeline: Mic → Web Speech STT → Groq API (Supabase Edge Function)
                  → Web Speech TTS playback.
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {callHistory.length === 0 ? (
                  <p className="text-xs text-[#8C7EA6]">
                    No saved voice calls yet. Completed calls are saved automatically
                    to Supabase <code className="text-[#C084FC]">call_history</code>.
                  </p>
                ) : (
                  callHistory.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">{row.title}</span>
                        <span className="font-mono text-[#F472B6]">
                          {formatDuration(row.duration_seconds)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#8C7EA6]">
                        {new Date(row.started_at).toLocaleString()} · {row.voice_preset}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
