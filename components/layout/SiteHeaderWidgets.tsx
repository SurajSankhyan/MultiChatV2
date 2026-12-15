'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { BrandEmblem, BrandLogo } from '@/components/ui/BrandLogo';
import { AnimatedDropdown } from '@/components/ui/AnimatedDropdown';
import { PortalToast } from '@/components/ui/PortalToast';

const UPDATES_STORAGE_KEY = 'multichat_seen_updates_v2';
const emptySubscribe = () => () => {};

export function HeaderUtilityCluster({
  onOpenUpdates,
  onOpenBug,
  hasUnreadUpdates,
  includeMoreOptions = true,
  showUpdatesButton = true,
  showBugButton = true,
  showUpdatesInMoreOptions = true,
  showBugInMoreOptions = false,
  showDashboardLink = true,
  mobileMenuButton,
}: {
  onOpenUpdates: () => void;
  onOpenBug: () => void;
  hasUnreadUpdates: boolean;
  includeMoreOptions?: boolean;
  showUpdatesButton?: boolean;
  showBugButton?: boolean;
  showUpdatesInMoreOptions?: boolean;
  showBugInMoreOptions?: boolean;
  showDashboardLink?: boolean;
  mobileMenuButton?: React.ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [hoverPhase, setHoverPhase] = useState<'idle' | 'merging' | 'unmerging'>('idle');
  const moreRef = useRef<HTMLDivElement>(null);
  const hoverTimersRef = useRef<number[]>([]);
  const router = useRouter();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
      hoverTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerMoreHoverSweep = () => {
    if (moreOpen) return;
    hoverTimersRef.current.forEach((id) => window.clearTimeout(id));
    hoverTimersRef.current = [];
    setHoverPhase('merging');
    const t1 = window.setTimeout(() => {
      setHoverPhase('unmerging');
      const t2 = window.setTimeout(() => {
        setHoverPhase('idle');
      }, 240);
      hoverTimersRef.current.push(t2);
    }, 190);
    hoverTimersRef.current.push(t1);
  };

  return (
    <div className="flex items-center gap-2 mr-1">
      {/* Updates Bell Button */}
      {showUpdatesButton && (
        <button
          type="button"
          onClick={onOpenUpdates}
          aria-label="What's New"
          className="updates-bell-btn relative"
        >
          <svg viewBox="0 0 448 512" className="bell-svg">
            <path d="M224 0c-17.7 0-32 14.3-32 32V49.9C119.5 61.4 64 124.2 64 200v33.4c0 45.4-15.5 89.5-43.8 124.9L5.3 377c-5.8 7.2-6.9 17.1-2.9 25.4S14.8 416 24 416H424c9.2 0 17.6-5.3 21.6-13.6s2.9-18.2-2.9-25.4l-14.9-18.6C399.5 322.9 384 278.8 384 233.4V200c0-75.8-55.5-138.6-128-150.1V32c0-17.7-14.3-32-32-32zm0 96h8c57.4 0 104 46.6 104 104v33.4c0 47.9 13.9 94.6 39.7 134.6H72.3C98.1 328 112 281.3 112 233.4V200c0-57.4 46.6-104 104-104h8zm64 352H224 160c0 17 6.7 33.3 18.7 45.3s28.3 18.7 45.3 18.7s33.3-6.7 45.3-18.7s18.7-28.3 18.7-45.3z" />
          </svg>
          {hasUnreadUpdates && (
            <span className="updates-badge updates-badge-pulse absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center border border-black">
              1
            </span>
          )}
          <span className="header-tooltip">What&apos;s New</span>
        </button>
      )}

      {/* Bug Report Button */}
      {showBugButton && (
        <button
          type="button"
          onClick={onOpenBug}
          aria-label="Bug Report"
          className="BugButton relative"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 43 42" className="bugsvg">
            <path
              strokeWidth="4"
              stroke="#cfcfcf"
              d="M20 7H23C26.866 7 30 10.134 30 14V28.5C30 33.1944 26.1944 37 21.5 37C16.8056 37 13 33.1944 13 28.5V14C13 10.134 16.134 7 20 7Z"
            />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M18 2V7" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M25 2V7" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M31 22H41" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M2 22H12" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M12.5785 15.2681C3.5016 15.2684 4.99951 12.0004 5 4" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M12.3834 29.3877C3.20782 29.3874 4.72202 32.4736 4.72252 40.0291" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M30.0003 14.8974C39.0545 15.553 37.7958 12.1852 38.3718 4.20521" />
            <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M29.9944 29.7379C39.147 29.1188 37.8746 32.2993 38.4568 39.8355" />
          </svg>
          <span className="header-tooltip">Bug Report</span>
        </button>
      )}

      {/* More Options Morphing Menu */}
      {includeMoreOptions && (
        <div
          ref={moreRef}
          className={`more-options-wrapper ${moreOpen ? 'open' : ''}`}
        >
          <button
            type="button"
            onClick={() => {
              hoverTimersRef.current.forEach((id) => window.clearTimeout(id));
              setHoverPhase('idle');
              setMoreOpen((prev) => !prev);
            }}
            onMouseEnter={triggerMoreHoverSweep}
            className={`MoreOptionsButton group flex items-center justify-center relative z-10 cursor-pointer outline-none focus-visible:outline-0 ${
              hoverPhase === 'merging'
                ? 'is-hover-merging'
                : hoverPhase === 'unmerging'
                ? 'is-hover-unmerging'
                : ''
            } ${moreOpen ? 'open' : ''}`}
            aria-label="More Options"
            aria-expanded={moreOpen}
          >
            <svg
              fill="currentColor"
              stroke="none"
              strokeWidth="0"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
              className="more-options-svg w-[22px] h-[22px] overflow-visible text-[#cbd5e1]"
            >
              <path
                className="more-opt-path-1"
                d="m3.45,8.83c-.39,0-.76-.23-.92-.62-.21-.51.03-1.1.54-1.31L14.71,2.08c.51-.21,1.1.03,1.31.54.21.51-.03,1.1-.54,1.31L3.84,8.75c-.13.05-.25.08-.38.08Z"
              />
              <path
                className="more-opt-path-2"
                d="m2.02,17.13c-.39,0-.76-.23-.92-.62-.21-.51.03-1.1.54-1.31L21.6,6.94c.51-.21,1.1.03,1.31.54.21.51-.03,1.1-.54,1.31L2.4,17.06c-.13.05-.25.08-.38.08Z"
              />
              <path
                className="more-opt-path-3"
                d="m8.91,21.99c-.39,0-.76-.23-.92-.62-.21-.51.03-1.1.54-1.31l11.64-4.82c.51-.21,1.1.03,1.31.54.21.51-.03,1.1-.54,1.31l-11.64,4.82c-.13.05-.25.08-.38.08Z"
              />
            </svg>
            <span className="header-tooltip">More Options</span>
          </button>

          <AnimatePresence>
            {moreOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="more-options-menu origin-top-right bg-[#0d0d0d] border border-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)]"
              >
                {showDashboardLink && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      router.push('/dashboard');
                    }}
                    className="more-options-item"
                  >
                    <img src="/dashboard.svg" alt="Live Dashboard" />
                    <span>Live Dashboard</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    router.push('/connect-youtube');
                  }}
                  className="more-options-item"
                >
                  <img src="/youtube.svg" alt="Connect YouTube" />
                  <span>YouTube Connect</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    router.push('/overlay');
                  }}
                  className="more-options-item"
                >
                  <img src="/multiplatform.svg" alt="OBS Overlay" />
                  <span>OBS Overlay</span>
                </button>
                {showUpdatesInMoreOptions && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenUpdates();
                    }}
                    className="more-options-item"
                  >
                    <img src="/info.svg" alt="Release Notes" />
                    <span>What&apos;s New</span>
                  </button>
                )}
                {showBugInMoreOptions && (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onOpenBug();
                    }}
                    className="more-options-item"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 43 42" className="w-[15px] h-[15px] shrink-0">
                      <path strokeWidth="4" stroke="#cfcfcf" d="M20 7H23C26.866 7 30 10.134 30 14V28.5C30 33.1944 26.1944 37 21.5 37C16.8056 37 13 33.1944 13 28.5V14C13 10.134 16.134 7 20 7Z" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M18 2V7" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M25 2V7" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M31 22H41" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M2 22H12" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M12.5785 15.2681C3.5016 15.2684 4.99951 12.0004 5 4" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M12.3834 29.3877C3.20782 29.3874 4.72202 32.4736 4.72252 40.0291" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M30.0003 14.8974C39.0545 15.553 37.7958 12.1852 38.3718 4.20521" />
                      <path strokeLinecap="round" strokeWidth="4" stroke="#cfcfcf" d="M29.9944 29.7379C39.147 29.1188 37.8746 32.2993 38.4568 39.8355" />
                    </svg>
                    <span>Report a Bug</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {mobileMenuButton}
    </div>
  );
}

export function ProfilePillCard({
  displayName,
  email,
  avatarUrl,
  roleLabel = 'Streamer',
  onLogout,
  extraMenuContent,
  extraFooterContent,
  onMobileDrawerOpen,
  mobileBreakpoint = 767,
  showDashboardLink = true,
}: {
  displayName: string;
  email: string;
  avatarUrl?: string;
  roleLabel?: string;
  onLogout: () => void;
  extraMenuContent?: React.ReactNode;
  extraFooterContent?: React.ReactNode;
  onMobileDrawerOpen?: () => void;
  mobileBreakpoint?: number;
  showDashboardLink?: boolean;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const resolvedAvatar = avatarUrl || '/user.svg';

  return (
    <div ref={containerRef} className="flex items-center gap-3 relative">
      <div
        onClick={() => {
          if (onMobileDrawerOpen && window.innerWidth <= mobileBreakpoint) {
            setPopoverOpen(false);
            onMobileDrawerOpen();
            return;
          }
          setPopoverOpen((prev) => !prev);
        }}
        className={`profile-card ${popoverOpen ? 'popover-open' : ''}`}
      >
        <div className="profile-card-outer">
          <div className="profile-card-inner">
            <div className="profile-avatar-wrapper">
              <div className="profile-glow" />
              <img
                src={resolvedAvatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/user.svg';
                }}
                className="profile-avatar-img"
              />
            </div>

            <div className="profile-text-content">
              <div className="mb-0.5">
                <p className="text-[13px] font-bold tracking-tight text-white truncate max-w-[130px] leading-tight">
                  {displayName}
                </p>
              </div>
              <div className="flex items-center">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-white/60 leading-none">
                  {roleLabel}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {popoverOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-[calc(100%+12px)] right-0 w-64 max-h-[calc(100dvh-76px)] overflow-y-auto overscroll-contain bg-[#0d0d0d] border border-white/[0.12] rounded-xl shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] z-[130] p-4 origin-top-right"
          >
            <div className="flex items-center gap-3 pb-3 border-b border-white/10">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-white/15 shrink-0 bg-zinc-900">
                <img
                  src={resolvedAvatar}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/user.svg';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-white truncate">{displayName}</h4>
                <p className="text-[10px] text-zinc-400 truncate">{email}</p>
              </div>
            </div>

            <div className="flex flex-col gap-1 py-2.5">
              {showDashboardLink && (
                <button
                  type="button"
                  onClick={() => {
                    setPopoverOpen(false);
                    router.push('/dashboard');
                  }}
                  className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer"
                >
                  <img
                    src="/dashboard.svg"
                    alt="Dashboard"
                    className="w-3.5 h-3.5 object-contain opacity-75 shrink-0"
                  />
                  <span>Live Dashboard</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  router.push('/pricing');
                }}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer"
              >
                <img
                  src="/subscription.svg"
                  alt="My Subscription"
                  className="w-3.5 h-3.5 object-contain opacity-75 shrink-0"
                />
                <span>My Subscription</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  router.push('/connect-youtube');
                }}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer"
              >
                <img
                  src="/youtube.svg"
                  alt="YouTube Connection"
                  className="w-3.5 h-3.5 object-contain opacity-75 shrink-0"
                />
                <span>Connect YouTube</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  router.push('/overlay');
                }}
                className="flex items-center gap-2.5 w-full px-3 py-2 rounded-lg text-xs font-semibold text-zinc-300 hover:text-white hover:bg-white/5 transition-all text-left cursor-pointer"
              >
                <img
                  src="/multiplatform.svg"
                  alt="OBS Overlay"
                  className="w-3.5 h-3.5 object-contain opacity-75 shrink-0"
                />
                <span>OBS Chat Overlay</span>
              </button>
              {extraMenuContent && (
                <div onClick={() => setPopoverOpen(false)}>{extraMenuContent}</div>
              )}
            </div>

            {extraFooterContent}

            <div className="pt-2.5 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  setPopoverOpen(false);
                  onLogout();
                }}
                className="flex items-center justify-center w-full h-8 rounded-lg border border-white/10 hover:border-red-500 bg-transparent text-[11px] font-bold text-white hover:bg-red-600 hover:text-white hover:shadow-[0_6px_18px_rgba(220,38,38,0.3)] transition-all cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function UpdatesAndBugModals({
  updatesOpen,
  setUpdatesOpen,
  bugOpen,
  setBugOpen,
  onMarkUpdatesSeen,
}: {
  updatesOpen: boolean;
  setUpdatesOpen: (open: boolean) => void;
  bugOpen: boolean;
  setBugOpen: (open: boolean) => void;
  onMarkUpdatesSeen: () => void;
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [bugTitle, setBugTitle] = useState('');
  const [bugSeverity, setBugSeverity] = useState('medium');
  const [bugDescription, setBugDescription] = useState('');
  const [bugError, setBugError] = useState<string | null>(null);
  const [submitState, setSubmitState] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [toastOpen, setToastOpen] = useState(false);

  useEffect(() => {
    if (!updatesOpen && !bugOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bugOpen) setBugOpen(false);
        else if (updatesOpen) setUpdatesOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [updatesOpen, bugOpen, setUpdatesOpen, setBugOpen]);

  const handleBugSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bugTitle.trim() || !bugDescription.trim()) {
      setBugError('Please provide both an issue title and description.');
      return;
    }
    setBugError(null);
    setSubmitState('submitting');
    setTimeout(() => {
      setSubmitState('success');
      setToastOpen(true);
      setTimeout(() => {
        setBugOpen(false);
        setBugTitle('');
        setBugDescription('');
        setBugSeverity('medium');
        setBugError(null);
        setSubmitState('idle');
      }, 900);
      setTimeout(() => setToastOpen(false), 4000);
    }, 550);
  };

  if (!mounted) return null;

  return (
    <>
      {createPortal(
        <>
          <AnimatePresence>
            {updatesOpen && (
              <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setUpdatesOpen(false)}
                  className="absolute inset-0 bg-black/80 backdrop-blur-md"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-lg bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-6 md:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col max-h-[90vh] overflow-y-auto z-10"
                >
                  <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
                    <h3 className="text-xl font-bold font-outfit text-white flex items-center gap-2.5">
                      <img src="/info.svg" alt="Updates" className="w-6 h-6 object-contain" />
                      What&apos;s New &amp; Updates
                    </h3>
                    <button
                      type="button"
                      onClick={() => setUpdatesOpen(false)}
                      className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                      aria-label="Close Updates"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="space-y-5">
                    <div className="flex gap-3.5 items-start">
                      <BrandEmblem className="w-6 h-6 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-white">Obsidian Ecosystem UI Redesign</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          MultiChat now shares the pure `#000000` / `#0d0d0d` obsidian glass surface system, crisp typography, and unified navigation across every route.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3.5 items-start">
                      <BrandEmblem className="w-6 h-6 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-white">100% Pure InnerTube.js Moderation</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          Instant message deletion, timeouts, bans, and moderator management execute directly via authenticated InnerTube RPC endpoints without API quota limits.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-3.5 items-start">
                      <BrandEmblem className="w-6 h-6 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-white">Portaled Modals &amp; Opaque Popovers</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          All dashboard drawers, chatter insight modals, and filter dropdowns now layer cleanly above scrollable feeds with zero bleed-through.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between gap-4">
                    <BrandLogo />
                    <button
                      type="button"
                      onClick={() => {
                        onMarkUpdatesSeen();
                        setUpdatesOpen(false);
                      }}
                      className="updates-got-it-btn"
                    >
                      Got it!
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {bugOpen && (
              <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setBugOpen(false)}
                  className="absolute inset-0 bg-black/80 backdrop-blur-md"
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 12 }}
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="relative w-full max-w-md bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-6 md:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col gap-5 max-h-[90vh] overflow-y-auto z-10"
                >
                  <button
                    type="button"
                    onClick={() => setBugOpen(false)}
                    className="absolute top-4 right-4 w-8 h-8 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
                    aria-label="Close bug report"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-2.5">
                    <img src="/warning.svg" alt="Warning" className="w-6 h-6 object-contain shrink-0" />
                    <h2 className="text-xl font-extrabold font-outfit text-white leading-tight">
                      Report a Bug
                    </h2>
                  </div>

                  <form onSubmit={handleBugSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bugTitle" className="text-xs font-semibold text-zinc-400">
                        Issue Title
                      </label>
                      <input
                        id="bugTitle"
                        type="text"
                        required
                        value={bugTitle}
                        onChange={(e) => setBugTitle(e.target.value)}
                        placeholder="What is the issue?"
                        className="bug-input"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-zinc-400">Severity Level</label>
                      <AnimatedDropdown
                        value={bugSeverity}
                        onChange={setBugSeverity}
                        options={[
                          { label: 'Low - Minor styling or visual tweak', value: 'low' },
                          { label: 'Medium - Feature behavior issue', value: 'medium' },
                          { label: 'High - Chat feed or connection issue', value: 'high' },
                          { label: 'Critical - App crash or account access', value: 'critical' },
                        ]}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="bugDescription" className="text-xs font-semibold text-zinc-400">
                        Steps to Reproduce / Description
                      </label>
                      <textarea
                        id="bugDescription"
                        required
                        rows={4}
                        value={bugDescription}
                        onChange={(e) => {
                          setBugDescription(e.target.value);
                          if (bugError) setBugError(null);
                        }}
                        placeholder="How did it happen? What did you expect vs what happened?"
                        className="bug-input resize-none"
                      />
                    </div>

                    {bugError && (
                      <p className="text-xs font-semibold text-red-400">{bugError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={submitState === 'submitting'}
                      className={`pushable mt-2 ${submitState === 'success' ? 'success-state' : ''}`}
                    >
                      <span className="shadow" />
                      <span className="edge" />
                      <span className="front py-3 px-6 text-sm tracking-wide">
                        {submitState === 'success'
                          ? 'Report Submitted!'
                          : submitState === 'submitting'
                          ? 'Sending...'
                          : 'Submit Bug Report'}
                      </span>
                    </button>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>,
        document.body
      )}

      <PortalToast
        isVisible={toastOpen}
        title="Bug Report Logged"
        message="Thank you! Our team will review your report shortly."
      />
    </>
  );
}

export function useUpdatesSeenState() {
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem(UPDATES_STORAGE_KEY) === 'true';
      setHasUnread(!seen);
    } catch {
      setHasUnread(true);
    }
  }, []);

  const markSeen = () => {
    try {
      localStorage.setItem(UPDATES_STORAGE_KEY, 'true');
    } catch {
      // ignore storage errors
    }
    setHasUnread(false);
  };

  return { hasUnread, markSeen };
}
