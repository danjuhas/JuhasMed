import type { HTMLAttributes, ReactNode } from 'react';
import type { SemanticColor } from '../../types';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  heroColor?: SemanticColor;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const HERO_CLASSES: Record<SemanticColor, string> = {
  emerald: 'bg-gradient-to-br from-emerald-900/45 via-slate-800 to-slate-800 border-emerald-500/30',
  rose: 'bg-gradient-to-br from-rose-900/45 via-slate-800 to-slate-800 border-rose-500/30',
  amber: 'bg-gradient-to-br from-amber-900/45 via-slate-800 to-slate-800 border-amber-500/30',
  sky: 'bg-gradient-to-br from-sky-900/45 via-slate-800 to-slate-800 border-sky-500/30',
  purple: 'bg-gradient-to-br from-purple-900/45 via-slate-800 to-slate-800 border-purple-500/30',
  slate: 'bg-slate-800 border-slate-700',
};

const PADDING_CLASSES = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export function Card({
  children,
  heroColor,
  padding = 'md',
  className = '',
  ...props
}: CardProps) {
  const surface = heroColor ? HERO_CLASSES[heroColor] : 'bg-slate-800 border-slate-700';

  return (
    <div
      className={`rounded-2xl border shadow-lg shadow-black/20 ${surface} ${PADDING_CLASSES[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
