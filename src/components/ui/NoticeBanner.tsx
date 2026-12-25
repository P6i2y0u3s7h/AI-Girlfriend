import { Info } from 'lucide-react';

interface NoticeBannerProps {
  title?: string;
  message: string;
  className?: string;
}

export function NoticeBanner({
  title = 'Info',
  message,
  className = '',
}: NoticeBannerProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border border-[#E9DDFC] bg-[#F0EAFF]/85 px-4 py-3 text-sm text-[#191329] ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9333EA]" />
      <p className="leading-relaxed">
        <span className="font-semibold text-[#191329]">{title}: </span>
        <span className="text-[#5E5470]">{message}</span>
      </p>
    </div>
  );
}
