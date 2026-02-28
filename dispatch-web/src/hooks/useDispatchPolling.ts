import { useEffect, useRef, useState, useCallback } from 'react';
import { getLastChanged } from '../api/dispatch';

interface UseDispatchPollingOptions {
  enabled: boolean; // 어드민만 true
  intervalMs?: number;
  onUpdate: () => void; // fetchData 콜백
}

export function useDispatchPolling({ enabled, intervalMs = 30000, onUpdate }: UseDispatchPollingOptions) {
  const [toast, setToast] = useState('');
  const [overdueToast, setOverdueToast] = useState('');
  const prevRef = useRef<{ lastUpdated: string; totalCount: number; overdueCount: number } | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // 미처리 토스트를 사용자가 dismiss한 시점의 건수 기억
  const dismissedOverdueRef = useRef<number | null>(null);

  const dismissOverdue = useCallback(() => {
    const current = prevRef.current?.overdueCount ?? 0;
    dismissedOverdueRef.current = current;
    setOverdueToast('');
  }, []);

  const poll = useCallback(async () => {
    if (document.hidden) return;
    try {
      const res = await getLastChanged();
      if (!res.success || !res.data) return;

      const { lastUpdated, totalCount, overdueCount } = res.data;
      const prev = prevRef.current;

      if (prev && (prev.lastUpdated !== lastUpdated || prev.totalCount !== totalCount)) {
        onUpdate();
        if (totalCount > prev.totalCount) {
          setToast('새로운 배차가 등록되었습니다');
        } else {
          setToast('배차 목록이 업데이트되었습니다');
        }
        setTimeout(() => setToast(''), 3000);
      }

      // 미처리 배차 경고: 건수가 변했을 때만 다시 표시
      if (overdueCount > 0) {
        const dismissed = dismissedOverdueRef.current;
        // dismiss한 적 없거나, 건수가 변했으면 다시 표시
        if (dismissed === null || overdueCount !== dismissed) {
          dismissedOverdueRef.current = null; // reset dismiss
          setOverdueToast(`미처리 배차 ${overdueCount}건이 30분 이상 경과했습니다`);
        }
      } else {
        dismissedOverdueRef.current = null;
        setOverdueToast('');
      }

      prevRef.current = { lastUpdated, totalCount, overdueCount };
    } catch {
      // 네트워크 오류 무시
    }
  }, [onUpdate]);

  useEffect(() => {
    if (!enabled) return;

    // 초기값 설정 + 미처리 경고 즉시 체크
    getLastChanged().then(res => {
      if (res.success && res.data) {
        prevRef.current = res.data;
        if (res.data.overdueCount > 0) {
          setOverdueToast(`미처리 배차 ${res.data.overdueCount}건이 30분 이상 경과했습니다`);
        }
      }
    }).catch(() => {});

    intervalRef.current = setInterval(poll, intervalMs);

    const handleVisibility = () => {
      if (!document.hidden && enabled) {
        poll();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, intervalMs, poll]);

  return { toast, overdueToast, dismissOverdue };
}
