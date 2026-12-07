# Covenant design-system reference

This reference records the approved Phase C dark foundation. Production source of truth: `frontend/app/design-system.css` and the associated application styles. It does not approve a redesign of the existing light theme.

## Typography

For the application and supporting UI, use the locally distributed Manrope faces at 400 and 700 only. The approved marketing display exception is recorded below. The four application type scales are: display `clamp(40px, 4.45vw, 64px)` / 1.08; heading `clamp(24px, 2.23vw, 32px)` / 1.22; body 16px / 1.5; small UI 14px / 1.45. Financial values, table cells, inputs and wallet accounts use tabular numerals. Code and transaction drafts inherit Manrope. Use semantic headings and readable complete identifiers.

## Dark colors and spacing

- Base `#0B090D`; main text `#F4F0EA`; action accent `#A855F7`; surface `#1A151F`; supporting text `#B8B1BE`.
- Keep meaning in words and icons as well as color. Use text and non-text contrast checks for new states.
- Use the 4px spacing scale (4, 8, 12, 16, 24, 32, 48, 64px), 2px control radius and 48px minimum height for application-owned interactive controls. Maximum outer content width is 1200px, with 48px page inset reduced to 20px at 600px and below. Dashboard navigation is 220px at desktop widths.

## Components and interaction

Use `.button` for actions, `.button primary` for the primary action, and `.button button-ghost` only where the ghost variant is appropriate. `MarketingButton` adapts links and buttons without changing their semantics. Reuse `StatusIndicator`, `DataNotice`, `Panel`, `TokenAmount`, `Network`, `ResponsiveTable` and the existing wallet/form components rather than cloning styles. Example: `<button className="button primary" type="button">Continue</button>` and `<StatusIndicator status="Pending" />`.

Supply labels and accessible names; preserve keyboard access, visible focus, meaningful disabled/loading/error/status messages and live regions. Scrollable tables and transaction drafts must remain keyboard accessible. Use boundaries where they are needed for focus, inputs and financial clarity. Honor reduced-motion preferences. Browser-owned wallet extensions and native popup menus remain outside application styling.

## Application restrictions and exceptions

For the dashboard and financial application, avoid decorative gradients, glass, shadows, animations, ornamental line art, dividers, excessive borders, nested cards, pills, monospace, extra type weights and user-facing em dashes. Functional focus outlines, form boundaries and financial warnings remain. Existing inactive design previews and unmounted artwork are not part of the active dark interface. The missing immediate-C2 draft baseline is a historical evidence exception explicitly accepted by the operator. Do not treat a light-theme palette as part of the five-color dark palette; preserve the existing toggle pending a separately approved light-theme review.


## Approved marketing creative direction for Phase D

The operator's cinematic hero amendment is authoritative for the marketing homepage. The Phase C foundation remains applicable to shared branding, Manrope typography, accessible controls and the financially precise application dashboard. Its decorative restrictions apply to the dashboard; they do not require a visually plain marketing experience.

The primary visual reference is `covenant-immersive-hero-mockup.png` (operator reference located at `/home/topg/covenant-screenshots/covenant-immersive-hero-mockup.png`; the operator also supplied the same composition as an image). Its distinguishing composition is an upper-left cropped violet orbital sphere, fine flowing curves, layered lower-right filaments, restrained illuminated points, deep central negative space, a large centered headline and concise supporting copy in a full-viewport hero. Retain this direction rather than replacing it with generic blobs, stock imagery or conventional SaaS artwork. The original amendment required separate approval before replacing Manrope; Cormorant Garamond Regular was subsequently approved for the marketing display roles described below.

Marketing artwork may use controlled atmospheric gradients, orbital and geometric curves, filaments, illumination, glow, artwork-specific color variations, layered depth and restrained Rive or scroll-driven transitions. Keep UI colors controlled and do not carry those decorative exceptions into the dashboard. Motion must remain slow and intentional, not interfere with reading, and must support reduced motion and a static fallback. No scroll hijacking or gratuitous particles. Favor responsive, lower-power operation.

The homepage story should progress through the immersive hero, the liquidity problem, how Covenant works, cross-chain architecture, implemented capabilities and a closing action. Use selective artwork, verified claims and minimal redundant labels or card grids.

### Existing assets and constraints

- Editable desktop and mobile Rive sources: `frontend/artwork/covenant-immersive-hero/scene.rml` and `mobile.rml`; static vector fallback: `frontend/artwork/covenant-immersive-hero/fallback.svg`. See the adjacent README for artboards and motion details.
- Existing responsive stills: `frontend/public/images/covenant-immersive-desktop.webp` and `covenant-immersive-mobile.webp`; existing desktop and mobile reference captures are `/home/topg/covenant-screenshots/covenant-immersive-hero-desktop.png` and `covenant-immersive-hero-mobile.png`. Those operator-local screenshots are not repository assets.
- `HeroArtwork.tsx` provides the responsive still and conditionally mounts `RiveHeroArtwork.tsx`. The latter implements reduced-motion handling, visibility suspension, a pause control and runtime failure fallback. `HeroCinematic.tsx` does not currently mount that artwork.
- The signed `frontend/public/animations/covenant-immersive-hero.riv` is absent; the existing artwork README records an export blocked at Rive CLI login. Do not claim live cinematic playback is available or assume the unrelated `covenant-capital-flow.riv` is the hero export. Evaluate the existing static fallback and export requirements when Phase D is authorized.

This amendment records direction only. Phase D implementation remains gated on Phase C functional acceptance. The previously identified repayment-draft and unsupported-chain issues were remediated; historical and current evidence is in `final-verification/blocker-resolution/BLOCKER-RESOLUTION.md`. No financial workflow, contract, wallet, API or dashboard change is authorized by the marketing exception.


## Approved marketing display typography

Cormorant Garamond Regular 400 is approved for the marketing hero and major editorial marketing section headings in subsequent authorized phases. The hero uses the locally hosted Latin WOFF2 and its SIL Open Font License in `frontend/public/fonts/`. Manrope remains authoritative for supporting copy, navigation, buttons, forms, financial values, tables, dashboard headings and all application financial interfaces. This exception does not approve additional typefaces or a dashboard redesign. The alternate-typeface comparison remains preserved as historical review evidence.
