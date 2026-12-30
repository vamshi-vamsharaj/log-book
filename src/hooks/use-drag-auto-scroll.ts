"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Smoothly auto-scrolls an overflow container when dragging near its top or bottom edge,
 * allowing drag-and-drop across all visible and scrolled items/dates in view.
 */
export function useDragAutoScroll<T extends HTMLElement>() {
  const containerRef = useRef<T>(null);
  const velocityRef = useRef(0);
  const frameRef = useRef<number | null>(null);

  const stopAutoScroll = useCallback(() => {
    velocityRef.current = 0;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    const el = containerRef.current;
    if (!el || velocityRef.current === 0) {
      frameRef.current = null;
      return;
    }
    el.scrollTop += velocityRef.current;
    frameRef.current = requestAnimationFrame(tick);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const threshold = 64;
      const maxSpeed = 14;

      let velocity = 0;
      const distTop = e.clientY - rect.top;
      const distBottom = rect.bottom - e.clientY;

      if (distTop >= 0 && distTop < threshold) {
        velocity = -Math.ceil(((threshold - distTop) / threshold) * maxSpeed);
      } else if (distBottom >= 0 && distBottom < threshold) {
        velocity = Math.ceil(((threshold - distBottom) / threshold) * maxSpeed);
      }

      velocityRef.current = velocity;
      if (velocity !== 0 && frameRef.current === null) {
        frameRef.current = requestAnimationFrame(tick);
      } else if (velocity === 0) {
        stopAutoScroll();
      }
    },
    [stopAutoScroll, tick],
  );

  useEffect(() => {
    window.addEventListener("dragend", stopAutoScroll);
    window.addEventListener("drop", stopAutoScroll);
    return () => {
      window.removeEventListener("dragend", stopAutoScroll);
      window.removeEventListener("drop", stopAutoScroll);
      stopAutoScroll();
    };
  }, [stopAutoScroll]);

  return { containerRef, handleDragOver, stopAutoScroll };
}
