import React, {useState} from 'react';
import {Moon, Timer, X} from 'lucide-react';
import {usePlayer} from '../context/PlayerContext';
import {formatTime} from '../utils/formatTime';

interface SleepTimerModalProps {
  open: boolean;
  onClose: () => void;
}

const PRESETS = [5, 15, 30, 45, 60];

export const SleepTimerModal: React.FC<SleepTimerModalProps> = ({open, onClose}) => {
  const {sleepTimer, startSleepTimer, cancelSleepTimer} = usePlayer();
  const [customMinutes, setCustomMinutes] = useState(20);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 pb-8 sm:pb-6 shadow-2xl space-y-5">
        <div className="w-10 h-1.5 bg-zinc-300 dark:bg-zinc-700 rounded-full mx-auto sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Moon size={20} className="text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Sleep Timer
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            aria-label="Close sleep timer"
          >
            <X size={20} />
          </button>
        </div>

        {sleepTimer.active && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Active Timer · Gentle 10s fade-out
              </p>
              <p className="text-2xl font-mono font-semibold text-zinc-900 dark:text-zinc-100 mt-1 tabular-nums">
                {sleepTimer.mode === 'end-of-track'
                  ? 'End of Track'
                  : formatTime(sleepTimer.remainingSeconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                cancelSleepTimer();
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium shrink-0"
            >
              Turn Off
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5">
          {PRESETS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => {
                startSleepTimer('minutes', mins);
                onClose();
              }}
              className="min-h-[48px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-emerald-500 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors tabular-nums"
            >
              {mins} min
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              startSleepTimer('end-of-track');
              onClose();
            }}
            className="min-h-[48px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 hover:border-emerald-500 text-sm font-medium text-zinc-900 dark:text-zinc-100 transition-colors"
          >
            End of Track
          </button>
        </div>

        <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-zinc-600 dark:text-zinc-400">Custom duration</span>
            <span className="font-mono font-medium text-zinc-900 dark:text-zinc-100 tabular-nums">
              {customMinutes} min
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={120}
            value={customMinutes}
            onChange={(e) => setCustomMinutes(Number(e.target.value))}
            className="w-full sonance-slider"
            aria-label="Custom sleep timer minutes"
          />
          <button
            type="button"
            onClick={() => {
              startSleepTimer('minutes', customMinutes);
              onClose();
            }}
            className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <Timer size={18} />
            <span>Start {customMinutes}-Minute Sleep Timer</span>
          </button>
        </div>
      </div>
    </div>
  );
};
