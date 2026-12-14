'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BrandEmblem, BrandLogo } from '@/components/ui/BrandLogo';
import { PortalModal } from '@/components/ui/PortalModal';
import { Reveal } from '@/components/ui/Reveal';
import { X, CheckCircle2, Tv, ShieldCheck, ArrowRight } from 'lucide-react';

function setup3DTiltElement(el: HTMLElement | null) {
  if (!el || typeof window === 'undefined') return () => {};
  if (!window.matchMedia('(min-width: 768px)').matches) return () => {};
  if (document.documentElement.classList.contains('no-gpu')) return () => {};

  let rect: DOMRect | null = null;
  let isClicking = false;
  let tiltRafId: number | null = null;
  let lastEvent: MouseEvent | null = null;

  const applyTransform = () => {
    tiltRafId = null;
    if (!rect || !lastEvent) return;
    const x = lastEvent.clientX - rect.left;
    const y = lastEvent.clientY - rect.top;
    const xc = rect.width / 2;
    const yc = rect.height / 2;

    const angleX = ((yc - y) / yc) * 8;
    const angleY = ((x - xc) / xc) * 8;

    if (isClicking) {
      el.style.transform = `perspective(1000px) rotateX(${angleX}deg) rotateY(${angleY}deg) scale(0.95) rotateZ(1.7deg) translateY(-2px)`;
    } else {
      el.style.transform = `perspective(1000px) rotateX(${angleX}deg) rotateY(${angleY}deg) scale(1.02) translateY(-6px)`;
    }
  };

  const scheduleTransform = (e: MouseEvent) => {
    lastEvent = e;
    if (!tiltRafId) {
      tiltRafId = requestAnimationFrame(applyTransform);
    }
  };

  const onEnter = () => {
    rect = el.getBoundingClientRect();
    el.style.transition =
      'transform 0.15s cubic-bezier(0.25, 0.8, 0.25, 1), box-shadow 0.3s ease, border-color 0.3s ease';
  };
  const onMove = (e: MouseEvent) => scheduleTransform(e);
  const onDown = (e: MouseEvent) => {
    isClicking = true;
    scheduleTransform(e);
  };
  const onUp = (e: MouseEvent) => {
    isClicking = false;
    scheduleTransform(e);
  };
  const onLeave = () => {
    isClicking = false;
    lastEvent = null;
    if (tiltRafId) {
      cancelAnimationFrame(tiltRafId);
      tiltRafId = null;
    }
    el.style.transition = '';
    el.style.transform = '';
    rect = null;
  };

  el.addEventListener('mouseenter', onEnter, { passive: true });
  el.addEventListener('mousemove', onMove, { passive: true });
  el.addEventListener('mousedown', onDown, { passive: true });
  el.addEventListener('mouseup', onUp, { passive: true });
  el.addEventListener('mouseleave', onLeave, { passive: true });

  return () => {
    if (tiltRafId) cancelAnimationFrame(tiltRafId);
    el.removeEventListener('mouseenter', onEnter);
    el.removeEventListener('mousemove', onMove);
    el.removeEventListener('mousedown', onDown);
    el.removeEventListener('mouseup', onUp);
    el.removeEventListener('mouseleave', onLeave);
    el.style.transition = '';
    el.style.transform = '';
  };
}

export function DualShowcaseSection() {
  const [videoOpen, setVideoOpen] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const infoCardRef = useRef<HTMLDivElement>(null);
  const ytCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cleanInfo = setup3DTiltElement(infoCardRef.current);
    const cleanYt = setup3DTiltElement(ytCardRef.current);
    return () => {
      cleanInfo();
      cleanYt();
    };
  }, []);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 mb-24 relative z-20">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
        {/* Left Card: Hover-Flip Brand & Plan Preview Card */}
        <Reveal delay={0.04} y={24}>
          <div
            ref={infoCardRef}
            id="pricing-preview"
            className={`premium-info-card-wrapper aspect-[16/10] sm:aspect-[16/9] min-h-[240px] sm:min-h-[250px] md:min-h-[255px] w-full ${isFlipped ? 'is-flipped' : ''}`}
            onClick={() => setIsFlipped((prev) => !prev)}
          >
            <div className="premium-info-card w-full h-full">
              {/* macOS Window Controls */}
              <div className="absolute top-3.5 left-4 sm:top-4 sm:left-5 flex gap-1.5 z-30">
                <span className="w-2.5 h-2.5 rounded-full bg-[#ff605c] shadow-[0_2px_4px_rgba(0,0,0,0.2)]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd44] shadow-[0_2px_4px_rgba(0,0,0,0.2)]" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#00ca4e] shadow-[0_2px_4px_rgba(0,0,0,0.2)]" />
              </div>

              {/* Clean Front Center Emblem Only */}
              <div className="premium-info-card-logo-container w-full h-full flex items-center justify-center p-6">
                <BrandEmblem className="w-24 h-24 sm:w-28 sm:h-28 object-contain drop-shadow-[0_10px_25px_rgba(0,0,0,0.5)]" />
              </div>

              {/* Flip Content Overlay */}
              <div className="premium-info-card-content justify-center">
                <div className="absolute top-3.5 left-4 sm:top-4 sm:left-5 flex gap-1.5 z-20">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ff605c]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd44]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00ca4e]" />
                </div>

                <div className="mt-6 sm:mt-7 w-full flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0 flex flex-col items-start">
                    <BrandLogo className="!h-7 sm:!h-8 md:!h-9" />
                    <p className="text-xs sm:text-sm font-medium text-slate-300 italic mt-1">
                      YouTube · Kick · Twitch
                    </p>

                    <div className="mt-2 sm:mt-2.5 flex flex-col gap-0.5 w-full border-t border-white/10 pt-2">
                      <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider leading-tight">
                        UNIFIED STREAM CHAT &amp; MODERATION
                      </span>
                      <span className="text-xs sm:text-sm font-medium text-slate-300">
                        starting @{' '}
                        <span className="text-emerald-400 font-extrabold text-sm sm:text-base">
                          ₹0
                        </span>
                        /free · creator plans
                      </span>
                      <Link
                        href="/pricing"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[10px] sm:text-[11px] font-semibold text-slate-400 hover:text-white underline mt-1 transition-colors duration-200 cursor-pointer w-fit"
                      >
                        click here to learn more
                      </Link>
                    </div>
                  </div>

                  <div className="hidden sm:flex flex-shrink-0 items-center justify-center p-1">
                    <BrandEmblem className="w-14 h-14 md:w-16 md:h-16 lg:w-20 lg:h-20 object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)] transition-transform duration-300 hover:scale-105" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Right Card: Tutorial Walkthrough Preview Card */}
        <Reveal delay={0.14} y={24}>
          <div
            ref={ytCardRef}
            id="tutorialVideoCard"
            onClick={() => setVideoOpen(true)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setVideoOpen(true)}
            className="yt-preview-card border border-white/5 rounded-3xl overflow-hidden cursor-pointer relative aspect-[16/10] sm:aspect-[16/9] min-h-[240px] sm:min-h-[250px] md:min-h-[255px] w-full group transition-all duration-300 hover:scale-[1.02] hover:border-red-500/30 hover:shadow-[0_15px_40px_rgba(239,68,68,0.15)]"
          >
            {/* Video Thumbnail Image */}
            <img
              src="https://img.youtube.com/vi/bp8QKSlOvoM/maxresdefault.jpg"
              alt="MultiChat Setup Walkthrough"
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover opacity-75 transition-all duration-500 group-hover:scale-105 group-hover:opacity-90"
              onError={(e) => {
                e.currentTarget.src = 'https://img.youtube.com/vi/bp8QKSlOvoM/hqdefault.jpg';
              }}
            />

            {/* Dark gradient overlay for readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/60 z-10" />

            {/* Top Bar Overlay */}
            <div className="absolute top-3 left-4 right-4 flex items-start gap-2.5 z-20">
              <img
                className="w-8 h-8 rounded-full shadow-md border border-white/10 flex-shrink-0 object-cover"
                src="/bunny-avatar.jpg"
                alt="Bunny Sank"
                loading="lazy"
                decoding="async"
              />
              <div className="min-w-0 flex-grow">
                <h4 className="text-xs md:text-sm font-bold text-white leading-snug truncate shadow-sm">
                  How to Read &amp; Moderate YouTube, Kick &amp; Twitch Chat in One Place
                </h4>
                <p className="text-[10px] text-slate-300 font-semibold mt-0.5 tracking-wide flex items-center gap-1.5">
                  Bunny Sank
                  <span className="perf-watch w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                  YouTube
                </p>
              </div>
            </div>

            {/* Center YouTube Play Icon Overlay */}
            <div className="absolute inset-0 flex items-center justify-center z-20">
              <div className="yt-play-btn w-16 h-11 bg-black/75 rounded-xl flex items-center justify-center text-white border border-white/10 group-hover:bg-red-600 shadow-xl group-hover:scale-110">
                <svg className="yt-play-btn-svg w-7 h-7 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>

            {/* Bottom controls matching authentic Player overlay */}
            <div className="absolute bottom-3.5 left-4 right-4 flex items-center justify-between z-20 text-white/70 text-[11px]">
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 10.742l4.828-2.414m0 0a3 3 0 10-3.62-3.62l-4.83 2.414M15 11.25a3 3 0 11-6 0 3 3 0 016 0zm-6 2.5l-4.83 2.414a3 3 0 11-1.18-2.617l4.83-2.414" />
                </svg>
                <svg className="w-4 h-4 hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="flex items-center gap-1 font-semibold text-white/80 hover:text-white transition-colors">
                <span>Watch on</span>
                <span className="flex items-center gap-0.5 bg-black/35 px-1.5 py-0.5 rounded border border-white/5 text-[10px] font-extrabold tracking-tight">
                  <svg className="w-3.5 h-3 text-red-500 fill-current" viewBox="0 0 24 24">
                    <path d="M23.498 6.163c-.272-.98-1.04-1.748-2.02-2.02C19.694 3.75 12 3.75 12 3.75s-7.693 0-9.477.393c-.98.272-1.748 1.04-2.02 2.02C0 7.948 0 12 0 12s0 4.052.523 5.837c.272.98 1.04 1.748 2.02 2.02 1.784.393 9.477.393 9.477.393s7.694 0 9.477-.393c.98-.272 1.748-1.04 2.02-2.02C24 16.052 24 12 24 12s0-4.052-.502-5.837z" />
                    <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="white" />
                  </svg>
                  YouTube
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Setup Walkthrough Modal */}
      <PortalModal
        isOpen={videoOpen}
        onClose={() => setVideoOpen(false)}
        className="max-w-3xl"
      >
        <div className="relative w-full bg-[#0d0d0d] border border-white/[0.12] rounded-3xl overflow-y-auto max-h-[90vh] shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] p-5 sm:p-8 text-white">
          <button
            type="button"
            onClick={() => setVideoOpen(false)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center transition-all cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3 mb-5">
            <BrandEmblem className="w-8 h-8" />
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold font-outfit text-white">
                How MultiChat Works
              </h3>
              <p className="text-xs text-zinc-400">
                Real-time unified chat, moderation &amp; OBS overlays across platforms
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {[
              {
                step: '01',
                title: 'Connect Channels',
                desc: 'Add your YouTube, Kick, and Twitch streams in the dashboard without needing any browser extension.',
                icon: Tv,
              },
              {
                step: '02',
                title: 'Read & Moderate Live',
                desc: 'View messages, Superchats, Jewels, and gifts together while deleting, timing out, or banning in one click.',
                icon: ShieldCheck,
              },
              {
                step: '03',
                title: 'Go Live With OBS',
                desc: 'Copy your customized rolling chat or pinned Highlight Overlay link directly into OBS Studio.',
                icon: CheckCircle2,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-zinc-300">
                    Step {item.step}
                  </span>
                  <item.icon className="w-4 h-4 text-emerald-400" />
                </div>
                <h4 className="text-sm font-bold text-white mt-1">{item.title}</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
            <span className="text-xs text-zinc-400">
              Full YouTube Companion &amp; OBS Overlay setup guides available anytime.
            </span>
            <Link
              href="/help"
              onClick={() => setVideoOpen(false)}
              className="hover-shimmer-btn px-5 py-2.5 rounded-xl bg-white text-black font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              Open Setup Guide <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </PortalModal>
    </section>
  );
}
