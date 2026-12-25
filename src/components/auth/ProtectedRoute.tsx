import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AmbientBackground } from '../ui/AmbientBackground';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center text-white">
        <AmbientBackground />
        <div className="glass-strong relative z-10 flex flex-col items-center gap-3 rounded-3xl px-8 py-7">
          <Loader2 className="h-7 w-7 animate-spin text-[#C084FC]" />
          <p className="text-sm font-medium text-[#E9D5FF]">Restoring your session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
