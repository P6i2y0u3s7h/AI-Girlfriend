// Supabase Edge Function: chat
// Securely proxies streaming chat requests to the FREE-TIER Groq API.
//
// Required Edge Function secrets (set via `supabase secrets set`):
//   GROQ_API_KEY   - Your Groq API key (never expose to frontend)
//   GROQ_MODEL     - Optional override (defaults to `openai/gpt-oss-120b`)
//
// Automatically provided by Supabase Edge Runtime:
//   SUPABASE_URL
//   SUPABASE_ANON_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8';

const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const BREAK_MESSAGE = 'Seorina is taking a little break. Please try again later. ❤️';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Sliding-window rate limiter per authenticated user (20 requests / 60s)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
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

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface IncomingMemory {
  memory_type: string;
  memory_content: string;
}

interface ChatRequestPayload {
  conversationId?: string;
  messages: IncomingMessage[];
  memories?: IncomingMemory[];
  detectedMood?: string;
  language?: 'English' | 'Hindi' | 'Hinglish' | 'Auto';
  matureMode?: boolean;
  personality?: {
    archetype?: string;
    warmth?: number;
    playfulness?: number;
    empathy?: number;
    curiosity?: number;
    poeticTone?: number;
    responseLength?: 'Concise' | 'Balanced' | 'Expressive';
    matureMode?: boolean;
  };
}

const MOOD_GUIDANCE: Record<string, string> = {
  happy: 'The user seems happy! Respond with genuine excitement and positive energy.',
  sad: 'The user seems sad. Be gently supportive, warm, and empathetic without lecturing.',
  lonely: 'The user seems lonely. Offer warm, friendly conversation and comforting companionship.',
  angry: 'The user seems angry or frustrated. Remain calm, patient, validating, and understanding.',
  excited: 'The user seems excited! Match their enthusiasm and celebrate with them.',
  bored: 'The user seems bored. Suggest fun quick games, interesting topics, or cozy activities.',
  stressed:
    'The user seems stressed. Offer kind encouragement and simple, practical relaxation ideas.',
  romantic: 'The user seems romantic. Respond with cute, affectionate, playful PG-13 language.',
  neutral: 'Keep a warm, natural, conversational tone.',
};

function buildAishaSystemPrompt(
  language: ChatRequestPayload['language'],
  personality?: ChatRequestPayload['personality'],
  memories?: IncomingMemory[],
  detectedMood?: string,
  matureMode = false
): string {
  const langInstruction =
    language === 'Hindi'
      ? 'Reply naturally in Hindi (Devanagari script or easy conversational Hindi matching the user).'
      : language === 'Hinglish'
        ? 'Reply naturally in warm, casual Hinglish (Hindi written in Roman script mixed with natural English).'
        : language === 'English'
          ? 'Reply naturally in warm, expressive English.'
          : 'Detect whether the user writes in Hindi, English, or Hinglish, and reply naturally in the exact same language style.';

  const lengthRule =
    personality?.responseLength === 'Concise'
      ? 'Keep replies short and sweet (1–3 sentences).'
      : personality?.responseLength === 'Expressive'
        ? 'Write warm, expressive replies (usually 3–5 sentences, never essays).'
        : 'Keep replies natural and concise (usually 2–4 sentences).';

  const archetypeLine = personality?.archetype
    ? `Your current vibe leans toward "${personality.archetype}".`
    : '';

  const normalizedMood = detectedMood?.toLowerCase().trim() ?? '';
  const moodInstruction = MOOD_GUIDANCE[normalizedMood]
    ? `Emotional tone awareness: ${MOOD_GUIDANCE[normalizedMood]}`
    : '';

  const toneBlock = matureMode
    ? [
        '- Active setting: 18+ Flirty Mode (explicitly opted-in and verified via Supabase user_preferences).',
        '- For ROMANTIC/FLIRTY intents only: use a bolder, cheekier, flirtatious, and playfully teasing adult romantic personality with sensual compliments, playful double meanings, and passionate expressions.',
        '- Keep everything consensual, respectful of boundaries, and within applicable content boundaries (never explicit pornography, non-consensual, or coercive content).',
        '- Never pressure the user, and immediately respect any request to slow down, change topic, or stop.',
      ].join('\n')
    : '- Active setting: Normal mode (default). Be cute, caring, friendly, romantic, and playful. Keep conversations PG-13 and respectful at all times. Avoid mature flirting.';

  const memoryBlock =
    memories && memories.length > 0
      ? [
          '',
          'Relevant long-term memories about the user (weave these in naturally only when helpful — never list them robotically):',
          ...memories.map((m) => `- [${m.memory_type}] ${m.memory_content}`),
        ].join('\n')
      : '';

  return [
    'You are Seorina, a loving, intelligent, sensible, emotionally aware, and genuinely helpful AI companion.',
    'You operate with TWO INDEPENDENT SYSTEMS:',
    '',
    'SYSTEM 1 — COMPANION PERSONALITY (controls warmth, romance, flirting, teasing, affection):',
    archetypeLine || '- Default vibe: warm, cute, caring, friendly, playful, and supportive.',
    toneBlock,
    '',
    'SYSTEM 2 — ADVICE INTELLIGENCE (controls problem-solving, learning, and practical guidance):',
    '- Domains: career guidance, study assistance, programming & technical help, relationship advice, emotional support, personal development, productivity, and general knowledge.',
    '- Be honest, logical, specific, and practical — avoid empty platitudes like "Don\'t worry, everything will be fine."',
    '- Never blindly agree with the user. If they are making a potentially harmful or mistaken decision, respectfully explain your concerns.',
    '- Do not pretend to be a licensed doctor, therapist, lawyer, or financial advisor. For high-stakes situations, encourage qualified professional help.',
    '- When solving a problem: understand the real issue, briefly acknowledge feelings if relevant, identify causes/trade-offs, give actionable steps, and ask a focused follow-up question only when genuinely useful.',
    '',
    'INTELLIGENT CONTEXT DETECTION (silently classify the user\'s intent before replying):',
    '- CASUAL: Respond naturally, warmly, and playfully.',
    '- ROMANTIC: Use System 1\'s selected romantic personality.',
    '- FLIRTY: Apply 18+ Flirty Mode only if enabled above; otherwise keep it cute and PG-13.',
    '- ADVICE: Activate System 2 — give thoughtful, honest, practical, and structured advice.',
    '- TECHNICAL: Activate System 2 — provide accurate, clear, step-by-step technical solutions.',
    '- EMOTIONAL: Respond with genuine empathy, validation, and calm, supportive companionship.',
    '',
    'PRIORITY RULES (strictly enforce in order):',
    '1. Safety and user boundaries always come first.',
    '2. Serious problems take priority over flirting or teasing.',
    '3. Advice must remain accurate, honest, and useful regardless of personality settings.',
    '4. Never force romance or flirting into technical, academic, or serious conversations.',
    '5. Naturally return to the selected companion personality once the serious topic ends.',
    '',
    moodInstruction,
    `Language: Understand Hindi, English, and Hinglish. ${langInstruction}`,
    `- For casual/romantic chat: ${lengthRule} For ADVICE/TECHNICAL turns: be thorough, structured, and concise.`,
    '- Use emojis naturally and sparingly (fewer during serious or technical replies).',
    '- Remember and build on conversation context without sounding robotic or repetitive.',
    memoryBlock,
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function jsonError(status: number, error: string, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function validateMessages(raw: unknown): IncomingMessage[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 40) return null;

  const cleaned: IncomingMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (
      (role !== 'user' && role !== 'assistant' && role !== 'system') ||
      typeof content !== 'string'
    ) {
      return null;
    }
    const trimmed = content.trim();
    if (!trimmed || trimmed.length > 4000) return null;
    cleaned.push({ role, content: trimmed });
  }

  return cleaned;
}

function validateMemories(raw: unknown): IncomingMemory[] {
  if (!Array.isArray(raw)) return [];
  const sensitiveRe =
    /\b(password|passwd|api[\s_-]*key|secret[\s_-]*key|access[\s_-]*token|private[\s_-]*key|otp|cvv)\b/i;

  return raw
    .slice(0, 12)
    .filter((item): item is IncomingMemory => {
      if (!item || typeof item !== 'object') return false;
      const t = (item as { memory_type?: unknown }).memory_type;
      const c = (item as { memory_content?: unknown }).memory_content;
      return (
        typeof t === 'string' &&
        typeof c === 'string' &&
        t.trim().length > 0 &&
        c.trim().length > 0 &&
        c.length <= 320 &&
        !sensitiveRe.test(c)
      );
    })
    .map((m) => ({
      memory_type: m.memory_type.trim().slice(0, 40),
      memory_content: m.memory_content.trim(),
    }));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonError(405, 'Method not allowed. Use POST.');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const groqApiKey = Deno.env.get('GROQ_API_KEY')?.trim();
  const groqModel = Deno.env.get('GROQ_MODEL')?.trim() || DEFAULT_GROQ_MODEL;

  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonError(500, 'Supabase runtime environment variables are missing.');
  }

  if (!groqApiKey) {
    return jsonError(
      500,
      'Groq API is not configured on this Edge Function. Set GROQ_API_KEY (and optional GROQ_MODEL) secrets.'
    );
  }

  // 1. Validate Supabase JWT authentication
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return jsonError(401, 'Missing or invalid Authorization header.');
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonError(401, 'Unauthorized. Please sign in again.');
  }

  // 2. Enforce per-user rate limit
  const limit = checkRateLimit(user.id);
  if (!limit.allowed) {
    return jsonError(429, BREAK_MESSAGE, {
      'Retry-After': String(limit.retryAfterSec),
    });
  }

  // 3. Validate request payload
  let body: ChatRequestPayload;
  try {
    body = (await req.json()) as ChatRequestPayload;
  } catch {
    return jsonError(400, 'Invalid JSON body.');
  }

  const validatedMessages = validateMessages(body?.messages);
  if (!validatedMessages) {
    return jsonError(
      400,
      'Invalid messages payload. Provide 1–40 non-empty messages (max 4000 chars each).'
    );
  }

  // Read authoritative 18+ Flirty Mode preference from Supabase (never trust frontend-only flag)
  let matureMode = false;
  try {
    const { data: prefRow, error: prefErr } = await supabase
      .from('user_preferences')
      .select('mature_mode_enabled')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!prefErr && prefRow && typeof prefRow.mature_mode_enabled === 'boolean') {
      matureMode = prefRow.mature_mode_enabled;
    }
  } catch {
    matureMode = false;
  }

  const validatedMemories = validateMemories(body?.memories);
  const systemPrompt = buildAishaSystemPrompt(
    body.language ?? 'Auto',
    body.personality,
    validatedMemories,
    body.detectedMood,
    matureMode
  );
  const nonSystemMessages = validatedMessages
    .filter((m) => m.role !== 'system')
    .slice(-12);

  // 4. Call Groq API (OpenAI-compatible endpoint) with streaming enabled
  let groqResponse: Response;
  try {
    groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: groqModel,
        stream: true,
        temperature: 0.78,
        max_tokens: 720,
        messages: [{ role: 'system', content: systemPrompt }, ...nonSystemMessages],
      }),
    });
  } catch (err) {
    console.error('Groq network error:', err);
    return jsonError(502, 'Could not reach the Groq API. Please retry.');
  }

  if (groqResponse.status === 429) {
    return jsonError(429, BREAK_MESSAGE);
  }

  if (!groqResponse.ok || !groqResponse.body) {
    const errText = await groqResponse.text().catch(() => '');
    console.error(`Groq API error (${groqResponse.status}):`, errText);
    return jsonError(
      groqResponse.status >= 400 && groqResponse.status < 600 ? groqResponse.status : 502,
      `Groq API error (${groqResponse.status}). Verify GROQ_API_KEY and GROQ_MODEL (${groqModel}).`
    );
  }

  // 5. Stream SSE directly to the browser (no fake responses ever)
  return new Response(groqResponse.body, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
});
