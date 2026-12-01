import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { SupportedLanguage } from '../types';
import { formatMonthYear } from '../utils/format';

export interface MonthPickerProps {
  year: number;
  month: number; // 0-indexed
  language?: SupportedLanguage;
  onChange: (year: number, month: number) => void;
}

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
};

export function MonthPicker({
  year,
  month,
  language = 'pt',
  onChange,
}: MonthPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [popoverYear, setPopoverYear] = useState(year);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPopoverYear(year);
  }, [year]);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const stepMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    onChange(next.getFullYear(), next.getMonth());
  };

  const monthLabels = Array.from({ length: 12 }, (_, idx) =>
    new Intl.DateTimeFormat(LOCALE_MAP[language], { month: 'short' })
      .format(new Date(popoverYear, idx, 1))
      .replace('.', '')
  );

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <div className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-800 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Previous month"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className="inline-flex items-center gap-2 rounded-lg px-3 py-1 text-xs sm:text-sm font-medium capitalize text-slate-100 transition-colors hover:bg-slate-700/70 cursor-pointer"
        >
          <Calendar className="h-3.5 w-3.5 text-sky-400" />
          <span className="tabular-nums">{formatMonthYear(year, month, language)}</span>
        </button>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Next month"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Select month and year"
          className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-slate-700 bg-slate-800 p-3 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPopoverYear((y) => y - 1)}
              aria-label="Previous year"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-slate-100 tabular-nums">{popoverYear}</span>
            <button
              type="button"
              onClick={() => setPopoverYear((y) => y + 1)}
              aria-label="Next year"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-slate-100 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {monthLabels.map((label, idx) => {
              const isSelected = popoverYear === year && idx === month;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onChange(popoverYear, idx);
                    setIsOpen(false);
                  }}
                  className={`rounded-xl px-2 py-2 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
