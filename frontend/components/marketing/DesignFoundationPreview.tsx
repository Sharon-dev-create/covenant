import { CovenantLogo } from '../CovenantLogo';
import { EditorialHeading } from './EditorialHeading';
import { GrainOverlay } from './GrainOverlay';
import { GridBackdrop } from './GridBackdrop';
import { MarketingButton } from './MarketingButton';
import { MarketingContainer } from './MarketingContainer';
import { MarketingShell } from './MarketingShell';
import { SectionDivider } from './SectionDivider';
import { SectionLabel } from './SectionLabel';
import { SectionShell } from './SectionShell';
import styles from './DesignFoundationPreview.module.css';

const palette = [
  { name: 'Background', value: '#0B090D', token: '--mkt-bg' },
  { name: 'Surface', value: '#141017', token: '--mkt-surface' },
  { name: 'Alternate surface', value: '#1A151F', token: '--mkt-surface-alt' },
  { name: 'Primary purple', value: '#8B20DE', token: '--mkt-purple' },
  { name: 'Secondary purple', value: '#A855F7', token: '--mkt-purple-soft' },
  { name: 'Orange highlight', value: '#E68B55', token: '--mkt-orange' },
  { name: 'Primary text', value: '#F4F0EA', token: '--mkt-text' },
  { name: 'Muted text', value: '#B8B1BE', token: '--mkt-text-muted' },
  { name: 'Architectural border', value: 'rgba(244,240,234,0.12)', token: '--mkt-border' },
] as const;

export function DesignFoundationPreview() {
  return (
    <MarketingShell>
      <main id="main" tabIndex={-1} className={styles.main}>
        <section className={styles.hero}>
          <GridBackdrop />
          <GrainOverlay />
          <div className={styles.heroGlow} aria-hidden="true" />
          <MarketingContainer className={styles.heroInner}>
            <div className={styles.heroTop}>
              <div className={styles.brandLockup}>
                <CovenantLogo variant="wordmark" size={30} />
                <span className={styles.previewTag}>M1 Design Foundation</span>
              </div>
              <p className={styles.heroMeta}>Development preview / not a public production route</p>
            </div>
            <SectionLabel>Visual system</SectionLabel>
            <EditorialHeading as="h1" size="display" className={styles.heroTitle}>
              Covenant
              <span className={styles.heroTitleMuted}>Design Foundation</span>
            </EditorialHeading>
            <p className={styles.heroLead}>
              Cinematic, editorial primitives for Covenant&apos;s marketing experience. This preview validates
              tokens, typography, layout, texture, and accessibility foundations before M2 homepage implementation.
            </p>
            <div className={styles.heroActions}>
              <MarketingButton href="/dashboard/demo">Guided demonstration</MarketingButton>
              <MarketingButton href="/dashboard" variant="secondary">Open dashboard</MarketingButton>
            </div>
          </MarketingContainer>
        </section>

        <SectionDivider />

        <SectionShell aria-labelledby="palette-title" borderBottom>
          <div className={styles.sectionIntro}>
            <SectionLabel>01 / Palette</SectionLabel>
            <EditorialHeading id="palette-title" as="h2" size="h2">
              Controlled contrast, restrained color.
            </EditorialHeading>
            <p className={styles.sectionBody}>
              Marketing tokens are scoped to the marketing shell and do not replace existing dashboard or
              financial status variables.
            </p>
          </div>
          <div className={styles.paletteGrid} role="list" aria-label="Marketing color palette">
            {palette.map((item) => (
              <article key={item.token} className={styles.swatch} role="listitem">
                <div className={styles.swatchColor} style={{ background: item.value }} />
                <div className={styles.swatchMeta}>
                  <p className={styles.swatchName}>{item.name}</p>
                  <p className={styles.swatchValue}>{item.value}</p>
                  <p className={styles.swatchToken}>{item.token}</p>
                </div>
              </article>
            ))}
          </div>
        </SectionShell>

        <SectionShell aria-labelledby="type-title" borderBottom>
          <div className={styles.split}>
            <div className={styles.sectionIntro}>
              <SectionLabel>02 / Typography</SectionLabel>
              <EditorialHeading id="type-title" as="h2" size="h2">
                Editorial voice, technical clarity.
              </EditorialHeading>
              <p className={styles.sectionBody}>
                Display headings use Instrument Serif. Body text uses Geist. Technical labels use Geist Mono.
              </p>
            </div>
            <div className={styles.typeStack}>
              <div className={styles.typeSample}>
                <p className={styles.sampleLabel}>Display / Instrument Serif</p>
                <p className={styles.displaySample}>Capital committed.</p>
              </div>
              <div className={styles.typeSample}>
                <p className={styles.sampleLabel}>Heading / Instrument Serif</p>
                <p className={styles.headingSample}>Cross-chain financial infrastructure.</p>
              </div>
              <div className={styles.typeSample}>
                <p className={styles.sampleLabel}>Body / Geist</p>
                <p className={styles.bodySample}>
                  Covenant is presented as a precise, testnet-grounded protocol experience. Marketing language
                  should remain clear, measured, and free from fabricated production claims.
                </p>
              </div>
              <div className={styles.typeSample}>
                <p className={styles.sampleLabel}>Technical / Geist Mono</p>
                <p className={styles.monoSample}>CHAIN_ID: 84532 / BASE_SEPOLIA / READ_ONLY</p>
              </div>
            </div>
          </div>
        </SectionShell>

        <SectionShell aria-labelledby="components-title" borderBottom>
          <div className={styles.sectionIntro}>
            <SectionLabel>03 / Primitives</SectionLabel>
            <EditorialHeading id="components-title" as="h2" size="h2">
              Composable marketing components.
            </EditorialHeading>
          </div>
          <div className={styles.componentGrid}>
            <div className={styles.componentCard}>
              <p className={styles.sampleLabel}>Buttons</p>
              <div className={styles.buttonRow}>
                <MarketingButton>Primary action</MarketingButton>
                <MarketingButton variant="secondary">Secondary action</MarketingButton>
                <MarketingButton variant="ghost">Ghost action</MarketingButton>
              </div>
            </div>
            <div className={styles.componentCard}>
              <p className={styles.sampleLabel}>Section label</p>
              <SectionLabel>Protocol architecture</SectionLabel>
              <p className={styles.componentNote}>
                Labels use monospace typography, restrained purple rules, and uppercase tracking.
              </p>
            </div>
            <div className={styles.componentCard}>
              <p className={styles.sampleLabel}>Divider</p>
              <SectionDivider />
              <div className={styles.dividerSpacer} />
              <SectionDivider strong />
              <p className={styles.componentNote}>Thin rules establish rhythm without heavy card borders.</p>
            </div>
          </div>
        </SectionShell>

        <SectionShell aria-labelledby="layout-title" borderBottom>
          <div className={styles.sectionIntro}>
            <SectionLabel>04 / Layout</SectionLabel>
            <EditorialHeading id="layout-title" as="h2" size="h2">
              Architectural space and grid.
            </EditorialHeading>
          </div>
          <div className={styles.layoutDemo}>
            <div className={styles.layoutFrame}>
              <GridBackdrop density="dense" faded />
              <div className={styles.layoutFrameInner}>
                <p className={styles.sampleLabel}>Full-width section / contained content</p>
                <div className={styles.layoutColumns}>
                  <div className={styles.layoutBlock}>
                    <p className={styles.layoutBlockTitle}>Editorial column</p>
                    <p className={styles.layoutBlockBody}>Large type, generous spacing, and a clear narrative axis.</p>
                  </div>
                  <div className={styles.layoutBlock}>
                    <p className={styles.layoutBlockTitle}>Structured column</p>
                    <p className={styles.layoutBlockBody}>Supporting detail aligned to a thin architectural grid.</p>
                  </div>
                </div>
              </div>
            </div>
            <div className={styles.containerSpec}>
              <p className={styles.sampleLabel}>Container widths</p>
              <div className={styles.specRow}><span>Default</span><span>88rem max</span></div>
              <div className={styles.specRow}><span>Narrow</span><span>52rem max</span></div>
              <div className={styles.specRow}><span>Section spacing</span><span>clamp(4.5rem, 8vw, 8rem)</span></div>
              <div className={styles.specRow}><span>Gutters</span><span>clamp(1rem, 4vw, 3rem)</span></div>
            </div>
          </div>
        </SectionShell>

        <SectionShell aria-labelledby="texture-title">
          <div className={styles.texturePanel}>
            <GridBackdrop />
            <GrainOverlay />
            <div className={styles.textureContent}>
              <SectionLabel>05 / Texture</SectionLabel>
              <EditorialHeading id="texture-title" as="h2" size="h2">
                Subtle grain. Quiet light.
              </EditorialHeading>
              <p className={styles.sectionBody}>
                Decorative layers are static, pointer-inert, and hidden from assistive technology. Orange is
                reserved as a sparse highlight.
              </p>
              <p className={styles.orangeNote}><span className={styles.orangeDot} aria-hidden="true" />Orange highlight reserved for rare emphasis.</p>
            </div>
          </div>
        </SectionShell>
      </main>
    </MarketingShell>
  );
}
