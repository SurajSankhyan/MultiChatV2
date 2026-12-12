'use client';

import React, { useEffect, Suspense } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { GeometricLoader } from '@/components/ui/GeometricLoader';

function AuthErrorContent() {
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const hash = window.location.hash;
        if (hash && hash.includes('access_token=')) {
          const params = new URLSearchParams(hash.substring(1));
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');
          if (accessToken) {
            window.location.replace(`/dashboard?access_token=${encodeURIComponent(accessToken)}${refreshToken ? `&refresh_token=${encodeURIComponent(refreshToken)}` : ''}${hash}`);
          }
        }
      }
    } catch {}
  }, []);

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-4 selection:bg-white/20">
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-8 text-center shadow-[0_24px_60px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)]"
      >
        <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center justify-center">
          <img src="/warning.svg" alt="Authentication Error" className="w-8 h-8 object-contain" />
        </div>

        <h1 className="text-2xl font-extrabold font-outfit text-white tracking-tight mb-2">
          Authentication Failed
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed mb-7">
          We couldn&apos;t complete your Google authentication or session exchange. Please return to login and try again.
        </p>

        <div className="flex flex-col gap-3">
          <Link
            href="/login"
            className="hover-shimmer-btn w-full h-11 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            <RefreshCw className="w-4 h-4" />
            Try Sign In Again
          </Link>
          <Link
            href="/"
            className="w-full h-11 rounded-xl bg-black border border-white/[0.12] hover:border-white/25 text-zinc-300 hover:text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

export default function AuthCodeErrorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-black flex items-center justify-center">
          <GeometricLoader />
        </div>
      }
    >
      <AuthErrorContent />
    </Suspense>
  );
}
