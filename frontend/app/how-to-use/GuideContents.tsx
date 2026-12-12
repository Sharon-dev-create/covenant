'use client';

import { useEffect, useState } from 'react';
import styles from './guide.module.css';

export function GuideContents({ topics }: { topics: readonly (readonly [string, string])[] }) {
  const [active, setActive] = useState(topics[0][0]);

  useEffect(() => {
    const sections = topics.flatMap(([id]) => {
      const section = document.getElementById(id);
      return section ? [section] : [];
    });
    let frame = 0;
    function update() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
        const current = atBottom ? sections.at(-1) : sections.findLast(section =>
          section.getBoundingClientRect().top <= parseFloat(getComputedStyle(section).scrollMarginTop) + 8
        );
        setActive(current?.id ?? topics[0][0]);
      });
    }

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('hashchange', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('hashchange', update);
    };
  }, [topics]);

  return <nav className={styles.contents} aria-label="On this page">
    <p aria-hidden="true">On this page</p>
    <ul role="list">
      {topics.map(([id, label]) => <li key={id}>
        <a href={'#' + id} aria-current={active === id ? 'location' : undefined}>{label}</a>
      </li>)}
    </ul>
  </nav>;
}
