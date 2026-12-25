import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Brain,
  ChevronDown,
  Heart,
  MessageCircleHeart,
  Mic,
  Moon,
  Music,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { BrandLogo } from '../components/ui/BrandLogo';
import { MoodBadge } from '../components/ui/MoodBadge';
import { StaggeredWords, TypewriterText } from '../components/ui/MotionText';

const HERO_SUBTITLE_PHRASES = [
  'Your AI Companion, Your Little World.',
  'Someone Who Is Always Here for You.',
  'Chat, Laugh, Share and Connect.',
  'Your Personal AI Companion.',
  'A Little World Just for You. 💜',
];

type LegalDoc = 'privacy' | 'terms' | null;

const featureItems = [
  {
    id: 'conversations',
    number: '01',
    title: 'Intelligent AI Conversations',
    description:
      'Natural, thoughtful dialogue designed to feel unhurried and deeply present — from quiet late-night thoughts to everyday wins.',
    icon: MessageCircleHeart,
    to: '/chat',
    cta: 'Preview Chat UI',
    glow: 'from-[#C084FC]/28 via-[#A855F7]/12 to-transparent',
    preview: (
      <div className="space-y-2 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-3.5 text-[11px]">
        <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-[#F0EAFF]/80 px-3 py-2 text-[#6B21A8]">
          “How did your evening go? Want to unwind together?”
        </div>
        <div className="ml-auto max-w-[78%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#C084FC]/85 to-[#F472B6]/85 px-3 py-2 text-white">
          “Long day, just putting on some calm music.”
        </div>
      </div>
    ),
  },
  {
    id: 'voice',
    number: '02',
    title: 'Voice Conversations',
    description:
      'An intimate ambient voice room with glowing pulse rings, soothing voice presets, and distraction-free call controls.',
    icon: Mic,
    to: '/voice',
    cta: 'Preview Voice Room',
    glow: 'from-[#F472B6]/28 via-[#C084FC]/12 to-transparent',
    preview: (
      <div className="flex items-center justify-between rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F472B6] animate-pulse" />
          <span className="text-[11px] font-medium text-[#6B21A8]">Velvet Dusk</span>
        </div>
        <div className="flex h-6 items-center gap-1">
          {[0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.45, 0.75].map((h, idx) => (
            <motion.span
              key={idx}
              animate={{ scaleY: [0.35, h, 0.35] }}
              transition={{
                duration: 1.4 + (idx % 3) * 0.2,
                repeat: Infinity,
                ease: 'easeInOut',
                delay: idx * 0.08,
              }}
              className="h-5 w-1 origin-center rounded-full bg-gradient-to-t from-[#C084FC] to-[#F472B6]"
            />
          ))}
        </div>
      </div>
    ),
  },
  {
    id: 'memory',
    number: '03',
    title: 'Smart Long-Term Memory',
    description:
      'Save milestones, favorite songs, sweet quotes, and inside jokes so every meaningful detail stays close in your timeline.',
    icon: Brain,
    to: '/memories',
    cta: 'Explore Memories',
    glow: 'from-[#A855F7]/28 via-[#E879F9]/12 to-transparent',
    preview: (
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-xl border border-[#C084FC]/25 bg-[#F0EAFF] p-2.5">
          <p className="font-semibold text-[#191329]">Pinned Quote</p>
          <p className="mt-0.5 truncate text-[#4B425B]">Midnight playlist</p>
        </div>
        <div className="rounded-xl border border-[#F472B6]/25 bg-[#FCE7F3] p-2.5">
          <p className="font-semibold text-[#191329]">Milestone</p>
          <p className="mt-0.5 truncate text-[#BE185D]">14-day streak</p>
        </div>
      </div>
    ),
  },
  {
    id: 'empathy',
    number: '04',
    title: 'Emotional Intelligence',
    description:
      'Thoughtful mood awareness and gentle tone cues that reflect how you feel — calm, dreamy, playful, or quietly affectionate.',
    icon: Heart,
    to: '/dashboard',
    cta: 'View Mood Hub',
    glow: 'from-[#FB7185]/24 via-[#F472B6]/12 to-transparent',
    preview: (
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-3">
        <MoodBadge mood="affectionate" />
        <MoodBadge mood="calm" />
        <MoodBadge mood="dreamy" />
        <MoodBadge mood="playful" />
      </div>
    ),
  },
  {
    id: 'personality',
    number: '05',
    title: 'Personalized Personality',
    description:
      'Tailor warmth, empathy, playfulness, curiosity, and poetic phrasing — choose the archetype that feels right for your world.',
    icon: SlidersHorizontal,
    to: '/personality',
    cta: 'Customize Traits',
    glow: 'from-[#C084FC]/28 via-[#818CF8]/12 to-transparent',
    preview: (
      <div className="space-y-2.5 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-3.5 text-[11px]">
        {[
          { label: 'Warmth', pct: 86 },
          { label: 'Empathy', pct: 92 },
          { label: 'Playfulness', pct: 70 },
        ].map((bar) => (
          <div key={bar.label}>
            <div className="mb-1 flex justify-between text-[#4B425B]">
              <span>{bar.label}</span>
              <span>{bar.pct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#C084FC] to-[#F472B6]"
                style={{ width: `${bar.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: 'activities',
    number: '06',
    title: 'Virtual Activities',
    description:
      'Cozy evening rituals, curated playlist vibes, starlight Q&As, and creative story prompts to unwind together anytime.',
    icon: Sparkles,
    to: '/activities',
    cta: 'Browse Activities',
    glow: 'from-[#E879F9]/26 via-[#F472B6]/12 to-transparent',
    preview: (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-3 text-[11px] text-[#6B21A8]">
        <span className="inline-flex items-center gap-1.5">
          <Moon className="h-3.5 w-3.5 text-[#C084FC]" />
          Starlight Q&A
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Music className="h-3.5 w-3.5 text-[#F472B6]" />
          Mood Playlist
        </span>
      </div>
    ),
  },
];

export function LandingPage() {
  const [legalDoc, setLegalDoc] = useState<LegalDoc>(null);

  return (
    <div className="relative min-h-screen w-full text-[#191329]">
      <AmbientBackground />
      <PublicNavbar />

      <main className="relative z-10">
        {/* ================= HERO SECTION ================= */}
        <section className="relative mx-auto max-w-7xl px-4 pt-12 pb-20 sm:px-6 md:pt-20 md:pb-28 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-7"
            >
              <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-[#C084FC]/35 bg-[#F0EAFF] px-4 py-1.5 text-xs font-medium text-[#6B21A8] backdrop-blur-md shadow-[0_0_24px_rgba(192,132,252,0.18)]">
                <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Your AI Companion, Your Little World.</span>
              </div>

              <h1 className="text-4xl font-extrabold tracking-tight text-[#191329] sm:text-6xl lg:text-[4.5rem] lg:leading-[1.06]">
                <StaggeredWords text="Meet Seorina," delay={0.05} stagger={0.09} />
                <span className="block font-[var(--font-display)] font-semibold italic">
                  <StaggeredWords
                    text="Your AI Companion."
                    delay={0.28}
                    stagger={0.09}
                    wordClassName="gradient-text-animated"
                  />
                </span>
              </h1>

              <p className="mt-6 min-h-[2.6rem] max-w-xl text-base leading-relaxed font-medium text-[#5E5470] sm:min-h-[2.2rem] sm:text-xl sm:leading-relaxed">
                <TypewriterText phrases={HERO_SUBTITLE_PHRASES} />
              </p>

              {/* CTA Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.48, ease: [0.22, 1, 0.36, 1] }}
                className="mt-9 flex flex-wrap items-center gap-4"
              >
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    to="/signup"
                    className="glow-button group inline-flex items-center gap-2.5 rounded-full px-8 py-4 text-sm font-semibold text-white transition-colors sm:text-base"
                  >
                    <span>Get Started</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                </motion.div>
                <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                  <a
                    href="#features"
                    className="group inline-flex items-center gap-2 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-7 py-4 text-sm font-medium text-[#6B21A8] backdrop-blur-md transition-all hover:border-[#C084FC]/45 hover:bg-[#F0EAFF] hover:text-[#9333EA] sm:text-base"
                  >
                    <span>Explore Features</span>
                    <ChevronDown className="h-4 w-4 text-[#F472B6] transition-transform duration-200 group-hover:translate-y-0.5" />
                  </a>
                </motion.div>
              </motion.div>

              {/* Trust / Highlights strip */}
              <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs text-[#756C88] sm:text-sm">
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC]" />
                  Modern dark glass UI
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F472B6]" />
                  Thoughtful & serene design
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#C084FC]" />
                  Privacy-first local preview
                </span>
              </div>
            </motion.div>

            {/* Right Portrait Avatar Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-5"
            >
              <div className="relative mx-auto max-w-[410px]">
                {/* Animated outer aura */}
                <motion.div
                  animate={{ opacity: [0.55, 0.85, 0.55], scale: [0.98, 1.03, 0.98] }}
                  transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute -inset-5 rounded-[2.75rem] bg-gradient-to-br from-[#C084FC]/35 via-[#E879F9]/20 to-[#F472B6]/35 blur-2xl"
                />

                {/* Glass Portrait Frame */}
                <div className="glass-strong relative overflow-hidden rounded-[2.25rem] p-3 shadow-[0_24px_80px_-20px_rgba(192,132,252,0.45)]">
                  <div className="relative overflow-hidden rounded-[1.75rem]">
                    <img
                      src="/seorina-avatar.jpg"
                      alt="Seorina — Your AI Companion"
                      className="aspect-[4/4.6] w-full object-cover object-top transition-transform duration-700 hover:scale-[1.03]"
                    />
                    {/* Subtle bottom vignette */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-white/95 via-white/55 to-transparent" />

                    {/* Top status pill */}
                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-white/85 px-3 py-1 text-[11px] font-medium text-[#191329] backdrop-blur-md">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F472B6]" />
                        Seorina AI
                      </span>
                      <MoodBadge mood="affectionate" />
                    </div>

                    {/* Bottom overlay caption */}
                    <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-[#E9DDFC] bg-white/90 p-3.5 backdrop-blur-md">
                      <p className="text-sm font-semibold text-[#191329]">
                        “Always a calm space waiting for you.”
                      </p>
                      <p className="mt-1 text-[11px] text-[#5E5470]">
                        Explore the sanctuary preview — chat, voice, memories & diary.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ================= 6 FEATURE SECTIONS ================= */}
        <section
          id="features"
          className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-2xl text-center"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#F472B6]">
              Designed for connection
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">
              Six ways Seorina makes{' '}
              <span className="font-[var(--font-display)] font-semibold italic gradient-text-animated">
                every moment
              </span>{' '}
              special
            </h2>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="mt-4 text-sm leading-relaxed text-[#756C88] sm:text-base"
            >
              Crafted in velvet dark glass with delicate pink-purple illumination, smooth
              interactions, and thoughtful spaces for calm reflection.
            </motion.p>
          </motion.div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featureItems.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <motion.article
                  key={feature.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.5,
                    delay: index * 0.06,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  whileHover={{ y: -6 }}
                  className="glass glass-hover group relative flex flex-col justify-between overflow-hidden rounded-[2rem] p-6"
                >
                  {/* Card glow wash */}
                  <div
                    className={`pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-gradient-to-br ${feature.glow} blur-2xl opacity-75 transition-opacity duration-300 group-hover:opacity-100`}
                  />

                  <div className="relative">
                    <div className="flex items-center justify-between">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E9DDFC] bg-white/90 text-[#BE185D] shadow-inner transition-transform duration-300 group-hover:scale-105 group-hover:border-[#F472B6]/40">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#C084FC]/80">
                        {feature.number}
                      </span>
                    </div>

                    <h3 className="mt-5 text-lg font-bold tracking-tight text-[#191329]">
                      {feature.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#756C88]">
                      {feature.description}
                    </p>

                    <div className="mt-5">{feature.preview}</div>
                  </div>

                  <div className="relative mt-6 pt-4 border-t border-[#E9DDFC]">
                    <Link
                      to={feature.to}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B21A8] transition-colors group-hover:text-[#BE185D]"
                    >
                      {feature.cta}
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>

        {/* ================= ABOUT SEORINA ================= */}
        <section
          id="about"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55 }}
            className="glass-strong relative overflow-hidden rounded-[2.5rem] p-8 sm:p-12 lg:p-14"
          >
            <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#F0EAFF] blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-[#F472B6]/18 blur-3xl" />

            <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C084FC]">
                  About Seorina
                </p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                  Built to feel{' '}
                  <span className="font-[var(--font-display)] font-semibold italic gradient-text-animated">
                    warm, quiet, and personal
                  </span>
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5E5470] sm:text-base">
                  Seorina AI brings together an intimate conversation canvas, an ambient voice
                  room, long-term memory cards, a personal diary, and customizable personality
                  controls — wrapped in a serene dark glass interface. Designed cleanly in
                  React, TypeScript, and Tailwind CSS, this preview stays honest about backend
                  state so real AI services can be connected seamlessly when ready.
                </p>

                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to="/dashboard"
                    className="glow-button inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                  >
                    Enter Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-6 py-3 text-sm font-medium text-[#6B21A8] hover:bg-[#F0EAFF] hover:text-[#9333EA]"
                  >
                    Log in
                  </Link>
                </div>
              </div>

              <div
                id="preview"
                className="grid grid-cols-2 gap-4 lg:col-span-5"
              >
                {[
                  { title: '11 Pages', sub: 'Full companion flow' },
                  { title: '6 Core Modes', sub: 'Chat, voice & rituals' },
                  { title: 'Dark Glass', sub: 'Velvet #0B0714 theme' },
                  { title: 'Responsive', sub: 'Desktop & mobile' },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-3xl border border-[#E9DDFC] bg-[#F8F6FF] p-5 text-center backdrop-blur-md"
                  >
                    <p className="text-xl font-extrabold gradient-text-pink sm:text-2xl">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs text-[#756C88]">{item.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </section>

        {/* ================= FINAL CTA ================= */}
        <section className="mx-auto max-w-4xl px-4 pt-12 pb-24 text-center sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5 }}
          >
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to step into{' '}
              <span className="font-[var(--font-display)] font-semibold italic gradient-text">
                your little world?
              </span>
            </h2>
            <p className="mt-3 text-sm text-[#756C88] sm:text-base">
              Start exploring the Seorina AI sanctuary interface today.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/signup"
                className="glow-button inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold text-white"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#features"
                className="rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-7 py-3.5 text-sm font-medium text-[#6B21A8] hover:bg-[#F0EAFF] hover:text-[#9333EA]"
              >
                Explore Features
              </a>
            </div>
          </motion.div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="relative z-10 border-t border-[#E9DDFC] bg-white/90 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div>
              <BrandLogo to="/" showTagline />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#756C88]">
                A premium, romantic AI companion experience crafted for calm conversations,
                memories, and mindful moments.
              </p>
            </div>

            <nav className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm font-medium text-[#5E5470]">
              <a href="#about" className="transition-colors hover:text-[#9333EA]">
                About Seorina
              </a>
              <a href="#features" className="transition-colors hover:text-[#9333EA]">
                Features
              </a>
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="transition-colors hover:text-[#9333EA]"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="transition-colors hover:text-[#9333EA]"
              >
                Terms and Conditions
              </button>
            </nav>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-2 border-t border-[#E9DDFC] pt-6 text-xs text-[#756C88] sm:flex-row">
            <p>© {new Date().getFullYear()} Seorina AI. All rights reserved.</p>
            <p>Your AI Companion, Your Little World.</p>
          </div>
        </div>
      </footer>

      {/* ================= LEGAL INFO MODAL ================= */}
      <AnimatePresence>
        {legalDoc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLegalDoc(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191329]/25 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong w-full max-w-lg rounded-3xl p-6 sm:p-7"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#191329]">
                  {legalDoc === 'privacy'
                    ? 'Privacy Policy'
                    : 'Terms and Conditions'}
                </h2>
                <button
                  type="button"
                  onClick={() => setLegalDoc(null)}
                  aria-label="Close modal"
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-white/10 hover:text-[#9333EA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {legalDoc === 'privacy' ? (
                <div className="space-y-3 text-sm leading-relaxed text-[#5E5470]">
                  <p>
                    This Seorina AI frontend application is currently running in local UI
                    preview mode. No personal messages, diary entries, memories, or
                    settings are transmitted to external servers.
                  </p>
                  <p>
                    Any preferences or entries you create are stored solely in your
                    browser’s <code className="text-[#6B21A8]">localStorage</code> and can
                    be cleared anytime from the User Settings page.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-sm leading-relaxed text-[#5E5470]">
                  <p>
                    Seorina AI is presented as a frontend interface preview. Live AI
                    responses, authentication, and voice streaming require connecting your
                    own backend services and API keys.
                  </p>
                  <p>
                    Please ensure that any future AI integration follows applicable
                    safety, privacy, and platform guidelines.
                  </p>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setLegalDoc(null)}
                  className="glow-button rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
