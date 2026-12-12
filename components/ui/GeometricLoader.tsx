'use client';

import React from 'react';

export function GeometricLoader({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-8">
      <div className="flex items-center justify-center">
        <div className="geo-loader">
          <svg viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="32" />
          </svg>
        </div>

        <div className="geo-loader triangle">
          <svg viewBox="0 0 86 80">
            <polygon points="43 8 79 72 7 72" />
          </svg>
        </div>

        <div className="geo-loader">
          <svg viewBox="0 0 80 80">
            <rect x="8" y="8" width="64" height="64" />
          </svg>
        </div>
      </div>
      {label && (
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">
          {label}
        </p>
      )}
    </div>
  );
}
