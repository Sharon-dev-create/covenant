import Link from 'next/link';
import { EditorialHeading } from './EditorialHeading';
import { HeroArtwork } from './HeroArtwork';
import { MarketingButton } from './MarketingButton';
import { MarketingContainer } from './MarketingContainer';
import styles from './HeroCinematic.module.css';

export function HeroCinematic() {
  return (
    <section id="protocol" className={styles.hero} aria-labelledby="hero-title">
      <link rel="preload" href="/fonts/CormorantGaramond-400-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/Manrope-400.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/Manrope-700.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
      <HeroArtwork />
      <MarketingContainer className={styles.inner}>
        <div className={styles.copy}>
          <EditorialHeading as="h1" size="display" id="hero-title" className={styles.title}>
            <span>Capital committed.</span>
            <span>Liquidity when it matters.</span>
          </EditorialHeading>
          <p className={styles.lead}>
            Reserve capital in advance and coordinate liquidity across blockchain networks.
          </p>
          <div className={styles.actions}>
            <MarketingButton href="/dashboard">Launch app</MarketingButton>
            <Link href="/dashboard/demo" className={styles.secondary}>Explore the execution <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </MarketingContainer>
    </section>
  );
}
