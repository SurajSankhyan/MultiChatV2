'use client';

import React from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';

export function SubscriptionExpiredOverlay() {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/95 backdrop-blur-md overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(560px,100vw)] h-[min(560px,100vw)] bg-red-500/8 rounded-full blur-[150px] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', damping: 22, stiffness: 260 }}
        className="analytics-card p-8 sm:p-10 relative z-10 flex flex-col items-center text-center max-w-md w-full border border-white/[0.12]"
      >
        <img
          src="/access-denied-64.svg"
          alt="Subscription Expired"
          className="w-16 h-16 mb-6 object-contain"
        />

        <span className="text-[10px] font-bold text-red-400/80 uppercase tracking-[0.25em] mb-2">
          Subscription Expired
        </span>
        <h2 className="text-2xl sm:text-3xl font-extrabold font-outfit text-white tracking-tight mb-3">
          Your Plan Has Expired
        </h2>
        <p className="text-sm text-zinc-400 font-medium leading-relaxed mb-8">
          Your subscription has reached its end date. Renew your plan to instantly restore full access to live multi-platform chat and moderation tools.
        </p>

        <Link
          href="/connect-youtube"
          className="hover-shimmer-btn w-full h-12 rounded-xl bg-white hover:bg-zinc-200 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_10px_30px_rgba(255,255,255,0.14)] transition-all active:scale-95 cursor-pointer"
        >
          <img
            src="/blank_n_white_3.svg"
            alt=""
            className="w-5 h-5 object-contain shrink-0"
          />
          Restore Access
        </Link>
      </motion.div>
    </div>
  );
}
