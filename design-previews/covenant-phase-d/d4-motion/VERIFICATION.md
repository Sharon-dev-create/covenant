# Phase D4 motion verification

## Status

- D4.1 Foundation: native IntersectionObserver and finite CSS animations; no dependency added. Content and diagrams are present without JavaScript.
- D4.2 Hero: PARTIAL. The approved desktop and mobile stills remain. The editable RML sources are in `frontend/artwork/covenant-immersive-hero/`; the signed `.riv` runtime export is absent. Export requires an authorized Rive CLI login and the isolated procedure in that directory's README. No Rive playback is claimed.
- D4.3 Story: one-shot artwork, path and evidence movement triggered on entry. No scroll hijacking, pinning or continuous decorative loop. Animations pause when the document is hidden.
- D4.4 Lifecycle and architecture: staged path/node emphasis and desktop signal markers; mobile uses vertical progression. The distinct committee-attestation and signal/callback routes remain explicit.
- D4.5 Verification: partially complete; see limitations below.

## Evidence

Local browser frame captures, encoded as WebM, are `desktop-motion.webm`, `mobile-motion.webm`, `architecture-motion.webm` and `lifecycle-motion.webm`. These are short section captures sampled at approximately 7 frames per second, not continuous full-homepage recordings or real-time performance measurements. No hero playback recording exists because the signed export is unavailable. `reduced-motion.png` and `reduced-motion.json` record reduced-motion emulation (no triggered story animations or running animations).

The production-browser checks covered widths 320, 375, 390, 425, 768, 1024, 1440 and 1920; no horizontal overflow, sampled clipped text, unnamed controls or broken in-page anchors were detected. Mobile navigation and keyboard focus restoration passed. Full browser results are in `browser-results.json`. Artwork-backed contrast still requires manual checking; automated contrast cannot certify the brightest composited states. External explorer availability was not verified.

Lint, typecheck, 15 frontend tests, mock-wallet financial browser regression, production build and `git diff --check` passed. The existing multiple-lockfile warning remains. No real transactions were signed or broadcast.

## Performance and limitations

Production static chunk directory size increased from 1,154,436 to 1,159,187 bytes (+4,751 bytes; aggregate uncompressed directory sizes, not per-route transfer size). `performance.json` compares local headless, mostly warm-cache LCP and CLS observations across viewport widths. These measurements are not field metrics. Throttled mobile, frame stability, memory, main-thread long tasks, comprehensive artwork contrast, continuous full-page recordings, and Rive playback remain unverified. No assertion of complete performance or accessibility acceptance is made.

Changed implementation files: `frontend/app/page.tsx`, `frontend/components/marketing/HomepageStory.tsx`, `frontend/components/marketing/HomepageStory.module.css`, and new `frontend/components/marketing/HomepageMotion.tsx`. Existing D3 changes were preserved. Local production preview: http://localhost:3265/.
