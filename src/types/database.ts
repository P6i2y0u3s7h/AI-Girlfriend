import type { MoodType, PersonalityConfig, ProfileRecord } from './index';
import type { EmotionalMood } from '../services/moodService';

export type MessageRole = 'user' | 'assistant' | 'system';

export const MEMORY_CATEGORIES = [
  'Personal Information',
  'Favourite Things',
  'Hobbies',
  'Interests',
  'Important Dates',
  'User Preferences',
  'Important Events',
  'Conversation Context',
] as const;

export type MemoryType = (typeof MEMORY_CATEGORIES)[number];

export interface ConversationRow {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  user_id: string;
  role: MessageRole;
  content: string;
  created_at: string;
}

export interface MemoryRow {
  id: string;
  user_id: string;
  memory_type: MemoryType;
  memory_content: string;
  importance: 1 | 2 | 3 | 4 | 5;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserPreferencesRow {
  user_id: string;
  language: string;
  personality: PersonalityConfig;
  voice_preference: string;
  theme: 'dark' | 'midnight' | 'light';
  memory_enabled: boolean;
  mood_tracking_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface MoodHistoryRow {
  id: string;
  user_id: string;
  mood: EmotionalMood | MoodType;
  note: string | null;
  created_at: string;
}

export interface DiaryEntryRow {
  id: string;
  user_id: string;
  title: string;
  content: string;
  mood: MoodType;
  tags: string[];
  author: 'user' | 'assistant';
  created_at: string;
  updated_at: string;
}

export interface CallHistoryRow {
  id: string;
  user_id: string;
  title: string;
  voice_preset: string;
  duration_seconds: number;
  mood: MoodType;
  started_at: string;
  ended_at: string | null;
  created_at: string;
}

export type ActivityKey =
  | 'truth_or_dare'
  | 'would_you_rather'
  | 'guess_the_song'
  | 'daily_questions'
  | 'romantic_quiz'
  | 'riddles'
  | 'storytelling'
  | 'mini_games'
  | 'daily_challenges';

export interface ActivityHistoryRow {
  id: string;
  user_id: string;
  activity_key: ActivityKey;
  activity_title: string;
  prompt: string;
  user_response: string | null;
  ai_reply: string | null;
  completed: boolean;
  created_at: string;
}

export type DatabaseTableName =
  | 'profiles'
  | 'conversations'
  | 'messages'
  | 'memories'
  | 'user_preferences'
  | 'mood_history'
  | 'diary_entries'
  | 'call_history'
  | 'activity_history';

export type { ProfileRecord };
