'use client';

import React, { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, AlertCircle } from 'lucide-react';

interface PortalToastProps {
  message: string;
  isVisible: boolean;
  title?: string;
  variant?: 'success' | 'error' | 'info';
}

const emptySubscribe = () => () => {};

export function PortalToast({
  message,
  isVisible,
  title,
  variant = 'success',
}: PortalToastProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.94, x: 24 }}
          animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
          exit={{ opacity: 0, y: 16, scale: 0.94, x: 16 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-[99999] bg-[#0d0d0d] border border-white/[0.12] rounded-xl py-3.5 px-4 w-auto sm:min-w-[290px] max-w-sm sm:ml-auto flex items-center gap-3 shadow-[0_12px_36px_-5px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.08)] pointer-events-auto"
        >
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
              variant === 'error'
                ? 'bg-red-500/15 border border-red-500/30 text-red-400'
                : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
            }`}
          >
            {variant === 'error' ? (
              <AlertCircle className="w-4 h-4" />
            ) : (
              <Check className="w-4 h-4" strokeWidth={2.5} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {title && (
              <p className="text-[13px] font-bold text-white leading-tight">
                {title}
              </p>
            )}
            <p className={`${title ? 'text-xs text-zinc-400 mt-0.5' : 'text-[13px] font-semibold text-white'} leading-snug`}>
              {message}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
