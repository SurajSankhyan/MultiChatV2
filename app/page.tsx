'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ArrowRight } from 'lucide-react';
import { LandingNav } from '@/components/layout/LandingNav';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { GlowCard } from '@/components/ui/SpotlightCard';
import { TextDisperse } from '@/components/ui/TextDisperse';
import { Reveal } from '@/components/ui/Reveal';
import { DualShowcaseSection } from '@/components/marketing/DualShowcaseSection';
import { MultiChatPipeline } from '@/components/marketing/MultiChatPipeline';
import { createAuthClient } from '@/utils/supabase/client';

const BENTO_FEATURES = [
  {
    glow: 'red' as const,
    icon: '/multiplatform.svg',
    title: 'Unified Multi-Platform Sync',
    desc: 'Merge live messages, badges, and animated emotes across YouTube, Kick, and Twitch into one unified timeline.',
  },
  {
    glow: 'blue' as const,
    icon: '/shield.svg',
    title: 'One-Click Live Moderation',
    desc: 'Delete messages, apply timed timeouts, ban trolls, or toggle channel moderators directly from any chat row.',
  },
  {
    glow: 'amber' as const,
    icon: '/Crown.svg',
    title: 'Superchats, Jewels & Gifts',
    desc: 'High-visibility cards for paid tips, YouTube Jewels gifts, Kick kicks, and channel memberships.',
  },
  {
    glow: 'spectrum' as const,
    icon: '/analysis.svg',
    title: 'Chatter Insights & Logs',
    desc: 'Click any viewer to inspect channel history, follower stats, badge roles, and per-stream message logs.',
  },
  {
    glow: 'red' as const,
    icon: '/timer.svg',
    title: 'OBS Highlight & Rolling Overlays',
    desc: 'Transparent browser sources for pinned Superchats and real-time rolling chat tailored to your stream layout.',
  },
  {
    glow: 'white' as const,
    icon: '/eye.svg',
    title: 'Clean UI & Custom Scaling',
    desc: 'Toggle distraction-free reading, dense participant panels, and crisp typography built for dual-monitor setups.',
  },
  {
    glow: 'red' as const,
    icon: '/target.svg',
    title: 'Smart Mentions & Pinning',
    desc: 'Spotlights @mentions automatically and pins top viewer messages straight to your live Highlight Overlay.',
  },
  {
    glow: 'yellow' as const,
    icon: '/Performance.svg',
    title: 'Native Reply Threads & TTS',
    desc: 'Track conversation replies visually and trigger instant speech readout for highlighted viewer messages.',
  },
];

const PILLAR_CARDS = [
  {
    glow: 'white' as const,
    icon: '/bot.svg',
    title: 'Zero Browser Extensions Needed',
    desc: 'Stop fighting flaky Chrome injectors and messy popout windows. MultiChat streams live chat and moderation natively inside one dedicated dashboard.',
    footer: 'Pure Native Streaming & Zero Extensions',
  },
  {
    glow: 'white' as const,
    icon: '/Community.svg',
    title: 'Unified Creator Ecosystem',
    desc: 'Shared Central Auth sign-in keeps your profile, connected creator channels, and preferences synced seamlessly across our tools.',
    footer: 'Google-First Sign-In & Persistent Preferences',
  },
  {
    glow: 'white' as const,
    icon: '/dashboard.svg',
    title: 'Built for Live Multitasking',
    desc: 'Pin critical Superchats on stream, filter @mentions or gift events, search participants live, and manage chat settings from one clean drawer.',
    footer: 'Keyboard-Friendly & Low-Latency Feed',
  },
  {
    glow: 'blue' as const,
    icon: '/shield.svg',
    title: 'Protected Channel Controls',
    desc: 'Link your authenticated YouTube channel cleanly and run creator moderation actions without exposing sensitive credentials in public OBS overlays.',
    footer: 'Encrypted Session Handshake & Auto-Recovery',
  },
];

const FAQS = [
  {
    q: 'Do I need any browser extension to read YouTube Live Chat?',
    a: 'No. MultiChat connects cleanly on the backend without DOM scripts, extensions, or manual popout tabs so your live feed stays responsive during long streams.',
  },
  {
    q: 'Can I moderate YouTube chat (delete, timeout, ban) directly inside MultiChat?',
    a: 'Yes. Connect your authenticated YouTube channel once via Connect YouTube, then open the action menu on any message to delete, timeout, ban, or manage moderators in real time.',
  },
  {
    q: 'Which streaming platforms are supported together?',
    a: 'You can monitor and inspect live chat simultaneously across YouTube, Kick, and Twitch, complete with native badges, custom emotes, Superchats, Jewels, and gifted subscriptions.',
  },
  {
    q: 'How does the OBS Browser Overlay work?',
    a: 'Open the Overlay tab in Dashboard Settings to customize fonts, outlines, fade timing, and Highlight Superchat cards, then paste your overlay URL directly into OBS Studio or PRISM Live.',
  },
  {
    q: 'Is my Google / Supabase account synced with our creator ecosystem?',
    a: 'Yes. MultiChat shares the same Obsidian ecosystem authentication layer, so signing in with Google or email keeps your profile, preferences, and password recovery synced seamlessly.',
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Handle Kick OAuth callback params if Kick redirects to / with code & state
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    const state = urlParams.get('state');
    if (code && state) {
      window.location.href = `/api/kick/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;
      return;
    }

    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      setIsLoggedIn(Boolean(data?.user));
    }).catch(() => {});
  }, []);

  const primaryCtaHref = isLoggedIn ? '/dashboard' : '/signup';
  const primaryCtaLabel = isLoggedIn ? 'Open Dashboard' : 'Get Started Free';

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20 selection:text-white relative">
      <div className="ambient-glow" />
      <LandingNav />

      <main className="relative z-10 pt-[70px]">
        {/* CENTERED HERO SECTION */}
        <section className="relative min-h-[calc(100vh-70px)] min-h-[calc(100svh-70px)] flex flex-col items-center justify-center text-center px-4 sm:px-6 pt-10 pb-20 overflow-hidden">
          <div className="dynamic-bg-container" />
          <div className="dynamic-bg-overlay" />

          <div className="relative z-20 max-w-4xl mx-auto flex flex-col items-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-outfit font-extrabold tracking-tight leading-[1.12] py-2 animate-fade-in-up">
              <span className="bg-clip-text text-transparent bg-gradient-to-b from-white via-zinc-100 to-zinc-400">
                Unify Every Stream
                <br />
                With Real-Time{' '}
              </span>
              <span
                className="font-changa-one italic tracking-wider"
                style={{
                  color: '#a855f7',
                  textShadow: '0 0 28px rgba(168, 85, 247, 0.45)',
                }}
              >
                MULTICHAT
              </span>
            </h1>

            <p
              className="text-sm sm:text-base md:text-lg text-slate-400 font-medium tracking-normal mt-4 max-w-2xl mx-auto leading-relaxed animate-fade-in-up"
              style={{ animationDelay: '0.18s' }}
            >
              Read, moderate, and highlight live chat across YouTube, Twitch, and Kick in one place.
            </p>

            {/* Interactive Headline Statement */}
            <div
              className="mt-12 sm:mt-14 mb-10 sm:mb-12 flex flex-col items-center justify-center animate-fade-in-up"
              style={{ animationDelay: '0.28s' }}
            >
              <TextDisperse
                className="font-outfit font-extrabold tracking-tight text-[clamp(1.25rem,5.6vw,4.15rem)] leading-none text-white whitespace-nowrap"
                style={{ textShadow: '0 0 18px rgba(255, 255, 255, 0.28), 0 0 36px rgba(255, 255, 255, 0.12)' }}
              >
                ALL CHATS · 1 FEED
              </TextDisperse>
            </div>

            {/* Supported Platform Logos Strip */}
            <div
              className="mb-10 flex flex-wrap items-center justify-center gap-7 sm:gap-10 max-w-2xl mx-auto animate-fade-in-up"
              style={{ animationDelay: '0.32s' }}
            >
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-200 opacity-90 hover:opacity-100 hover:scale-105 transition-all duration-200 select-none">
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="#FF0000" aria-hidden="true">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
                <span>YouTube</span>
              </div>

              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-200 opacity-90 hover:opacity-100 hover:scale-105 transition-all duration-200 select-none">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="#53FC18" aria-hidden="true">
                  <path d="M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z" />
                </svg>
                <span>Kick</span>
              </div>

              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-zinc-200 opacity-90 hover:opacity-100 hover:scale-105 transition-all duration-200 select-none">
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="#9146FF" aria-hidden="true">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                <span>Twitch</span>
              </div>
            </div>

            {/* Primary Dual Hero CTAs */}
            <div
              className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto animate-fade-in-up"
              style={{ animationDelay: '0.38s' }}
            >
              <Link
                href={primaryCtaHref}
                className="hover-shimmer-btn w-full sm:w-auto h-12 px-8 rounded-xl inline-flex items-center justify-center gap-2 font-outfit font-bold text-sm sm:text-base text-black bg-white hover:bg-zinc-100 shadow-[0_8px_28px_rgba(255,255,255,0.2)] transition-all"
              >
                {primaryCtaLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/overlay"
                className="btn-secondary-glass !w-full sm:!w-[196px] !h-12 !rounded-xl text-sm sm:text-base"
              >
                <img src="/window.svg" alt="" className="w-4 h-4 object-contain shrink-0" />
                <span>OBS Overlay</span>
              </Link>
            </div>
          </div>
        </section>

        {/* DUAL SHOWCASE & WORKFLOW SECTION */}
        <section className="relative z-30 bg-black pt-16 sm:pt-20 border-t border-white/5">
          <DualShowcaseSection />

          {/* SUPPORTED PLATFORMS FANNED CARDS */}
          <MultiChatPipeline />

          {/* 8-CARD SPOTLIGHT FEATURE BENTO */}
          <section id="features" className="max-w-6xl mx-auto px-4 sm:px-6 mb-20 scroll-mt-24">
            <Reveal className="text-center mb-12">
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white font-outfit tracking-tight mb-3">
                Engineered for Modern Creators
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
                Every tool required for live multi-platform chat aggregation, instant moderation, and OBS overlays.
              </p>
            </Reveal>

            <div className="cards-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {BENTO_FEATURES.map((feat, idx) => (
                <Reveal key={feat.title} delay={(idx % 4) * 0.06} className="h-full">
                  <GlowCard
                    glowColor={feat.glow}
                    variant="feature"
                    className="p-6 flex flex-col gap-4 h-full"
                  >
                    <img
                      src={feat.icon}
                      alt={feat.title}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 object-contain"
                    />
                    <h3 className="text-base font-bold text-white font-outfit">{feat.title}</h3>
                    <p className="text-xs text-zinc-400 leading-relaxed">{feat.desc}</p>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </section>

          {/* 4 PILLAR CARDS */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 mb-20">
            <Reveal className="text-center mb-12">
              <h2 className="text-3xl sm:text-5xl font-extrabold text-white font-outfit tracking-tight mb-3">
                Built for Streamers, Proven Live
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
                Keep your focus on gameplay and community instead of wrestling messy chat tabs.
              </p>
            </Reveal>

            <div className="cards-grid grid grid-cols-1 md:grid-cols-2 gap-6">
              {PILLAR_CARDS.map((pillar, idx) => (
                <Reveal key={pillar.title} delay={(idx % 2) * 0.08} className="h-full">
                  <GlowCard
                    glowColor={pillar.glow}
                    variant="pillar"
                    className="p-7 sm:p-8 flex flex-col justify-between gap-6 h-full"
                  >
                    <div className="space-y-4">
                      <img
                        src={pillar.icon}
                        alt={pillar.title}
                        loading="lazy"
                        decoding="async"
                        className="w-9 h-9 object-contain"
                      />
                      <h3 className="text-xl sm:text-2xl font-black text-white font-outfit">
                        {pillar.title}
                      </h3>
                      <p className="text-sm text-zinc-400 leading-relaxed">{pillar.desc}</p>
                    </div>
                    <div className="pt-4 border-t border-white/5 flex items-center gap-2 text-xs font-semibold text-zinc-300">
                      <svg className="w-4 h-4 text-white shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      <span>{pillar.footer}</span>
                    </div>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </section>

          {/* STICKY SPLIT-COLUMN FAQ SECTION */}
          <section id="faq" className="max-w-5xl mx-auto px-4 sm:px-6 mb-24 scroll-mt-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 flex flex-col gap-5 lg:sticky lg:top-28">
                <Reveal>
                  <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-outfit tracking-tight">
                    Frequently Asked Questions
                  </h2>
                </Reveal>

                <Reveal delay={0.08}>
                  <div className="perf-card p-5 rounded-2xl border border-white/[0.12] bg-[#0d0d0d] shadow-[0_12px_36px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col gap-3">
                    <div className="flex items-center gap-2.5">
                      <img src="/discord.svg" alt="Discord" loading="lazy" decoding="async" className="w-5 h-5 object-contain" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
                        Need Direct Help?
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Join our Discord server for YouTube companion pairing tips, OBS Browser Source styling, and live troubleshooting.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <a
                        href="https://discord.com/invite/D9Pp2xZG3k"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all"
                      >
                        Join Discord
                      </a>
                      <Link
                        href="/help"
                        className="text-xs text-zinc-400 hover:text-white underline font-medium"
                      >
                        Setup Guides
                      </Link>
                      <Link
                        href="/faqs"
                        className="text-xs text-zinc-400 hover:text-white underline font-medium"
                      >
                        All FAQs
                      </Link>
                    </div>
                  </div>
                </Reveal>
              </div>

              <div className="lg:col-span-7 flex flex-col gap-3">
                {FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <Reveal key={item.q} delay={idx * 0.05}>
                      <div className={`faq-accordion-item ${isOpen ? 'open' : ''}`}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full text-left flex items-center justify-between gap-4 px-5 py-4 font-bold text-sm sm:text-base text-white hover:text-zinc-200 transition-colors cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={`w-5 h-5 text-zinc-400 shrink-0 transition-transform duration-300 ${
                              isOpen ? 'rotate-180 text-white' : ''
                            }`}
                          />
                        </button>

                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                              className="overflow-hidden"
                            >
                              <div className="px-5 pb-4 text-xs sm:text-sm text-zinc-400 leading-relaxed">
                                {item.a}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
            </div>
          </section>

          {/* FINAL CLEAN UNBOXED CTA */}
          <section id="support" className="max-w-3xl mx-auto px-4 sm:px-6 mb-10 text-center scroll-mt-24">
            <div className="space-y-5">
              <h2 className="text-3xl sm:text-5xl font-extrabold font-outfit text-white tracking-tight">
                Ready to Unify Your Live Chat?
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto leading-relaxed">
                Launch your dashboard in seconds across YouTube, Kick, and Twitch.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
                <Link
                  href={primaryCtaHref}
                  className="hover-shimmer-btn w-full sm:w-56 h-[50px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-zinc-200 text-black font-extrabold text-sm cursor-pointer shadow-[0_10px_35px_rgba(255,255,255,0.16)]"
                >
                  {primaryCtaLabel}
                </Link>
                <Link
                  href="/help"
                  className="btn-secondary-glass !w-full sm:!w-56 !h-[50px] !rounded-xl !text-sm inline-flex items-center justify-center"
                >
                  Setup &amp; Help Guide
                </Link>
              </div>
            </div>
          </section>

          <SiteFooter />
        </section>
      </main>
    </div>
  );
}
