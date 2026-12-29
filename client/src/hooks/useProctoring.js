import { useCallback, useEffect, useRef, useState } from 'react';

export function useProctoring({ active = false, onViolation } = {}) {
  const [tabSwitches, setTabSwitches] = useState(0);
  const tabSwitchesRef = useRef(0);
  const onViolationRef = useRef(onViolation);
  onViolationRef.current = onViolation;
  const [isFullscreen, setIsFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const enterFullscreen = useCallback(async () => {
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked outside user gesture
    }
  }, []);

  const exitFullscreen = useCallback(async () => {
    try {
      if (document.exitFullscreen && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const resetTabSwitches = useCallback(() => {
    tabSwitchesRef.current = 0;
    setTabSwitches(0);
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    const handleVisibility = () => {
      if (document.hidden) {
        const next = tabSwitchesRef.current + 1;
        tabSwitchesRef.current = next;
        setTabSwitches(next);
        onViolationRef.current?.({ type: 'TAB_SWITCH', count: next });
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [active]);

  return {
    tabSwitches,
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    resetTabSwitches,
  };
}
