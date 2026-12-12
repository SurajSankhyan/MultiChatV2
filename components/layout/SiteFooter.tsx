'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { BrandEmblem } from '@/components/ui/BrandLogo';

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      id="main-footer"
      className="md:rounded-t-[48px] relative w-[calc(100%-16px)] sm:w-[calc(100%-48px)] md:w-[calc(100%-96px)] mx-auto flex flex-col items-center justify-center rounded-t-3xl border-t border-white/10 bg-[radial-gradient(35%_128px_at_50%_0%,rgba(255,255,255,0.08),transparent)] px-4 sm:px-6 py-8 sm:py-12 lg:py-16 mt-20 text-white z-10 max-w-none"
    >
      <div className="bg-white/20 absolute top-0 right-1/2 left-1/2 h-px w-1/3 -translate-x-1/2 -translate-y-1/2 rounded-full blur" />

      <div className="grid w-full gap-8 xl:grid-cols-3 xl:gap-8">
        <motion.div
          initial={{ filter: 'blur(4px)', y: -8, opacity: 0 }}
          whileInView={{ filter: 'blur(0px)', y: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1, duration: 0.7 }}
          className="space-y-4"
        >
          <BrandEmblem className="w-8 h-8 object-contain" />
          <p className="text-slate-400 mt-8 text-sm md:mt-0">
            &copy; {year} MultiChat. All rights reserved.
          </p>
        </motion.div>

        <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-3 xl:col-span-2 xl:mt-0">
          {/* Product */}
          <motion.div
            initial={{ filter: 'blur(4px)', y: -8, opacity: 0 }}
            whileInView={{ filter: 'blur(0px)', y: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2, duration: 0.7 }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Product</h3>
            <ul className="text-slate-400 mt-4 space-y-2 text-sm">
              <li>
                <Link href="/#features" className="hover:text-white transition-all duration-300">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-white transition-all duration-300">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-white transition-all duration-300">
                  Help &amp; Support
                </Link>
              </li>
            </ul>
          </motion.div>

          {/* Workspace */}
          <motion.div
            initial={{ filter: 'blur(4px)', y: -8, opacity: 0 }}
            whileInView={{ filter: 'blur(0px)', y: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3, duration: 0.7 }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Workspace</h3>
            <ul className="text-slate-400 mt-4 space-y-2 text-sm">
              <li>
                <Link href="/faqs" className="hover:text-white transition-all duration-300">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-white transition-all duration-300">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link href="/connect-youtube" className="hover:text-white transition-all duration-300">
                  Connect YouTube
                </Link>
              </li>
              <li>
                <Link href="/overlay" className="hover:text-white transition-all duration-300">
                  OBS Overlay
                </Link>
              </li>
            </ul>
          </motion.div>

          {/* Social Links */}
          <motion.div
            initial={{ filter: 'blur(4px)', y: -8, opacity: 0 }}
            whileInView={{ filter: 'blur(0px)', y: 0, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4, duration: 0.7 }}
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Social Links</h3>
            <ul className="text-slate-400 mt-4 space-y-2 text-sm">
              <li>
                <a
                  href="https://discord.com/invite/D9Pp2xZG3k"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white inline-flex items-center transition-all duration-300"
                >
                  <svg className="mr-1.5 h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.094 13.094 0 0 1-1.873-.894.077.077 0 0 1-.008-.128c.126-.093.252-.19.372-.287a.075.075 0 0 1 .077-.011c3.92 1.793 8.18 1.793 12.061 0a.073.073 0 0 1 .078.009c.12.099.246.195.373.289a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 1-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.156 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.156-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.156 2.418z" />
                  </svg>
                  Discord
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/bunnysank_yt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white inline-flex items-center transition-all duration-300"
                >
                  <svg className="mr-1.5 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                    <path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                  </svg>
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://www.youtube.com/@bunnysank"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white inline-flex items-center transition-all duration-300"
                >
                  <svg className="mr-1.5 h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17z" />
                    <polygon points="10 15 15 12 10 9" />
                  </svg>
                  Youtube
                </a>
              </li>
            </ul>
          </motion.div>
        </div>
      </div>
    </footer>
  );
}
