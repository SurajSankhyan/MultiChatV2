"use client";

import React, { useEffect, useRef, ReactNode } from "react";

export type GlowColor =
  | "blue"
  | "purple"
  | "green"
  | "red"
  | "orange"
  | "gold"
  | "amber"
  | "yellow"
  | "cyan"
  | "indigo"
  | "white"
  | "spectrum";

interface GlowCardProps {
  children?: ReactNode;
  className?: string;
  glowColor?: GlowColor;
  variant?: "feature" | "pillar" | "default";
  customSize?: boolean;
  onClick?: () => void;
}

interface GlowConfig {
  base: number;
  spread: number;
  saturation?: number;
  lightness?: number;
  borderLightness?: number;
}

const glowColorMap: Record<GlowColor, GlowConfig> = {
  blue: { base: 204, spread: 14, saturation: 100, lightness: 58, borderLightness: 52 },
  indigo: { base: 218, spread: 14, saturation: 95, lightness: 65, borderLightness: 52 },
  cyan: { base: 198, spread: 18, saturation: 85, lightness: 58, borderLightness: 52 },
  purple: { base: 280, spread: 40, saturation: 100, lightness: 64, borderLightness: 52 },
  green: { base: 120, spread: 16, saturation: 100, lightness: 54, borderLightness: 48 },
  red: { base: 354, spread: 10, saturation: 100, lightness: 56, borderLightness: 52 },
  orange: { base: 28, spread: 20, saturation: 100, lightness: 58, borderLightness: 52 },
  gold: { base: 42, spread: 12, saturation: 100, lightness: 56, borderLightness: 52 },
  amber: { base: 45, spread: 12, saturation: 100, lightness: 56, borderLightness: 52 },
  yellow: { base: 54, spread: 8, saturation: 100, lightness: 60, borderLightness: 52 },
  white: { base: 210, spread: 0, saturation: 0, lightness: 92, borderLightness: 70 },
  spectrum: { base: 355, spread: 215, saturation: 100, lightness: 60, borderLightness: 52 },
};

type CustomCSSProperties = React.CSSProperties & {
  [key: `--${string}`]: string | number | undefined;
};

type TrackedCardSet = Set<HTMLDivElement>;
const trackedCards: TrackedCardSet = new Set();
let pointerRafId: number | null = null;
let latestPointerX = -9999;
let latestPointerY = -9999;
let listenerAttached = false;

function flushSpotlightUpdates() {
  pointerRafId = null;
  if (
    document.hidden ||
    document.body.classList.contains("is-scrolling") ||
    document.documentElement.classList.contains("no-gpu")
  ) {
    return;
  }

  const measurements: Array<{
    el: HTMLDivElement;
    lx: string;
    xp: string;
    ly: string;
  }> = [];

  trackedCards.forEach((el) => {
    if (el.classList.contains("gpu-paused")) return;
    const rect = el.getBoundingClientRect();
    const lx = latestPointerX - rect.left;
    const ly = latestPointerY - rect.top;
    const xpc = rect.width > 0 ? Math.max(0, Math.min(1, lx / rect.width)) : 0.5;
    measurements.push({
      el,
      lx: lx.toFixed(2),
      xp: xpc.toFixed(2),
      ly: ly.toFixed(2),
    });
  });

  for (let i = 0; i < measurements.length; i++) {
    const m = measurements[i];
    m.el.style.setProperty("--x", m.lx);
    m.el.style.setProperty("--xp", m.xp);
    m.el.style.setProperty("--y", m.ly);
  }
}

function handleSharedPointerMove(e: PointerEvent) {
  latestPointerX = e.clientX;
  latestPointerY = e.clientY;
  if (pointerRafId === null) {
    pointerRafId = window.requestAnimationFrame(flushSpotlightUpdates);
  }
}

export function GlowCard({
  children,
  className = "",
  glowColor = "white",
  variant = "feature",
  customSize = true,
  onClick,
}: GlowCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    trackedCards.add(el);
    if (!listenerAttached) {
      document.addEventListener("pointermove", handleSharedPointerMove, { passive: true });
      listenerAttached = true;
    }

    return () => {
      trackedCards.delete(el);
      if (trackedCards.size === 0 && listenerAttached) {
        document.removeEventListener("pointermove", handleSharedPointerMove);
        listenerAttached = false;
        if (pointerRafId !== null) {
          window.cancelAnimationFrame(pointerRafId);
          pointerRafId = null;
        }
      }
    };
  }, []);

  const {
    base,
    spread,
    saturation = 100,
    lightness = 68,
    borderLightness = 52,
  } = glowColorMap[glowColor];

  const isPillar = variant === "pillar";

  const inlineStyles: CustomCSSProperties = {
    "--x": "-9999",
    "--y": "-9999",
    "--xp": "0.5",
    "--base": base,
    "--spread": spread,
    "--saturation": saturation,
    "--lightness": lightness,
    "--border-lightness": borderLightness,
    "--radius": isPillar ? "24" : "20",
    "--border": "2",
    "--size": isPillar ? "290" : "240",
    "--outer": "1",
    "--bg-spot-opacity": "0.12",
    "--border-spot-opacity": "1",
    "--border-light-opacity": "0.75",
    "--border-size": "calc(var(--border, 2) * 1px)",
    "--spotlight-size": "calc(var(--size, 240) * 1px)",
    "--hue": "calc(var(--base) + (var(--xp, 0) * var(--spread, 0)))",
    position: "relative",
    touchAction: "pan-y",
  };

  const baseVariantClass =
    variant === "pillar" ? "pillar-card" : variant === "feature" ? "feature-card" : "";

  return (
    <div
      ref={cardRef}
      data-glow
      onClick={onClick}
      style={inlineStyles}
      className={`${!customSize ? "w-64 h-80" : ""} ${baseVariantClass} ${className}`}
    >
      <div data-glow />
      {children}
    </div>
  );
}
