import { Info } from 'lucide-react';

interface NoticeBannerProps {
  title?: string;
  message: string;
  className?: string;
}

export function NoticeBanner({
  title = 'UI Preview Mode',
  message,
  className = '',
}: NoticeBannerProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border border-[#C084FC]/25 bg-[#C084FC]/10 px-4 py-3 text-sm text-[#E9D5FF] ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F472B6]" />
      <p className="leading-relaxed">
        <span className="font-semibold text-white">{title}: </span>
        <span className="text-[#D8CBEB]">{message}</span>
      </p>
    </div>
  );
}
