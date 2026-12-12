'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  y?: number;
  x?: number;
  scale?: number;
  /** Play entrance immediately on mount rather than waiting for scroll intersection. */
  immediate?: boolean;
}

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

/** GPU-composited fade + directional slide reveal for page blocks and cards. */
export function Reveal({
  children,
  className = '',
  delay = 0,
  duration = 0.55,
  y = 20,
  x = 0,
  scale = 1,
  immediate = false,
}: RevealProps) {
  const initialState = { opacity: 0, y, x, scale };
  const visibleState = { opacity: 1, y: 0, x: 0, scale: 1 };

  return (
    <motion.div
      initial={initialState}
      {...(immediate
        ? { animate: visibleState }
        : { whileInView: visibleState, viewport: { once: true, amount: 0.08 } })}
      transition={{ duration, delay, ease: SMOOTH_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
