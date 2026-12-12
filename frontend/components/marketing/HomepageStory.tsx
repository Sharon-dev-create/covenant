import Link from 'next/link';
import { MarketingButton } from './MarketingButton';
import { MarketingContainer } from './MarketingContainer';
import styles from './HomepageStory.module.css';

const steps = [
  ['01', 'Connect wallet', 'Use a testnet wallet to identify the borrower or lender. The guided demonstration is wallet-free.'],
  ['02', 'Establish an agreement', 'The borrower and lender authorize the same credit terms, including the cap, risk threshold and deadlines.'],
  ['03', 'Commit liquidity and lock collateral', 'The lender earmarks capital on Base Sepolia. The protocol design uses a separate collateral lock on Unichain Sepolia.'],
  ['04', 'Verify and activate', 'The Base manager checks the lock attestation and collateral value, then reserves the lender’s capital at activation.'],
  ['05', 'Respond to authorized distress', 'Reactive observes a qualifying risk signal and requests a callback. If the checks pass, the draw pays down simulated market debt.'],
  ['06', 'Repay and close', 'Payments cover interest and then principal. Paying the full Covenant balance closes the agreement.'],
] as const;

const networks = [
  ['Unichain Sepolia', 'Collateral custody', 'CollateralVault holds the locked testnet collateral. A committee attests to the lock for verification on Base.', '1301', '0x21AB80a429b48Cc4dFBE35308096930472f56954', 'https://sepolia.uniscan.xyz/address/0x21AB80a429b48Cc4dFBE35308096930472f56954'],
  ['Reactive Lasna', 'Event orchestration', 'FinancialReactive observes the Base risk signal and requests a callback to the configured receiver.', '5318007', '0x50F06f109762F5100678F3Ee48b01bd08fCef167', 'https://lasna.reactscan.net/address/0x50F06f109762F5100678F3Ee48b01bd08fCef167'],
  ['Base Sepolia', 'Credit execution', 'The credit manager, liquidity vault, verifier and callback receiver coordinate the agreement and bounded draw.', '84532', '0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81', 'https://sepolia.basescan.org/address/0xF3EB9c4bDD0cB5B538c8B9ccb6b81A7898798E81'],
] as const;

const evidence = [
  ['Collateral lock', 'Unichain Sepolia', '0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec', 'https://sepolia.uniscan.xyz/tx/0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec'],
  ['Risk signal', 'Base Sepolia', '0x8c6f12f005ceb6213b938855bb145485c8323baf157ae04ca226ae06f3728340', 'https://sepolia.basescan.org/tx/0x8c6f12f005ceb6213b938855bb145485c8323baf157ae04ca226ae06f3728340'],
  ['Observation and callback request', 'Reactive Lasna', '0x86c5f1da15a7117260bf1b85a19ccb06d405ec7ea768a944820c9f62bf48ab80', 'https://lasna.reactscan.net/tx/0x86c5f1da15a7117260bf1b85a19ccb06d405ec7ea768a944820c9f62bf48ab80'],
  ['Callback and draw', 'Base Sepolia', '0x6160a0534215343850665d207eb75931b2f39825e49ca625173ef8b6ae1bc621', 'https://sepolia.basescan.org/tx/0x6160a0534215343850665d207eb75931b2f39825e49ca625173ef8b6ae1bc621'],
  ['Final repayment and closure', 'Base Sepolia', '0x2c197c8004f7fb9a9a77e4f22179cb446e71db28c26d7e90e8347d628074f578', 'https://sepolia.basescan.org/tx/0x2c197c8004f7fb9a9a77e4f22179cb446e71db28c26d7e90e8347d628074f578'],
] as const;

export function HomepageStory() {
  return <>
    <section data-story-motion className={`${styles.section} ${styles.problem}`} aria-labelledby="problem-title">
      <MarketingContainer>
        <div className={styles.split}>
          <div><p className={styles.eyebrow}>The problem</p><div className={styles.fragment} aria-hidden="true"><i /><i /><i /><i /><i /></div></div>
          <div className={styles.statement}>
            <h2 id="problem-title">Liquidity should not be a last-minute search.</h2>
            <p>When a position comes under pressure, capital may be held by different participants on different networks. Finding and coordinating it only after a risk emerges can delay a response.</p>
            <p>A commitment made in advance offers another way to prepare.</p>
          </div>
        </div>
      </MarketingContainer>
    </section>

    <section data-story-motion className={`${styles.section} ${styles.solution}`} aria-labelledby="solution-title">
      <MarketingContainer>
        <div className={styles.solutionLayout}>
          <div>
            <p className={styles.eyebrow}>The Covenant approach</p>
            <h2 id="solution-title">A commitment, before a transfer.</h2>
          </div>
          <div className={styles.solutionCopy}>
            <p>A lender commits liquidity to a collateral-backed agreement before a condition arises. That commitment is governed by the agreement, not by a promise to move funds later.</p>
            <p>When a qualifying signal arrives, the protocol checks the agreement and executes only within its authorized limits.</p>
          </div>
        </div>
        <div className={styles.commitment} role="group" aria-label="Capital lifecycle: lender commits, agreement reserves, and an eligible draw repays market debt">
          <div><span>01</span><strong>Lender</strong><p>Commits capital</p></div>
          <div><span>02</span><strong>Agreement</strong><p>Reserves liquidity</p></div>
          <div><span>03</span><strong>Eligible draw</strong><p>Repays market debt</p></div>
        </div>
      </MarketingContainer>
    </section>

    <section id="how-it-works" className={styles.section} aria-labelledby="how-title">
      <MarketingContainer>
        <div className={styles.sectionIntro}>
          <p className={styles.eyebrow}>How Covenant works</p>
          <h2 id="how-title">From a commitment to a response.</h2>
          <p>This is the intended protocol lifecycle. The current frontend supports inspection and eligible unsigned drafts. Financial signing and submission are disabled.</p>
        </div>
        <ol className={styles.steps} role="list">
          {steps.map(([number, title, description]) => <li key={number}>
            <span className={styles.number}>{number}</span><h3>{title}</h3><p>{description}</p>
          </li>)}
        </ol>
        <Link href="/how-to-use" className={styles.textLink}>Read the role-based guide <span aria-hidden="true">↗</span></Link>
      </MarketingContainer>
    </section>

    <section data-story-motion id="architecture" className={`${styles.section} ${styles.architecture}`} aria-labelledby="architecture-title">
      <MarketingContainer>
        <div className={styles.archIntro}>
          <p className={styles.eyebrow}>Testnet architecture</p>
          <h2 id="architecture-title">Three networks.<br />A deliberate path.</h2>
          <p>The collateral evidence and the financial signal follow distinct paths. The destination contracts remain responsible for enforcing the agreement.</p>
        </div>
        <div className={styles.archDiagram} role="img" aria-label="Collateral lock on Unichain is attested by a trusted committee and verified on Base. A Base risk signal is observed on Reactive Lasna, which requests a callback to Base.">
          <div className={styles.archRoute}><span>Unichain Sepolia</span><span className={styles.routeAction}>lock → committee attestation → verification</span><span>Base Sepolia</span></div>
          <div className={styles.archRoute}><span>Base Sepolia</span><span className={styles.routeAction}>risk signal → observation</span><span>Reactive Lasna</span></div>
          <div className={styles.archRoute}><span>Reactive Lasna</span><span className={styles.routeAction}>authenticated callback →</span><span>Base Sepolia</span></div>
        </div>
        <ol className={styles.networks}>
          {networks.map(([network, role, description, chainId, address, href]) => <li key={network}>
            <p className={styles.networkName}>{network}</p><h3>{role}</h3><p>{description}</p><span>Chain ID {chainId}</span><a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${address.slice(0, 8)}…${address.slice(-6)} ${network} ${role} contract ${address} (opens explorer in a new tab)`}>{address.slice(0, 8)}…{address.slice(-6)} <span aria-hidden="true">↗</span></a>
          </li>)}
        </ol>
        <p className={styles.archNote}>Unichain lock → committee attestation → Base verification<br />Base risk signal → Lasna observation → Base callback</p>
      </MarketingContainer>
    </section>

    <section data-story-motion id="evidence" className={`${styles.section} ${styles.evidence}`} aria-labelledby="evidence-title">
      <MarketingContainer>
        <div className={styles.evidenceIntro}>
          <div><p className={styles.eyebrow}>Verified testnet execution</p><h2 id="evidence-title">A credit agreement, closed on record.</h2></div>
          <div className={styles.result}><strong>200 <span>cMOCK</span></strong><p>autonomously drawn in the recorded testnet execution</p></div>
        </div>
        <p className={styles.evidenceSummary}>The authenticated callback reduced simulated market debt from 800 to 600 cMOCK. The borrower subsequently repaid the full principal and interest; the agreement closed. These are historical testnet results, not current balances.</p>
        <ol className={styles.evidenceList}>
          {evidence.map(([label, network, hash, href]) => <li key={hash}>
            <div><strong>{label}</strong><span>{network}</span></div>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${hash.slice(0, 10)}…${hash.slice(-8)} ${label} on ${network}, transaction ${hash} (opens explorer in a new tab)`}>
              <span className={styles.hash}>{hash.slice(0, 10)}…{hash.slice(-8)}</span><span aria-hidden="true">↗</span>
            </a>
          </li>)}
        </ol>
        <div className={styles.evidenceFoot}>
          <p>The token, external market and oracle are simulated. Attestations rely on a trusted committee; collateral is held in a lock-only testnet vault with no supported release.</p>
          <Link href="/dashboard/demo" className={styles.textLink}>Explore the full execution <span aria-hidden="true">↗</span></Link>
        </div>
      </MarketingContainer>
    </section>

    <section data-story-motion className={`${styles.section} ${styles.closing}`} aria-labelledby="closing-title">
      <MarketingContainer className={styles.closingInner}>
        <p className={styles.eyebrow}>Covenant</p>
        <h2 id="closing-title">Be ready before<br />liquidity is needed.</h2>
        <p>Explore how a commitment can become a coordinated response across testnets.</p>
        <MarketingButton href="/dashboard">Launch app</MarketingButton>
      </MarketingContainer>
    </section>
  </>;
}
