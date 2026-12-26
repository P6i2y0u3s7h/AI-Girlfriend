import type { EmotionalMood } from './moodService';

export interface VoiceSelectionResult {
  voice: SpeechSynthesisVoice | null;
  isLikelyFemale: boolean;
  warning: string | null;
}

export interface ProsodySettings {
  rate: number;
  pitch: number;
}

const FEMALE_HINTS = [
  'female',
  'neerja',
  'swara',
  'heera',
  'ananya',
  'aashi',
  'kavya',
  'veena',
  'lekha',
  'kalpana',
  'aditi',
  'raveena',
  'priya',
  'aria',
  'jenny',
  'sara',
  'samantha',
  'karen',
  'moira',
  'tessa',
  'zira',
  'susan',
  'hazel',
  'libby',
  'sonia',
  'natasha',
  'clara',
  'emma',
  'ava',
  'aoede',
  'kore',
  'leda',
  'google हिन्दी',
  'google uk english female',
  'google us english',
  // Google TTS Android female voice identifiers (en-IN / hi-IN)
  'en-in-x-ena',
  'en-in-x-enc',
  'en-in-x-ahp',
  'hi-in-x-hia',
  'hi-in-x-hic',
];

const MALE_HINTS = [
  'male',
  'david',
  'mark',
  'ravi',
  'prabhat',
  'madhur',
  'hemant',
  'arjun',
  'kunal',
  'rishi',
  'daniel',
  'george',
  'james',
  'alex',
  'fred',
  'richard',
  'guy',
  'ryan',
  'andrew',
  'brian',
  // Google TTS Android male voice identifiers (en-IN / hi-IN)
  'en-in-x-end',
  'en-in-x-ene',
  'hi-in-x-hid',
  'hi-in-x-hie',
];

const HINGLISH_MARKERS =
  /\b(hai|hain|hoon|hun|mera|meri|mere|tum|aap|kya|nahi|nahin|pyaar|yaar|acha|accha|theek|thik|kaise|kaisi|batao|mujhe|tumhe|raha|rahi|kar|karo|bhai|jaan|babu|shona|dil|bahut|thoda|zyada|kab|kahan|kyun|aaj|kal|raat|subah|suno|dekho|khush|udas|mann)\b/i;

export function isLikelyMaleVoice(voice: SpeechSynthesisVoice): boolean {
  const haystack = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  if (haystack.includes('female')) return false;
  return MALE_HINTS.some((hint) => haystack.includes(hint));
}

export function isLikelyFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  const haystack = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  if (isLikelyMaleVoice(voice)) return false;
  return FEMALE_HINTS.some((hint) => haystack.includes(hint));
}

function scoreVoice(voice: SpeechSynthesisVoice, preferredLang: string): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  const pref = preferredLang.toLowerCase();
  let score = 0;

  // Strongly reject masculine voices so they are never picked over a female voice
  if (isLikelyMaleVoice(voice)) score -= 200;
  // Strongly reward female-sounding voices
  if (isLikelyFemaleVoice(voice)) score += 120;
  // Prefer modern neural / natural voices (Edge & Chrome)
  if (name.includes('natural') || name.includes('neural') || name.includes('online')) {
    score += 25;
  }
  if (name.includes('microsoft') && (name.includes('neerja') || name.includes('swara'))) {
    score += 22;
  }

  // Language prioritization: Hindi & Indian English preferred for Seorina
  if (lang === pref) score += 32;
  else if (lang.startsWith(pref.split('-')[0])) score += 20;

  if (lang === 'en-in') score += 24;
  if (lang === 'hi-in') score += pref.startsWith('hi') ? 34 : 18;
  if (lang === 'en-gb' || lang === 'en-us') score += 8;

  // Slight bonus for Google voices on Chrome when female
  if (name.includes('google') && !isLikelyMaleVoice(voice)) score += 6;

  return score;
}

export function sortVoicesForSeorina(
  voices: SpeechSynthesisVoice[],
  preferredLang = 'en-IN'
): SpeechSynthesisVoice[] {
  return [...voices].sort(
    (a, b) => scoreVoice(b, preferredLang) - scoreVoice(a, preferredLang)
  );
}

export function pickBestFemaleVoice(
  voices: SpeechSynthesisVoice[],
  preferredLang = 'en-IN'
): VoiceSelectionResult {
  if (voices.length === 0) {
    return {
      voice: null,
      isLikelyFemale: false,
      warning:
        'No speech voices detected in your browser yet. Try Chrome or Edge for natural Hindi and Indian English female voices.',
    };
  }

  const ranked = sortVoicesForSeorina(voices, preferredLang);
  const best = ranked[0];
  const femaleMatch = isLikelyFemaleVoice(best);

  return {
    voice: best,
    isLikelyFemale: femaleMatch,
    warning: femaleMatch
      ? null
      : 'No clearly female voice was detected on this device. Using the closest available voice — for the sweetest voice, install an Indian English (Neerja) or Hindi (Swara) voice in your browser or OS settings.',
  };
}

/**
 * Detects whether a reply is Hindi (Devanagari), Hinglish, or English
 * so SpeechSynthesis picks the most natural accent.
 */
export function detectSpeechLang(text: string, fallback = 'en-IN'): string {
  if (/[\u0900-\u097F]/.test(text)) {
    return 'hi-IN';
  }
  if (HINGLISH_MARKERS.test(text)) {
    return 'en-IN';
  }
  return fallback;
}

/**
 * Cleans markdown and emojis so SpeechSynthesis reads naturally
 * instead of pronouncing symbols or emoji descriptions.
 */
export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~#>]+/g, '')
    // Strip common emoji unicode ranges
    .replace(
      /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]/gu,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a reply into natural sentence chunks for smoother pacing & pauses.
 */
export function splitIntoNaturalSentences(text: string): string[] {
  const cleaned = cleanTextForSpeech(text);
  if (!cleaned) return [];

  const parts = cleaned
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return parts.length > 0 ? parts : [cleaned];
}

/**
 * Adjusts speech rate and pitch subtly based on Seorina's emotional tone
 * while keeping values soft, sweet, and natural.
 */
export function getMoodProsody(
  mood: EmotionalMood | undefined,
  baseRate: number,
  basePitch: number
): ProsodySettings {
  let rate = baseRate;
  let pitch = basePitch;

  switch (mood) {
    case 'sad':
    case 'lonely':
      rate = Math.max(0.86, baseRate - 0.05);
      pitch = Math.max(1.05, basePitch - 0.04);
      break;
    case 'angry':
    case 'stressed':
      rate = Math.max(0.88, baseRate - 0.04);
      pitch = Math.max(1.05, basePitch - 0.03);
      break;
    case 'happy':
    case 'excited':
      rate = Math.min(1.04, baseRate + 0.03);
      pitch = Math.min(1.2, basePitch + 0.05);
      break;
    case 'romantic':
      rate = Math.max(0.88, baseRate - 0.03);
      pitch = Math.min(1.18, basePitch + 0.03);
      break;
    default:
      break;
  }

  return {
    rate: Number(rate.toFixed(2)),
    pitch: Number(pitch.toFixed(2)),
  };
}
