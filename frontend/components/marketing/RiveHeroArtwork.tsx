'use client';

import { useEffect, useRef, useState } from 'react';
import type { Rive, ViewModelInstanceBoolean } from '@rive-app/canvas';
import { Pause, Play } from 'lucide-react';
import styles from './HeroArtwork.module.css';

export function RiveHeroArtwork({ src, portraitMedia }: { src: string; portraitMedia: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bindings = useRef<{ pause: ViewModelInstanceBoolean; pointer: ViewModelInstanceBoolean } | null>(null);
  const pointerInside = useRef(false);
  const syncControl = useRef<(() => void) | null>(null);
  const paused = useRef(false);
  const [isPaused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia(portraitMedia);
    let instance: Rive | undefined;
    let visible = false;
    let generation = 0;
    let loading = false;
    let failed = false;
    let deadline: number | undefined;

    function clear() {
      generation += 1;
      loading = false;
      window.clearTimeout(deadline);
      bindings.current = null;
      instance?.cleanup();
      instance = undefined;
    }

    function fail() {
      failed = true;
      clear();
      setReady(false);
    }

    function resize() {
      instance?.resizeDrawingSurfaceToCanvas(mobile.matches ? Math.min(devicePixelRatio, 0.75) : Math.min(devicePixelRatio, 1.5));
    }

    async function load() {
      if (!canvas || instance || loading || failed || reducedMotion.matches || !visible || document.hidden) return;
      loading = true;
      const request = ++generation;
      deadline = window.setTimeout(fail, 8000);

      try {
        const { Alignment, Fit, Layout, Rive, RuntimeLoader } = await import('@rive-app/canvas');
        if (generation !== request) return;
        RuntimeLoader.setWasmUrl('/animations/rive-runtime/standard');
        RuntimeLoader.setWasmFallbackUrl('/animations/rive-runtime/fallback');
        const portrait = mobile.matches;
        let presented = false;
        instance = new Rive({
          src,
          canvas,
          artboard: portrait ? 'Covenant Immersive Hero · Mobile' : 'Covenant Immersive Hero',
          stateMachines: portrait ? 'Covenant Immersive Hero Mobile' : 'Covenant Immersive Hero Desktop',
          layout: new Layout({ fit: Fit.Cover, alignment: Alignment.Center }),
          autoplay: false,
          autoBind: true,
          enableSettling: true,
          shouldDisableRiveListeners: true,
          shouldDisableGamepad: true,
          onLoad: () => {
            if (generation !== request || !instance) return;
            const model = instance.viewModelInstance;
            const pause = model?.boolean('paused');
            const pointer = model?.boolean('pointer');
            const reduced = model?.boolean('reducedMotion');

            if (!pause || !pointer || !reduced) {
              fail();
              return;
            }

            loading = false;
            bindings.current = { pause, pointer };
            pause.value = paused.current;
            pointer.value = pointerInside.current && !paused.current;
            reduced.value = false;
            resize();
            instance.play();
            syncVisibility();
          },
          onAdvance: () => {
            if (generation !== request || presented || !bindings.current) return;
            presented = true;
            window.clearTimeout(deadline);
            setReady(true);
          },
          onLoadError: () => {
            if (generation === request) fail();
          },
        });
      } catch {
        if (generation === request) fail();
      }
    }

    function syncVisibility() {
      if (!visible || document.hidden || paused.current) {
        instance?.stopRendering();
      } else if (bindings.current && instance) {
        instance.startRendering();
      } else {
        void load();
      }
    }

    function reset() {
      clear();
      failed = false;
      setReady(false);
      void load();
    }

    syncControl.current = syncVisibility;
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncVisibility();
    });
    const dimensions = new ResizeObserver(resize);
    intersection.observe(canvas);
    dimensions.observe(canvas);
    document.addEventListener('visibilitychange', syncVisibility);
    reducedMotion.addEventListener('change', reset);
    mobile.addEventListener('change', reset);

    return () => {
      syncControl.current = null;
      intersection.disconnect();
      dimensions.disconnect();
      document.removeEventListener('visibilitychange', syncVisibility);
      reducedMotion.removeEventListener('change', reset);
      mobile.removeEventListener('change', reset);
      clear();
    };
  }, [src, portraitMedia]);

  function setPointer(inside: boolean) {
    pointerInside.current = inside;
    if (bindings.current) bindings.current.pointer.value = inside && !paused.current;
  }

  function togglePlayback() {
    if (!bindings.current) return;
    paused.current = !paused.current;
    bindings.current.pause.value = paused.current;
    bindings.current.pointer.value = pointerInside.current && !paused.current;
    setPaused(paused.current);
    syncControl.current?.();
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        data-ready={ready}
        aria-hidden="true"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setPointer(true); }}
        onPointerLeave={() => setPointer(false)}
      />
      {ready && (
        <button
          type="button"
          className={styles.playback}
          aria-label={isPaused ? 'Play hero animation' : 'Pause hero animation'}
          onClick={togglePlayback}
        >
          {isPaused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>
      )}
    </>
  );
}
