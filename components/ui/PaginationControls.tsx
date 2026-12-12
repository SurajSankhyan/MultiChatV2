'use client';

import React, { useEffect, useRef, useState } from 'react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  position: 'top' | 'bottom';
  scrollTargetRef?: React.RefObject<HTMLDivElement | null>;
  prevLabel?: string;
  nextLabel?: string;
}

const CHUNK_SIZE = 19;

export function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
  position,
  scrollTargetRef,
  prevLabel = '← Previous',
  nextLabel = 'Next →',
}: PaginationControlsProps) {
  const [openDotsKey, setOpenDotsKey] = useState<string | null>(null);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [popoverLeft, setPopoverLeft] = useState<number>(122);
  const [popoverOffset, setPopoverOffset] = useState<number>(64);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openDotsKey) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenDotsKey(null);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDotsKey(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openDotsKey]);

  if (totalPages <= 1) return null;

  const delta = 1;
  const range: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - delta && i <= currentPage + delta)) {
      range.push(i);
    }
  }

  const finalPages: Array<number | '...'> = [];
  let prev: number | undefined;
  for (const page of range) {
    if (prev !== undefined) {
      if (page - prev === 2) {
        finalPages.push(prev + 1);
      } else if (page - prev > 2) {
        finalPages.push('...');
      }
    }
    finalPages.push(page);
    prev = page;
  }

  const navigateToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage) return;
    setOpenDotsKey(null);
    onPageChange(nextPage);

    requestAnimationFrame(() => {
      const target =
        scrollTargetRef?.current ||
        (position === 'bottom'
          ? (document.querySelector('.pagination-controls.pagination-top') as HTMLElement | null)
          : containerRef.current);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleDotsClick = (dotsKey: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (openDotsKey === dotsKey) {
      setOpenDotsKey(null);
      return;
    }

    const parent = containerRef.current;
    if (parent) {
      const dotsRect = e.currentTarget.getBoundingClientRect();
      const parentRect = parent.getBoundingClientRect();
      const relativeLeft = dotsRect.left - parentRect.left + dotsRect.width / 2;
      const halfWidth = 122;
      let clampedLeft = relativeLeft;
      if (clampedLeft < halfWidth + 10) {
        clampedLeft = halfWidth + 10;
      } else if (clampedLeft > parentRect.width - halfWidth - 10) {
        clampedLeft = parentRect.width - halfWidth - 10;
      }
      setPopoverLeft(clampedLeft);
      setPopoverOffset(parentRect.height + 10);
    }

    const maxChunk = Math.max(0, Math.floor((totalPages - 1) / CHUNK_SIZE));
    const initialChunk = Math.min(maxChunk, Math.floor((currentPage - 1) / CHUNK_SIZE));
    setCurrentChunk(initialChunk);
    setOpenDotsKey(dotsKey);
  };

  const maxChunk = Math.max(0, Math.floor((totalPages - 1) / CHUNK_SIZE));
  const startPage = currentChunk * CHUNK_SIZE + 1;
  const endPage = Math.min(startPage + CHUNK_SIZE - 1, totalPages);
  const hasPrevChunk = currentChunk > 0;
  const hasNextChunk = totalPages > (currentChunk + 1) * CHUNK_SIZE;
  const gridPages: number[] = [];
  for (let p = startPage; p <= endPage; p++) {
    gridPages.push(p);
  }

  return (
    <div
      ref={containerRef}
      className={`pagination-controls ${position === 'top' ? 'pagination-top' : 'pagination-bottom'} glassmorphism`}
    >
      <button
        type="button"
        className="btn btn-secondary btn-sm nav-btn prev-page-btn"
        disabled={currentPage <= 1}
        onClick={() => navigateToPage(currentPage - 1)}
      >
        {prevLabel}
      </button>

      <div className="pagination-pages">
        {finalPages.map((item, idx) => {
          if (item === '...') {
            const dotsKey = `${position}-${idx}`;
            return (
              <button
                key={dotsKey}
                type="button"
                className="page-dots"
                onClick={(e) => handleDotsClick(dotsKey, e)}
                aria-label="Jump to page"
              >
                ...
              </button>
            );
          }

          return (
            <button
              key={item}
              type="button"
              className={`page-number-btn ${item === currentPage ? 'active' : ''}`}
              onClick={() => navigateToPage(item)}
            >
              {item}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="btn btn-secondary btn-sm nav-btn next-page-btn"
        disabled={currentPage >= totalPages}
        onClick={() => navigateToPage(currentPage + 1)}
      >
        {nextLabel}
      </button>

      {openDotsKey && (
        <div
          id="page-jump-popover"
          className="page-jump-popover"
          style={{
            left: `${popoverLeft}px`,
            ...(position === 'top'
              ? { top: `${popoverOffset}px`, bottom: 'auto', transformOrigin: 'center top' }
              : { bottom: `${popoverOffset}px`, top: 'auto', transformOrigin: 'center bottom' }),
          }}
        >
          <div className="page-jump-header">
            <button
              type="button"
              className="page-jump-nav-btn page-jump-prev"
              disabled={!hasPrevChunk}
              onClick={(e) => {
                e.stopPropagation();
                if (hasPrevChunk) setCurrentChunk((c) => Math.max(0, c - 1));
              }}
              title="Previous pages"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>
            <span className="page-jump-title">Jump to Page</span>
            <button
              type="button"
              className="page-jump-nav-btn page-jump-next"
              disabled={!hasNextChunk}
              onClick={(e) => {
                e.stopPropagation();
                if (hasNextChunk) setCurrentChunk((c) => Math.min(maxChunk, c + 1));
              }}
              title="Next pages"
            >
              <svg
                className="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div className="page-jump-grid">
            {gridPages.map((p) => (
              <button
                key={p}
                type="button"
                className={`page-grid-btn ${p === currentPage ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToPage(p);
                }}
              >
                {p}
              </button>
            ))}
            {hasNextChunk && (
              <button
                type="button"
                className="page-grid-btn page-grid-next"
                onClick={(e) => {
                  e.stopPropagation();
                  if (hasNextChunk) setCurrentChunk((c) => Math.min(maxChunk, c + 1));
                }}
                title="Next pages"
              >
                &gt;
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
