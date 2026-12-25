import { useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
} from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ForgotPasswordPage() {
  const { requestPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const result = await requestPasswordReset(trimmedEmail);
      if (result.error) {
        setErrorMsg(result.error);
        return;
      }

      setSuccessMsg(
        result.message ?? 'Password reset link sent! Please check your inbox.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#191329]">
          Reset Your Password
        </h1>
        <p className="mt-1.5 text-sm text-[#77718A]">
          Enter your email and we’ll send you a password reset link.
        </p>
      </div>

      {!isConfigured && (
        <NoticeBanner
          title="Supabase Setup Required"
          message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable password recovery emails."
          className="mb-5 text-xs"
        />
      )}

      <AnimatePresence mode="wait">
        {errorMsg && (
          <motion.div
            key="forgot-error"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
        {successMsg && (
          <motion.div
            key="forgot-success"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-[#5E5470]" />
          <input
            id="forgot-email"
            aria-label="Email address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            className="w-full rounded-2xl border border-[#DFD4F7] bg-[#FAF8FF]/90 py-3 pr-4 pl-11 text-sm text-[#191329] placeholder-[#7C748F] outline-none transition-all focus:border-[#9333EA] focus:bg-white focus:ring-4 focus:ring-[#C084FC]/20 [&:-webkit-autofill]:shadow-[0_0_0_1000px_#FAF8FF_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#191329]"
          />
        </div>

        <motion.button
          type="submit"
          whileHover={{ scale: submitting ? 1 : 1.01 }}
          whileTap={{ scale: submitting ? 1 : 0.99 }}
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#A855F7] via-[#9333EA] to-[#7C3AED] px-5 py-3.5 text-[15px] font-semibold text-white shadow-[0_12px_28px_-10px_rgba(124,58,237,0.58)] transition-all hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending link...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Send Reset Link
            </>
          )}
        </motion.button>
      </form>

      <Link
        to="/login"
        className="mt-6 inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[#77718A] transition-colors hover:text-[#9333EA]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Login
      </Link>
    </AuthLayout>
  );
}
