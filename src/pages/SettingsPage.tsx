import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Cake,
  Check,
  Loader2,
  LogOut,
  Moon,
  Shield,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { useAuth } from '../context/AuthContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { storageService } from '../services/storageService';
import {
  DEFAULT_GREETING_PREFS,
  getNotificationPermissionState,
  requestNotificationPermission,
  type GreetingFrequency,
  type GreetingPreferences,
} from '../services/greetingService';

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
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={enabled}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        enabled
          ? 'border-[#F472B6]/50 bg-gradient-to-r from-[#C084FC] to-[#F472B6]'
          : 'border-[#E9DDFC] bg-white/10'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          enabled ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsPage() {
  const navigate = useNavigate();
  const { user, profile, updateProfile, signOut } = useAuth();

  const [username, setUsername] = useState(profile?.username ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [prefs, setPrefs] = useLocalStorage<UIPreferences>(
    'aisha-ui-prefs',
    initialPrefs
  );
  const [greetingPrefs, setGreetingPrefs] = useLocalStorage<GreetingPreferences>(
    'aisha-greeting-prefs',
    DEFAULT_GREETING_PREFS
  );
  const [notifPermission, setNotifPermission] = useState(
    () => getNotificationPermissionState()
  );
  const [cleared, setCleared] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleRequestNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPermission(result);
    setGreetingPrefs((prev) => ({
      ...prev,
      notifications_enabled: result === 'granted',
    }));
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

  return (
    <AppLayout
      title="Settings"
      subtitle="Manage your Supabase profile, preferences, and account security"
    >
      <div className="max-w-3xl space-y-6">
        {/* Supabase Profile Management */}
        <GlassCard className="p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <User className="h-4 w-4 text-[#F472B6]" />
              <h2 className="text-base font-semibold text-[#191329]">Profile Details</h2>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-3.5 py-1.5 text-xs font-medium text-[#6B21A8] transition-colors hover:border-rose-500/40 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedMsg && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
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
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E9DDFC] bg-gradient-to-br from-[#C084FC]/30 to-[#F472B6]/30 text-lg font-bold text-white uppercase">
                  {(username || user?.email || 'U').charAt(0)}
                </div>
              )}
              <div className="flex-1 min-w-0 text-xs text-[#756C88]">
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C084FC]/35 bg-[#F0EAFF] px-3.5 py-2 text-xs font-medium text-[#6B21A8] transition-colors hover:bg-[#C084FC]/25 disabled:opacity-60"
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
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]/60"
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
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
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

        {/* Daily Greetings & Opt-In Notifications */}
        <GlassCard className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-[#F472B6]" />
              <div>
                <h2 className="text-base font-semibold text-[#191329]">
                  Daily Greetings & Notifications
                </h2>
                <p className="text-[11px] text-[#756C88]">
                  Strictly opt-in — Seorina never sends unsolicited notifications.
                </p>
              </div>
            </div>

            {notifPermission === 'granted' ? (
              <span className="rounded-full border border-emerald-400/35 bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700">
                Permission Granted
              </span>
            ) : notifPermission === 'unsupported' ? (
              <span className="rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-3 py-1 text-[11px] text-[#756C88]">
                Not Supported
              </span>
            ) : (
              <button
                type="button"
                onClick={handleRequestNotifications}
                className="rounded-full border border-[#C084FC]/35 bg-[#F0EAFF] px-3.5 py-1.5 text-xs font-medium text-[#6B21A8] hover:bg-[#C084FC]/25"
              >
                {notifPermission === 'denied' ? 'Blocked in Browser' : 'Allow Notifications'}
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                Greeting Frequency
              </label>
              <select
                value={greetingPrefs.greeting_frequency}
                onChange={(e) =>
                  setGreetingPrefs((prev) => ({
                    ...prev,
                    greeting_frequency: e.target.value as GreetingFrequency,
                  }))
                }
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]/60"
              >
                <option value="off">Off (in-app only)</option>
                <option value="daily">Daily</option>
                <option value="twice_daily">Twice daily (morning & night)</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#6B21A8]">
                <Cake className="h-3.5 w-3.5 text-[#F472B6]" />
                Your Birthday (optional reminder)
              </label>
              <input
                type="date"
                value={greetingPrefs.birthday_date ?? ''}
                onChange={(e) =>
                  setGreetingPrefs((prev) => ({
                    ...prev,
                    birthday_date: e.target.value || null,
                  }))
                }
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]/60"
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
                key: 'daily_checkin_enabled' as const,
                title: 'Daily check-ins',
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
                className="flex items-center justify-between gap-4 text-sm text-[#6B21A8]"
              >
                <span>{item.title}</span>
                <Toggle
                  enabled={greetingPrefs[item.key]}
                  onToggle={() =>
                    setGreetingPrefs((prev) => ({
                      ...prev,
                      [item.key]: !prev[item.key],
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Appearance & Notifications */}
        <GlassCard className="space-y-5 p-6">
          <div className="flex items-center gap-2.5">
            <Moon className="h-4 w-4 text-[#C084FC]" />
            <h2 className="text-base font-semibold text-[#191329]">
              Appearance & Experience
            </h2>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
            <div>
              <p className="text-sm font-medium text-[#191329]">Dark Glass Theme</p>
              <p className="text-xs text-[#756C88]">
                Default romantic violet palette (#0B0714).
              </p>
            </div>
            <span className="rounded-full border border-[#C084FC]/30 bg-[#F0EAFF] px-3 py-1 text-xs font-medium text-[#6B21A8]">
              Default
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
            <div>
              <p className="text-sm font-medium text-[#191329]">Ambient Glow Effects</p>
              <p className="text-xs text-[#756C88]">
                Soft pink-purple radial halos behind cards and avatars.
              </p>
            </div>
            <Toggle
              enabled={prefs.ambientGlow}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, ambientGlow: !prev.ambientGlow }))
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4 border-b border-[#E9DDFC] pb-4">
            <div className="flex items-start gap-2.5">
              <Bell className="mt-0.5 h-4 w-4 text-[#F472B6]" />
              <div>
                <p className="text-sm font-medium text-[#191329]">Evening Check-In Reminder</p>
                <p className="text-xs text-[#756C88]">
                  Preference flag for future notification integration.
                </p>
              </div>
            </div>
            <Toggle
              enabled={prefs.dailyCheckIn}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, dailyCheckIn: !prev.dailyCheckIn }))
              }
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#191329]">Subtle Sound Effects</p>
              <p className="text-xs text-[#756C88]">
                Preference toggle reserved for future audio feedback.
              </p>
            </div>
            <Toggle
              enabled={prefs.soundEffects}
              onToggle={() =>
                setPrefs((prev) => ({ ...prev, soundEffects: !prev.soundEffects }))
              }
            />
          </div>
        </GlassCard>

        {/* Privacy & Local Data */}
        <GlassCard className="p-6">
          <div className="mb-3 flex items-center gap-2.5">
            <Shield className="h-4 w-4 text-[#E879F9]" />
            <h2 className="text-base font-semibold text-[#191329]">Privacy & Local Data</h2>
          </div>
          <p className="text-xs leading-relaxed text-[#756C88]">
            Your profile row is protected by Supabase Row Level Security so only your
            authenticated account can read or update it. Preview diary and memory drafts
            stay in your browser’s localStorage.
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
              className="inline-flex items-center gap-2 rounded-full border border-rose-500/40 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-500/25"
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
      </div>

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
              className="glass-strong w-full max-w-md rounded-3xl border border-rose-500/30 p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                  <h2 className="text-lg font-bold text-[#191329]">Delete Account</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-white/10 hover:text-[#9333EA]"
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
                <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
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
                  className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-rose-400/60"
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
