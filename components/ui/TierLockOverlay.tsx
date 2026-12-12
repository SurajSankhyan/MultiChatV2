'use client';

import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

interface TierLockOverlayProps {
  featureName?: string;
}

export function TierLockOverlay({ featureName = 'This Feature' }: TierLockOverlayProps) {
  return (
    <div className="min-h-[80vh] min-h-[80svh] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden bg-black">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(500px,100vw)] h-[min(500px,100vw)] bg-amber-400/5 rounded-full blur-[150px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', damping: 22, stiffness: 260 }}
        className="analytics-card p-8 sm:p-10 relative z-10 flex flex-col items-center text-center max-w-md w-full border border-white/[0.12]"
      >
        <img
          src="/lock-yellow.svg"
          alt="Locked"
          className="w-16 h-16 mb-7 object-contain"
        />

        <span className="text-[10px] font-bold text-amber-400/80 uppercase tracking-[0.25em] mb-2">
          Plan Restriction
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-outfit text-white tracking-tight mb-3">
          {featureName} is Locked
        </h2>
        <p className="text-sm text-zinc-400 font-medium leading-relaxed mb-7">
          <span className="text-white font-semibold">{featureName}</span> is unlocked on a connected creator plan. Upgrade or connect your YouTube account to unlock full MultiChat capabilities.
        </p>

        <div className="w-full bg-black/60 border border-white/[0.12] rounded-2xl p-4 mb-7 text-left space-y-2.5">
          {[
            'Unified Live Chat — YouTube, Twitch & Kick feeds',
            'Direct InnerTube Moderation — Instant delete, timeout & ban',
            'OBS Browser Overlay — Zero-latency on-stream alerts',
          ].map((item) => (
            <div key={item} className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={2.5} />
              <span className="text-xs font-medium text-zinc-200">{item}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3 w-full">
          <Link
            href="/connect-youtube"
            className="hover-shimmer-btn w-full h-12 rounded-xl bg-white hover:bg-zinc-200 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_30px_rgba(255,255,255,0.14)] transition-all active:scale-95 cursor-pointer"
          >
            <img
              src="/ic_app_logo_bw.svg"
              alt=""
              className="w-5 h-5 object-contain shrink-0"
            />
            Manage Plan &amp; Connections
          </Link>
          <Link
            href="/dashboard"
            className="text-xs text-zinc-400 hover:text-white transition-colors font-semibold py-2"
          >
            Back to Dashboard
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
