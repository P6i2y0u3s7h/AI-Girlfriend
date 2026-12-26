import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarHeart,
  Check,
  Flame,
  Heart,
  Mail,
  MessageCircle,
  MessageCircleHeart,
  PhoneCall,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { MoodHistoryChart } from '../components/mood/MoodHistoryChart';
import { useAuth } from '../context/AuthContext';
import { useBond } from '../context/BondContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { databaseService } from '../services/databaseService';
import {
  buildPersonalizedGreeting,
  DEFAULT_GREETING_PREFS,
  type GreetingPreferences,
} from '../services/greetingService';
import { isEmotionalMood, type EmotionalMood } from '../services/moodService';
import type { ConversationRow, MoodHistoryRow } from '../types/database';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 22) return 'Good Evening';
  return 'Good Night';
}

const selectableMoods: Array<{
  id: EmotionalMood;
  label: string;
  emoji: string;
}> = [
  { id: 'happy', label: 'Happy', emoji: '😊' },
  { id: 'romantic', label: 'Relaxed', emoji: '😌' },
  { id: 'neutral', label: 'Neutral', emoji: '😐' },
  { id: 'sad', label: 'Sad', emoji: '😢' },
  { id: 'stressed', label: 'Stressed', emoji: '😤' },
];

const quickActions = [
  {
    to: '/chat',
    title: 'Chat',
    subtitle: 'Talk with Seorina',
    icon: MessageCircleHeart,
    iconBg: 'bg-[#F0EAFF] text-[#9333EA]',
  },
  {
    to: '/voice',
    title: 'Voice Call',
    subtitle: 'Hear her voice',
    icon: PhoneCall,
    iconBg: 'bg-[#EDE9FE] text-[#7C3AED]',
  },
  {
    to: '/memories',
    title: 'Memories',
    subtitle: 'Your shared moments',
    icon: Heart,
    iconBg: 'bg-[#F3E8FF] text-[#9333EA]',
  },
  {
    to: '/activities',
    title: 'Activities',
    subtitle: 'Fun and engaging',
    icon: Zap,
    iconBg: 'bg-amber-50 text-amber-600',
  },
];

export function DashboardPage() {
  const { user, profile, isConfigured } = useAuth();
  const { stats, progress, hasCheckedInToday, awardXp } = useBond();
  const [greetingPrefs] = useLocalStorage<GreetingPreferences>(
    'aisha-greeting-prefs',
    DEFAULT_GREETING_PREFS
  );

  const [moodHistory, setMoodHistory] = useState<MoodHistoryRow[]>([]);
  const [recentConversations, setRecentConversations] = useState<ConversationRow[]>([]);
  const [selectedMood, setSelectedMood] = useState<EmotionalMood>('romantic');
  const [moodTrackingEnabled, setMoodTrackingEnabled] = useState<boolean>(true);
  const [loggingMood, setLoggingMood] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);

  const userName = profile?.username || user?.email?.split('@')[0] || 'Friend';
  const greeting = buildPersonalizedGreeting(userName, greetingPrefs);
  const xpPercent = progress.progressPercent;

  const handleDailyCheckIn = async () => {
    if (checkingIn || hasCheckedInToday) return;
    setCheckingIn(true);
    try {
      await awardXp('daily_checkin');
    } finally {
      setCheckingIn(false);
    }
  };

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;

    Promise.all([
      databaseService.listMoodHistory(40).catch(() => [] as MoodHistoryRow[]),
      databaseService.listConversations().catch(() => [] as ConversationRow[]),
      databaseService.getPreferences(user.id).catch(() => null),
    ]).then(([moods, convs, prefs]) => {
      if (!active) return;
      setMoodHistory(moods);
      setRecentConversations(convs.slice(0, 3));
      if (moods[0] && isEmotionalMood(moods[0].mood)) {
        setSelectedMood(moods[0].mood);
      }
      if (prefs && typeof prefs.mood_tracking_enabled === 'boolean') {
        setMoodTrackingEnabled(prefs.mood_tracking_enabled);
      }
    });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const handleSelectMood = async (mood: EmotionalMood) => {
    setSelectedMood(mood);
    if (!isConfigured || !user || !moodTrackingEnabled || loggingMood) return;
    setLoggingMood(true);
    try {
      const saved = await databaseService.logMood({
        user_id: user.id,
        mood,
        note: 'Logged from Dashboard',
      });
      setMoodHistory((prev) => [saved, ...prev]);
    } catch {
      // Non-fatal if DB table isn't migrated yet
    } finally {
      setLoggingMood(false);
    }
  };

  return (
    <AppLayout
      title="Home"
      subtitle="Your AI Companion, Your Little World."
    >
      <div className="grid w-full min-w-0 gap-4 xl:grid-cols-12">
        {/* ================= MAIN LEFT / CENTER COLUMN ================= */}
        <div className="min-w-0 space-y-4 xl:col-span-8">
          {/* Scenic Cherry-Blossom Hero Card */}
          <GlassCard
            strong
            className="relative overflow-hidden border-[#E9DDFC] p-0"
          >
            {/* Generated pastel cherry-blossom sunset backdrop */}
            <img
              src="/hero-bg.jpg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            {/* Soft bottom fade to crisp lavender-white so greeting & buttons pop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 via-[#F8F6FF]/55 to-white/95"
            />

            <div className="relative flex flex-col items-center px-5 pt-5 pb-6 text-center sm:px-8 sm:pt-6 sm:pb-7">
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <AishaAvatar
                  size="hero"
                  mood={selectedMood}
                  showStatus
                  statusLabel="Online"
                />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08 }}
                className="mt-5"
              >
                <h2 className="text-2xl font-extrabold tracking-tight text-[#191329] sm:text-[2.15rem] sm:leading-tight">
                  {getTimeGreeting().split(' ')[0]}{' '}
                  <span className="gradient-text-pink">
                    {getTimeGreeting().split(' ')[1]}
                  </span>
                  , {userName} <span aria-hidden="true">💜</span>
                </h2>
                <p className="mt-1 font-[var(--font-display)] text-base italic text-[#5E5470] sm:text-lg">
                  I've been waiting for you... How was your day?
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14 }}
                className="mt-5 flex w-full flex-col items-center justify-center gap-2.5 sm:w-auto sm:flex-row sm:gap-3"
              >
                <Link
                  to="/chat"
                  className="glow-button inline-flex w-full max-w-[230px] items-center justify-center gap-2 rounded-full px-7 py-2.5 text-sm font-semibold text-white sm:w-auto"
                >
                  <MessageCircleHeart className="h-4 w-4" />
                  Start Chat
                  <ArrowRight className="btn-arrow h-4 w-4" />
                </Link>
                <Link
                  to="/voice"
                  className="inline-flex w-full max-w-[230px] items-center justify-center gap-2 rounded-full border border-[#E9DDFC] bg-white/95 px-7 py-2.5 text-sm font-semibold text-[#191329] shadow-[0_6px_18px_-8px_rgba(147,51,234,0.2)] transition-all hover:border-[#C084FC] hover:bg-[#F0EAFF] sm:w-auto"
                >
                  <PhoneCall className="h-4 w-4 text-[#7E22CE]" />
                  Start Voice Call
                </Link>
              </motion.div>
            </div>
          </GlassCard>

          {/* 4 Compact Horizontal Quick Action Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {quickActions.map((card, idx) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.to}
                  to={card.to}
                  className="glass glass-hover group flex items-center gap-3 rounded-2xl px-4 py-3.5"
                >
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 + idx * 0.04 }}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${card.iconBg}`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </motion.div>
                  <div className="min-w-0">
                    <h3 className="truncate text-[13px] font-bold text-[#191329] group-hover:text-[#7E22CE]">
                      {card.title}
                    </h3>
                    <p className="truncate text-[11px] text-[#756C88]">
                      {card.subtitle}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Bottom Pair: Daily Check-in + Our Bond */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Daily Check-in */}
            <GlassCard
              className="relative flex flex-col justify-between overflow-hidden p-5"
              delay={0.18}
            >
              {/* Soft lavender decorative glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-[#E9D5FF]/70 blur-2xl"
              />
              <div className="relative flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFF] text-[#7E22CE]">
                  <CalendarHeart className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#191329]">Daily Check-in</h3>
                  <p className="mt-0.5 text-xs text-[#756C88]">
                    How are you feeling today?
                  </p>
                </div>
              </div>
              {hasCheckedInToday ? (
                <div className="relative mt-4 flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    Checked in today (+15 XP)
                  </span>
                  <Link
                    to="/chat"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#9333EA] hover:text-[#EC4899]"
                  >
                    Talk to Seorina
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={checkingIn}
                  onClick={() => void handleDailyCheckIn()}
                  className="glow-button relative mt-4 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {checkingIn ? 'Checking in...' : 'Check-in Now (+15 XP)'}
                  <ArrowRight className="btn-arrow h-3.5 w-3.5" />
                </button>
              )}
            </GlassCard>

            {/* Our Bond */}
            <GlassCard
              className="relative flex items-center justify-between gap-4 overflow-hidden p-5"
              delay={0.22}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Heart className="h-4 w-4 text-[#7E22CE]" />
                    <h3 className="text-sm font-bold text-[#191329]">Our Bond</h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200/80 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    <Flame className="h-3 w-3 text-orange-500" />
                    {stats.current_streak}d
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#756C88]">
                  Level {progress.level} • {progress.title}
                </p>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EDE9FE]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${xpPercent}%` }}
                    transition={{ duration: 0.65, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#C084FC]"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#756C88]">
                    {progress.xpToNextLevel.toLocaleString()} XP to {progress.nextLevelTitle}
                  </span>
                  <span className="font-semibold text-[#5E5470]">
                    {progress.currentXpInLevel.toLocaleString()} /{' '}
                    {progress.requiredXpForLevel.toLocaleString()} XP
                  </span>
                </div>
              </div>

              {/* Glowing lavender heart accent matching reference */}
              <motion.div
                whileHover={{ scale: 1.08, rotate: 4 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F3E8FF] to-[#FCE7F3] shadow-[0_0_28px_rgba(192,132,252,0.5)]"
              >
                <Heart className="h-9 w-9 fill-[#C084FC]/55 text-[#9333EA] drop-shadow-[0_2px_10px_rgba(147,51,234,0.35)]" />
              </motion.div>
            </GlassCard>
          </div>
        </div>

        {/* ================= RIGHT PANEL ================= */}
        <aside className="min-w-0 space-y-4 xl:col-span-4">
          {/* Today's Mood with expressive emoji cards */}
          <GlassCard className="p-4" delay={0.08}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#191329]">Today's Mood</h3>
              <Sparkles className="h-4 w-4 text-[#9333EA]" />
            </div>
            <div className="grid grid-cols-3 gap-1.5 min-[380px]:grid-cols-5 sm:gap-2">
              {selectableMoods.map(({ id, label, emoji }) => {
                const active = selectedMood === id;
                return (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    disabled={loggingMood}
                    onClick={() => void handleSelectMood(id)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 text-[10px] font-semibold transition-all ${
                      active
                        ? 'border-[#9333EA] bg-[#F3E8FF] text-[#581C87] shadow-[0_4px_12px_-4px_rgba(147,51,234,0.35)] scale-[1.03]'
                        : 'border-[#E9DDFC] bg-white/80 text-[#5E5470] hover:border-[#C084FC]'
                    }`}
                  >
                    <span className="text-xl leading-none" aria-hidden="true">
                      {emoji}
                    </span>
                    <span className="truncate">{label}</span>
                  </motion.button>
                );
              })}
            </div>
          </GlassCard>

          {/* 7-Day Mood Timeline */}
          <GlassCard className="p-4" delay={0.12}>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#191329]">Mood Timeline</h3>
              <span className="text-[11px] font-medium text-[#5E5470]">
                Last 7 Days
              </span>
            </div>
            <MoodHistoryChart
              entries={moodHistory}
              enabled={moodTrackingEnabled}
            />
          </GlassCard>

          {/* Recent Conversations */}
          <GlassCard className="p-4" delay={0.16}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#191329]">
                Recent Conversations
              </h3>
              <Link
                to="/chat"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9333EA] hover:text-[#EC4899]"
              >
                Open Chat
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {recentConversations.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D8B4FE] bg-[#F8F6FF] px-4 py-5 text-center">
                <p className="text-xs font-medium text-[#191329]">
                  No conversations yet
                </p>
                <p className="mt-1 text-[11px] text-[#756C88]">
                  Start chatting to see your recent threads here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentConversations.map((conv) => (
                  <Link
                    key={conv.id}
                    to="/chat"
                    className="flex items-center gap-3 rounded-2xl border border-[#E9DDFC] bg-white/85 px-3 py-2.5 transition-all hover:border-[#C084FC] hover:bg-[#F0EAFF]/65"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFF] text-[#7E22CE]">
                      <MessageCircle className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#191329]">
                        {conv.title}
                      </p>
                      <p className="truncate text-[10px] text-[#756C88]">
                        Tap to continue chatting
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-medium text-[#756C88]">
                      {new Date(conv.updated_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </GlassCard>

          {/* Daily Message */}
          <GlassCard
            strong
            delay={0.2}
            className="relative overflow-hidden border-[#E9DDFC] bg-gradient-to-br from-white via-[#FAF5FF] to-[#FCE7F3]/50 p-4"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-5 -bottom-5 h-24 w-24 rounded-full bg-[#C084FC]/30 blur-2xl"
            />
            <div className="relative">
              <div className="flex items-center gap-2 text-sm font-bold text-[#191329]">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0EAFF] text-[#7E22CE]">
                  <Mail className="h-3.5 w-3.5" />
                </span>
                Daily Message
              </div>
              <p className="mt-2.5 font-[var(--font-display)] text-[14px] italic leading-relaxed text-[#3F3652]">
                “{greeting.loveNote}”
              </p>
            </div>
          </GlassCard>
        </aside>
      </div>
    </AppLayout>
  );
}
