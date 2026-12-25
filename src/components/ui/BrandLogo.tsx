import { Link } from 'react-router-dom';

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
    size === 'lg' ? 'h-11 w-11' : size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize =
    size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group min-w-0">
      <div
        className={`relative flex shrink-0 items-center justify-center ${iconBox} transition-transform duration-300 group-hover:scale-108`}
      >
        <img
          src="/seorina-logo.png"
          alt="Seorina AI logo"
          className="h-full w-full object-contain drop-shadow-[0_3px_10px_rgba(147,51,234,0.35)]"
        />
      </div>
      {!collapsed && (
        <div className="flex flex-col min-w-0">
          <span
            className={`${textSize} truncate font-extrabold tracking-tight text-[#191329] leading-none`}
          >
            Seorina <span className="gradient-text-pink font-bold">AI</span>
          </span>
          {showTagline && (
            <span className="mt-1 truncate text-[10px] font-medium tracking-wide text-[#756C88]">
              Your Little World
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
