import { useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BookHeart,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  Home,
  LogOut,
  Menu,
  MessageCircleHeart,
  PhoneCall,
  Settings,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandLogo } from '../ui/BrandLogo';
import { AmbientBackground } from '../ui/AmbientBackground';
import { AishaAvatar } from '../ui/AishaAvatar';
import { PageTransition } from '../ui/PageTransition';
import { PLACEHOLDER_COMPANION } from '../../data/mockData';
import { useAuth } from '../../context/AuthContext';
import { useBond } from '../../context/BondContext';

interface AppLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
  hideHeader?: boolean;
  fullBleed?: boolean;
}

const navItems = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/chat', label: 'AI Chat', icon: MessageCircleHeart },
  { to: '/voice', label: 'Voice Call', icon: PhoneCall },
  { to: '/memories', label: 'Memories', icon: Heart },
  { to: '/personality', label: 'Personality', icon: SlidersHorizontal },
  { to: '/activities', label: 'Activities', icon: Sparkles },
  { to: '/diary', label: 'Diary', icon: BookHeart },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout({
  children,
  title,
  subtitle,
  hideHeader = false,
  fullBleed = false,
}: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { stats, progress } = useBond();

  const displayName =
    profile?.username || user?.email?.split('@')[0] || 'Member';
  const displayEmail = profile?.email || user?.email || '';

  const xpPercent = progress.progressPercent;

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;
    return (
      <div className="relative flex h-full flex-col justify-between overflow-hidden p-3.5">
        {/* Soft decorative wave at bottom of sidebar matching reference */}
        <svg
          aria-hidden="true"
          viewBox="0 0 260 120"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full opacity-55"
          preserveAspectRatio="none"
        >
          <path
            d="M0,48 C65,12 125,88 195,42 C225,22 245,30 260,36 L260,120 L0,120 Z"
            fill="#E9D5FF"
          />
          <path
            d="M0,74 C70,40 135,98 205,64 C232,50 248,58 260,64 L260,120 L0,120 Z"
            fill="#DDD6FE"
          />
        </svg>

        <div className="relative z-10">
          {/* Separate containers for Logo & Collapse/Close Button — never overlap */}
          <div
            className={`pt-0.5 pb-4 flex ${
              isCollapsed
                ? 'flex-col items-center gap-3'
                : 'flex-row items-center justify-between gap-3.5'
            }`}
          >
            {/* Dedicated Logo Container */}
            <div className="flex min-w-0 shrink-0 items-center justify-center px-1">
              <BrandLogo to="/dashboard" showTagline collapsed={isCollapsed} />
            </div>

            {/* Dedicated Button Container */}
            <div className="flex shrink-0 items-center justify-center">
              {isMobile ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#E9DDFC] bg-white text-[#756C88] shadow-xs transition-colors hover:border-[#C084FC] hover:text-[#191329]"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setCollapsed((v) => !v)}
                  aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[#E9DDFC] bg-white/95 text-[#5E5470] shadow-xs transition-colors hover:border-[#C084FC] hover:text-[#9333EA] lg:inline-flex"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4" />
                  ) : (
                    <ChevronLeft className="h-4 w-4" />
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Seorina Profile Card matching reference */}
          {!isCollapsed ? (
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2 }}
              className="mb-4 rounded-2xl border border-[#E9DDFC] bg-white/92 p-3 shadow-[0_8px_24px_-14px_rgba(147,51,234,0.2)] transition-shadow hover:shadow-[0_12px_28px_-12px_rgba(147,51,234,0.28)]"
            >
              <div className="flex items-center gap-2.5">
                <AishaAvatar size="md" showStatus statusLabel="Online" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#191329]">
                    {PLACEHOLDER_COMPANION.name}{' '}
                    <span aria-hidden="true">💜</span>
                  </p>
                  <p className="truncate text-[11px] font-medium text-[#756C88]">
                    Level {progress.level} • {progress.title}
                  </p>
                  <p className="text-[10px] font-semibold text-[#9333EA]">
                    {progress.currentXpInLevel.toLocaleString()} /{' '}
                    {progress.requiredXpForLevel.toLocaleString()} XP
                  </p>
                </div>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EDE9FE]">
                <motion.div
                  initial={false}
                  animate={{ width: `${xpPercent}%` }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#C084FC]"
                />
              </div>

              <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl border border-amber-200/80 bg-gradient-to-r from-amber-50 via-orange-50 to-pink-50 py-1.5 text-[11px] font-semibold text-amber-700">
                <motion.span
                  animate={
                    stats.current_streak > 0
                      ? { scale: [1, 1.18, 1], rotate: [-4, 4, -4] }
                      : undefined
                  }
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  className="inline-flex"
                >
                  <Flame
                    className={`h-3.5 w-3.5 ${
                      stats.current_streak > 0 ? 'text-orange-500' : 'text-amber-400'
                    }`}
                  />
                </motion.span>
                {stats.current_streak} Day Streak
              </div>
            </motion.div>
          ) : (
            <div className="mb-4 flex justify-center">
              <AishaAvatar size="sm" showStatus statusLabel="Online" />
            </div>
          )}

          <nav className="flex flex-col gap-0.5">
            {navItems.map(({ to, label, icon: Icon }) => {
              const isActive = location.pathname === to;
              return (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileOpen(false)}
                  title={isCollapsed ? label : undefined}
                  className={`group relative flex items-center rounded-2xl text-[13.5px] font-semibold transition-all duration-200 ${
                    isCollapsed ? 'justify-center p-2.5' : 'gap-3 px-3.5 py-2.5'
                  } ${
                    isActive
                      ? 'text-[#581C87]'
                      : 'text-[#3F3652] hover:bg-[#F0EAFF]/90 hover:text-[#6B21A8]'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="active-sidebar-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[#E9D5FF] via-[#E4CCFF] to-[#F3E8FF] shadow-[0_4px_14px_-6px_rgba(147,51,234,0.35)] border border-[#D8B4FE]/60"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      isActive
                        ? 'text-[#7E22CE]'
                        : 'text-[#5E5470] group-hover:text-[#9333EA]'
                    }`}
                  />
                  {!isCollapsed && (
                    <span className="relative z-10 truncate">{label}</span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* User Footer */}
        <div className="relative z-10 mt-4 pt-3">
          <div
            className={`flex items-center rounded-2xl border border-[#E9DDFC] bg-white/90 p-2.5 shadow-xs ${
              isCollapsed ? 'flex-col gap-2' : 'gap-2.5'
            }`}
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="h-9 w-9 shrink-0 rounded-full border border-[#E9DDFC] object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F0EAFF] text-sm font-bold text-[#7E22CE] uppercase">
                {displayName.charAt(0)}
              </div>
            )}
            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-[#191329]">
                  {displayName}
                </p>
                <p className="flex items-center gap-1 truncate text-[10px] font-medium text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="truncate text-[#756C88]">
                    {displayEmail || 'Online'}
                  </span>
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="rounded-xl p-1.5 text-[#5E5470] transition-colors hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#F8F6FF] text-[#191329]">
      <AmbientBackground />

      {/* Desktop Fixed Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden border-r border-[#E9DDFC] bg-white/88 backdrop-blur-2xl transition-[width] duration-300 lg:block ${
          collapsed ? 'w-20' : 'w-60'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-[#191329]/25 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -290 }}
              animate={{ x: 0 }}
              exit={{ x: -290 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-[#E9DDFC] bg-white/98 backdrop-blur-2xl lg:hidden"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex min-h-screen w-full min-w-0 flex-col transition-[padding] duration-300 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-60'
        }`}
      >
        {!hideHeader && (
          <header className="sticky top-0 z-20 flex h-15 w-full items-center justify-between gap-2.5 border-b border-[#E9DDFC]/80 bg-white/75 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-xl sm:gap-4 sm:px-6 lg:px-7">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E9DDFC] bg-white text-[#191329] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold tracking-tight text-[#191329] leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-[11px] font-medium text-[#756C88]">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Link
                to="/settings?tab=notifications"
                aria-label="Notifications & greetings"
                title="Notifications"
                className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                  location.pathname === '/settings' &&
                  new URLSearchParams(location.search).get('tab') === 'notifications'
                    ? 'border-[#C084FC] bg-[#F0EAFF] text-[#7E22CE] shadow-[0_4px_12px_-4px_rgba(147,51,234,0.35)]'
                    : 'border-[#E9DDFC] bg-white text-[#3F3652] hover:border-[#C084FC] hover:text-[#9333EA]'
                }`}
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#EC4899] ring-2 ring-white" />
              </Link>
              <Link
                to="/chat"
                className="glow-button inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white sm:text-sm"
              >
                <MessageCircleHeart className="h-4 w-4" />
                <span className="hidden sm:inline">Chat</span>
              </Link>
            </div>
          </header>
        )}

        <main
          className={
            fullBleed
              ? 'w-full min-w-0 flex-1 p-0'
              : 'mx-auto w-full min-w-0 max-w-[1460px] flex-1 px-3 py-4 sm:px-5 lg:px-6'
          }
        >
          <PageTransition transitionKey={location.pathname}>
            {children}
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
