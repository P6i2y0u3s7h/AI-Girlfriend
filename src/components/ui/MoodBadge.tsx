import type { MoodType } from '../../types';

const moodStyles: Record<MoodType, { label: string; classes: string }> = {
  affectionate: {
    label: 'Affectionate',
    classes: 'bg-[#F472B6]/15 text-[#FBCFE8] border-[#F472B6]/30',
  },
  calm: {
    label: 'Calm',
    classes: 'bg-[#C084FC]/15 text-[#E9D5FF] border-[#C084FC]/30',
  },
  playful: {
    label: 'Playful',
    classes: 'bg-[#E879F9]/15 text-[#F5D0FE] border-[#E879F9]/30',
  },
  thoughtful: {
    label: 'Thoughtful',
    classes: 'bg-[#A78BFA]/15 text-[#DDD6FE] border-[#A78BFA]/30',
  },
  dreamy: {
    label: 'Dreamy',
    classes: 'bg-[#818CF8]/15 text-[#C7D2FE] border-[#818CF8]/30',
  },
  excited: {
    label: 'Excited',
    classes: 'bg-[#FB7185]/15 text-[#FECDD3] border-[#FB7185]/30',
  },
};

export function MoodBadge({ mood }: { mood: MoodType }) {
  const style = moodStyles[mood];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style.classes}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {style.label}
    </span>
  );
}
