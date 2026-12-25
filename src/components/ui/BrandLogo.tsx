import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  collapsed?: boolean;
}

export function BrandLogo({
  to = '/',
  size = 'md',
  showTagline = false,
  collapsed = false,
}: BrandLogoProps) {
  const iconBox =
    size === 'lg' ? 'h-11 w-11 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'lg' ? 'h-5 w-5' : size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <Link to={to} className="inline-flex items-center gap-3 group min-w-0">
      <div
        className={`relative flex shrink-0 items-center justify-center ${iconBox} bg-gradient-to-br from-[#9333EA] via-[#A855F7] to-[#EC4899] shadow-md shadow-[#9333EA]/25 transition-transform duration-300 group-hover:scale-105`}
      >
        <Sparkles className={`${iconSize} text-white`} />
      </div>
      {!collapsed && (
        <div className="flex flex-col min-w-0">
          <span className={`${textSize} truncate font-bold tracking-tight text-[#191329] leading-none`}>
            Seorina <span className="gradient-text-pink font-semibold">AI</span>
          </span>
          {showTagline && (
            <span className="mt-1 truncate text-[11px] font-medium tracking-wide text-[#756C88]">
              Your Little World
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
