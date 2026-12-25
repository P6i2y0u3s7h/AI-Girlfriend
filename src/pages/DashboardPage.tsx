import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookHeart,
  Heart,
  MessageCircleHeart,
  PhoneCall,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { MoodHistoryChart } from '../components/mood/MoodHistoryChart';
import { DailyGreetingCard } from '../components/greetings/DailyGreetingCard';
import { useAuth } from '../context/AuthContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import {
  DEFAULT_GREETING_PREFS,
  type GreetingPreferences,
} from '../services/greetingService';
import {
  CONVERSATION_THREADS,
  INITIAL_MEMORIES,
  PLACEHOLDER_COMPANION,
} from '../data/mockData';
import { databaseService } from '../services/databaseService';
import {
  isEmotionalMood,
  MOOD_META,
  type EmotionalMood,
} from '../services/moodService';
import type { MoodHistoryRow } from '../types/database';

const quickExplore = [
  {
    to: '/memories',
    label: 'Memories',
    desc: 'Saved moments & quotes',
    icon: Heart,
  },
  {
    to: '/personality',
    label: 'Personality',
    desc: 'Tune tone & traits',
    icon: SlidersHorizontal,
  },
  {
    to: '/activities',
    label: 'Activities',
    desc: 'Cozy evening ideas',
    icon: Sparkles,
  },
  {
    to: '/diary',
    label: 'Diary',
    desc: 'Tonight’s reflection',
    icon: BookHeart,
  },
];

export function DashboardPage() {
  const { user, profile, isConfigured } = useAuth();
  const [greetingPrefs] = useLocalStorage<GreetingPreferences>(
    'aisha-greeting-prefs',
    DEFAULT_GREETING_PREFS
  );
  const [moodHistory, setMoodHistory] = useState<MoodHistoryRow[]>([]);
  const [moodTrackingEnabled, setMoodTrackingEnabled] = useState<boolean>(true);
  const [togglingMood, setTogglingMood] = useState<boolean>(false);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;

    Promise.all([
      databaseService.listMoodHistory(30).catch(() => []),
      databaseService.getPreferences(user.id).catch(() => null),
    ]).then(([rows, prefs]) => {
      if (!active) return;
      setMoodHistory(rows);
      if (prefs && typeof prefs.mood_tracking_enabled === 'boolean') {
        setMoodTrackingEnabled(prefs.mood_tracking_enabled);
      }
    });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const handleToggleMoodTracking = async () => {
    if (!user || !isConfigured) {
      setMoodTrackingEnabled((v) => !v);
      return;
    }
    const next = !moodTrackingEnabled;
    setTogglingMood(true);
    try {
      await databaseService.upsertPreferences({
        user_id: user.id,
        mood_tracking_enabled: next,
      });
      setMoodTrackingEnabled(next);
    } finally {
      setTogglingMood(false);
    }
  };

  const latestRawMood = moodHistory[0]?.mood;
  const currentMood: EmotionalMood =
    latestRawMood && isEmotionalMood(latestRawMood) ? latestRawMood : 'neutral';
  const currentMoodMeta = MOOD_META[currentMood];

  const rememberedItems = INITIAL_MEMORIES.slice(0, 3);
  const recentChats = CONVERSATION_THREADS.slice(0, 3);

  return (
    <AppLayout
      title="Home"
      subtitle={PLACEHOLDER_COMPANION.tagline}
    >
      <div className="grid gap-6 xl:grid-cols-12">
        {/* ================= MAIN SECTION ================= */}
        <div className="space-y-6 xl:col-span-8">
          <GlassCard
            strong
            className="relative overflow-hidden p-7 sm:p-10 lg:p-12"
          >
            {/* Ambient romantic glows */}
            <div className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-[#C084FC]/22 blur-[110px]" />
            <div className="pointer-events-none absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-[#F472B6]/20 blur-[110px]" />

            <div className="relative flex flex-col items-center text-center">
              {/* Large Animated Aisha Avatar reacting to current mood */}
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              >
                <AishaAvatar
                  size="hero"
                  mood={currentMood}
                  showStatus
                  statusLabel="Online"
                />
              </motion.div>

              {/* Greeting & Subtitle */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.12 }}
                className="mt-9 max-w-xl"
              >
                <h2 className="text-2xl font-bold tracking-tight text-white sm:text-4xl">
                  Hey! I've been waiting for you ❤️
                </h2>
                <p className="mt-3 font-[var(--font-display)] text-lg italic text-[#E9D5FF]/90 sm:text-xl">
                  How was your day?
                </p>
              </motion.div>

              {/* Primary CTA Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.22 }}
                className="mt-8 flex w-full flex-col justify-center gap-3.5 sm:w-auto sm:flex-row"
              >
                <Link
                  to="/chat"
                  className="glow-button inline-flex items-center justify-center gap-2.5 rounded-full px-8 py-3.5 text-sm font-semibold text-white sm:text-base"
                >
                  <MessageCircleHeart className="h-5 w-5" />
                  Start Chat
                </Link>
                <Link
                  to="/voice"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-[#C084FC]/35 bg-white/[0.06] px-8 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:border-[#F472B6]/50 hover:bg-[#F472B6]/15 sm:text-base"
                >
                  <PhoneCall className="h-5 w-5 text-[#F472B6]" />
                  Start Voice Call
                </Link>
              </motion.div>

              <p className="mt-6 text-[11px] text-[#8C7EA6]">
                Frontend UI Preview — connect your live AI backend in{' '}
                <code className="text-[#C084FC]">src/services/aiService.ts</code>
              </p>
            </div>
          </GlassCard>

          {/* Quick Workspace Navigation Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickExplore.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="glass glass-hover group flex flex-col justify-between rounded-3xl p-5"
                >
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + idx * 0.05 }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#C084FC]/20 to-[#F472B6]/15 text-[#FBCFE8]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <ArrowRight className="h-4 w-4 text-[#8C7EA6] transition-transform group-hover:translate-x-1 group-hover:text-white" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-white">
                      {item.label}
                    </h3>
                    <p className="mt-1 text-xs text-[#B8ADC9]">{item.desc}</p>
                  </motion.div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* ================= RIGHT SECTION ================= */}
        <aside className="space-y-5 xl:col-span-4">
          {/* 1. Today's Mood & History Chart */}
          <GlassCard className="p-5" delay={0.08}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Today's Mood</h3>
              <button
                type="button"
                disabled={togglingMood}
                onClick={handleToggleMoodTracking}
                title={moodTrackingEnabled ? 'Disable mood tracking' : 'Enable mood tracking'}
                aria-pressed={moodTrackingEnabled}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
                  moodTrackingEnabled
                    ? 'border-[#F472B6]/50 bg-gradient-to-r from-[#C084FC] to-[#F472B6]'
                    : 'border-white/15 bg-white/10'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                    moodTrackingEnabled ? 'translate-x-4.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {moodTrackingEnabled && (
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${currentMoodMeta.colorClass}`}
                  >
                    <span>{currentMoodMeta.emoji}</span>
                    {currentMoodMeta.label}
                  </span>
                  <p className="mt-1.5 text-[11px] text-[#B8ADC9]">
                    {currentMoodMeta.behavior}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4">
              <MoodHistoryChart entries={moodHistory} enabled={moodTrackingEnabled} />
            </div>

            <p className="mt-3 text-[10px] leading-relaxed text-[#8C7EA6]">
              Mood insights are supportive conversation cues only — not a medical or
              mental-health diagnosis.
            </p>
          </GlassCard>

          {/* 2. Recent Conversations */}
          <GlassCard className="p-5" delay={0.14}>
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Recent Conversations
              </h3>
              <Link
                to="/chat"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F472B6] hover:text-[#FBCFE8]"
              >
                Open chat
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="space-y-2.5">
              {recentChats.map((thread) => (
                <Link
                  key={thread.id}
                  to="/chat"
                  className="block rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3 transition-colors hover:border-[#C084FC]/30 hover:bg-white/[0.06]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-white">
                      {thread.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#8C7EA6]">
                      {thread.updatedAt}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-[11px] text-[#B8ADC9]">
                    {thread.preview}
                  </p>
                </Link>
              ))}
            </div>
          </GlassCard>

          {/* 3. Things Seorina Remembers */}
          <GlassCard className="p-5" delay={0.2}>
            <div className="mb-3.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Things Seorina Remembers
              </h3>
              <Link
                to="/memories"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#C084FC] hover:text-[#E9D5FF]"
              >
                See all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <ul className="space-y-2.5">
              {rememberedItems.map((mem) => (
                <li
                  key={mem.id}
                  className="flex items-start gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3 py-2.5"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-[#C084FC] to-[#F472B6]" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      {mem.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[#B8ADC9]">
                      {mem.description}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </GlassCard>

          {/* 4. Personalized Daily Greeting, Love Note & Birthday Reminder */}
          <DailyGreetingCard
            name={profile?.username || user?.email?.split('@')[0] || 'friend'}
            prefs={greetingPrefs}
          />
        </aside>
      </div>
    </AppLayout>
  );
}
