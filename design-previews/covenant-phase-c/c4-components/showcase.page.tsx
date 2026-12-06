import { MarketingShell } from '../../components/marketing/MarketingShell';
import { MarketingButton } from '../../components/marketing/MarketingButton';
import { AgreementStatus, Allocation, DataNotice, Network, Panel, ResponsiveTable, StatusIndicator, TokenAmount, TransactionStatus } from '../../components/ui';
import { WalletControl, WalletProvider } from '../../components/wallet';
import { ThemeToggle } from '../../components/theme-toggle';

export default function Showcase() {
  return <MarketingShell><WalletProvider><main id="main" className="workspace dashboard" tabIndex={-1}>
    <header className="page-header"><h1>Component showcase</h1><p>Isolated UI fixtures. Values and wallet responses are synthetic.</p></header>
    <Panel title="Actions and wallet"><div className="wallet-actions"><MarketingButton href="/dashboard">Primary action</MarketingButton><MarketingButton href="/dashboard" variant="secondary">Secondary action</MarketingButton><MarketingButton href="/dashboard" variant="ghost">Text action</MarketingButton><MarketingButton type="button">Marketing button</MarketingButton><MarketingButton href="https://example.com/" variant="secondary">External link</MarketingButton><button className="button" type="button">Dashboard action</button><button className="button" disabled>Unavailable</button><MarketingButton disabled>Disabled primary</MarketingButton><ThemeToggle /><WalletControl /></div></Panel>
    <Panel title="Inputs and network"><form className="live-form"><label>Amount (cMOCK base units)<input name="amount" placeholder="Enter amount" inputMode="numeric" /></label><label>Network<select defaultValue="base"><option value="base">Base Sepolia</option><option value="unichain">Unichain Sepolia</option></select></label><button className="button" type="button">Review unsigned draft</button></form><p>Illustrative input. No transaction is created.</p></Panel>
    <Panel title="Financial information"><Allocation free={700000000n} reserved={300000000n} /><p>Outstanding obligation: <TokenAmount value={200000000n} />. <Network network="base" /></p><ResponsiveTable headers={['Position','Amount','Status']}><tr><td>Illustrative position</td><td><TokenAmount value={200000000n} /></td><td><AgreementStatus status="Active" /></td></tr></ResponsiveTable></Panel>
    <Panel title="Receipt and status"><div className="event-meta"><TransactionStatus status="pending" /><TransactionStatus status="confirmed" /><TransactionStatus status="failed" /></div><p role="status"><StatusIndicator status="Reverted" /> receipt. Check the public receipt before drawing a conclusion.</p><details className="live-envelope"><summary>Inspect unsigned transaction draft</summary><pre tabIndex={0} aria-label="Unsigned transaction draft">{'{ "fixture": "unsigned" }'}</pre></details></Panel>
    <DataNotice kind="loading" /><DataNotice kind="empty" /><DataNotice kind="failed" />
  </main></WalletProvider></MarketingShell>;
}
