# Covenant Capital Flow

Original, editable Rive source for the cinematic hero artwork. The project is
isolated from the homepage and financial behavior.

## Project

- Artboard: `Covenant Capital Flow`, 1920 × 600
- Main loop: `Capital Flow / 12s`, 720 frames at 60 fps
- State machine: `Covenant Capital Flow`
- View model: `CapitalFlow`, property `mode` (`CapitalMode`)
- Modes: `idle`, `pointer`, `committed`, `flowing`, `paused`
- Pointer listeners: `Pointer Enter` and `Pointer Exit`
- Interaction is visual only; there are no transaction or wallet hooks.

## Rebuild and preview

Install the official Rive CLI for your platform, then from this directory run:

```sh
rive . --verify
rive inspect . --summary
rive . --screenshot=build/desktop.png --viewport=1920x600 --advance=3s
rive . --screenshot=build/mobile.png --viewport=390x122 --advance=3s
rive . --publish=local --output-dir=../../public/animations
```

The editable source is `scene.rml`; artboard dimensions and project name are in
`rive.yaml`. `fallback.svg` is a static, self-contained fallback for consumers
that cannot render Rive. The compiled file is
`../../public/animations/covenant-capital-flow.riv`.

Local verification and screenshots work without an account. Local `.riv`
publishing uses `rive login`; this export contains no scripts to sign and has
the Rive splash-screen watermark applied by the current workspace plan.

## Palette

| Use | Color |
| --- | --- |
| Background | `#0C090B` |
| Deep purple | `#54108A` |
| Primary purple | `#9419E8` |
| Bright purple | `#BC42FF` |
| Warm orange | `#E68B55` |
| Light orange | `#FFB08C` |
| Cream | `#F4F0EA` |
