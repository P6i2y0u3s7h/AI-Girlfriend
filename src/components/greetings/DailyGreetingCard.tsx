import { Cake, Heart, Moon, Sparkles, Sun } from 'lucide-react';
import { GlassCard } from '../ui/GlassCard';
import {
  buildPersonalizedGreeting,
  type GreetingPreferences,
} from '../../services/greetingService';

interface DailyGreetingCardProps {
  name: string;
  prefs: GreetingPreferences;
}

export function DailyGreetingCard({ name, prefs }: DailyGreetingCardProps) {
  const greeting = buildPersonalizedGreeting(name, prefs);

  const Icon =
    greeting.type === 'morning'
      ? Sun
      : greeting.type === 'night'
        ? Moon
        : Sparkles;

  return (
    <GlassCard
      strong
      delay={0.22}
      className="relative overflow-hidden border-[#F472B6]/25 p-5"
    >
      <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-[#F472B6]/22 blur-2xl" />
      <div className="relative space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#FBCFE8]">
            <Icon className="h-3.5 w-3.5 text-[#F472B6]" />
            {greeting.label}
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#B8ADC9] capitalize">
            {prefs.greeting_frequency.replace('_', ' ')}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#F3ECFF]">{greeting.message}</p>

        {greeting.birthdayNote && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">
            <Cake className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{greeting.birthdayNote}</span>
          </div>
        )}

        {prefs.love_notes_enabled && (
          <div className="border-t border-white/[0.07] pt-3">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
              <Heart className="h-3 w-3 fill-[#F472B6] text-[#F472B6]" />
              Daily Love Note
            </div>
            <p className="mt-1.5 font-[var(--font-display)] text-sm italic leading-relaxed text-white">
              “{greeting.loveNote}”
            </p>
          </div>
        )}
      </div>
    </GlassCard>
  );
}
