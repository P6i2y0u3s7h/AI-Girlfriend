import { useEffect, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Flame,
  Gamepad2,
  Heart,
  HelpCircle,
  History,
  Loader2,
  Music,
  Scale,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { NoticeBanner } from '../components/ui/NoticeBanner';
import { TicTacToeGame } from '../components/activities/TicTacToeGame';
import { useAuth } from '../context/AuthContext';
import { aiService, type GrokMessageInput } from '../services/aiService';
import { databaseService } from '../services/databaseService';
import type { ActivityHistoryRow, ActivityKey } from '../types/database';

interface ActivityDef {
  key: ActivityKey;
  title: string;
  tagline: string;
  badge: string;
  icon: typeof Sparkles;
  gradient: string;
}

const ACTIVITIES: ActivityDef[] = [
  {
    key: 'truth_or_dare',
    title: 'Truth or Dare',
    tagline: 'Playful, cute PG-13 truths or sweet mini dares.',
    badge: 'Playful',
    icon: Flame,
    gradient: 'from-pink-500/25 via-purple-500/12 to-transparent',
  },
  {
    key: 'would_you_rather',
    title: 'Would You Rather',
    tagline: 'Fun dilemmas and cozy debates with Seorina.',
    badge: 'Choices',
    icon: Scale,
    gradient: 'from-purple-500/25 via-indigo-500/12 to-transparent',
  },
  {
    key: 'guess_the_song',
    title: 'Guess the Song',
    tagline: 'Decode emoji clues & hints for popular songs.',
    badge: 'Music',
    icon: Music,
    gradient: 'from-fuchsia-500/25 via-pink-500/12 to-transparent',
  },
  {
    key: 'daily_questions',
    title: 'Daily Questions',
    tagline: 'One thoughtful question to reflect on today.',
    badge: 'Reflection',
    icon: Sparkles,
    gradient: 'from-violet-500/25 via-purple-500/12 to-transparent',
  },
  {
    key: 'romantic_quiz',
    title: 'Romantic Quiz',
    tagline: 'Cute PG-13 vibe & chemistry quiz questions.',
    badge: 'Sweet',
    icon: Heart,
    gradient: 'from-rose-500/25 via-pink-500/12 to-transparent',
  },
  {
    key: 'riddles',
    title: 'Riddles',
    tagline: 'Clever brain teasers with hints & answers.',
    badge: 'Brainy',
    icon: HelpCircle,
    gradient: 'from-indigo-500/25 via-violet-500/12 to-transparent',
  },
  {
    key: 'storytelling',
    title: 'Storytelling',
    tagline: 'Co-write dreamy scenes one turn at a time.',
    badge: 'Creative',
    icon: BookOpen,
    gradient: 'from-purple-500/25 via-fuchsia-500/12 to-transparent',
  },
  {
    key: 'mini_games',
    title: 'Mini Games',
    tagline: 'Tic-Tac-Toe board + Grok word games.',
    badge: 'Games',
    icon: Gamepad2,
    gradient: 'from-pink-400/25 via-violet-500/12 to-transparent',
  },
  {
    key: 'daily_challenges',
    title: 'Daily Challenges',
    tagline: 'Kind, cozy mini-challenges you can complete.',
    badge: 'Goals',
    icon: Trophy,
    gradient: 'from-amber-400/20 via-pink-500/12 to-transparent',
  },
];

function buildActivityPrompt(
  key: ActivityKey,
  options: { todMode: 'Truth' | 'Dare'; storyGenre: string; miniGame: string }
): string {
  switch (key) {
    case 'truth_or_dare':
      return `Start a cute, PG-13 round of Truth or Dare. Give me one creative ${options.todMode} prompt right now. Keep it short and fun.`;
    case 'would_you_rather':
      return 'Give me one fun, interesting "Would You Rather" question clearly formatted with Option A and Option B.';
    case 'guess_the_song':
      return 'Give me a fun "Guess the Song" puzzle using 3-5 emojis and one short clue (do NOT reveal the song title yet). English or Bollywood songs are both great.';
    case 'daily_questions':
      return 'Ask me one warm, thoughtful Daily Question to help me reflect on my day or dreams. Keep it concise.';
    case 'romantic_quiz':
      return 'Ask me one cute, affectionate, PG-13 Romantic Quiz question with 3 fun choices (A, B, C) about cozy dates or vibes.';
    case 'riddles':
      return 'Give me one clever, fun riddle to solve (do NOT reveal the answer yet).';
    case 'storytelling':
      return `Start an interactive collaborative story in the "${options.storyGenre}" genre with a vivid 2-sentence opening, then invite me to write what happens next.`;
    case 'mini_games':
      return `Let's play a quick round of "${options.miniGame}". Give me the first turn or clue right away in 1-2 sentences.`;
    case 'daily_challenges':
      return 'Give me one positive, doable Daily Challenge (kindness, creativity, or quick self-care) I can finish in 5 minutes.';
  }
}

export function ActivitiesPage() {
  const { user, isConfigured } = useAuth();

  const [tab, setTab] = useState<'hub' | 'history'>('hub');
  const [active, setActive] = useState<ActivityDef | null>(null);
  const [history, setHistory] = useState<ActivityHistoryRow[]>([]);

  // Per-activity options
  const [todMode, setTodMode] = useState<'Truth' | 'Dare'>('Truth');
  const [storyGenre, setStoryGenre] = useState('Rainy Café');
  const [miniGame, setMiniGame] = useState('20 Questions');
  const [showTicTacToe, setShowTicTacToe] = useState(false);

  // Interactive session state
  const [turns, setTurns] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
  const [userInput, setUserInput] = useState('');
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isConfigured || !user) return;
    databaseService
      .listActivityHistory(30)
      .then(setHistory)
      .catch(() => {
        // Ignore if migration 006 hasn't been executed yet
      });
  }, [isConfigured, user]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const persistHistory = async (payload: {
    activity: ActivityDef;
    prompt: string;
    user_response?: string;
    ai_reply?: string;
    completed?: boolean;
  }) => {
    if (!isConfigured || !user) return;
    try {
      const saved = await databaseService.logActivity({
        user_id: user.id,
        activity_key: payload.activity.key,
        activity_title: payload.activity.title,
        prompt: payload.prompt,
        user_response: payload.user_response,
        ai_reply: payload.ai_reply,
        completed: payload.completed ?? false,
      });
      setHistory((prev) => [saved, ...prev]);
    } catch {
      // Ignore if migration 006 hasn't been run yet
    }
  };

  const runGrokTurn = async (
    activity: ActivityDef,
    messagesForApi: GrokMessageInput[],
    showUserBubbleText?: string,
    saveOptions?: { prompt: string; completed?: boolean }
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMsg(null);
    setSavedNotice(null);
    setGenerating(true);

    if (showUserBubbleText) {
      setTurns((prev) => [...prev, { role: 'user', text: showUserBubbleText }]);
    }

    let replyText = '';
    setTurns((prev) => [...prev, { role: 'assistant', text: '' }]);

    try {
      replyText = await aiService.streamChat({
        messages: messagesForApi,
        language: 'Auto',
        signal: controller.signal,
        onToken: (delta) => {
          setTurns((prev) => {
            const copy = [...prev];
            const last = copy[copy.length - 1];
            if (last && last.role === 'assistant') {
              copy[copy.length - 1] = { ...last, text: last.text + delta };
            }
            return copy;
          });
        },
      });

      if (saveOptions && replyText.trim()) {
        await persistHistory({
          activity,
          prompt: saveOptions.prompt,
          user_response: showUserBubbleText,
          ai_reply: replyText,
          completed: saveOptions.completed,
        });
      }
    } catch (err) {
      setTurns((prev) => prev.filter((t) => t.text.trim().length > 0));
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach Grok API. Deploy supabase/functions/chat first.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleOpenActivity = (def: ActivityDef) => {
    abortRef.current?.abort();
    setActive(def);
    setTurns([]);
    setUserInput('');
    setErrorMsg(null);
    setSavedNotice(null);
    setShowTicTacToe(false);
  };

  const handleGenerateNew = () => {
    if (!active || generating) return;
    setTurns([]);
    const prompt = buildActivityPrompt(active.key, {
      todMode,
      storyGenre,
      miniGame,
    });
    void runGrokTurn(active, [{ role: 'user', content: prompt }], undefined, {
      prompt,
    });
  };

  const handleSendAnswer = (e?: FormEvent, presetText?: string) => {
    e?.preventDefault();
    if (!active || generating) return;
    const text = (presetText ?? userInput).trim();
    if (!text) return;
    setUserInput('');

    const apiHistory: GrokMessageInput[] = [
      ...turns.map((t) => ({ role: t.role, content: t.text })),
      { role: 'user' as const, content: text },
    ].slice(-10);

    const lastAssistantPrompt =
      [...turns].reverse().find((t) => t.role === 'assistant')?.text ?? active.title;

    void runGrokTurn(active, apiHistory, text, {
      prompt: lastAssistantPrompt,
      completed: true,
    });
  };

  const handleMarkChallengeComplete = async () => {
    if (!active) return;
    const promptText =
      turns[turns.length - 1]?.text ?? 'Daily challenge completed!';
    await persistHistory({
      activity: active,
      prompt: promptText,
      user_response: 'Completed ✅',
      completed: true,
    });
    setSavedNotice('Challenge marked complete & saved to your history! 🎉');
  };

  return (
    <AppLayout
      title="Activities"
      subtitle="9 interactive games, quizzes & rituals powered by Groq API"
    >
      <div className="space-y-6">
        {!isConfigured && (
          <NoticeBanner
            title="Live Groq API Needed"
            message="Configure Supabase and deploy the chat Edge Function (GROQ_API_KEY + GROQ_MODEL) to generate dynamic activity prompts. Tic-Tac-Toe works right away!"
          />
        )}

        {/* Active Activity Interface */}
        {active ? (
          <GlassCard strong className="relative overflow-hidden p-6 sm:p-8">
            <div
              className={`pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-br ${active.gradient} blur-3xl`}
            />

            <div className="relative">
              {/* Header */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort();
                    setActive(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-medium text-[#E9D5FF] hover:bg-white/[0.1]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Activities
                </button>
                <div className="flex items-center gap-2.5">
                  <AishaAvatar
                    size="sm"
                    state={generating ? 'talking' : 'smiling'}
                  />
                  <span className="text-sm font-bold text-white">
                    {active.title}
                  </span>
                </div>
              </div>

              {/* Per-activity controls */}
              <div className="mb-5 flex flex-wrap items-center gap-2.5">
                {active.key === 'truth_or_dare' && (
                  <>
                    {(['Truth', 'Dare'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setTodMode(m)}
                        className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                          todMode === m
                            ? 'border-[#F472B6]/55 bg-[#F472B6]/20 text-white'
                            : 'border-white/10 bg-white/[0.04] text-[#B8ADC9]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </>
                )}

                {active.key === 'storytelling' && (
                  <select
                    value={storyGenre}
                    onChange={(e) => setStoryGenre(e.target.value)}
                    className="rounded-full border border-white/12 bg-[#171024] px-3.5 py-1.5 text-xs text-white outline-none"
                  >
                    <option>Rainy Café</option>
                    <option>Starlight Fantasy</option>
                    <option>College Rom-Com</option>
                    <option>Cozy Sci-Fi</option>
                  </select>
                )}

                {active.key === 'mini_games' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowTicTacToe(true)}
                      className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${
                        showTicTacToe
                          ? 'border-[#F472B6]/55 bg-[#F472B6]/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-[#B8ADC9]'
                      }`}
                    >
                      Play Tic-Tac-Toe
                    </button>
                    {['20 Questions', 'Word Association', 'Emoji Story'].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setShowTicTacToe(false);
                          setMiniGame(g);
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-medium ${
                          !showTicTacToe && miniGame === g
                            ? 'border-[#C084FC]/55 bg-[#C084FC]/20 text-white'
                            : 'border-white/10 bg-white/[0.04] text-[#B8ADC9]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </>
                )}

                {!showTicTacToe && (
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGenerateNew}
                    className="glow-button inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        {turns.length === 0 ? 'Start with Groq' : 'New Prompt'}
                      </>
                    )}
                  </button>
                )}

                {active.key === 'daily_challenges' && turns.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkChallengeComplete}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Completed
                  </button>
                )}
              </div>

              {errorMsg && (
                <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-500/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {savedNotice && (
                <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {/* Built-in Tic-Tac-Toe Board */}
              {showTicTacToe ? (
                <div className="rounded-3xl border border-white/[0.08] bg-[#0B0714]/50 p-6">
                  <TicTacToeGame
                    onFinish={(summary) => {
                      setSavedNotice(summary);
                      void persistHistory({
                        activity: active,
                        prompt: 'Tic-Tac-Toe Mini Game',
                        user_response: summary,
                        completed: true,
                      });
                    }}
                  />
                </div>
              ) : (
                <>
                  {/* Interactive Turn Thread */}
                  <div className="min-h-[220px] max-h-[400px] space-y-3 overflow-y-auto rounded-3xl border border-white/[0.08] bg-[#0B0714]/45 p-5">
                    {turns.length === 0 ? (
                      <div className="flex h-44 flex-col items-center justify-center text-center">
                        <p className="text-sm font-medium text-[#E9D5FF]">
                          {active.tagline}
                        </p>
                        <p className="mt-1.5 text-xs text-[#8C7EA6]">
                          Click “Start with Groq” to generate a fresh interactive prompt.
                        </p>
                      </div>
                    ) : (
                      turns.map((turn, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                            turn.role === 'user'
                              ? 'ml-auto bg-gradient-to-r from-[#C084FC] to-[#F472B6] text-white'
                              : 'border border-white/[0.08] bg-white/[0.06] text-[#F3ECFF]'
                          }`}
                        >
                          {turn.text || '…'}
                        </motion.div>
                      ))
                    )}
                  </div>

                  {/* Quick buttons for Would You Rather / Riddle Hint */}
                  {turns.length > 0 && !generating && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {active.key === 'would_you_rather' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSendAnswer(undefined, 'I choose Option A!')}
                            className="rounded-full border border-[#C084FC]/35 bg-[#C084FC]/15 px-4 py-1.5 text-xs font-medium text-[#E9D5FF] hover:bg-[#C084FC]/25"
                          >
                            Pick Option A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendAnswer(undefined, 'I choose Option B!')}
                            className="rounded-full border border-[#F472B6]/35 bg-[#F472B6]/15 px-4 py-1.5 text-xs font-medium text-[#FBCFE8] hover:bg-[#F472B6]/25"
                          >
                            Pick Option B
                          </button>
                        </>
                      )}
                      {(active.key === 'riddles' || active.key === 'guess_the_song') && (
                        <button
                          type="button"
                          onClick={() => handleSendAnswer(undefined, 'Give me a small hint please!')}
                          className="rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs text-[#E9D5FF] hover:bg-white/[0.1]"
                        >
                          Need a Hint
                        </button>
                      )}
                    </div>
                  )}

                  {/* User reply composer */}
                  <form onSubmit={handleSendAnswer} className="mt-4 flex items-center gap-2.5">
                    <input
                      type="text"
                      value={userInput}
                      onChange={(e) => setUserInput(e.target.value)}
                      disabled={generating}
                      placeholder={
                        active.key === 'storytelling'
                          ? 'Continue the story...'
                          : 'Type your answer or reply...'
                      }
                      className="flex-1 rounded-2xl border border-white/10 bg-[#171024]/85 px-4 py-3 text-sm text-white placeholder-[#8C7EA6] outline-none focus:border-[#C084FC]/60"
                    />
                    <button
                      type="submit"
                      disabled={generating || !userInput.trim()}
                      className="glow-button inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white disabled:opacity-45"
                      aria-label="Send response"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          </GlassCard>
        ) : (
          <>
            {/* Hub vs History Switcher */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTab('hub')}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                  tab === 'hub'
                    ? 'border-[#C084FC]/50 bg-[#C084FC]/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[#B8ADC9] hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-[#F472B6]" />
                All 9 Activities
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all ${
                  tab === 'history'
                    ? 'border-[#F472B6]/50 bg-[#F472B6]/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-[#B8ADC9] hover:text-white'
                }`}
              >
                <History className="h-3.5 w-3.5 text-[#C084FC]" />
                History ({history.length})
              </button>
            </div>

            {tab === 'hub' ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {ACTIVITIES.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <GlassCard
                      key={item.key}
                      hover
                      delay={idx * 0.04}
                      className="group relative flex flex-col justify-between overflow-hidden p-6"
                    >
                      <div
                        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${item.gradient} opacity-80`}
                      />
                      <div className="relative">
                        <div className="flex items-center justify-between">
                          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.08] text-white">
                            <Icon className="h-5 w-5" />
                          </div>
                          <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FBCFE8]">
                            {item.badge}
                          </span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold text-white">
                          {item.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#E9D5FF]/85">
                          {item.tagline}
                        </p>
                      </div>

                      <div className="relative mt-5 pt-4 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => handleOpenActivity(item)}
                          className="glow-button w-full rounded-full py-2.5 text-xs font-semibold text-white"
                        >
                          Play Now
                        </button>
                      </div>
                    </GlassCard>
                  );
                })}
              </div>
            ) : history.length === 0 ? (
              <GlassCard className="p-12 text-center">
                <History className="mx-auto h-10 w-10 text-[#C084FC]/60" />
                <h3 className="mt-4 text-base font-semibold text-white">
                  No activity history yet
                </h3>
                <p className="mt-1 text-sm text-[#B8ADC9]">
                  Play any activity and your sessions will be saved in Supabase.
                </p>
              </GlassCard>
            ) : (
              <div className="space-y-3">
                {history.map((row) => (
                  <GlassCard key={row.id} className="p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full border border-[#C084FC]/30 bg-[#C084FC]/15 px-3 py-0.5 text-xs font-semibold text-[#E9D5FF]">
                        {row.activity_title}
                      </span>
                      <span className="text-[11px] text-[#8C7EA6]">
                        {new Date(row.created_at).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs text-[#D8CBEB]">{row.prompt}</p>
                    {row.user_response && (
                      <p className="mt-1.5 text-xs text-[#FBCFE8]">
                        You: {row.user_response}
                      </p>
                    )}
                  </GlassCard>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </AppLayout>
  );
}
