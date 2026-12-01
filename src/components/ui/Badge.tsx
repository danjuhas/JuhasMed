import type { ReactNode } from 'react';
import type { SemanticColor } from '../../types';

export interface BadgeProps {
  children: ReactNode;
  color?: SemanticColor;
  className?: string;
}

const COLOR_CLASSES: Record<SemanticColor, string> = {
  emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  sky: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  purple: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  slate: 'bg-slate-700/70 text-slate-300 border-slate-600',
};

export function Badge({ children, color = 'slate', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${COLOR_CLASSES[color]} ${className}`}
    >
      {children}
    </span>
  );
}
