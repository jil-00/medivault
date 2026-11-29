import { useEffect, useRef, useState, useCallback } from 'react';

export const STAFF_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes per HIPAA/Security Rule

interface UseIdleTimerOptions {
  timeoutMs?: number;
  enabled?: boolean;
  onIdle: () => void;
}

export function useIdleTimer({
  timeoutMs = STAFF_IDLE_TIMEOUT_MS,
  enabled = true,
  onIdle,
}: UseIdleTimerOptions) {
  const [isIdle, setIsIdle] = useState(false);
  const [lastActiveTime, setLastActiveTime] = useState<number>(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = useCallback(() => {
    if (!enabled) return;

    setLastActiveTime(Date.now());
    setIsIdle(false);

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      setIsIdle(true);
      onIdle();
    }, timeoutMs);
  }, [enabled, timeoutMs, onIdle]);

  useEffect(() => {
    if (!enabled) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

    const handleActivity = () => {
      resetTimer();
    };

    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Start timer on initial mount
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
    };
  }, [enabled, resetTimer]);

  return {
    isIdle,
    lastActiveTime,
    resetTimer,
  };
}
