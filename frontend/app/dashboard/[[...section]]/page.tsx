import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Brand, ModeIndicator, PageHeader, Panel } from '../../../components/ui';
import { Navigation } from '../../../components/navigation';
import { ThemeToggle } from '../../../components/theme-toggle';
import { LiveFinancial } from '../../../components/live-financial';
import { WalletControl, WalletProvider } from '../../../components/wallet';
import { DashboardContent, pageCopy, resolveView } from '../../../components/dashboard';
import { demoProvider } from '../../../lib/demo';
import { marketingFontVariables } from '../../../lib/marketing/fonts';
import { loadFinancialConfiguration } from '../../../lib/financial-environment';
import { HistoricalOverview } from '../../../components/HistoricalOverview';

const guidance = {
  agreements: ['borrowers', 'Guide to credit agreements'],
  detail: ['lifecycle', 'Guide to agreement states and repayment'],
  create: ['borrowers', 'Guide to creating agreement terms'],
  liquidity: ['lenders', 'Guide to lender liquidity'],
  collateral: ['collateral-verification', 'Guide to collateral verification'],
  activity: ['observers', 'Guide to reading callback evidence'],
  demo: ['observers', 'Guide to the historical demonstration'],
} as const;

type Props = {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ mode?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = resolveView((await params).section ?? []);
  return { title: view ? pageCopy[view].title : 'Page unavailable' };
}

export default async function Dashboard({ params, searchParams }: Props) {
  const [{ section = [] }, { mode }] = await Promise.all([params, searchParams]);
  const view = resolveView(section);
  if (!view) notFound();
  const live = mode === 'live' && view !== 'demo';
  const historicalOverview = view === 'overview' && mode !== 'live' && mode !== 'simulated';
  const copy = pageCopy[view];
  const help = view === 'overview' ? null : guidance[view];
  const demo = live ? null : (await demoProvider.read()).data;
  if (view === 'detail' && demo && !demo.agreements.some(agreement => agreement.id === section[1])) notFound();
  const returnPath = view === 'detail' ? '/dashboard/agreements' : '/dashboard' + (section.length ? '/' + section.join('/') : '');
  const modePath = view === 'demo' ? '/dashboard' : returnPath;
  const liveDescriptions = {
    overview: 'Read verified testnet vault cash and collateral custody.',
    agreements: 'Inspect registered terms and current Base Sepolia debt by agreement ID.',
    detail: 'Inspect deployed agreement terms and current debt.',
    create: 'Prepare and validate unsigned agreement terms against the deployed manager.',
    liquidity: 'Read vault totals and connected lender balances from Base Sepolia.',
    collateral: 'Read the lock-only vault on Unichain Sepolia.',
    activity: 'Inspect source-chain logs, financial execution events and transaction receipts.',
  };

  let configuration;
  try {
    configuration = loadFinancialConfiguration();
  } catch {
    // Keep existing evidence accessible while disabling wallet integration.
  }
  const environment = configuration?.environment ?? 'unavailable';
  const testLabel = {
    historical: null, mocked: 'Mocked fixtures', local: 'Local blockchain fixtures', unavailable: 'Financial configuration unavailable',
  }[environment];

  const fixtureParties = configuration?.environment === 'local' && configuration.agreementFixture ? {
    borrower: configuration.agreementFixture.borrower,
    lender: configuration.agreementFixture.lender,
    ...(configuration.reporterFixture ? { reporter: configuration.reporterFixture } : {}),
  } : undefined;
  return <WalletProvider fixtureParties={fixtureParties} environment={environment} account={configuration?.environment === 'local' ? configuration.account : undefined}><div className={`shell ${marketingFontVariables}`}>
    <header className="console-header">
      <div className="console-masthead">
        <Brand />
        <div className="console-context">
          <div className="topbar-mode">{view === 'demo' || historicalOverview ? <span className="mode">Historical evidence</span> : <ModeIndicator live={live} />}<Link className="text-link" href={modePath + (live ? '' : '?mode=live')}>{live ? 'View demonstration' : 'View live testnet'}</Link></div>
          <div className="console-actions"><ThemeToggle /><WalletControl /></div>
        </div>
      </div>
    </header>
    <div className="console-layout">
      <Navigation live={live} />
    <div className="workspace">
      <main id="main" className={view === 'overview' ? 'dashboard dashboard-overview' : 'dashboard'} tabIndex={-1}>
        {testLabel && <div className="demo-note"><strong>{testLabel}</strong></div>}
        <PageHeader title={copy.title}>{live ? liveDescriptions[view] : copy.description}</PageHeader>
        {help && <Link className="text-link button button-ghost" href={'/how-to-use#' + help[0]}>{help[1]}</Link>}
        {view === 'overview' && !historicalOverview && <section className="overview-proof" aria-labelledby="overview-proof-title">
          <div><p className="overview-proof-kicker">Verified historical execution · Testnet</p>
            <h2 id="overview-proof-title">A complete financial lifecycle</h2>
            <p>Follow the authenticated Reactive callback, 200 cMOCK draw and borrower repayment across three networks.</p></div>
          <Link className="button overview-proof-link" href="/dashboard/demo">Explore execution evidence <span aria-hidden="true">↗</span></Link>
        </section>}
        {!live && view !== 'demo' && !historicalOverview && <div className="demo-note"><strong>Simulated data</strong><span>Pre-execution snapshot</span></div>}
        {!live && view === 'create' && <Panel title="Agreement creation">
          <p>Review sample terms in demonstration mode, or switch to the live testnet to prepare an unsigned agreement draft.</p>
          <Link className="text-link" href="/dashboard/agreements/create?mode=live">Prepare unsigned testnet terms</Link>
        </Panel>}
        {historicalOverview ? <HistoricalOverview /> : demo ? <DashboardContent view={view} agreementId={section[1]} overview={demo} /> : <LiveFinancial view={view} agreementId={section[1]} historical={environment === 'historical'} />}
      </main>
      <footer className="brand-footer console-footer"><Brand size={24} /></footer>
    </div>
    </div>
  </div></WalletProvider>;
}
