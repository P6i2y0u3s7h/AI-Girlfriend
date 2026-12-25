import { motion } from 'framer-motion';

export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0714]"
    >
      {/* Top-left luminous purple aurora */}
      <motion.div
        animate={{
          x: [0, 36, -12, 0],
          y: [0, -24, 18, 0],
          scale: [1, 1.09, 0.96, 1],
        }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-[#C084FC]/22 blur-[130px]"
      />

      {/* Top-right rose-pink glow */}
      <motion.div
        animate={{
          x: [0, -30, 16, 0],
          y: [0, 28, -14, 0],
          scale: [1, 1.08, 0.95, 1],
        }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-6 -right-32 h-[480px] w-[480px] rounded-full bg-[#F472B6]/18 blur-[135px]"
      />

      {/* Mid-page center magenta-violet drift */}
      <motion.div
        animate={{
          x: [0, 24, -24, 0],
          y: [0, -18, 22, 0],
          opacity: [0.12, 0.2, 0.12],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-1/3 left-1/3 h-[420px] w-[420px] rounded-full bg-[#E879F9]/14 blur-[140px]"
      />

      {/* Bottom deep violet bloom */}
      <motion.div
        animate={{
          x: [0, -20, 20, 0],
          scale: [1, 1.06, 1],
        }}
        transition={{ duration: 24, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-52 left-1/4 h-[540px] w-[620px] rounded-full bg-[#7E22CE]/20 blur-[150px]"
      />

      {/* Soft top-center radial shimmer */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(192, 132, 252, 0.11), rgba(244, 114, 182, 0.04) 30%, transparent 60%)',
        }}
      />

      {/* Ultra-subtle stardust dot grid */}
      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)',
          backgroundSize: '30px 30px',
        }}
      />
    </div>
  );
}
