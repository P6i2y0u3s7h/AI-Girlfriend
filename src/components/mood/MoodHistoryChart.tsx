import { motion } from 'framer-motion';
import {
  EMOTIONAL_MOODS,
  isEmotionalMood,
  MOOD_META,
  type EmotionalMood,
} from '../../services/moodService';
import type { MoodHistoryRow } from '../../types/database';

interface MoodHistoryChartProps {
  entries: MoodHistoryRow[];
  enabled: boolean;
}

export function MoodHistoryChart({ entries, enabled }: MoodHistoryChartProps) {
  if (!enabled) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-6 text-center text-xs text-[#9E90B8]">
        Mood tracking is currently disabled. Enable it anytime to see your emotional
        timeline.
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-6 text-center text-xs text-[#9E90B8]">
        No mood history logged yet. Start chatting with Seorina to build your mood chart.
      </div>
    );
  }

  // Count distribution across the 9 mood categories
  const counts: Record<EmotionalMood, number> = {
    happy: 0,
    sad: 0,
    lonely: 0,
    angry: 0,
    excited: 0,
    bored: 0,
    stressed: 0,
    romantic: 0,
    neutral: 0,
  };

  for (const row of entries) {
    const key: EmotionalMood = isEmotionalMood(row.mood) ? row.mood : 'neutral';
    counts[key] += 1;
  }

  const maxCount = Math.max(1, ...Object.values(counts));
  const activeMoods = EMOTIONAL_MOODS.filter((m) => counts[m] > 0);
  const recentDots = entries.slice(0, 12).reverse();

  return (
    <div className="space-y-4">
      {/* Recent Timeline Dots */}
      <div>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#8C7EA6]">
          Recent Timeline ({recentDots.length})
        </p>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {recentDots.map((row) => {
            const m: EmotionalMood = isEmotionalMood(row.mood) ? row.mood : 'neutral';
            const meta = MOOD_META[m];
            return (
              <div
                key={row.id}
                title={`${meta.label} · ${new Date(row.created_at).toLocaleString()}`}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-sm"
                style={{ boxShadow: `0 0 10px ${meta.barColor}33` }}
              >
                {meta.emoji}
              </div>
            );
          })}
        </div>
      </div>

      {/* Horizontal Bar Distribution */}
      <div className="space-y-2">
        {activeMoods.map((mood, idx) => {
          const count = counts[mood];
          const pct = Math.round((count / maxCount) * 100);
          const meta = MOOD_META[mood];
          return (
            <div key={mood} className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1.5 text-[#E9D5FF]">
                  <span>{meta.emoji}</span>
                  <span>{meta.label}</span>
                </span>
                <span className="font-mono text-[#9E90B8]">{count}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.55, delay: idx * 0.05 }}
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${meta.barColor}, #F472B6)`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
