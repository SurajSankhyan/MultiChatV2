'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Zap } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';

type PlatformKey = 'youtube' | 'kick' | 'twitch';

interface PlatformStage {
  id: number;
  platform: PlatformKey;
  title: string;
  subtitle: string;
  desc: string;
  cardClass: string;
  horizonClass: string;
  accentColor: string;
  footerLabel: string;
}

const PLATFORM_STAGES: PlatformStage[] = [
  {
    id: 0,
    platform: 'youtube',
    title: 'YouTube',
    subtitle: 'Superchats · Memberships · Jewels',
    desc: 'Stream live chat directly with zero browser extensions. Moderate messages, pin Superchats, and handle channel moderators live.',
    cardClass: 'pipeline-stack-card-red',
    horizonClass: 'pipeline-horizon-red',
    accentColor: 'text-red-400',
    footerLabel: 'Live Chat & Superchats',
  },
  {
    id: 1,
    platform: 'kick',
    title: 'Kick',
    subtitle: 'Kicks · Gifted Subs · Verified Badges',
    desc: 'Capture Kick streams in real time with authentic broadcaster, VIP, founder, OG, and subscriber badges intact.',
    cardClass: 'pipeline-stack-card-emerald',
    horizonClass: 'pipeline-horizon-emerald',
    accentColor: 'text-emerald-400',
    footerLabel: 'Kick Emotes & Badges',
  },
  {
    id: 2,
    platform: 'twitch',
    title: 'Twitch',
    subtitle: 'Bits · Custom Emotes · Mod Actions',
    desc: 'Merge Twitch live chat alongside YouTube and Kick with native channel emotes, badges, replies, and follower info.',
    cardClass: 'pipeline-stack-card-purple',
    horizonClass: 'pipeline-horizon-purple',
    accentColor: 'text-purple-400',
    footerLabel: 'Twitch Emotes & Chat',
  },
];

function PlatformStageLogo({ platform }: { platform: PlatformKey }) {
  if (platform === 'youtube') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
        fill="#FF0000"
        aria-hidden="true"
      >
        <path d="M23.498 6.163a3.003 3.003 0 0 0-2.11-2.108C19.524 3.545 12 3.545 12 3.545s-7.525 0-9.388.51a3.003 3.003 0 0 0-2.11 2.108C0 8.028 0 12 0 12s0 3.972.502 5.837a3.003 3.003 0 0 0 2.11 2.108c1.863.51 9.388.51 9.388.51s7.524 0 9.388-.51a3.003 3.003 0 0 0 2.11-2.108c.502-1.865.502-5.837.502-5.837s0-3.972-.502-5.837z" />
        <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (platform === 'kick') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
        fill="#53FC18"
        aria-hidden="true"
      >
        <path d="M1.333 0h8v5.333H12V2.667h2.667V0h8v8H20v2.667h-2.667v2.666H20V16h2.667v8h-8v-2.667H12v-2.666H9.333V24h-8Z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="w-11 h-11 sm:w-12 sm:h-12 drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)]"
      fill="#9146FF"
      aria-hidden="true"
    >
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
    </svg>
  );
}

export function MultiChatPipeline() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [viewportWidth, setViewportWidth] = useState(1024);

  useEffect(() => {
    const checkViewport = () => setViewportWidth(window.innerWidth || 1024);
    checkViewport();
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    let intersecting = true;
    const syncActive = () => setIsVisible(intersecting && !document.hidden);

    const observer = new IntersectionObserver(
      ([entry]) => {
        intersecting = entry?.isIntersecting ?? true;
        syncActive();
      },
      { rootMargin: '400px 0px' }
    );
    observer.observe(el);
    document.addEventListener('visibilitychange', syncActive);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncActive);
    };
  }, []);

  useEffect(() => {
    if (isPaused || !isVisible) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % PLATFORM_STAGES.length);
    }, 3400);
    return () => clearInterval(timer);
  }, [isPaused, isVisible]);

  const xSpread = viewportWidth < 420 ? 38 : viewportWidth < 640 ? 84 : viewportWidth < 768 ? 132 : 164;

  return (
    <section ref={sectionRef} className="max-w-5xl mx-auto px-4 sm:px-6 mb-24">
      <Reveal className="text-center mb-10">
        <h2 className="text-3xl sm:text-5xl font-extrabold text-white font-outfit tracking-tight">
          Supported Platforms
        </h2>
        <p className="text-sm sm:text-base text-zinc-400 mt-3 max-w-xl mx-auto leading-relaxed">
          MultiChat unifies YouTube, Kick, and Twitch chat streams into one fast command deck and clean OBS overlay.
        </p>
      </Reveal>

      <Reveal
        delay={0.08}
        className="relative flex flex-col items-center justify-center pt-4"
        aria-label="Supported streaming platforms: YouTube, Kick, and Twitch"
      >
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="relative flex flex-col items-center w-full"
        >
          <div
            className="pipeline-wrap-card"
            aria-label="YouTube to Kick to Twitch platform showcase"
          >
            {PLATFORM_STAGES.map((stage, idx) => {
              const rel = (idx - activeIndex + PLATFORM_STAGES.length) % PLATFORM_STAGES.length;
              const slot =
                rel === 0
                  ? { x: 0, y: 0, rotate: 0, scale: 1, zIndex: 15, opacity: 1 }
                  : rel === 1
                  ? { x: xSpread, y: 28, rotate: 13, scale: 0.9, zIndex: 8, opacity: 0.72 }
                  : { x: -xSpread, y: 28, rotate: -13, scale: 0.9, zIndex: 5, opacity: 0.72 };

              return (
                <motion.div
                  key={stage.title}
                  onClick={() => setActiveIndex(idx)}
                  style={{ zIndex: slot.zIndex }}
                  animate={{
                    x: slot.x,
                    y: slot.y,
                    rotate: slot.rotate,
                    scale: slot.scale,
                    opacity: slot.opacity,
                  }}
                  transition={{
                    duration: 0.8,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`pipeline-stack-card ${stage.cardClass}`}
                >
                  <div className="pipeline-stack-content">
                    <span className="pipeline-engraved-num" aria-hidden="true">
                      {stage.id + 1}
                    </span>

                    <div className="flex flex-col items-center text-center space-y-2.5 my-auto">
                      <div className="flex items-center justify-center h-14">
                        <PlatformStageLogo platform={stage.platform} />
                      </div>

                      <div>
                        <h3 className="text-base sm:text-lg font-extrabold text-white font-outfit tracking-tight leading-snug">
                          {stage.title}
                        </h3>
                        <p className={`text-[10px] sm:text-[11px] font-semibold mt-1 leading-snug ${stage.accentColor}`}>
                          {stage.subtitle}
                        </p>
                      </div>

                      <p className="text-[10.5px] min-[420px]:text-[11px] sm:text-xs text-zinc-300/90 leading-snug sm:leading-relaxed">
                        {stage.desc}
                      </p>
                    </div>

                    {/* Centered Stage Footer */}
                    {stage.id === 0 && (
                      <div className="w-full pt-2.5 border-t border-white/10 flex flex-col items-center gap-1">
                        <span className="text-[11px] font-semibold text-white whitespace-nowrap">
                          {stage.footerLabel}
                        </span>
                      </div>
                    )}

                    {stage.id === 1 && (
                      <div className="w-full pt-2.5 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-zinc-200 font-medium truncate">
                          {stage.footerLabel}
                        </span>
                      </div>
                    )}

                    {stage.id === 2 && (
                      <div className="w-full pt-2.5 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px]">
                        <Zap className="w-3.5 h-3.5 text-purple-400 animate-pulse shrink-0" />
                        <span className="text-zinc-200 font-semibold whitespace-nowrap">
                          {stage.footerLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}

            {/* Color-Synced Dual Glowing Horizon Laser Lines */}
            <div className="pipeline-horizon-lines" aria-hidden="true">
              {PLATFORM_STAGES.map((stage) => (
                <div
                  key={stage.id}
                  className={`pipeline-horizon-layer ${stage.horizonClass}`}
                  style={{ opacity: activeIndex === stage.id ? 1 : 0 }}
                >
                  <div className="pipeline-horizon-line" />
                  <div className="pipeline-horizon-line" />
                </div>
              ))}
            </div>
          </div>

          {/* Minimal Switcher Dots */}
          <div className="mt-5 flex items-center justify-center gap-2">
            {PLATFORM_STAGES.map((stage, idx) => (
              <button
                key={stage.title}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Focus ${stage.title}`}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  activeIndex === idx ? 'w-7 bg-white' : 'w-2 bg-white/25 hover:bg-white/45'
                }`}
              />
            ))}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
