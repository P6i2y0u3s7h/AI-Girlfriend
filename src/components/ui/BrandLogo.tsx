import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';

interface BrandLogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({
  to = '/',
  size = 'md',
  showTagline = false,
}: BrandLogoProps) {
  const iconBox =
    size === 'lg' ? 'h-11 w-11 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-xl' : 'h-9 w-9 rounded-xl';
  const iconSize = size === 'lg' ? 'h-5 w-5' : size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]';
  const textSize = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  const content = (
    <div className="inline-flex items-center gap-3 group">
      <div
        className={`relative flex items-center justify-center ${iconBox} bg-gradient-to-br from-[#C084FC] via-[#A855F7] to-[#F472B6] shadow-lg shadow-[#C084FC]/30 transition-transform duration-300 group-hover:scale-105`}
      >
        <Sparkles className={`${iconSize} text-white`} />
        <div className="absolute inset-0 rounded-[inherit] bg-white/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="flex flex-col">
        <span className={`${textSize} font-bold tracking-tight text-white leading-none`}>
          Seorina <span className="gradient-text-pink font-semibold">AI</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-[11px] font-medium tracking-wide text-[#B8ADC9]">
            Your Little World
          </span>
        )}
      </div>
    </div>
  );

  return <Link to={to}>{content}</Link>;
}
