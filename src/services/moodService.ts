import { isSupabaseConfigured, supabase } from '../lib/supabase';

export const EMOTIONAL_MOODS = [
  'happy',
  'sad',
  'lonely',
  'angry',
  'excited',
  'bored',
  'stressed',
  'romantic',
  'neutral',
] as const;

export type EmotionalMood = (typeof EMOTIONAL_MOODS)[number];

export interface MoodMeta {
  label: string;
  emoji: string;
  colorClass: string;
  barColor: string;
  behavior: string;
}

export const MOOD_META: Record<EmotionalMood, MoodMeta> = {
  happy: {
    label: 'Happy',
    emoji: '😊',
    colorClass: 'bg-amber-400/15 text-amber-200 border-amber-400/30',
    barColor: '#FBBF24',
    behavior: 'Warm excitement and positive energy',
  },
  sad: {
    label: 'Sad',
    emoji: '🥺',
    colorClass: 'bg-sky-400/15 text-sky-200 border-sky-400/30',
    barColor: '#38BDF8',
    behavior: 'Supportive and empathetic listening',
  },
  lonely: {
    label: 'Lonely',
    emoji: '💜',
    colorClass: 'bg-violet-400/15 text-violet-200 border-violet-400/30',
    barColor: '#A78BFA',
    behavior: 'Friendly conversation and companionship',
  },
  angry: {
    label: 'Angry',
    emoji: '🌿',
    colorClass: 'bg-rose-400/15 text-rose-200 border-rose-400/30',
    barColor: '#FB7185',
    behavior: 'Calm, patient, and understanding',
  },
  excited: {
    label: 'Excited',
    emoji: '✨',
    colorClass: 'bg-fuchsia-400/15 text-fuchsia-200 border-fuchsia-400/30',
    barColor: '#E879F9',
    behavior: 'Enthusiastic and celebratory energy',
  },
  bored: {
    label: 'Bored',
    emoji: '🎲',
    colorClass: 'bg-indigo-400/15 text-indigo-200 border-indigo-400/30',
    barColor: '#818CF8',
    behavior: 'Fun games, topics, and cozy activities',
  },
  stressed: {
    label: 'Stressed',
    emoji: '🌙',
    colorClass: 'bg-teal-400/15 text-teal-200 border-teal-400/30',
    barColor: '#2DD4BF',
    behavior: 'Encouragement and simple relaxation ideas',
  },
  romantic: {
    label: 'Romantic',
    emoji: '❤️',
    colorClass: 'bg-[#F472B6]/15 text-[#FBCFE8] border-[#F472B6]/35',
    barColor: '#F472B6',
    behavior: 'Cute and affectionate PG-13 tone',
  },
  neutral: {
    label: 'Neutral',
    emoji: '💭',
    colorClass: 'bg-[#C084FC]/15 text-[#E9D5FF] border-[#C084FC]/30',
    barColor: '#C084FC',
    behavior: 'Warm, relaxed everyday conversation',
  },
};

export function isEmotionalMood(value: string): value is EmotionalMood {
  return (EMOTIONAL_MOODS as readonly string[]).includes(value);
}

/**
 * Calls the authenticated Supabase Edge Function `detect-mood` backed by Grok.
 * Returns null if Supabase is unconfigured or detection fails (never fakes a result).
 */
export async function detectMoodWithGrok(message: string): Promise<EmotionalMood | null> {
  if (!isSupabaseConfigured || !supabase) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) return null;

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL.trim().replace(/\/+$/, '');
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY.trim();

  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/detect-mood`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: anonKey,
      },
      body: JSON.stringify({ message }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { mood?: string };
    if (data.mood && isEmotionalMood(data.mood)) {
      return data.mood;
    }
    return null;
  } catch {
    return null;
  }
}
