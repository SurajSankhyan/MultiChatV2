'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  Copy,
  Check,
  MessageSquare,
  Volume2,
  Pin,
  Trash2,
  Clock,
  Ban,
  ShieldCheck,
  User,
  ExternalLink,
  ArrowRight,
} from 'lucide-react';
import { LandingNav } from '@/components/layout/LandingNav';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SuggestiveSearch } from '@/components/ui/SuggestiveSearch';
import { PortalToast } from '@/components/ui/PortalToast';
import { Reveal } from '@/components/ui/Reveal';

type CategoryKey = 'all' | 'setup' | 'card' | 'overlay' | 'roles' | 'faq';

interface RoleInfo {
  id: 'owner' | 'mod' | 'member' | 'vip' | 'viewer';
  label: string;
  icon: string;
  canChat: string;
  moderate: string;
  pinSuperchat: string;
  summary: string;
}

const ROLES: RoleInfo[] = [
  {
    id: 'owner',
    label: 'Broadcaster (Owner)',
    icon: '/Crown.svg',
    canChat: '✓ Always',
    moderate: 'Full Admin',
    pinSuperchat: '✓ Yes',
    summary: 'Full dashboard access: pair channels, promote mods, customize overlays & ban viewers.',
  },
  {
    id: 'mod',
    label: 'Channel Moderator',
    icon: '/shield.svg',
    canChat: '✓ Always',
    moderate: 'Delete / Timeout / Ban',
    pinSuperchat: '✓ Yes',
    summary: 'Execute real-time message deletions, timed timeouts, and channel moderation.',
  },
  {
    id: 'member',
    label: 'Member / Subscriber',
    icon: '/star.svg',
    canChat: '✓ Priority',
    moderate: 'None',
    pinSuperchat: 'Highlighted Badge',
    summary: 'Displayed with tier membership icons and custom badges inside live chat & overlay.',
  },
  {
    id: 'vip',
    label: 'VIP / Verified',
    icon: '/Crown.svg',
    canChat: '✓ Priority',
    moderate: 'None',
    pinSuperchat: 'VIP Badge',
    summary: 'Distinctive platform verified / VIP badges visible across desktop and overlay feeds.',
  },
  {
    id: 'viewer',
    label: 'Public Viewer',
    icon: '/user.svg',
    canChat: '✓ Standard',
    moderate: 'None',
    pinSuperchat: '—',
    summary: 'Tracked cleanly per stream inside Participants Drawer & Chatter Insights logs.',
  },
];

const CHAT_ACTIONS = [
  {
    icon: MessageSquare,
    title: 'Reply in Thread',
    desc: 'Reply directly inline or view full message reply chains with threaded user context.',
    toastTitle: 'Thread Reply Mode',
    toastMsg: 'Select any message to view conversation history or compose a reply.',
  },
  {
    icon: Pin,
    title: 'Pin to Highlight Overlay',
    desc: 'Send any viewer question or Superchat straight to your OBS Highlight Overlay source.',
    toastTitle: 'Pinned to Highlight Overlay',
    toastMsg: 'Message pushed smoothly to your active OBS Highlight Overlay card.',
  },
  {
    icon: Volume2,
    title: 'Speak Message (TTS)',
    desc: 'Trigger real-time voice readout for highlighted messages and paid tips without leaving chat.',
    toastTitle: 'Speech Readout Activated',
    toastMsg: 'Speaking message text aloud via your configured TTS voice.',
  },
  {
    icon: User,
    title: 'Inspect Chatter Insights',
    desc: 'View platform follower count, channel join info, recent logs, and badges in one modal.',
    toastTitle: 'Chatter Insights Opened',
    toastMsg: 'Loaded full viewer history and stream log timeline.',
  },
  {
    icon: Copy,
    title: 'Copy Message Content',
    desc: 'Quickly grab viewer links, codes, or feedback directly from any row menu.',
    toastTitle: 'Message Copied',
    toastMsg: 'Copied message content cleanly to your clipboard.',
  },
  {
    icon: Trash2,
    title: 'Delete Chat Message',
    desc: 'Instantly retract spam or unwanted links across your YouTube channel moderation feed.',
    toastTitle: 'Message Removed',
    toastMsg: 'Live chat message retracted immediately from the channel.',
  },
  {
    icon: Clock,
    title: 'Timeout Viewer (10s–24h)',
    desc: 'Apply quick preset timeouts (`10s`, `60s`, `5m`, `10m`, `30m`, `24h`) right from chat.',
    toastTitle: 'Viewer Timed Out',
    toastMsg: 'Temporary chat cooldown applied cleanly to the user.',
  },
  {
    icon: Ban,
    title: 'Hide / Ban & Mod Toggle',
    desc: 'Permanently hide toxic users from channel chat or promote trusted viewers to Moderator.',
    toastTitle: 'Channel Permission Updated',
    toastMsg: 'Action synced directly with your connected creator channel.',
  },
];

const HELP_FAQS = [
  {
    q: 'Why does YouTube moderation require pairing on Connect YouTube?',
    a: 'Sending live moderation commands (delete, timeout, ban, mod/unmod) requires an authorized creator session. Pairing via StreamClips-Connect.exe takes under a minute with a single-use 5-minute pairing code.',
  },
  {
    q: 'Can I monitor YouTube, Kick, and Twitch streams simultaneously?',
    a: 'Yes! All active channels merge cleanly into All Chat inside your Dashboard, or you can click any individual platform channel in the left sidebar.',
  },
  {
    q: 'Does MultiChat cause any in-game FPS drops or OBS CPU load?',
    a: 'Zero. Chat aggregation and platform socket handling happen outside your game frame buffer, keeping your gameplay smooth.',
  },
];

const OVERLAY_SNIPPET = 'https://your-site/overlay?style=modern&fade=30&font=16';

export default function HelpSupportPage() {
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<CategoryKey>('all');
  const [activeNav, setActiveNav] = useState('setup-guide');
  const [selectedRole, setSelectedRole] = useState<RoleInfo>(ROLES[0]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [toast, setToast] = useState<{ open: boolean; title: string; message: string }>({
    open: false,
    title: '',
    message: '',
  });

  const showToast = (title: string, message: string) => {
    setToast({ open: true, title, message });
    setTimeout(() => setToast((prev) => ({ ...prev, open: false })), 3000);
  };

  const sectionVisibility = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sections = [
      {
        id: 'setup-guide',
        cat: 'setup',
        keywords: 'setup connect youtube kick twitch channel pipeline flowchart pairing code companion',
      },
      {
        id: 'chat-actions-guide',
        cat: 'card',
        keywords: 'actions menu buttons reply tts pin superchat delete timeout ban moderator chatter insights',
      },
      {
        id: 'overlay-guide',
        cat: 'overlay',
        keywords: 'obs studio prism browser source rolling chat highlight transparent overlay fade font',
      },
      {
        id: 'roles-guide',
        cat: 'roles',
        keywords: 'roles permissions matrix owner broadcaster moderator subscriber member vip viewer',
      },
      {
        id: 'faq-guide',
        cat: 'faq',
        keywords: 'faq questions answers moderation fps twitch kick youtube pairing',
      },
      {
        id: 'support-guide',
        cat: 'all',
        keywords: 'support discord contact help connect youtube',
      },
    ];

    const visibleMap: Record<string, boolean> = {};
    let matchCount = 0;

    sections.forEach((sec) => {
      const matchesCat = activeCat === 'all' || sec.cat === activeCat || (sec.id === 'support-guide' && !q);
      const matchesSearch = !q || sec.keywords.includes(q);
      const isVisible = matchesCat && matchesSearch;
      visibleMap[sec.id] = isVisible;
      if (isVisible) matchCount++;
    });

    return { visibleMap, matchCount };
  }, [search, activeCat]);

  const handleCopyOverlay = () => {
    navigator.clipboard.writeText(OVERLAY_SNIPPET);
    setCopiedSnippet(true);
    showToast('Copied Snippet', 'Sample OBS Browser Source URL copied. Get your live URL inside Dashboard Settings.');
    setTimeout(() => setCopiedSnippet(false), 2000);
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20 selection:text-white relative flex flex-col">
      <div className="ambient-glow" />
      <LandingNav />

      <main className="flex-1 w-full pt-28 pb-12 px-4 md:px-8 max-w-6xl mx-auto relative z-10">
        {/* HERO HEADER WITH LIVE SEARCH */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-10 relative"
        >
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white font-outfit leading-tight mb-3 max-w-3xl mx-auto bg-clip-text text-transparent bg-gradient-to-b from-white via-zinc-100 to-zinc-400">
            Help Center &amp; Quick Setup
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed mb-6">
            Everything you need to connect YouTube, Kick &amp; Twitch, configure OBS overlays, and manage moderation permissions.
          </p>

          <div className="max-w-xl mx-auto relative mb-2">
            <SuggestiveSearch
              value={search}
              onChange={setSearch}
              placeholder="Search guides (e.g. pairing, OBS overlay, timeout, roles)..."
              suggestions={[
                'Search "YouTube channel pairing"...',
                'Search "OBS Highlight overlay"...',
                'Search "Timeout & Ban"...',
                'Search "Roles matrix"...',
              ]}
            />
            {search.trim().length > 0 && (
              <div className="text-[11px] text-zinc-400 text-left mt-2 pl-2">
                Found <span className="text-white font-bold">{sectionVisibility.matchCount}</span> matching sections
              </div>
            )}
          </div>
        </motion.section>

        {/* CATEGORY FILTER PILLS */}
        <div className="flex items-center justify-start lg:justify-center gap-2 overflow-x-auto pb-3 mb-8 no-scrollbar">
          {[
            { id: 'all', label: 'All Guides', icon: null },
            { id: 'setup', label: 'Channel Setup', icon: '/youtube.svg' },
            { id: 'card', label: 'Chat Actions', icon: '/clapboard.svg' },
            { id: 'overlay', label: 'OBS Overlays', icon: '/window.svg' },
            { id: 'roles', label: 'Permissions Matrix', icon: '/Crown.svg' },
            { id: 'faq', label: 'FAQs', icon: '/setup-guide.svg' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveCat(pill.id as CategoryKey)}
              className={`category-pill flex items-center gap-1.5 ${activeCat === pill.id ? 'active' : ''}`}
            >
              {pill.icon && (
                <img
                  src={pill.icon}
                  alt={pill.label}
                  className={`w-3.5 h-3.5 object-contain ${activeCat === pill.id ? 'invert' : ''}`}
                />
              )}
              <span>{pill.label}</span>
            </button>
          ))}
        </div>

        {/* STICKY SIDEBAR & GUIDES GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* LEFT STICKY SIDEBAR (Desktop) */}
          <aside className="hidden lg:block lg:col-span-1 sticky top-28 space-y-3.5">
            <div className="bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <h5 className="font-bold text-zinc-300 mb-2.5 text-[11px] uppercase tracking-wider font-outfit flex items-center gap-1.5 px-2">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h7" />
                </svg>
                Quick Index
              </h5>
              <nav className="flex flex-col gap-1">
                {[
                  { id: 'setup-guide', label: 'Channel Setup', icon: '/youtube.svg' },
                  { id: 'chat-actions-guide', label: 'Chat Actions', icon: '/clapboard.svg' },
                  { id: 'overlay-guide', label: 'OBS Overlays', icon: '/window.svg' },
                  { id: 'roles-guide', label: 'Permissions Matrix', icon: '/Crown.svg' },
                  { id: 'faq-guide', label: 'Common FAQs', icon: '/setup-guide.svg' },
                  { id: 'support-guide', label: 'Support', icon: '/discord.svg' },
                ].map((navItem) => (
                  <a
                    key={navItem.id}
                    href={`#${navItem.id}`}
                    onClick={() => setActiveNav(navItem.id)}
                    className={`guide-nav-link ${activeNav === navItem.id ? 'active' : ''}`}
                  >
                    <img src={navItem.icon} alt={navItem.label} className="w-4 h-4 object-contain" />
                    <span>{navItem.label}</span>
                  </a>
                ))}
              </nav>
            </div>

            {/* System Status Badge */}
            <div className="bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-3 flex items-center gap-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <span className="relative flex h-2 w-2 ml-1">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <div className="text-[11px] leading-tight">
                <span className="font-bold text-white block">MultiChat Engine Active</span>
                <span className="text-zinc-500 text-[10px]">YouTube, Kick &amp; Twitch Ready</span>
              </div>
            </div>

            {/* Discord Help Box */}
            <div className="bg-[#0d0d0d] border border-white/[0.12] rounded-2xl p-3.5 flex flex-col gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <img src="/discord.svg" className="w-3.5 h-3.5 object-contain" alt="Discord" />
                Need 1-on-1 Assistance?
              </div>
              <p className="text-[11px] text-zinc-400">Join our Discord community for instant setup help.</p>
              <a
                href="https://discord.com/invite/D9Pp2xZG3k"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center py-2 px-3 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs transition-all active:scale-95"
              >
                Open Discord
              </a>
            </div>
          </aside>

          {/* RIGHT GUIDES DETAIL COLUMN */}
          <div className="lg:col-span-3 flex flex-col gap-6">
            {sectionVisibility.matchCount === 0 && (
              <div className="p-10 text-center bg-[#0d0d0d] border border-white/[0.12] rounded-3xl">
                <h3 className="text-base font-bold text-white mb-1">No matching help articles found</h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto mb-4">
                  Try searching for <code className="text-white font-mono">overlay</code>, <code className="text-white font-mono">timeout</code>, or <code className="text-white font-mono">youtube</code>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveCat('all');
                  }}
                  className="px-4 py-2 bg-white text-black font-bold text-xs rounded-xl hover:bg-zinc-200 transition-all cursor-pointer"
                >
                  Reset Search
                </button>
              </div>
            )}

            {/* GUIDE 1: CHANNEL SETUP & ARCHITECTURE */}
            {sectionVisibility.visibleMap['setup-guide'] && (
              <Reveal>
                <section id="setup-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-3">
                        <img src="/youtube.svg" className="w-7 h-7 object-contain" alt="Setup" />
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                            Architecture &amp; Setup
                          </span>
                          <h2 className="text-lg sm:text-xl font-bold text-white font-outfit">
                            Unified Multi-Platform Chat Workflow
                          </h2>
                        </div>
                      </div>
                    </div>

                    {/* Visual Architecture Flowchart */}
                    <div className="mb-6 p-4 rounded-2xl bg-black border border-white/[0.1] flex flex-col md:flex-row items-center justify-between gap-3 text-center">
                      <div className="flex-1 flex flex-col items-center p-3 rounded-xl bg-[#0d0d0d] border border-white/[0.08] w-full hover:-translate-y-1 hover:border-white/20 transition-all duration-300">
                        <img src="/Community.svg" className="w-7 h-7 object-contain mb-2" alt="Connect Channels" />
                        <span className="text-xs font-bold text-white">1. Connect Streams</span>
                        <span className="text-[10px] text-zinc-400 mt-0.5">YouTube, Kick or Twitch</span>
                      </div>

                      <div className="hidden md:flex flex-col items-center text-zinc-500 font-mono text-[9px]">
                        <span>Sub-Second</span>
                        <ArrowRight className="w-4 h-4 text-zinc-400" />
                      </div>

                      <div className="flex-1 flex flex-col items-center p-3 rounded-xl bg-[#0d0d0d] border border-white/[0.08] w-full hover:-translate-y-1 hover:border-white/20 transition-all duration-300">
                        <img src="/Performance.svg" className="w-7 h-7 object-contain mb-2" alt="Unified Engine" />
                        <span className="text-xs font-bold text-white">2. Unified Moderation</span>
                        <span className="text-[10px] text-zinc-400 mt-0.5">Single chronological timeline</span>
                      </div>

                      <div className="hidden md:flex flex-col items-center text-zinc-500 font-mono text-[9px]">
                        <span>Instant</span>
                        <ArrowRight className="w-4 h-4 text-zinc-400" />
                      </div>

                      <div className="flex-1 flex flex-col items-center p-3 rounded-xl bg-[#0d0d0d] border border-white/[0.08] w-full hover:-translate-y-1 hover:border-white/20 transition-all duration-300">
                        <img src="/window.svg" className="w-7 h-7 object-contain mb-2" alt="OBS Overlay" />
                        <span className="text-xs font-bold text-white">3. OBS Studio Overlay</span>
                        <span className="text-[10px] text-zinc-400 mt-0.5">Rolling chat &amp; Superchat pins</span>
                      </div>
                    </div>

                    {/* Quick Preview Card */}
                    <div className="p-4 rounded-2xl bg-black border border-white/[0.12] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                          <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          <span className="text-[10px] font-mono text-zinc-400 ml-1 uppercase tracking-wider">
                            YouTube Moderation Pairing
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400 leading-relaxed">
                          Pair your YouTube creator channel once using an expiring 8-digit pairing code to enable chat replies, timeouts, bans, and mod management.
                        </p>
                      </div>
                      <Link
                        href="/connect-youtube"
                        className="hover-shimmer-btn px-4 py-2.5 bg-white hover:bg-zinc-200 text-black rounded-xl text-xs font-extrabold transition-all shrink-0 inline-flex items-center gap-1.5"
                      >
                        Pair YouTube <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {/* GUIDE 2: 8 ACTION BUTTONS EXPLAINED */}
            {sectionVisibility.visibleMap['chat-actions-guide'] && (
              <Reveal delay={0.04}>
                <section id="chat-actions-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7">
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img src="/clapboard.svg" className="w-7 h-7 object-contain shrink-0" alt="Actions" />
                        <div className="min-w-0">
                          <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-400 block truncate">
                            UI Cheatsheet // Dashboard Controls
                          </span>
                          <h2 className="text-base sm:text-xl font-bold text-white font-outfit leading-tight">
                            Chat Message Action Buttons Explained
                          </h2>
                        </div>
                      </div>
                      <span className="text-[10px] sm:text-xs font-mono font-bold text-zinc-400 whitespace-nowrap shrink-0">
                        8 ACTIONS
                      </span>
                    </div>

                    <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
                      Every message row on your MultiChat dashboard includes full moderation and highlight actions. Click any action card below to preview:
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {CHAT_ACTIONS.map((action) => (
                        <button
                          key={action.title}
                          type="button"
                          onClick={() => showToast(action.toastTitle, action.toastMsg)}
                          className="help-action-card p-3.5 rounded-xl flex items-start gap-3 text-left w-full"
                        >
                          <div className="action-icon-box w-6 h-6 shrink-0 flex items-center justify-center mt-0.5 text-white">
                            <action.icon className="w-4 h-4" />
                          </div>
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-white">{action.title}</h4>
                            <p className="text-[11px] text-zinc-400 leading-relaxed">{action.desc}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {/* GUIDE 3: OBS OVERLAYS */}
            {sectionVisibility.visibleMap['overlay-guide'] && (
              <Reveal delay={0.05}>
                <section id="overlay-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7">
                    <div className="flex items-center gap-3 mb-4">
                      <img src="/window.svg" className="w-7 h-7 object-contain shrink-0" alt="OBS Overlay" />
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                          Broadcast Scenes
                        </span>
                        <h2 className="text-lg sm:text-xl font-bold text-white font-outfit">
                          OBS Browser Source &amp; Highlight Overlays
                        </h2>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed mb-4">
                      Add a Browser Source in OBS Studio or PRISM Live using your personalized Overlay link from <strong className="text-white">Dashboard → Settings → Overlay</strong>. Both rolling transparent chat and pinned Highlight Superchats update automatically.
                    </p>

                    <div className="bg-black border border-white/[0.12] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="font-mono min-w-0 flex-1">
                        <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">
                          Sample Overlay Route Format
                        </span>
                        <code className="text-xs text-zinc-200 break-all">{OVERLAY_SNIPPET}</code>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyOverlay}
                        className="px-4 py-2 bg-white hover:bg-zinc-200 text-black rounded-xl text-xs font-extrabold transition-all shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedSnippet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedSnippet ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {/* GUIDE 4: ROLES & PERMISSIONS MATRIX */}
            {sectionVisibility.visibleMap['roles-guide'] && (
              <Reveal delay={0.06}>
                <section id="roles-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7">
                    <div className="flex items-center gap-3 mb-4">
                      <img src="/Crown.svg" className="w-7 h-7 object-contain shrink-0" alt="Roles Matrix" />
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                          Security
                        </span>
                        <h2 className="text-lg sm:text-xl font-bold text-white font-outfit">
                          Roles &amp; Permissions Matrix
                        </h2>
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.12] bg-black mb-4 overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[500px] text-left text-xs font-mono">
                          <thead className="bg-white/5 border-b border-white/10 text-zinc-300">
                            <tr>
                              <th className="py-2.5 px-3">Role</th>
                              <th className="py-2.5 px-3">Live Feed</th>
                              <th className="py-2.5 px-3">Moderation</th>
                              <th className="py-2.5 px-3">Highlights</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06] text-zinc-400">
                            {ROLES.map((role) => {
                              const isSelected = selectedRole.id === role.id;
                              return (
                                <tr
                                  key={role.id}
                                  onClick={() => setSelectedRole(role)}
                                  className={`cursor-pointer hover:bg-white/[0.06] transition-colors ${
                                    isSelected ? 'bg-white/[0.08]' : ''
                                  }`}
                                >
                                  <td className="py-2.5 px-3 font-bold text-white flex items-center gap-2">
                                    <img src={role.icon} className="w-4 h-4 object-contain" alt={role.label} />
                                    <span>{role.label}</span>
                                    {isSelected && (
                                      <span className="px-1.5 py-0.5 rounded bg-white text-black text-[9px] font-bold">
                                        ACTIVE
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-white">{role.canChat}</td>
                                  <td className="py-2.5 px-3">{role.moderate}</td>
                                  <td className="py-2.5 px-3 text-white">{role.pinSuperchat}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-black border border-white/[0.12] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs font-mono">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-white text-black font-bold text-[10px] shrink-0">
                          {selectedRole.label}
                        </span>
                        <span className="text-zinc-300 break-words">{selectedRole.summary}</span>
                      </div>
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {/* GUIDE 5: COMMON FAQS */}
            {sectionVisibility.visibleMap['faq-guide'] && (
              <Reveal delay={0.07}>
                <section id="faq-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7">
                    <div className="flex items-center gap-3 mb-4">
                      <img src="/faq.svg" className="w-7 h-7 object-contain shrink-0" alt="FAQs" />
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                          Knowledge Base
                        </span>
                        <h2 className="text-lg sm:text-xl font-bold text-white font-outfit">
                          Frequently Asked Questions
                        </h2>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {HELP_FAQS.map((item, idx) => {
                        const isOpen = openFaq === idx;
                        return (
                          <div key={item.q} className={`faq-accordion-item ${isOpen ? 'open' : ''}`}>
                            <button
                              type="button"
                              onClick={() => setOpenFaq(isOpen ? null : idx)}
                              className="w-full text-left flex items-center justify-between gap-4 px-5 py-4 font-bold text-xs sm:text-sm text-white hover:text-zinc-200 cursor-pointer"
                            >
                              <span>{item.q}</span>
                              <ChevronDown
                                className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-300 ${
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
                                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                                  className="overflow-hidden"
                                >
                                  <div className="px-5 pb-4 text-xs text-zinc-400 leading-relaxed">
                                    {item.a}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </Reveal>
            )}

            {/* GUIDE 6: SUPPORT */}
            {sectionVisibility.visibleMap['support-guide'] && (
              <Reveal delay={0.08}>
                <section id="support-guide" className="scroll-mt-28">
                  <div className="guide-card p-5 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img src="/discord.svg" className="w-7 h-7 object-contain shrink-0" alt="Discord Support" />
                      <div>
                        <h3 className="text-base font-bold text-white font-outfit">Need more help?</h3>
                        <p className="text-xs text-zinc-400">
                          Join our Discord community or browse the complete searchable FAQ library.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <a
                        href="https://discord.com/invite/D9Pp2xZG3k"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-xl bg-white hover:bg-zinc-200 text-black font-bold text-xs transition-all active:scale-95 shadow-md flex items-center gap-1.5"
                      >
                        <img src="/discord.svg" className="w-3.5 h-3.5 object-contain invert" alt="Discord" />
                        <span>Discord</span>
                      </a>
                      <Link
                        href="/faqs"
                        className="px-4 py-2 rounded-xl border border-white/[0.14] hover:border-white/[0.28] bg-[#0d0d0d] text-white font-bold text-xs transition-all active:scale-95 inline-flex items-center gap-1.5"
                      >
                        <span>All FAQs</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </section>
              </Reveal>
            )}
          </div>
        </div>
      </main>

      <PortalToast isVisible={toast.open} title={toast.title} message={toast.message} />
      <SiteFooter />
    </div>
  );
}
