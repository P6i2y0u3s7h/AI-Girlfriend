import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { BrandLogo } from '../components/ui/BrandLogo';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { GoogleButton } from '../components/auth/GoogleButton';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signInWithGoogle, user, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/dashboard';

  useEffect(() => {
    if (user) {
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, redirectTo]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const result = await signIn(email, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    navigate(redirectTo, { replace: true });
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setErrorMsg(result.error);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center px-4 py-12 text-[#191329]">
      <AmbientBackground />

      <div className="relative z-10 w-full max-w-4xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandLogo to="/" />
          <Link
            to="/"
            className="text-xs font-medium text-[#756C88] transition-colors hover:text-[#9333EA] sm:text-sm"
          >
            ← Back home
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="glass-strong grid overflow-hidden rounded-[2rem] md:grid-cols-12"
        >
          {/* Left decorative column */}
          <div className="relative hidden flex-col justify-between border-r border-[#E9DDFC] bg-gradient-to-br from-[#F0EAFF] via-[#FAF7FF] to-[#FCE7F3] p-9 md:col-span-5 md:flex">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F472B6]">
                Welcome back
              </p>
              <h1 className="mt-3 font-[var(--font-display)] text-3xl font-semibold italic leading-snug text-[#191329]">
                Step back into your little world.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#756C88]">
                Sign in with your Supabase account to access your private dashboard, saved
                memories, and companion settings.
              </p>
            </div>

            <div className="mt-10 flex items-center gap-4 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-4">
              <AishaAvatar size="md" pulse />
              <div>
                <p className="text-sm font-semibold text-[#191329]">Seorina AI</p>
                <p className="text-xs text-[#5E5470]">
                  “Your AI Companion, Your Little World.”
                </p>
              </div>
            </div>
          </div>

          {/* Right form column */}
          <div className="p-6 sm:p-9 md:col-span-7">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-[#191329]">
                Log in to Seorina AI
              </h2>
              <p className="mt-1 text-sm text-[#756C88]">
                Access your protected companion sanctuary.
              </p>
            </div>

            {!isConfigured && (
              <NoticeBanner
                title="Supabase Setup Required"
                message="Copy .env.example to .env and add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. See SUPABASE_SETUP.md."
                className="mb-5 text-xs"
              />
            )}

            {errorMsg && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <GoogleButton
              onClick={handleGoogle}
              loading={googleLoading}
              disabled={submitting}
            />

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#756C88]">
                or with email
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-3 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#6B21A8]">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-[#C084FC] hover:text-[#F472B6]"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-3 pr-11 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3.5 -translate-y-1/2 text-[#756C88] hover:text-[#9333EA]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="glow-button mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-[#756C88]">
              New to Seorina AI?{' '}
              <Link
                to="/signup"
                className="font-semibold text-[#F472B6] hover:text-[#BE185D]"
              >
                Create an account
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
