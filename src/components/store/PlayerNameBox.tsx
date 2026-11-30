import React from 'react';
import {AlertCircle, CheckCircle2, Loader2, ShieldAlert, ShieldCheck} from 'lucide-react';

interface PlayerNameBoxProps {
  status: 'idle' | 'checking' | 'verified' | 'fallback' | 'invalid';
  playerName?: string;
  region?: string;
  message?: string;
}

export function PlayerNameBox({
  status,
  playerName,
  region,
  message,
}: PlayerNameBoxProps) {
  if (status === 'idle') return null;

  if (status === 'checking') {
    return (
      <div className="mt-2.5 relative overflow-hidden rounded-2xl border border-cyan-300/60 dark:border-cyan-500/35 border-b-[3px] border-b-cyan-400/70 dark:border-b-cyan-600/50 bg-white/75 dark:bg-slate-900/70 backdrop-blur-md px-4 py-2.5 shadow-[0_10px_24px_-8px_rgba(6,182,212,0.28),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_12px_26px_-8px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)] flex items-center justify-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        <span>প্লেয়ারের নাম চেক করা হচ্ছে...</span>
      </div>
    );
  }

  if (status === 'verified' && playerName) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="mt-3 relative group isolate overflow-hidden rounded-2xl border border-white/45 dark:border-emerald-300/30 border-b-[4px] border-b-teal-950/70 dark:border-b-emerald-500/55 bg-gradient-to-br from-slate-900/90 via-teal-900/88 to-emerald-800/90 dark:from-slate-950/92 dark:via-teal-950/88 dark:to-emerald-900/88 backdrop-blur-xl px-4 py-3 shadow-[0_16px_32px_-10px_rgba(15,23,42,0.55),0_8px_18px_-6px_rgba(16,185,129,0.42),inset_0_1.5px_0_rgba(255,255,255,0.48),inset_0_-3px_8px_rgba(2,6,23,0.55)] dark:shadow-[0_18px_36px_-10px_rgba(0,0,0,0.82),0_8px_20px_-6px_rgba(16,185,129,0.28),inset_0_1.5px_0_rgba(255,255,255,0.26),inset_0_-3px_8px_rgba(0,0,0,0.65)] transition-transform duration-200 hover:-translate-y-0.5">
        {/* Glass ambient glow blooms behind frosted surface */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-8 -top-10 h-28 w-28 rounded-full bg-emerald-400/35 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -bottom-10 h-28 w-28 rounded-full bg-cyan-400/30 blur-2xl"
        />

        {/* Top glass specular highlight & diagonal reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/22 via-white/6 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/4 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/10 to-transparent"
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          {/* 3D Frosted Icon Tile */}
          <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-md border border-white/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_6px_12px_-3px_rgba(2,6,23,0.45)] flex items-center justify-center shrink-0 text-emerald-300">
            <ShieldCheck className="w-5 h-5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]" />
          </div>

          {/* Centered Player IGN Plate */}
          <div className="min-w-0 flex-1 text-center">
            <span className="block text-[10px] font-semibold tracking-wider text-emerald-200/90 uppercase">
              In-Game Name
            </span>
            <p className="mt-0.5 text-sm sm:text-base font-extrabold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(2,6,23,0.85)] break-all leading-snug">
              {playerName}
            </p>
          </div>

          {/* Right Symmetric Verified / Region Frosted Tile */}
          <div className="shrink-0 flex items-center justify-end min-w-[2.25rem]">
            {region ? (
              <span className="px-2.5 py-1 rounded-lg bg-black/25 backdrop-blur-md border border-white/25 text-[11px] font-mono font-bold text-emerald-100 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]">
                {region}
              </span>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-emerald-400/15 backdrop-blur-md border border-emerald-300/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_4px_10px_-2px_rgba(2,6,23,0.35)] flex items-center justify-center text-emerald-200">
                <CheckCircle2 className="w-4 h-4 drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)]" />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (status === 'fallback' && message) {
    return (
      <div className="mt-2.5 rounded-2xl border border-amber-300/75 dark:border-amber-600/45 border-b-[3px] border-b-amber-400/80 dark:border-b-amber-700/60 bg-amber-50/85 dark:bg-amber-950/45 backdrop-blur-md px-3.5 py-2.5 shadow-[0_10px_22px_-8px_rgba(217,119,6,0.22),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center gap-2 text-[11px] sm:text-xs font-medium text-amber-800 dark:text-amber-300">
        <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{message}</span>
      </div>
    );
  }

  if (status === 'invalid' && message) {
    return (
      <div className="mt-2.5 rounded-2xl border border-rose-300/80 dark:border-rose-600/50 border-b-[3px] border-b-rose-400/80 dark:border-b-rose-700/60 bg-rose-50/85 dark:bg-rose-950/45 backdrop-blur-md px-3.5 py-2.5 shadow-[0_10px_22px_-8px_rgba(225,29,72,0.22),inset_0_1px_0_rgba(255,255,255,0.7)] dark:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)] flex items-center gap-2 text-[11px] sm:text-xs font-semibold text-rose-700 dark:text-rose-300">
        <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
        <span>{message}</span>
      </div>
    );
  }

  return null;
}
