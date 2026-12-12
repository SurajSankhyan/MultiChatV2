'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

interface SuggestiveSearchProps {
  value: string;
  onChange: (value: string) => void;
  suggestions?: string[];
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}

export function SuggestiveSearch({
  value,
  onChange,
  suggestions = ['Search channels...', 'Search moderation actions...', 'Search OBS overlays...'],
  placeholder = '',
  className = '',
  ariaLabel,
}: SuggestiveSearchProps) {
  const [typedText, setTypedText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value || isFocused || suggestions.length === 0) return;

    let phraseIndex = 0;
    let charIndex = 0;
    let deleting = false;
    let timeoutId: ReturnType<typeof setTimeout>;

    const tick = () => {
      const current = suggestions[phraseIndex] || placeholder;
      if (!deleting) {
        charIndex++;
        setTypedText(current.slice(0, charIndex));
        if (charIndex >= current.length) {
          deleting = true;
          timeoutId = setTimeout(tick, 1800);
          return;
        }
        timeoutId = setTimeout(tick, 55);
      } else {
        charIndex--;
        setTypedText(current.slice(0, charIndex));
        if (charIndex <= 0) {
          deleting = false;
          phraseIndex = (phraseIndex + 1) % suggestions.length;
          timeoutId = setTimeout(tick, 320);
          return;
        }
        timeoutId = setTimeout(tick, 28);
      }
    };

    timeoutId = setTimeout(tick, 200);
    return () => clearTimeout(timeoutId);
  }, [value, isFocused, suggestions, placeholder]);

  return (
    <div className={`filter-input-relative relative flex items-center ${className}`}>
      <div className="absolute left-3.5 inset-y-0 flex items-center pointer-events-none text-zinc-400">
        <Search className="w-4 h-4" />
      </div>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={isFocused ? placeholder : ''}
        aria-label={ariaLabel || placeholder || 'Search'}
        className="w-full h-[42px] bg-transparent border-none text-sm text-zinc-100 placeholder:text-zinc-500 pl-10 pr-9 outline-none focus:ring-0"
      />

      {!value && !isFocused && (
        <div className="pointer-events-none absolute left-10 right-9 inset-y-0 flex items-center text-sm text-zinc-500 truncate select-none">
          <span>{typedText}</span>
          <span className="inline-block w-px h-4 bg-zinc-400 ml-1 animate-pulse" />
        </div>
      )}

      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-all active:scale-90 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
