import { ArchitectureSection } from '../components/marketing/ArchitectureSection';
import { HeroCinematic } from '../components/marketing/HeroCinematic';
import { MarketingFooter } from '../components/marketing/MarketingFooter';
import { MarketingNav } from '../components/marketing/MarketingNav';
import { MarketingShell } from '../components/marketing/MarketingShell';

export default function Home() {
  return (
    <MarketingShell>
      <MarketingNav />
      <main id="main" tabIndex={-1}>
        <HeroCinematic />
        <ArchitectureSection />
      </main>
      <MarketingFooter />
    </MarketingShell>
  );
}
