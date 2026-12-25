import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Brain,
  Loader2,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { useAuth } from '../context/AuthContext';
import { useBond } from '../context/BondContext';
import { databaseService } from '../services/databaseService';
import { containsSensitiveInfo } from '../services/memoryService';
import {
  MEMORY_CATEGORIES,
  type MemoryRow,
  type MemoryType,
} from '../types/database';

const importanceLabels: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Light',
  2: 'Low',
  3: 'Normal',
  4: 'High',
  5: 'Core',
};

export function MemoriesPage() {
  const { user, isConfigured } = useAuth();
  const { awardXp } = useBond();

  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [hasLoaded, setHasLoaded] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingEnabled, setTogglingEnabled] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<'All' | MemoryType>('All');
  const [query, setQuery] = useState('');

  // Modal state (used for both Add & Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryRow | null>(null);
  const [formType, setFormType] = useState<MemoryType>('Personal Information');
  const [formContent, setFormContent] = useState('');
  const [formImportance, setFormImportance] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fetchMemories = useCallback(async () => {
    if (!isConfigured || !user) return;
    setLoading(true);
    setLoadError(null);
    setErrorMsg(null);

    try {
      const [rows, prefs] = await Promise.all([
        databaseService.listMemories(),
        databaseService.getPreferences(user.id).catch((err) => {
          console.warn('Preferences lookup skipped:', err);
          return null;
        }),
      ]);
      setMemories(rows);
      setHasLoaded(true);
      if (prefs && typeof prefs.memory_enabled === 'boolean') {
        setMemoryEnabled(prefs.memory_enabled);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load memories.';
      setHasLoaded(false);
      setLoadError(msg);
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [isConfigured, user]);

  useEffect(() => {
    void fetchMemories();
  }, [fetchMemories]);

  const handleToggleMemoryEnabled = async () => {
    if (!user || !isConfigured) return;
    const next = !memoryEnabled;
    setTogglingEnabled(true);
    setErrorMsg(null);
    try {
      await databaseService.upsertPreferences({
        user_id: user.id,
        memory_enabled: next,
      });
      setMemoryEnabled(next);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not update memory setting. Make sure migration 004 is applied.'
      );
    } finally {
      setTogglingEnabled(false);
    }
  };

  const openAddModal = () => {
    setEditingMemory(null);
    setFormType('Personal Information');
    setFormContent('');
    setFormImportance(4);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (mem: MemoryRow) => {
    setEditingMemory(mem);
    setFormType(mem.memory_type);
    setFormContent(mem.memory_content);
    setFormImportance(mem.importance);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmed = formContent.trim();
    if (!trimmed) {
      setFormError('Please enter a memory note.');
      return;
    }

    if (containsSensitiveInfo(trimmed)) {
      setFormError(
        'For your security, passwords, API keys, tokens, OTPs, and card numbers cannot be saved as memories.'
      );
      return;
    }

    if (!user || !isConfigured) {
      setFormError('Configure Supabase in .env to save memories.');
      return;
    }

    setSaving(true);
    try {
      if (editingMemory) {
        const updated = await databaseService.updateMemory(editingMemory.id, {
          memory_type: formType,
          memory_content: trimmed,
          importance: formImportance,
        });
        setMemories((prev) =>
          prev.map((m) => (m.id === updated.id ? updated : m))
        );
      } else {
        const created = await databaseService.createMemory({
          user_id: user.id,
          memory_type: formType,
          memory_content: trimmed,
          importance: formImportance,
          is_pinned: false,
        });
        setMemories((prev) => [created, ...prev]);
        setHasLoaded(true);
        setLoadError(null);
        void awardXp('save_memory');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (mem: MemoryRow) => {
    setErrorMsg(null);
    try {
      const updated = await databaseService.updateMemory(mem.id, {
        is_pinned: !mem.is_pinned,
      });
      setMemories((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update pin.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await databaseService.deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete memory.');
    }
  };

  const filtered = memories
    .filter((m) => {
      const matchesCat =
        selectedCategory === 'All' || m.memory_type === selectedCategory;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        m.memory_content.toLowerCase().includes(q) ||
        m.memory_type.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    })
    .sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return Number(b.is_pinned) - Number(a.is_pinned);
      if (a.importance !== b.importance) return b.importance - a.importance;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const showRealCounts = hasLoaded && !loadError;
  const pinnedCount = memories.filter((m) => m.is_pinned).length;
  const coreCount = memories.filter((m) => m.importance >= 4).length;

  return (
    <AppLayout
      title="Memory Dashboard"
      subtitle="Control what Seorina remembers across conversations (backed by Supabase)"
    >
      <div className="space-y-6">
        {!isConfigured && (
          <NoticeBanner
            title="Supabase Setup Required"
            message="Configure .env and run migrations 001–004 to persist and retrieve long-term memories."
          />
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/35 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Top Stats + Master Memory Toggle */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-[#756C88]">Total Memories</p>
            <p className="mt-2 text-2xl font-bold text-[#191329]">
              {loading ? '…' : showRealCounts ? memories.length : '—'}
            </p>
          </GlassCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-[#756C88]">Pinned</p>
            <p className="mt-2 text-2xl font-bold gradient-text-pink">
              {loading ? '…' : showRealCounts ? pinnedCount : '—'}
            </p>
          </GlassCard>
          <GlassCard className="p-5">
            <p className="text-xs font-medium text-[#756C88]">High Importance</p>
            <p className="mt-2 text-2xl font-bold text-[#6B21A8]">
              {loading ? '…' : showRealCounts ? coreCount : '—'}
            </p>
          </GlassCard>
          <GlassCard className="flex items-center justify-between gap-3 p-5">
            <div>
              <p className="text-xs font-medium text-[#756C88]">Memory System</p>
              <p className="mt-1 text-sm font-semibold text-[#191329]">
                {memoryEnabled ? 'Active' : 'Disabled'}
              </p>
            </div>
            <button
              type="button"
              disabled={togglingEnabled || !isConfigured}
              onClick={handleToggleMemoryEnabled}
              aria-pressed={memoryEnabled}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50 ${
                memoryEnabled
                  ? 'border-[#F472B6]/50 bg-gradient-to-r from-[#C084FC] to-[#F472B6]'
                  : 'border-[#E9DDFC] bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  memoryEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </GlassCard>
        </div>

        {/* Search + Add + Category Filters */}
        <GlassCard className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#756C88]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search memories..."
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 py-2.5 pr-4 pl-10 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#756C88]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#C084FC]" />
                Passwords & API keys blocked
              </span>
              <button
                type="button"
                onClick={openAddModal}
                className="glow-button inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                Add Memory
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(['All', ...MEMORY_CATEGORIES] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'border-[#C084FC]/55 bg-[#C084FC]/20 text-[#191329]'
                      : 'border-[#E9DDFC] bg-white/80 text-[#756C88] hover:border-[#D8B4FE] hover:text-[#9333EA]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* Memories Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-[#756C88]">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#C084FC]" />
            Loading memories...
          </div>
        ) : loadError ? (
          <GlassCard className="border-rose-500/30 p-10 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
            <h3 className="mt-4 text-base font-semibold text-[#191329]">
              Could not load memories from Supabase
            </h3>
            <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-rose-700">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void fetchMemories()}
              className="glow-button mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Loading
            </button>
          </GlassCard>
        ) : filtered.length === 0 ? (
          <GlassCard className="p-12 text-center">
            <Brain className="mx-auto h-10 w-10 text-[#C084FC]/60" />
            <h3 className="mt-4 text-base font-semibold text-[#191329]">
              No memories saved here yet
            </h3>
            <p className="mt-1 text-sm text-[#756C88]">
              Chat with Seorina to extract suggested memories, or add one manually.
            </p>
          </GlassCard>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((mem, idx) => (
              <GlassCard
                key={mem.id}
                hover
                delay={idx * 0.03}
                className="flex flex-col justify-between p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full border border-[#C084FC]/25 bg-[#F0EAFF] px-2.5 py-0.5 text-[10px] font-semibold text-[#6B21A8]">
                      {mem.memory_type}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(mem)}
                        title={mem.is_pinned ? 'Unpin memory' : 'Pin memory'}
                        className={`rounded-lg p-1.5 transition-colors ${
                          mem.is_pinned
                            ? 'bg-[#FCE7F3] text-[#BE185D]'
                            : 'text-[#756C88] hover:bg-white/10 hover:text-[#9333EA]'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(mem)}
                        title="Edit memory"
                        className="rounded-lg p-1.5 text-[#756C88] transition-colors hover:bg-white/10 hover:text-[#9333EA]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(mem.id)}
                        title="Delete memory"
                        className="rounded-lg p-1.5 text-[#756C88] transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#191329]">
                    {mem.memory_content}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#E9DDFC] pt-3 text-[11px] text-[#756C88]">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-[#F472B6]" />
                    <span>
                      Importance: {mem.importance}/5 ({importanceLabels[mem.importance]})
                    </span>
                  </div>
                  <span>{new Date(mem.created_at).toLocaleDateString()}</span>
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Memory Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#191329]/25 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-strong w-full max-w-md rounded-3xl p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#191329]">
                  {editingMemory ? 'Edit Memory' : 'Add Memory'}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl p-1.5 text-[#756C88] hover:bg-white/10 hover:text-[#9333EA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {formError && (
                <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Category
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as MemoryType)}
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white px-4 py-2.5 text-sm text-[#191329] outline-none focus:border-[#C084FC]/60"
                  >
                    {MEMORY_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#6B21A8]">
                    Memory content
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={320}
                    value={formContent}
                    onChange={(e) => setFormContent(e.target.value)}
                    placeholder="e.g. User's name is Aryan."
                    className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-2.5 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#6B21A8]">
                    <span>Importance</span>
                    <span>
                      {formImportance}/5 ({importanceLabels[formImportance]})
                    </span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={formImportance}
                    onChange={(e) =>
                      setFormImportance(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)
                    }
                    className="aisha-slider"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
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
                    ) : editingMemory ? (
                      'Update Memory'
                    ) : (
                      'Save Memory'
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
