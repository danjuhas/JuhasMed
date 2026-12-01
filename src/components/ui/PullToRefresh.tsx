import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: ReactNode;
}

const PULL_THRESHOLD = 64;

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const { t } = useTranslation();
  const startYRef = useRef<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (window.scrollY <= 0 && !isRefreshing) {
      startYRef.current = event.touches[0].clientY;
    }
  };

  const handleTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (startYRef.current === null || isRefreshing) return;
    const delta = event.touches[0].clientY - startYRef.current;
    if (delta > 0 && window.scrollY <= 0) {
      setPullDistance(Math.min(delta * 0.5, 88));
    }
  };

  const handleTouchEnd = async () => {
    if (startYRef.current === null) return;
    startYRef.current = null;

    if (pullDistance >= PULL_THRESHOLD) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        void handleTouchEnd();
      }}
      className="relative"
    >
      {(pullDistance > 12 || isRefreshing) && (
        <div
          className="flex items-center justify-center gap-2 overflow-hidden text-xs text-slate-400 transition-all"
          style={{ height: isRefreshing ? 40 : pullDistance }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-sky-400' : ''}`} />
          <span>{isRefreshing ? t('common.refreshing') : t('common.pullToRefresh')}</span>
        </div>
      )}
      {children}
    </div>
  );
}
