import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { PersonalityConfig } from '../types';
import type { EmotionalMood } from './moodService';

export type ChatLanguage = 'Auto' | 'English' | 'Hinglish' | 'Hindi';

export interface GrokMessageInput {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface MemoryContextItem {
  memory_type: string;
  memory_content: string;
}

export interface StreamChatOptions {
  conversationId?: string;
  messages: GrokMessageInput[];
  memories?: MemoryContextItem[];
  detectedMood?: EmotionalMood;
  language?: ChatLanguage;
  personality?: PersonalityConfig;
  matureMode?: boolean;
  signal?: AbortSignal;
  onToken: (delta: string) => void;
}

export interface AIServiceStatus {
  connected: boolean;
  providerName: string | null;
  message: string;
}

export const QUOTA_BREAK_MESSAGE =
  'Seorina is taking a little break. Please try again later. ❤️';

export const aiService = {
  getStatus(): AIServiceStatus {
    if (!isSupabaseConfigured || !supabase) {
      return {
        connected: false,
        providerName: null,
        message:
          'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and deploy the Groq chat Edge Function.',
      };
    }

    return {
      connected: true,
      providerName: 'Groq API (openai/gpt-oss-120b via Edge Function)',
      message: 'Connected to Supabase Edge Function /functions/v1/chat.',
    };
  },

  /**
   * Streams a real response from the xAI Grok API via the authenticated
   * Supabase Edge Function. Never returns fake/placeholder replies.
   */
  async streamChat(options: StreamChatOptions): Promise<string> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        'Supabase is not configured. Copy .env.example to .env and deploy supabase/functions/chat.'
      );
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error('Your session expired. Please sign in again to chat with Seorina.');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL.trim().replace(/\/+$/, '');
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY.trim();

    const response = await fetch(`${supabaseUrl}/functions/v1/chat`, {
      method: 'POST',
      signal: options.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: anonKey,
      },
      body: JSON.stringify({
        conversationId: options.conversationId,
        messages: options.messages,
        memories: options.memories ?? [],
        detectedMood: options.detectedMood,
        language: options.language ?? 'Auto',
        personality: options.personality,
        matureMode: Boolean(options.matureMode),
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(QUOTA_BREAK_MESSAGE);
      }
      let errMsg = `Chat request failed (${response.status}).`;
      try {
        const parsed = (await response.json()) as { error?: string };
        if (parsed?.error) errMsg = parsed.error;
      } catch {
        // Fallback to status message
      }
      throw new Error(errMsg);
    }

    if (!response.body) {
      throw new Error('No response stream received from the Grok Edge Function.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith('data:')) continue;

        const payload = line.slice(5).trim();
        if (payload === '[DONE]') {
          return fullText;
        }

        try {
          const json = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
            error?: { message?: string };
          };
          if (json.error?.message) {
            throw new Error(json.error.message);
          }
          const delta = json.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            options.onToken(delta);
          }
        } catch (err) {
          if (err instanceof SyntaxError) continue;
          throw err;
        }
      }
    }

    return fullText;
  },

  /**
   * Optional speech-to-text fallback using Groq Whisper via Supabase Edge Function.
   */
  async transcribeAudio(audioBlob: Blob, language?: string): Promise<string> {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase is not configured.');
    }

    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError || !session?.access_token) {
      throw new Error('Your session expired. Please sign in again.');
    }

    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL.trim().replace(/\/+$/, '');
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY.trim();

    const form = new FormData();
    form.append('file', audioBlob, 'recording.webm');
    if (language) form.append('language', language);

    const response = await fetch(`${supabaseUrl}/functions/v1/transcribe`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        apikey: anonKey,
      },
      body: form,
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(QUOTA_BREAK_MESSAGE);
      }
      const parsed = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(parsed.error || `Transcription failed (${response.status}).`);
    }

    const data = (await response.json()) as { text?: string };
    return data.text ?? '';
  },
};
