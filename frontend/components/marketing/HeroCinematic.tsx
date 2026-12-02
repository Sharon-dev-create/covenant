import { EditorialHeading } from './EditorialHeading';
import { GrainOverlay } from './GrainOverlay';
import { GridBackdrop } from './GridBackdrop';
import { HeroArtwork } from './HeroArtwork';
import { MarketingButton } from './MarketingButton';
import { MarketingContainer } from './MarketingContainer';
import styles from './HeroCinematic.module.css';

const chains = ['Base Sepolia', 'Unichain Sepolia', 'Reactive Lasna'];

export function HeroCinematic() {
  return (
    <section id="protocol" className={styles.hero} aria-labelledby="hero-title">
      <GridBackdrop className={styles.grid} />
      <GrainOverlay className={styles.grain} />
      <div className={styles.glow} aria-hidden="true" />

      <MarketingContainer className={styles.inner}>
        <div className={styles.copy}>
          <div className={styles.eyebrowRow}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowRule} aria-hidden="true" />
              Covenant / Cross-chain financial infrastructure
            </p>
            <p className={styles.testnet}>
              <span className={styles.testnetMark} aria-hidden="true" />
              Testnet demonstration · Writes disabled
            </p>
          </div>

          <EditorialHeading as="h1" size="display" id="hero-title" className={styles.title}>
            <span className={styles.titleLine}>Capital committed.</span>
            <span className={styles.titleLine}>Liquidity</span>
            <span className={styles.titleLine}><em>when it matters.</em></span>
          </EditorialHeading>

          <p className={styles.lead}>
            Covenant lets lenders reserve capital in advance so an eligible position can receive a bounded,
            purpose-specific debt repayment across Base Sepolia, Unichain Sepolia and Reactive Lasna.
          </p>

          <div className={styles.actions}>
            <MarketingButton href="/dashboard">Open dashboard</MarketingButton>
            <MarketingButton href="/dashboard/demo" variant="secondary">Guided demonstration</MarketingButton>
          </div>
        </div>

        <div className={styles.visual}>
          <HeroArtwork />
        </div>
      </MarketingContainer>

      <MarketingContainer className={styles.footer}>
        <p className={styles.chainList}>
          {chains.map((chain, index) => (
            <span key={chain}>
              <span className={styles.chainIndex}>{String(index + 1).padStart(2, '0')}</span>
              {chain}
            </span>
          ))}
        </p>
        <a className={styles.scroll} href="#architecture">
          <span className={styles.scrollMark} aria-hidden="true" />
          <span>Scroll to architecture</span>
        </a>
      </MarketingContainer>
    </section>
  );
}
