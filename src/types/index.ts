export type MoodType =
  | 'affectionate'
  | 'calm'
  | 'playful'
  | 'thoughtful'
  | 'dreamy'
  | 'excited';

export interface UserProfile {
  name: string;
  handle: string;
  email: string;
  timezone: string;
  memberSince: string;
  preferredGreeting: string;
  planName: string;
}

export interface CompanionProfile {
  name: string;
  tagline: string;
  currentMood: MoodType;
  statusLabel: string;
  voiceStyle: string;
  relationshipLevel: number;
  streakDays: number;
  favoriteTopic: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'aisha' | 'system';
  text: string;
  timestamp: string;
  mood?: MoodType;
  isPlaceholder?: boolean;
}

export interface ConversationThread {
  id: string;
  title: string;
  preview: string;
  updatedAt: string;
  unread?: boolean;
  mood: MoodType;
}

export interface MemoryItem {
  id: string;
  title: string;
  description: string;
  category: 'Milestone' | 'Favorite' | 'Quote' | 'Shared Moment' | 'Inside Joke';
  date: string;
  pinned?: boolean;
  accent: 'purple' | 'pink' | 'violet';
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  category: 'Conversation' | 'Creative' | 'Wellness' | 'Nightly Ritual' | 'Fun';
  duration: string;
  difficulty: 'Cozy' | 'Light' | 'Deep';
  iconName: 'sparkles' | 'music' | 'book' | 'moon' | 'coffee' | 'compass' | 'heart' | 'film';
  gradient: string;
}

export interface DiaryEntry {
  id: string;
  title: string;
  content: string;
  date: string;
  mood: MoodType;
  tags: string[];
  author: 'user' | 'aisha-template';
}

export interface PersonalityConfig {
  archetype: 'Romantic Dreamer' | 'Witty Bestie' | 'Calm Confidante' | 'Playful Muse';
  warmth: number;
  playfulness: number;
  empathy: number;
  curiosity: number;
  poeticTone: number;
  responseLength: 'Concise' | 'Balanced' | 'Expressive';
  voicePreset: string;
  greetingStyle: string;
  boundariesNote: string;
  matureMode?: boolean;
}

export interface VoiceCallRecord {
  id: string;
  title: string;
  duration: string;
  date: string;
  mood: MoodType;
}

export interface ProfileRecord {
  id: string;
  username: string | null;
  email: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}
