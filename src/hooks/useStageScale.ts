import { useLayoutEffect, useState } from 'react';
import type { RefObject } from 'react';

export function useStageScale(containerRef: RefObject<HTMLElement>): number {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const { width, height } = container.getBoundingClientRect();
      if (width > 0 && height > 0) {
        const next = Math.min(width / 1080, height / 900);
        setScale((current) => (Math.abs(current - next) > 0.0001 ? next : current));
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(container);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [containerRef]);
  return scale;
}
