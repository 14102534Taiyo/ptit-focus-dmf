import { useCallback, useRef, useState } from "react";

/**
 * Width of an element in pixels, kept current as the window changes. SVG charts use it as their
 * viewBox width so they fill any screen without stretching or enlarging their text.
 */
export function useElementWidth(fallback: number) {
  const [width, setWidth] = useState(fallback);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    if (!node) return;
    observer.current = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setWidth(Math.round(entry.contentRect.width));
    });
    observer.current.observe(node);
  }, []);
  return [ref, width] as const;
}
