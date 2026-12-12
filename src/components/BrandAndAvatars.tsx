import React, { useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import cyberKnightImg from '/src/assets/images/avatar_cyber_knight_1797065670112.jpg';
import starMageImg from '/src/assets/images/avatar_star_mage_1797065669862.jpg';
import desertFalconImg from '/src/assets/images/avatar_desert_falcon_1797065667409.jpg';
import neonFoxImg from '/src/assets/images/avatar_neon_fox_1797065667755.jpg';
import bgNebulaImg from '/src/assets/images/playzone_bg_nebula_1797069665765.jpg';
import bgOasisImg from '/src/assets/images/playzone_bg_oasis_1797069668340.jpg';
import bgCyberImg from '/src/assets/images/playzone_bg_cyber_1797069665661.jpg';

export const IMAGE_AVATARS: Record<string, string> = {
  av_cyber_knight: cyberKnightImg,
  av_star_mage: starMageImg,
  av_desert_falcon: desertFalconImg,
  av_neon_fox: neonFoxImg,
};

export const PROFILE_BACKGROUNDS: Record<string, string | null> = {
  bg_default: null,
  bg_nebula: bgNebulaImg,
  bg_oasis: bgOasisImg,
  bg_cyber: bgCyberImg,
};

export const ENTRANCE_STYLES: Record<
  string,
  { badgeCls: string; icon: string }
> = {
  ent_none: {
    badgeCls: 'border-white/10 bg-[#090B14] text-slate-300',
    icon: '✨',
  },
  ent_royal_banner: {
    badgeCls: 'border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-violet-600/20 text-amber-200',
    icon: '👑',
  },
  ent_lightning: {
    badgeCls: 'border-cyan-400/50 bg-gradient-to-r from-blue-600/25 via-cyan-500/20 to-indigo-600/25 text-cyan-200',
    icon: '⚡',
  },
  ent_golden_comet: {
    badgeCls: 'border-rose-400/50 bg-gradient-to-r from-amber-500/25 via-rose-500/20 to-violet-600/25 text-amber-100',
    icon: '☄️',
  },
};

export function PlayZoneLogo({ size = 34 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="pzGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#pzGrad)" />
        <rect x="4" y="4" width="32" height="32" rx="8" fill="#0B0F1E" fillOpacity="0.88" />
        <path
          d="M15 12.5C15 11.67 15.92 11.17 16.62 11.62L28.12 19.12C28.76 19.53 28.76 20.47 28.12 20.88L16.62 28.38C15.92 28.83 15 28.33 15 27.5V12.5Z"
          fill="url(#pzGrad)"
        />
        <circle cx="11.5" cy="20" r="2" fill="#60A5FA" />
      </svg>
      <span className="text-xl font-extrabold tracking-tight text-white">
        Play<span className="text-violet-400">Zone</span>
      </span>
    </div>
  );
}

function SvgAvatar({ avatarId }: { avatarId: string }) {
  if (avatarId === 'av_pharaoh_gold') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#1A1208" />
        <path d="M16 48L22 18L32 10L42 18L48 48Z" fill="#B45309" stroke="#FBBF24" strokeWidth="2.5" />
        <circle cx="32" cy="30" r="10" fill="#FDE68A" />
        <path d="M27 17L32 11L37 17" stroke="#F59E0B" strokeWidth="3" fill="none" />
        <circle cx="28.5" cy="29" r="1.8" fill="#1E293B" />
        <circle cx="35.5" cy="29" r="1.8" fill="#1E293B" />
      </svg>
    );
  }
  if (avatarId === 'av_cyber_samurai') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#091020" />
        <path d="M16 24L32 12L48 24L44 48H20Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="2.5" />
        <path d="M20 29H44" stroke="#F43F5E" strokeWidth="4" strokeLinecap="round" />
        <path d="M24 16L32 8L40 16" stroke="#FBBF24" strokeWidth="2.5" fill="none" />
      </svg>
    );
  }
  if (avatarId === 'av_lunar_queen') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#170E2E" />
        <circle cx="32" cy="33" r="14" fill="#DDD6FE" />
        <path d="M24 18C26 12 38 12 40 18L32 22Z" fill="#C084FC" stroke="#FDE047" strokeWidth="1.5" />
        <circle cx="27" cy="32" r="2" fill="#312E81" />
        <circle cx="37" cy="32" r="2" fill="#312E81" />
        <path d="M28 38C30 40 34 40 36 38" stroke="#6D28D9" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (avatarId === 'av_atlas') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#131A33" />
        <circle cx="32" cy="32" r="22" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="2.5" />
        <path d="M22 36L32 16L42 36L32 31L22 36Z" fill="#93C5FD" />
        <circle cx="32" cy="43" r="4" fill="#A78BFA" />
      </svg>
    );
  }
  if (avatarId === 'av_prism') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#0F172A" />
        <polygon points="32,10 52,46 12,46" fill="#2563EB" stroke="#93C5FD" strokeWidth="2" />
        <polygon points="32,18 44,42 20,42" fill="#7C3AED" fillOpacity="0.85" />
      </svg>
    );
  }
  if (avatarId === 'av_obsidian') {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#090B14" />
        <path d="M32 10L50 20V35C50 45 41 52 32 55C23 52 14 45 14 35V20L32 10Z" fill="#1E1B4B" stroke="#8B5CF6" strokeWidth="2.5" />
        <circle cx="26" cy="30" r="3" fill="#60A5FA" />
        <circle cx="38" cy="30" r="3" fill="#60A5FA" />
      </svg>
    );
  }
  // Default av_nova
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
      <rect width="64" height="64" fill="#151832" />
      <circle cx="32" cy="25" r="11" fill="#7C3AED" />
      <path d="M14 54C14 43 22 37 32 37C42 37 50 43 50 54" fill="#3B82F6" />
      <circle cx="32" cy="25" r="5" fill="#DDD6FE" />
    </svg>
  );
}

const FRAME_CLASSES: Record<string, string> = {
  fr_none: 'ring-1 ring-white/15',
  fr_violet: 'ring-2 ring-violet-500 shadow-[0_0_16px_rgba(139,92,246,0.45)]',
  fr_cobalt: 'ring-2 ring-blue-400 shadow-[0_0_16px_rgba(59,130,246,0.45)]',
  fr_royal_gold: 'ring-2 ring-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.5)]',
  fr_emerald_crown: 'ring-2 ring-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.5)]',
  fr_champion_flame: 'ring-2 ring-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.6)]',
};

export function PlayerAvatar({
  avatarId,
  frameId = 'fr_none',
  size = 44,
  alt = 'Player avatar',
  isOnline,
}: {
  avatarId: string;
  frameId?: string;
  size?: number;
  alt?: string;
  isOnline?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const imageSrc = IMAGE_AVATARS[avatarId];
  const ringClass = FRAME_CLASSES[frameId] || FRAME_CLASSES.fr_none;

  return (
    <div
      className={`relative rounded-full overflow-visible shrink-0`}
      style={{ width: size, height: size }}
    >
      <div className={`w-full h-full rounded-full overflow-hidden bg-[#121629] ${ringClass}`}>
        {imageSrc && !imgError ? (
          <img
            src={imageSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-violet-950 to-slate-900">
            {imageSrc ? <Gamepad2 className="w-1/2 h-1/2 text-violet-300" /> : <SvgAvatar avatarId={avatarId} />}
          </div>
        )}
      </div>
      {isOnline === true && (
        <span
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#090B14]"
          title="Online"
        />
      )}
    </div>
  );
}
