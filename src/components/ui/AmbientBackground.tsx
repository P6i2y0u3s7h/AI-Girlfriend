import { CherryBlossoms } from './CherryBlossoms';

export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#F8F6FF]"
    >
      <CherryBlossoms />
      {/* Top-left soft lavender mist */}
      <div className="animate-float-slow absolute -top-36 -left-36 h-[480px] w-[480px] rounded-full bg-[#C084FC]/22 blur-[120px]" />
      {/* Top-right soft cherry-blossom pink mist */}
      <div className="animate-float-reverse absolute top-10 -right-28 h-[440px] w-[440px] rounded-full bg-[#FBCFE8]/55 blur-[130px]" />
      {/* Bottom-center calm violet wash */}
      <div className="animate-float-slow absolute -bottom-48 left-1/4 h-[520px] w-[620px] rounded-full bg-[#DDD6FE]/45 blur-[140px]" />

      {/* Gentle radial top glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(192, 132, 252, 0.14), rgba(236, 72, 153, 0.04) 38%, transparent 65%)',
        }}
      />

      {/* Ultra-subtle dot grid */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(#D8B4FE 1px, transparent 1px)',
          backgroundSize: '30px 30px',
        }}
      />
    </div>
  );
}
