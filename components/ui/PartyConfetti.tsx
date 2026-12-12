'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  vr: number;
  tilt: number;
  vtilt: number;
  shape: 'rect' | 'circle' | 'ribbon';
  alpha: number;
}

const CONFETTI_COLORS = [
  '#fbbf24',
  '#f59e0b',
  '#34d399',
  '#22d3ee',
  '#a855f7',
  '#f472b6',
  '#ffffff',
];

const emptySubscribe = () => () => {};

/** Full-window confetti party-popper burst rendered via portal with 60fps-normalized dt. */
export function PartyConfetti({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  useEffect(() => {
    if (!active || !mounted) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const particles: Particle[] = [];

    const spawnBurst = (
      originX: number,
      originY: number,
      baseAngleRad: number,
      spreadRad: number,
      count: number,
      speedMin: number,
      speedMax: number
    ) => {
      const shapes: Particle['shape'][] = ['rect', 'rect', 'ribbon', 'circle'];
      for (let i = 0; i < count; i++) {
        const angle = baseAngleRad + (Math.random() - 0.5) * spreadRad;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          width: 6 + Math.random() * 7,
          height: 4 + Math.random() * 6,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.24,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 0.08 + Math.random() * 0.14,
          shape: shapes[Math.floor(Math.random() * shapes.length)],
          alpha: 1,
        });
      }
    };

    spawnBurst(0, h * 0.72, -Math.PI / 4, 0.75, 65, 9, 17);
    spawnBurst(w, h * 0.72, -Math.PI * 0.75, 0.75, 65, 9, 17);
    spawnBurst(w * 0.5, h * 0.42, -Math.PI / 2, Math.PI * 1.4, 70, 4.5, 11);

    const secondBurstTimer = window.setTimeout(() => {
      spawnBurst(w * 0.2, h * 0.85, -Math.PI / 2.3, 0.65, 40, 8, 14);
      spawnBurst(w * 0.8, h * 0.85, -Math.PI / 1.75, 0.65, 40, 8, 14);
    }, 450);

    let rafId = 0;
    const gravity = 0.14;
    const drag = 0.972;
    const startTime = performance.now();
    let lastTime = startTime;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min((now - lastTime) / 16.6667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const dragStep = Math.pow(drag, dt);
        p.vx *= dragStep;
        p.vy = p.vy * dragStep + gravity * dt;
        p.x += (p.vx + Math.sin(p.tilt) * 0.55) * dt;
        p.y += p.vy * dt;
        p.rotation += p.vr * 0.55 * dt;
        p.tilt += p.vtilt * 0.55 * dt;

        if (elapsed > 3000) {
          p.alpha = Math.max(0, p.alpha - 0.015 * dt);
        }

        if (p.alpha <= 0.01 || p.y > window.innerHeight + 60) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.width * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'ribbon') {
          ctx.fillRect(-p.width * 0.7, -p.height * 0.25, p.width * 1.4, p.height * 0.5);
        } else {
          ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
        }
        ctx.restore();
      }

      if (particles.length > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearTimeout(secondBurstTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, mounted]);

  if (!mounted || !active) return null;

  return createPortal(
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[100000]"
    />,
    document.body
  );
}
