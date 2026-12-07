# D4.6 final verification

## Hero export and alternative

Editable sources: `frontend/artwork/covenant-immersive-hero/scene.rml`, `mobile.rml`, `rive.yaml`, and `fallback.svg`. The project describes the desktop and mobile artboards, timelines and state machines in its README. A signed Rive runtime `.riv` export is required at `frontend/public/animations/covenant-immersive-hero.riv`. The CLI is not on PATH in this environment and the prior isolated export reported “Not logged in”. No signed export or playback was produced. An authorized operator with the official Rive CLI must follow the isolated login and publish instructions in `frontend/artwork/covenant-immersive-hero/README.md`, then validate artboards, pause, reduced motion, offscreen suspension and failure fallback. Do not disclose credentials.

The existing SVG fallback is desktop geometry; the mobile composition is separately authored in RML. Faithfully reconstructing independently moving desktop and mobile layers has not been established. The approved static WebP artwork remains rather than animating a flattened image or substituting unverified geometry. `hero-journey.webm` records the stationary static hero, not Rive playback.

## Browser evidence

`desktop-journey.webm` and `mobile-journey.webm` are approximately 30-second browser screenshot sequences sampled around 2 fps during automated gradual scrolling. They document the actual production page; they are not full-frame-rate screen recordings or a manual interaction session. `architecture-motion.webm` and `lifecycle-motion.webm` are prior short close-ups. `reduced-motion.png` and `reduced-motion.json` are prior production emulation evidence showing no running animations. Existing eight-width results and menu/focus checks are in `browser-results.json`. No financial transaction was signed or broadcast.

## Contrast

In a 1440px production browser capture, text was made transparent without changing layout; the screenshot was sampled on a 4px grid within each text bounding box. Using the 99th percentile background luminance, ratios against the displayed heading color were: hero headline 17.91:1, hero copy 17.85:1, first header link 13.83:1, architecture heading 15.30:1, lifecycle heading 17.47:1, evidence heading 17.47:1, closing heading 17.47:1. `contrast-background.png` and `contrast-rects.json` preserve this sample. These conservative samples are not an exhaustive pixel-level contrast audit: buttons, all diagram labels and indicators, mobile compositing and animation peak frames remain unmeasured. Do not treat this as complete AA certification.

## Performance

The earlier unthrottled pre-motion and motion LCP/CLS and aggregate static chunk sizes are retained in `performance.json`; aggregate chunk growth was 4,751 bytes, not a measured route transfer. The new single mobile run used 4× CPU throttling, disabled cache and a local network (no network throttling). LCP 3044 ms, CLS 0.0000, 0 observed long tasks totalling 0 ms, 459 requestAnimationFrame intervals with median 16.7 ms and p95 16.7 ms. Approximate JS heap samples across four alternating scrolls: 4058905, 4079905, 4098885, 4108149 bytes; running animation counts: 1, 0, 0, 0. Full samples in `throttled-mobile.json`. This is one headless local run, not a representative field benchmark, precise main-thread profile, dropped-frame count, leak test, or a directly comparable throttled pre-motion baseline. Cleanup is implemented through effect cleanup and observer/listener disconnection but was not instrumented through a repeated navigation test.

## Regression and inventory

Lint, typecheck, 15 frontend tests, mock-wallet financial browser regression, production build and `git diff --check` passed. Next.js still reports the pre-existing multiple-lockfile workspace-root warning. D4 implementation touches `frontend/app/page.tsx`, `frontend/components/marketing/HomepageStory.tsx`, `HomepageStory.module.css`, and new `HomepageMotion.tsx`; this verification pass adds evidence only. Local preview: http://localhost:3265/.

Remaining requirements: authenticated Rive export and playback review or explicit static fallback acceptance; complete contrast coverage including animated/brightest states; real-time complete recordings with navigation; repeatable baseline-matched throttled performance, main-thread and memory/cleanup verification. No Phase D5 work, commit, push or deployment occurred.


## Exported Rive runtime verification

The exported file is 192,270 bytes, mode 0644. The rebuilt production page reports a ready canvas and pause button at 1440 and 390 pixels, using the integration's configured desktop and mobile artboards and state machines. Over 26 seconds, screenshot hashes differed across 157/157 desktop frames and 196/196 mobile frames; this indicates visual changes but does not independently prove each authored element, loop seam, or smoothness. `hero-desktop.webm` and `hero-mobile.webm` are browser screenshots encoded at approximately 6 and 7.5 fps: insufficient to judge fluidity. The 30-second `rive-desktop-journey.webm` and `rive-mobile-journey.webm` are approximately 2 fps automated scroll captures, not real-time interaction recordings.

Separate delayed control checks passed for pause/resume button state, reduced-motion poster fallback, and blocked .riv poster fallback (`runtime-controls.json`). They do not establish keyboard operation, offscreen or hidden-tab rendering suspension, blocked WebAssembly behavior, pointer motion, or visual loop continuity. Further browser recording and targeted performance/contrast work is required before final approval.

Lint, typecheck, all 15 frontend tests, mock-wallet browser regression, production build and git diff --check passed with the exported file present. The existing multiple-lockfile warning remains. Preview: http://localhost:3266/. No real transaction was signed or broadcast.

Single-run local headless 4× CPU-throttled comparison (cache disabled, no network throttling): prior static LCP 3044 ms, CLS 0, zero observed long tasks, p95 requestAnimationFrame interval 16.7 ms, approximate heap 4.06–4.11 MB; Rive LCP 3076 ms, CLS 0, 31 long tasks totaling 2155 ms, p95 interval 66.7 ms, approximate heap 34.12–36.89 MB. The runs were not repeated and screenshot capture/browser conditions may differ, but the observed Rive main-thread and memory increase requires investigation and a controlled repeat before performance acceptance. See `throttled-mobile.json` and `rive-throttled-mobile.json`.
