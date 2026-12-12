import type { Metadata } from 'next';
import Link from 'next/link';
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

export default function HowToUse() {
  return <MarketingShell>
    <MarketingNav guide />
    <main id="main" tabIndex={-1} className={styles.guide}>
      <MarketingContainer>
        <header className={styles.intro}>
          <h1>How to use Covenant</h1>
          <p>Covenant lets a borrower and lender agree on emergency credit in advance. When agreed risk conditions are met, a draw can pay down debt in a separate lending market.</p>
          <MarketingButton href="/dashboard/demo">Explore the guided demonstration</MarketingButton>
        </header>

        <section className={styles.notice} aria-labelledby="availability">
          <h2 id="availability">What you can do today</h2>
          <p>Explore the wallet-free demonstration, inspect historical receipts, and read live testnet data. The dashboard can prepare eligible unsigned drafts. Financial signing and submission are disabled.</p>
          <p><strong>Do not lock collateral in the historical deployment.</strong> The vault has no release path. Default recovery through collateral enforcement is unsupported.</p>
          <p>The demonstration is testnet-only and uses a simulated token, valuation oracle and external lending market. Collateral verification relies on a trusted committee. The manager caps commitments, individual draws and total lifetime principal at 300 cMOCK each. Repayment never resets the lifetime limit.</p>
          <p>Covenant offers no guarantee of liquidation prevention. Historical receipts document a completed testnet run. Repeatable live execution through the frontend is unavailable.</p>
        </section>

        <nav className={styles.contents} aria-label="On this page">
          {topics.map(([id, label]) => <Link key={id} href={'#' + id}>{label}</Link>)}
        </nav>

        <section className={styles.section} id="borrowers" aria-labelledby="borrower-heading">
          <h2 id="borrower-heading">Borrowers</h2>
          <h3>Available today</h3>
          <p>On the dashboard, connect an injected wallet and choose Base Sepolia for agreement and repayment draft checks, or Unichain Sepolia for eligible collateral draft checks. You can inspect agreements, current debt and recorded execution without a wallet.</p>
          <div className={styles.links}>
            <Link href="/dashboard/agreements/create?mode=live">Prepare unsigned terms</Link>
            <Link href="/dashboard/agreements?mode=live">Inspect an agreement</Link>
            <Link href="/dashboard/collateral?mode=live">Inspect collateral</Link>
          </div>
          <h3>Intended workflow</h3>
          <ol>
            <li><strong>Agree on terms.</strong> Specify the parties, collateral lot and amount, market position, cap, draw amount, health threshold and deadlines. Both parties authorize the same EIP-712 terms before registration.</li>
            <li id="collateral-verification"><strong>Collateral verification.</strong> In the protocol design, a configured binder associates the borrower and amount with the agreement on Unichain, and the borrower’s lock is attested by a trusted committee for Base verification. The historical vault is lock-only.</li>
            <li><strong>Activation.</strong> Before the draw deadline, the manager checks the attestation and a fresh valuation within the agreed LTV. The lender must authorize a separate vault commitment and have enough available liquidity for the full cap, which is reserved at activation.</li>
            <li><strong>Monitor the response.</strong> Follow the Base risk signal, Lasna callback request, Base receiver result and manager draw event in Activity. Check the agreement and debt to confirm the outcome.</li>
            <li><strong>Repay and close.</strong> Repayment requires the credit token and allowance to the liquidity vault. Full payoff closes the agreement. Closure leaves collateral in the lock-only vault.</li>
          </ol>
        </section>

        <section className={styles.section} id="lenders" aria-labelledby="lender-heading">
          <h2 id="lender-heading">Lenders</h2>
          <h3>Available today</h3>
          <p>View vault totals and registered terms on Base Sepolia. Connect an injected wallet on Base Sepolia to inspect your lender balances and check an unsigned liquidity draft. Deposits, commitments and withdrawals cannot be submitted here.</p>
          <div className={styles.links}>
            <Link href="/dashboard/liquidity?mode=live">Inspect vault liquidity</Link>
            <Link href="/dashboard/agreements?mode=live">Review registered agreements</Link>
          </div>
          <h3>Intended workflow</h3>
          <ol>
            <li><strong>Fund available liquidity.</strong> On Base Sepolia, token approval gives the vault an allowance. A separate deposit transfers the simulated credit token into the vault and credits available cash.</li>
            <li><strong>Review and authorize.</strong> Check the borrower, collateral, credit cap, draw amount, risk threshold and deadlines. Bilateral EIP-712 authorization requires both signatures over the same terms.</li>
            <li><strong>Commit capital.</strong> Set a separate vault commitment for the agreement ID. Activation moves the cap from available to reserved liquidity. A draw consumes the reservation, and unused cash from it becomes available again. An unused Active agreement releases its reservation when closed.</li>
            <li><strong>Track payments and available cash.</strong> The vault credits repayments to the lender’s available cash. Protocol withdrawals are limited to available cash, with reserved funds excluded.</li>
          </ol>
        </section>

        <section className={styles.section} id="observers" aria-labelledby="observer-heading">
          <h2 id="observer-heading">Observers and evaluators</h2>
          <p>Open the guided demonstration without connecting a wallet. Start with the recorded agreement and follow the receipts in order.</p>
          <ol>
            <li>Review the agreement terms and the Unichain collateral lock. Follow the Base attestation evidence to see how the lock was verified.</li>
            <li>Match the Base risk signal to the Lasna observation and callback request. Then inspect the Base receiver result and draw event for the execution outcome.</li>
            <li>Confirm the recorded 200 cMOCK draw and simulated market debt reduction from 800 to 600 cMOCK. Review the repayment and final closure receipts.</li>
          </ol>
          <p>Receipt links in the demonstration open Base Sepolia Basescan, Unichain Sepolia Uniscan and Lasna Reactscan. Live activity and agreement lookups are separate from the recorded timeline.</p>
          <div className={styles.links}>
            <Link href="/dashboard/demo">Open historical execution evidence</Link>
            <Link href="/dashboard/activity?mode=live">Inspect live testnet activity</Link>
          </div>
        </section>

        <section className={styles.section} id="lifecycle" aria-labelledby="lifecycle-heading">
          <h2 id="lifecycle-heading">Agreement lifecycle</h2>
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
      </MarketingContainer>
    </main>
    <MarketingFooter />
  </MarketingShell>;
}
