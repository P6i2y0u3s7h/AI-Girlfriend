import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
} from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { BrandLogo } from '../components/ui/BrandLogo';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { GoogleButton } from '../components/auth/GoogleButton';
import { useAuth } from '../context/AuthContext';

export function SignupPage() {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, user, isConfigured } = useAuth();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await signUp(email, password, username);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    setSuccessMsg(result.message ?? 'Account created successfully.');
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
          <div className="relative hidden flex-col justify-between border-r border-[#E9DDFC] bg-gradient-to-br from-[#FCE7F3]/80 via-[#FAF7FF] to-[#F0EAFF] p-9 md:col-span-5 md:flex">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#F472B6]/30 bg-[#FCE7F3] px-3 py-1 text-[11px] font-medium text-[#BE185D]">
                <Sparkles className="h-3 w-3" />
                Begin your sanctuary
              </div>
              <h1 className="mt-4 font-[var(--font-display)] text-3xl font-semibold italic leading-snug text-[#191329]">
                Create a quiet space designed for you.
              </h1>
              <ul className="mt-5 space-y-2.5 text-sm text-[#756C88]">
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C084FC]" />
                  Secured by Supabase Auth & RLS
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#F472B6]" />
                  Automatic profile creation on signup
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E879F9]" />
                  Google OAuth & password recovery
                </li>
              </ul>
            </div>

            <div className="mt-10 flex flex-col items-center rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF] p-5 text-center">
              <AishaAvatar size="lg" pulse />
              <p className="mt-3 text-sm font-semibold text-[#191329]">Seorina is waiting</p>
              <p className="mt-0.5 text-xs text-[#756C88]">Protected Sanctuary</p>
            </div>
          </div>

          {/* Right form column */}
          <div className="p-6 sm:p-9 md:col-span-7">
            <div className="mb-6">
              <h2 className="text-2xl font-bold tracking-tight text-[#191329]">
                Create your account
              </h2>
              <p className="mt-1 text-sm text-[#756C88]">
                Join Seorina AI with email or Google.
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

            {successMsg && (
              <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <GoogleButton
              onClick={handleGoogle}
              loading={googleLoading}
              disabled={submitting}
              label="Sign up with Google"
            />

            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#756C88]">
                or register with email
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="What should Seorina call you?"
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                  />
                </div>
              </div>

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
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="6+ chars"
                      className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-10 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-[#756C88] hover:text-[#9333EA]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none transition-colors focus:border-[#C084FC]/60 focus:ring-2 focus:ring-[#C084FC]/20"
                    />
                  </div>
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
                    Creating account...
                  </>
                ) : (
                  <>
                    Create Sanctuary
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-xs text-[#756C88]">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-[#F472B6] hover:text-[#BE185D]"
              >
                Log in
              </Link>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
