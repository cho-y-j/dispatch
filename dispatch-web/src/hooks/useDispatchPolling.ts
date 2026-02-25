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

      // 미처리 배차 경고
      if (overdueCount > 0) {
        const prevOverdue = prev?.overdueCount ?? 0;
        if (overdueCount > prevOverdue || (!prev)) {
          // 새로운 미처리 발생 또는 첫 로드 시
        }
        // 미처리 건이 있으면 항상 경고 표시
        setOverdueToast(`미처리 배차 ${overdueCount}건이 30분 이상 경과했습니다`);
        setTimeout(() => setOverdueToast(''), 5000);
      } else if (prev && prev.overdueCount > 0 && overdueCount === 0) {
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
          setTimeout(() => setOverdueToast(''), 5000);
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

  return { toast, overdueToast };
}
