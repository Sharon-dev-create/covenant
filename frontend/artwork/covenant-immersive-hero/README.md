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

## Homepage playback

The homepage uses responsive WebP stills rendered from the two artboards. Install the official runtime export at `frontend/public/animations/covenant-immersive-hero.riv` before building the frontend to enable playback. If the file is absent at build time, the homepage renders only the stills. If playback fails after deployment, the still remains visible.

The Canvas runtime loads when the artwork enters the viewport. It uses same-origin WebAssembly and caps the backing scale at 1.5×. It stops rendering offscreen or in hidden tabs. A pause button selects the artwork’s resting pose. Visitors who prefer reduced motion see the still without loading the animation. A mouse enters or leaves the artwork to drive its separate pointer layer, while touch can scroll normally.

## Production freeze and resuming playback

The static homepage is approved for production. The isolated Rive CLI export stopped at `Not logged in` before uploading any artwork. The signed export is deferred until an authenticated Rive CLI session is available. The frontend build omits the playback component when the file is absent, so browsers request neither the missing animation nor its WebAssembly runtime.

When an authorized Rive operator is ready to resume, run the following from the repository root with the official Rive CLI available on PATH. Complete the browser sign-in in the isolated profile. Only the desktop and mobile artwork and project configuration are copied into the signing directory.

```sh
rive_cli="$(command -v rive)"
rive_export="$(mktemp -d)"
mkdir "$rive_export/home" "$rive_export/out"
cp frontend/artwork/covenant-immersive-hero/{scene.rml,mobile.rml,rive.yaml} "$rive_export/"
(
  cd "$rive_export" &&
  env -i HOME="$rive_export/home" PATH=/usr/bin:/bin "$rive_cli" analytics off &&
  env -i HOME="$rive_export/home" PATH=/usr/bin:/bin "$rive_cli" login &&
  env -i HOME="$rive_export/home" PATH=/usr/bin:/bin "$rive_cli" . --publish=local --output-dir=out
) &&
install -m 0644 "$rive_export/out/covenant-immersive-hero.riv" frontend/public/animations/covenant-immersive-hero.riv &&
pnpm --dir frontend typecheck &&
pnpm --dir frontend lint &&
pnpm --dir frontend test &&
pnpm --dir frontend build &&
git diff --check
```

Serve the resulting build with `pnpm --dir frontend start`. Before deploying it, verify both artboards in a real browser, including the 20-second loop seam, mouse enter and leave, keyboard-operable pause and resume, reduced motion, and suspension offscreen and in hidden tabs. Check for layout shift, overflow, console errors and excessive CPU usage during playback. Block the animation or WebAssembly request in DevTools and verify that the poster stays visible. Sign out of the isolated CLI profile after export and keep its credentials outside the repository.
