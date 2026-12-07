# Phase D1/D2 cinematic hero verification

**PHASE D1/D2 READY FOR VISUAL APPROVAL.** The captured hero is the actual local production build, using the existing static artwork. No animation playback is claimed.

## Artwork and visual comparison

The supplied [approved reference](approved-reference.png) and [side-by-side comparison](reference-vs-implementation.png) show the original orbital and filament artwork. The implemented hero reuses the original desktop and mobile WebP stills, retaining the cropped sphere, curves, lower-right filaments, lights and central negative space. The editable source remains in `frontend/artwork/covenant-immersive-hero/`; the existing SVG fallback, responsive stills, and `HeroArtwork` / `RiveHeroArtwork` integration remain intact.

The deliberate differences from the original mockup are Manrope rather than its serif face, navigational controls and accessible calls to action, plus responsive headline wrapping. At 320px a restrained artwork-only black gradient improves supporting-text contrast without changing the asset. The original mockup itself is not an exact representation of the responsive accessible HTML layout.

## Rive export

`frontend/public/animations/covenant-immersive-hero.riv` is absent, and the Rive CLI is not currently available on PATH or in the inspected local executable locations. A runtime-compatible export could not be generated or tested in this environment. The artwork README records an earlier isolated CLI publish attempt stopped at “Not logged in”; the static render is not evidence of a valid runtime export. The unrelated `covenant-capital-flow.riv` is not used as a substitute.

When an operator with Rive CLI access is ready, follow the exact isolated login and local-publish commands in `frontend/artwork/covenant-immersive-hero/README.md`, using the existing two RML sources and `rive.yaml`. Install the resulting signed hero file at the documented public path, then verify both artboards, playback, reduced motion, pause, offscreen behavior and failure fallback in a separate authorized stage. Do not share credentials. No Rive runtime playback was tested in this stage.

## Browser evidence

- `hero-320.png`, `hero-375.png`, `hero-390.png`, `hero-425.png`, `hero-768.png`, `hero-1024.png`, `hero-1440.png`, and `hero-1920.png` are viewport captures of the production build. Heights and per-viewport data are in `measurements.json`.
- `mobile-menu-375.png` shows the open mobile menu. Escape returned focus to the menu button; anchors target existing `#protocol`, `#architecture`, and dashboard routes.
- `static-reduced-motion-375.png` shows the complete still with reduced motion enabled. No hero canvas or Rive runtime was present because the signed export is absent.
- No sampled document overflow, incomplete artwork, or CTA outside the hero was detected. Image selection used the mobile still at 320–768 portrait and desktop still at 1024–1920. Static images are decorative (`alt=""`); headline and supporting copy are real HTML text.
- The actual rendered artwork background was sampled under the entire headline and lead bounding rectangles with text hidden. `contrast-results.json` records conservative minimum ratios of 16.42:1 for the headline and 9.43:1 for the supporting copy across the sampled viewports; this does not substitute for a complete accessibility audit. Axe scans at 320, 375 and 1440 produced no violations; color contrast was marked incomplete by axe because of imagery and was assessed separately as above. Focus and menu close behavior were verified in Chromium.
- On an unthrottled local production server in a headless Chromium-based browser, sequential viewport loads observed LCP of 60–184 ms and CLS 0 over the approximately 1.1-second capture window; results may include warm cache and are not real-user or mobile-network benchmarks. A separate cache-disabled local 375px observation showed no layout shift after font preloading. The desktop still is approximately 40 KB and mobile approximately 29 KB on disk. No Rive animation performance was measured.

## Regression and preview

Lint, typecheck, all 15 frontend tests, the existing mock-browser financial regression suite, production build and `git diff --check` passed. The build retains the known multiple-lockfile workspace-root warning. Financial integration was exercised only through mocked responses; no transaction was signed or sent.

To preview current source locally from the repository root:

```sh
cd /home/topg/covenant/frontend
npm run dev -- --port 3278
```

Open `http://localhost:3278/`. If that port is already occupied, stop the older server or choose a free port and use that URL. This document does not authorize Phase D3, a commit, push or deployment.
