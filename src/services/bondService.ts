import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type BondActivityType =
  | 'daily_login'
  | 'first_chat'
  | 'daily_checkin'
  | 'voice_call'
  | 'save_memory'
  | 'complete_activity';

export const ACTIVITY_XP_REWARDS: Record<
  BondActivityType,
  { xp: number; label: string; description: string }
> = {
  daily_login: {
    xp: 5,
    label: 'Daily Login',
    description: 'Open Seorina AI once each day',
  },
  first_chat: {
    xp: 10,
    label: 'First Chat of the Day',
    description: 'Send your first message of the day',
  },
  daily_checkin: {
    xp: 15,
    label: 'Daily Check-in',
    description: 'Complete your daily check-in',
  },
  voice_call: {
    xp: 20,
    label: 'Voice Call',
    description: 'Talk for at least 30 seconds',
  },
  save_memory: {
    xp: 5,
    label: 'Save a Memory',
    description: 'Save a meaningful memory together',
  },
  complete_activity: {
    xp: 10,
    label: 'Complete an Activity',
    description: 'Finish a game, quiz, or prompt',
  },
};

export const STREAK_MILESTONES = [7, 14, 30, 50, 100] as const;
export const VOICE_CALL_MIN_SECONDS = 30;

export interface BondStats {
  total_xp: number;
  current_level: number;
  current_streak: number;
  longest_streak: number;
  last_activity_date: string | null;
}

export interface XpEventRecord {
  id: string;
  activity_type: BondActivityType;
  earned_xp: number;
  activity_date: string;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface AwardXpResult extends BondStats {
  awarded: boolean;
  earned_xp: number;
  activity_type?: BondActivityType;
  leveled_up: boolean;
  old_level?: number;
  milestone_reached: number | null;
  reason?: string;
  source: 'supabase' | 'local';
}

export interface LevelProgress {
  level: number;
  title: string;
  currentXpInLevel: number;
  requiredXpForLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
  nextLevelTitle: string;
}

export const EMPTY_BOND_STATS: BondStats = {
  total_xp: 0,
  current_level: 1,
  current_streak: 0,
  longest_streak: 0,
  last_activity_date: null,
};

/** Local calendar date YYYY-MM-DD in the user's current timezone. */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousLocalDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateString(dt);
}

export function getLevelTitle(level: number): string {
  if (level <= 1) return 'New Friend';
  if (level === 2) return 'Getting Closer';
  if (level === 3) return 'Close Friend';
  if (level === 4) return 'Good Friend';
  if (level === 5) return 'Special Friend';
  if (level === 6) return 'Best Friend';
  if (level === 7) return 'Bestie';
  return 'Soulmate';
}

export function getXpRequiredForLevel(level: number): number {
  switch (level) {
    case 1:
      return 100;
    case 2:
      return 150;
    case 3:
      return 200;
    case 4:
      return 250;
    case 5:
      return 300;
    case 6:
      return 400;
    case 7:
      return 500;
    default:
      return 600 + Math.max(0, level - 8) * 100;
  }
}

export function getLevelProgress(totalXp: number): LevelProgress {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;

  while (true) {
    const req = getXpRequiredForLevel(level);
    if (remaining < req) {
      return {
        level,
        title: getLevelTitle(level),
        currentXpInLevel: remaining,
        requiredXpForLevel: req,
        xpToNextLevel: req - remaining,
        progressPercent: Math.min(100, Math.round((remaining / req) * 100)),
        nextLevelTitle: getLevelTitle(level + 1),
      };
    }
    remaining -= req;
    level += 1;
  }
}

interface LocalBondStore {
  stats: BondStats;
  events: XpEventRecord[];
}

function localKey(userId: string): string {
  return `seorina-bond-v1:${userId}`;
}

function readLocalStore(userId: string): LocalBondStore {
  if (typeof window === 'undefined') {
    return { stats: { ...EMPTY_BOND_STATS }, events: [] };
  }
  try {
    const raw = window.localStorage.getItem(localKey(userId));
    if (!raw) return { stats: { ...EMPTY_BOND_STATS }, events: [] };
    const parsed = JSON.parse(raw) as Partial<LocalBondStore>;
    return {
      stats: { ...EMPTY_BOND_STATS, ...(parsed.stats ?? {}) },
      events: Array.isArray(parsed.events) ? parsed.events : [],
    };
  } catch {
    return { stats: { ...EMPTY_BOND_STATS }, events: [] };
  }
}

function writeLocalStore(userId: string, store: LocalBondStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(localKey(userId), JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeStreakForToday(stats: BondStats, todayStr: string): BondStats {
  if (!stats.last_activity_date) return stats;
  const yesterdayStr = getPreviousLocalDateString(todayStr);
  if (stats.last_activity_date < yesterdayStr) {
    return { ...stats, current_streak: 0 };
  }
  return stats;
}

export const bondService = {
  async fetchBondState(userId: string): Promise<{
    stats: BondStats;
    events: XpEventRecord[];
    source: 'supabase' | 'local';
  }> {
    const todayStr = getLocalDateString();

    if (isSupabaseConfigured && supabase) {
      try {
        const [{ data: statsRow, error: statsErr }, { data: eventRows, error: eventsErr }] =
          await Promise.all([
            supabase
              .from('user_bond_stats')
              .select('total_xp, current_level, current_streak, longest_streak, last_activity_date')
              .eq('user_id', userId)
              .maybeSingle(),
            supabase
              .from('xp_events')
              .select('id, activity_type, earned_xp, activity_date, metadata, created_at')
              .eq('user_id', userId)
              .order('created_at', { ascending: false })
              .limit(50),
          ]);

        if (!statsErr && !eventsErr) {
          const stats = normalizeStreakForToday(
            statsRow
              ? (statsRow as BondStats)
              : { ...EMPTY_BOND_STATS },
            todayStr
          );
          const events = (eventRows ?? []) as XpEventRecord[];
          writeLocalStore(userId, { stats, events });
          return { stats, events, source: 'supabase' };
        }
      } catch {
        // Fall back to local cache if migration 010 isn't applied yet
      }
    }

    const local = readLocalStore(userId);
    const stats = normalizeStreakForToday(local.stats, todayStr);
    return { stats, events: local.events, source: 'local' };
  },

  async awardXp(
    userId: string,
    activityType: BondActivityType,
    metadata?: Record<string, unknown>
  ): Promise<AwardXpResult> {
    const todayStr = getLocalDateString();

    // Try authoritative Supabase SECURITY DEFINER RPC first
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.rpc('award_xp', {
          p_activity_type: activityType,
          p_local_date: todayStr,
          p_metadata: metadata ?? {},
        });

        if (!error && data) {
          const res = data as Omit<AwardXpResult, 'source'>;
          return {
            ...res,
            source: 'supabase',
          };
        }
      } catch {
        // Graceful fallback to local state when RPC isn't deployed yet
      }
    }

    // Local fallback (preserves identical rules & duplicate prevention)
    const store = readLocalStore(userId);
    const normalizedStats = normalizeStreakForToday(store.stats, todayStr);

    if (activityType === 'voice_call') {
      const duration = Number(metadata?.duration_seconds ?? 0);
      if (duration < VOICE_CALL_MIN_SECONDS) {
        return {
          ...normalizedStats,
          awarded: false,
          earned_xp: 0,
          leveled_up: false,
          milestone_reached: null,
          reason: 'min_duration_not_met',
          source: 'local',
        };
      }
    }

    const alreadyAwarded = store.events.some(
      (ev) => ev.activity_type === activityType && ev.activity_date === todayStr
    );
    if (alreadyAwarded) {
      store.stats = normalizedStats;
      writeLocalStore(userId, store);
      return {
        ...normalizedStats,
        awarded: false,
        earned_xp: 0,
        leveled_up: false,
        milestone_reached: null,
        reason: 'already_awarded_today',
        source: 'local',
      };
    }

    const rewardXp = ACTIVITY_XP_REWARDS[activityType].xp;
    const yesterdayStr = getPreviousLocalDateString(todayStr);

    let nextStreak = 1;
    if (normalizedStats.last_activity_date === todayStr) {
      nextStreak = Math.max(normalizedStats.current_streak, 1);
    } else if (normalizedStats.last_activity_date === yesterdayStr) {
      nextStreak = normalizedStats.current_streak + 1;
    }

    const nextLongest = Math.max(normalizedStats.longest_streak, nextStreak);
    const nextTotalXp = normalizedStats.total_xp + rewardXp;
    const oldLevel = normalizedStats.current_level;
    const nextLevel = getLevelProgress(nextTotalXp).level;

    const milestoneReached =
      nextStreak !== normalizedStats.current_streak &&
      STREAK_MILESTONES.includes(nextStreak as (typeof STREAK_MILESTONES)[number])
        ? nextStreak
        : null;

    const nextStats: BondStats = {
      total_xp: nextTotalXp,
      current_level: nextLevel,
      current_streak: nextStreak,
      longest_streak: nextLongest,
      last_activity_date: todayStr,
    };

    const newEvent: XpEventRecord = {
      id: `local-${Date.now()}-${activityType}`,
      activity_type: activityType,
      earned_xp: rewardXp,
      activity_date: todayStr,
      created_at: new Date().toISOString(),
      metadata,
    };

    writeLocalStore(userId, {
      stats: nextStats,
      events: [newEvent, ...store.events].slice(0, 50),
    });

    return {
      ...nextStats,
      awarded: true,
      earned_xp: rewardXp,
      activity_type: activityType,
      leveled_up: nextLevel > oldLevel,
      old_level: oldLevel,
      milestone_reached: milestoneReached,
      source: 'local',
    };
  },
};
