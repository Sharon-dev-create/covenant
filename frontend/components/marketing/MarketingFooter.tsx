import Link from 'next/link';
import { CovenantLogo } from '../CovenantLogo';
import { MarketingContainer } from './MarketingContainer';
import styles from './MarketingFooter.module.css';

export function MarketingFooter() {
  return (
    <footer className={styles.footer}>
      <MarketingContainer className={styles.inner}>
        <div className={styles.identity}>
          <Link href="/" className={styles.brand} aria-label="Covenant home">
            <CovenantLogo variant="wordmark" size={24} />
          </Link>
          <p className={styles.note}>Cross-chain financial infrastructure · Testnet demonstration</p>
        </div>
        <p className={styles.notice}>Financial writes and signing remain disabled.</p>
        <nav className={styles.links} aria-label="Footer">
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/dashboard/demo">Guided demonstration</Link>
        </nav>
      </MarketingContainer>
    </footer>
  );
}
