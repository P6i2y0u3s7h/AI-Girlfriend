import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStorage } from './useLocalStorage';
import type { EmotionalMood } from '../services/moodService';
import {
  detectSpeechLang,
  getMoodProsody,
  isLikelyMaleVoice,
  pickBestFemaleVoice,
  sortVoicesForSeorina,
  splitIntoNaturalSentences,
} from '../services/voiceService';

export interface VoicePrefs {
  selectedVoiceURI: string;
  rate: number;
  pitch: number;
  volume: number;
  muted: boolean;
  autoSpeak: boolean;
}

const DEFAULT_VOICE_PREFS: VoicePrefs = {
  selectedVoiceURI: '',
  rate: 0.95, // Soft, natural sweet spot (0.90–1.00)
  pitch: 1.12, // Gentle, pleasant female pitch (1.05–1.20)
  volume: 1.0,
  muted: false,
  autoSpeak: true,
};

interface SpeakOptions {
  mood?: EmotionalMood;
  preferredLang?: string;
  matureMode?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

export function useSeorinaVoice(preferredLang = 'en-IN') {
  const isSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  const [prefs, setPrefs] = useLocalStorage<VoicePrefs>(
    'seorina-voice-prefs',
    DEFAULT_VOICE_PREFS
  );
  const [rawVoices, setRawVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechEnergy, setSpeechEnergy] = useState(0);

  const sessionTokenRef = useRef(0);
  const pauseTimerRef = useRef<number | null>(null);
  const energyDecayRef = useRef<number | null>(null);

  // Load voices & listen for voiceschanged (essential for Chrome & Edge)
  useEffect(() => {
    if (!isSupported) return;

    const load = () => {
      const list = window.speechSynthesis.getVoices();
      setRawVoices(list);
    };

    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    window.speechSynthesis.onvoiceschanged = load;

    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', load);
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [isSupported]);

  const sortedVoices = useMemo(
    () => sortVoicesForSeorina(rawVoices, preferredLang),
    [rawVoices, preferredLang]
  );

  const bestSelection = useMemo(
    () => pickBestFemaleVoice(rawVoices, preferredLang),
    [rawVoices, preferredLang]
  );

  const activeVoice = useMemo(() => {
    if (prefs.selectedVoiceURI) {
      const found = rawVoices.find((v) => v.voiceURI === prefs.selectedVoiceURI);
      // Never stay stuck on a male voice if a better female voice exists
      if (found && !isLikelyMaleVoice(found)) return found;
    }
    return bestSelection.voice;
  }, [prefs.selectedVoiceURI, rawVoices, bestSelection.voice]);

  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
    if (energyDecayRef.current !== null) {
      window.clearTimeout(energyDecayRef.current);
      energyDecayRef.current = null;
    }
  }, []);

  const bumpSpeechEnergy = useCallback(() => {
    setSpeechEnergy(0.92);
    if (energyDecayRef.current !== null) {
      window.clearTimeout(energyDecayRef.current);
    }
    energyDecayRef.current = window.setTimeout(() => {
      setSpeechEnergy(0.32);
    }, 150);
  }, []);

  const stop = useCallback(() => {
    sessionTokenRef.current += 1;
    clearPauseTimer();
    if (isSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setSpeechEnergy(0);
  }, [clearPauseTimer, isSupported]);

  const pause = useCallback(() => {
    if (!isSupported || !isSpeaking) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
    setSpeechEnergy(0);
  }, [isSupported, isSpeaking]);

  const resume = useCallback(() => {
    if (!isSupported || !isPaused) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [isSupported, isPaused]);

  const togglePause = useCallback(() => {
    if (isPaused) resume();
    else pause();
  }, [isPaused, pause, resume]);

  /**
   * Speaks text sentence-by-sentence with gentle natural pauses.
   * Always cancels previous speech first to avoid overlapping voices.
   */
  const speak = useCallback(
    (text: string, options: SpeakOptions = {}) => {
      if (!isSupported || prefs.muted || prefs.volume <= 0) {
        options.onEnd?.();
        return;
      }

      const sentences = splitIntoNaturalSentences(text);
      if (sentences.length === 0) {
        options.onEnd?.();
        return;
      }

      // Cancel any ongoing speech cleanly before starting a new reply
      stop();
      const myToken = sessionTokenRef.current;

      const targetLang = detectSpeechLang(
        text,
        options.preferredLang ?? preferredLang
      );
      const langBest = pickBestFemaleVoice(rawVoices, targetLang).voice;
      // Use user's chosen voice unless text is Devanagari Hindi and chosen voice isn't Hindi
      const chosenVoice =
        targetLang === 'hi-IN' &&
        activeVoice &&
        !activeVoice.lang.toLowerCase().startsWith('hi')
          ? langBest ?? activeVoice
          : activeVoice ?? langBest;

      const baseProsody = getMoodProsody(options.mood, prefs.rate, prefs.pitch);
      const prosody = options.matureMode
        ? {
            rate: Math.max(0.88, Number((baseProsody.rate - 0.03).toFixed(2))),
            pitch: Math.max(1.02, Number((baseProsody.pitch - 0.03).toFixed(2))),
          }
        : baseProsody;

      let index = 0;
      setIsSpeaking(true);
      setIsPaused(false);
      options.onStart?.();

      const speakNext = () => {
        if (sessionTokenRef.current !== myToken) return;
        if (index >= sentences.length) {
          setIsSpeaking(false);
          setIsPaused(false);
          options.onEnd?.();
          return;
        }

        const chunk = sentences[index++];
        const utterance = new SpeechSynthesisUtterance(chunk);
        if (chosenVoice) {
          utterance.voice = chosenVoice;
          utterance.lang = chosenVoice.lang;
        } else {
          utterance.lang = targetLang;
        }

        utterance.rate = prosody.rate;
        utterance.pitch = prosody.pitch;
        utterance.volume = prefs.volume;

        utterance.onstart = () => {
          if (sessionTokenRef.current !== myToken) return;
          bumpSpeechEnergy();
        };

        // Sync visual glow & visualizer with actual word boundaries
        utterance.onboundary = () => {
          if (sessionTokenRef.current !== myToken) return;
          bumpSpeechEnergy();
        };

        utterance.onend = () => {
          if (sessionTokenRef.current !== myToken) return;
          if (index < sentences.length) {
            setSpeechEnergy(0.14);
            // Subtle natural conversational pause between sentences
            pauseTimerRef.current = window.setTimeout(speakNext, 160);
          } else {
            setIsSpeaking(false);
            setIsPaused(false);
            setSpeechEnergy(0);
            options.onEnd?.();
          }
        };

        utterance.onerror = () => {
          if (sessionTokenRef.current !== myToken) return;
          setIsSpeaking(false);
          setIsPaused(false);
          setSpeechEnergy(0);
          options.onEnd?.();
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNext();
    },
    [
      isSupported,
      prefs.muted,
      prefs.volume,
      prefs.rate,
      prefs.pitch,
      stop,
      preferredLang,
      rawVoices,
      activeVoice,
      bumpSpeechEnergy,
    ]
  );

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const setSelectedVoiceURI = useCallback(
    (uri: string) => setPrefs((p) => ({ ...p, selectedVoiceURI: uri })),
    [setPrefs]
  );
  const setRate = useCallback(
    (rate: number) => setPrefs((p) => ({ ...p, rate })),
    [setPrefs]
  );
  const setPitch = useCallback(
    (pitch: number) => setPrefs((p) => ({ ...p, pitch })),
    [setPrefs]
  );
  const setVolume = useCallback(
    (volume: number) => setPrefs((p) => ({ ...p, volume })),
    [setPrefs]
  );
  const setMuted = useCallback(
    (muted: boolean) => {
      if (muted) stop();
      setPrefs((p) => ({ ...p, muted }));
    },
    [setPrefs, stop]
  );
  const setAutoSpeak = useCallback(
    (autoSpeak: boolean) => setPrefs((p) => ({ ...p, autoSpeak })),
    [setPrefs]
  );

  const noFemaleVoiceWarning = isSupported
    ? bestSelection.warning
    : 'Speech synthesis is not supported in this browser. Use Chrome or Edge to hear Seorina speak.';

  return {
    isSupported,
    voices: sortedVoices,
    activeVoice,
    selectedVoiceURI: prefs.selectedVoiceURI || activeVoice?.voiceURI || '',
    rate: prefs.rate,
    pitch: prefs.pitch,
    volume: prefs.volume,
    muted: prefs.muted,
    autoSpeak: prefs.autoSpeak,
    isSpeaking,
    isPaused,
    speechEnergy,
    noFemaleVoiceWarning,
    speak,
    stop,
    pause,
    resume,
    togglePause,
    setSelectedVoiceURI,
    setRate,
    setPitch,
    setVolume,
    setMuted,
    setAutoSpeak,
  };
}
