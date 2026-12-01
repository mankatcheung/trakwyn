import { useCallback, useRef, useState } from 'react';

/** The fixed mobile header's height (`h-14`), which the page scrolls under. */
const MOBILE_HEADER_HEIGHT_PX = 56;

/**
 * For a `position: sticky` bar: render the returned `sentinelRef` element
 * (1px, empty) directly above the bar, and `stuck` turns true once the page
 * has scrolled it under the fixed mobile header, that is, once content is
 * sliding beneath the bar. Use it to show a border only then.
 */
export function useStuckSentinel(topOffsetPx: number = MOBILE_HEADER_HEIGHT_PX) {
  const [stuck, setStuck] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const sentinelRef = useCallback(
    (node: HTMLDivElement | null) => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      if (!node || typeof IntersectionObserver !== 'function') return;

      observerRef.current = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
        rootMargin: `-${topOffsetPx}px 0px 0px 0px`,
      });
      observerRef.current.observe(node);
    },
    [topOffsetPx],
  );

  return { sentinelRef, stuck };
}
