# D1/D2 visual refinement

**PHASE D1/D2 VISUAL REFINEMENT READY FOR REVIEW.** The production hero remains Manrope; serif faces are proposals only and are not loaded by the application or dashboard.

## Comparison

The four 1440 × 900 captures use the same actual production hero, artwork, navigation, 88.56px size, 400 weight, copy and CTA placement. The browser loaded each proposed face locally through a temporary `FontFace` instance and changed only the hero heading's font family. No production CSS or route was changed for comparison. [Four-up comparison](typography-comparison-four-up.png): [Manrope](manrope-1440.png), [Bodoni Moda](bodoni-moda-1440.png), [Cormorant Garamond](cormorant-garamond-1440.png), [Libre Caslon Display](libre-caslon-display-1440.png). `font-metrics.json` records actual computed face, 400 weight, line heights and the absence of wrapping or document overflow.

The alternatives and their SIL Open Font License files are stored only in `fonts/` for this review. They were retrieved from the official Google Fonts repository (`ofl/bodonimoda`, `ofl/cormorantgaramond`, `ofl/librecaslondisplay`); Bodoni Moda and Cormorant Garamond are variable fonts rendered at weight 400. Approval is needed before adopting any alternate font.

## Implemented layout

The actual Manrope hero has a desktop title up to 104px (88.56px at 1440), max width 1200px, and 16–22px responsive supporting text. The marketing navigation is allowed up to 1440px wide, the primary CTA retains the approved button, and the secondary action is a 48px text link to the existing execution evidence. At widths below 861px, the duplicate header Launch app button is hidden; the hero action and accessible menu link remain. At 640px and below, the mobile composition positions the headline higher and keeps content-driven height.

[Desktop 1440](hero-1440.png), [desktop 1920](hero-1920.png), [mobile 390](hero-390.png), [mobile 320](hero-320.png), and [mobile menu](mobile-menu-375.png) are current production-browser captures. The original artwork assets and their responsive selection were preserved. The pre-existing mobile contrast veil was extended through 425px because a bright filament crossed the secondary link; no artwork was regenerated.

## Verification

The current browser pass covers 320, 375, 390, 425, 768, 1024, 1440 and 1920px, with no detected document overflow or CTA outside the hero. Mobile menu Escape restores focus, existing navigation links retain their destinations, and reduced motion uses the static still. `contrast-results.json` records conservative contrast against the brightest pixel in each headline, supporting-copy and secondary-link rectangle over the rendered artwork; the minimum sampled ratio is at least 4.5:1. `axe.json` records no violations at 320, 375 and 1440, with color contrast marked incomplete due to background imagery; the separate image sampling addresses the specified text areas only. This is not a complete accessibility audit.

Lint, typecheck, all 15 frontend tests, production build, mock-wallet browser regression suite and `git diff --check` passed. An initial concurrent browser regression process exited unexpectedly and was rerun successfully in a fresh isolated browser. The existing multiple-lockfile workspace-root warning remains. All financial checks used mock providers; no signing or broadcasting occurred. The missing signed cinematic Rive export remains a separate animation dependency. No Phase D3 work, commit, push or deployment occurred.

Preview current source from `frontend` with `npm run dev -- --port 3278` and open `http://localhost:3278/`. The live preview remains Manrope while typeface approval is pending.
