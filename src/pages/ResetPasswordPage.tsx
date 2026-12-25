import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { AmbientBackground } from '../components/ui/AmbientBackground';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { updatePassword, user } = useAuth();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    const result = await updatePassword(password);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    setSuccessMsg(result.message ?? 'Password updated.');
    window.setTimeout(() => navigate('/dashboard', { replace: true }), 1400);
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
            Set a new password
          </h1>
          <p className="mt-2 text-sm text-[#756C88]">
            Choose a strong password for your Seorina AI account.
          </p>

          {!user && (
            <div className="mt-5 rounded-2xl border border-[#C084FC]/25 bg-[#F0EAFF] px-4 py-3 text-xs text-[#6B21A8]">
              Open this page from the password reset link sent to your email so your
              recovery session is active.
            </div>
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
                New password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-3 pr-11 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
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

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                Confirm new password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-3 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !user}
              className="glow-button inline-flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-white disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating password...
                </>
              ) : (
                'Update Password'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#756C88]">
            <Link to="/login" className="text-[#F472B6] hover:text-[#BE185D]">
              Return to Log in
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
