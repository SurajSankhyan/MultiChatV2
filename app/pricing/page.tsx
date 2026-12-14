'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Check, ArrowRight } from 'lucide-react';
import { LandingNav } from '@/components/layout/LandingNav';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { BorderGlowCard } from '@/components/ui/BorderGlowCard';
import { Reveal } from '@/components/ui/Reveal';

const COMPARE_ROWS = [
  { label: 'Unified Multi-Platform Chat Feed', starter: true, pro: true, studio: true },
  { label: 'YouTube, Kick & Twitch Badges & Emotes', starter: true, pro: true, studio: true },
  { label: 'Delete, Timeout, Ban & Mod Actions', starter: true, pro: true, studio: true },
  { label: 'Transparent OBS Rolling Overlay', starter: true, pro: true, studio: true },
  { label: 'Highlight Superchat & Gift Pinning Overlay', starter: false, pro: true, studio: true },
  { label: 'Chatter Insights Drawer & Stream Logs', starter: false, pro: true, studio: true },
  { label: 'Priority Support & Early Features', starter: false, pro: false, studio: true },
];

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20 selection:text-white relative flex flex-col">
      <div className="ambient-glow" />
      <LandingNav />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-32 pb-12 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="text-center max-w-3xl mx-auto mb-14"
        >
          <h1 className="text-3xl sm:text-5xl font-extrabold font-outfit tracking-tight mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white via-zinc-100 to-zinc-400">
            Built for Every Streamer. Zero Extensions.
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Start reading, moderating, and displaying live chat across YouTube, Kick, and Twitch right away.
          </p>
        </motion.div>

        {/* 3 Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 items-stretch mb-20">
          {/* 1. Free Starter */}
          <Reveal immediate delay={0.08} className="h-full">
            <BorderGlowCard className="p-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-bold">
                    Creator Starter
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold text-white border border-white/15">
                    Free
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-4xl font-extrabold font-outfit text-white">₹0</span>
                  <span className="text-xs font-mono text-zinc-500">/ Forever</span>
                </div>
                <p className="text-xs text-zinc-400 mb-6">
                  Read unified chat across YouTube, Kick, and Twitch with instant OBS overlays included.
                </p>

                <ul className="space-y-3 text-xs sm:text-sm text-zinc-300 mb-8">
                  {[
                    'Unified YouTube, Kick & Twitch chat feed',
                    'One-click live moderation (delete, timeout, ban)',
                    'Transparent OBS Studio rolling chat source',
                    'Zero browser extensions or quota keys needed',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/signup"
                className="btn-secondary-glass w-full py-3 rounded-xl font-bold text-sm text-center inline-flex items-center justify-center"
              >
                Get Started Free
              </Link>
            </BorderGlowCard>
          </Reveal>

          {/* 2. Creator Pro (Featured Rainbow Card) */}
          <Reveal immediate delay={0.16} className="h-full">
            <BorderGlowCard isSpecial className="p-7 sm:p-8 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1.5">
                    <img src="/Crown.svg" alt="Creator Pro" className="w-4 h-4 object-contain" />
                    Creator Pro
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-[10px] font-extrabold text-amber-300 border border-amber-400/35 uppercase tracking-wider">
                    Full Suite
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-5xl font-black font-outfit text-white">Free</span>
                  <span className="text-xs font-mono text-zinc-400">/ Early Access</span>
                </div>
                <p className="text-xs text-zinc-400 mb-6">
                  Full access to Highlight Overlay pinning, Chatter Insights, Superchat voice TTS, and custom styling.
                </p>

                <ul className="space-y-3 text-xs sm:text-sm text-zinc-200 mb-8">
                  {[
                    'Everything in Creator Starter included',
                    'Highlight Superchat & Gift OBS Overlay pinning',
                    'Chatter Insights modal with full per-user logs',
                    'Native reply threads & live Superchat voice TTS',
                    'Clean UI focus mode & custom density controls',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/dashboard"
                className="hover-shimmer-btn w-full py-3.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(255,255,255,0.16)] cursor-pointer"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </BorderGlowCard>
          </Reveal>

          {/* 3. Studio / Team Setup */}
          <Reveal immediate delay={0.24} className="h-full md:col-span-2 lg:col-span-1">
            <BorderGlowCard className="p-7 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono uppercase tracking-wider text-purple-300 font-bold">
                    Ecosystem Sync
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-400/15 text-[11px] font-bold text-purple-300 border border-purple-400/30">
                    Synced
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 mb-2">
                  <span className="text-4xl font-extrabold font-outfit text-white">1 Login</span>
                  <span className="text-xs font-mono text-zinc-500">/ All Apps</span>
                </div>
                <p className="text-xs text-zinc-400 mb-6">
                  Shared Central Auth keeps your MultiChat dashboard, YouTube channel pairing, and creator settings synced.
                </p>

                <ul className="space-y-3 text-xs sm:text-sm text-zinc-300 mb-8">
                  {[
                    'Single Google or email login across tools',
                    'Persistent OBS overlay customization settings',
                    'Direct desktop companion YouTube pairing',
                    'Dedicated Discord community setup support',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/help"
                className="btn-secondary-glass w-full py-3 rounded-xl font-bold text-sm text-center inline-flex items-center justify-center"
              >
                Explore Setup Guides
              </Link>
            </BorderGlowCard>
          </Reveal>
        </div>

        {/* Comparison Table */}
        <Reveal className="mb-12">
          <BorderGlowCard className="p-5 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-extrabold font-outfit text-white mb-6">
              Capability Comparison
            </h2>
            <div className="overflow-x-auto -mx-1 px-1">
              <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-white/10 text-xs font-mono uppercase tracking-wider text-zinc-400">
                  <th className="py-3 pr-4">Capability</th>
                  <th className="py-3 px-4">Starter</th>
                  <th className="py-3 px-4 text-white">Creator Pro</th>
                  <th className="py-3 pl-4">Ecosystem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs sm:text-sm">
                {COMPARE_ROWS.map((row) => (
                  <tr key={row.label} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 pr-4 font-medium text-zinc-200">{row.label}</td>
                    <td className="py-3.5 px-4">
                      {row.starter ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {row.pro ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                    <td className="py-3.5 pl-4">
                      {row.studio ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <span className="text-zinc-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </BorderGlowCard>
        </Reveal>
      </main>

      <SiteFooter />
    </div>
  );
}
