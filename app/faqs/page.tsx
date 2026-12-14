'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ThumbsUp, ThumbsDown, Check, Copy } from 'lucide-react';
import { LandingNav } from '@/components/layout/LandingNav';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SuggestiveSearch } from '@/components/ui/SuggestiveSearch';
import { PortalToast } from '@/components/ui/PortalToast';
import { Reveal } from '@/components/ui/Reveal';

interface FaqItem {
  id: string;
  category: 'platforms' | 'moderation' | 'overlay' | 'account' | 'security';
  icon: string;
  q: string;
  a: string;
  tip?: string;
  codeSnippet?: string;
}

const FAQ_DATA: FaqItem[] = [
  {
    id: 'multi-platform-sync',
    category: 'platforms',
    icon: '/multiplatform.svg',
    q: 'How does MultiChat read YouTube, Kick, and Twitch chat in one place?',
    a: 'MultiChat runs our unified stream capture engine directly in the backend with zero Chrome extensions or popout hacks. Once you add your active channel handle inside Dashboard -> Add Channel, incoming messages, Superchats, Jewels, Kick kicks, and Twitch emotes sync into one chronological timeline in real time.',
    tip: 'Your gaming PC GPU and frame rate stay untouched because all chat parsing runs off your OBS scene.',
  },
  {
    id: 'no-extension-needed',
    category: 'platforms',
    icon: '/youtube.svg',
    q: 'Do I need any browser extension or YouTube API key to start?',
    a: 'No browser extension or manual Google Cloud API key is required. YouTube live broadcasts, Twitch channels, and Kick chats stream seamlessly right inside the MultiChat dashboard.',
  },
  {
    id: 'moderation-actions',
    category: 'moderation',
    icon: '/shield.svg',
    q: 'Can I delete messages, timeout viewers, or promote moderators inside MultiChat?',
    a: 'Yes. Hover or right-click any message row inside Live Dashboard to delete the message, apply a custom timeout (10s to 24h), ban the user, or promote/demote channel moderators in one click.',
    tip: 'Make sure your YouTube creator channel is paired on the Connect YouTube page to authorize creator moderation commands.',
  },
  {
    id: 'chatter-insights',
    category: 'moderation',
    icon: '/analysis.svg',
    q: 'What does clicking a username open in Chatter Insights?',
    a: 'Clicking any viewer name opens their full Chatter Insights modal showing their platform badges, follower/member status, recent stream message logs, reply history, and quick moderation buttons.',
  },
  {
    id: 'obs-overlay-setup',
    category: 'overlay',
    icon: '/window.svg',
    q: 'How do I add Rolling Chat or Superchat Highlights to OBS Studio?',
    a: 'Open Dashboard -> Settings -> Overlay to copy your personalized Browser Source URL. Paste it as a Browser Source inside OBS Studio or PRISM Live, and customize fonts, text outlines, message fade duration, or Highlight Superchat pins without touching CSS.',
    codeSnippet: 'Dashboard -> Settings -> Overlay -> Copy Browser Source URL -> OBS Studio Browser Source',
  },
  {
    id: 'highlight-pinning',
    category: 'overlay',
    icon: '/Crown.svg',
    q: 'How do Pinned Superchat & Custom Tip Highlight Cards work?',
    a: 'Select any Superchat, Jewels gift, or chat message and pin it to your Highlight Overlay. It smoothly appears inside your transparent OBS Browser Source with tier colors and automatic hold-time cleanup.',
  },
  {
    id: 'youtube-companion',
    category: 'account',
    icon: '/setup-guide.svg',
    q: 'How does pairing on "Connect Your YouTube Channel" work?',
    a: 'Generate a temporary single-use 8-digit pairing code on the Connect YouTube page and paste it into our lightweight 41 KB StreamClips-Connect.exe desktop companion. The pairing code expires automatically after 5 minutes once linked.',
  },
  {
    id: 'ecosystem-auth',
    category: 'security',
    icon: '/Crown.svg',
    q: 'Is my Google account shared cleanly across all ecosystem tools?',
    a: 'Yes. MultiChat shares our Central Auth layer with Google-first sign-in and password recovery, keeping your preferences, overlay presets, and paired creator channels synced securely.',
  },
  {
    id: 'security-credentials',
    category: 'security',
    icon: '/lock-white.svg',
    q: 'Are any private tokens or credentials exposed inside OBS Browser Sources?',
    a: 'Never. OBS Overlay URLs stay display-only while authenticated moderation commands are signed strictly on our backend API routes.',
  },
];

const CATEGORIES: { id: 'all' | FaqItem['category']; label: string; icon: string }[] = [
  { id: 'all', label: 'All FAQs', icon: '/FAQs ALL.svg' },
  { id: 'platforms', label: 'Platforms & Sync', icon: '/multiplatform.svg' },
  { id: 'moderation', label: 'Moderation', icon: '/shield.svg' },
  { id: 'overlay', label: 'OBS Overlays', icon: '/window.svg' },
  { id: 'account', label: 'Pairing & Setup', icon: '/setup-guide.svg' },
  { id: 'security', label: 'Safety & Plans', icon: '/Crown.svg' },
];

export default function FaqsPage() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | FaqItem['category']>('all');
  const [openIds, setOpenIds] = useState<string[]>([FAQ_DATA[0].id]);
  const [votes, setVotes] = useState<Record<string, 'yes' | 'no'>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [toastOpen, setToastOpen] = useState(false);

  const filteredFaqs = useMemo(() => {
    return FAQ_DATA.filter((item) => {
      const matchesCat = activeCategory === 'all' || item.category === activeCategory;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        item.q.toLowerCase().includes(q) ||
        item.a.toLowerCase().includes(q) ||
        (item.tip && item.tip.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });
  }, [search, activeCategory]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: FAQ_DATA.length };
    FAQ_DATA.forEach((f) => {
      map[f.category] = (map[f.category] || 0) + 1;
    });
    return map;
  }, []);

  const toggleItem = (id: string) => {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allExpanded =
    filteredFaqs.length > 0 && filteredFaqs.every((f) => openIds.includes(f.id));

  const handleToggleAll = () => {
    if (allExpanded) {
      setOpenIds([]);
    } else {
      setOpenIds(filteredFaqs.map((f) => f.id));
    }
  };

  const handleVote = (id: string, vote: 'yes' | 'no') => {
    setVotes((prev) => ({ ...prev, [id]: vote }));
    setToastMsg(
      vote === 'yes'
        ? 'Glad that helped! Feel free to reach out on Discord anytime.'
        : 'Feedback noted! Visit Help & Support or Discord for 1-on-1 guidance.'
    );
    setToastOpen(true);
    setTimeout(() => setToastOpen(false), 3200);
  };

  const handleCopySnippet = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setToastMsg('Copied setup guide path to clipboard.');
    setToastOpen(true);
    setTimeout(() => setCopiedId(null), 1800);
    setTimeout(() => setToastOpen(false), 3000);
  };

  return (
    <div className="min-h-screen bg-black text-white selection:bg-white/20 selection:text-white relative flex flex-col">
      <div className="ambient-glow" />
      <LandingNav />

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 md:px-8 pt-28 pb-16 relative z-10">
        {/* HERO HEADER */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-8"
        >
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white font-outfit leading-tight mb-3 max-w-3xl mx-auto bg-clip-text text-transparent bg-gradient-to-b from-white via-zinc-100 to-zinc-400">
            Frequently Asked Questions
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-xl mx-auto leading-relaxed mb-8">
            Have questions about YouTube, Kick, and Twitch chat setup, live moderation actions, or OBS Overlays? Find everything you need below.
          </p>

          {/* Search Input matching SuggestiveSearch */}
          <div className="max-w-xl mx-auto relative mb-6">
            <SuggestiveSearch
              value={search}
              onChange={setSearch}
              placeholder="Search questions (e.g. YouTube, Kick, Twitch, OBS)..."
              suggestions={[
                'Search "YouTube moderation"...',
                'Search "Kick & Twitch sync"...',
                'Search "OBS overlay URL"...',
                'Search "pairing code"...',
              ]}
            />
          </div>

          {/* Category Filter Pills with Icons & Pill Counts */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-center gap-2 sm:gap-2.5 max-w-xl sm:max-w-[740px] mx-auto mb-6 px-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`faq-pill ${activeCategory === cat.id ? 'active' : ''}`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <img
                    src={cat.icon}
                    alt={cat.label}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0 ${
                      activeCategory === cat.id && cat.icon === '/setup-guide.svg' ? 'invert' : ''
                    }`}
                  />
                  <span className="truncate">{cat.label}</span>
                </div>
                <span className="pill-badge">{counts[cat.id] || 0}</span>
              </button>
            ))}
          </div>

          {/* Results Count & Expand All Bar */}
          <div className="flex items-center justify-between text-xs text-zinc-400 max-w-4xl mx-auto px-1 pt-1 pb-3 border-b border-white/10">
            <div>
              Showing <span className="text-white font-bold">{filteredFaqs.length}</span> of{' '}
              {FAQ_DATA.length} questions
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleToggleAll}
                className="hover:text-white transition-colors underline font-semibold select-none cursor-pointer"
              >
                {allExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            </div>
          </div>
        </motion.section>

        {/* FAQ ACCORDION LIST */}
        {filteredFaqs.length === 0 ? (
          <Reveal immediate>
            <div className="empty-state">
              <p className="font-bold text-white mb-1">No matching questions found</p>
              <p className="text-xs text-zinc-400 mb-4">
                Try another keyword or browse our full{' '}
                <Link href="/help" className="text-white underline font-semibold">
                  Support &amp; Setup Guide
                </Link>
                .
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCategory('all');
                }}
                className="px-4 py-2 rounded-xl bg-white text-black font-bold text-xs cursor-pointer"
              >
                Reset Search
              </button>
            </div>
          </Reveal>
        ) : (
          <section className="space-y-3 max-w-4xl mx-auto">
            {filteredFaqs.map((item, idx) => {
              const isOpen = openIds.includes(item.id);
              const vote = votes[item.id];
              return (
                <Reveal key={item.id} delay={Math.min(idx * 0.04, 0.24)}>
                  <div className={`faq-accordion-item ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className="w-full text-left px-5 py-4 flex items-center justify-between gap-4 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 pr-2 min-w-0">
                        <img
                          src={item.icon}
                          alt=""
                          className="w-5 h-5 object-contain shrink-0"
                        />
                        <span className="font-bold text-sm sm:text-base text-white tracking-tight">
                          {item.q}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4.5 h-4.5 text-zinc-400 shrink-0 transition-transform duration-300 ${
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
                          <div className="px-5 pb-5 space-y-3 text-xs sm:text-sm text-zinc-300 leading-relaxed pt-2 border-t border-white/[0.06]">
                            <p>{item.a}</p>

                            {item.tip && (
                              <div className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.1] text-zinc-200 text-xs flex items-start gap-2.5">
                                <img
                                  src="/Performance.svg"
                                  alt="Pro Tip"
                                  className="w-4 h-4 object-contain shrink-0 mt-0.5"
                                />
                                <span>
                                  <strong className="text-white">Pro Tip: </strong>
                                  {item.tip}
                                </span>
                              </div>
                            )}

                            {item.codeSnippet && (
                              <div className="bg-black border border-white/[0.12] rounded-xl px-3.5 py-2.5 font-mono text-xs text-zinc-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                                <code className="break-all whitespace-normal">{item.codeSnippet}</code>
                                <button
                                  type="button"
                                  onClick={() => handleCopySnippet(item.id, item.codeSnippet!)}
                                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                >
                                  {copiedId === item.id ? (
                                    <>
                                      <Check className="w-3 h-3" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            )}

                            {/* Feedback Row */}
                            <div className="pt-3 flex items-center justify-between text-xs text-zinc-400 border-t border-white/[0.06]">
                              <span>Was this helpful?</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleVote(item.id, 'yes')}
                                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                                    vote === 'yes'
                                      ? 'bg-white/15 border-white/30 text-white'
                                      : 'bg-transparent border-white/10 text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                  <span>Yes</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleVote(item.id, 'no')}
                                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                                    vote === 'no'
                                      ? 'bg-white/10 border-white/25 text-zinc-200'
                                      : 'bg-transparent border-white/10 text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                  <span>No</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </Reveal>
              );
            })}
          </section>
        )}
      </main>

      <PortalToast isVisible={toastOpen} title="Feedback" message={toastMsg} />
      <SiteFooter />
    </div>
  );
}
