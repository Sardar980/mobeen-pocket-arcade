import React from 'react';
import { CREATOR_BRANDING, PLATFORM_TITLE } from '../data/catalog';
import type { GameId } from '../types/arcade';

export function MobeenLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative shrink-0">
        <div className="absolute -inset-1 rounded-xl bg-gradient-to-tr from-cyan-400/40 via-purple-500/35 to-amber-300/40 blur-md animate-arcade-pulse" />
        <img
          src="/icons/icon-192.png"
          alt="Mobeen Pocket Arcade Emblem"
          className={`relative rounded-xl border border-cyan-400/45 shadow-lg object-cover ${
            compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-14 sm:h-14'
          }`}
        />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`font-display font-black tracking-wide bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-transparent truncate ${
              compact ? 'text-xs sm:text-sm xl:text-[15px]' : 'text-lg sm:text-2xl'
            }`}
          >
            {PLATFORM_TITLE}
          </span>
        </div>
        <p
          className={`font-mono-arcade text-cyan-300/80 uppercase truncate ${
            compact ? 'text-[8px] sm:text-[9px] tracking-wider' : 'text-[10px] sm:text-[11px] tracking-widest'
          }`}
        >
          {CREATOR_BRANDING}
        </p>
      </div>
    </div>
  );
}

export function AvatarEmblem({ avatarId, size = 'md' }: { avatarId: string; size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-20 h-20' : 'w-12 h-12';

  const palette =
    avatarId === 'avatar-pixel-knight'
      ? { bg: '#1e293b', primary: '#ffd166', secondary: '#f59e0b', accent: '#ffffff' }
      : avatarId === 'avatar-star-bot'
        ? { bg: '#052e16', primary: '#00e676', secondary: '#00f5d4', accent: '#fef08a' }
        : avatarId === 'avatar-crown-master'
          ? { bg: '#2e1065', primary: '#ffd166', secondary: '#ec4899', accent: '#00f5d4' }
          : { bg: '#0f172a', primary: '#00f5d4', secondary: '#9b5de5', accent: '#ffd166' };

  return (
    <div
      className={`${dim} rounded-xl border-2 border-cyan-400/40 overflow-hidden shrink-0 shadow-md flex items-center justify-center`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`Avatar ${avatarId}`}
    >
      <svg viewBox="0 0 32 32" className="w-full h-full p-1" shapeRendering="crispEdges">
        {avatarId === 'avatar-crown-master' ? (
          <>
            <rect x="6" y="14" width="20" height="12" fill={palette.secondary} />
            <rect x="6" y="8" width="4" height="6" fill={palette.primary} />
            <rect x="14" y="6" width="4" height="8" fill={palette.primary} />
            <rect x="22" y="8" width="4" height="6" fill={palette.primary} />
            <rect x="6" y="12" width="20" height="4" fill={palette.primary} />
            <rect x="10" y="18" width="4" height="4" fill={palette.accent} />
            <rect x="18" y="18" width="4" height="4" fill={palette.accent} />
          </>
        ) : avatarId === 'avatar-pixel-knight' ? (
          <>
            <rect x="8" y="6" width="16" height="20" fill={palette.primary} />
            <rect x="10" y="12" width="12" height="5" fill="#0f172a" />
            <rect x="12" y="14" width="3" height="2" fill={palette.accent} />
            <rect x="17" y="14" width="3" height="2" fill={palette.accent} />
            <rect x="14" y="4" width="4" height="4" fill={palette.secondary} />
          </>
        ) : avatarId === 'avatar-star-bot' ? (
          <>
            <rect x="14" y="4" width="4" height="4" fill={palette.accent} />
            <rect x="7" y="8" width="18" height="18" fill={palette.primary} />
            <rect x="10" y="12" width="12" height="6" fill="#052e16" />
            <rect x="12" y="14" width="8" height="2" fill={palette.secondary} />
            <rect x="11" y="21" width="10" height="2" fill="#052e16" />
          </>
        ) : (
          <>
            <rect x="7" y="7" width="18" height="18" fill={palette.secondary} />
            <rect x="5" y="12" width="22" height="6" fill={palette.primary} />
            <rect x="9" y="14" width="5" height="2" fill="#070912" />
            <rect x="18" y="14" width="5" height="2" fill="#070912" />
            <rect x="12" y="21" width="8" height="2" fill={palette.accent} />
          </>
        )}
      </svg>
    </div>
  );
}

export function GameArtwork({ gameId }: { gameId: GameId }) {
  switch (gameId) {
    case 'snake-classic':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full" shapeRendering="crispEdges">
          <rect width="160" height="90" fill="#8bac0f" />
          <rect x="6" y="6" width="148" height="78" fill="none" stroke="#0f380f" strokeWidth="3" />
          <rect x="28" y="42" width="10" height="10" fill="#306230" />
          <rect x="40" y="42" width="10" height="10" fill="#306230" />
          <rect x="52" y="42" width="10" height="10" fill="#306230" />
          <rect x="64" y="42" width="10" height="10" fill="#306230" />
          <rect x="64" y="30" width="10" height="10" fill="#306230" />
          <rect x="76" y="30" width="10" height="10" fill="#0f380f" />
          <rect x="82" y="32" width="2" height="2" fill="#9bbc0f" />
          <rect x="112" y="32" width="8" height="4" fill="#0f380f" />
          <rect x="114" y="30" width="4" height="8" fill="#0f380f" />
        </svg>
      );
    case 'snake-neon':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#060918" />
          <rect x="34" y="16" width="8" height="58" fill="#7c3aed" rx="2" />
          <rect x="118" y="16" width="8" height="58" fill="#7c3aed" rx="2" />
          <rect x="52" y="48" width="12" height="12" fill="#0ea5e9" rx="3" />
          <rect x="66" y="48" width="12" height="12" fill="#00f5d4" rx="3" />
          <rect x="80" y="48" width="12" height="12" fill="#00f5d4" rx="3" />
          <rect x="80" y="34" width="12" height="12" fill="#22d3ee" rx="3" />
          <circle cx="102" cy="28" r="6" fill="#ffd166" />
          <circle cx="62" cy="24" r="5" fill="#00e676" />
        </svg>
      );
    case 'space-defender':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#050816" />
          <circle cx="24" cy="18" r="1.2" fill="#fff" />
          <circle cx="136" cy="26" r="1.5" fill="#fff" />
          <circle cx="96" cy="14" r="1" fill="#fff" />
          <polygon points="56,16 104,16 114,28 100,40 60,40 46,28" fill="#ff3e8a" />
          <rect x="70" y="24" width="20" height="6" fill="#0f172a" />
          <rect x="78" y="44" width="4" height="12" fill="#00f5d4" />
          <polygon points="80,58 66,80 80,74 94,80" fill="#00f5d4" />
          <polygon points="34,26 24,14 44,14" fill="#a855f7" />
          <polygon points="126,26 116,14 136,14" fill="#a855f7" />
        </svg>
      );
    case 'brick-breaker':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#080b19" />
          <rect x="14" y="12" width="28" height="10" rx="2" fill="#ff3e8a" />
          <rect x="46" y="12" width="28" height="10" rx="2" fill="#ffd166" />
          <rect x="78" y="12" width="28" height="10" rx="2" fill="#00f5d4" />
          <rect x="110" y="12" width="36" height="10" rx="2" fill="#a855f7" />
          <rect x="26" y="26" width="30" height="10" rx="2" fill="#00e676" />
          <rect x="64" y="26" width="30" height="10" rx="2" fill="#fb7185" />
          <rect x="102" y="26" width="30" height="10" rx="2" fill="#38bdf8" />
          <circle cx="88" cy="54" r="5" fill="#ffffff" />
          <rect x="54" y="74" width="52" height="8" rx="4" fill="#00f5d4" />
        </svg>
      );
    case 'pong-duel':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#060916" />
          <line x1="80" y1="6" x2="80" y2="84" stroke="#334155" strokeDasharray="5 5" strokeWidth="2" />
          <circle cx="80" cy="45" r="16" fill="none" stroke="#1e293b" strokeWidth="2" />
          <rect x="16" y="24" width="8" height="34" rx="3" fill="#00f5d4" />
          <rect x="136" y="34" width="8" height="34" rx="3" fill="#a855f7" />
          <circle cx="94" cy="36" r="5.5" fill="#ffd166" />
        </svg>
      );
    case 'road-rush':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#120b24" />
          <rect x="28" y="0" width="104" height="90" fill="#141a30" />
          <rect x="25" y="0" width="3" height="90" fill="#00f5d4" />
          <rect x="132" y="0" width="3" height="90" fill="#00f5d4" />
          <line x1="62" y1="0" x2="62" y2="90" stroke="#a855f7" strokeDasharray="8 8" strokeWidth="2" />
          <line x1="98" y1="0" x2="98" y2="90" stroke="#a855f7" strokeDasharray="8 8" strokeWidth="2" />
          <rect x="38" y="14" width="16" height="24" rx="4" fill="#38bdf8" />
          <circle cx="80" cy="24" r="6" fill="#ffd166" />
          <rect x="71" y="52" width="18" height="28" rx="5" fill="#ff3e8a" />
          <rect x="78" y="54" width="4" height="24" fill="#ffd166" />
        </svg>
      );
    case 'maze-escape':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#060c1a" />
          <path
            d="M16 12 H144 V78 H16 Z M16 34 H84 M48 12 V56 M108 34 V78 M76 56 H130"
            fill="none"
            stroke="#1e3a5f"
            strokeWidth="6"
          />
          <circle cx="32" cy="23" r="6" fill="#00f5d4" />
          <circle cx="64" cy="46" r="5" fill="#ffd166" />
          <circle cx="126" cy="66" r="6" fill="#00e676" />
          <circle cx="94" cy="23" r="5" fill="#ff3e8a" />
        </svg>
      );
    case 'memory-master':
      return (
        <svg viewBox="0 0 160 90" className="w-full h-full">
          <rect width="160" height="90" fill="#0b0818" />
          <rect x="20" y="14" width="26" height="28" rx="5" fill="#1e293b" stroke="#00f5d4" strokeWidth="2" />
          <rect x="52" y="14" width="26" height="28" rx="5" fill="#1e293b" stroke="#ec4899" strokeWidth="2" />
          <rect x="84" y="14" width="26" height="28" rx="5" fill="#1e293b" stroke="#334155" strokeWidth="2" />
          <rect x="116" y="14" width="26" height="28" rx="5" fill="#1e293b" stroke="#00f5d4" strokeWidth="2" />
          <rect x="20" y="48" width="26" height="28" rx="5" fill="#1e293b" stroke="#334155" strokeWidth="2" />
          <rect x="52" y="48" width="26" height="28" rx="5" fill="#1e293b" stroke="#00e676" strokeWidth="2" />
          <rect x="84" y="48" width="26" height="28" rx="5" fill="#1e293b" stroke="#ec4899" strokeWidth="2" />
          <rect x="116" y="48" width="26" height="28" rx="5" fill="#1e293b" stroke="#00e676" strokeWidth="2" />
          <circle cx="33" cy="28" r="6" fill="#00f5d4" />
          <circle cx="129" cy="28" r="6" fill="#00f5d4" />
          <polygon points="65,56 71,68 59,68" fill="#00e676" />
          <polygon points="129,56 135,68 123,68" fill="#00e676" />
        </svg>
      );
  }
}

export function BootLoadingScreen({ onDone }: { onDone: () => void }) {
  React.useEffect(() => {
    const t = window.setTimeout(onDone, 780);
    return () => window.clearTimeout(t);
  }, [onDone]);

  return (
    <div className="fixed inset-0 z-50 bg-[#070912] flex flex-col items-center justify-center p-6 text-center">
      <div className="relative mb-6">
        <div className="absolute -inset-4 rounded-3xl bg-gradient-to-tr from-cyan-400/35 via-purple-500/35 to-amber-400/35 blur-2xl animate-pulse" />
        <img
          src="/icons/icon-192.png"
          alt="Mobeen Pocket Arcade"
          className="relative w-24 h-24 rounded-2xl border-2 border-cyan-400/60 shadow-2xl"
        />
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-black tracking-widest bg-gradient-to-r from-cyan-300 via-white to-amber-300 bg-clip-text text-transparent mb-2">
        {PLATFORM_TITLE}
      </h1>
      <p className="font-mono-arcade text-[11px] tracking-widest text-cyan-300/80 mb-6">
        {CREATOR_BRANDING}
      </p>
      <div className="w-56 h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700 mb-3">
        <div className="h-full bg-gradient-to-r from-cyan-400 via-purple-500 to-emerald-400 animate-pulse w-full" />
      </div>
      <button
        type="button"
        onClick={onDone}
        className="text-xs text-slate-400 hover:text-cyan-300 cursor-pointer transition"
      >
        Initializing 8 Arcade Cabinets… (Tap to enter)
      </button>
    </div>
  );
}
