import { useCallback, useEffect, useRef, useState } from 'react';

interface UseLongPressOptions {
  /** Hold duration in ms before triggering (default 1000ms = 1s) */
  threshold?: number;
  /** Max pointer movement in px before cancelling long press (default 20px) */
  moveTolerance?: number;
  /** Fired when held for >= threshold */
  onLongPress: () => void;
  /** Normal click fired on release if held < threshold */
  onClick?: (e: React.MouseEvent) => void;
  /** Whether long press is disabled */
  disabled?: boolean;
}

export function useLongPress({
  threshold = 1000,
  moveTolerance = 20,
  onLongPress,
  onClick,
  disabled = false,
}: UseLongPressOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const didLongPressRef = useRef(false);
  const [isPressing, setIsPressing] = useState(false);

  // Keep latest callbacks in refs so timers/handlers never close over stale state
  const onLongPressRef = useRef(onLongPress);
  onLongPressRef.current = onLongPress;

  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsPressing(false);
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (disabled) return;
      // Only left mouse button or touch/pen
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      clearTimer();
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      didLongPressRef.current = false;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      setIsPressing(true);

      timerRef.current = setTimeout(() => {
        didLongPressRef.current = true;
        setIsPressing(false);

        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(50);
          }
        } catch {
          // ignore
        }

        onLongPressRef.current();

        // Safety reset after 600ms in case the synthetic click event is swallowed or never fires
        resetTimerRef.current = setTimeout(() => {
          didLongPressRef.current = false;
        }, 600);
      }, threshold);
    },
    [disabled, threshold, clearTimer],
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!startPosRef.current || !timerRef.current) return;
      const dist = Math.hypot(e.clientX - startPosRef.current.x, e.clientY - startPosRef.current.y);
      if (dist > moveTolerance) {
        clearTimer();
      }
    },
    [moveTolerance, clearTimer],
  );

  const onPointerUp = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const onPointerCancel = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    if (didLongPressRef.current) {
      // Prevent opening or click actions immediately after long press release
      e.preventDefault();
      e.stopPropagation();
      didLongPressRef.current = false;
      return;
    }
    onClickRef.current?.(e);
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    if (didLongPressRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClick: handleClick,
    onContextMenu: handleContextMenu,
    isPressing,
  };
}
