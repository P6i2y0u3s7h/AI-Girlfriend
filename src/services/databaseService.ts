import { supabase } from '../lib/supabase';
import type {
  ActivityHistoryRow,
  ActivityKey,
  CallHistoryRow,
  ConversationRow,
  DiaryEntryRow,
  MemoryRow,
  MemoryType,
  MessageRole,
  MessageRow,
  MoodHistoryRow,
  UserPreferencesRow,
} from '../types/database';
import type { MoodType, PersonalityConfig } from '../types';
import type { EmotionalMood } from './moodService';

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Copy .env.example to .env and add your credentials.'
    );
  }
  return supabase;
}

function toDatabaseError(error: unknown, fallback: string): Error {
  if (error instanceof Error) return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const pgErr = error as { code?: string; message?: string; hint?: string };
    const codePrefix = pgErr.code ? `[${pgErr.code}] ` : '';
    const extraHint =
      pgErr.code === 'PGRST205' || pgErr.code === '42P01'
        ? ' Run supabase/ALL_IN_ONE_SETUP.sql in your Supabase SQL Editor.'
        : pgErr.hint
          ? ` (${pgErr.hint})`
          : '';
    return new Error(`${codePrefix}${pgErr.message || fallback}${extraHint}`);
  }
  return new Error(fallback);
}

export const databaseService = {
  // Conversations
  async listConversations(): Promise<ConversationRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('conversations')
      .select('id, user_id, title, created_at, updated_at')
      .order('updated_at', { ascending: false });
    if (error) throw toDatabaseError(error, 'Failed to load conversations.');
    return (data ?? []) as ConversationRow[];
  },

  async createConversation(userId: string, title = 'New conversation'): Promise<ConversationRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('conversations')
      .insert({ user_id: userId, title })
      .select('id, user_id, title, created_at, updated_at')
      .single();
    if (error) throw toDatabaseError(error, 'Failed to create conversation.');
    return data as ConversationRow;
  },

  async deleteConversation(conversationId: string): Promise<void> {
    const client = requireClient();
    const { error } = await client
      .from('conversations')
      .delete()
      .eq('id', conversationId);
    if (error) throw toDatabaseError(error, 'Failed to delete conversation.');
  },

  // Messages
  async listMessages(conversationId: string): Promise<MessageRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('messages')
      .select('id, conversation_id, user_id, role, content, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (error) throw toDatabaseError(error, 'Failed to load messages.');
    return (data ?? []) as MessageRow[];
  },

  async addMessage(input: {
    conversation_id: string;
    user_id: string;
    role: MessageRole;
    content: string;
  }): Promise<MessageRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('messages')
      .insert(input)
      .select('id, conversation_id, user_id, role, content, created_at')
      .single();
    if (error) throw toDatabaseError(error, 'Failed to save message.');
    return data as MessageRow;
  },

  async updateMessage(messageId: string, content: string): Promise<MessageRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('messages')
      .update({ content })
      .eq('id', messageId)
      .select('id, conversation_id, user_id, role, content, created_at')
      .single();
    if (error) throw toDatabaseError(error, 'Failed to update message.');
    return data as MessageRow;
  },

  async deleteMessage(messageId: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('messages').delete().eq('id', messageId);
    if (error) throw toDatabaseError(error, 'Failed to delete message.');
  },

  // Memories
  async listMemories(): Promise<MemoryRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('memories')
      .select('id, user_id, memory_type, memory_content, importance, is_pinned, created_at, updated_at')
      .order('is_pinned', { ascending: false })
      .order('importance', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Supabase listMemories error:', error);
      throw toDatabaseError(error, 'Failed to load memories from Supabase.');
    }
    return (data ?? []) as MemoryRow[];
  },

  async createMemory(input: {
    user_id: string;
    memory_type: MemoryType;
    memory_content: string;
    importance?: 1 | 2 | 3 | 4 | 5;
    is_pinned?: boolean;
  }): Promise<MemoryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('memories')
      .insert(input)
      .select('id, user_id, memory_type, memory_content, importance, is_pinned, created_at, updated_at')
      .single();
    if (error) {
      console.error('Supabase createMemory error:', error);
      throw toDatabaseError(error, 'Failed to save memory to Supabase.');
    }
    return data as MemoryRow;
  },

  async updateMemory(
    id: string,
    patch: Partial<{
      memory_type: MemoryType;
      memory_content: string;
      importance: 1 | 2 | 3 | 4 | 5;
      is_pinned: boolean;
    }>
  ): Promise<MemoryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('memories')
      .update(patch)
      .eq('id', id)
      .select('id, user_id, memory_type, memory_content, importance, is_pinned, created_at, updated_at')
      .single();
    if (error) {
      console.error('Supabase updateMemory error:', error);
      throw toDatabaseError(error, 'Failed to update memory in Supabase.');
    }
    return data as MemoryRow;
  },

  async deleteMemory(id: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('memories').delete().eq('id', id);
    if (error) {
      console.error('Supabase deleteMemory error:', error);
      throw toDatabaseError(error, 'Failed to delete memory from Supabase.');
    }
  },

  // User Preferences
  async getPreferences(userId: string): Promise<UserPreferencesRow | null> {
    const client = requireClient();
    const { data, error } = await client
      .from('user_preferences')
      .select(
        'user_id, language, personality, voice_preference, theme, memory_enabled, mood_tracking_enabled, created_at, updated_at'
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data as UserPreferencesRow | null;
  },

  async upsertPreferences(input: {
    user_id: string;
    language?: string;
    personality?: PersonalityConfig;
    voice_preference?: string;
    theme?: 'dark' | 'midnight' | 'light';
    memory_enabled?: boolean;
    mood_tracking_enabled?: boolean;
  }): Promise<UserPreferencesRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('user_preferences')
      .upsert(input, { onConflict: 'user_id' })
      .select(
        'user_id, language, personality, voice_preference, theme, memory_enabled, mood_tracking_enabled, created_at, updated_at'
      )
      .single();
    if (error) throw error;
    return data as UserPreferencesRow;
  },

  async getNotificationPreferences(userId: string): Promise<{
    notifications_enabled: boolean;
    greeting_frequency: 'off' | 'daily' | 'twice_daily' | 'weekly';
    morning_greeting_enabled: boolean;
    night_greeting_enabled: boolean;
    daily_checkin_enabled: boolean;
    love_notes_enabled: boolean;
    birthday_reminders_enabled: boolean;
    birthday_date: string | null;
  } | null> {
    const client = requireClient();
    const { data, error } = await client
      .from('user_preferences')
      .select(
        'notifications_enabled, greeting_frequency, morning_greeting_enabled, night_greeting_enabled, daily_checkin_enabled, love_notes_enabled, birthday_reminders_enabled, birthday_date'
      )
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  },

  async upsertNotificationPreferences(input: {
    user_id: string;
    notifications_enabled: boolean;
    greeting_frequency: 'off' | 'daily' | 'twice_daily' | 'weekly';
    morning_greeting_enabled: boolean;
    night_greeting_enabled: boolean;
    daily_checkin_enabled: boolean;
    love_notes_enabled: boolean;
    birthday_reminders_enabled: boolean;
    birthday_date: string | null;
  }): Promise<void> {
    const client = requireClient();
    const { error } = await client
      .from('user_preferences')
      .upsert(input, { onConflict: 'user_id' });
    if (error) throw error;
  },

  async getMatureMode(userId: string): Promise<boolean> {
    const client = requireClient();
    const { data, error } = await client
      .from('user_preferences')
      .select('mature_mode_enabled')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return Boolean((data as { mature_mode_enabled?: boolean } | null)?.mature_mode_enabled);
  },

  async setMatureMode(userId: string, enabled: boolean): Promise<void> {
    const client = requireClient();
    const { error } = await client
      .from('user_preferences')
      .upsert(
        { user_id: userId, mature_mode_enabled: enabled },
        { onConflict: 'user_id' }
      );
    if (error) throw error;
  },

  // Mood History
  async listMoodHistory(limit = 30): Promise<MoodHistoryRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('mood_history')
      .select('id, user_id, mood, note, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as MoodHistoryRow[];
  },

  async logMood(input: {
    user_id: string;
    mood: EmotionalMood | MoodType;
    note?: string;
  }): Promise<MoodHistoryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('mood_history')
      .insert(input)
      .select('id, user_id, mood, note, created_at')
      .single();
    if (error) throw error;
    return data as MoodHistoryRow;
  },

  // Diary Entries
  async listDiaryEntries(): Promise<DiaryEntryRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('diary_entries')
      .select('id, user_id, title, content, mood, tags, author, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []) as DiaryEntryRow[];
  },

  async createDiaryEntry(input: {
    user_id: string;
    title: string;
    content: string;
    mood: EmotionalMood | MoodType;
    tags?: string[];
  }): Promise<DiaryEntryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('diary_entries')
      .insert({ ...input, author: 'user' })
      .select('id, user_id, title, content, mood, tags, author, created_at, updated_at')
      .single();
    if (error) throw error;
    return data as DiaryEntryRow;
  },

  async updateDiaryEntry(
    id: string,
    patch: Partial<{
      title: string;
      content: string;
      mood: EmotionalMood | MoodType;
      tags: string[];
    }>
  ): Promise<DiaryEntryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('diary_entries')
      .update(patch)
      .eq('id', id)
      .select('id, user_id, title, content, mood, tags, author, created_at, updated_at')
      .single();
    if (error) throw error;
    return data as DiaryEntryRow;
  },

  async deleteDiaryEntry(id: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('diary_entries').delete().eq('id', id);
    if (error) throw error;
  },

  // Call History
  async listCallHistory(limit = 20): Promise<CallHistoryRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('call_history')
      .select('id, user_id, title, voice_preset, duration_seconds, mood, started_at, ended_at, created_at')
      .order('started_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as CallHistoryRow[];
  },

  async logCall(input: {
    user_id: string;
    title: string;
    voice_preset: string;
    duration_seconds: number;
    mood: MoodType;
    started_at?: string;
    ended_at?: string;
  }): Promise<CallHistoryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('call_history')
      .insert(input)
      .select('id, user_id, title, voice_preset, duration_seconds, mood, started_at, ended_at, created_at')
      .single();
    if (error) throw error;
    return data as CallHistoryRow;
  },

  // Activity History
  async listActivityHistory(limit = 30): Promise<ActivityHistoryRow[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('activity_history')
      .select(
        'id, user_id, activity_key, activity_title, prompt, user_response, ai_reply, completed, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ActivityHistoryRow[];
  },

  async logActivity(input: {
    user_id: string;
    activity_key: ActivityKey;
    activity_title: string;
    prompt: string;
    user_response?: string;
    ai_reply?: string;
    completed?: boolean;
  }): Promise<ActivityHistoryRow> {
    const client = requireClient();
    const { data, error } = await client
      .from('activity_history')
      .insert(input)
      .select(
        'id, user_id, activity_key, activity_title, prompt, user_response, ai_reply, completed, created_at'
      )
      .single();
    if (error) throw error;
    return data as ActivityHistoryRow;
  },
};
