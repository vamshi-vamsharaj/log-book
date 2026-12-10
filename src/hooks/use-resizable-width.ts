"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseResizableWidthOptions {
  storageKey: string;
  defaultWidth: number;
  minWidth: number;
  maxWidth: number;
  /** Which edge the drag handle sits on relative to the panel ("left" for right sidebars, "right" for left sidebars) */
  side: "left" | "right";
}

export function useResizableWidth({
  storageKey,
  defaultWidth,
  minWidth,
  maxWidth,
  side,
}: UseResizableWidthOptions) {
  const [width, setWidth] = useState(defaultWidth);
  const [isResizing, setIsResizing] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  const dragStartRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored !== null) {
      const parsed = Number(stored);
      if (Number.isFinite(parsed)) {
        setWidth(Math.min(maxWidth, Math.max(minWidth, parsed)));
      }
    }
    setIsHydrated(true);
  }, [storageKey, minWidth, maxWidth]);

  useEffect(() => {
    if (isHydrated) {
      window.localStorage.setItem(storageKey, String(Math.round(width)));
    }
  }, [width, isHydrated, storageKey]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      dragStartRef.current = { startX: e.clientX, startWidth: width };
      setIsResizing(true);
    },
    [width],
  );

  const resetWidth = useCallback(() => {
    setWidth(defaultWidth);
  }, [defaultWidth]);

  useEffect(() => {
    if (!isResizing) return;

    const previousUserSelect = document.body.style.userSelect;
    const previousCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    function onPointerMove(e: PointerEvent) {
      const drag = dragStartRef.current;
      if (!drag) return;
      const delta = side === "right" ? e.clientX - drag.startX : drag.startX - e.clientX;
      const next = Math.min(maxWidth, Math.max(minWidth, drag.startWidth + delta));
      setWidth(next);
    }

    function onPointerUp() {
      dragStartRef.current = null;
      setIsResizing(false);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return () => {
      document.body.style.userSelect = previousUserSelect;
      document.body.style.cursor = previousCursor;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [isResizing, maxWidth, minWidth, side]);

  return {
    width,
    isResizing,
    handlePointerDown,
    resetWidth,
  };
}
