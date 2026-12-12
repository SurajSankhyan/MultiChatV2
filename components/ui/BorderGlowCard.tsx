'use client';

import React from 'react';

interface BorderGlowCardProps {
  children: React.ReactNode;
  className?: string;
  isSpecial?: boolean;
  disableHoverLift?: boolean;
  onClick?: () => void;
}

export function BorderGlowCard({
  children,
  className = '',
  isSpecial = false,
  disableHoverLift = false,
  onClick,
}: BorderGlowCardProps) {
  if (isSpecial) {
    return (
      <div
        onClick={onClick}
        className={`special-rainbow-card rounded-[24px] flex flex-col w-full h-full ${
          disableHoverLift ? '' : 'transition-transform duration-300 hover:-translate-y-1'
        }`}
      >
        <div
          className={`relative z-[2] w-full flex-1 rounded-[24px] bg-[#0d0d0d] border border-white/[0.12] shadow-[0_12px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden ${className}`}
        >
          {children}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`perf-card relative rounded-[20px] bg-[#0d0d0d] border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_36px_rgba(0,0,0,0.65)] transition-[transform,border-color,box-shadow] duration-300 hover:border-white/[0.22] ${
        disableHoverLift ? '' : 'hover:-translate-y-1'
      } ${className}`}
    >
      {children}
    </div>
  );
}
