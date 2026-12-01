import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useStuckSentinel } from '#/hooks/useStuckSentinel';

class FakeIntersectionObserver implements IntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  readonly scrollMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  readonly rootMargin = '';
  readonly root: Element | Document | null;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.callback = callback;
    this.root = options?.root ?? null;
    FakeIntersectionObserver.instances.push(this);
  }

  trigger(isIntersecting: boolean) {
    this.callback([{ isIntersecting } as IntersectionObserverEntry], this);
  }
}

let originalIntersectionObserver: typeof IntersectionObserver;

describe('useStuckSentinel', () => {
  beforeEach(() => {
    FakeIntersectionObserver.instances = [];
    originalIntersectionObserver = window.IntersectionObserver;
    window.IntersectionObserver =
      FakeIntersectionObserver as unknown as typeof IntersectionObserver;
  });

  afterEach(() => {
    window.IntersectionObserver = originalIntersectionObserver;
  });

  it('starts not stuck and observes the sentinel within its scroll container', () => {
    const scroller = document.createElement('main');
    scroller.style.overflowY = 'auto';
    const sentinel = document.createElement('div');
    scroller.appendChild(sentinel);
    document.body.appendChild(scroller);
    const { result } = renderHook(() => useStuckSentinel());

    act(() => result.current.sentinelRef(sentinel));

    expect(result.current.stuck).toBe(false);
    expect(FakeIntersectionObserver.instances).toHaveLength(1);
    // The scroller's content box excludes the padding the shell leaves for the
    // fixed mobile header, so one observer is right at every width.
    expect(FakeIntersectionObserver.instances[0].root).toBe(scroller);
    expect(FakeIntersectionObserver.instances[0].observe).toHaveBeenCalledWith(sentinel);
    scroller.remove();
  });

  it('falls back to the viewport when nothing above the sentinel scrolls', () => {
    const { result } = renderHook(() => useStuckSentinel());

    act(() => result.current.sentinelRef(document.createElement('div')));

    expect(FakeIntersectionObserver.instances[0].root).toBeNull();
  });

  it('is stuck while the sentinel is out of view and clears when it returns', () => {
    const { result } = renderHook(() => useStuckSentinel());
    act(() => result.current.sentinelRef(document.createElement('div')));
    const observer = FakeIntersectionObserver.instances[0];

    act(() => observer.trigger(false));
    expect(result.current.stuck).toBe(true);

    act(() => observer.trigger(true));
    expect(result.current.stuck).toBe(false);
  });

  it('disconnects the observer when the sentinel unmounts', () => {
    const { result } = renderHook(() => useStuckSentinel());
    act(() => result.current.sentinelRef(document.createElement('div')));
    const observer = FakeIntersectionObserver.instances[0];

    act(() => result.current.sentinelRef(null));

    expect(observer.disconnect).toHaveBeenCalled();
  });

  it('stays not stuck where IntersectionObserver is missing', () => {
    // @ts-expect-error simulating an environment without the API
    delete window.IntersectionObserver;
    const { result } = renderHook(() => useStuckSentinel());

    act(() => result.current.sentinelRef(document.createElement('div')));

    expect(result.current.stuck).toBe(false);
  });
});
