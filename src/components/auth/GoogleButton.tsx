import { Loader2 } from 'lucide-react';

interface GoogleButtonProps {
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
  label?: string;
}

export function GoogleButton({
  onClick,
  loading = false,
  disabled = false,
  label = 'Continue with Google',
}: GoogleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="inline-flex w-full items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-medium text-white backdrop-blur-md transition-all hover:border-[#C084FC]/40 hover:bg-white/[0.11] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-[#E9D5FF]" />
      ) : (
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.3-2.04 3.01l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.42-.18-2.09H12z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.76 0 5.07-.91 6.76-2.46l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22z"
          />
          <path
            fill="#FBBC05"
            d="M6.28 13.74A6 6 0 0 1 5.96 12c0-.61.11-1.2.32-1.74V7.62H2.87A10 10 0 0 0 2 12c0 1.61.39 3.13 1.07 4.38l3.21-2.64z"
          />
          <path
            fill="#4285F4"
            d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.62l3.41 2.64c.81-2.41 3.06-4.21 5.72-4.21z"
          />
        </svg>
      )}
      <span>{label}</span>
    </button>
  );
}
