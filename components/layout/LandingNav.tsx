'use client';

import React, { useState, useEffect, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronRight, LogIn, Menu, X } from 'lucide-react';
import { createAuthClient, signOutAll } from '@/utils/supabase/client';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  HeaderUtilityCluster,
  ProfilePillCard,
  UpdatesAndBugModals,
  useUpdatesSeenState,
} from '@/components/layout/SiteHeaderWidgets';

const emptySubscribe = () => () => {};

export function LandingNav() {
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [bugOpen, setBugOpen] = useState(false);
  const { hasUnread, markSeen } = useUpdatesSeenState();

  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createAuthClient(), []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    const mql = window.matchMedia('(min-width: 768px)');
    const handleBreakpoint = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    mql.addEventListener('change', handleBreakpoint);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      mql.removeEventListener('change', handleBreakpoint);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user: activeUser },
      } = await supabase.auth.getUser();
      setUser(activeUser);
      setAuthLoading(false);
    };
    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [supabase]);

  const handleLogout = async () => {
    await signOutAll();
    setUser(null);
    setMobileMenuOpen(false);
    router.refresh();
  };

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0] : 'Streamer');

  const avatarUrl =
    user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '/user.svg';

  const navLinks = [
    { href: '/#features', label: 'Features', match: '/' },
    { href: '/pricing', label: 'Pricing', match: '/pricing' },
    { href: '/faqs', label: 'FAQs', match: '/faqs' },
    ...(user
      ? [{ href: '/dashboard', label: 'Dashboard', match: '/dashboard' }]
      : [{ href: '/help', label: 'Support', match: '/help' }]),
  ];

  const handleBrandLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setMobileMenuOpen(false);
    if (pathname === '/') {
      e.preventDefault();
      if (window.location.hash) {
        window.history.replaceState(null, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <header
        id="main-header"
        className="main-header"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.72)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
      >
        <div className="header-container">
          <Link
            href="/"
            id="brand-logo"
            className="brand-logo"
            onClick={handleBrandLogoClick}
          >
            <BrandLogo />
          </Link>

          <nav className="header-nav-center flex-grow flex justify-center min-w-0">
            <div className="flex items-center gap-2 lg:gap-6">
              {navLinks.map((item) => {
                const isActive = item.href !== '/#features' && pathname === item.match;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`header-nav-link text-[12px] sm:text-[14px] transition-colors duration-300 ${
                      isActive
                        ? 'font-bold text-white'
                        : 'font-semibold text-zinc-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>

          <div className="header-actions">
            <HeaderUtilityCluster
              onOpenUpdates={() => {
                setUpdatesOpen(true);
                markSeen();
              }}
              onOpenBug={() => setBugOpen(true)}
              hasUnreadUpdates={hasUnread}
              includeMoreOptions={true}
              mobileMenuButton={
                !authLoading && user ? null : (
                  <button
                    type="button"
                    id="mobileNavToggle"
                    onClick={() => setMobileMenuOpen((prev) => !prev)}
                    className="mobile-nav-toggle md:hidden"
                    aria-label="Toggle navigation menu"
                    aria-expanded={mobileMenuOpen}
                    aria-controls="mobileNavDrawer"
                  >
                    {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                  </button>
                )
              }
            />

            {!authLoading && user ? (
              <div className="flex items-center gap-4 relative">
                <ProfilePillCard
                  displayName={displayName}
                  email={user.email || ''}
                  avatarUrl={avatarUrl}
                  roleLabel="Streamer"
                  onLogout={handleLogout}
                  onMobileDrawerOpen={() => setMobileMenuOpen((prev) => !prev)}
                />
              </div>
            ) : (
              <div className="auth-unlogged flex items-center gap-3">
                <Link href="/login" className="btn-nav-signin">
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {mounted &&
        createPortal(
          <>
            <div
              id="mobileNavOverlay"
              className={`mobile-nav-overlay ${mobileMenuOpen ? 'open' : ''}`}
              aria-hidden={!mobileMenuOpen}
              onClick={() => setMobileMenuOpen(false)}
            />

            <div
              id="mobileNavDrawer"
              className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''}`}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation"
            >
              <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
                <Link
                  href="/"
                  className="brand-logo flex items-center gap-2"
                  onClick={handleBrandLogoClick}
                >
                  <BrandLogo />
                </Link>
                <button
                  type="button"
                  id="closeMobileNavBtn"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-all cursor-pointer active:scale-95"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {!authLoading && user && (
                <div id="mobile-drawer-profile-section">
                  <div className="mobile-drawer-profile-row">
                    <div className="mobile-drawer-avatar-wrap">
                      <img id="mobileDrawerAvatar" src={avatarUrl} alt="Profile" />
                    </div>
                    <div className="mobile-drawer-user-info">
                      <div id="mobileDrawerName">{displayName}</div>
                      <div id="mobileDrawerEmail">{user.email || ''}</div>
                      <div>
                        <span id="mobileDrawerRole">Streamer</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!authLoading && user && (
                <div className="space-y-1 mb-4 pb-4 border-b border-white/10">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                    MultiChat Workspace
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`mobile-drawer-link ${pathname === '/dashboard' ? 'active' : ''}`}
                  >
                    <img src="/dashboard.svg" alt="Dashboard" />
                    <span className="flex-1 font-semibold text-sm">Dashboard</span>
                    <ChevronRight className="w-4 h-4 text-zinc-500" />
                  </Link>
                  <Link
                    href="/connect-youtube"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`mobile-drawer-link ${pathname === '/connect-youtube' ? 'active' : ''}`}
                  >
                    <img src="/youtube.svg" alt="YouTube" />
                    <span className="flex-1 font-semibold text-sm">Connect YouTube</span>
                  </Link>
                  <Link
                    href="/overlay"
                    onClick={() => setMobileMenuOpen(false)}
                    className={`mobile-drawer-link ${pathname === '/overlay' ? 'active' : ''}`}
                  >
                    <img src="/multiplatform.svg" alt="OBS Overlay" />
                    <span className="flex-1 font-semibold text-sm">OBS Overlay</span>
                  </Link>
                </div>
              )}

              <div className="space-y-1 mb-4 pb-4 border-b border-white/10">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                  Navigation
                </div>
                <Link
                  href="/#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mobile-drawer-link"
                >
                  <img src="/Performance.svg" alt="Features" />
                  <span className="flex-1 font-semibold text-sm">Features</span>
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`mobile-drawer-link ${pathname === '/pricing' ? 'active' : ''}`}
                >
                  <img src="/Crown.svg" alt="Pricing" />
                  <span className="flex-1 font-semibold text-sm">Pricing</span>
                </Link>
                <Link
                  href="/faqs"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`mobile-drawer-link ${pathname === '/faqs' ? 'active' : ''}`}
                >
                  <img src="/faq.svg" alt="FAQs" />
                  <span className="flex-1 font-semibold text-sm">FAQs</span>
                </Link>
                <Link
                  href="/help"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`mobile-drawer-link ${pathname === '/help' ? 'active' : ''}`}
                >
                  <img src="/setup-guide.svg" alt="Support" />
                  <span className="flex-1 font-semibold text-sm">Support</span>
                </Link>
              </div>

              <div className="space-y-1 mb-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 px-3 mb-1.5">
                  Updates &amp; Support
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setUpdatesOpen(true);
                    markSeen();
                  }}
                  className="mobile-drawer-link"
                >
                  <img src="/info.svg" alt="What's New" />
                  <span className="flex-1 font-semibold text-sm">What&apos;s New</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setBugOpen(true);
                  }}
                  className="mobile-drawer-link"
                >
                  <svg className="mobile-drawer-icon text-white" viewBox="0 0 43 42" fill="none">
                    <path
                      strokeWidth="4"
                      stroke="currentColor"
                      d="M20 7H23C26.866 7 30 10.134 30 14V28.5C30 33.1944 26.1944 37 21.5 37C16.8056 37 13 33.1944 13 28.5V14C13 10.134 16.134 7 20 7Z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeWidth="4"
                      stroke="currentColor"
                      d="M18 2V7M25 2V7M31 22H41M2 22H12M12.58 15.27C3.5 15.27 5 12 5 4M12.38 29.39C3.2 29.39 4.72 32.47 4.72 40.03M30 14.9C39.05 15.55 37.8 12.19 38.37 4.21M30 29.74C39.15 29.12 37.87 32.3 38.46 39.84"
                    />
                  </svg>
                  <span className="flex-1 font-semibold text-sm">Report a Bug</span>
                </button>
              </div>

              <div className="mt-auto pt-4 border-t border-white/10">
                {user ? (
                  <button
                    type="button"
                    id="mobileDrawerLogoutBtn"
                    onClick={handleLogout}
                    className="w-full py-2.5 rounded-xl border border-white/12 bg-white/[0.04] text-zinc-200 hover:border-red-500 hover:bg-red-600 hover:text-white transition-all font-semibold text-xs cursor-pointer"
                  >
                    Sign Out
                  </button>
                ) : (
                  <div id="mobile-drawer-unlogged-section" className="flex flex-col gap-2.5">
                    <Link
                      href="/login"
                      id="mobileDrawerLoginBtn"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs transition-all shadow-lg shadow-white/10 flex items-center justify-center gap-2 active:scale-95"
                    >
                      <LogIn className="w-4 h-4 text-black" />
                      <span className="text-black">Sign In</span>
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white font-semibold text-xs text-center transition-all"
                    >
                      Create Account
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </>,
          document.body
        )}

      <UpdatesAndBugModals
        updatesOpen={updatesOpen}
        setUpdatesOpen={setUpdatesOpen}
        bugOpen={bugOpen}
        setBugOpen={setBugOpen}
        onMarkUpdatesSeen={markSeen}
      />
    </>
  );
}
