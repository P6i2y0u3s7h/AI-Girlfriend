import { useState } from 'react';
import { Check, RotateCcw, Sparkles } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout';
import { GlassCard } from '../components/ui/GlassCard';
import { AishaAvatar } from '../components/ui/AishaAvatar';
import { DEFAULT_PERSONALITY, VOICE_PRESETS } from '../data/mockData';
import { useLocalStorage } from '../hooks/useLocalStorage';
import type { PersonalityConfig } from '../types';

const archetypes: Array<{
  name: PersonalityConfig['archetype'];
  desc: string;
}> = [
  {
    name: 'Romantic Dreamer',
    desc: 'Warm, poetic, gentle phrasing with starry late-night energy.',
  },
  {
    name: 'Witty Bestie',
    desc: 'Quick humor, lighthearted teasing, and encouraging honesty.',
  },
  {
    name: 'Calm Confidante',
    desc: 'Grounded, reassuring listener ideal for quiet evening check-ins.',
  },
  {
    name: 'Playful Muse',
    desc: 'Creative sparks, curious prompts, and upbeat daydreaming.',
  },
];

const sliderFields: Array<{
  key: 'warmth' | 'playfulness' | 'empathy' | 'curiosity' | 'poeticTone';
  label: string;
  hint: string;
}> = [
  { key: 'warmth', label: 'Warmth', hint: 'How affectionate and cozy the tone feels' },
  { key: 'playfulness', label: 'Playfulness', hint: 'Humor, lightness, and gentle teasing' },
  { key: 'empathy', label: 'Empathy', hint: 'Depth of emotional awareness and listening' },
  { key: 'curiosity', label: 'Curiosity', hint: 'Follow-up questions and shared wonder' },
  { key: 'poeticTone', label: 'Poetic Tone', hint: 'Metaphorical vs. casual everyday language' },
];

export function PersonalityPage() {
  const [config, setConfig] = useLocalStorage<PersonalityConfig>(
    'aisha-personality',
    DEFAULT_PERSONALITY
  );
  const [savedToast, setSavedToast] = useState(false);

  const handleSave = () => {
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2400);
  };

  const handleReset = () => {
    setConfig(DEFAULT_PERSONALITY);
  };

  return (
    <AppLayout
      title="Personality Settings"
      subtitle="Shape Seorina’s vibe, tone, and conversational style (saved locally)"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Settings Controls */}
        <div className="space-y-6 lg:col-span-8">
          {/* Archetypes */}
          <GlassCard className="p-6">
            <h2 className="text-base font-semibold text-[#191329]">Core Archetype</h2>
            <p className="mt-1 text-xs text-[#756C88]">
              Choose the baseline personality preset for future AI backend prompts.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {archetypes.map((item) => {
                const active = config.archetype === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({ ...prev, archetype: item.name }))
                    }
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? 'border-[#C084FC]/55 bg-gradient-to-br from-[#C084FC]/20 to-[#F472B6]/10 shadow-[0_0_24px_-8px_rgba(192,132,252,0.45)]'
                        : 'border-[#E9DDFC] bg-white/80 hover:bg-white/90'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#191329]">
                        {item.name}
                      </span>
                      {active && <Check className="h-4 w-4 text-[#F472B6]" />}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#756C88]">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {/* Sliders */}
          <GlassCard className="p-6">
            <h2 className="text-base font-semibold text-[#191329]">Trait Balance</h2>
            <p className="mt-1 text-xs text-[#756C88]">
              Fine-tune how expressive each trait should be.
            </p>
            <div className="mt-6 space-y-5">
              {sliderFields.map(({ key, label, hint }) => {
                const value = config[key];
                return (
                  <div key={key}>
                    <div className="mb-2 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-[#191329]">{label}</p>
                        <p className="text-[11px] text-[#756C88]">{hint}</p>
                      </div>
                      <span className="rounded-full border border-[#C084FC]/25 bg-[#F0EAFF] px-2.5 py-0.5 font-mono text-xs text-[#6B21A8]">
                        {value}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={value}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          [key]: Number(e.target.value),
                        }))
                      }
                      className="aisha-slider"
                      style={{
                        background: `linear-gradient(to right, #C084FC 0%, #F472B6 ${value}%, rgba(255,255,255,0.1) ${value}%)`,
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </GlassCard>

          {/* Response & Voice */}
          <GlassCard className="p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#191329]">Response Length</h2>
              <div className="mt-3 grid grid-cols-1 gap-2 min-[360px]:grid-cols-3 sm:gap-2.5">
                {(['Concise', 'Balanced', 'Expressive'] as const).map((len) => {
                  const active = config.responseLength === len;
                  return (
                    <button
                      key={len}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, responseLength: len }))
                      }
                      className={`rounded-2xl border py-2.5 text-xs font-semibold transition-all ${
                        active
                          ? 'border-[#F472B6]/50 bg-[#FCE7F3] text-[#191329]'
                          : 'border-[#E9DDFC] bg-white/80 text-[#756C88] hover:text-[#9333EA]'
                      }`}
                    >
                      {len}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#191329]">
                Preferred Voice Preset
              </label>
              <select
                value={config.voicePreset}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, voicePreset: e.target.value }))
                }
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white px-4 py-3 text-sm text-[#191329] outline-none focus:border-[#C084FC]/60"
              >
                {VOICE_PRESETS.map((v) => (
                  <option key={v.id} value={v.name}>
                    {v.name} — {v.description}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#191329]">
                Personal Preferences & Boundaries
              </label>
              <textarea
                rows={3}
                value={config.boundariesNote}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, boundariesNote: e.target.value }))
                }
                className="w-full rounded-2xl border border-[#E9DDFC] bg-white/90 px-4 py-3 text-sm text-[#191329] placeholder-[#9B91AF] outline-none focus:border-[#C084FC]/60"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-full border border-[#E9DDFC] bg-[#F8F6FF] px-4 py-2.5 text-xs font-medium text-[#756C88] hover:text-[#9333EA]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="glow-button inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold text-white"
              >
                {savedToast ? (
                  <>
                    <Check className="h-4 w-4" />
                    Saved Locally
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Save Personality
                  </>
                )}
              </button>
            </div>
          </GlassCard>
        </div>

        {/* Right Sticky Summary Card */}
        <div className="lg:col-span-4">
          <GlassCard strong className="sticky top-24 p-6 text-center">
            <div className="flex justify-center">
              <AishaAvatar size="lg" pulse />
            </div>
            <h3 className="mt-5 text-lg font-bold text-[#191329]">{config.archetype}</h3>
            <p className="mt-1 text-xs text-[#F472B6]">{config.voicePreset} Voice</p>

            <div className="mt-6 space-y-3 rounded-2xl border border-[#E9DDFC] bg-[#F8F6FF]/85 p-4 text-left text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#756C88]">Warmth</span>
                <span className="font-semibold text-[#191329]">{config.warmth}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#756C88]">Empathy</span>
                <span className="font-semibold text-[#191329]">{config.empathy}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#756C88]">Playfulness</span>
                <span className="font-semibold text-[#191329]">{config.playfulness}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#756C88]">Response Style</span>
                <span className="font-semibold text-[#6B21A8]">
                  {config.responseLength}
                </span>
              </div>
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-[#756C88]">
              These preferences persist in localStorage and can be passed directly to{' '}
              <code className="text-[#C084FC]">aiService.sendMessage()</code> when your
              backend is connected.
            </p>
          </GlassCard>
        </div>
      </div>
    </AppLayout>
  );
}
