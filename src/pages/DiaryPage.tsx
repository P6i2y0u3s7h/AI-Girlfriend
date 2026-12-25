import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  BookHeart,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';
import { databaseService } from '../services/databaseService';
import {
  EMOTIONAL_MOODS,
  isEmotionalMood,
  MOOD_META,
  type EmotionalMood,
} from '../services/moodService';
import type { DiaryEntryRow } from '../types/database';

export function DiaryPage() {
  const { user, isConfigured } = useAuth();

  const [entries, setEntries] = useState<DiaryEntryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  // Composer modal state (Add & Edit)
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DiaryEntryRow | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mood, setMood] = useState<EmotionalMood>('calm' as EmotionalMood);
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isConfigured || !user) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);

    databaseService
      .listDiaryEntries()
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load diary entries.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isConfigured, user]);

  const openCreateModal = () => {
    setEditingEntry(null);
    setTitle('');
    setContent('');
    setMood('neutral');
    setTagsInput('');
    setComposerOpen(true);
  };

  const openEditModal = (entry: DiaryEntryRow) => {
    setEditingEntry(entry);
    setTitle(entry.title);
    setContent(entry.content);
    setMood(isEmotionalMood(entry.mood) ? entry.mood : 'neutral');
    setTagsInput(entry.tags.join(', '));
    setComposerOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (!user || !isConfigured) {
      setErrorMsg('Configure Supabase in .env to save private diary entries.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingEntry) {
        const updated = await databaseService.updateDiaryEntry(editingEntry.id, {
          title: title.trim(),
          content: content.trim(),
          mood,
          tags: tags.length ? tags : ['reflection'],
        });
        setEntries((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      } else {
        const created = await databaseService.createDiaryEntry({
          user_id: user.id,
          title: title.trim(),
          content: content.trim(),
          mood,
          tags: tags.length ? tags : ['reflection'],
        });
        setEntries((prev) => [created, ...prev]);
      }
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save diary entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await databaseService.deleteDiaryEntry(id);
      setEntries((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete diary entry.');
    }
  };

  const filtered = entries.filter((entry) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      entry.title.toLowerCase().includes(q) ||
      entry.content.toLowerCase().includes(q) ||
      entry.mood.toLowerCase().includes(q) ||
      entry.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  return (
    <AppLayout
      title="Private Diary"
      subtitle="User-only journal protected by Supabase Row Level Security"
    >
      <div className="space-y-6">
        {!isConfigured && (
          <NoticeBanner
            title="Supabase Setup Required"
            message="Configure .env and run migrations 001–002 to store private diary entries in Supabase."
          />
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <GlassCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, mood, text or tags..."
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C084FC]/25 bg-[#F0EAFF] px-3 py-1 text-[11px] font-medium text-[#6B21A8]">
                <Lock className="h-3 w-3 text-[#F472B6]" />
                Private · Only you
              </span>
              <button
                type="button"
                onClick={openCreateModal}
                className="glow-button inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                New Entry
              </button>
            </div>
          </div>
        </GlassCard>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-[#756C88]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#C084FC]" />
            Loading your private diary...
          </div>
        ) : filtered.length === 0 ? (
          <GlassCard className="p-12 text-center">
            <BookHeart className="mx-auto h-10 w-10 text-[#F472B6]/60" />
            <h3 className="mt-4 text-base font-semibold text-[#191329]">
              No diary entries found
            </h3>
            <p className="mt-1 text-sm text-[#756C88]">
              Write your first private reflection tonight.
            </p>
          </GlassCard>
        ) : (
          <div className="space-y-4">
            {filtered.map((entry, idx) => {
              const moodKey: EmotionalMood = isEmotionalMood(entry.mood)
                ? entry.mood
                : 'neutral';
              const meta = MOOD_META[moodKey];
              return (
                <GlassCard key={entry.id} hover delay={idx * 0.03} className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xs font-medium text-[#756C88]">
                          {new Date(entry.created_at).toLocaleDateString('en-US', {
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.colorClass}`}
                        >
                          <span>{meta.emoji}</span>
                          {meta.label}
                        </span>
                      </div>
                      <h3 className="mt-2.5 font-[var(--font-display)] text-xl font-semibold text-[#191329]">
                        {entry.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(entry)}
                        title="Edit entry"
                        className="rounded-xl p-2 text-[#756C88] transition-colors hover:bg-white/10 hover:text-[#9333EA]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(entry.id)}
                        title="Delete entry"
                        className="rounded-xl p-2 text-[#756C88] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#4B425B]">
                    {entry.content}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {entry.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-[#C084FC]/20 bg-[#F0EAFF] px-2.5 py-0.5 text-[11px] text-[#6B21A8]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {composerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setComposerOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191329]/25 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong w-full max-w-lg rounded-3xl p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#191329]">
                  {editingEntry ? 'Edit Diary Entry' : 'New Diary Entry'}
                </h2>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-white/10 hover:text-[#9333EA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Tonight’s headline..."
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Mood
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EMOTIONAL_MOODS.map((m) => {
                      const meta = MOOD_META[m];
                      const active = mood === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMood(m)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-all ${
                            active
                              ? 'border-[#F472B6]/55 bg-[#FCE7F3] text-[#191329]'
                              : 'border-[#E9DDFC] bg-[#F8F6FF] text-[#756C88]'
                          }`}
                        >
                          <span>{meta.emoji}</span>
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Reflection
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="How did today really feel?"
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-3 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="evening, gratitude, music"
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="rounded-full px-4 py-2 text-xs font-medium text-[#756C88] hover:text-[#9333EA]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="glow-button inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Saving...
                      </>
                    ) : editingEntry ? (
                      'Update Entry'
                    ) : (
                      'Save Entry'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppLayout>
  );
}
