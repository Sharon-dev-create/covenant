# Phase C2 color audit

Working tree based on `cd6f7b7`; no deployment is implied. This is a focused color review and not a full accessibility audit.

## Source changes

`source-violations.json` records 16 grouped findings with pre-change file and line references. They cover the marketing-anchor cascade overriding primary-button foreground, an opacity-derived selection color, decorative network colors, noninteractive violet labels, browser-default placeholders and option colors, and the existing light control-border contrast. The grouped count is not an exhaustive count of every affected DOM instance. The identified findings were addressed at their source, without broad `!important` overrides.

The approved dark values remain centralized in `frontend/app/design-system.css`: base `#0B090D`, foreground `#F4F0EA`, accent `#A855F7`, surface `#1A151F`, supporting text `#B8B1BE`. Semantic aliases use those values. Noninteractive network markers and labels use supporting color; names and explicit labels retain meaning. Primary marketing actions now visibly use dark text on violet. The disabled development-only `/design-foundation` preview, inactive Guardian and unmounted hero artwork retain their archived/development colors and are not represented as production compliance. The unmounted hero scrim rules are not rendered.

## Rendered evidence

`computed-colors.json` stores computed foreground, background, effective ancestor background, border, outline, SVG fill/stroke, opacity, shadow, image and typography properties for the sampled elements. It contains 70 dark route/viewport combinations, six light route/viewport combinations, wallet and status fixtures, 42 loading/empty/error/receipt fixtures, four expanded mobile-menu samples and native-option computed colors. Main dark route screenshots use the production build at 375 and 1440 pixels; `dark-form-*` and `light-form-*` are full-page financial preparation screens. `state-wallet-*` uses a deterministic mock account; `state-receipt-states-*` and `fixture-*` are isolated simulated UI states. They do not establish a live blockchain result.

The sampled dark text comprises 2,865 direct-text elements, minimum contrast 4.533:1 with no failures against the applicable 4.5:1 normal or 3:1 large-text thresholds. The six light samples had 222 such elements, minimum 5.011:1 and no sampled text failures. State, read-state and expanded-menu samples also had no measured text failures. Disabled controls were recorded but excluded from mandatory text-contrast failure counts. Transparent backgrounds are composited through ancestors; sampled visible elements had opacity 1. No visible gradient or shadow was detected in the main dark route sweep. Browser-default SVG `fill: rgb(0,0,0)` is present in computed styles on non-SVG HTML nodes; sampled rendered SVG paths use `fill: none` and approved current-color strokes.

Sampled non-text checks: violet focus against the dark surface is 4.533:1; dark placeholder against surface is 8.600:1; corrected light control boundary against the sampled field is 5.689:1, up from 1.36:1; light placeholder against that field is 5.689:1. The filled primary button uses base-colored text against violet at 5.011:1. The hover sample uses base text on primary text color. `contrast-results.json` records the aggregate values. These checks do not establish full keyboard, screen-reader or cross-browser accessibility compliance.

The route sweep used widths 320, 375, 425, 768, 1024, 1440 and 1920. No document-level horizontal overflow was found. A computed-style check found no typography-scale or weight regression in the sampled main routes. The connected-wallet and status fixtures use the same width set; mobile navigation was checked when present. Native menu options compute to theme foreground and surface colors in Chromium; other browsers and operating systems may render native popups differently.

## Existing light theme and limitations

The preserved light theme has independently defined root colors `#000`, `#fafaf7`, `#fff`, `#eef0e9`, `#c8cec3`, `#151c13`, `#4e594a`, `#67209c`, `#9c2926`, `#684900`, `#335eb6`, `#a33870`, `#08785b`; the dashboard shell also uses `#f7f4f8`, `#fff`, `#f0eaf3`, `rgba(35,20,40,.16)`, `#241d29`, `#62586a`, `#7523b8`, `#67209c` and `#fff`. Those are existing light-theme values, not part of the approved dark five-color system. Light control borders now reuse the existing `#62586a`; no new light color was introduced. A separately approved light palette and complete light-theme audit remain advisable. The native browser popup and an actual external wallet extension remain outside this test's rendering control.

## Regression checks

Lint, typecheck, all 13 frontend tests, production build and `git diff --check` passed. The existing multiple-lockfile workspace-root warning remains. No contract, ABI, network, wallet logic, signing, financial calculation, API or protocol state-management changes were made for C2.
