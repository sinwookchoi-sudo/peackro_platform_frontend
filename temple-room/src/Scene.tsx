import { useEffect, useRef } from 'react';
import type { Engine } from './engine';
import { renderScene } from './render';

const MOVE_KEYS = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);

export function Scene({ engine, onEnterChat }: { engine: Engine; onEnterChat: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr);
      cv.height = Math.round(cv.clientHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      engine.update(dt);
      renderScene(ctx, engine, cv.clientWidth, cv.clientHeight, dpr);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const typing = (e: KeyboardEvent) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return;
      const k = e.key.toLowerCase();
      if (MOVE_KEYS.has(k)) {
        engine.keys.add(k);
        e.preventDefault();
      } else if (k === 'e' || k === ' ') {
        engine.interactNear();
        e.preventDefault();
      } else if (k === 'enter') {
        onEnterChat();
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => engine.keys.delete(e.key.toLowerCase());
    const blur = () => engine.keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);

    const click = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      engine.clickScreen(e.clientX - r.left, e.clientY - r.top);
    };
    cv.addEventListener('pointerdown', click);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      cv.removeEventListener('pointerdown', click);
    };
  }, [engine, onEnterChat]);

  return <canvas ref={ref} className="scene" />;
}
