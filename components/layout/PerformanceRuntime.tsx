'use client';

import { useEffect } from 'react';

const OBSERVED_SELECTOR =
  '.perf-watch, .special-rainbow-card, .premium-info-card-wrapper, .geo-loader, .shimmer-bg, .scroll-wheel-bounce, [data-glow], .feature-card, .pillar-card, .analytics-card, .how-step-card';

/**
 * Coordinates scroll-hover lock (body.is-scrolling), tab visibility/blur sleep,
 * idle decorative loop pausing, and offscreen IntersectionObserver GPU pausing.
 */
export function PerformanceRuntime() {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    let scrollTimer: number | null = null;
    let idleTimer: number | null = null;
    let scanFrame: number | null = null;

    const onScroll = () => {
      if (!body.classList.contains('is-scrolling')) {
        body.classList.add('is-scrolling');
      }
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        body.classList.remove('is-scrolling');
        scrollTimer = null;
      }, 150);
    };

    window.addEventListener('scroll', onScroll, { passive: true, capture: true });

    const syncVisibility = () => {
      html.classList.toggle('tab-hidden', document.hidden);
    };
    const onWindowBlur = () => html.classList.add('tab-hidden');
    const onWindowFocus = () => {
      if (!document.hidden) html.classList.remove('tab-hidden');
    };

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('blur', onWindowBlur, { passive: true });
    window.addEventListener('focus', onWindowFocus, { passive: true });

    const wakeFromIdle = () => {
      if (html.classList.contains('is-idle')) {
        html.classList.remove('is-idle');
      }
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        html.classList.add('is-idle');
      }, 45000);
    };

    wakeFromIdle();
    window.addEventListener('pointerdown', wakeFromIdle, { passive: true });
    window.addEventListener('keydown', wakeFromIdle, { passive: true });
    window.addEventListener('scroll', wakeFromIdle, { passive: true, capture: true });

    const observed = new WeakSet<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          if (entry.isIntersecting) {
            entry.target.classList.remove('gpu-paused');
          } else {
            entry.target.classList.add('gpu-paused');
          }
        }
      },
      { rootMargin: '800px 0px' }
    );

    const observeSubtree = (root: ParentNode) => {
      const nodes = root.querySelectorAll(OBSERVED_SELECTOR);
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (!observed.has(el)) {
          observed.add(el);
          io.observe(el);
        }
      }
    };

    observeSubtree(document);

    const mo = new MutationObserver(() => {
      if (scanFrame !== null) return;
      scanFrame = window.requestAnimationFrame(() => {
        scanFrame = null;
        observeSubtree(document);
      });
    });

    mo.observe(body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('scroll', wakeFromIdle, true);
      window.removeEventListener('pointerdown', wakeFromIdle);
      window.removeEventListener('keydown', wakeFromIdle);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', syncVisibility);
      if (scrollTimer !== null) window.clearTimeout(scrollTimer);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      if (scanFrame !== null) window.cancelAnimationFrame(scanFrame);
      mo.disconnect();
      io.disconnect();
      body.classList.remove('is-scrolling');
      html.classList.remove('tab-hidden', 'is-idle');
    };
  }, []);

  return null;
}
