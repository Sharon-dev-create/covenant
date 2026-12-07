import { HomepageStory } from '../components/marketing/HomepageStory';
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
        <HomepageStory />
      </main>
      <MarketingFooter />
    </MarketingShell>
  );
}
