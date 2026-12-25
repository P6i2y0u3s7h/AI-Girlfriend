import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  User,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { GoogleButton } from '../components/auth/GoogleButton';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputBaseClass =
  'w-full rounded-full border border-[#DFD4F7] bg-[#FAF8FF]/90 py-2.5 text-sm text-[#191329] placeholder-[#7C748F] outline-none transition-all focus:border-[#9333EA] focus:bg-white focus:ring-4 focus:ring-[#C084FC]/20 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#FAF8FF_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#191329]';

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!password) {
    return { score: 0, label: '', barClass: 'bg-[#E9DDFC]', textClass: 'text-[#77718A]' };
  }
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Weak', barClass: 'bg-rose-400', textClass: 'text-rose-600' };
  }
  if (score === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-400', textClass: 'text-amber-600' };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-[#C084FC]', textClass: 'text-[#9333EA]' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-emerald-500', textClass: 'text-emerald-600' };
}

export function SignupPage() {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, user, isConfigured } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const submittingRef = useRef(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting || googleLoading) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    if (!agreedTerms) {
      setErrorMsg('Please agree to the Terms and Privacy Policy to continue.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await signUp(trimmedEmail, password, trimmedName);
      if (result.error) {
        setErrorMsg(result.error);
        return;
      }

      setSuccessMsg(
        result.message ??
          'Account created successfully! Please check your email if verification is enabled.'
      );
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
      <div className="mb-4 text-center">
        <h1 className="text-[1.55rem] font-extrabold tracking-tight text-[#191329]">
          Create Your Account <span aria-hidden="true">💜</span>
        </h1>
        <p className="mt-0.5 text-[13px] text-[#6B647F]">
          Start your journey with Seorina
        </p>
      </div>

      {!isConfigured && (
        <NoticeBanner
          title="Supabase Setup Required"
          message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable account registration."
          className="mb-4 text-xs"
        />
      )}

      <AnimatePresence mode="wait">
        {errorMsg && (
          <motion.div
            key="signup-error"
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
            key="signup-success"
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

      <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-4 h-[17px] w-[17px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="signup-name"
            aria-label="Full name"
            type="text"
            autoComplete="name"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className={`${inputBaseClass} pr-4 pl-11`}
          />
        </div>

        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 h-[17px] w-[17px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="signup-email"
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
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-[17px] w-[17px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="signup-password"
            aria-label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a password"
            className={`${inputBaseClass} pr-11 pl-11`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-4 -translate-y-1/2 text-[#5E5470] transition-colors hover:text-[#7C3AED]"
          >
            {showPassword ? (
              <EyeOff className="h-[17px] w-[17px]" />
            ) : (
              <Eye className="h-[17px] w-[17px]" />
            )}
          </button>
        </div>

        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-[17px] w-[17px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="signup-confirm"
            aria-label="Confirm password"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm your password"
            className={`${inputBaseClass} pr-11 pl-11`}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            className="absolute top-1/2 right-4 -translate-y-1/2 text-[#5E5470] transition-colors hover:text-[#7C3AED]"
          >
            {showConfirm ? (
              <EyeOff className="h-[17px] w-[17px]" />
            ) : (
              <Eye className="h-[17px] w-[17px]" />
            )}
          </button>
        </div>

        {/* Always-visible compact Password Strength meter matching reference */}
        <div className="flex items-center gap-3 px-1 pt-0.5">
          <div className="flex flex-1 gap-1.5">
            {[1, 2, 3, 4].map((step) => (
              <span
                key={step}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  password && step <= strength.score
                    ? strength.barClass
                    : 'bg-[#E9E4F4]'
                }`}
              />
            ))}
          </div>
          <span
            className={`shrink-0 text-[11px] font-medium ${
              password ? strength.textClass : 'text-[#5E5470]'
            }`}
          >
            {password ? strength.label : 'Password strength'}
          </span>
        </div>

        <label className="flex cursor-pointer items-center gap-2 px-1 pt-1 text-[12px] text-[#3F3652] select-none">
          <input
            type="checkbox"
            checked={agreedTerms}
            onChange={(e) => setAgreedTerms(e.target.checked)}
            className="h-4 w-4 shrink-0 rounded border-[#C084FC] accent-[#7C3AED]"
          />
          <span>
            I agree to the{' '}
            <Link
              to="/#terms"
              className="font-semibold text-[#6D28D9] underline underline-offset-2 hover:text-[#9333EA]"
            >
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link
              to="/#privacy"
              className="font-semibold text-[#6D28D9] underline underline-offset-2 hover:text-[#9333EA]"
            >
              Privacy Policy
            </Link>
          </span>
        </label>

        <motion.button
          type="submit"
          whileHover={{ scale: submitting || googleLoading ? 1 : 1.01 }}
          whileTap={{ scale: submitting || googleLoading ? 1 : 0.99 }}
          disabled={submitting || googleLoading}
          className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#A855F7] via-[#9333EA] to-[#7C3AED] px-5 py-3 text-[15px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(124,58,237,0.58)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </motion.button>
      </form>

      <div className="my-3.5 flex items-center gap-3">
        <span className="h-px flex-1 bg-[#E9DDFC]" />
        <span className="text-[11px] font-medium text-[#5E5470]">
          or continue with
        </span>
        <span className="h-px flex-1 bg-[#E9DDFC]" />
      </div>

      <GoogleButton
        onClick={handleGoogle}
        loading={googleLoading}
        disabled={submitting}
        label="Google"
      />

      <p className="mt-4 text-center text-[12.5px] text-[#3F3652]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-[#7C3AED] transition-colors hover:text-[#6D28D9]"
        >
          Log In
        </Link>
      </p>
    </AuthLayout>
  );
}
