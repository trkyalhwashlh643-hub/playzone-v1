import React from 'react';
import {
  Award,
  Crown,
  Flame,
  Medal,
  Shield,
  Sparkles,
  Star,
  Sword,
  Trophy,
  Zap,
} from 'lucide-react';
import type { ClanColor, ClanEmblemId, Language, RankTier } from '../../shared/types';
import type { CountryOption } from '../../server/gameData';
import { translateMedalKey, translateRankTier } from '../i18n';

export const CLAN_COLOR_STYLES: Record<
  ClanColor,
  { bg: string; border: string; text: string; glow: string; swatch: string }
> = {
  violet: {
    bg: 'bg-violet-600/20',
    border: 'border-violet-500/45',
    text: 'text-violet-300',
    glow: 'from-violet-600/35 to-indigo-600/20',
    swatch: '#7C3AED',
  },
  blue: {
    bg: 'bg-blue-600/20',
    border: 'border-blue-500/45',
    text: 'text-blue-300',
    glow: 'from-blue-600/35 to-cyan-600/20',
    swatch: '#2563EB',
  },
  emerald: {
    bg: 'bg-emerald-600/20',
    border: 'border-emerald-500/45',
    text: 'text-emerald-300',
    glow: 'from-emerald-600/35 to-teal-600/20',
    swatch: '#059669',
  },
  amber: {
    bg: 'bg-amber-500/20',
    border: 'border-amber-500/45',
    text: 'text-amber-300',
    glow: 'from-amber-500/35 to-orange-600/20',
    swatch: '#D97706',
  },
  rose: {
    bg: 'bg-rose-600/20',
    border: 'border-rose-500/45',
    text: 'text-rose-300',
    glow: 'from-rose-600/35 to-pink-600/20',
    swatch: '#E11D48',
  },
  cyan: {
    bg: 'bg-cyan-500/20',
    border: 'border-cyan-500/45',
    text: 'text-cyan-300',
    glow: 'from-cyan-500/35 to-blue-600/20',
    swatch: '#0891B2',
  },
};

function EmblemIcon({
  emblemId,
  className,
  size,
}: {
  emblemId: ClanEmblemId;
  className?: string;
  size: number;
}) {
  const style = { width: size, height: size };
  switch (emblemId) {
    case 'dragon':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={style} className={className}>
          <path d="M5 17c2-4 5-6 9-6 2 0 4-1 5-3-1-2-3-3-6-3-2 0-3 1-4 2L6 5l1 4c-2 2-3 5-2 8Z" />
          <path d="M9 17c1 1.5 3 2 5 2 3 0 5-1.5 6-4" />
        </svg>
      );
    case 'phoenix':
      return <Flame style={style} className={className} />;
    case 'shield':
      return <Shield style={style} className={className} />;
    case 'crown':
      return <Crown style={style} className={className} />;
    case 'sword':
      return <Sword style={style} className={className} />;
    case 'wolf':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" style={style} className={className}>
          <path d="M4 5l4 4h8l4-4-1 8-7 7-7-7-1-8Z" />
          <path d="M9.5 12h.01M14.5 12h.01" />
        </svg>
      );
    case 'star':
      return <Star style={style} className={className} />;
    case 'bolt':
      return <Zap style={style} className={className} />;
  }
}

export function ClanEmblemBadge({
  emblemId,
  color,
  size = 44,
}: {
  emblemId: ClanEmblemId;
  color: ClanColor;
  size?: number;
}) {
  const palette = CLAN_COLOR_STYLES[color] || CLAN_COLOR_STYLES.violet;
  const iconSize = Math.max(16, Math.round(size * 0.52));
  return (
    <div
      style={{ width: size, height: size }}
      className={`rounded-2xl border ${palette.bg} ${palette.border} ${palette.text} flex items-center justify-center shrink-0`}
    >
      <EmblemIcon emblemId={emblemId} size={iconSize} className="shrink-0" />
    </div>
  );
}

export function RankTierText({
  tier,
  lang,
  points,
}: {
  tier: RankTier;
  lang: Language;
  points?: number;
}) {
  const colorMap: Record<RankTier, string> = {
    bronze: 'text-amber-600',
    silver: 'text-slate-300',
    gold: 'text-amber-400',
    platinum: 'text-cyan-300',
    diamond: 'text-sky-400',
    master: 'text-fuchsia-400',
    grandmaster: 'text-violet-300',
    champion: 'text-rose-400',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 font-bold ${colorMap[tier] || 'text-slate-300'}`}>
      <Sparkles className="w-3.5 h-3.5 shrink-0" />
      <span>{translateRankTier(tier, lang)}</span>
      {typeof points === 'number' && (
        <span className="font-mono-nums text-slate-300">({points.toLocaleString()})</span>
      )}
    </span>
  );
}

export function MedalItem({ medalKey, lang }: { medalKey: string; lang: Language }) {
  const isGold = medalKey === 'gold' || medalKey === 'global_champion' || medalKey === 'war_champion';
  const isSilver = medalKey === 'silver' || medalKey === 'rank_diamond';
  const colorClass = isGold
    ? 'text-amber-400'
    : isSilver
    ? 'text-sky-300'
    : medalKey === 'bronze'
    ? 'text-amber-600'
    : 'text-violet-300';

  const Icon =
    medalKey === 'global_champion' || medalKey === 'war_victor'
      ? Trophy
      : medalKey === 'gold' || medalKey === 'silver' || medalKey === 'bronze'
      ? Medal
      : Award;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${colorClass}`}>
      <Icon className="w-4 h-4 shrink-0" />
      <span>{translateMedalKey(medalKey, lang)}</span>
    </span>
  );
}

export function getCountryMeta(code: string, countries: CountryOption[]) {
  return (
    countries.find((c) => c.code === code) || {
      code: code || 'GLOBAL',
      flag: '🌍',
      nameAr: 'عالمي',
      nameEn: 'Global',
    }
  );
}
