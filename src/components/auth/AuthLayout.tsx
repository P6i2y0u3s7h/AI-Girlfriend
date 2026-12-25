import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

interface AuthLayoutProps {
  children: ReactNode;
  backLink?: { to: string; label: string };
}

export function AuthLayout({ children, backLink }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#EFE7FF] via-[#FAF7FF] to-[#EDE2FF] px-4 py-5 text-[#191329] sm:px-6 sm:py-6">
      {/* Flowing translucent lavender silk waves matching reference */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="authWaveTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#F5F0FF" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="authWaveBottom" x1="100%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#D8B4FE" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#FAF5FF" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {/* Top-left silky wave */}
        <path
          d="M0,0 L460,0 C390,145 270,210 155,280 C78,328 32,375 0,430 Z"
          fill="url(#authWaveTop)"
        />
        <path
          d="M0,215 C95,180 185,120 265,0"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeOpacity="0.65"
        />
        <path
          d="M0,335 C120,255 210,165 380,0"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeOpacity="0.45"
        />

        {/* Bottom-right silky wave */}
        <path
          d="M1440,900 L940,900 C1030,740 1165,675 1295,605 C1365,565 1410,510 1440,455 Z"
          fill="url(#authWaveBottom)"
        />
        <path
          d="M1440,665 C1330,700 1230,770 1110,900"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeOpacity="0.6"
        />
        <path
          d="M1440,545 C1310,635 1190,740 1005,900"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeOpacity="0.4"
        />
      </svg>

      {/* Soft central ambient halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/2 left-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/55 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-[456px]">
        {/* Centered Brand Header — bare floating sparkle logo */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mb-4 flex flex-col items-center text-center"
        >
          <Link
            to="/"
            className="group inline-flex flex-col items-center focus-visible:outline-none"
          >
            <motion.img
              src="/seorina-logo.png"
              alt="Seorina AI"
              animate={{ scale: [1, 1.045, 1] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
              className="h-14 w-14 object-contain drop-shadow-[0_10px_22px_rgba(147,51,234,0.3)] transition-transform duration-200 group-hover:scale-105"
            />
            <span className="mt-1.5 block text-[1.85rem] leading-tight font-extrabold tracking-tight text-[#191329]">
              Seorina AI
            </span>
            <span className="mt-0.5 block text-xs font-medium text-[#5E5470] sm:text-[13px]">
              Your Personal AI Companion <span aria-hidden="true">💜</span>
            </span>
          </Link>
        </motion.div>

        {/* Minimal Frosted White Card */}
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[28px] border border-white/90 bg-white/88 p-5 shadow-[0_24px_64px_-22px_rgba(124,58,237,0.22),0_0_0_1px_rgba(233,221,252,0.85)] backdrop-blur-2xl sm:px-8 sm:py-6"
        >
          {children}
        </motion.div>

        {backLink && (
          <div className="mt-5 text-center">
            <Link
              to={backLink.to}
              className="text-xs font-medium text-[#756C88] transition-colors hover:text-[#7C3AED]"
            >
              {backLink.label}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
