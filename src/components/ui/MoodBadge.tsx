import type { MoodType } from '../../types';

const moodStyles: Record<MoodType, { label: string; classes: string }> = {
  affectionate: {
    label: 'Affectionate',
    classes: 'bg-[#FCE7F3] text-[#BE185D] border-[#FBCFE8]',
  },
  calm: {
    label: 'Calm',
    classes: 'bg-[#F0EAFF] text-[#7E22CE] border-[#E9DDFC]',
  },
  playful: {
    label: 'Playful',
    classes: 'bg-[#FAE8FF] text-[#A21CAF] border-[#F5D0FE]',
  },
  thoughtful: {
    label: 'Thoughtful',
    classes: 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]',
  },
  dreamy: {
    label: 'Dreamy',
    classes: 'bg-[#E0E7FF] text-[#4338CA] border-[#C7D2FE]',
  },
  excited: {
    label: 'Excited',
    classes: 'bg-[#FFE4E6] text-[#BE123C] border-[#FECDD3]',
  },
};

export function MoodBadge({ mood }: { mood: MoodType }) {
  const style = moodStyles[mood];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${style.classes}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {style.label}
    </span>
  );
}
