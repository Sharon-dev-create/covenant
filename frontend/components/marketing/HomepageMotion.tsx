'use client';

import { useEffect } from 'react';

/** Progressive enhancement: the complete story is present without JavaScript. */
export function HomepageMotion() {
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches || !('IntersectionObserver' in window)) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-story-motion]'));
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && !document.hidden) {
          (entry.target as HTMLElement).dataset.storyVisible = 'true';
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });
    sections.forEach((section) => observer.observe(section));
    const visibility = () => {
      sections.forEach((section) => { section.dataset.storyPaused = String(document.hidden); });
    };
    const preference = () => {
      if (media.matches) {
        observer.disconnect();
        sections.forEach((section) => delete section.dataset.storyVisible);
      }
    };
    document.addEventListener('visibilitychange', visibility);
    media.addEventListener('change', preference);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      media.removeEventListener('change', preference);
      sections.forEach((section) => { delete section.dataset.storyVisible; delete section.dataset.storyPaused; });
    };
  }, []);
  return null;
}
