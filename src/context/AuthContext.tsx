import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { ProfileRecord } from '../types';

interface AuthActionResult {
  error: string | null;
  message?: string;
}

interface UpdateProfileInput {
  username: string;
  avatar_url: string | null;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ProfileRecord | null;
  loading: boolean;
  isConfigured: boolean;
  signUp: (email: string, password: string, username: string) => Promise<AuthActionResult>;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  updateProfile: (input: UpdateProfileInput) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const NOT_CONFIGURED_MSG =
  'Supabase is not configured yet. Copy .env.example to .env and add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

function formatAuthError(err: unknown): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return err.message;
  }
  return 'Unexpected authentication error. Please try again.';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const fetchProfile = useCallback(async (currentUser: User | null) => {
    if (!supabase || !currentUser) {
      setProfile(null);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, email, avatar_url, created_at, updated_at')
      .eq('id', currentUser.id)
      .maybeSingle();

    if (error) {
      console.error('Failed to load user profile:', error.message);
      return;
    }

    if (data) {
      setProfile(data as ProfileRecord);
    } else {
      setProfile({
        id: currentUser.id,
        username:
          (currentUser.user_metadata?.username as string | undefined) ??
          (currentUser.user_metadata?.full_name as string | undefined) ??
          currentUser.email?.split('@')[0] ??
          null,
        email: currentUser.email ?? '',
        avatar_url: (currentUser.user_metadata?.avatar_url as string | undefined) ?? null,
        created_at: currentUser.created_at,
        updated_at: currentUser.updated_at ?? currentUser.created_at,
      });
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!mounted) return;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        return fetchProfile(initialSession?.user ?? null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      void fetchProfile(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signUp = useCallback(
    async (email: string, password: string, username: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: NOT_CONFIGURED_MSG };

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { username: username.trim() },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });

      if (error) return { error: formatAuthError(error) };

      if (data.session) {
        return { error: null, message: 'Account created! Redirecting to your sanctuary...' };
      }

      return {
        error: null,
        message: 'Check your email to confirm your account before signing in.',
      };
    },
    []
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: NOT_CONFIGURED_MSG };

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) return { error: formatAuthError(error) };
      return { error: null };
    },
    []
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });

    if (error) return { error: formatAuthError(error) };
    return { error: null };
  }, []);

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) return { error: NOT_CONFIGURED_MSG };

    const { error } = await supabase.auth.signOut();
    if (error) return { error: formatAuthError(error) };

    setProfile(null);
    return { error: null };
  }, []);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: NOT_CONFIGURED_MSG };

      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) return { error: formatAuthError(error) };

      return {
        error: null,
        message: 'If an account matches that email, a password reset link has been sent.',
      };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase) return { error: NOT_CONFIGURED_MSG };

      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { error: formatAuthError(error) };

      return {
        error: null,
        message: 'Your password has been updated successfully.',
      };
    },
    []
  );

  const updateProfile = useCallback(
    async (input: UpdateProfileInput): Promise<AuthActionResult> => {
      if (!supabase) return { error: NOT_CONFIGURED_MSG };
      if (!user) return { error: 'You must be signed in to update your profile.' };

      const payload = {
        id: user.id,
        email: user.email ?? '',
        username: input.username.trim() || null,
        avatar_url: input.avatar_url?.trim() || null,
      };

      const { data, error } = await supabase
        .from('profiles')
        .upsert(payload, { onConflict: 'id' })
        .select('id, username, email, avatar_url, created_at, updated_at')
        .single();

      if (error) return { error: formatAuthError(error) };

      setProfile(data as ProfileRecord);
      return { error: null, message: 'Profile saved to Supabase.' };
    },
    [user]
  );

  const refreshProfile = useCallback(async () => {
    await fetchProfile(user);
  }, [fetchProfile, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        signUp,
        signIn,
        signInWithGoogle,
        signOut,
        requestPasswordReset,
        updatePassword,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
