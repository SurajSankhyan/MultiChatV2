import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

function normalizeHex(hex) {
  if (!hex || typeof hex !== 'string') return '';
  let clean = hex.trim();
  if (!clean.startsWith('#')) clean = `#${clean}`;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    clean = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return /^#[0-9a-fA-F]{6}$/.test(clean) ? clean.toLowerCase() : '';
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const hp = (h % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0, g1 = 0, b1 = 0;
  if (hp >= 0 && hp < 1) { r1 = c; g1 = x; }
  else if (hp >= 1 && hp < 2) { r1 = x; g1 = c; }
  else if (hp >= 2 && hp < 3) { g1 = c; b1 = x; }
  else if (hp >= 3 && hp < 4) { g1 = x; b1 = c; }
  else if (hp >= 4 && hp < 5) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  const m = v - c;
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255)
  ];
}

function hsvToHex(h, s, v) {
  const [r, g, b] = hsvToRgb(h, s, v);
  return `#${[r, g, b].map(n => n.toString(16).padStart(2, '0')).join('')}`;
}

function hexToHsv(hex) {
  const norm = normalizeHex(hex);
  if (!norm) return { h: 270, s: 0.65, v: 0.96 };
  const r = parseInt(norm.slice(1, 3), 16) / 255;
  const g = parseInt(norm.slice(3, 5), 16) / 255;
  const b = parseInt(norm.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

const WHEEL_SIZE = 172;
const WHEEL_RADIUS = WHEEL_SIZE / 2;

export default function ColorWheelPopover({
  value,
  isCustomSelected,
  onCommitColor
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [hsv, setHsv] = useState(() => hexToHsv(value || '#a855f7'));
  const [hexInput, setHexInput] = useState(() => normalizeHex(value) || '#a855f7');

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const wheelCanvasRef = useRef(null);
  const baseWheelCanvasRef = useRef(null);
  const isDraggingWheelRef = useRef(false);
  const latestDraftHexRef = useRef(hexInput);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync draft state cleanly whenever popover opens or external value updates while idle
  useEffect(() => {
    const norm = normalizeHex(value);
    if (norm && !isDraggingWheelRef.current) {
      setHsv(hexToHsv(norm));
      setHexInput(norm);
      latestDraftHexRef.current = norm;
    }
  }, [value, isOpen]);

  const updatePopoverPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popW = 228;
    const popH = 292;
    const margin = 12;

    let left = rect.left + rect.width / 2 - popW / 2;
    left = Math.max(margin, Math.min(window.innerWidth - popW - margin, left));

    let top = rect.bottom + 10;
    if (top + popH > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - popH - 10);
    }
    setCoords({ top, left });
  }, []);

  // Re-position smoothly while open
  useEffect(() => {
    if (!isOpen) return;
    updatePopoverPosition();
    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [isOpen, updatePopoverPosition]);

  // Pre-build the V=1 base rainbow wheel once on popup mount, then composite V overlay cheaply
  useEffect(() => {
    if (!isOpen || !wheelCanvasRef.current) return;
    const canvas = wheelCanvasRef.current;

    if (!baseWheelCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = WHEEL_SIZE;
      off.height = WHEEL_SIZE;
      const oCtx = off.getContext('2d');
      const img = oCtx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
      const data = img.data;

      for (let y = 0; y < WHEEL_SIZE; y++) {
        for (let x = 0; x < WHEEL_SIZE; x++) {
          const dx = x - WHEEL_RADIUS + 0.5;
          const dy = y - WHEEL_RADIUS + 0.5;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist <= WHEEL_RADIUS) {
            const sat = Math.min(1, dist / WHEEL_RADIUS);
            let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
            if (deg < 0) deg += 360;
            const [r, g, b] = hsvToRgb(deg, sat, 1);
            const idx = (y * WHEEL_SIZE + x) * 4;
            data[idx] = r;
            data[idx + 1] = g;
            data[idx + 2] = b;
            // Anti-aliased outer edge
            const edgeAlpha = dist > WHEEL_RADIUS - 1 ? Math.max(0, WHEEL_RADIUS - dist) : 1;
            data[idx + 3] = Math.round(edgeAlpha * 255);
          }
        }
      }
      oCtx.putImageData(img, 0, 0);
      baseWheelCanvasRef.current = off;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);
    ctx.drawImage(baseWheelCanvasRef.current, 0, 0);

    // Darken smoothly according to V (brightness) with zero pixel-loop overhead
    if (hsv.v < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_RADIUS - 0.5, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = `rgba(0, 0, 0, ${(1 - hsv.v).toFixed(3)})`;
      ctx.fillRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);
      ctx.restore();
    }
  }, [isOpen, hsv.v]);

  // Close cleanly on outside pointerdown or Escape (without closing Settings modal)
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDownOutside = (e) => {
      if (
        popoverRef.current && !popoverRef.current.contains(e.target) &&
        triggerRef.current && !triggerRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDownOutside);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDownOutside);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen]);

  const applyWheelPoint = useCallback((clientX, clientY) => {
    if (!wheelCanvasRef.current) return;
    const rect = wheelCanvasRef.current.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const radius = rect.width / 2;
    const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const sat = Math.max(0, Math.min(1, dist / radius));

    setHsv(prev => {
      const next = { h: angle, s: sat, v: prev.v };
      const nextHex = hsvToHex(next.h, next.s, next.v);
      latestDraftHexRef.current = nextHex;
      setHexInput(nextHex);
      return next;
    });
  }, []);

  const handleWheelPointerDown = (e) => {
    e.preventDefault();
    isDraggingWheelRef.current = true;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
    applyWheelPoint(e.clientX, e.clientY);
  };

  const handleWheelPointerMove = (e) => {
    if (!isDraggingWheelRef.current) return;
    applyWheelPoint(e.clientX, e.clientY);
  };

  const handleWheelPointerUp = (e) => {
    if (!isDraggingWheelRef.current) return;
    isDraggingWheelRef.current = false;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
    onCommitColor(latestDraftHexRef.current);
  };

  const handleBrightnessChange = (e) => {
    const nextV = parseFloat(e.target.value);
    setHsv(prev => {
      const next = { ...prev, v: nextV };
      const nextHex = hsvToHex(next.h, next.s, next.v);
      latestDraftHexRef.current = nextHex;
      setHexInput(nextHex);
      return next;
    });
  };

  const handleBrightnessCommit = () => {
    onCommitColor(latestDraftHexRef.current);
  };

  const handleHexTextChange = (e) => {
    const raw = e.target.value;
    setHexInput(raw);
    const norm = normalizeHex(raw);
    if (norm) {
      latestDraftHexRef.current = norm;
      setHsv(hexToHsv(norm));
      onCommitColor(norm);
    }
  };

  // Compute wheel thumb position from current H/S
  const rad = (hsv.h * Math.PI) / 180;
  const thumbX = WHEEL_RADIUS + Math.cos(rad) * (hsv.s * (WHEEL_RADIUS - 3));
  const thumbY = WHEEL_RADIUS + Math.sin(rad) * (hsv.s * (WHEEL_RADIUS - 3));
  const fullBrightHex = hsvToHex(hsv.h, hsv.s, 1);
  const previewHex = hsvToHex(hsv.h, hsv.s, hsv.v);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        title={isCustomSelected ? `Custom Color (${value.toUpperCase()})` : 'Custom Color Wheel'}
        aria-label="Custom Color Wheel"
        aria-expanded={isOpen}
        style={{
          position: 'relative',
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          border: 'none',
          padding: 0,
          background: 'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: isCustomSelected
            ? '0 0 0 2px #0d0d0d, 0 0 0 4px #ffffff'
            : '0 0 0 1px rgba(255,255,255,0.22)',
          transition: 'box-shadow 0.2s ease, transform 0.15s ease'
        }}
      >
        {isCustomSelected && (
          <span
            style={{
              width: '14px',
              height: '14px',
              borderRadius: '50%',
              backgroundColor: value,
              border: '2px solid #0d0d0d',
              pointerEvents: 'none'
            }}
          />
        )}
      </button>

      {mounted && createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={popoverRef}
              role="dialog"
              aria-label="Color Wheel Picker"
              initial={{ opacity: 0, scale: 0.92, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 4 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                width: '228px',
                padding: '14px',
                borderRadius: '14px',
                background: 'rgba(14, 15, 20, 0.97)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                boxShadow: '0 22px 52px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
                zIndex: 10050,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
                willChange: 'transform, opacity',
                userSelect: 'none'
              }}
            >
              {/* Circular HSV Color Wheel */}
              <div
                style={{
                  position: 'relative',
                  width: `${WHEEL_SIZE}px`,
                  height: `${WHEEL_SIZE}px`,
                  borderRadius: '50%',
                  touchAction: 'none',
                  cursor: 'crosshair',
                  boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.14)'
                }}
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerUp}
                onPointerCancel={handleWheelPointerUp}
              >
                <canvas
                  ref={wheelCanvasRef}
                  width={WHEEL_SIZE}
                  height={WHEEL_SIZE}
                  style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%' }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: `${thumbX}px`,
                    top: `${thumbY}px`,
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    transform: 'translate(-50%, -50%)',
                    backgroundColor: previewHex,
                    border: '2px solid #ffffff',
                    boxShadow: '0 0 0 1px rgba(0,0,0,0.75), 0 2px 6px rgba(0,0,0,0.6)',
                    pointerEvents: 'none'
                  }}
                />
              </div>

              {/* Brightness Slider */}
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.01}
                  value={hsv.v}
                  aria-label="Color Brightness"
                  onChange={handleBrightnessChange}
                  onPointerUp={handleBrightnessCommit}
                  onMouseUp={handleBrightnessCommit}
                  onTouchEnd={handleBrightnessCommit}
                  onKeyUp={handleBrightnessCommit}
                  style={{
                    width: '100%',
                    height: '10px',
                    borderRadius: '999px',
                    appearance: 'none',
                    WebkitAppearance: 'none',
                    background: `linear-gradient(to right, #000000, ${fullBrightHex})`,
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    cursor: 'pointer',
                    accentColor: '#ffffff'
                  }}
                />
              </div>

              {/* Preview + Hex Input + Done */}
              <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '8px',
                    backgroundColor: previewHex,
                    border: '1px solid rgba(255, 255, 255, 0.22)',
                    flexShrink: 0
                  }}
                />
                <input
                  type="text"
                  value={hexInput}
                  onChange={handleHexTextChange}
                  maxLength={7}
                  aria-label="Hex Accent Color"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: '28px',
                    padding: '0 8px',
                    borderRadius: '7px',
                    background: '#050507',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    textTransform: 'uppercase',
                    outline: 'none'
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (previewHex !== normalizeHex(value)) {
                      onCommitColor(previewHex);
                    }
                    setIsOpen(false);
                  }}
                  style={{
                    height: '28px',
                    padding: '0 10px',
                    borderRadius: '7px',
                    background: '#ffffff',
                    color: '#000000',
                    border: 'none',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  Done
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
