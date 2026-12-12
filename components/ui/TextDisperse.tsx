'use client';

import { useState } from 'react';
import type { JSX, ComponentProps } from 'react';
import { motion } from 'framer-motion';

interface Transform {
  x: number;
  y: number;
  rotationZ: number;
}

const transforms: Transform[] = [
  { x: -0.7, y: -0.5, rotationZ: -24 },
  { x: -0.2, y: -0.35, rotationZ: -6 },
  { x: -0.05, y: 0.1, rotationZ: 10 },
  { x: -0.05, y: -0.1, rotationZ: -8 },
  { x: -0.1, y: 0.45, rotationZ: 3 },
  { x: 0, y: -0.1, rotationZ: 9 },
  { x: 0, y: 0.15, rotationZ: -11 },
  { x: 0, y: 0.15, rotationZ: -15 },
  { x: 0, y: -0.55, rotationZ: 9 },
  { x: 0.1, y: 0.35, rotationZ: 11 },
  { x: 0, y: -0.15, rotationZ: -9 },
  { x: 0.2, y: 0.15, rotationZ: 12 },
  { x: 0.65, y: 0.5, rotationZ: 18 },
];

type TextDisperseProps = Omit<ComponentProps<'div'>, 'onMouseEnter' | 'onMouseLeave'> & {
  children: string;
  onHover?: (isActive: boolean) => void;
};

export function TextDisperse({
  children,
  onHover,
  className = '',
  ...props
}: TextDisperseProps) {
  const [isAnimated, setIsAnimated] = useState(false);

  const splitWord = (word: string) => {
    const chars: JSX.Element[] = [];
    word.split('').forEach((char, i) => {
      const t = transforms[i % transforms.length];
      chars.push(
        <motion.span
          key={char + i}
          className="inline-block"
          variants={{
            open: {
              x: t.x + 'em',
              y: t.y + 'em',
              rotateZ: t.rotationZ,
              transition: { duration: 0.7, ease: [0.33, 1, 0.68, 1] },
            },
            closed: {
              x: 0,
              y: 0,
              rotateZ: 0,
              transition: { duration: 0.7, ease: [0.33, 1, 0.68, 1] },
            },
          }}
          animate={isAnimated ? 'open' : 'closed'}
        >
          {char === ' ' ? '\u00A0' : char}
        </motion.span>
      );
    });
    return chars;
  };

  return (
    <div
      className={`relative inline-flex cursor-pointer select-none ${className}`}
      onMouseEnter={() => {
        onHover?.(true);
        setIsAnimated(true);
      }}
      onMouseLeave={() => {
        onHover?.(false);
        setIsAnimated(false);
      }}
      {...props}
    >
      {splitWord(children)}
    </div>
  );
}
