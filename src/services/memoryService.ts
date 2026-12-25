import type { MemoryRow, MemoryType } from '../types/database';

export interface MemoryCandidate {
  id: string;
  memory_type: MemoryType;
  memory_content: string;
  importance: 1 | 2 | 3 | 4 | 5;
}

// Strict patterns to block passwords, API keys, tokens, financial & ID secrets
const SENSITIVE_PATTERNS: RegExp[] = [
  /\b(password|passwd|pwd|passcode|pin\s*code|secret\s*key|api[\s_-]*key|access[\s_-]*token|auth[\s_-]*token|private[\s_-]*key|service[\s_-]*role|otp|cvv|cvc)\b/i,
  /\bsk-[a-zA-Z0-9_-]{12,}\b/,
  /\bxai-[a-zA-Z0-9_-]{12,}\b/,
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bgh[pousr]_[0-9A-Za-z]{20,}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\b(?:\d[ -]*?){13,19}\b/, // Potential credit/debit card numbers
  /\b\d{3}-\d{2}-\d{4}\b/, // SSN-like
];

export function containsSensitiveInfo(text: string): boolean {
  return SENSITIVE_PATTERNS.some((pattern) => pattern.test(text));
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function tokenize(text: string): string[] {
  const stopWords = new Set([
    'the', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
    'a', 'an', 'and', 'or', 'but', 'if', 'to', 'of', 'in', 'on', 'at',
    'for', 'with', 'as', 'by', 'it', 'this', 'that', 'my', 'your', 'me',
    'you', 'i', 'we', 'they', 'he', 'she', 'so', 'very', 'just', 'hai',
    'mera', 'meri', 'mere', 'hoon', 'hun', 'ka', 'ki', 'ke', 'ko', 'se',
  ]);

  return normalize(text)
    .split(' ')
    .filter((w) => w.length > 2 && !stopWords.has(w));
}

interface ExtractionRule {
  pattern: RegExp;
  type: MemoryType;
  importance: 1 | 2 | 3 | 4 | 5;
  format: (match: RegExpMatchArray) => string;
}

const EXTRACTION_RULES: ExtractionRule[] = [
  {
    pattern: /(?:my name is|i am called|call me|mera naam)\s+([A-Za-z][A-Za-z\s'-]{1,28})/i,
    type: 'Personal Information',
    importance: 5,
    format: (m) => `User's name is ${m[1].trim().replace(/[.,!?]+$/, '')}.`,
  },
  {
    pattern: /(?:i live in|i am from|i'm from|main\s+rehta\s+hoon|main\s+rehti\s+hoon)\s+([A-Za-z][A-Za-z\s,.'-]{2,40})/i,
    type: 'Personal Information',
    importance: 4,
    format: (m) => `User is from / lives in ${m[1].trim().replace(/[.,!?]+$/, '')}.`,
  },
  {
    pattern: /(?:my birthday is|born on|mera birthday)\s+([^.,!?\n]{3,40})/i,
    type: 'Important Dates',
    importance: 5,
    format: (m) => `User's birthday is ${m[1].trim()}.`,
  },
  {
    pattern: /(?:my fav(?:ou?rite)?\s+[a-z\s]{2,22}\s+is)\s+([^.,!?\n]{2,60})/i,
    type: 'Favourite Things',
    importance: 4,
    format: (m) => `User mentioned: ${m[0].trim()}.`,
  },
  {
    pattern: /(?:my hobby is|my hobbies are|i enjoy|in my free time i)\s+([^.,!?\n]{3,70})/i,
    type: 'Hobbies',
    importance: 4,
    format: (m) => `Hobby: ${m[1].trim()}.`,
  },
  {
    pattern: /(?:i really love|i'm really into|i am interested in|i love)\s+([^.,!?\n]{3,65})/i,
    type: 'Interests',
    importance: 3,
    format: (m) => `Interest: ${m[1].trim()}.`,
  },
  {
    pattern: /(?:i prefer|please reply in|talk to me in|speak in)\s+([^.,!?\n]{2,50})/i,
    type: 'User Preferences',
    importance: 4,
    format: (m) => `Preference: ${m[0].trim()}.`,
  },
  {
    pattern: /(?:i have (?:an? |my )?(?:exam|interview|presentation|wedding|trip|meeting|birthday party|deadline)\s+[^.,!?\n]{2,60})/i,
    type: 'Important Events',
    importance: 4,
    format: (m) => `Upcoming/important event: ${m[0].trim()}.`,
  },
];

/**
 * Extracts potentially useful memory candidates from a single user message.
 * Always rejects any message containing sensitive information.
 */
export function extractCandidateMemories(
  userMessage: string,
  existingMemories: MemoryRow[] = []
): MemoryCandidate[] {
  const cleaned = userMessage.trim();
  if (cleaned.length < 6 || containsSensitiveInfo(cleaned)) {
    return [];
  }

  const existingSet = new Set(existingMemories.map((m) => normalize(m.memory_content)));
  const candidates: MemoryCandidate[] = [];

  for (const rule of EXTRACTION_RULES) {
    const match = cleaned.match(rule.pattern);
    if (!match) continue;

    const content = rule.format(match).slice(0, 220);
    if (containsSensitiveInfo(content)) continue;

    const key = normalize(content);
    if (existingSet.has(key)) continue;
    if (candidates.some((c) => normalize(c.memory_content) === key)) continue;

    candidates.push({
      id: `cand-${Date.now()}-${candidates.length}`,
      memory_type: rule.type,
      memory_content: content,
      importance: rule.importance,
    });
  }

  return candidates.slice(0, 3);
}

/**
 * Ranks and selects the most relevant memories for the current user message
 * so only concise, relevant context is sent to the Grok API.
 */
export function selectRelevantMemories(
  memories: MemoryRow[],
  query: string,
  maxCount = 8
): MemoryRow[] {
  if (memories.length === 0) return [];

  const queryTokens = new Set(tokenize(query));

  const scored = memories.map((mem) => {
    const memTokens = tokenize(mem.memory_content);
    let overlap = 0;
    for (const token of memTokens) {
      if (queryTokens.has(token)) overlap += 1;
    }

    // Always prioritize Personal Information (e.g. user's name) & pinned items
    const personalBoost = mem.memory_type === 'Personal Information' ? 4 : 0;
    const pinnedBoost = mem.is_pinned ? 3 : 0;
    const importanceBoost = mem.importance * 0.9;
    const overlapBoost = overlap * 3.2;

    return {
      mem,
      score: overlapBoost + personalBoost + pinnedBoost + importanceBoost,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxCount).map((entry) => entry.mem);
}
