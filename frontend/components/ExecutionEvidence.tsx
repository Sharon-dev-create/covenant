import Link from 'next/link';

const agreement = '0xeb989f85b80f2e0edf99d8535d8df2ad0a670711422c8182ef0b2d626bd6c4be';
const base = 'https://sepolia.basescan.org/tx/';
const lasna = 'https://lasna.reactscan.net/tx/';
const unichain = 'https://sepolia.uniscan.xyz/tx/';
const steps = [
  ['Collateral locked', 'Unichain Sepolia · 1301', '0.001 test ETH was locked for the replacement agreement.', unichain, '0x339304681bc6b71dd36d4cc3d7ffb1b340ce85705930e6f27f9670f22fb5dcec'],
  ['Collateral evidence accepted', 'Base Sepolia · 84532', 'The trusted committee attestation was renewed against the finalized lock.', base, '0x0e290de363e7bd80482574be2489b6d6177d8e9fcec20c4a31933e190b0b034a'],
  ['Agreement activated', 'Base Sepolia · 84532', '300 cMOCK was reserved from the lender’s 1,000 cMOCK.', base, '0xc9d7ffe2ef3bcdd26e520e326e4d43218fe85fb4ad35fd00f984e2d7603e841f'],
  ['Financial risk signal', 'Base Sepolia · 84532', 'The simulated market reached a 1.05 health factor with 800 cMOCK of debt.', base, '0x8c6f12f005ceb6213b938855bb145485c8323baf157ae04ca226ae06f3728340'],
  ['Reactive observation and callback request', 'Reactive Lasna · 5318007', 'Reactive observed the signal and requested one callback. A request alone is not delivery.', lasna, '0x86c5f1da15a7117260bf1b85a19ccb06d405ec7ea768a944820c9f62bf48ab80'],
  ['Authenticated callback and autonomous draw', 'Base Sepolia · 84532', 'The receiver executed the callback; 200 cMOCK repaid the simulated market and created Covenant principal.', base, '0x6160a0534215343850665d207eb75931b2f39825e49ca625173ef8b6ae1bc621'],
  ['Borrower repayment', 'Base Sepolia · 84532', 'The borrower repaid principal and interest. Two base units remained after interest accrued during inclusion.', base, '0x1eb0ae8fe5a2bb41b1df70dd41e2ef5ec7d13b137e904393d85a33069c8b7572'],
  ['Corrective repayment and closure', 'Base Sepolia · 84532', 'A separately authorized two-unit payment cleared the remainder and closed the agreement.', base, '0x2c197c8004f7fb9a9a77e4f22179cb446e71db28c26d7e90e8347d628074f578'],
] as const;
const facts = [
  ['Initial lender liquidity', '1,000 cMOCK'], ['Committed liquidity', '300 cMOCK'], ['Autonomous draw', '200 cMOCK'],
  ['Simulated market debt', '800 → 600 cMOCK'], ['Simulated market health', '1.05 → 1.40'], ['Principal repaid', '200 cMOCK'],
  ['Interest paid', '0.001141 cMOCK'], ['Final lender liquidity', '1,000.001141 cMOCK'], ['Outstanding principal / interest', '0 / 0 cMOCK'],
  ['Reserved liquidity', '0 cMOCK'], ['Agreement', 'Closed'], ['Lifetime principal created', '200 cMOCK'],
] as const;

export function ExecutionEvidence() {
  return <section className="evidence" aria-labelledby="evidence-heading">
    <div className="evidence-intro"><span className="evidence-kicker">Verified historical testnet evidence</span>
      <h2 id="evidence-heading">A complete financial lifecycle</h2>
      <p>Follow the recorded transactions across three chains. No wallet, testnet funds or transaction is needed. These are historical results, not a live contract read.</p>
      <Link className="text-link" href={'/dashboard/agreements/' + agreement + '?mode=live'}>Read the agreement’s current testnet state →</Link>
    </div>
    <dl className="evidence-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <h3>Execution timeline</h3>
    <ol className="evidence-steps">{steps.map(([title, chain, description, explorer, hash], i) => <li key={title}>
      <span className="evidence-number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
      <div><p className="evidence-chain">{chain}</p><h4>{title}</h4><p>{description}</p>
      <a href={explorer + hash} target="_blank" rel="noopener noreferrer">View transaction <span className="evidence-hash">{hash}</span> <span className="sr-only">(opens in a new tab)</span> ↗</a></div>
    </li>)}</ol>
    <aside className="evidence-disclosure" aria-label="Testnet limitations"><h3>Testnet limitations</h3><p>cMOCK, the external market and oracle valuation are simulated. Collateral evidence uses a trusted committee controlled in one developer trust domain; it is not an independent consensus proof. The collateral vault is lock-only: release and production cross-chain recovery are unsupported. A borrower-to-vault allowance of 0.026257 cMOCK remained at the verified closeout snapshot. Callback delivery time is not guaranteed.</p></aside>
  </section>;
}
