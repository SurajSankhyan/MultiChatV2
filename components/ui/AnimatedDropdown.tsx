'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

export interface DropdownOption<T extends string = string> {
  label: string;
  value: T;
  sublabel?: string;
}

interface AnimatedDropdownProps<T extends string = string> {
  options: DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  prefixIcon?: React.ReactNode;
}

export function AnimatedDropdown<T extends string = string>({
  options,
  value,
  onChange,
  className = '',
  prefixIcon,
}: AnimatedDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selected = options.find((opt) => opt.value === value) || options[0];

  return (
    <div ref={wrapperRef} className={`relative w-full ${isOpen ? 'z-[65]' : 'z-20'} ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="custom-dropdown-trigger"
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {prefixIcon && <span className="text-zinc-400 shrink-0">{prefixIcon}</span>}
          <span className="truncate text-zinc-200 font-medium text-sm">
            {selected?.label}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-zinc-500 shrink-0 ml-2 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-white' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-[calc(100%+8px)] left-0 w-full min-w-[180px] max-h-64 overflow-y-auto bg-[#0d0d0d] border border-white/[0.12] rounded-xl shadow-[0_20px_40px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)] py-1.5 z-[120]"
          >
            {options.map((opt, idx) => {
              const active = opt.value === value;
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.025, duration: 0.18 }}
                  onClick={() => {
                    onChange(opt.value);
                    setIsOpen(false);
                  }}
                  className={`w-full px-4 py-2.5 text-left text-[13px] transition-colors flex items-center justify-between cursor-pointer ${
                    active
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white font-medium'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {opt.sublabel && (
                    <span className="text-[11px] text-zinc-500 ml-2 shrink-0">
                      {opt.sublabel}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
