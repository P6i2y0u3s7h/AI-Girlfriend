import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, Sparkles, Trophy, X } from 'lucide-react';
import { useAuth } from './AuthContext';
import {
  ACTIVITY_XP_REWARDS,
  bondService,
  EMPTY_BOND_STATS,
  getLevelProgress,
  getLevelTitle,
  getLocalDateString,
  type AwardXpResult,
  type BondActivityType,
  type BondStats,
  type LevelProgress,
  type XpEventRecord,
} from '../services/bondService';

interface XpToast {
  id: string;
  xp: number;
  label: string;
}

interface CelebrationModal {
  type: 'level_up' | 'milestone';
  title: string;
  subtitle: string;
  badge: string;
}

interface BondContextValue {
  stats: BondStats;
  progress: LevelProgress;
  events: XpEventRecord[];
  loading: boolean;
  source: 'supabase' | 'local';
  hasCheckedInToday: boolean;
  hasEarnedToday: (activityType: BondActivityType) => boolean;
  awardXp: (
    activityType: BondActivityType,
    metadata?: Record<string, unknown>
  ) => Promise<AwardXpResult | null>;
  refreshBond: () => Promise<void>;
}

const BondContext = createContext<BondContextValue | null>(null);

export function BondProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [stats, setStats] = useState<BondStats>(EMPTY_BOND_STATS);
  const [events, setEvents] = useState<XpEventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<'supabase' | 'local'>('local');
  const [toasts, setToasts] = useState<XpToast[]>([]);
  const [celebration, setCelebration] = useState<CelebrationModal | null>(null);
  const dailyLoginAttemptedFor = useRef<string | null>(null);

  const pushToast = useCallback((xp: number, activityType: BondActivityType) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const label = ACTIVITY_XP_REWARDS[activityType].label;
    setToasts((prev) => [...prev.slice(-2), { id, xp, label }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const refreshBond = useCallback(async () => {
    if (!user?.id) {
      setStats(EMPTY_BOND_STATS);
      setEvents([]);
      return;
    }
    setLoading(true);
    try {
      const state = await bondService.fetchBondState(user.id);
      setStats(state.stats);
      setEvents(state.events);
      setSource(state.source);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const awardXp = useCallback(
    async (
      activityType: BondActivityType,
      metadata?: Record<string, unknown>
    ): Promise<AwardXpResult | null> => {
      if (!user?.id) return null;

      const result = await bondService.awardXp(user.id, activityType, metadata);
      setSource(result.source);
      setStats({
        total_xp: result.total_xp,
        current_level: result.current_level,
        current_streak: result.current_streak,
        longest_streak: result.longest_streak,
        last_activity_date: result.last_activity_date,
      });

      if (result.awarded) {
        pushToast(result.earned_xp, activityType);

        // Prepend event locally so UI & Settings history update immediately
        const todayStr = getLocalDateString();
        setEvents((prev) => [
          {
            id: `${result.source}-${Date.now()}-${activityType}`,
            activity_type: activityType,
            earned_xp: result.earned_xp,
            activity_date: todayStr,
            created_at: new Date().toISOString(),
            metadata,
          },
          ...prev.filter(
            (e) =>
              !(e.activity_type === activityType && e.activity_date === todayStr)
          ),
        ]);

        if (result.leveled_up) {
          setCelebration({
            type: 'level_up',
            title: `Level ${result.current_level} Unlocked!`,
            subtitle: `You and Seorina are now ${getLevelTitle(result.current_level)} 💜`,
            badge: `${result.total_xp.toLocaleString()} Total XP`,
          });
        } else if (result.milestone_reached) {
          setCelebration({
            type: 'milestone',
            title: `${result.milestone_reached} Day Streak!`,
            subtitle: 'Your consistency makes this bond even more special 🔥',
            badge: 'Streak Milestone',
          });
        }
      }

      return result;
    },
    [user?.id, pushToast]
  );

  // Load real stats & auto-award daily_login once per calendar day
  useEffect(() => {
    if (!user?.id) {
      setStats(EMPTY_BOND_STATS);
      setEvents([]);
      dailyLoginAttemptedFor.current = null;
      return;
    }

    let active = true;
    const todayKey = `${user.id}:${getLocalDateString()}`;

    void (async () => {
      await refreshBond();
      if (!active || dailyLoginAttemptedFor.current === todayKey) return;
      dailyLoginAttemptedFor.current = todayKey;
      await awardXp('daily_login');
    })();

    return () => {
      active = false;
    };
  }, [user?.id, refreshBond, awardXp]);

  const progress = useMemo(() => getLevelProgress(stats.total_xp), [stats.total_xp]);

  const hasEarnedToday = useCallback(
    (activityType: BondActivityType) => {
      const todayStr = getLocalDateString();
      return events.some(
        (ev) => ev.activity_type === activityType && ev.activity_date === todayStr
      );
    },
    [events]
  );

  const hasCheckedInToday = hasEarnedToday('daily_checkin');

  const value = useMemo<BondContextValue>(
    () => ({
      stats,
      progress,
      events,
      loading,
      source,
      hasCheckedInToday,
      hasEarnedToday,
      awardXp,
      refreshBond,
    }),
    [
      stats,
      progress,
      events,
      loading,
      source,
      hasCheckedInToday,
      hasEarnedToday,
      awardXp,
      refreshBond,
    ]
  );

  return (
    <BondContext.Provider value={value}>
      {children}

      {/* Floating XP Reward Toasts */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-20 right-4 z-[80] flex flex-col items-end gap-2 sm:right-6"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -14, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -18, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="flex items-center gap-2 rounded-full border border-[#D8B4FE] bg-white/95 px-4 py-2 shadow-[0_10px_30px_-8px_rgba(147,51,234,0.45)] backdrop-blur-xl"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-extrabold text-[#7E22CE]">
                +{toast.xp} XP
              </span>
              <span className="text-[11px] font-medium text-[#5E5470]">
                {toast.label}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Level-Up / Streak Milestone Celebration Modal */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCelebration(null)}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#191329]/35 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.85, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[#E9DDFC] bg-white p-7 text-center shadow-[0_24px_70px_-20px_rgba(147,51,234,0.5)]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-gradient-to-r from-[#C084FC]/45 via-[#EC4899]/35 to-[#C084FC]/45 blur-3xl"
              />
              <button
                type="button"
                onClick={() => setCelebration(null)}
                aria-label="Close celebration"
                className="absolute top-3.5 right-3.5 rounded-full p-1.5 text-[#756C88] hover:bg-[#F0EAFF] hover:text-[#9333EA]"
              >
                <X className="h-4 w-4" />
              </button>

              <motion.div
                initial={{ scale: 0.6, rotate: -12 }}
                animate={{ scale: [0.6, 1.15, 1], rotate: [-12, 6, 0] }}
                transition={{ duration: 0.55 }}
                className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9333EA] via-[#A855F7] to-[#EC4899] text-white shadow-[0_12px_32px_-8px_rgba(147,51,234,0.55)]"
              >
                {celebration.type === 'level_up' ? (
                  <Trophy className="h-8 w-8" />
                ) : (
                  <Flame className="h-8 w-8" />
                )}
              </motion.div>

              <span className="inline-flex rounded-full border border-[#D8B4FE] bg-[#F3E8FF] px-3 py-1 text-[11px] font-bold text-[#7E22CE]">
                {celebration.badge}
              </span>

              <h2 className="mt-3 text-xl font-extrabold text-[#191329]">
                {celebration.title}
              </h2>
              <p className="mt-1.5 text-sm text-[#5E5470]">
                {celebration.subtitle}
              </p>

              <button
                type="button"
                onClick={() => setCelebration(null)}
                className="glow-button mt-5 inline-flex items-center justify-center rounded-full px-7 py-2.5 text-xs font-semibold text-white"
              >
                Yay! Continue
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </BondContext.Provider>
  );
}

export function useBond(): BondContextValue {
  const ctx = useContext(BondContext);
  if (!ctx) {
    throw new Error('useBond must be used within a BondProvider');
  }
  return ctx;
}
