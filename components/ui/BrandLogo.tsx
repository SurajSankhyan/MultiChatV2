'use client';

import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandEmblem({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/favicon.svg"
      alt="MultiChat"
      className={`rounded-xl object-contain select-none ${className}`}
    />
  );
}

export function BrandLogo({ compact = false, className = '' }: BrandLogoProps) {
  if (compact) {
    return (
      <span className={`brand-logo-img inline-flex items-center select-none ${className}`}>
        <BrandEmblem className="w-9 h-9 shrink-0" />
      </span>
    );
  }

  return (
    <img
      src="/brand-logo.svg"
      alt="MultiChat"
      className={`brand-logo-img h-[46px] sm:h-[52px] w-auto max-w-[240px] object-contain select-none ${className}`}
    />
  );
}
