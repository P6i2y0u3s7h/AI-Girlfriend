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
    colorClass: 'bg-amber-50 text-amber-700 border-amber-200',
    barColor: '#F59E0B',
    behavior: 'Warm excitement and positive energy',
  },
  sad: {
    label: 'Sad',
    emoji: '🥺',
    colorClass: 'bg-sky-50 text-sky-700 border-sky-200',
    barColor: '#0EA5E9',
    behavior: 'Supportive and empathetic listening',
  },
  lonely: {
    label: 'Lonely',
    emoji: '💜',
    colorClass: 'bg-violet-50 text-violet-700 border-violet-200',
    barColor: '#8B5CF6',
    behavior: 'Friendly conversation and companionship',
  },
  angry: {
    label: 'Angry',
    emoji: '🌿',
    colorClass: 'bg-rose-50 text-rose-700 border-rose-200',
    barColor: '#F43F5E',
    behavior: 'Calm, patient, and understanding',
  },
  excited: {
    label: 'Excited',
    emoji: '✨',
    colorClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    barColor: '#D946EF',
    behavior: 'Enthusiastic and celebratory energy',
  },
  bored: {
    label: 'Bored',
    emoji: '🎲',
    colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    barColor: '#6366F1',
    behavior: 'Fun games, topics, and cozy activities',
  },
  stressed: {
    label: 'Stressed',
    emoji: '🌙',
    colorClass: 'bg-teal-50 text-teal-700 border-teal-200',
    barColor: '#14B8A6',
    behavior: 'Encouragement and simple relaxation ideas',
  },
  romantic: {
    label: 'Romantic',
    emoji: '❤️',
    colorClass: 'bg-pink-50 text-[#BE185D] border-pink-200',
    barColor: '#EC4899',
    behavior: 'Cute and affectionate PG-13 tone',
  },
  neutral: {
    label: 'Neutral',
    emoji: '💭',
    colorClass: 'bg-[#F0EAFF] text-[#7E22CE] border-[#E9DDFC]',
    barColor: '#9333EA',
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
