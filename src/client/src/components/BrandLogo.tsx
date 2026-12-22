import { CalendarCheck2 } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export function BrandLogo({ size = 'md', showText = true }: BrandLogoProps) {
  const box =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-11 w-11 rounded-2xl'
        : 'h-9 w-9 rounded-xl';
  const icon = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  const text = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex ${box} items-center justify-center bg-indigo-600 text-white shadow-sm shadow-indigo-600/30`}
      >
        <CalendarCheck2 className={icon} strokeWidth={2.2} />
      </span>
      {showText && (
        <span className={`${text} font-bold tracking-tight text-slate-900 dark:text-white`}>
          Room<span className="text-indigo-600 dark:text-indigo-400">Flow</span>
        </span>
      )}
    </div>
  );
}
