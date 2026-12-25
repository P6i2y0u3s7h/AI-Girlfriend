import { motion } from 'framer-motion';
import { isEmotionalMood, type EmotionalMood } from '../../services/moodService';
import type { MoodHistoryRow } from '../../types/database';

interface MoodHistoryChartProps {
  entries: MoodHistoryRow[];
  enabled: boolean;
}

const MOOD_SCORE: Record<EmotionalMood, number> = {
  excited: 5,
  happy: 5,
  romantic: 4.5,
  neutral: 3,
  bored: 2.5,
  lonely: 2,
  stressed: 1.8,
  sad: 1.5,
  angry: 1.2,
};

/**
 * Clean 7-day purple SVG line chart for the Minimal White & Lavender Dashboard.
 * Uses real Supabase mood_history rows with an empty state when no data exists.
 */
export function MoodHistoryChart({ entries, enabled }: MoodHistoryChartProps) {
  if (!enabled) {
    return (
      <div className="rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] px-4 py-6 text-center text-xs text-[#756C88]">
        Mood tracking is paused. Enable it anytime to see your 7-day timeline.
      </div>
    );
  }

  // Build last 7 calendar days
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });

  const dayPoints = days.map((date) => {
    const matches = entries.filter((row) => {
      const rDate = new Date(row.created_at);
      return (
        rDate.getFullYear() === date.getFullYear() &&
        rDate.getMonth() === date.getMonth() &&
        rDate.getDate() === date.getDate()
      );
    });

    if (matches.length === 0) {
      return {
        label: date.toLocaleDateString('en-US', { weekday: 'short' }),
        score: null as number | null,
      };
    }

    const avg =
      matches.reduce((sum, row) => {
        const key: EmotionalMood = isEmotionalMood(row.mood) ? row.mood : 'neutral';
        return sum + MOOD_SCORE[key];
      }, 0) / matches.length;

    return {
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      score: avg,
    };
  });

  const validPoints = dayPoints
    .map((pt, idx) => ({ ...pt, idx }))
    .filter((pt): pt is { label: string; score: number; idx: number } => pt.score !== null);

  if (validPoints.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D8B4FE] bg-[#F8F6FF] px-4 py-7 text-center">
        <p className="text-xs font-medium text-[#191329]">No mood data yet</p>
        <p className="mt-1 text-[11px] text-[#756C88]">
          Pick today’s mood above or chat with Seorina to start your 7-day chart.
        </p>
      </div>
    );
  }

  const width = 320;
  const height = 110;
  const padX = 18;
  const padY = 16;

  const toX = (idx: number) => padX + (idx / 6) * (width - padX * 2);
  const toY = (score: number) =>
    height - padY - ((score - 1) / 4) * (height - padY * 2);

  const linePath = validPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(pt.idx)} ${toY(pt.score)}`)
    .join(' ');

  const areaPath =
    validPoints.length > 1
      ? `${linePath} L ${toX(validPoints[validPoints.length - 1].idx)} ${height - padY} L ${toX(validPoints[0].idx)} ${height - padY} Z`
      : '';

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-28 w-full overflow-visible"
        role="img"
        aria-label="7-day mood timeline chart"
      >
        <defs>
          <linearGradient id="lavenderLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
          <linearGradient id="lavenderArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C084FC" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#F8F6FF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal soft guide lines */}
        {[1, 3, 5].map((lvl) => (
          <line
            key={lvl}
            x1={padX}
            x2={width - padX}
            y1={toY(lvl)}
            y2={toY(lvl)}
            stroke="#E9DDFC"
            strokeDasharray="3 4"
            strokeWidth={1}
          />
        ))}

        {areaPath && <path d={areaPath} fill="url(#lavenderArea)" />}

        <motion.path
          d={linePath}
          fill="none"
          stroke="url(#lavenderLine)"
          strokeWidth={2.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
        />

        {validPoints.map((pt) => (
          <circle
            key={pt.idx}
            cx={toX(pt.idx)}
            cy={toY(pt.score)}
            r={4.2}
            fill="#FFFFFF"
            stroke="#9333EA"
            strokeWidth={2.2}
          />
        ))}
      </svg>

      <div className="mt-1 flex justify-between px-2 text-[10px] font-medium text-[#756C88]">
        {dayPoints.map((d) => (
          <span key={d.label}>{d.label}</span>
        ))}
      </div>
    </div>
  );
}
