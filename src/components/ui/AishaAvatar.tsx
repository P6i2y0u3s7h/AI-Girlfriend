import { useEffect, useState } from 'react';
import { AnimatePresence, motion, type TargetAndTransition } from 'framer-motion';
import { Heart, Sparkles } from 'lucide-react';
import type { EmotionalMood } from '../../services/moodService';

export type AvatarState =
  | 'idle'
  | 'blinking'
  | 'smiling'
  | 'talking'
  | 'listening'
  | 'happy'
  | 'sad'
  | 'thinking';

interface AishaAvatarProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'hero';
  state?: AvatarState;
  mood?: EmotionalMood;
  speechEnergy?: number;
  pulse?: boolean;
  showStatus?: boolean;
  statusLabel?: string;
  showStateBadge?: boolean;
  className?: string;
}

const sizeMap = {
  sm: { outer: 'h-9 w-9', pad: 'p-[1.5px]', icon: 'h-4 w-4', dot: 'h-2.5 w-2.5 right-0 bottom-0' },
  md: { outer: 'h-12 w-12', pad: 'p-[2px]', icon: 'h-5 w-5', dot: 'h-3 w-3 right-0 bottom-0' },
  lg: { outer: 'h-20 w-20', pad: 'p-[2.5px]', icon: 'h-8 w-8', dot: 'h-4 w-4 right-1 bottom-1' },
  xl: { outer: 'h-28 w-28 min-[360px]:h-36 min-[360px]:w-36 sm:h-44 sm:w-44', pad: 'p-[3px]', icon: 'h-12 w-12 sm:h-14 sm:w-14', dot: 'h-4 w-4 sm:h-5 sm:w-5 right-2 bottom-2 sm:right-3 sm:bottom-3' },
  hero: { outer: 'h-36 w-36 min-[360px]:h-44 min-[360px]:w-44 sm:h-56 sm:w-56', pad: 'p-[3px]', icon: 'h-14 w-14 sm:h-16 sm:w-16', dot: 'h-4 w-4 sm:h-5 sm:w-5 right-3 bottom-3 sm:right-4 sm:bottom-4' },
};

const stateMeta: Record<
  AvatarState,
  { ring: string; glow: string; label: string; emoji: string }
> = {
  idle: {
    ring: 'from-[#C084FC] via-[#E879F9] to-[#F472B6]',
    glow: 'rgba(192, 132, 252, 0.34)',
    label: 'Relaxed',
    emoji: '✨',
  },
  blinking: {
    ring: 'from-[#C084FC] via-[#E879F9] to-[#F472B6]',
    glow: 'rgba(192, 132, 252, 0.34)',
    label: 'Relaxed',
    emoji: '✨',
  },
  smiling: {
    ring: 'from-[#E879F9] via-[#F472B6] to-[#FB7185]',
    glow: 'rgba(244, 114, 182, 0.48)',
    label: 'Smiling',
    emoji: '😊',
  },
  talking: {
    ring: 'from-[#F472B6] via-[#E879F9] to-[#C084FC]',
    glow: 'rgba(244, 114, 182, 0.68)',
    label: 'Speaking...',
    emoji: '💬',
  },
  listening: {
    ring: 'from-[#A78BFA] via-[#C084FC] to-[#F472B6]',
    glow: 'rgba(167, 139, 250, 0.56)',
    label: 'Listening...',
    emoji: '🎧',
  },
  happy: {
    ring: 'from-[#FBBF24] via-[#F472B6] to-[#C084FC]',
    glow: 'rgba(251, 191, 36, 0.44)',
    label: 'Happy',
    emoji: '😄',
  },
  sad: {
    ring: 'from-[#60A5FA] via-[#818CF8] to-[#C084FC]',
    glow: 'rgba(96, 165, 250, 0.36)',
    label: 'Empathetic',
    emoji: '🥺',
  },
  thinking: {
    ring: 'from-[#818CF8] via-[#C084FC] to-[#E879F9]',
    glow: 'rgba(129, 140, 248, 0.52)',
    label: 'Thinking...',
    emoji: '💭',
  },
};

export function mapMoodToAvatarState(mood?: EmotionalMood): AvatarState {
  switch (mood) {
    case 'happy':
    case 'excited':
      return 'happy';
    case 'sad':
    case 'lonely':
      return 'sad';
    case 'romantic':
      return 'smiling';
    case 'stressed':
    case 'angry':
      return 'listening';
    case 'bored':
      return 'thinking';
    default:
      return 'idle';
  }
}

export function AishaAvatar({
  size = 'md',
  state,
  mood,
  speechEnergy = 0,
  pulse = false,
  showStatus = false,
  statusLabel,
  showStateBadge = false,
  className = '',
}: AishaAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  const effectiveState: AvatarState = state ?? mapMoodToAvatarState(mood);
  const meta = stateMeta[effectiveState];
  const s = sizeMap[size];
  const isLarge = size === 'lg' || size === 'xl' || size === 'hero';
  const showAnimatedRings =
    pulse ||
    effectiveState === 'talking' ||
    effectiveState === 'listening' ||
    effectiveState === 'thinking';

  // Periodic natural blinking effect on larger avatars
  useEffect(() => {
    if (!isLarge) return;
    let timeoutId: number;
    let blinkEndId: number;

    const scheduleBlink = () => {
      const delay = 3600 + Math.random() * 2600;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        blinkEndId = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 160);
      }, delay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(blinkEndId);
    };
  }, [isLarge]);

  // Subtle breathing + expression-reactive motion (no fake lip-sync)
  const containerAnimate: TargetAndTransition =
    effectiveState === 'talking'
      ? {
          scale: [1, 1.032, 1.01, 1.036, 1],
          y: [0, -2, 0, -1, 0],
          rotate: [0, 0.5, -0.4, 0.3, 0],
        }
      : effectiveState === 'happy'
        ? {
            scale: [1, 1.04, 1],
            y: [0, -5, 0],
          }
        : effectiveState === 'smiling'
          ? {
              scale: [1, 1.028, 1],
              rotate: [0, 1.1, 0],
            }
          : effectiveState === 'sad'
            ? {
                scale: [1, 1.012, 1],
                y: [0, 2, 0],
              }
            : effectiveState === 'thinking'
              ? {
                  scale: [1, 1.02, 1],
                  rotate: [0, -1.6, 0.6, 0],
                }
              : effectiveState === 'listening'
                ? {
                    scale: [1, 1.025, 1],
                    rotate: [0, 0.8, 0],
                  }
                : {
                    scale: [1, 1.018, 1],
                    y: [0, -1.5, 0],
                  };

  const containerDuration =
    effectiveState === 'talking'
      ? 1.6
      : effectiveState === 'happy'
        ? 2.2
        : effectiveState === 'thinking'
          ? 3.8
          : 4.4;

  const imageFilter =
    effectiveState === 'sad'
      ? 'brightness(0.9) saturate(0.86)'
      : effectiveState === 'happy' || effectiveState === 'smiling'
        ? 'brightness(1.06) saturate(1.12)'
        : effectiveState === 'talking'
          ? 'brightness(1.05) saturate(1.08)'
          : 'brightness(1)';

  return (
    <div className={`relative inline-flex flex-col items-center shrink-0 ${className}`}>
      <div className="relative inline-flex items-center justify-center">
        {/* Ambient breathing halo glow (synced with speechEnergy when speaking) */}
        {isLarge && (
          <motion.div
            aria-hidden="true"
            animate={
              effectiveState === 'talking'
                ? {
                    opacity: 0.45 + Math.min(1, speechEnergy) * 0.45,
                    scale: 1 + Math.min(1, speechEnergy) * 0.14,
                  }
                : {
                    opacity: [0.3, 0.56, 0.3],
                    scale: [0.97, 1.05, 0.97],
                  }
            }
            transition={
              effectiveState === 'talking'
                ? { duration: 0.16, ease: 'easeOut' }
                : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
            }
            className="pointer-events-none absolute -inset-4 rounded-full blur-2xl"
            style={{ backgroundColor: meta.glow }}
          />
        )}

        {/* Concentric pulsing rings for speaking / listening / thinking */}
        {showAnimatedRings && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ scale: [1, 1.24, 1], opacity: [0.58, 0.08, 0.58] }}
              transition={{
                duration: effectiveState === 'talking' ? 1.35 : 2.5,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className={`pointer-events-none absolute inset-0 rounded-full border ${
                effectiveState === 'talking'
                  ? 'border-[#F472B6]/65'
                  : effectiveState === 'thinking'
                    ? 'border-[#818CF8]/60'
                    : 'border-[#C084FC]/55'
              }`}
            />
            {isLarge && (
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.4, 1], opacity: [0.32, 0.04, 0.32] }}
                transition={{
                  duration: effectiveState === 'talking' ? 1.75 : 3.0,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: 0.35,
                }}
                className="pointer-events-none absolute inset-0 rounded-full border border-[#F472B6]/40"
              />
            )}
          </>
        )}

        {/* Main breathing portrait ring */}
        <motion.div
          animate={containerAnimate}
          transition={{
            duration: containerDuration,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className={`relative flex items-center justify-center overflow-hidden rounded-full ${s.outer} ${s.pad} bg-gradient-to-br ${meta.ring}`}
          style={{
            boxShadow: `0 0 ${effectiveState === 'talking' ? '56px' : '32px'} ${meta.glow}`,
          }}
        >
          <div className="relative h-full w-full overflow-hidden rounded-full bg-white">
            {!imgError ? (
              <img
                src="/seorina-avatar.jpg"
                alt="Seorina AI portrait"
                decoding="async"
                loading={isLarge ? 'eager' : 'lazy'}
                onError={() => setImgError(true)}
                className="h-full w-full object-cover object-top transition-[filter] duration-500"
                style={{ filter: imageFilter }}
              />
            ) : (
              <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2B1842] via-[#1B102E] to-[#3B163C]">
                {isLarge ? (
                  <Sparkles className={`${s.icon} text-white`} />
                ) : (
                  <Heart className={`${s.icon} text-white/95 fill-[#F472B6]/40`} />
                )}
              </div>
            )}

            {/* Subtle natural blinking eyelid shimmer overlay */}
            {isLarge && (isBlinking || effectiveState === 'blinking') && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[24%] h-[22%] bg-gradient-to-b from-[#0B0714]/5 via-[#1A0F2A]/65 to-[#0B0714]/5 transition-opacity duration-100"
              />
            )}

            {/* Soft reaction light tint overlay */}
            {effectiveState === 'happy' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-amber-300/10 to-pink-300/15"
              />
            )}
            {effectiveState === 'sad' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-indigo-950/35 via-sky-900/10 to-transparent"
              />
            )}
          </div>
        </motion.div>

        {/* Subtle sparkle reaction particles when happy */}
        {isLarge && effectiveState === 'happy' && (
          <>
            <motion.span
              aria-hidden="true"
              animate={{ opacity: [0, 1, 0], y: [4, -10, -18], scale: [0.7, 1.1, 0.7] }}
              transition={{ duration: 1.9, repeat: Infinity, ease: 'easeOut' }}
              className="pointer-events-none absolute -top-2 right-2 text-amber-300 text-sm"
            >
              ✨
            </motion.span>
            <motion.span
              aria-hidden="true"
              animate={{ opacity: [0, 1, 0], y: [4, -8, -14], scale: [0.7, 1, 0.7] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: 0.7 }}
              className="pointer-events-none absolute top-4 -left-2 text-[#F472B6] text-xs"
            >
              💗
            </motion.span>
          </>
        )}

        {/* Thinking indicator dots with smooth enter/exit */}
        <AnimatePresence>
          {isLarge && effectiveState === 'thinking' && (
            <motion.div
              key="thinking-bubble"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.8, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: [0, -3, 0] }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.25 }}
              className="pointer-events-none absolute -top-1 right-0 flex items-center gap-1 rounded-full border border-[#E9DDFC] bg-white/95 px-2.5 py-1.5 shadow-md"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#9333EA] animate-bounce [animation-delay:-0.2s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC] animate-bounce [animation-delay:-0.1s]" />
              <span className="h-1.5 w-1.5 rounded-full bg-[#EC4899] animate-bounce" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Online status indicator */}
        {showStatus && !isLarge && (
          <span
            title={statusLabel || 'Online'}
            className={`absolute ${s.dot} rounded-full border-2 border-white bg-emerald-500`}
          />
        )}

        {showStatus && isLarge && (
          <div className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/95 px-3 py-1 text-[11px] font-semibold text-emerald-700 shadow-sm backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            {statusLabel || 'Online'}
          </div>
        )}
      </div>

      {showStateBadge && (
        <AnimatePresence mode="wait">
          <motion.span
            key={statusLabel || meta.label}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.2 }}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#7E22CE] shadow-sm backdrop-blur-md"
          >
            <span>{meta.emoji}</span>
            {statusLabel || meta.label}
          </motion.span>
        </AnimatePresence>
      )}
    </div>
  );
}
