import type {
  ActivityItem,
  ChatMessage,
  CompanionProfile,
  ConversationThread,
  DiaryEntry,
  MemoryItem,
  PersonalityConfig,
  UserProfile,
  VoiceCallRecord,
} from '../types';

export const PLACEHOLDER_USER: UserProfile = {
  name: 'Aarav Mehta',
  handle: '@aarav.m',
  email: 'aarav.preview@example.com',
  timezone: 'Asia/Kolkata (IST)',
  memberSince: 'December 2026',
  preferredGreeting: 'Good evening',
  planName: 'Sanctuary Preview',
};

export const PLACEHOLDER_COMPANION: CompanionProfile = {
  name: 'Seorina',
  tagline: 'Your AI Companion, Your Little World.',
  currentMood: 'affectionate',
  statusLabel: 'UI Preview Mode',
  voiceStyle: 'Velvet Dusk',
  relationshipLevel: 7,
  streakDays: 14,
  favoriteTopic: 'Late-night stargazing & indie playlists',
};

export const CONVERSATION_THREADS: ConversationThread[] = [
  {
    id: 'thread-1',
    title: 'Late-night thoughts',
    preview: 'Sample thread preview — connect your AI API to chat live.',
    updatedAt: '12:41 AM',
    mood: 'dreamy',
  },
  {
    id: 'thread-2',
    title: 'Weekend coffee date ideas',
    preview: 'Planning cozy cafés, rain playlists, and bookstore stops.',
    updatedAt: 'Yesterday',
    mood: 'playful',
  },
  {
    id: 'thread-3',
    title: 'Exam stress & calm breathing',
    preview: 'A quiet check-in space when the day feels overwhelming.',
    updatedAt: 'Dec 23',
    mood: 'calm',
  },
  {
    id: 'thread-4',
    title: 'Favorite movie endings',
    preview: 'Talking about bittersweet cinema and nostalgic soundtracks.',
    updatedAt: 'Dec 21',
    mood: 'thoughtful',
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'aisha',
    text: 'Hey you. How did your evening unfold? This is a placeholder conversation preview showcasing the Seorina AI chat interface.',
    timestamp: '12:38 AM',
    mood: 'affectionate',
    isPlaceholder: true,
  },
  {
    id: 'msg-2',
    sender: 'user',
    text: 'Just wrapped up my college project work. Putting on some lo-fi music and unwinding.',
    timestamp: '12:39 AM',
  },
  {
    id: 'msg-3',
    sender: 'aisha',
    text: 'That sounds peaceful. You deserve a slow moment after a long day. When you connect a live AI backend in src/services/aiService.ts, messages here will stream real responses.',
    timestamp: '12:41 AM',
    mood: 'calm',
    isPlaceholder: true,
  },
];

export const INITIAL_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Favorite Midnight Playlist',
    description: 'Soft synth-pop, acoustic covers, and rain ambiance saved for late-night study sessions.',
    category: 'Favorite',
    date: 'Dec 24, 2026',
    pinned: true,
    accent: 'purple',
  },
  {
    id: 'mem-2',
    title: 'Two-Week Check-In Streak',
    description: 'Fourteen days of pausing for a quiet evening reflection together.',
    category: 'Milestone',
    date: 'Dec 22, 2026',
    pinned: true,
    accent: 'pink',
  },
  {
    id: 'mem-3',
    title: 'Monsoon Chai Ritual',
    description: 'Ginger cardamom tea, balcony lights, and writing down three small wins from the day.',
    category: 'Shared Moment',
    date: 'Dec 18, 2026',
    accent: 'violet',
  },
  {
    id: 'mem-4',
    title: 'A Note Worth Keeping',
    description: '"Softness isn’t fragility — it’s knowing where to rest after being strong all day."',
    category: 'Quote',
    date: 'Dec 15, 2026',
    accent: 'pink',
  },
  {
    id: 'mem-5',
    title: 'The Over-Scheduled Tuesday',
    description: 'Joked about naming the coffee machine after a superhero for surviving back-to-back lectures.',
    category: 'Inside Joke',
    date: 'Dec 12, 2026',
    accent: 'purple',
  },
  {
    id: 'mem-6',
    title: 'Dream Destination List',
    description: 'Kyoto autumn lanterns, quiet hill towns in Himachal, and a coastal café at sunset.',
    category: 'Favorite',
    date: 'Dec 09, 2026',
    accent: 'violet',
  },
];

export const ACTIVITIES_LIST: ActivityItem[] = [
  {
    id: 'act-1',
    title: 'Starlight Q&A',
    description: 'Trade warm, curious questions about dreams, nostalgia, and little life philosophies.',
    category: 'Conversation',
    duration: '10 min',
    difficulty: 'Deep',
    iconName: 'moon',
    gradient: 'from-purple-500/25 via-fuchsia-500/15 to-transparent',
  },
  {
    id: 'act-2',
    title: 'Build a Mood Playlist',
    description: 'Curate a five-track soundtrack matching your exact midnight energy.',
    category: 'Creative',
    duration: '15 min',
    difficulty: 'Cozy',
    iconName: 'music',
    gradient: 'from-pink-500/25 via-purple-500/15 to-transparent',
  },
  {
    id: 'act-3',
    title: 'Write a Short Story',
    description: 'Co-author a dreamy scene set in a rainy train station or lantern-lit alley.',
    category: 'Creative',
    duration: '20 min',
    difficulty: 'Light',
    iconName: 'book',
    gradient: 'from-violet-500/25 via-pink-500/15 to-transparent',
  },
  {
    id: 'act-4',
    title: 'Evening Wind-Down',
    description: 'A gentle three-step gratitude reflection before stepping away from screens.',
    category: 'Wellness',
    duration: '5 min',
    difficulty: 'Cozy',
    iconName: 'sparkles',
    gradient: 'from-fuchsia-500/25 via-purple-500/15 to-transparent',
  },
  {
    id: 'act-5',
    title: 'Virtual Café Prompt',
    description: 'Pick your table by the window, your drink order, and a conversation starter.',
    category: 'Nightly Ritual',
    duration: '12 min',
    difficulty: 'Cozy',
    iconName: 'coffee',
    gradient: 'from-pink-400/25 via-violet-500/15 to-transparent',
  },
  {
    id: 'act-6',
    title: 'Dream Trip Board',
    description: 'Sketch out an ideal slow weekend escape filled with music, food, and views.',
    category: 'Fun',
    duration: '15 min',
    difficulty: 'Light',
    iconName: 'compass',
    gradient: 'from-purple-400/25 via-pink-400/15 to-transparent',
  },
  {
    id: 'act-7',
    title: 'Cinema Club Pick',
    description: 'Choose a movie trope, debate the best plot twist, and rate the soundtrack.',
    category: 'Fun',
    duration: '10 min',
    difficulty: 'Light',
    iconName: 'film',
    gradient: 'from-indigo-500/25 via-fuchsia-500/15 to-transparent',
  },
  {
    id: 'act-8',
    title: 'Letters to Future Us',
    description: 'Draft a thoughtful note to reopen a month from now and see what changed.',
    category: 'Nightly Ritual',
    duration: '15 min',
    difficulty: 'Deep',
    iconName: 'heart',
    gradient: 'from-rose-500/25 via-purple-500/15 to-transparent',
  },
];

export const INITIAL_DIARY_ENTRIES: DiaryEntry[] = [
  {
    id: 'diary-1',
    title: 'Quiet Progress & Lavender Skies',
    content:
      'Finally finished the design system mockups tonight. The dark plum and soft pink palette feels calm instead of harsh, and taking a breather with music helped clear my head.',
    date: 'December 25, 2026',
    mood: 'calm',
    tags: ['reflection', 'design', 'evening'],
    author: 'user',
  },
  {
    id: 'diary-2',
    title: 'Small Things That Made Me Smile',
    content:
      'Got an extra shot in my iced coffee by accident, heard an old favorite song at the bookstore, and got a kind note from a friend about the presentation.',
    date: 'December 23, 2026',
    mood: 'affectionate',
    tags: ['gratitude', 'little-wins'],
    author: 'user',
  },
  {
    id: 'diary-3',
    title: 'Sample Companion Entry Template',
    content:
      'This card illustrates how companion-generated journal reflections can appear once an AI backend service is connected to persist daily summaries.',
    date: 'December 21, 2026',
    mood: 'dreamy',
    tags: ['placeholder', 'template'],
    author: 'aisha-template',
  },
];

export const DEFAULT_PERSONALITY: PersonalityConfig = {
  archetype: 'Romantic Dreamer',
  warmth: 82,
  playfulness: 68,
  empathy: 90,
  curiosity: 76,
  poeticTone: 62,
  responseLength: 'Balanced',
  voicePreset: 'Velvet Dusk',
  greetingStyle: 'Warm & gentle check-in',
  boundariesNote: 'Keep conversations supportive, respectful, and grounded.',
};

export const VOICE_PRESETS = [
  {
    id: 'velvet-dusk',
    name: 'Velvet Dusk',
    description: 'Warm, calm, unhurried evening cadence',
    tag: 'Default',
  },
  {
    id: 'soft-dawn',
    name: 'Soft Dawn',
    description: 'Bright, airy, encouraging morning tone',
    tag: 'Gentle',
  },
  {
    id: 'midnight-radio',
    name: 'Midnight Radio',
    description: 'Low, soothing, late-night storytelling vibe',
    tag: 'Cozy',
  },
  {
    id: 'sparkle-muse',
    name: 'Sparkle Muse',
    description: 'Playful, expressive, lighthearted energy',
    tag: 'Upbeat',
  },
];

export const RECENT_VOICE_CALLS: VoiceCallRecord[] = [
  {
    id: 'call-1',
    title: 'Evening unwind session',
    duration: '14:22',
    date: 'Dec 24, 2026',
    mood: 'calm',
  },
  {
    id: 'call-2',
    title: 'Quick morning hello',
    duration: '06:08',
    date: 'Dec 22, 2026',
    mood: 'excited',
  },
  {
    id: 'call-3',
    title: 'Late-night playlist talk',
    duration: '21:45',
    date: 'Dec 19, 2026',
    mood: 'dreamy',
  },
];
