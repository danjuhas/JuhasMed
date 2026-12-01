import { useEffect, useState } from 'react';

/**
 * Returns true when vertical scroll position exceeds the given threshold in pixels.
 */
export function useScrollThreshold(threshold: number = 240): boolean {
  const [isPastThreshold, setIsPastThreshold] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.scrollY > threshold;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleScroll = () => {
      setIsPastThreshold(window.scrollY > threshold);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [threshold]);

  return isPastThreshold;
}
