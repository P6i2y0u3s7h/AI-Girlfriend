import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { GoogleButton } from '../components/auth/GoogleButton';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';

const REMEMBER_EMAIL_KEY = 'seorina-remembered-email';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputBaseClass =
  'w-full rounded-full border border-[#DFD4F7] bg-[#FAF8FF]/90 py-2.5 text-sm text-[#191329] placeholder-[#7C748F] outline-none transition-all focus:border-[#9333EA] focus:bg-white focus:ring-4 focus:ring-[#C084FC]/20 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#FAF8FF_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#191329]';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signInWithGoogle, user, isConfigured } = useAuth();

  const [email, setEmail] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const submittingRef = useRef(false);

  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/dashboard';

  useEffect(() => {
    if (user) {
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, redirectTo]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting || googleLoading) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await signIn(trimmedEmail, password);
      if (result.error) {
        setErrorMsg(result.error);
        return;
      }

      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_EMAIL_KEY, trimmedEmail);
        } else {
          window.localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors
      }

      setSuccessMsg('Welcome back! Redirecting to your dashboard...');
      window.setTimeout(() => {
        navigate(redirectTo, { replace: true });
      }, 250);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    if (submitting || googleLoading) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    if (result.error) {
      setErrorMsg(result.error);
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout>
      <div className="mb-6 text-center">
        <h1 className="text-[1.7rem] font-extrabold tracking-tight text-[#191329]">
          Welcome Back <span aria-hidden="true">💜</span>
        </h1>
        <p className="mt-1 text-sm text-[#6B647F]">
          Login to continue your journey with Seorina
        </p>
      </div>

      {!isConfigured && (
        <NoticeBanner
          title="Supabase Setup Required"
          message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable authentication."
          className="mb-4 text-xs"
        />
      )}

      <AnimatePresence mode="wait">
        {errorMsg && (
          <motion.div
            key="login-error"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
        {successMsg && (
          <motion.div
            key="login-success"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="login-email"
            aria-label="Email address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className={`${inputBaseClass} pr-4 pl-11`}
          />
        </div>

        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="login-password"
            aria-label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className={`${inputBaseClass} pr-11 pl-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-4 -translate-y-1/2 text-[#5E5470] transition-colors hover:text-[#7C3AED]"
          >
            {showPassword ? (
              <EyeOff className="h-[18px] w-[18px]" />
            ) : (
              <Eye className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 px-0.5 pt-1 text-[13px]">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#3F3652] select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-[#C084FC] accent-[#7C3AED]"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="font-semibold text-[#7C3AED] transition-colors hover:text-[#6D28D9]"
          >
            Forgot password?
          </Link>
        </div>

        <motion.button
          type="submit"
          whileHover={{ scale: submitting || googleLoading ? 1 : 1.01 }}
          whileTap={{ scale: submitting || googleLoading ? 1 : 0.99 }}
          disabled={submitting || googleLoading}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#9333EA] to-[#7C3AED] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(124,58,237,0.58)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Logging in...
            </>
          ) : (
            <>
              Log In
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>
      </form>

      <div className="mt-4">
        <GoogleButton
          onClick={handleGoogle}
          loading={googleLoading}
          disabled={submitting}
          label="Continue with Google"
        />
      </div>

      <div className="mt-5 border-t border-[#EFE8FD] pt-4 text-center text-[13px] text-[#5E5470]">
        New to Seorina AI?{' '}
        <Link
          to="/signup"
          className="font-semibold text-[#7C3AED] transition-colors hover:text-[#6D28D9]"
        >
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
}
