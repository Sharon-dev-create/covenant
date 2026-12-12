import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowDown, ArrowRight, Eye, HandCoins, ShieldCheck, TriangleAlert } from 'lucide-react';
import { GuideContents } from './GuideContents';
import { MarketingButton } from '../../components/marketing/MarketingButton';
import { MarketingContainer } from '../../components/marketing/MarketingContainer';
import { MarketingFooter } from '../../components/marketing/MarketingFooter';
import { MarketingNav } from '../../components/marketing/MarketingNav';
import { MarketingShell } from '../../components/marketing/MarketingShell';
import { chains } from '../../lib/chains';
import styles from './guide.module.css';

export const metadata: Metadata = {
  title: 'How to use',
  description: 'Covenant guidance for borrowers, lenders and observers exploring the testnet demonstration.',
};

const topics = [
  ['borrowers', 'Borrowers'], ['lenders', 'Lenders'], ['observers', 'Observers'],
  ['lifecycle', 'Agreement lifecycle'], ['networks', 'Networks'],
  ['concepts', 'Key concepts'], ['faq', 'FAQs'],
] as const;

const roles = [
  { id: 'borrowers', title: 'Borrower', description: 'Explore terms, collateral requirements and repayment.', Icon: ShieldCheck },
  { id: 'lenders', title: 'Lender', description: 'Review liquidity, commitments and repayment accounting.', Icon: HandCoins },
  { id: 'observers', title: 'Observer', description: 'Follow the recorded execution without a wallet.', Icon: Eye },
] as const;

const workflow = [
  ['Connect a wallet', 'Borrower and lender identify their testnet accounts.'],
  ['Agree on terms', 'Both parties authorize the same credit terms.'],
  ['Commit and lock', 'The design pairs lender capital on Base with collateral on Unichain.'],
  ['Verify and activate', 'Base checks the collateral evidence and valuation, then reserves liquidity.'],
  ['Respond to distress', 'Reactive requests a callback. An eligible draw pays down market debt.'],
  ['Repay and close', 'Full payoff of interest and principal closes the agreement.'],
] as const;

const transitions = [
  ['Absent', 'Draft', 'Registration validates both signatures, the terms and unused nonces. Absent means there is no registered agreement for that ID.'],
  ['Draft', 'Active', 'Activation verifies collateral and its valuation before reserving lender liquidity.'],
  ['Active', 'Drawn', 'A successful draw repays eligible market debt and creates Covenant principal.'],
  ['Draft or Active', 'Closed', 'The borrower can cancel an unused agreement. Anyone can expire it at or after the draw deadline. Closing an unused Active agreement returns its reservation to available liquidity.'],
  ['Drawn', 'Defaulted', 'An unpaid agreement can be marked in default at or after maturity plus the grace period.'],
  ['Drawn or Defaulted', 'Closed', 'Full repayment clears principal and interest. Partial payments leave the state unchanged.'],
] as const;

const concepts = [
  ['Precommitted liquidity', 'Capital a lender sets aside in advance under agreed conditions. Activation reserves the cap in the vault.'],
  ['Emergency credit', 'A bounded draw that pays down the borrower’s existing simulated market debt when the agreed risk conditions and contract checks pass. It creates a separate debt to Covenant.'],
  ['Loan-to-value ratio (LTV)', 'The portion of collateral value that can support credit. At 50% LTV, collateral valued at 400 units supports up to 200 units, subject to other limits.'],
  ['Annual percentage rate (APR)', 'The annualized rate charged on outstanding principal. This manager uses 5% simple annual interest, accrued over time.'],
  ['Health factor', 'A measure of how safely a market position is backed. Lower health signals greater risk. Covenant checks both the simulated distress flag and whether health is at or below the authorized threshold.'],
  ['Bilateral EIP-712 authorization', 'Both parties sign the same structured terms. The signature binds the terms to the verifying manager and chain. Separate nonces prevent reuse of each party’s authorization.'],
  ['Cross-chain collateral', 'Collateral is held on Unichain while the credit agreement runs on Base. The Base verifier checks evidence of the lock while the collateral stays on Unichain.'],
  ['Trusted collateral attestations', 'The Base verifier requires signatures from at least three of four configured attestors. It also checks that the attestation matches the agreement, lot, borrower and amount and is still valid. The historical attestors share one developer trust domain.'],
  ['Reactive event observation', 'Reactive Lasna watches the configured source event and requests a callback when the route matches. The observation and request can be examined separately from the destination result.'],
  ['Autonomous callback execution', 'The Base receiver authenticates the callback, then the execution path checks eligibility before attempting the authorized draw. A request can exist without a successful draw.'],
  ['Available and reserved liquidity', 'Available cash can be withdrawn or reserved by the protocol. Reserved cash is earmarked for a specific active agreement and is excluded from withdrawals while reserved.'],
  ['Principal and accrued interest', 'Principal is the unpaid amount actually drawn. Accrued interest is the borrowing cost owed so far. A payment covers interest first and then reduces principal.'],
] as const;

const questions = [
  ['What is Covenant?', 'A testnet protocol for arranging a collateral-backed line of emergency credit between a borrower and a lender.'],
  ['Who should use Covenant?', 'Borrowers and lenders evaluating the workflow, and observers reviewing how the recorded testnet execution worked.'],
  ['How does Covenant differ from traditional DeFi lending?', 'A specific lender and borrower authorize a bounded credit backstop in advance. An eligible draw directly pays down a separate market debt under those terms.'],
  ['How is emergency credit triggered?', 'A configured Base risk signal is observed on Lasna, which requests a Base callback. A draw requires a qualifying active agreement, distress and health checks, valid collateral and valuation, sufficient reservation and market debt, and remaining deployment capacity.'],
  ['Does Covenant guarantee liquidation prevention?', 'No. Eligibility, execution timing and infrastructure availability can affect the response. The recorded operation used a simulated market.'],
  ['Who verifies cross-chain collateral?', 'A trusted committee attests to the Unichain lock. A contract on Base verifies the configured threshold of signatures and checks the attestation against the agreement.'],
  ['Can I use Covenant without connecting a wallet?', 'Yes. The guided demonstration, historical receipts and public live testnet reads are wallet-free. Some account-specific reads and unsigned draft checks require a connection.'],
  ['Can I withdraw committed liquidity?', 'The protocol allows withdrawals from available cash only. Reserved funds are excluded. The current frontend does not submit withdrawals.'],
  ['What happens after repayment?', 'Repayment credits the lender’s available balance. Full payoff closes the agreement; collateral remains locked in this deployment. Repayment does not restore lifetime draw capacity.'],
  ['Can I recover my locked collateral?', 'No. The historical testnet vault only supports locking. Do not lock collateral in that deployment.'],
  ['Can I use real assets?', 'Covenant is testnet-only. The credit asset is simulated cMOCK, and the market and valuation oracle are simulated.'],
  ['Can I execute financial transactions through the current frontend?', 'No. The frontend supports reads and eligible unsigned preparation. EIP-712 signing and transaction submission are disabled.'],
] as const;

function JourneyStep({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return <li id={id}>
    <div>
      <h3>{title}</h3>
      {children}
    </div>
  </li>;
}

export default function HowToUse() {
  return <MarketingShell>
    <MarketingNav guide />
    <main id="main" tabIndex={-1} className={styles.guide}>
      <MarketingContainer>
        <header className={styles.intro}>
          <p className={styles.testnet}>Testnet only</p>
          <h1>How to use Covenant</h1>
          <p className={styles.lead}>Arrange emergency credit in advance. If the agreed risk conditions are met, a draw can pay down debt in a separate lending market.</p>
          <div className={styles.links}>
            <MarketingButton href="/dashboard/demo">Explore the guided demonstration</MarketingButton>
            <Link className={styles.textLink} href="/#architecture">View protocol architecture <ArrowRight aria-hidden="true" size={16} /></Link>
          </div>
        </header>

        <section className={styles.notice} aria-labelledby="availability">
          <h2 id="availability">What you can do today</h2>
          <dl className={styles.capabilities}>
            <div><dt>Available</dt><dd>Explore the wallet-free demo, inspect historical receipts, read live testnet data and prepare eligible unsigned drafts.</dd></div>
            <div><dt>Disabled</dt><dd>Financial signing and submission are disabled.</dd></div>
          </dl>
          <div className={styles.warning}>
            <TriangleAlert aria-hidden="true" size={20} />
            <p><strong>Do not lock collateral in the historical deployment.</strong> The vault has no release path. Default recovery through collateral enforcement is unsupported.</p>
          </div>
          <details>
            <summary>Protocol limitations</summary>
            <ul>
              <li>The demonstration uses a simulated token, valuation oracle and external lending market. Collateral verification relies on a trusted committee.</li>
              <li>Commitments, individual draws and total lifetime principal are each capped at 300 cMOCK. Repayment never resets the lifetime limit.</li>
              <li>Covenant offers no guarantee of liquidation prevention. Historical receipts document a completed testnet run. Repeatable live execution through the frontend is unavailable.</li>
            </ul>
          </details>
        </section>

        <section id="role-selection" className={styles.roleSelection} aria-labelledby="role-heading">
          <h2 id="role-heading">Choose your role</h2>
          <nav aria-label="Guidance by role">
            <ul className={styles.roles} role="list">
              {roles.map(({ id, title, description, Icon }) => <li key={id}>
                <a href={'#' + id} aria-labelledby={id + '-role'} aria-describedby={id + '-description'}>
                  <Icon className={styles.roleIcon} aria-hidden="true" size={22} />
                  <span id={id + '-role'} className={styles.roleTitle}>{title}</span>
                  <span id={id + '-description'}>{description}</span>
                  <ArrowDown className={styles.roleArrow} aria-hidden="true" size={18} />
                </a>
              </li>)}
            </ul>
          </nav>
        </section>

        <div className={styles.layout}>
          <GuideContents topics={topics} />
          <div className={styles.article}>
            <section className={styles.section} id="borrowers" aria-labelledby="borrower-heading">
              <h2 id="borrower-heading">Borrowers</h2>
              <div className={styles.available}>
                <h3>Available today</h3>
                <p>Inspect agreements, current debt and recorded execution without a wallet. For unsigned draft checks, connect an injected wallet on Base Sepolia for agreements and repayment, or Unichain Sepolia for eligible collateral checks.</p>
              </div>
              <p className={styles.journeyLabel}>Intended workflow</p>
              <ol className={styles.journey} role="list">
                <JourneyStep title="Agree on credit terms">
                  <p>Set the credit cap, draw amount and conditions with your lender.</p>
                  <details><summary>Terms and authorization</summary><p>Specify the parties, collateral lot and amount, market position, health threshold and deadlines. Both parties authorize the same EIP-712 terms before registration.</p></details>
                  <Link href="/dashboard/agreements/create?mode=live">Prepare unsigned terms</Link>
                </JourneyStep>
                <JourneyStep id="collateral-verification" title="Verify collateral">
                  <p>A trusted committee attests to the Unichain lock so it can be verified on Base. The historical vault is lock-only.</p>
                  <details><summary>How the lock is matched</summary><p>A configured binder associates the borrower and amount with the agreement on Unichain.</p></details>
                  <Link href="/dashboard/collateral?mode=live">Inspect collateral</Link>
                </JourneyStep>
                <JourneyStep title="Check activation requirements">
                  <p>Before the draw deadline, activation requires valid collateral evidence, a fresh valuation within the agreed loan-to-value limit and enough committed lender liquidity to cover the full cap.</p>
                  <details><summary>Vault commitment</summary><p>The lender authorizes a separate vault commitment. Activation reserves the full cap from the lender’s available liquidity.</p></details>
                  <Link href="/dashboard/agreements?mode=live">Inspect an agreement</Link>
                </JourneyStep>
                <JourneyStep title="Monitor the response">
                  <p>Follow the Base risk signal, Lasna callback request, Base receiver result and manager draw event. Check agreement debt to confirm the outcome.</p>
                  <Link href="/dashboard/activity?mode=live">Inspect live testnet activity</Link>
                </JourneyStep>
                <JourneyStep title="Repay and close">
                  <p>Full payoff closes the agreement. Collateral stays in the lock-only vault.</p>
                  <details><summary>Repayment prerequisites</summary><p>Repayment requires the credit token and an allowance to the liquidity vault.</p></details>
                  <Link href="/dashboard/agreements?mode=live">Review debt and unsigned repayment</Link>
                </JourneyStep>
              </ol>
            </section>

            <section className={styles.section} id="lenders" aria-labelledby="lender-heading">
              <h2 id="lender-heading">Lenders</h2>
              <div className={styles.available}>
                <h3>Available today</h3>
                <p>View vault totals and registered terms on Base Sepolia. Connect an injected wallet on Base Sepolia to inspect your balances and check an unsigned liquidity draft. Deposits, commitments and withdrawals cannot be submitted here.</p>
              </div>
              <p className={styles.journeyLabel}>Intended workflow</p>
              <ol className={styles.journey} role="list">
                <JourneyStep title="Fund available liquidity">
                  <p>A deposit transfers the simulated credit token into the Base Sepolia vault and credits available cash.</p>
                  <details><summary>Token approval</summary><p>A separate approval gives the vault an allowance before the deposit.</p></details>
                  <Link href="/dashboard/liquidity?mode=live">Inspect vault liquidity</Link>
                </JourneyStep>
                <JourneyStep title="Review and authorize terms">
                  <p>Check the borrower, collateral, credit cap, draw amount, risk threshold and deadlines. Both parties sign the same EIP-712 terms.</p>
                  <Link href="/dashboard/agreements?mode=live">Review registered agreements</Link>
                </JourneyStep>
                <JourneyStep title="Commit capital">
                  <p>A separate vault commitment is set for the agreement ID. Activation moves the cap from available to reserved cash.</p>
                  <details><summary>When a reservation is released</summary><p>A draw consumes the reservation and returns any unused cash to available liquidity. Closing an unused Active agreement releases its reservation.</p></details>
                  <Link href="/dashboard/liquidity?mode=live">Inspect available and reserved cash</Link>
                </JourneyStep>
                <JourneyStep title="Track repayments and withdrawals">
                  <p>The vault credits repayments to the lender’s available cash. Protocol withdrawals are limited to available cash, with reserved funds excluded.</p>
                  <Link href="/dashboard/liquidity?mode=live">Inspect lender balances</Link>
                </JourneyStep>
              </ol>
            </section>

            <section className={styles.section} id="observers" aria-labelledby="observer-heading">
              <h2 id="observer-heading">Observers and evaluators</h2>
              <div className={styles.available}>
                <h3>Available today</h3>
                <p>Follow the recorded agreement and receipts in the guided demonstration without connecting a wallet. Live activity and agreement lookups are separate from the recorded timeline.</p>
              </div>
              <ol className={styles.journey} role="list">
                <JourneyStep title="Review the agreement and collateral">
                  <p>Start with the agreement terms and the Unichain collateral lock. Follow the Base attestation evidence to see how the lock was verified.</p>
                  <Link href="/dashboard/demo">Open historical execution evidence</Link>
                </JourneyStep>
                <JourneyStep title="Follow the callback">
                  <p>Match the Base risk signal to the Lasna observation and callback request. Check the Base receiver and draw events to confirm the execution outcome.</p>
                  <Link href="/dashboard/activity?mode=live">Inspect live testnet activity</Link>
                </JourneyStep>
                <JourneyStep title="Confirm draw, repayment and closure">
                  <p>Find the 200 cMOCK draw that reduced simulated market debt from 800 to 600 cMOCK, then review the repayment and closure receipts.</p>
                  <details><summary>Blockchain explorers</summary><p>Receipt links in the demonstration open Base Sepolia Basescan, Unichain Sepolia Uniscan and Lasna Reactscan.</p></details>
                  <Link href="/dashboard/demo">Review historical receipts</Link>
                </JourneyStep>
              </ol>
            </section>

            <section className={styles.section} id="lifecycle" aria-labelledby="lifecycle-heading">
              <h2 id="lifecycle-heading">Agreement lifecycle</h2>
              <h3>Intended protocol workflow</h3>
              <p>Follow the conceptual path from setup to repayment. Financial signing and submission are disabled in the current frontend.</p>
              <ol className={styles.workflow} role="list">
                {workflow.map(([title, description], index) => <li key={title}>
                  <span aria-hidden="true" className={styles.workflowNumber}>{index + 1}</span>
                  <div><strong>{title}</strong><p>{description}</p></div>
                </li>)}
              </ol>
              <h3>Smart contract states</h3>
              <p>Each row shows a contract state transition and its condition. A local unsigned draft, collateral lock, attestation, risk observation and callback request are operational steps. Risk observation alone leaves an agreement Active.</p>
              <ul className={styles.transitions} role="list">
                {transitions.map(([from, to, condition]) => <li key={from + to}>
                  <strong>{from} <span aria-hidden="true">→</span><span className={styles.srOnly}> to </span> {to}</strong>
                  <p>{condition}</p>
                </li>)}
              </ul>
            </section>

            <section className={styles.section} id="networks" aria-labelledby="network-heading">
              <h2 id="network-heading">Supported networks</h2>
              <dl className={styles.networks}>
                <dt>{chains.base.name} ({chains.base.id})</dt>
                <dd>Wallet supported. Hosts the agreement, liquidity, collateral verifier and callback receiver. A funded execution would require Base Sepolia gas ETH plus the relevant cMOCK balance and allowances.</dd>
                <dt>{chains.unichain.name} ({chains.unichain.id})</dt>
                <dd>Wallet supported. Hosts the historical native testnet ETH collateral vault. A collateral transaction would require Unichain Sepolia ETH for both the lock value and gas. Do not send funds to this lock-only vault.</dd>
                <dt>{chains.lasna.name} ({chains.lasna.id})</dt>
                <dd>Read-only in Covenant. Hosts the event observation and callback request infrastructure. Users can inspect evidence without switching their wallet to Lasna.</dd>
              </dl>
              <p>After connecting in the dashboard, choose a supported chain from the Wallet network selector and confirm the switch or chain addition in your wallet. Public reads and the demonstration require no assets. Connecting a wallet does not provide testnet ETH or cMOCK.</p>
            </section>

            <section className={styles.section} id="concepts" aria-labelledby="concepts-heading">
              <h2 id="concepts-heading">Key concepts</h2>
              {concepts.map(([term, definition]) => <details key={term}><summary>{term}</summary><p>{definition}</p></details>)}
            </section>

            <section className={styles.section} id="faq" aria-labelledby="faq-heading">
              <h2 id="faq-heading">Frequently asked questions</h2>
              {questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
            </section>
          </div>
        </div>
      </MarketingContainer>
    </main>
    <MarketingFooter />
  </MarketingShell>;
}
