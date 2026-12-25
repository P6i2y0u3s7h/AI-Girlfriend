// Supabase Edge Function: transcribe
// Proxies audio transcription requests to the FREE-TIER Groq Whisper API.
//
// Required Edge Function secrets:
//   GROQ_API_KEY
//   GROQ_WHISPER_MODEL (optional; defaults to whisper-large-v3-turbo)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';

const DEFAULT_WHISPER_MODEL = 'whisper-large-v3-turbo';
const BREAK_MESSAGE = 'Seorina is taking a little break. Please try again later. ❤️';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB limit

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;
const userBuckets = new Map<string, number[]>();

function checkRateLimit(userId: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (userBuckets.get(userId) ?? []).filter((t) => t > windowStart);

  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    userBuckets.set(userId, timestamps);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  userBuckets.set(userId, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function jsonResponse(
  status: number,
  payload: Record<string, unknown>,
  extraHeaders: Record<string, string> = {}
) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed. Use POST.' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const groqApiKey = Deno.env.get('GROQ_API_KEY')?.trim();
  const whisperModel =
    Deno.env.get('GROQ_WHISPER_MODEL')?.trim() || DEFAULT_WHISPER_MODEL;

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(500, { error: 'Supabase runtime environment missing.' });
  }

  if (!groqApiKey) {
    return jsonResponse(500, { error: 'GROQ_API_KEY secret is not configured.' });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonResponse(401, { error: 'Missing or invalid Authorization header.' });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse(401, { error: 'Unauthorized.' });
  }

  const limit = checkRateLimit(user.id);
  if (!limit.allowed) {
    return jsonResponse(
      429,
      { error: BREAK_MESSAGE },
      { 'Retry-After': String(limit.retryAfterSec) }
    );
  }

  let incomingForm: FormData;
  try {
    incomingForm = await req.formData();
  } catch {
    return jsonResponse(400, { error: 'Expected multipart/form-data with audio file.' });
  }

  const file = incomingForm.get('file');
  if (!(file instanceof File)) {
    return jsonResponse(400, { error: 'Missing audio file field ("file").' });
  }

  if (file.size === 0 || file.size > MAX_AUDIO_BYTES) {
    return jsonResponse(400, { error: 'Audio file must be between 1 byte and 10 MB.' });
  }

  if (file.type && !file.type.startsWith('audio/')) {
    return jsonResponse(400, { error: 'Uploaded file must be an audio format.' });
  }

  const language = incomingForm.get('language');
  const groqForm = new FormData();
  groqForm.append('file', file, file.name || 'audio.webm');
  groqForm.append('model', whisperModel);
  if (typeof language === 'string' && language.trim()) {
    groqForm.append('language', language.trim().slice(0, 8));
  }

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: groqForm,
    });

    if (groqRes.status === 429) {
      return jsonResponse(429, { error: BREAK_MESSAGE });
    }

    if (!groqRes.ok) {
      return jsonResponse(groqRes.status, {
        error: `Transcription failed (${groqRes.status}).`,
      });
    }

    const result = (await groqRes.json()) as { text?: string };
    return jsonResponse(200, { text: result.text ?? '' });
  } catch {
    return jsonResponse(502, { error: 'Could not reach Groq Whisper API.' });
  }
});
