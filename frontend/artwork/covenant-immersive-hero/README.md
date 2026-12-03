# Covenant Immersive Hero

Editable native Rive artwork. The desktop artboard is **Covenant Immersive Hero** (1920 × 1080), and the independently composed portrait artboard is **Covenant Immersive Hero · Mobile** (390 × 844). There is no text or financial integration in either artboard.

## Motion

- **Entrance / 1.2s** eases the existing energy points into view.
- **A · Orbit.** A 20-second restrained rotation about the authored orbital center. The purple-white light and its existing trail make an eight-second pass from master-loop seconds 1 through 9.
- **B · Radial field.** The 78 Bézier curves breathe together at 10 seconds. Their shared pivot preserves the fan's spacing.
- **C · Fold.** All 52 filaments use phase-staggered, 10-second control-point offsets. The cyan gradient stop shifts along each violet and indigo filament on a 20-second cycle. Mobile deformation amplitudes are reduced.
- **D · Energy.** Four existing points move along nearby authored curves and pulse gently at five seconds. The warm accent has shorter travel to keep its halo inside the frame.

The idle master is 1,200 frames at 60 FPS. Native cubic value keyframes return to the same values and tangents at the seam. The source contains two artboards, so one signed runtime file can serve desktop and mobile by artboard name.

## State machines

| Artboard | State machine | View model |
| --- | --- | --- |
| Desktop | Covenant Immersive Hero Desktop | CovenantImmersiveMotionDesktop |
| Mobile | Covenant Immersive Hero Mobile | CovenantImmersiveMotionMobile |

Each model has a `Default` instance with three boolean properties, initially false.

- `reducedMotion` selects a static review pose and suppresses pointer drift. The host must set it from the user's motion preference.
- `paused` selects the same resting pose while paused. Playback restarts at the beginning of the idle cycle when resumed.
- `pointer` is set by the artboard's pointer enter and exit listeners, or by the host. It blends a small decorative translation on a separate track while normal motion is enabled.

The playback layer transitions from **Entrance** to **Idle**. **Reduced motion** takes precedence over **Paused**. The second layer blends **Neutral** and **Pointer** independently.

## Verify locally

Use the official Rive CLI 1.12.0. Each screenshot command starts a fresh capture process because this host's EGL renderer sometimes returns a blank frame on repeated screenshots in one command session.

```sh
rive . --verify
rive . --artboard='Covenant Immersive Hero' --viewport=1920x1080 --advance=7s --screenshot=build/desktop.png
rive . --artboard='Covenant Immersive Hero · Mobile' --viewport=390x844 --advance=10s --screenshot=build/mobile.png
rive . --artboard='Covenant Immersive Hero' --viewport=1920x1080 --data=reducedMotion=true --advance=7s --screenshot=build/still.png
```

`fallback.svg` remains the standalone approved static background. When imported, the CLI approximated two stretched orbital gradients with circular gradients.

The intended runtime path is `frontend/public/animations/covenant-immersive-hero.riv`. The signed export requires separate approval for the official CLI's external signing request. Browser playback, exported file size, and any plan watermark can only be confirmed after that export. Homepage integration is a separate approval step.
