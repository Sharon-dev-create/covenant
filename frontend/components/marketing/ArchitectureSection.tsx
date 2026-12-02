import { chains, type ChainKey } from '../../lib/chains';
import { EditorialHeading } from './EditorialHeading';
import { SectionLabel } from './SectionLabel';
import { SectionShell } from './SectionShell';
import styles from './ArchitectureSection.module.css';

const descriptions: Record<ChainKey, string> = {
  base: 'Agreement registration, liquidity management and draw execution are anchored on Base Sepolia.',
  unichain: 'Collateral is locked and held on Unichain Sepolia, separate from the Base execution environment.',
  lasna: 'Reactive Lasna observes source events and requests bounded callback execution.',
};

export function ArchitectureSection() {
  return (
    <SectionShell id="architecture" aria-labelledby="architecture-title" className={styles.section}>
      <div className={styles.intro}>
        <SectionLabel>Protocol architecture</SectionLabel>
        <EditorialHeading id="architecture-title" as="h2" size="h2" className={styles.heading}>
          Three chains. One coordinated financial path.
        </EditorialHeading>
        <p className={styles.introBody}>
          Capital commitments execute on Base Sepolia, collateral remains under custody on Unichain Sepolia,
          and Reactive Lasna coordinates observed events between them. Each network has one bounded role.
        </p>
      </div>

      <ol className={styles.grid}>
        {(Object.keys(chains) as ChainKey[]).map((key, index) => {
          const chain = chains[key];
          return (
            <li key={key} className={styles.item}>
              <span className={styles.index}>{String(index + 1).padStart(2, '0')}</span>
              <div className={styles.chain}>
                <span className={styles.dot} data-chain={key} aria-hidden="true" />
                {chain.name}
              </div>
              <h3 className={styles.role}>{chain.role}</h3>
              <p className={styles.body}>{descriptions[key]}</p>
              <dl className={styles.meta}>
                <div><dt>Chain ID</dt><dd>{chain.id}</dd></div>
                <div><dt>Access</dt><dd>{chain.access === 'wallet' ? 'Wallet supported' : 'Read-only monitoring'}</dd></div>
              </dl>
            </li>
          );
        })}
      </ol>
    </SectionShell>
  );
}
