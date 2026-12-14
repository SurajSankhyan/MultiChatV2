'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Copy,
  Check,
  Download,
  RefreshCw,
  Monitor,
  Apple,
  CheckCircle2,
  Clock,
  Terminal,
  ExternalLink,
  Info,
  ShieldCheck,
  Radio,
  Sparkles,
  ChevronRight,
  Lock,
  Key,
  Unlink,
  X,
} from 'lucide-react';
import { createAuthClient, createClient as createAppClient } from '@/utils/supabase/client';
import { PortalModal } from '@/components/ui/PortalModal';
import { PortalToast } from '@/components/ui/PortalToast';
import { LandingNav } from '@/components/layout/LandingNav';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Reveal } from '@/components/ui/Reveal';

export default function ConnectYoutubePage() {
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(300); // 5 minutes (300s)
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [connectedChannel, setConnectedChannel] = useState<any>(null);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [linkedChannel, setLinkedChannel] = useState<any>(null);
  const [isUnlinkModalOpen, setIsUnlinkModalOpen] = useState<boolean>(false);
  const [isMacModalOpen, setIsMacModalOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<{ open: boolean; title: string; message: string; variant: 'success' | 'error' | 'info' }>({
    open: false,
    title: '',
    message: '',
    variant: 'info',
  });

  const showToast = (title: string, message: string, variant: 'success' | 'error' | 'info' = 'success') => {
    setToast({ open: true, title, message, variant });
    setTimeout(() => setToast((prev) => ({ ...prev, open: false })), 3500);
  };

  // Dynamically load authenticated user's email
  useEffect(() => {
    const fetchUserEmail = async () => {
      try {
      const authSupabase = createAuthClient();
      const { data: { session } } = await authSupabase.auth.getSession();
        if (session?.user?.email) {
          setUserEmail(session.user.email);
          return;
        }
        const stored = localStorage.getItem('prochat_user');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.email) {
            setUserEmail(parsed.email);
            return;
          }
        }
      } catch (e) {}
    };
    fetchUserEmail();
  }, []);

  const handleUnlinkChannel = () => {
    setIsUnlinkModalOpen(true);
  };

  const confirmUnlinkChannel = async () => {
    setIsUnlinkModalOpen(false);
    try {
      await createAuthClient()
        .from('Youtube')
        .update({
          channel_id: null,
          channel_name: null,
          custom_handle: null,
          youtube_cookie: null,
          youtube_refresh_token: null,
          pairing_code: null,
          code_expires_at: null,
          avatar_url: null,
          total_views: null,
          subscribers: null,
        })
        .eq('email', userEmail);

      setLinkedChannel(null);
      setConnectedChannel(null);
      setPairingCode(null);
      showToast('Channel Unlinked', 'You can now pair a new YouTube channel.', 'success');
    } catch (e) {
      console.warn('Unlink error:', e);
      showToast('Unlink Failed', 'Could not unlink the channel. Please try again.', 'error');
    }
  };

  // Helper to format 8-digit pairing code: XXXX-XXXX (e.g. 7964-9296)
  const generateCodeString = () => {
    const randFour = () => Math.floor(1000 + Math.random() * 9000).toString();
    return `${randFour()}-${randFour()}`;
  };

  // Generate code and save to Supabase
  const handleGenerateCode = async (fromUserAction = false) => {
    if (!userEmail) {
      showToast('Sign In Required', 'Please log in to generate a YouTube pairing code.', 'error');
      return;
    }
    setIsGenerating(true);
    if (fromUserAction) {
      setIsReconnecting(true);
      setConnectedChannel(null);
    }
    try {
      const code = generateCodeString();
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

      const authSupabase = createAuthClient();
      const { data, error } = await authSupabase
        .from('Youtube')
        .update({
          pairing_code: code,
          code_expires_at: expiresAt,
        })
        .eq('email', userEmail)
        .select();

      if (!error && (!data || data.length === 0)) {
        const { data: { session } } = await authSupabase.auth.getSession();
        if (session?.user?.id) {
          await authSupabase
            .from('Youtube')
            .upsert({
              id: session.user.id,
              email: userEmail,
              pairing_code: code,
              code_expires_at: expiresAt,
            }, { onConflict: 'id' });
        }
      }

      setPairingCode(code);
      setTimeLeft(300);
      setIsTimerRunning(true);
      setCopied(false);
    } catch (err) {
      console.warn('Pairing code generation handler:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Live 5-minute countdown timer
  useEffect(() => {
    if (!pairingCode || !isTimerRunning || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsTimerRunning(false);

          if (userEmail) {
            createAuthClient()
              .from('Youtube')
              .update({
                pairing_code: null,
                code_expires_at: null,
              })
              .eq('email', userEmail)
              .then(() => {
                console.log('Expired pairing code nullified in Central Auth');
              });
          }

          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [pairingCode, isTimerRunning, timeLeft, userEmail]);

  // Real-time polling listener: check if YouTube channel gets connected or pairing code updated
  useEffect(() => {
    if (!userEmail) return;

    let isSubscribed = true;

    const checkConnectionStatus = async () => {
      try {
        const { data } = await createAppClient()
          .from('Youtube')
          .select('channel_id, custom_handle, channel_name, avatar_url, subscribers, total_views, youtube_cookie, youtube_refresh_token, pairing_code, code_expires_at')
          .eq('email', userEmail)
          .maybeSingle();

        if (data && isSubscribed) {
          if (data.channel_name || data.custom_handle || data.channel_id) {
            setLinkedChannel(data);
          } else {
            setLinkedChannel(null);
          }
          const isConnected = Boolean(
            (data.channel_id && data.channel_id !== 'EMPTY') ||
            (data.custom_handle && data.custom_handle !== '@user') ||
            (data.channel_name && data.channel_name !== '@user') ||
            (data.youtube_cookie && data.youtube_cookie.trim().length > 0) ||
            (data.youtube_refresh_token && data.youtube_refresh_token.trim().length > 0)
          );

          if (isConnected) {
            if (isReconnecting) {
              if (!data.pairing_code) {
                setConnectedChannel(data);
                setIsReconnecting(false);
              }
            } else {
              setConnectedChannel(data);
            }
          }

          if (data.pairing_code && data.code_expires_at) {
            const expires = new Date(data.code_expires_at).getTime();
            const diffSecs = Math.floor((expires - Date.now()) / 1000);
            if (diffSecs > 0) {
              setPairingCode(data.pairing_code);
              setTimeLeft(diffSecs);
              setIsTimerRunning(true);
            } else {
              setPairingCode(null);
              setTimeLeft(0);
              setIsTimerRunning(false);
            }
          }
        }
      } catch (err) {
        console.warn('Status check warning:', err);
      }
    };

    checkConnectionStatus();
    const interval = setInterval(checkConnectionStatus, 3000);
    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [userEmail, isReconnecting]);

  const formatMinutes = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleCopyCode = () => {
    if (!pairingCode) return;
    navigator.clipboard.writeText(pairingCode);
    setCopied(true);
    showToast('Code Copied', 'Paste this 8-digit pairing code into StreamClips-Connect.exe.', 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col justify-between font-sans selection:bg-white selection:text-black relative">
      <div className="ambient-glow" />
      <LandingNav />

      {/* Main Content Container */}
      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 relative z-10 flex-1 space-y-10">
        {/* Top Action & Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-bold text-zinc-300 hover:text-white bg-[#0d0d0d] px-4 py-2.5 rounded-xl border border-white/[0.12] hover:border-white/[0.24] transition-all active:scale-95 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <ArrowLeft size={15} />
            Return to Dashboard
          </Link>

          <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#0d0d0d] border border-white/[0.12] text-xs font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <span
              className={`w-2 h-2 rounded-full ${
                connectedChannel && !isReconnecting ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
              }`}
            />
            <span className="text-zinc-300">
              {connectedChannel && !isReconnecting ? 'YouTube Channel Paired' : 'Awaiting Channel Pairing'}
            </span>
          </div>
        </div>

        {/* Hero Title Section */}
        <Reveal immediate className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0d0d0d] border border-white/[0.12] text-xs font-semibold text-zinc-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <svg className="w-4 h-4 text-[#FF0000]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z" />
              <path d="M9.545 15.568V8.432L15.818 12l-6.273 3.568z" fill="#FFFFFF" />
            </svg>
            <span>Creator Moderation Session Setup</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold font-outfit text-white tracking-tight leading-tight bg-clip-text text-transparent bg-gradient-to-b from-white via-zinc-100 to-zinc-400">
            Connect Your YouTube Channel
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 max-w-2xl mx-auto font-normal leading-relaxed">
            Link your creator channel once using our ultra-lightweight desktop companion tool to unlock live chat replies, timeouts, bans, and moderator controls.
          </p>

          {/* Technical Notice Card */}
          <div className="pt-2 flex justify-center">
            <div className="inline-flex items-start gap-3 p-4 bg-[#0d0d0d] border border-white/[0.12] rounded-2xl text-xs text-zinc-300 max-w-2xl text-left shadow-[0_12px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <Info size={18} className="text-zinc-300 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                <strong className="text-white">Security Notice:</strong> Because YouTube protects live moderation permissions with strict session policies, a 41 KB standalone desktop companion connects your creator channel cleanly with zero password exposure.
              </span>
            </div>
          </div>
        </Reveal>

        {/* 3-CARD HORIZONTAL DASHBOARD GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
          {/* CARD 1: DOWNLOAD COMPANION APP */}
          <Reveal delay={0.05} className="h-full">
            <div className="perf-card h-full bg-[#0d0d0d] border border-white/[0.12] hover:border-white/[0.22] rounded-2xl p-6 sm:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_36px_rgba(0,0,0,0.65)] flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <span className="text-xs font-mono font-bold text-zinc-300 bg-black border border-white/[0.12] px-2.5 py-1 rounded-lg">
                    STEP 01
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400 bg-black px-2.5 py-1 rounded-full border border-white/[0.12]">
                    41 KB Standalone
                  </span>
                </div>

                <h2 className="text-lg font-bold font-outfit text-white mb-2 flex items-center gap-2.5">
                  <Monitor size={19} className="text-zinc-300" /> Download Companion
                </h2>

                <p className="text-xs text-zinc-400 leading-relaxed mb-6">
                  Download the lightweight desktop companion for your OS to authorize your creator channel cleanly.
                </p>
              </div>

              <div className="space-y-3 pt-2">
                <a
                  href="/StreamClips-Connect.exe"
                  download="StreamClips-Connect.exe"
                  className="hover-shimmer-btn w-full py-3.5 px-4 bg-white text-black hover:bg-zinc-200 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] shadow-lg"
                >
                  <Download size={16} /> Windows (.exe)
                </a>

                <button
                  type="button"
                  onClick={() => setIsMacModalOpen(true)}
                  className="w-full py-3.5 px-4 bg-black border border-white/[0.12] hover:border-white/[0.25] text-zinc-200 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <Apple size={16} /> macOS Guide
                </button>
              </div>
            </div>
          </Reveal>

          {/* CARD 2: PAIRING PASSCODE & TIMER */}
          <Reveal delay={0.1} className="h-full">
            <div className="perf-card h-full bg-[#0d0d0d] border border-white/[0.12] hover:border-white/[0.22] rounded-2xl p-6 sm:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_36px_rgba(0,0,0,0.65)] flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <span className="text-xs font-mono font-bold text-zinc-300 bg-black border border-white/[0.12] px-2.5 py-1 rounded-lg">
                    STEP 02
                  </span>
                  <button
                    type="button"
                    onClick={() => handleGenerateCode(true)}
                    disabled={isGenerating}
                    className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 font-medium hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw size={12} className={isGenerating ? 'animate-spin' : ''} />
                    {isGenerating ? 'Generating...' : 'Refresh Code'}
                  </button>
                </div>

                <h2 className="text-lg font-bold font-outfit text-white mb-2 flex items-center gap-2.5">
                  <Terminal size={19} className="text-zinc-300" /> Pairing Passcode
                </h2>

                <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                  Generate an 8-digit pairing code and click <strong className="text-white">Copy Code</strong> to start the 5-minute link timer.
                </p>

                {linkedChannel && (linkedChannel.channel_name || linkedChannel.custom_handle) && (
                  <div className="mb-5 p-4 rounded-xl bg-black border border-white/[0.12] text-zinc-100 flex flex-col gap-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] relative overflow-hidden">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-zinc-400 bg-[#0d0d0d] border border-white/[0.12] px-2 py-0.5 rounded-md">
                        Linked Channel
                      </span>
                      <button
                        type="button"
                        onClick={handleUnlinkChannel}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Unlink size={11} />
                        Unlink
                      </button>
                    </div>

                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full overflow-hidden border border-white/15 bg-[#0d0d0d] flex-shrink-0 shadow-md">
                        {linkedChannel.avatar_url ? (
                          <img
                            src={linkedChannel.avatar_url}
                            alt={linkedChannel.channel_name || 'Channel Avatar'}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-white bg-zinc-800 text-sm">
                            {(linkedChannel.channel_name || 'Y').charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                        <a
                          href={linkedChannel.channel_id ? `https://www.youtube.com/channel/${linkedChannel.channel_id}` : `https://www.youtube.com/${linkedChannel.custom_handle || ''}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-white hover:text-zinc-300 font-extrabold text-sm transition-colors inline-flex items-center gap-1.5 truncate"
                        >
                          <span className="truncate">{linkedChannel.channel_name || linkedChannel.custom_handle}</span>
                          <ExternalLink size={13} className="text-zinc-400 flex-shrink-0" />
                        </a>
                        {linkedChannel.custom_handle && (
                          <span className="text-xs text-zinc-400 truncate">{linkedChannel.custom_handle}</span>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-zinc-400 leading-relaxed border-t border-white/[0.08] pt-2.5">
                      Sign into YouTube as <strong className="text-zinc-200">{linkedChannel.channel_name || linkedChannel.custom_handle}</strong> inside the companion tool so channel checks match cleanly.
                    </p>
                  </div>
                )}
              </div>

              {connectedChannel && !isReconnecting ? (
                <div className="space-y-3">
                  <div className="w-full py-6 px-4 bg-black border border-white/[0.12] rounded-xl flex flex-col items-center justify-center text-center space-y-2 shadow-inner">
                    <span className="font-mono text-2xl font-bold tracking-widest text-zinc-500">
                      ****-****
                    </span>
                    <span className="text-xs font-semibold text-zinc-400">
                      Passcode Hidden • Channel Already Linked
                    </span>
                  </div>

                  <div className="p-3 bg-black border border-white/[0.12] rounded-xl text-center text-xs text-zinc-400">
                    Click <strong className="text-zinc-200">Re-connect / Get New Code</strong> on Step 03 to swap accounts.
                  </div>
                </div>
              ) : pairingCode ? (
                <div className="space-y-4">
                  <div className="w-full py-4 px-4 bg-black border border-white/[0.18] rounded-xl flex flex-col items-center justify-center gap-3 shadow-inner">
                    <span className="font-mono text-xl sm:text-2xl xl:text-3xl font-extrabold tracking-widest text-white select-all break-all text-center">
                      {pairingCode}
                    </span>

                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="hover-shimmer-btn w-full py-3 bg-white hover:bg-zinc-200 text-black rounded-lg text-xs font-extrabold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md cursor-pointer"
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                      {copied ? 'Copied to Clipboard!' : 'Copy Code'}
                    </button>
                  </div>

                  <div className="p-3 bg-black border border-white/[0.12] rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Clock size={14} className={timeLeft > 0 ? 'text-white animate-pulse' : 'text-zinc-600'} />
                      <span>
                        {timeLeft > 0 ? (
                          <>Valid for: <strong className="text-white font-mono">{formatMinutes(timeLeft)}</strong></>
                        ) : (
                          <span className="text-zinc-400 font-bold">Code Expired</span>
                        )}
                      </span>
                    </div>
                    {timeLeft > 0 && (
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        Timer Active
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => handleGenerateCode(true)}
                    disabled={isGenerating}
                    className="hover-shimmer-btn w-full py-4 bg-white hover:bg-zinc-200 text-black rounded-xl text-xs font-extrabold flex items-center justify-center gap-2.5 transition-all active:scale-95 shadow-lg disabled:opacity-50 cursor-pointer"
                  >
                    {isGenerating ? <RefreshCw size={16} className="animate-spin" /> : <Key size={16} />}
                    {isGenerating ? 'Generating Passcode...' : 'Generate Pairing Passcode'}
                  </button>
                  <div className="p-3 bg-black border border-white/[0.12] rounded-xl text-center text-xs text-zinc-400">
                    Click above to generate your single-use 8-digit code.
                  </div>
                </div>
              )}
            </div>
          </Reveal>

          {/* CARD 3: REAL-TIME VERIFICATION & CONNECTED STATUS */}
          <Reveal delay={0.15} className="h-full md:col-span-2 lg:col-span-1">
            <div className="perf-card h-full bg-[#0d0d0d] border border-white/[0.12] hover:border-white/[0.22] rounded-2xl p-6 sm:p-8 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_36px_rgba(0,0,0,0.65)] flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                  <span className="text-xs font-mono font-bold text-zinc-300 bg-black border border-white/[0.12] px-2.5 py-1 rounded-lg">
                    STEP 03
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Radio size={14} className="text-emerald-400 animate-pulse" />
                    <span>Real-Time Sync</span>
                  </div>
                </div>

                <h2 className="text-lg font-bold font-outfit text-white mb-2 flex items-center gap-2.5">
                  <ShieldCheck size={19} className="text-zinc-300" /> Channel Verification
                </h2>

                <p className="text-xs text-zinc-400 leading-relaxed mb-4">
                  Paste your passcode into <strong className="text-zinc-200">StreamClips-Connect.exe</strong> and click <strong className="text-zinc-200">Link Account &amp; Continue</strong>.
                </p>
              </div>

              {connectedChannel && !isReconnecting ? (
                <div className="p-5 bg-black border border-white/[0.12] rounded-xl flex flex-col items-center text-center shadow-lg">
                  <div className="w-16 h-16 rounded-full overflow-hidden mb-3 border border-white/20 bg-zinc-900 shadow-lg">
                    {connectedChannel.avatar_url ? (
                      <img src={connectedChannel.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-bold text-lg text-white">✓</div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-white font-bold text-sm mb-1">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <span>Connected &amp; Ready</span>
                  </div>

                  <p className="text-xs font-medium text-zinc-300 mb-2 max-w-full truncate">
                    {connectedChannel.channel_name || connectedChannel.custom_handle || '@channel'}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 bg-[#0d0d0d] px-3.5 py-1.5 rounded-lg border border-white/[0.12] mb-4">
                    <span>{connectedChannel.subscribers || 0} Subs</span>
                    <span>•</span>
                    <span>{connectedChannel.total_views || 0} Views</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGenerateCode(true)}
                    className="hover-shimmer-btn w-full py-3 bg-white text-black hover:bg-zinc-200 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95 shadow-md cursor-pointer"
                  >
                    <RefreshCw size={14} /> Re-connect / Get New Code
                  </button>
                </div>
              ) : (
                <div className="p-5 bg-black border border-white/[0.12] rounded-xl flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-[#0d0d0d] border border-white/[0.12] flex items-center justify-center text-zinc-400">
                    <Lock size={20} />
                  </div>

                  <span className="text-xs font-bold text-white">Awaiting Passcode Input</span>
                  <p className="text-[11px] text-zinc-500 leading-normal">
                    Open StreamClips-Connect.exe, paste your passcode, and finish pairing in under 60 seconds.
                  </p>
                </div>
              )}
            </div>
          </Reveal>
        </div>

        {/* BOTTOM HORIZONTAL STEP WORKFLOW PROGRESS BAR */}
        <Reveal delay={0.18}>
          <div className="p-5 sm:p-6 bg-[#0d0d0d] border border-white/[0.12] rounded-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <div className="flex items-center gap-3">
              <Sparkles size={18} className="text-white shrink-0" />
              <div>
                <span className="text-xs font-bold text-white">4-Step Quick Connection Workflow</span>
                <p className="text-[11px] text-zinc-500">
                  Single-use 5-minute passcode • Auto-destroyed upon connection •{' '}
                  <Link href="/help" className="text-zinc-300 underline hover:text-white">
                    Need help?
                  </Link>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono text-zinc-400 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0">
              <span className="bg-black px-3.5 py-1.5 rounded-lg border border-white/[0.12] shrink-0">01 Download App</span>
              <ChevronRight size={14} className="text-zinc-600 shrink-0" />
              <span className="bg-black px-3.5 py-1.5 rounded-lg border border-white/[0.12] shrink-0">02 Copy Passcode</span>
              <ChevronRight size={14} className="text-zinc-600 shrink-0" />
              <span className="bg-black px-3.5 py-1.5 rounded-lg border border-white/[0.12] shrink-0">03 Enter in App</span>
              <ChevronRight size={14} className="text-zinc-600 shrink-0" />
              <span className="bg-black px-3.5 py-1.5 rounded-lg border border-white/[0.12] text-white font-bold shrink-0">04 Verified</span>
            </div>
          </div>
        </Reveal>
      </main>

      <SiteFooter />

      {/* Unlink Channel Confirmation Modal */}
      <PortalModal
        isOpen={isUnlinkModalOpen}
        onClose={() => setIsUnlinkModalOpen(false)}
        className="max-w-md"
      >
        <div className="bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] relative">
          <button
            type="button"
            onClick={() => setIsUnlinkModalOpen(false)}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <img src="/warning.svg" alt="Confirm Unlink" className="w-12 h-12 mb-4 object-contain" />
            <h3 className="text-lg font-bold font-outfit text-white mb-2">
              Unlink YouTube Channel?
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-6">
              Are you sure you want to unlink{' '}
              <span className="text-white font-semibold">
                {linkedChannel?.channel_name || linkedChannel?.custom_handle || 'this channel'}
              </span>
              ? This will allow you to connect a different YouTube channel across your connected apps.
            </p>
            <div className="flex items-center gap-3 w-full">
              <button
                type="button"
                onClick={() => setIsUnlinkModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-black border border-white/[0.12] hover:border-white/[0.25] text-xs font-semibold text-zinc-300 hover:text-white transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmUnlinkChannel}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white transition-all cursor-pointer"
              >
                Unlink Channel
              </button>
            </div>
          </div>
        </div>
      </PortalModal>

      {/* macOS Support Modal */}
      <PortalModal
        isOpen={isMacModalOpen}
        onClose={() => setIsMacModalOpen(false)}
        className="max-w-md"
      >
        <div className="bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-6 max-h-[90vh] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.98),inset_0_1px_0_rgba(255,255,255,0.08)] relative">
          <button
            type="button"
            onClick={() => setIsMacModalOpen(false)}
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex flex-col items-center text-center">
            <img src="/info.svg" alt="macOS Companion" className="w-12 h-12 mb-4 object-contain" />
            <h3 className="text-lg font-bold font-outfit text-white mb-2">
              macOS Companion Instructions
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed mb-6">
              Download the StreamClips-Connect companion app and paste your generated pairing passcode inside to authorize your YouTube channel securely.
            </p>
            <button
              type="button"
              onClick={() => setIsMacModalOpen(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-200 text-xs font-bold text-black transition-all cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </PortalModal>

      <PortalToast
        isVisible={toast.open}
        title={toast.title}
        message={toast.message}
        variant={toast.variant}
      />
    </div>
  );
}
