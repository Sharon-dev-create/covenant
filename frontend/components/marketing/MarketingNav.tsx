'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CovenantLogo } from '../CovenantLogo';
import { MarketingButton } from './MarketingButton';
import { MarketingContainer } from './MarketingContainer';
import styles from './MarketingNav.module.css';

const links = [
  { label: 'Protocol', href: '/#protocol' },
  { label: 'Architecture', href: '/#architecture' },
  { label: 'How to use', href: '/how-to-use' },
  { label: 'Execution evidence', href: '/dashboard/demo' },
] as const;

export function MarketingNav({ guide = false }: { guide?: boolean }) {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuButton.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className={guide ? `${styles.header} ${styles.guideHeader}` : styles.header}>
      <MarketingContainer className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label="Covenant home">
          <CovenantLogo variant="wordmark" size={28} />
        </Link>

        <nav className={styles.desktopNav} aria-label="Marketing">
          {links.map(link => (
            <Link key={link.href} href={link.href} aria-current={guide && link.href === '/how-to-use' ? 'page' : undefined} className={styles.link}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          <MarketingButton href="/dashboard" size="small">
            Launch app
          </MarketingButton>
          <button
            ref={menuButton}
            type="button"
            className={styles.menuButton}
            aria-expanded={open}
            aria-controls="marketing-mobile-nav"
            aria-label={open ? 'Close navigation' : 'Menu: open navigation'}
            onClick={() => setOpen(value => !value)}
          >
            <span>{open ? 'Close' : 'Menu'}</span>
            <span className={styles.menuLines} aria-hidden="true"><i /><i /></span>
          </button>
        </div>
      </MarketingContainer>

      {open && (
        <div id="marketing-mobile-nav" className={styles.mobilePanel}>
          <MarketingContainer>
            <nav className={styles.mobileNav} aria-label="Marketing mobile">
              {links.map(link => (
                <Link key={link.href} href={link.href} aria-current={guide && link.href === '/how-to-use' ? 'page' : undefined} className={styles.mobileLink} onClick={() => setOpen(false)}>
                  {link.label}
                </Link>
              ))}
              <Link href="/dashboard" className={styles.mobileLink} onClick={() => setOpen(false)}>
                Launch app
              </Link>
            </nav>
          </MarketingContainer>
        </div>
      )}
    </header>
  );
}
