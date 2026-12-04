import Link from 'next/link';

const metrics = [
  { value: '200', unit: 'cMOCK', label: 'Autonomously deployed', detail: 'Purpose-bound market repayment' },
  { value: '25%', unit: '', label: 'Simulated debt reduction', detail: '800 → 600 cMOCK' },
  { value: '100%', unit: '', label: 'Principal repaid', detail: '200 cMOCK returned to the vault' },
  { value: '1,000.001141', unit: 'cMOCK', label: 'Final lender liquidity', detail: 'Including 0.001141 cMOCK interest' },
] as const;

export function HistoricalOverview() {
  return <div className="historical-overview">
    <section className="historical-hero" aria-labelledby="historical-title">
      <div className="historical-hero-copy"><span className="historical-eyebrow"><i aria-hidden="true" /> Verified historical execution · Testnet</span>
        <h2 id="historical-title">Capital ready.<br /><em>When it mattered.</em></h2>
        <p>A precommitted backstop, an authenticated Reactive callback, and a completed borrower repayment — recorded across three testnets.</p>
        <div className="historical-actions"><Link className="historical-primary" href="/dashboard/demo">Explore the execution <span aria-hidden="true">↗</span></Link><Link className="historical-secondary" href="/dashboard?mode=live">View current testnet state →</Link></div>
      </div>
      <div className="historical-status"><span className="historical-status-label">Agreement outcome</span><strong>Closed</strong><span className="historical-status-line"><i aria-hidden="true" /> Fully repaid</span><div><span>Outstanding debt</span><b>0 cMOCK</b></div><div><span>Reserved liquidity</span><b>0 cMOCK</b></div></div>
    </section>
    <div className="historical-section-heading"><div><span>THE RECORDED OUTCOME</span><h2>Execution at a glance</h2></div><p>Historical evidence, not current wallet balances.</p></div>
    <section className="historical-metrics" aria-label="Verified historical results">{metrics.map(item => <article key={item.label}><p>{item.label}</p><strong>{item.value}{item.unit && <small> {item.unit}</small>}</strong><span>{item.detail}</span></article>)}</section>
    <section className="historical-route" aria-labelledby="historical-route-title"><div><span className="historical-eyebrow">Three networks · One coordinated path</span><h2 id="historical-route-title">From collateral to closure</h2><p>The market and oracle are simulated; the callback and financial state transitions are actual testnet transactions.</p></div><ol><li><span>01</span><div><b>Unichain Sepolia</b><small>Collateral locked</small></div></li><li><span>02</span><div><b>Reactive Lasna</b><small>Signal observed · callback requested</small></div></li><li><span>03</span><div><b>Base Sepolia</b><small>Draw executed · agreement repaid</small></div></li></ol></section>
    <div className="historical-footnote"><p>Testnet only. The external market, cMOCK and oracle valuation are simulated. Collateral is lock-only and the attestor committee is trusted.</p><Link href="/dashboard?mode=simulated">Explore the simulated scenario →</Link></div>
  </div>;
}
