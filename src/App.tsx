import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { AuthProvider } from './context/AuthContext';
import { BondProvider } from './context/BondContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AmbientBackground } from './components/ui/AmbientBackground';

// Lazy-load all route pages for faster initial load & smaller chunks
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const SignupPage = lazy(() =>
  import('./pages/SignupPage').then((m) => ({ default: m.SignupPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const ChatPage = lazy(() =>
  import('./pages/ChatPage').then((m) => ({ default: m.ChatPage }))
);
const VoiceCallPage = lazy(() =>
  import('./pages/VoiceCallPage').then((m) => ({ default: m.VoiceCallPage }))
);
const MemoriesPage = lazy(() =>
  import('./pages/MemoriesPage').then((m) => ({ default: m.MemoriesPage }))
);
const PersonalityPage = lazy(() =>
  import('./pages/PersonalityPage').then((m) => ({ default: m.PersonalityPage }))
);
const ActivitiesPage = lazy(() =>
  import('./pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage }))
);
const DiaryPage = lazy(() =>
  import('./pages/DiaryPage').then((m) => ({ default: m.DiaryPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoader() {
  return (
    <div className="relative flex min-h-screen w-full items-center justify-center text-[#191329]">
      <AmbientBackground />
      <div className="glass-strong relative z-10 flex flex-col items-center gap-3 rounded-3xl px-8 py-7">
        <Loader2 className="h-7 w-7 animate-spin text-[#C084FC]" />
        <p className="text-xs font-medium text-[#6B21A8]">Loading Seorina AI...</p>
      </div>
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BondProvider>
          <BrowserRouter>
          <Suspense fallback={<RouteLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <ChatPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/voice"
              element={
                <ProtectedRoute>
                  <VoiceCallPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/memories"
              element={
                <ProtectedRoute>
                  <MemoriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/personality"
              element={
                <ProtectedRoute>
                  <PersonalityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/activities"
              element={
                <ProtectedRoute>
                  <ActivitiesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/diary"
              element={
                <ProtectedRoute>
                  <DiaryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
        </BondProvider>
    </AuthProvider>
    </MotionConfig>
  );
}

export default App;
