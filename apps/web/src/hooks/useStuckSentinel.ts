import { useCallback, useRef, useState } from 'react';

/** The nearest ancestor that scrolls vertically, or null when the page itself does. */
function scrollParent(node: HTMLElement): HTMLElement | null {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}

/**
 * For a `position: sticky` bar: render the returned `sentinelRef` element
 * (1px, empty) directly above the bar, as the first thing in the scrolling
 * page, and `stuck` turns true once the page has scrolled it out of view, that
 * is, once content is sliding beneath the bar. Use it to show a border only
 * then.
 *
 * The observer's root is the scroll container, whose content box is where a
 * sticky `top-0` bar sticks. That makes this right at every width, with or
 * without the shell's fixed mobile header (which the container pads for).
 */
export function useStuckSentinel() {
  const [stuck, setStuck] = useState(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const sentinelRef = useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node || typeof IntersectionObserver !== 'function') return;

    observerRef.current = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
      root: scrollParent(node),
    });
    observerRef.current.observe(node);
  }, []);

  return { sentinelRef, stuck };
}
