import { useState, type ReactNode } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookHeart,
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
import { PLACEHOLDER_COMPANION } from '../../data/mockData';
import { useAuth } from '../../context/AuthContext';

interface AppLayoutProps {
  children: ReactNode;
  title: string;
  subtitle?: string;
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

export function AppLayout({ children, title, subtitle }: AppLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();

  const displayName =
    profile?.username || user?.email?.split('@')[0] || 'Member';
  const displayEmail = profile?.email || user?.email || '';

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="flex items-center justify-between px-2 pt-1 pb-6">
          <BrandLogo to="/dashboard" showTagline />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#B8ADC9] hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Companion mini card */}
        <div className="mb-6 rounded-2xl border border-[#C084FC]/20 bg-gradient-to-br from-[#C084FC]/12 to-[#F472B6]/8 p-3.5">
          <div className="flex items-center gap-3">
            <AishaAvatar size="sm" showStatus />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {PLACEHOLDER_COMPANION.name}
              </p>
              <p className="truncate text-[11px] text-[#E9D5FF]/80">
                {PLACEHOLDER_COMPANION.statusLabel}
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-[#B8ADC9]">
            <span>Level {PLACEHOLDER_COMPANION.relationshipLevel}</span>
            <span className="text-[#F472B6] font-medium">
              {PLACEHOLDER_COMPANION.streakDays} day streak
            </span>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          {navItems.map(({ to, label, icon: Icon }) => {
            const isActive = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={`group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'text-white'
                    : 'text-[#B8ADC9] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-sidebar-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-2xl border border-[#C084FC]/30 bg-gradient-to-r from-[#C084FC]/20 via-[#A855F7]/15 to-[#F472B6]/15 shadow-[0_0_24px_-6px_rgba(192,132,252,0.4)]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-[18px] w-[18px] transition-colors ${
                    isActive
                      ? 'text-[#F472B6]'
                      : 'text-[#8C7EA6] group-hover:text-[#C084FC]'
                  }`}
                />
                <span className="relative z-10">{label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom user footer */}
      <div className="mt-6 border-t border-white/[0.07] pt-4">
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] p-3">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="h-9 w-9 shrink-0 rounded-full border border-white/15 object-cover"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-[#C084FC]/30 to-[#F472B6]/30 text-sm font-bold text-white uppercase">
              {displayName.charAt(0)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-[#8C7EA6]">
              {displayEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log out"
            aria-label="Log out"
            className="rounded-xl p-1.5 text-[#8C7EA6] transition-colors hover:bg-rose-500/15 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen w-full text-white">
      <AmbientBackground />

      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/[0.07] bg-[#171024]/75 backdrop-blur-2xl lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-white/10 bg-[#171024]/95 backdrop-blur-2xl lg:hidden"
            >
              {renderSidebarContent()}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-18 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#0B0714]/65 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-white sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-xs text-[#B8ADC9] sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#C084FC]/25 bg-[#C084FC]/10 px-3 py-1 text-xs font-medium text-[#E9D5FF] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F472B6]" />
              Preview UI
            </span>
            <Link
              to="/chat"
              className="glow-button inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white sm:px-4 sm:text-sm"
            >
              <MessageCircleHeart className="h-4 w-4" />
              <span className="hidden sm:inline">Chat</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
