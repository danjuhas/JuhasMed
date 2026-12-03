import { useEffect, useState } from 'react';

function getScrollTop(): number {
  if (typeof window === 'undefined') return 0;
  return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
}

/**
 * Returns true when vertical scroll position exceeds the given threshold in pixels.
 */
export function useScrollThreshold(threshold: number = 240): boolean {
  const [isPastThreshold, setIsPastThreshold] = useState<boolean>(() => getScrollTop() > threshold);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleScroll = () => {
      setIsPastThreshold(getScrollTop() > threshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [threshold]);

  return isPastThreshold;
}
