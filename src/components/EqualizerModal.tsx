import React, {useCallback, useEffect, useRef} from 'react';
import {RotateCcw, ShieldCheck, SlidersHorizontal, X} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {triggerHaptic} from '../utils/haptics';
import {EQ_BAND_SPECS, EQ_PRESET_LIST} from '../utils/eqPresets';

const MIN_DB = -12;
const MAX_DB = 12;
const STEP_DB = 0.5;

function clampDb(value: number, min = MIN_DB, max = MAX_DB): number {
  const stepped = Math.round(value / STEP_DB) * STEP_DB;
  return Math.max(min, Math.min(max, Number(stepped.toFixed(1))));
}

function formatDb(value: number): string {
  const rounded = Number(value.toFixed(1));
  if (rounded > 0) return `+${rounded.toFixed(1)}`;
  if (rounded < 0) return rounded.toFixed(1);
  return '0.0';
}

function buildCurvePath(
  bands: [number, number, number, number, number],
  width: number,
  height: number
): {strokePath: string; areaPath: string; points: {x: number; y: number}[]} {
  const padX = 24;
  const padY = 14;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const midY = padY + usableH / 2;

  const points = bands.map((db, idx) => {
    const x = padX + (usableW * idx) / (bands.length - 1);
    const normalized = Math.max(-1, Math.min(1, db / MAX_DB));
    const y = midY - normalized * (usableH / 2);
    return {x, y};
  });

  if (points.length === 0) {
    return {strokePath: '', areaPath: '', points: []};
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const last = points[points.length - 1];
  const first = points[0];
  const areaPath = `${d} L ${last.x.toFixed(1)} ${midY.toFixed(1)} L ${first.x.toFixed(1)} ${midY.toFixed(1)} Z`;

  return {strokePath: d, areaPath, points};
}

interface BandFaderProps {
  label: string;
  shortLabel: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
}

const BandFader: React.FC<BandFaderProps> = ({
  label,
  shortLabel,
  value,
  disabled,
  onChange,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lastValueRef = useRef(value);

  useEffect(() => {
    lastValueRef.current = value;
  }, [value]);

  const updateFromClientY = useCallback(
    (clientY: number) => {
      const el = trackRef.current;
      if (!el || disabled) return;
      const rect = el.getBoundingClientRect();
      const ratio = 1 - (clientY - rect.top) / Math.max(1, rect.height);
      const raw = MIN_DB + Math.max(0, Math.min(1, ratio)) * (MAX_DB - MIN_DB);
      const next = clampDb(raw);
      if (next !== lastValueRef.current) {
        lastValueRef.current = next;
        onChange(next);
      }
    },
    [disabled, onChange]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerHaptic('selection');
    updateFromClientY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientY(e.clientY);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    let delta = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = STEP_DB;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -STEP_DB;
    else if (e.key === 'PageUp') delta = 2;
    else if (e.key === 'PageDown') delta = -2;
    else if (e.key === 'Home') {
      e.preventDefault();
      onChange(0);
      return;
    } else return;

    e.preventDefault();
    onChange(clampDb(value + delta));
  };

  const pct = ((value - MIN_DB) / (MAX_DB - MIN_DB)) * 100;
  const zeroPct = 50;
  const fillBottom = Math.min(pct, zeroPct);
  const fillHeight = Math.abs(pct - zeroPct);

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <span
        className={`text-[11px] font-mono tabular-nums transition-colors ${
          disabled
            ? 'text-zinc-400 dark:text-zinc-600'
            : value !== 0
              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
              : 'text-zinc-500 dark:text-zinc-400'
        }`}
      >
        {formatDb(value)}
      </span>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${label} gain in decibels`}
        aria-valuemin={MIN_DB}
        aria-valuemax={MAX_DB}
        aria-valuenow={value}
        aria-valuetext={`${formatDb(value)} dB`}
        aria-disabled={disabled}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onDoubleClick={() => {
          if (!disabled) {
            triggerHaptic('selection');
            onChange(0);
          }
        }}
        onKeyDown={handleKeyDown}
        className={`relative w-11 h-40 flex items-center justify-center touch-none rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
          disabled ? 'cursor-not-allowed opacity-45' : 'cursor-ns-resize'
        }`}
      >
        {/* Rail */}
        <div className="relative w-1.5 h-32 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-visible">
          {/* 0 dB center notch */}
          <span className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-3.5 h-[1px] bg-zinc-400/70 dark:bg-zinc-600" />

          {/* Active gain bar from 0 dB */}
          <div
            className={`absolute left-0 right-0 rounded-full transition-colors ${
              disabled ? 'bg-zinc-400 dark:bg-zinc-600' : 'bg-emerald-500'
            }`}
            style={{
              bottom: `${fillBottom}%`,
              height: `${fillHeight}%`,
            }}
          />

          {/* Thumb */}
          <div
            className={`absolute left-1/2 -translate-x-1/2 translate-y-1/2 w-5 h-5 rounded-full border-2 shadow-md transition-transform ${
              disabled
                ? 'bg-zinc-400 border-zinc-200 dark:bg-zinc-600 dark:border-zinc-800'
                : 'bg-emerald-500 border-white dark:border-zinc-900'
            }`}
            style={{bottom: `${pct}%`}}
          />
        </div>
      </div>

      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
        {shortLabel}
      </span>
    </div>
  );
};

export const EqualizerControls: React.FC = () => {
  const {
    preferences,
    isPlaying,
    updatePreferences,
    setEqPreset,
    setEqBand,
    resetEqualizer,
    getAnalyserNode,
  } = usePlayer();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const drawFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || 320;
      const height = canvas.clientHeight || 112;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const analyser = isPlaying ? getAnalyserNode() : null;
      if (!analyser || prefersReduced) {
        return;
      }

      if (!freqDataRef.current || freqDataRef.current.length !== analyser.frequencyBinCount) {
        freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
      }

      analyser.getByteFrequencyData(freqDataRef.current);
      const bins = freqDataRef.current;
      const barCount = 28;
      const step = Math.max(1, Math.floor((bins.length * 0.72) / barCount));
      const padX = 20;
      const usableW = width - padX * 2;
      const gap = 3;
      const barW = Math.max(2, (usableW - gap * (barCount - 1)) / barCount);

      ctx.fillStyle = preferences.eqEnabled
        ? 'rgba(16, 185, 129, 0.22)'
        : 'rgba(161, 161, 170, 0.16)';

      for (let i = 0; i < barCount; i++) {
        const val = bins[Math.min(bins.length - 1, i * step)] / 255;
        const barH = Math.max(2, val * (height - 20));
        const x = padX + i * (barW + gap);
        const y = height - barH;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    drawFrame();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [getAnalyserNode, isPlaying, preferences.eqEnabled]);

  const effectiveBands: [number, number, number, number, number] = preferences.eqEnabled
    ? preferences.eqBands
    : [0, 0, 0, 0, 0];
  const {strokePath, areaPath, points} = buildCurvePath(effectiveBands, 360, 120);

  return (
    <div className="space-y-5">
      {/* Header Controls: Bypass & Reset */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={preferences.eqEnabled}
            onClick={() => {
              triggerHaptic('selection');
              updatePreferences({eqEnabled: !preferences.eqEnabled});
            }}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              preferences.eqEnabled
                ? 'bg-emerald-600'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
            aria-label="Toggle Equalizer"
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                preferences.eqEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
          <div>
            <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {preferences.eqEnabled ? '5-Band Graphic EQ' : 'EQ Bypassed'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {preferences.eqPreset === 'custom'
                ? 'Custom Curve'
                : `${
                    EQ_PRESET_LIST.find((p) => p.id === preferences.eqPreset)?.label ??
                    'Flat'
                  } Preset`}{' '}
              · Double-tap a band to zero
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetEqualizer}
          className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 transition-colors shrink-0"
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
      </div>

      {/* Live Spectrum + Frequency Response Curve */}
      <div className="relative h-32 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />
        <svg
          viewBox="0 0 360 120"
          preserveAspectRatio="none"
          className="relative w-full h-full block"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={preferences.eqEnabled ? '#10b981' : '#71717a'}
                stopOpacity="0.28"
              />
              <stop
                offset="100%"
                stopColor={preferences.eqEnabled ? '#10b981' : '#71717a'}
                stopOpacity="0.02"
              />
            </linearGradient>
          </defs>

          {/* Reference db lines */}
          <line
            x1="16"
            y1="14"
            x2="344"
            y2="14"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeDasharray="3 4"
          />
          <line
            x1="16"
            y1="60"
            x2="344"
            y2="60"
            stroke="currentColor"
            strokeOpacity="0.16"
          />
          <line
            x1="16"
            y1="106"
            x2="344"
            y2="106"
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeDasharray="3 4"
          />

          <path d={areaPath} fill="url(#eqCurveFill)" />
          <path
            d={strokePath}
            fill="none"
            stroke={preferences.eqEnabled ? '#10b981' : '#71717a'}
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {points.map((pt, i) => (
            <circle
              key={EQ_BAND_SPECS[i].frequency}
              cx={pt.x}
              cy={pt.y}
              r="4"
              className="fill-white dark:fill-zinc-900"
              stroke={preferences.eqEnabled ? '#10b981' : '#71717a'}
              strokeWidth="2"
            />
          ))}
        </svg>

        <div className="absolute left-2.5 top-1.5 bottom-1.5 flex flex-col justify-between text-[10px] font-mono text-zinc-400 dark:text-zinc-500 pointer-events-none tabular-nums">
          <span>+12</span>
          <span>0 dB</span>
          <span>-12</span>
        </div>
      </div>

      {/* Preset Selector Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {EQ_PRESET_LIST.map((preset) => {
          const active = preferences.eqPreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setEqPreset(preset.id)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'bg-zinc-100 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        {preferences.eqPreset === 'custom' && (
          <span className="min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center">
            Custom
          </span>
        )}
      </div>

      {/* 5 Vertical Graphic Band Faders */}
      <div className="grid grid-cols-5 gap-1 sm:gap-3 pt-1">
        {EQ_BAND_SPECS.map((spec) => (
          <BandFader
            key={spec.frequency}
            label={spec.label}
            shortLabel={spec.shortLabel}
            value={preferences.eqBands[spec.index] ?? 0}
            disabled={!preferences.eqEnabled}
            onChange={(val) => setEqBand(spec.index, val)}
          />
        ))}
      </div>

      {/* Preamp & Dynamics Limiter */}
      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Preamp Gain
            </span>
            <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              {formatDb(preferences.eqPreamp)} dB
            </span>
          </div>
          <input
            type="range"
            min={-6}
            max={6}
            step={0.5}
            disabled={!preferences.eqEnabled}
            value={preferences.eqPreamp}
            onChange={(e) =>
              updatePreferences({eqPreamp: Number(e.target.value)})
            }
            className="w-full sonance-slider disabled:opacity-45"
            aria-label="Preamp gain in decibels"
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck
              size={18}
              className={
                preferences.eqLimiter
                  ? 'text-emerald-600 dark:text-emerald-400 shrink-0'
                  : 'text-zinc-400 shrink-0'
              }
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Dynamics Limiter
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                Soft-clips peaks to protect clarity on boosted frequencies
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={preferences.eqLimiter}
            onClick={() => {
              triggerHaptic('selection');
              updatePreferences({eqLimiter: !preferences.eqLimiter});
            }}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
              preferences.eqLimiter
                ? 'bg-emerald-600'
                : 'bg-zinc-300 dark:bg-zinc-700'
            }`}
            aria-label="Toggle dynamics limiter"
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                preferences.eqLimiter ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

export const EqualizerModal: React.FC = () => {
  const {equalizerOpen, setEqualizerOpen} = usePlayer();

  useEffect(() => {
    if (!equalizerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEqualizerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [equalizerOpen, setEqualizerOpen]);

  if (!equalizerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => setEqualizerOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Studio Equalizer"
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 pb-safe shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="text-base font-display font-bold text-zinc-900 dark:text-zinc-100">
                Studio Equalizer
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Real-time Web Audio shaping synced across devices
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEqualizerOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Close equalizer"
          >
            <X size={20} />
          </button>
        </div>

        <EqualizerControls />
      </div>
    </div>
  );
};
