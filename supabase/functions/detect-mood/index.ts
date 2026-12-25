// Supabase Edge Function: detect-mood
// Classifies a user message's emotional tone using the FREE-TIER Groq API.
//
// Required Edge Function secrets:
//   GROQ_API_KEY
//   GROQ_MODEL (optional override; defaults to openai/gpt-oss-120b)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const BREAK_MESSAGE = 'Seorina is taking a little break. Please try again later. ❤️';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_MOODS = new Set([
  'happy',
  'sad',
  'lonely',
  'angry',
  'excited',
  'bored',
  'stressed',
  'romantic',
  'neutral',
]);

// Sliding-window rate limit per authenticated user (30 requests / 60s)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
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
  const groqModel = Deno.env.get('GROQ_MODEL')?.trim() || DEFAULT_GROQ_MODEL;

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(500, { error: 'Supabase runtime environment missing.' });
  }

  if (!groqApiKey) {
    return jsonResponse(500, {
      error: 'Groq API secret (GROQ_API_KEY) is not configured.',
    });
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

  let message = '';
  try {
    const body = (await req.json()) as { message?: unknown };
    if (typeof body?.message === 'string') {
      message = body.message.trim();
    }
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON body.' });
  }

  if (!message || message.length > 2000) {
    return jsonResponse(400, {
      error: 'Provide a non-empty message up to 2000 characters.',
    });
  }

  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: groqModel,
        stream: false,
        temperature: 0,
        max_tokens: 24,
        messages: [
          {
            role: 'system',
            content:
              'Classify the emotional tone of the user message into exactly ONE word from this list: happy, sad, lonely, angry, excited, bored, stressed, romantic, neutral. Reply with only that single lowercase word. Do not diagnose mental health conditions.',
          },
          { role: 'user', content: message },
        ],
      }),
    });

    if (groqRes.status === 429) {
      return jsonResponse(429, { error: BREAK_MESSAGE });
    }

    if (!groqRes.ok) {
      return jsonResponse(groqRes.status, {
        error: `Mood detection failed (${groqRes.status}).`,
      });
    }

    const data = (await groqRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const rawMood = (data.choices?.[0]?.message?.content ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z]/g, '');

    const mood = ALLOWED_MOODS.has(rawMood) ? rawMood : 'neutral';
    return jsonResponse(200, { mood });
  } catch {
    return jsonResponse(502, { error: 'Could not reach Groq API for mood detection.' });
  }
});
