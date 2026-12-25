import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { BrandLogo } from '../components/ui/BrandLogo';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';

export function ForgotPasswordPage() {
  const { requestPasswordReset, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    const result = await requestPasswordReset(email);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    setSuccessMsg(result.message ?? 'Password reset link sent.');
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center px-4 py-12 text-[#191329]">
      <AmbientBackground />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 flex items-center justify-center">
          <BrandLogo to="/" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-strong rounded-[2rem] p-7 sm:p-8"
        >
          <h1 className="text-2xl font-bold tracking-tight text-[#191329]">
            Forgot your password?
          </h1>
          <p className="mt-2 text-sm text-[#756C88]">
            Enter your account email and we’ll send a secure link to reset your password.
          </p>

          {!isConfigured && (
            <NoticeBanner
              title="Supabase Setup Required"
              message="Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable password recovery emails."
              className="mt-5 text-xs"
            />
          )}

          {errorMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-3 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="glow-button inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-60"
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
            </button>
          </form>

          <Link
            to="/login"
            className="mt-6 inline-flex w-full items-center justify-center gap-1.5 text-xs font-medium text-[#756C88] hover:text-[#9333EA]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Log in
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
