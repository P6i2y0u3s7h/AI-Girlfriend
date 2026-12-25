import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellOff,
  Cake,
  CalendarHeart,
  Check,
  Flame,
  Loader2,
  LogOut,
  MessageCircleHeart,
  Moon,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { useAuth } from '../context/AuthContext';
import { useBond } from '../context/BondContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { DEFAULT_PERSONALITY } from '../data/mockData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  ACTIVITY_XP_REWARDS,
  STREAK_MILESTONES,
  type BondActivityType,
} from '../services/bondService';
import { databaseService } from '../services/databaseService';
import { storageService } from '../services/storageService';
import type { PersonalityConfig } from '../types';
import {
  DEFAULT_GREETING_PREFS,
  getNotificationPermissionState,
  requestNotificationPermission,
  type GreetingFrequency,
  type GreetingPreferences,
} from '../services/greetingService';

type SettingsTab =
  | 'profile'
  | 'notifications'
  | 'personality'
  | 'bond'
  | 'appearance'
  | 'privacy';

const VALID_TABS: SettingsTab[] = [
  'profile',
  'notifications',
  'personality',
  'bond',
  'appearance',
  'privacy',
];

const TAB_ITEMS: Array<{
  id: SettingsTab;
  label: string;
  icon: typeof User;
}> = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'personality', label: 'Personality', icon: SlidersHorizontal },
  { id: 'bond', label: 'Bond & XP', icon: Trophy },
  { id: 'appearance', label: 'Appearance', icon: Moon },
  { id: 'privacy', label: 'Privacy', icon: Shield },
];

interface UIPreferences {
  dailyCheckIn: boolean;
  soundEffects: boolean;
  ambientGlow: boolean;
}

const initialPrefs: UIPreferences = {
  dailyCheckIn: true,
  soundEffects: true,
  ambientGlow: true,
};

function Toggle({
  enabled,
  onToggle,
  label,
  disabled = false,
}: {
  enabled: boolean;
  onToggle: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={enabled}
      aria-label={label}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9333EA]/40 disabled:cursor-not-allowed disabled:opacity-50 ${
        enabled
          ? 'border-[#C084FC]/60 bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#EC4899]'
          : 'border-[#E9DDFC] bg-[#EDE9FE]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

function normalizeGreetingPrefs(
  raw: Partial<GreetingPreferences> | null | undefined
): GreetingPreferences {
  return {
    ...DEFAULT_GREETING_PREFS,
    ...(raw ?? {}),
  };
}

function parseTab(param: string | null): SettingsTab {
  if (param && VALID_TABS.includes(param as SettingsTab)) {
    return param as SettingsTab;
  }
  return 'profile';
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, updateProfile, signOut } = useAuth();
  const { stats, progress, events, hasEarnedToday, source: bondSource } = useBond();

  const activeTab = parseTab(searchParams.get('tab'));

  const [username, setUsername] = useState(profile?.username ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [prefs, setPrefs] = useLocalStorage<UIPreferences>(
    'aisha-ui-prefs',
    initialPrefs
  );
  const [rawGreetingPrefs, setRawGreetingPrefs] = useLocalStorage<GreetingPreferences>(
    'aisha-greeting-prefs',
    DEFAULT_GREETING_PREFS
  );
  const greetingPrefs = normalizeGreetingPrefs(rawGreetingPrefs);
  const [personality, setPersonality] = useLocalStorage<PersonalityConfig>(
    'aisha-personality',
    DEFAULT_PERSONALITY
  );
  const matureModeEnabled = Boolean(personality.matureMode);
  const [ageModalOpen, setAgeModalOpen] = useState(false);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [matureSyncState, setMatureSyncState] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle');

  const [notifPermission, setNotifPermission] = useState(
    () => getNotificationPermissionState()
  );
  const [notifNotice, setNotifNotice] = useState<string | null>(null);
  const [notifSyncState, setNotifSyncState] = useState<'idle' | 'saving' | 'saved' | 'local'>('idle');
  const [cleared, setCleared] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  const selectTab = (tab: SettingsTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  // Load persisted notification preferences from Supabase when available
  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured || !user?.id) return;

    databaseService
      .getNotificationPreferences(user.id)
      .then((remote) => {
        if (!active || !remote) return;
        setRawGreetingPrefs((prev) => ({
          ...normalizeGreetingPrefs(prev),
          notifications_enabled: remote.notifications_enabled,
          greeting_frequency: remote.greeting_frequency,
          morning_greeting_enabled: remote.morning_greeting_enabled,
          night_greeting_enabled: remote.night_greeting_enabled,
          daily_checkin_enabled: remote.daily_checkin_enabled,
          love_notes_enabled: remote.love_notes_enabled,
          birthday_reminders_enabled: remote.birthday_reminders_enabled,
          birthday_date: remote.birthday_date,
        }));
      })
      .catch(() => {
        // Table or columns may not be migrated yet; localStorage remains source of truth.
      });

    databaseService
      .getMatureMode(user.id)
      .then((enabled) => {
        if (!active) return;
        setPersonality((prev) => ({ ...prev, matureMode: enabled }));
      })
      .catch(() => {
        // Column may not be migrated yet; localStorage remains source of truth.
      });

    return () => {
      active = false;
    };
  }, [user?.id, setRawGreetingPrefs, setPersonality]);

  const applyMatureMode = async (enabled: boolean) => {
    setPersonality((prev) => ({ ...prev, matureMode: enabled }));
    if (!isSupabaseConfigured || !user?.id) {
      setMatureSyncState('local');
      window.setTimeout(() => setMatureSyncState('idle'), 2400);
      return;
    }

    setMatureSyncState('saving');
    try {
      await databaseService.setMatureMode(user.id, enabled);
      setMatureSyncState('saved');
    } catch {
      setMatureSyncState('local');
    } finally {
      window.setTimeout(() => setMatureSyncState('idle'), 2400);
    }
  };

  const handleToggleMatureMode = () => {
    if (matureModeEnabled) {
      void applyMatureMode(false);
      return;
    }
    setAgeConfirmed(false);
    setAgeModalOpen(true);
  };

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, []);

  const persistGreetingPrefs = (next: GreetingPreferences) => {
    setRawGreetingPrefs(next);
    setPrefs((prev) => ({
      ...prev,
      dailyCheckIn: next.daily_checkin_enabled,
      soundEffects: next.sound_notifications_enabled,
    }));

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    if (!isSupabaseConfigured || !user?.id) {
      setNotifSyncState('local');
      syncTimerRef.current = window.setTimeout(() => setNotifSyncState('idle'), 2200);
      return;
    }

    setNotifSyncState('saving');
    databaseService
      .upsertNotificationPreferences({
        user_id: user.id,
        notifications_enabled: next.notifications_enabled,
        greeting_frequency: next.greeting_frequency,
        morning_greeting_enabled: next.morning_greeting_enabled,
        night_greeting_enabled: next.night_greeting_enabled,
        daily_checkin_enabled: next.daily_checkin_enabled,
        love_notes_enabled: next.love_notes_enabled,
        birthday_reminders_enabled: next.birthday_reminders_enabled,
        birthday_date: next.birthday_date,
      })
      .then(() => {
        setNotifSyncState('saved');
        syncTimerRef.current = window.setTimeout(() => setNotifSyncState('idle'), 2400);
      })
      .catch(() => {
        setNotifSyncState('local');
        syncTimerRef.current = window.setTimeout(() => setNotifSyncState('idle'), 2800);
      });
  };

  const updateGreetingField = <K extends keyof GreetingPreferences>(
    key: K,
    value: GreetingPreferences[K]
  ) => {
    persistGreetingPrefs({ ...greetingPrefs, [key]: value });
  };

  const handleToggleMasterNotifications = async () => {
    setNotifNotice(null);

    // Turning OFF never needs browser permission prompt
    if (greetingPrefs.notifications_enabled) {
      updateGreetingField('notifications_enabled', false);
      return;
    }

    // Turning ON: check browser permission first
    const current = getNotificationPermissionState();
    setNotifPermission(current);

    if (current === 'unsupported') {
      updateGreetingField('notifications_enabled', true);
      setNotifNotice(
        'Browser push notifications are not supported here, so your in-app notification preferences are saved instead.'
      );
      return;
    }

    if (current === 'denied') {
      updateGreetingField('notifications_enabled', false);
      setNotifNotice(
        'Notifications are blocked in your browser settings. Click the lock/tune icon in your address bar to allow notifications for this site.'
      );
      return;
    }

    if (current === 'default') {
      const result = await requestNotificationPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        updateGreetingField('notifications_enabled', true);
        setNotifNotice('Notifications enabled! You can customize each alert below.');
      } else if (result === 'denied') {
        updateGreetingField('notifications_enabled', false);
        setNotifNotice(
          'Browser permission was denied. Your preference remains off until you allow notifications in browser settings.'
        );
      } else {
        updateGreetingField('notifications_enabled', false);
      }
      return;
    }

    updateGreetingField('notifications_enabled', true);
  };

  const handleRequestNotifications = async () => {
    setNotifNotice(null);
    const result = await requestNotificationPermission();
    setNotifPermission(result);

    if (result === 'granted') {
      updateGreetingField('notifications_enabled', true);
      setNotifNotice('Browser notifications allowed! Seorina will respect your toggles below.');
    } else if (result === 'denied') {
      updateGreetingField('notifications_enabled', false);
      setNotifNotice(
        'Notifications are blocked in your browser. Please allow them from your browser site settings if you change your mind.'
      );
    } else if (result === 'unsupported') {
      setNotifNotice('This browser does not support desktop/push notifications.');
    }
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSavedMsg(null);

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (PNG, JPG, WebP, etc.).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('Avatar image must be 2 MB or smaller.');
      return;
    }

    if (!isSupabaseConfigured || !supabase || !user) {
      setErrorMsg('Configure Supabase in .env to upload avatars.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      const path = `${user.id}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { upsert: true, contentType: file.type });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(path);
      const publicUrl = urlData.publicUrl;
      setAvatarUrl(publicUrl);

      const res = await updateProfile({
        username,
        avatar_url: publicUrl,
      });

      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setSavedMsg('Avatar uploaded and saved to your profile!');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Upload failed. Make sure migration 008_avatar_storage.sql is applied.'
      );
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== 'DELETE') return;
    if (!isSupabaseConfigured || !supabase) {
      setDeleteError('Supabase is not configured.');
      return;
    }

    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Your session expired. Please sign in again.');
      }

      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL.trim().replace(/\/+$/, '');
      const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY.trim();

      const res = await fetch(`${supabaseUrl}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          apikey: anonKey,
        },
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `Delete request failed (${res.status}).`);
      }

      await signOut();
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Could not delete account. Deploy supabase/functions/delete-account.'
      );
    } finally {
      setDeletingAccount(false);
    }
  };

  useEffect(() => {
    setUsername(profile?.username ?? user?.email?.split('@')[0] ?? '');
    setAvatarUrl(profile?.avatar_url ?? '');
  }, [profile, user]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);
    setSaving(true);

    const result = await updateProfile({
      username,
      avatar_url: avatarUrl || null,
    });

    setSaving(false);
    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    setSavedMsg(result.message ?? 'Profile updated.');
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const handleClearLocalData = () => {
    storageService.remove('aisha-memories');
    storageService.remove('aisha-diary');
    storageService.remove('aisha-personality');
    storageService.remove('aisha-ui-prefs');
    setPrefs(initialPrefs);
    setCleared(true);
    window.setTimeout(() => setCleared(false), 2600);
  };

  const permissionBadge =
    notifPermission === 'granted'
      ? {
          label: 'Permission Allowed',
          className: 'border-emerald-300 bg-emerald-50 text-emerald-700',
        }
      : notifPermission === 'denied'
        ? {
            label: 'Blocked in Browser',
            className: 'border-rose-300 bg-rose-50 text-rose-700',
          }
        : notifPermission === 'unsupported'
          ? {
              label: 'Not Supported',
              className: 'border-[#E9DDFC] bg-[#F8F6FF] text-[#756C88]',
            }
          : {
              label: 'Not Requested',
              className: 'border-amber-200 bg-amber-50 text-amber-700',
            };

  return (
    <AppLayout
      title="Settings"
      subtitle="Manage your profile, notifications, preferences, and account security"
    >
      <div className="max-w-3xl space-y-5">
        {/* Responsive Tab Navigation */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex gap-1.5 overflow-x-auto rounded-2xl border border-[#E9DDFC] bg-white/85 p-1.5 shadow-[0_8px_24px_-16px_rgba(147,51,234,0.22)] backdrop-blur-xl"
        >
          {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => selectTab(id)}
                className={`relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  isActive
                    ? 'text-white'
                    : 'text-[#5E5470] hover:bg-[#F0EAFF]/70 hover:text-[#6B21A8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="settings-active-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#EC4899] shadow-[0_6px_16px_-6px_rgba(147,51,234,0.5)]"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {activeTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {/* Supabase Profile Management */}
              <GlassCard className="p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <User className="h-4 w-4 text-[#EC4899]" />
                    <h2 className="text-base font-semibold text-[#191329]">
                      Profile Details
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-3.5 py-1.5 text-xs font-medium text-[#6B21A8] transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Log out
                  </button>
                </div>

                {errorMsg && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {savedMsg && (
                  <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{savedMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={username || 'User avatar'}
                        className="h-14 w-14 rounded-full border border-[#C084FC]/40 object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E9DDFC] bg-gradient-to-br from-[#C084FC] to-[#EC4899] text-lg font-bold text-white uppercase">
                        {(username || user?.email || 'U').charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1 text-xs text-[#756C88]">
                      <p className="font-semibold text-[#191329]">
                        {profile?.email || user?.email}
                      </p>
                      {profile?.created_at && (
                        <p className="mt-0.5 text-[#756C88]">
                          Member since{' '}
                          {new Date(profile.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#C084FC]/35 bg-[#F0EAFF] px-3.5 py-2 text-xs font-medium text-[#6B21A8] transition-colors hover:bg-[#E9D5FF] disabled:opacity-60"
                    >
                      {uploadingAvatar ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-3.5 w-3.5" />
                          Upload Avatar
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                        Username
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Your display name"
                        className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                        Email (read-only)
                      </label>
                      <input
                        type="email"
                        disabled
                        value={profile?.email || user?.email || ''}
                        className="w-full cursor-not-allowed rounded-2xl border border-[#E9DDFC] bg-[#F0EAFF]/60 px-4 py-2.5 text-sm text-[#756C88] outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                        Avatar URL
                      </label>
                      <input
                        type="url"
                        value={avatarUrl}
                        onChange={(e) => setAvatarUrl(e.target.value)}
                        placeholder="https://example.com/your-avatar.jpg"
                        className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="glow-button inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        'Save Profile'
                      )}
                    </button>
                  </div>
                </form>
              </GlassCard>
            </motion.div>
          )}

          {activeTab === 'notifications' && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="space-y-5"
            >
              {/* Permission Status & Master Switch */}
              <GlassCard className="space-y-5 p-6 ring-1 ring-[#C084FC]/30">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9333EA]/15 to-[#EC4899]/15 text-[#9333EA]">
                      {greetingPrefs.notifications_enabled ? (
                        <Bell className="h-5 w-5" />
                      ) : (
                        <BellOff className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#191329]">
                        Notifications & Daily Greetings
                      </h2>
                      <p className="text-xs text-[#756C88]">
                        Strictly opt-in — Seorina only sends alerts you explicitly enable.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${permissionBadge.className}`}
                    >
                      {permissionBadge.label}
                    </span>

                    {notifSyncState === 'saving' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F0EAFF] px-2.5 py-1 text-[11px] font-medium text-[#7E22CE]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Saving
                      </span>
                    )}
                    {notifSyncState === 'saved' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                        <Check className="h-3 w-3" />
                        Synced
                      </span>
                    )}
                    {notifSyncState === 'local' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F0EAFF] px-2.5 py-1 text-[11px] font-medium text-[#7E22CE]">
                        <Check className="h-3 w-3" />
                        Saved on device
                      </span>
                    )}
                  </div>
                </div>

                {notifNotice && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-[#C084FC]/35 bg-[#F0EAFF]/75 px-4 py-3 text-xs text-[#581C87]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9333EA]" />
                    <span>{notifNotice}</span>
                  </div>
                )}

                {/* Master Enable/Disable Control */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E9DDFC] bg-gradient-to-r from-[#FAF7FF] via-white to-[#FDF2F8]/60 p-4">
                  <div>
                    <p className="text-sm font-semibold text-[#191329]">
                      Enable Notifications
                    </p>
                    <p className="text-xs text-[#756C88]">
                      Turn Seorina AI notifications on or off across your account.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {notifPermission === 'default' && (
                      <button
                        type="button"
                        onClick={handleRequestNotifications}
                        className="rounded-full border border-[#C084FC]/45 bg-[#F0EAFF] px-3.5 py-1.5 text-xs font-semibold text-[#6B21A8] transition-colors hover:bg-[#E9D5FF]"
                      >
                        Request Permission
                      </button>
                    )}
                    <Toggle
                      enabled={greetingPrefs.notifications_enabled}
                      onToggle={handleToggleMasterNotifications}
                      label="Enable notifications"
                    />
                  </div>
                </div>

                {/* Required Notification Controls */}
                <div className="space-y-3 border-t border-[#E9DDFC] pt-4">
                  <h3 className="text-xs font-semibold tracking-wide text-[#756C88] uppercase">
                    Alert Preferences
                  </h3>

                  {[
                    {
                      key: 'daily_greeting' as const,
                      icon: Sparkles,
                      title: 'Daily greeting notifications',
                      desc: 'Receive sweet morning and evening greetings from Seorina.',
                      enabled:
                        greetingPrefs.morning_greeting_enabled ||
                        greetingPrefs.night_greeting_enabled,
                      onToggle: () => {
                        const next = !(
                          greetingPrefs.morning_greeting_enabled ||
                          greetingPrefs.night_greeting_enabled
                        );
                        persistGreetingPrefs({
                          ...greetingPrefs,
                          morning_greeting_enabled: next,
                          night_greeting_enabled: next,
                        });
                      },
                    },
                    {
                      key: 'daily_checkin_enabled' as const,
                      icon: CalendarHeart,
                      title: 'Daily check-in reminders',
                      desc: 'Gentle reminders to pause and share how your day is going.',
                      enabled: greetingPrefs.daily_checkin_enabled,
                      onToggle: () =>
                        updateGreetingField(
                          'daily_checkin_enabled',
                          !greetingPrefs.daily_checkin_enabled
                        ),
                    },
                    {
                      key: 'activity_notifications_enabled' as const,
                      icon: Sparkles,
                      title: 'AI companion activity notifications',
                      desc: 'Updates for daily challenges, quizzes, and fun activities.',
                      enabled: greetingPrefs.activity_notifications_enabled,
                      onToggle: () =>
                        updateGreetingField(
                          'activity_notifications_enabled',
                          !greetingPrefs.activity_notifications_enabled
                        ),
                    },
                    {
                      key: 'new_message_notifications_enabled' as const,
                      icon: MessageCircleHeart,
                      title: 'New message notifications',
                      desc: 'Get notified when Seorina finishes replying while you step away.',
                      enabled: greetingPrefs.new_message_notifications_enabled,
                      onToggle: () =>
                        updateGreetingField(
                          'new_message_notifications_enabled',
                          !greetingPrefs.new_message_notifications_enabled
                        ),
                    },
                    {
                      key: 'sound_notifications_enabled' as const,
                      icon: Volume2,
                      title: 'Sound notifications',
                      desc: 'Play a soft chime for incoming alerts and replies.',
                      enabled: greetingPrefs.sound_notifications_enabled,
                      onToggle: () =>
                        updateGreetingField(
                          'sound_notifications_enabled',
                          !greetingPrefs.sound_notifications_enabled
                        ),
                    },
                  ].map(({ key, icon: Icon, title, desc, enabled, onToggle }) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-4 rounded-2xl border border-[#E9DDFC]/80 bg-white/80 px-4 py-3.5 transition-colors hover:border-[#C084FC]/50"
                    >
                      <div className="flex items-start gap-3">
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#9333EA]" />
                        <div>
                          <p className="text-sm font-medium text-[#191329]">{title}</p>
                          <p className="text-xs text-[#756C88]">{desc}</p>
                        </div>
                      </div>
                      <Toggle
                        enabled={enabled}
                        onToggle={onToggle}
                        label={title}
                      />
                    </div>
                  ))}
                </div>
              </GlassCard>

              {/* Schedule & Greeting Details */}
              <GlassCard className="space-y-5 p-6">
                <h3 className="text-sm font-semibold text-[#191329]">
                  Greeting Schedule & Specials
                </h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                      Greeting Frequency
                    </label>
                    <select
                      value={greetingPrefs.greeting_frequency}
                      onChange={(e) =>
                        updateGreetingField(
                          'greeting_frequency',
                          e.target.value as GreetingFrequency
                        )
                      }
                      className="w-full rounded-2xl border border-[#E9DDFC] bg-white px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]"
                    >
                      <option value="off">Off (in-app only)</option>
                      <option value="daily">Daily</option>
                      <option value="twice_daily">Twice daily (morning & night)</option>
                      <option value="weekly">Weekly</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#6B21A8]">
                      <Cake className="h-3.5 w-3.5 text-[#EC4899]" />
                      Your Birthday (optional reminder)
                    </label>
                    <input
                      type="date"
                      value={greetingPrefs.birthday_date ?? ''}
                      onChange={(e) =>
                        updateGreetingField('birthday_date', e.target.value || null)
                      }
                      className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]"
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-[#E9DDFC] pt-4">
                  {[
                    {
                      key: 'morning_greeting_enabled' as const,
                      title: 'Good morning messages',
                    },
                    {
                      key: 'night_greeting_enabled' as const,
                      title: 'Good night messages',
                    },
                    {
                      key: 'love_notes_enabled' as const,
                      title: 'Daily love notes',
                    },
                    {
                      key: 'birthday_reminders_enabled' as const,
                      title: 'Birthday reminders',
                    },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 text-sm text-[#581C87]"
                    >
                      <span>{item.title}</span>
                      <Toggle
                        enabled={greetingPrefs[item.key]}
                        onToggle={() =>
                          updateGreetingField(item.key, !greetingPrefs[item.key])
                        }
                        label={item.title}
                      />
                    </div>
                  ))}
                </div>
              </GlassCard>
            </motion.div>
          )}

          {activeTab === 'personality' && (
            <motion.div
              key="personality"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="space-y-5"
            >
              <GlassCard className="space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#EC4899]/18 to-[#9333EA]/18 text-[#EC4899]">
                      <Flame className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#191329]">
                        18+ Flirty Mode <span aria-hidden="true">🔥</span>
                      </h2>
                      <p className="mt-0.5 max-w-md text-xs leading-relaxed text-[#756C88]">
                        Allow Seorina to use a bolder, cheekier, flirtatious and romantic
                        adult conversational style (always consensual and respectful).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                        matureModeEnabled
                          ? 'border-[#EC4899]/40 bg-[#FCE7F3] text-[#BE185D]'
                          : 'border-[#E9DDFC] bg-[#F8F6FF] text-[#756C88]'
                      }`}
                    >
                      {matureModeEnabled ? 'Active (18+)' : 'Off (Default)'}
                    </span>

                    {matureSyncState === 'saving' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F0EAFF] px-2.5 py-1 text-[11px] font-medium text-[#7E22CE]">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Saving
                      </span>
                    )}
                    {matureSyncState === 'saved' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                        <Check className="h-3 w-3" />
                        Synced
                      </span>
                    )}
                    {matureSyncState === 'local' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F0EAFF] px-2.5 py-1 text-[11px] font-medium text-[#7E22CE]">
                        <Check className="h-3 w-3" />
                        Saved on device
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E9DDFC] bg-gradient-to-r from-[#FAF7FF] via-white to-[#FCE7F3]/50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-[#191329]">
                      Enable 18+ Flirty Mode 🔥
                    </p>
                    <p className="text-xs text-[#756C88]">
                      Verified server-side from your Supabase preferences. Applies to AI
                      Chat, Voice Calls, and new conversations. Turn off anytime.
                    </p>
                  </div>
                  <Toggle
                    enabled={matureModeEnabled}
                    onToggle={handleToggleMatureMode}
                    label="Enable 18+ Flirty Mode"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#E9DDFC] bg-white/80 p-4">
                    <p className="text-xs font-bold text-[#191329]">When OFF (Default)</p>
                    <ul className="mt-2 space-y-1 text-xs text-[#756C88]">
                      <li>• Cute, caring &amp; friendly tone</li>
                      <li>• Sweet, romantic &amp; playful personality</li>
                      <li>• No adult flirting</li>
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-[#EC4899]/25 bg-[#FDF2F8]/60 p-4">
                    <p className="text-xs font-bold text-[#BE185D]">When ON (18+)</p>
                    <ul className="mt-2 space-y-1 text-xs text-[#5E5470]">
                      <li>• Bold flirting &amp; cheeky teasing</li>
                      <li>• Sensual romantic compliments &amp; banter</li>
                      <li>• Warm, expressive female voice pacing</li>
                    </ul>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-[#E9DDFC] bg-[#FAF7FF] px-4 py-3 text-xs text-[#5E5470]">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#9333EA]" />
                  <span>
                    Disabled by default. Requires explicit 18+ confirmation before
                    activating, never enables automatically, and respects every request
                    to slow down or stop.
                  </span>
                </div>
              </GlassCard>
            </motion.div>
          )}

          {activeTab === 'bond' && (
            <motion.div
              key="bond"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="space-y-5"
            >
              {/* Bond Summary Stats */}
              <GlassCard className="space-y-5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Trophy className="h-4 w-4 text-[#9333EA]" />
                    <div>
                      <h2 className="text-base font-bold text-[#191329]">
                        Our Bond, Level & Streak
                      </h2>
                      <p className="text-xs text-[#756C88]">
                        Earn XP naturally once per calendar day for meaningful moments.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-3 py-1 text-[11px] font-medium text-[#6B21A8]">
                    {bondSource === 'supabase' ? 'Synced with Supabase' : 'Saved on device'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#E9DDFC] bg-gradient-to-br from-[#FAF7FF] to-white p-4">
                    <p className="text-[11px] font-semibold text-[#756C88]">
                      Current Level
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-[#191329]">
                      Level {progress.level}
                    </p>
                    <p className="text-xs font-medium text-[#9333EA]">{progress.title}</p>
                  </div>

                  <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 to-white p-4">
                    <p className="text-[11px] font-semibold text-[#756C88]">
                      Current Streak
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-lg font-extrabold text-[#191329]">
                      <Flame className="h-5 w-5 text-orange-500" />
                      {stats.current_streak} Days
                    </p>
                    <p className="text-xs font-medium text-amber-700">
                      Longest: {stats.longest_streak} days
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E9DDFC] bg-gradient-to-br from-[#FDF2F8]/70 to-white p-4">
                    <p className="text-[11px] font-semibold text-[#756C88]">
                      Total XP Earned
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-[#191329]">
                      {stats.total_xp.toLocaleString()} XP
                    </p>
                    <p className="text-xs font-medium text-[#756C88]">
                      {progress.xpToNextLevel.toLocaleString()} XP to Level {progress.level + 1}
                    </p>
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#5E5470]">
                    <span>
                      Progress to {progress.nextLevelTitle} (Level {progress.level + 1})
                    </span>
                    <span>
                      {progress.currentXpInLevel.toLocaleString()} /{' '}
                      {progress.requiredXpForLevel.toLocaleString()} XP
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDE9FE]">
                    <motion.div
                      initial={false}
                      animate={{ width: `${progress.progressPercent}%` }}
                      transition={{ duration: 0.65, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#EC4899]"
                    />
                  </div>
                </div>

                {/* Streak Milestones */}
                <div className="border-t border-[#E9DDFC] pt-4">
                  <h3 className="mb-2.5 text-xs font-semibold tracking-wide text-[#756C88] uppercase">
                    Streak Milestones
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {STREAK_MILESTONES.map((days) => {
                      const unlocked = stats.longest_streak >= days;
                      return (
                        <span
                          key={days}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                            unlocked
                              ? 'border-amber-300 bg-amber-50 text-amber-700'
                              : 'border-[#E9DDFC] bg-[#FAF7FF] text-[#9B91AF]'
                          }`}
                        >
                          <Flame className="h-3.5 w-3.5" />
                          {days} Days {unlocked ? '✓' : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </GlassCard>

              {/* Daily XP Rewards Checklist */}
              <GlassCard className="space-y-3 p-6">
                <h3 className="text-sm font-bold text-[#191329]">
                  Today’s XP Rewards
                </h3>
                <div className="space-y-2">
                  {(Object.keys(ACTIVITY_XP_REWARDS) as BondActivityType[]).map((key) => {
                    const item = ACTIVITY_XP_REWARDS[key];
                    const earned = hasEarnedToday(key);
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9DDFC]/80 bg-white/85 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#191329]">
                            {item.label}
                          </p>
                          <p className="text-xs text-[#756C88]">{item.description}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                            earned
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-[#F0EAFF] text-[#7E22CE]'
                          }`}
                        >
                          {earned ? `Earned +${item.xp}` : `+${item.xp} XP`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </GlassCard>

              {/* XP History Log */}
              <GlassCard className="space-y-3 p-6">
                <h3 className="text-sm font-bold text-[#191329]">XP History</h3>
                {events.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[#D8B4FE] bg-[#FAF7FF] px-4 py-5 text-center text-xs text-[#756C88]">
                    No XP earned yet. Complete a check-in, chat, or activity to start!
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {events.slice(0, 20).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E9DDFC]/70 bg-white/80 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#191329]">
                            {ACTIVITY_XP_REWARDS[ev.activity_type]?.label ?? ev.activity_type}
                          </p>
                          <p className="text-[11px] text-[#756C88]">{ev.activity_date}</p>
                        </div>
                        <span className="rounded-full bg-[#F3E8FF] px-2.5 py-1 font-bold text-[#7E22CE]">
                          +{ev.earned_xp} XP
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </GlassCard>
            </motion.div>
          )}

          {activeTab === 'appearance' && (
            <motion.div
              key="appearance"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <GlassCard className="space-y-5 p-6">
                <div className="flex items-center gap-2.5">
                  <Moon className="h-4 w-4 text-[#9333EA]" />
                  <h2 className="text-base font-semibold text-[#191329]">
                    Appearance & Experience
                  </h2>
                </div>

                <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
                  <div>
                    <p className="text-sm font-medium text-[#191329]">
                      Minimal White & Lavender
                    </p>
                    <p className="text-xs text-[#756C88]">
                      Calm lavender-white glass aesthetic (#F8F6FF).
                    </p>
                  </div>
                  <span className="rounded-full border border-[#C084FC]/35 bg-[#F0EAFF] px-3 py-1 text-xs font-medium text-[#6B21A8]">
                    Active
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
                  <div>
                    <p className="text-sm font-medium text-[#191329]">
                      Ambient Glow Effects
                    </p>
                    <p className="text-xs text-[#756C88]">
                      Soft pink-purple radial halos behind cards and avatars.
                    </p>
                  </div>
                  <Toggle
                    enabled={prefs.ambientGlow}
                    label="Ambient glow effects"
                    onToggle={() =>
                      setPrefs((prev) => ({
                        ...prev,
                        ambientGlow: !prev.ambientGlow,
                      }))
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
                  <div className="flex items-start gap-2.5">
                    <Bell className="mt-0.5 h-4 w-4 text-[#EC4899]" />
                    <div>
                      <p className="text-sm font-medium text-[#191329]">
                        Evening Check-In Reminder
                      </p>
                      <p className="text-xs text-[#756C88]">
                        Synced with your Daily Check-in notification setting.
                      </p>
                    </div>
                  </div>
                  <Toggle
                    enabled={greetingPrefs.daily_checkin_enabled}
                    label="Evening check-in reminder"
                    onToggle={() =>
                      updateGreetingField(
                        'daily_checkin_enabled',
                        !greetingPrefs.daily_checkin_enabled
                      )
                    }
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[#191329]">
                      Subtle Sound Effects
                    </p>
                    <p className="text-xs text-[#756C88]">
                      Synced with your Sound Notifications preference.
                    </p>
                  </div>
                  <Toggle
                    enabled={greetingPrefs.sound_notifications_enabled}
                    label="Subtle sound effects"
                    onToggle={() =>
                      updateGreetingField(
                        'sound_notifications_enabled',
                        !greetingPrefs.sound_notifications_enabled
                      )
                    }
                  />
                </div>
              </GlassCard>
            </motion.div>
          )}

          {activeTab === 'privacy' && (
            <motion.div
              key="privacy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              <GlassCard className="p-6">
                <div className="mb-3 flex items-center gap-2.5">
                  <Shield className="h-4 w-4 text-[#9333EA]" />
                  <h2 className="text-base font-semibold text-[#191329]">
                    Privacy & Local Data
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-[#756C88]">
                  Your profile row is protected by Supabase Row Level Security so only
                  your authenticated account can read or update it. Preview diary and
                  memory drafts stay in your browser’s localStorage.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleClearLocalData}
                    className="inline-flex items-center gap-2 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-5 py-2.5 text-xs font-semibold text-[#6B21A8] transition-colors hover:bg-[#F0EAFF]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Local Preview Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmText('');
                      setDeleteError(null);
                      setDeleteModalOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-300 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Delete Account
                  </button>
                  {cleared && (
                    <span className="text-xs text-[#6B21A8]">
                      Local preview storage cleared.
                    </span>
                  )}
                </div>
              </GlassCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 18+ Age Confirmation Modal for 18+ Flirty Mode */}
      <AnimatePresence>
        {ageModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAgeModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191329]/35 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong w-full max-w-md rounded-3xl border border-[#E9DDFC] p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#BE185D]">
                  <Flame className="h-5 w-5" />
                  <h2 className="text-lg font-bold text-[#191329]">
                    Age Confirmation (18+)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setAgeModalOpen(false)}
                  aria-label="Close confirmation"
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-[#F0EAFF] hover:text-[#9333EA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[#4B425B]">
                18+ Flirty Mode switches Seorina to a bolder, cheekier, flirtatious, and
                more romantic adult style (always consensual and respectful of your
                boundaries). Switching it OFF immediately restores her normal personality.
              </p>

              <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#E9DDFC] bg-[#FAF7FF] p-3.5 text-xs text-[#191329] select-none">
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C084FC] accent-[#9333EA]"
                />
                <span>
                  I confirm that I am <strong>18 years or older</strong> and want to
                  enable <strong>18+ Flirty Mode 🔥</strong>.
                </span>
              </label>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setAgeModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#756C88] hover:text-[#9333EA]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!ageConfirmed}
                  onClick={() => {
                    setAgeModalOpen(false);
                    void applyMatureMode(true);
                  }}
                  className="glow-button inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-45 disabled:shadow-none"
                >
                  Enable 18+ Flirty Mode
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Account Confirmation Modal */}
      <AnimatePresence>
        {deleteModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDeleteModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191329]/30 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong w-full max-w-md rounded-3xl border border-rose-300/60 p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                  <h2 className="text-lg font-bold text-[#191329]">Delete Account</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-[#F0EAFF] hover:text-[#9333EA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-[#4B425B]">
                This permanently deletes your Seorina AI account and cascades removal of
                your profile, conversations, messages, memories, mood history, diary
                entries, call history, and activity history. This action cannot be undone.
              </p>

              {deleteError && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                  Type <span className="font-bold text-rose-600">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-rose-400"
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-medium text-[#756C88] hover:text-[#9333EA]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmText.trim() !== 'DELETE' || deletingAccount}
                  onClick={handleDeleteAccount}
                  className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-45"
                >
                  {deletingAccount ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Permanently Delete'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
