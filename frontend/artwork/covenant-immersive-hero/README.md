# Covenant Immersive Hero

Static composition for visual approval. Desktop is 1920 × 1080 and the separately composed portrait artboard is 390 × 844. The Rive artboards contain no text, animation, scripts, or interaction. The approval mockup is a separate typesetting overlay on the desktop capture.

## Composition

- **A · Upper-left orbit.** Cropped violet body, inclined elliptical tracks, and a soft purple atmosphere.
- **B · Central field.** 78 Bézier curves fan out at regular angular intervals from below the lower edge. Control points, stroke opacity, and reach vary smoothly. The field fades toward the central copy area.
- **C · Lower-right fold.** Two nested gradient surfaces and 52 Bézier filaments share a linearly interpolated control net. The portrait composition widens the fold geometry before clipping it at the artboard edge.
- **D · Energy.** Four static light points use layered radial gradients and a short orbital trail. These are resting positions for the later animation phase.

`fallback.svg` is the standalone desktop fallback and was imported once through `rive svg` to create editable native shapes. Future Rive edits should be made directly in the RML. Rive approximates the two stretched orbital radial gradients with circular gradients. The source SVG preserves the elliptical appearance. No runtime asset is part of the static review.

## Reproduce the captures

From this directory using Rive CLI 1.12.0:

```sh
rive . --verify
rive . --artboard='Covenant Immersive Hero' --viewport=1920x1080 --screenshot=build/desktop.png
rive . --artboard='Covenant Immersive Hero · Mobile' --viewport=390x844 --screenshot=build/mobile.png
```

The approval files are in `/home/topg/covenant-screenshots/`. After approval, animate the existing groups, verify the loop and reduced-motion behavior, then export and integrate the runtime asset in a separate pass.
