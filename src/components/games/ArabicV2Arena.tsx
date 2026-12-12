import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Delete,
  Flame,
  HelpCircle,
  KeyRound,
  Lock,
  Search,
  Shuffle,
  SkipForward,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import type {
  ArabicV2GameState,
  DifficultyLevel,
  Language,
  RoomParticipant,
} from '../../../shared/types';
import { t } from '../../i18n';
import { playErrorTone, playSuccessChime } from '../../lib/sound';
import { PlayerAvatar } from '../BrandAndAvatars';

interface ArabicV2ArenaProps {
  lang: Language;
  state: ArabicV2GameState;
  participants: RoomParticipant[];
  currentUserId: string;
  isHost: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => Promise<boolean>;
}

const DIFFICULTY_META: Record<
  DifficultyLevel,
  { labelAr: string; labelEn: string; dot: string; pillClass: string }
> = {
  beginner: {
    labelAr: 'مبتدئ',
    labelEn: 'Beginner',
    dot: 'bg-emerald-400',
    pillClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  intermediate: {
    labelAr: 'متوسط',
    labelEn: 'Intermediate',
    dot: 'bg-amber-400',
    pillClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  hard: {
    labelAr: 'صعب',
    labelEn: 'Hard',
    dot: 'bg-rose-400',
    pillClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
};

function SvgNationalFlag({ code }: { code: string }) {
  switch (code) {
    case 'SA':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#006C35" />
          <text x="90" y="52" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="bold">
            لا إله إلا الله
          </text>
          <path d="M44 74H136L128 80H52Z" fill="#FFFFFF" />
        </svg>
      );
    case 'AE':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect x="45" y="0" width="135" height="37" fill="#00732F" />
          <rect x="45" y="37" width="135" height="36" fill="#FFFFFF" />
          <rect x="45" y="73" width="135" height="37" fill="#000000" />
          <rect x="0" y="0" width="45" height="110" fill="#CE1126" />
        </svg>
      );
    case 'EG':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect x="0" y="0" width="180" height="37" fill="#CE1126" />
          <rect x="0" y="37" width="180" height="36" fill="#FFFFFF" />
          <rect x="0" y="73" width="180" height="37" fill="#000000" />
          <path d="M84 44L90 40L96 44L94 64H86Z" fill="#C09300" />
        </svg>
      );
    case 'MA':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#C1272D" />
          <polygon
            points="90,28 97,49 119,49 101,62 108,83 90,70 72,83 79,62 61,49 83,49"
            fill="none"
            stroke="#006233"
            strokeWidth="4.5"
          />
        </svg>
      );
    case 'JP':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#FFFFFF" />
          <circle cx="90" cy="55" r="27" fill="#BC002D" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect x="0" width="60" height="110" fill="#002395" />
          <rect x="60" width="60" height="110" fill="#FFFFFF" />
          <rect x="120" width="60" height="110" fill="#ED2939" />
        </svg>
      );
    case 'BR':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#009B3A" />
          <polygon points="90,14 162,55 90,96 18,55" fill="#FEDF00" />
          <circle cx="90" cy="55" r="21" fill="#002776" />
          <path d="M70 52Q90 45 110 58" stroke="#FFFFFF" strokeWidth="3.5" fill="none" />
        </svg>
      );
    case 'CA':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect x="0" width="44" height="110" fill="#D80621" />
          <rect x="44" width="92" height="110" fill="#FFFFFF" />
          <rect x="136" width="44" height="110" fill="#D80621" />
          <polygon points="90,26 96,44 114,42 102,55 110,66 94,64 93,82 87,82 86,64 70,66 78,55 66,42 84,44" fill="#D80621" />
        </svg>
      );
    case 'KW':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect y="0" width="180" height="37" fill="#007A3D" />
          <rect y="37" width="180" height="36" fill="#FFFFFF" />
          <rect y="73" width="180" height="37" fill="#CE1126" />
          <polygon points="0,0 45,37 45,73 0,110" fill="#000000" />
        </svg>
      );
    case 'QA':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#8A1538" />
          <polygon points="0,0 50,0 64,12 50,24 64,36 50,48 64,60 50,72 64,84 50,96 64,110 0,110" fill="#FFFFFF" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect y="0" width="180" height="37" fill="#000000" />
          <rect y="37" width="180" height="36" fill="#DD0000" />
          <rect y="73" width="180" height="37" fill="#FFCE00" />
        </svg>
      );
    case 'KR':
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#FFFFFF" />
          <circle cx="90" cy="55" r="24" fill="#CD2E3A" />
          <path d="M66 55A24 24 0 0 0 114 55A12 12 0 0 1 90 55A12 12 0 0 0 66 55Z" fill="#0047A0" />
        </svg>
      );
    case 'CH':
      return (
        <svg viewBox="0 0 140 110" className="w-40 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="140" height="110" fill="#D52B1E" />
          <rect x="57" y="25" width="26" height="60" fill="#FFFFFF" />
          <rect x="40" y="42" width="60" height="26" fill="#FFFFFF" />
        </svg>
      );
    case 'NP':
      return (
        <svg viewBox="0 0 140 110" className="w-40 h-28 rounded-xl border border-white/15 bg-[#090B14] mx-auto p-2">
          <polygon points="25,10 105,52 55,52 110,100 25,100" fill="#DC143C" stroke="#003893" strokeWidth="5" />
          <circle cx="52" cy="76" r="10" fill="#FFFFFF" />
          <circle cx="50" cy="36" r="7" fill="#FFFFFF" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 180 110" className="w-48 h-28 rounded-xl border border-white/15 shadow-md mx-auto">
          <rect width="180" height="110" fill="#1E293B" />
          <circle cx="90" cy="55" r="24" fill="#3B82F6" />
          <text x="90" y="61" textAnchor="middle" fill="#FFF" fontSize="18" fontWeight="bold">
            {code}
          </text>
        </svg>
      );
  }
}

function SvgWorldMapRegion({ region }: { region: string }) {
  const highlights: Record<string, { cx: number; cy: number; label: string }> = {
    arabian_peninsula: { cx: 215, cy: 100, label: 'شبه الجزيرة العربية' },
    europe: { cx: 185, cy: 55, label: 'أوروبا' },
    americas: { cx: 88, cy: 100, label: 'الأمريكتان' },
    africa: { cx: 185, cy: 112, label: 'إفريقيا' },
    asia: { cx: 265, cy: 74, label: 'آسيا' },
    oceans: { cx: 135, cy: 115, label: 'المحيطات العالمية' },
  };
  const target = highlights[region] || { cx: 180, cy: 85, label: region };

  return (
    <div className="rounded-2xl border border-cyan-500/30 bg-[#0B1224] p-3 max-w-md mx-auto">
      <svg viewBox="0 0 360 170" className="w-full h-36 rounded-xl bg-[#071126]">
        {/* Stylized Continents */}
        <path d="M35 35 L105 30 L110 75 L75 88 L45 75 Z" fill="#1E3A5F" />
        <path d="M80 92 L115 98 L104 150 L74 140 Z" fill="#1E3A5F" />
        <path d="M155 34 L215 30 L210 64 L158 66 Z" fill="#1E3A5F" />
        <path d="M158 72 L205 74 L212 132 L176 144 L154 108 Z" fill="#1E3A5F" />
        <path d="M210 72 L238 82 L228 106 L206 96 Z" fill="#284B77" />
        <path d="M220 30 L315 35 L322 92 L248 96 L220 66 Z" fill="#1E3A5F" />
        <path d="M280 112 L326 112 L322 142 L284 140 Z" fill="#1E3A5F" />
        {/* Target Beacon */}
        <circle cx={target.cx} cy={target.cy} r="18" fill="#06B6D4" fillOpacity="0.22" stroke="#22D3EE" strokeWidth="1.5" />
        <circle cx={target.cx} cy={target.cy} r="6" fill="#22D3EE" />
      </svg>
      <div className="mt-2 text-center text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5">
        <Compass className="w-3.5 h-3.5" />
        <span>{target.label}</span>
      </div>
    </div>
  );
}

const JIGSAW_THEMES: Record<string, { bg: string; labelAr: string; palette: string[] }> = {
  oasis: {
    bg: 'from-emerald-900/50 to-amber-900/40',
    labelAr: 'واحة النخيل الذهبية',
    palette: ['#059669', '#10B981', '#D97706', '#F59E0B', '#047857', '#34D399', '#B45309', '#FBBF24', '#065F46'],
  },
  cosmos: {
    bg: 'from-violet-900/50 to-indigo-950/60',
    labelAr: 'لوحة السديم الكوني',
    palette: ['#6D28D9', '#8B5CF6', '#3B82F6', '#06B6D4', '#4F46E5', '#A78BFA', '#2563EB', '#22D3EE', '#312E81'],
  },
  palace: {
    bg: 'from-amber-900/40 to-rose-900/40',
    labelAr: 'بوابة القصر الأندلسي',
    palette: ['#D97706', '#F59E0B', '#E11D48', '#FB7185', '#B45309', '#FBBF24', '#BE123C', '#FDA4AF', '#92400E'],
  },
  falcon: {
    bg: 'from-sky-900/40 to-slate-900/60',
    labelAr: 'شعار الصقر الحر',
    palette: ['#0284C7', '#38BDF8', '#475569', '#94A3B8', '#0369A1', '#7DD3FC', '#334155', '#CBD5E1', '#0C4A6E'],
  },
};

export function ArabicV2Arena({
  lang,
  state,
  participants,
  currentUserId,
  isHost,
  onAction,
}: ArabicV2ArenaProps) {
  const copy = t(lang);
  const [now, setNow] = useState(() => Date.now());
  const [showGuide, setShowGuide] = useState(false);
  const [burstPoints, setBurstPoints] = useState<number | null>(null);
  const lastFeedbackRef = useRef<string | null>(null);

  // Local puzzle inputs
  const [textInput, setTextInput] = useState('');
  const [selectedJigsawIndex, setSelectedJigsawIndex] = useState<number | null>(null);
  const [selectedLinkLeft, setSelectedLinkLeft] = useState<number | null>(null);
  const [selectedSearchCells, setSelectedSearchCells] = useState<{ r: number; c: number }[]>([]);
  const [timelineList, setTimelineList] = useState<string[]>([]);

  const stage = state.stage;
  const myAnswer = state.answeredBy[currentUserId];
  const myStanding = state.standings.find((s) => s.userId === currentUserId);
  const diffMeta = DIFFICULTY_META[state.difficulty] || DIFFICULTY_META.beginner;

  useEffect(() => {
    setTextInput('');
    setSelectedJigsawIndex(null);
    setSelectedLinkLeft(null);
    setSelectedSearchCells([]);
    if (stage?.mode === 'order_events' && stage.orderEvents) {
      setTimelineList([...stage.orderEvents.events]);
    } else {
      setTimelineList([]);
    }
  }, [stage?.id]);

  useEffect(() => {
    if (!stage || !state.timed || state.winnerId !== null || state.revealedAnswerAr !== null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 180);
    return () => clearInterval(id);
  }, [stage?.id, state.timed, state.winnerId, state.revealedAnswerAr]);

  useEffect(() => {
    if (!stage || !myAnswer) return;
    const key = `${stage.id}:${myAnswer.pointsEarned}:${myAnswer.isCorrect}`;
    if (lastFeedbackRef.current === key) return;
    lastFeedbackRef.current = key;
    if (myAnswer.isCorrect) {
      playSuccessChime();
      setBurstPoints(myAnswer.pointsEarned);
      const timer = setTimeout(() => setBurstPoints(null), 1600);
      return () => clearTimeout(timer);
    } else {
      playErrorTone();
    }
  }, [stage?.id, myAnswer?.isCorrect, myAnswer?.pointsEarned]);

  // Keyboard support for maze
  useEffect(() => {
    if (stage?.mode !== 'maze' || myAnswer || state.revealedAnswerAr !== null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const dir =
          e.key === 'ArrowUp'
            ? 'up'
            : e.key === 'ArrowDown'
            ? 'down'
            : e.key === 'ArrowLeft'
            ? 'left'
            : 'right';
        onAction('move', { dir });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stage?.id, stage?.mode, Boolean(myAnswer), state.revealedAnswerAr]);

  const timeLimitSec = state.timeLimitSec || 25;
  const remainingMs = stage && state.timed ? Math.max(0, state.stageEndsAt - now) : 0;
  const timeLeftSec = Math.ceil(remainingMs / 1000);
  const progressPct =
    stage && state.timed
      ? Math.max(0, Math.min(100, (remainingMs / (timeLimitSec * 1000)) * 100))
      : 100;
  const isLocked = Boolean(myAnswer || state.revealedAnswerAr !== null || state.winnerId !== null);

  async function handleMazeMove(dir: 'up' | 'down' | 'left' | 'right') {
    if (isLocked) return;
    await onAction('move', { dir });
  }

  return (
    <div className="space-y-5" dir="rtl">
      {/* Top Arena Status Strip */}
      <div className="rounded-2xl border border-white/10 bg-[#090B14] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${diffMeta.pillClass}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${diffMeta.dot}`} />
            <span>{lang === 'ar' ? diffMeta.labelAr : diffMeta.labelEn}</span>
            <span className="font-mono-nums">+{state.pointsPerCorrect}</span>
          </span>

          {stage && (
            <span className="px-3 py-1.5 rounded-xl bg-[#111528] border border-white/10 text-xs font-bold text-slate-200 font-mono-nums">
              {lang === 'ar'
                ? `المرحلة ${stage.index + 1} من ${stage.total}`
                : `Stage ${stage.index + 1} / ${stage.total}`}
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-[#111528] border border-white/10 hover:border-violet-400/50 text-xs font-bold text-violet-300 flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{copy.howToPlay}</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {stage && state.winnerId === null && (
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold font-mono-nums flex items-center gap-1.5 ${
                !state.timed
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : timeLeftSec <= 5
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                  : 'border-blue-500/35 bg-blue-500/10 text-blue-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {!state.timed
                  ? lang === 'ar'
                    ? 'حر'
                    : 'Untimed'
                  : `${state.revealedAnswerAr !== null ? 0 : timeLeftSec} ${copy.secondsLeft}`}
              </span>
            </div>
          )}

          <div className="px-3.5 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/35 text-xs font-extrabold text-violet-200 font-mono-nums flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>{myStanding?.score ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Collapsible How-To-Play Banner */}
      {showGuide && (
        <div className="rounded-2xl border border-violet-500/35 bg-violet-950/25 p-4 text-xs sm:text-sm text-slate-200 flex items-start gap-2.5">
          <BookOpen className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {lang === 'ar' ? state.howToPlayAr : state.howToPlayEn}
          </p>
        </div>
      )}

      {/* Optional Countdown Progress Bar */}
      {stage && state.timed && state.winnerId === null && (
        <div className="h-2 rounded-full bg-[#090B14] overflow-hidden border border-white/10">
          <div
            className={`h-full transition-all duration-150 ${
              state.revealedAnswerAr !== null
                ? 'bg-slate-600'
                : timeLeftSec <= 5
                ? 'bg-rose-500'
                : timeLeftSec <= 10
                ? 'bg-amber-400'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${state.revealedAnswerAr !== null ? 0 : progressPct}%` }}
          />
        </div>
      )}

      {burstPoints !== null && (
        <div className="rounded-2xl border border-emerald-400/60 bg-gradient-to-r from-emerald-950/90 via-emerald-900/70 to-teal-950/90 p-3 flex items-center justify-center gap-2 text-emerald-200 font-extrabold">
          <Sparkles className="w-5 h-5 text-emerald-300" />
          <span>{copy.correctAnswerBurst}</span>
          <span className="font-mono-nums text-lg text-white">+{burstPoints}</span>
        </div>
      )}

      {/* ACTIVE STAGE CANVAS */}
      {stage && state.winnerId === null && (
        <div className="rounded-2xl border border-white/10 bg-[#090B14] p-5 md:p-6 space-y-5">
          {/* Prompt */}
          <h3 className="text-lg md:text-xl font-extrabold text-white leading-relaxed text-center">
            {stage.promptAr}
          </h3>

          {/* Smart Detective Dossier Clues */}
          {stage.clueLinesAr && stage.clueLinesAr.length > 0 && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-950/15 p-4 space-y-2 max-w-xl mx-auto">
              <div className="text-xs font-extrabold text-amber-300 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'ملف التحقيق والأدلة' : 'Investigation Clues'}</span>
              </div>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-200">
                {stage.clueLinesAr.map((clue, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-amber-400 font-mono-nums">•</span>
                    <span>{clue}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Flag Renderer for ar2_guess_flag */}
          {stage.flagCode && <SvgNationalFlag code={stage.flagCode} />}

          {/* World Map Renderer for ar2_world_map */}
          {stage.mapRegion && <SvgWorldMapRegion region={stage.mapRegion} />}

          {/* IQ Visual Matrix for ar2_iq_test */}
          {stage.iqPattern && (
            <div className="max-w-sm mx-auto rounded-2xl border border-violet-500/35 bg-[#111528] p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2">
                {stage.iqPattern.cells.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`h-12 rounded-xl border flex items-center justify-center font-extrabold text-sm ${
                      cell === '?' || cell === stage.iqPattern?.missingLabel
                        ? 'border-violet-400 bg-violet-600/25 text-violet-200'
                        : 'border-white/10 bg-[#090B14] text-white'
                    }`}
                  >
                    {cell}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MODE 1: Choice & Millionaire */}
          {(stage.mode === 'choice' || stage.mode === 'millionaire') && stage.options && (
            <div className="space-y-4">
              {stage.mode === 'millionaire' && stage.millionaire && (
                <div className="space-y-3">
                  {/* Prize Ladder */}
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {stage.millionaire.prizeLadder.map((amt, idx) => {
                      const active = idx === stage.index;
                      const passed = idx < stage.index;
                      return (
                        <div
                          key={amt}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-mono-nums font-extrabold ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : passed
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-white/10 bg-[#111528] text-slate-400'
                          }`}
                        >
                          {amt.toLocaleString()} ★
                        </div>
                      );
                    })}
                  </div>

                  {/* Lifelines */}
                  {!isLocked && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {(
                        [
                          { id: '50_50', label: '50 : 50', icon: Shuffle },
                          { id: 'audience', label: lang === 'ar' ? 'رأي الجمهور' : 'Audience', icon: BarChart3 },
                          { id: 'skip', label: lang === 'ar' ? 'تخطي آمن' : 'Safe Skip', icon: SkipForward },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => {
                        const used = (stage.millionaire?.usedLifelinesByUser[currentUserId] || []).includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={used}
                            onClick={() => onAction('lifeline', { type: id })}
                            className="min-h-[38px] px-3.5 rounded-xl border border-blue-500/35 bg-blue-600/15 hover:bg-blue-600/30 disabled:opacity-40 text-xs font-bold text-blue-200 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span>{label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Audience Poll Chart */}
                  {stage.millionaire.audiencePollByUser[currentUserId] && (
                    <div className="rounded-xl border border-blue-500/30 bg-[#111528] p-3 grid grid-cols-4 gap-2 text-center">
                      {stage.millionaire.audiencePollByUser[currentUserId].map((pct, i) => (
                        <div key={i} className="space-y-1">
                          <div className="h-14 bg-[#090B14] rounded-lg flex items-end justify-center p-1">
                            <div
                              className="w-full rounded bg-blue-500"
                              style={{ height: `${Math.max(10, pct)}%` }}
                            />
                          </div>
                          <div className="text-[11px] font-mono-nums text-blue-200 font-bold">
                            #{i + 1}: {pct}%
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {stage.options.map((opt, idx) => {
                  const eliminated =
                    stage.millionaire?.eliminatedByUser[currentUserId]?.includes(idx) || false;
                  const isRevealed = state.revealedAnswerAr !== null;
                  const isCorrectOpt = isRevealed && state.revealedAnswerAr === opt;
                  return (
                    <button
                      key={`${stage.id}-${idx}`}
                      type="button"
                      disabled={isLocked || eliminated}
                      onClick={() => onAction('answer', { optionIndex: idx })}
                      className={`min-h-[54px] px-4 py-3 rounded-xl border text-sm md:text-base font-bold flex items-center justify-between gap-2 text-start transition-all cursor-pointer disabled:cursor-default ${
                        eliminated
                          ? 'opacity-25 border-white/5 bg-[#111528]'
                          : isCorrectOpt
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-white/15 bg-[#111528] hover:border-violet-400 hover:bg-violet-600/15 text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-white/10 text-xs font-mono-nums font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span>{opt}</span>
                      </span>
                      {isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 2: Maze */}
          {stage.mode === 'maze' && stage.maze && (
            <div className="space-y-4">
              <div className="flex justify-center">
                <div
                  className="grid gap-1 p-3 rounded-2xl bg-[#111528] border border-white/15"
                  style={{
                    gridTemplateColumns: `repeat(${stage.maze.width}, minmax(0, 1fr))`,
                  }}
                >
                  {stage.maze.grid.map((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      const pos = stage.maze!.posByUser[currentUserId] || { x: 0, y: 0 };
                      const isMe = pos.x === cIdx && pos.y === rIdx;
                      const isGoal = stage.maze!.goal.x === cIdx && stage.maze!.goal.y === rIdx;
                      return (
                        <div
                          key={`${rIdx}-${cIdx}`}
                          className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center text-sm font-extrabold ${
                            cell === 1
                              ? 'bg-slate-800 border border-white/5'
                              : isMe
                              ? 'bg-violet-600 text-white ring-2 ring-violet-300'
                              : isGoal
                              ? 'bg-amber-500/25 border border-amber-400 text-amber-300'
                              : 'bg-[#090B14] border border-white/10'
                          }`}
                        >
                          {isMe ? '🧭' : isGoal ? '★' : ''}
                        </div>
                      );
                    }),
                  )}
                </div>
              </div>

              {/* D-Pad Controls (dir=rtl aware: keep explicit physical directions via dir="ltr") */}
              {!isLocked && (
                <div className="flex flex-col items-center gap-1.5" dir="ltr">
                  <button
                    type="button"
                    onClick={() => handleMazeMove('up')}
                    className="w-12 h-11 rounded-xl bg-[#111528] border border-white/15 hover:border-violet-400 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Up"
                  >
                    <ArrowUp className="w-5 h-5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleMazeMove('left')}
                      className="w-12 h-11 rounded-xl bg-[#111528] border border-white/15 hover:border-violet-400 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Left"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMazeMove('down')}
                      className="w-12 h-11 rounded-xl bg-[#111528] border border-white/15 hover:border-violet-400 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Down"
                    >
                      <ArrowDown className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMazeMove('right')}
                      className="w-12 h-11 rounded-xl bg-[#111528] border border-white/15 hover:border-violet-400 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Right"
                    >
                      <ArrowRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: Spot the Difference */}
          {stage.mode === 'spot_diff' && stage.spotDiff && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { title: lang === 'ar' ? 'اللوحة أ' : 'Board A', cells: stage.spotDiff.leftCells },
                { title: lang === 'ar' ? 'اللوحة ب (اضغط المختلف)' : 'Board B (Tap difference)', cells: stage.spotDiff.rightCells },
              ].map((board, bIdx) => (
                <div key={bIdx} className="rounded-2xl border border-white/10 bg-[#111528] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-300 text-center">{board.title}</div>
                  <div
                    className="grid gap-2"
                    style={{ gridTemplateColumns: `repeat(${stage.spotDiff!.cols}, minmax(0, 1fr))` }}
                  >
                    {board.cells.map((sym, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isLocked}
                        onClick={() => onAction('pick_cell', { index: idx })}
                        className="h-12 rounded-xl bg-[#090B14] border border-white/15 hover:border-violet-400 text-xl flex items-center justify-center cursor-pointer disabled:cursor-default"
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* MODE 4: Number Order */}
          {stage.mode === 'number_order' && stage.numberOrder && (
            <div className="space-y-4">
              <div className="text-center text-xs font-bold text-cyan-300">
                {stage.numberOrder.direction === 'asc'
                  ? lang === 'ar'
                    ? 'اضغط الأرقام تصاعدياً (من الأصغر إلى الأكبر)'
                    : 'Tap numbers ascending (smallest to largest)'
                  : lang === 'ar'
                  ? 'اضغط الأرقام تنازلياً (من الأكبر إلى الأصغر)'
                  : 'Tap numbers descending (largest to smallest)'}
              </div>

              <div className="flex flex-wrap justify-center gap-2.5">
                {stage.numberOrder.numbers.map((num) => {
                  const prog = stage.numberOrder!.progressByUser[currentUserId] || [];
                  const tapped = prog.includes(num);
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={isLocked || tapped}
                      onClick={() => onAction('tap_number', { value: num })}
                      className={`min-w-[60px] h-14 px-4 rounded-xl border text-lg font-mono-nums font-extrabold cursor-pointer transition-all ${
                        tapped
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-white/15 bg-[#111528] hover:border-violet-400 text-white'
                      }`}
                    >
                      {num}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 5: Word Search */}
          {stage.mode === 'word_search' && stage.wordSearch && (
            <div className="space-y-4">
              <div className="text-center text-xs text-slate-300">
                💡 {stage.wordSearch.hintAr} ·{' '}
                <span className="font-mono-nums text-violet-300">
                  ({Array.from(stage.wordSearch.targetWord).length}{' '}
                  {lang === 'ar' ? 'حروف' : 'letters'})
                </span>
              </div>

              <div className="flex justify-center">
                <div
                  className="grid gap-1.5 p-3 rounded-2xl bg-[#111528] border border-white/15"
                  style={{
                    gridTemplateColumns: `repeat(${stage.wordSearch.size}, minmax(0, 1fr))`,
                  }}
                >
                  {stage.wordSearch.grid.map((row, r) =>
                    row.map((ch, c) => {
                      const orderIdx = selectedSearchCells.findIndex((p) => p.r === r && p.c === c);
                      const active = orderIdx !== -1;
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          disabled={isLocked}
                          onClick={() => {
                            if (active) {
                              setSelectedSearchCells((prev) =>
                                prev.filter((p) => !(p.r === r && p.c === c)),
                              );
                            } else {
                              setSelectedSearchCells((prev) => [...prev, { r, c }]);
                            }
                          }}
                          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border text-base font-extrabold flex items-center justify-center cursor-pointer ${
                            active
                              ? 'border-violet-400 bg-violet-600 text-white'
                              : 'border-white/10 bg-[#090B14] hover:border-white/30 text-slate-100'
                          }`}
                        >
                          {ch}
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <div className="px-4 py-2 rounded-xl bg-[#111528] border border-white/10 text-sm font-extrabold text-violet-200 min-w-[120px] text-center">
                  {selectedSearchCells.length > 0
                    ? selectedSearchCells
                        .map((p) => stage.wordSearch!.grid[p.r]?.[p.c] || '')
                        .join('')
                    : lang === 'ar'
                    ? 'اختر الحروف بالترتيب'
                    : 'Select cells in order'}
                </div>
                <button
                  type="button"
                  disabled={isLocked || selectedSearchCells.length === 0}
                  onClick={() => setSelectedSearchCells([])}
                  className="min-h-[40px] px-3 rounded-xl bg-slate-800 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  {lang === 'ar' ? 'مسح' : 'Clear'}
                </button>
                <button
                  type="button"
                  disabled={isLocked || selectedSearchCells.length === 0}
                  onClick={async () => {
                    const ok = await onAction('submit_cells', { cells: selectedSearchCells });
                    if (!ok) setSelectedSearchCells([]);
                  }}
                  className="min-h-[40px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'ar' ? 'تحقق من الكلمة' : 'Submit Word'}
                </button>
              </div>
            </div>
          )}

          {/* MODE 6: Jigsaw Mosaic */}
          {stage.mode === 'jigsaw' && stage.jigsaw && (
            <div className="space-y-4">
              {(() => {
                const theme = JIGSAW_THEMES[stage.jigsaw.theme] || JIGSAW_THEMES.cosmos;
                const tiles = stage.jigsaw.tilesByUser[currentUserId] || [];
                const size = stage.jigsaw.gridSize;
                return (
                  <>
                    <div className="text-center text-xs font-bold text-slate-300">
                      🎨 {theme.labelAr} —{' '}
                      {lang === 'ar'
                        ? 'رتب القطع من 1 إلى ' + tiles.length + ' بالضغط على قطعتين لتبديلهما'
                        : `Order tiles 1..${tiles.length} by tapping two tiles to swap`}
                    </div>
                    <div className="flex justify-center">
                      <div
                        className={`grid gap-2 p-3 rounded-2xl border border-white/15 bg-gradient-to-br ${theme.bg}`}
                        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
                      >
                        {tiles.map((tileVal, idx) => {
                          const isSelected = selectedJigsawIndex === idx;
                          const inRightSpot = tileVal === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={isLocked}
                              onClick={async () => {
                                if (selectedJigsawIndex === null) {
                                  setSelectedJigsawIndex(idx);
                                } else if (selectedJigsawIndex === idx) {
                                  setSelectedJigsawIndex(null);
                                } else {
                                  const from = selectedJigsawIndex;
                                  setSelectedJigsawIndex(null);
                                  await onAction('swap', { from, to: idx });
                                }
                              }}
                              style={{ backgroundColor: theme.palette[tileVal % theme.palette.length] }}
                              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl font-mono-nums font-extrabold text-lg text-white flex flex-col items-center justify-center cursor-pointer transition-transform ${
                                isSelected
                                  ? 'ring-4 ring-white scale-95'
                                  : inRightSpot
                                  ? 'ring-2 ring-emerald-300'
                                  : 'border border-white/25'
                              }`}
                            >
                              <span>{tileVal + 1}</span>
                              {inRightSpot && <span className="text-[10px]">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* MODE 7: Cipher */}
          {stage.mode === 'cipher' && stage.cipher && (
            <div className="space-y-4 max-w-xl mx-auto">
              <div className="rounded-2xl border border-violet-500/35 bg-[#111528] p-4 text-center space-y-2">
                <div className="text-xs text-slate-400">
                  {lang === 'ar' ? 'الرسالة المشفرة:' : 'Encoded Message:'}
                </div>
                <div className="text-2xl font-extrabold tracking-widest text-amber-300">
                  {stage.cipher.encodedText}
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {stage.cipher.keyHints.map((kh, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-2 rounded-xl bg-[#111528] border border-white/10 text-sm font-bold flex items-center gap-2"
                  >
                    <span>{kh.symbol}</span>
                    <span className="text-slate-500">=</span>
                    <span className="text-violet-300">{kh.letter}</span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onAction('submit_cipher', { text: textInput });
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={isLocked}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'اكتب الكلمة بعد فك الشفرة...' : 'Enter decoded word...'}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#111528] border border-white/15 text-white text-sm"
                />
                <button
                  type="submit"
                  disabled={isLocked || !textInput.trim()}
                  className="min-h-[44px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  <KeyRound className="w-4 h-4 inline me-1" />
                  {lang === 'ar' ? 'فك الشفرة' : 'Decode'}
                </button>
              </form>
            </div>
          )}

          {/* MODE 8: Escape Lock */}
          {stage.mode === 'escape_lock' && stage.escapeLock && (
            <div className="space-y-4 max-w-md mx-auto">
              <div className="rounded-2xl border border-amber-500/35 bg-amber-950/15 p-4 text-center space-y-2">
                <Lock className="w-7 h-7 text-amber-400 mx-auto" />
                <div className="text-xs sm:text-sm text-amber-200 font-bold">
                  {stage.escapeLock.hintAr}
                </div>
                <div className="text-xs text-slate-400 font-mono-nums">
                  {lang === 'ar'
                    ? `طول الرمز: ${stage.escapeLock.lockLength} خانات`
                    : `Code length: ${stage.escapeLock.lockLength}`}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onAction('submit_code', { code: textInput });
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={isLocked}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'أدخل رمز القفل...' : 'Enter lock code...'}
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#111528] border border-white/15 text-white text-center font-mono-nums text-lg tracking-widest"
                />
                <button
                  type="submit"
                  disabled={isLocked || !textInput.trim()}
                  className="min-h-[46px] px-5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'ar' ? 'فتح القفل' : 'Unlock'}
                </button>
              </form>
            </div>
          )}

          {/* MODE 9: Crossword */}
          {stage.mode === 'crossword' && stage.crossword && (
            <div className="space-y-4 max-w-md mx-auto">
              <div className="rounded-2xl border border-blue-500/35 bg-[#111528] p-4 text-center space-y-2">
                <div className="text-sm font-bold text-white">{stage.crossword.clueAr}</div>
                <div className="text-lg font-extrabold tracking-widest text-blue-300">
                  {stage.crossword.hintLetters}
                </div>
                <div className="text-xs text-slate-400 font-mono-nums">
                  {stage.crossword.wordLength} {lang === 'ar' ? 'حروف' : 'letters'}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onAction('submit_word', { word: textInput });
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={isLocked}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'اكتب الكلمة المتقاطعة...' : 'Enter crossword answer...'}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#111528] border border-white/15 text-white text-sm font-bold"
                />
                <button
                  type="submit"
                  disabled={isLocked || !textInput.trim()}
                  className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'ar' ? 'إرسال' : 'Submit'}
                </button>
              </form>
            </div>
          )}

          {/* MODE 10: Word Grid (Letter Bank Builder) */}
          {stage.mode === 'word_grid' && stage.wordGrid && (
            <div className="space-y-4 max-w-lg mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>
                  {lang === 'ar'
                    ? `الكلمات المكتشفة (${(stage.wordGrid.foundWordsByUser[currentUserId] || []).length} / ${stage.wordGrid.targetCount})`
                    : `Words found (${(stage.wordGrid.foundWordsByUser[currentUserId] || []).length} / ${stage.wordGrid.targetCount})`}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(stage.wordGrid.foundWordsByUser[currentUserId] || []).map((w) => (
                    <span
                      key={w}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                {stage.wordGrid.letters.map((ltr, idx) => (
                  <button
                    key={`${ltr}-${idx}`}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setTextInput((prev) => prev + ltr)}
                    className="w-12 h-12 rounded-xl bg-[#111528] border border-violet-400/35 hover:bg-violet-600/25 text-white text-lg font-extrabold cursor-pointer"
                  >
                    {ltr}
                  </button>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAction('submit_word', { word: textInput });
                  if (ok) setTextInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  disabled={isLocked}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder={lang === 'ar' ? 'اضغط الحروف أو اكتب الكلمة...' : 'Tap letters or type word...'}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#111528] border border-white/15 text-white text-sm font-bold"
                />
                <button
                  type="button"
                  disabled={isLocked || !textInput}
                  onClick={() => setTextInput((prev) => prev.slice(0, -1))}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-800 text-slate-300 cursor-pointer"
                  aria-label="Backspace"
                >
                  <Delete className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={isLocked || !textInput.trim()}
                  className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {lang === 'ar' ? 'إضافة كلمة' : 'Add Word'}
                </button>
              </form>
            </div>
          )}

          {/* MODE 11: Word Link Pairs */}
          {stage.mode === 'word_link' && stage.wordLink && (
            <div className="grid grid-cols-2 gap-4 max-w-xl mx-auto">
              <div className="space-y-2">
                {stage.wordLink.leftWords.map((w, idx) => {
                  const solved = (stage.wordLink!.solvedPairsByUser[currentUserId] || []).includes(idx);
                  const active = selectedLinkLeft === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isLocked || solved}
                      onClick={() => setSelectedLinkLeft(active ? null : idx)}
                      className={`w-full min-h-[48px] px-3 rounded-xl border text-sm font-bold cursor-pointer ${
                        solved
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : active
                          ? 'border-violet-400 bg-violet-600/30 text-white'
                          : 'border-white/15 bg-[#111528] hover:border-white/35 text-white'
                      }`}
                    >
                      {w}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2">
                {stage.wordLink.rightWords.map((w, rIdx) => (
                  <button
                    key={rIdx}
                    type="button"
                    disabled={isLocked || selectedLinkLeft === null}
                    onClick={async () => {
                      if (selectedLinkLeft === null) return;
                      const left = selectedLinkLeft;
                      setSelectedLinkLeft(null);
                      await onAction('link_pair', { leftIndex: left, rightIndex: rIdx });
                    }}
                    className="w-full min-h-[48px] px-3 rounded-xl border border-white/15 bg-[#111528] hover:border-blue-400 text-sm font-bold text-slate-100 cursor-pointer disabled:opacity-60"
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* MODE 12: Order Events Timeline */}
          {stage.mode === 'order_events' && stage.orderEvents && (
            <div className="space-y-3 max-w-lg mx-auto">
              <div className="space-y-2">
                {timelineList.map((ev, idx) => (
                  <div
                    key={ev}
                    className="p-3 rounded-xl bg-[#111528] border border-white/15 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 text-sm font-bold text-white">
                      <span className="w-6 h-6 rounded-lg bg-violet-600/30 text-violet-300 font-mono-nums text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>{ev}</span>
                    </div>
                    {!isLocked && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...timelineList];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setTimelineList(next);
                          }}
                          className="p-1.5 rounded-lg bg-[#090B14] border border-white/10 text-slate-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === timelineList.length - 1}
                          onClick={() => {
                            const next = [...timelineList];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setTimelineList(next);
                          }}
                          className="p-1.5 rounded-lg bg-[#090B14] border border-white/10 text-slate-300 disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => onAction('submit_order', { ordered: timelineList })}
                  className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-extrabold cursor-pointer"
                >
                  {lang === 'ar' ? 'تأكيد الترتيب الزمني' : 'Confirm Timeline Order'}
                </button>
              )}
            </div>
          )}

          {/* MODE 13: Card Match */}
          {stage.mode === 'card_match' && stage.cardMatch && (
            <div className="max-w-md mx-auto grid grid-cols-4 gap-2.5">
              {Array.from({ length: stage.cardMatch.cardsCount }, (_, idx) => {
                const matched = (stage.cardMatch!.matchedByUser[currentUserId] || []).includes(idx);
                const flipped = (stage.cardMatch!.flippedByUser[currentUserId] || []).includes(idx);
                const sym = stage.cardMatch!.revealedByUser[currentUserId]?.[idx];
                const isUp = matched || flipped;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isLocked || matched}
                    onClick={() => onAction('flip', { index: idx })}
                    className={`h-16 sm:h-20 rounded-xl border font-extrabold text-xl flex items-center justify-center cursor-pointer transition-all ${
                      matched
                        ? 'border-emerald-400 bg-emerald-500/20 text-white'
                        : isUp
                        ? 'border-violet-400 bg-violet-600/25 text-white'
                        : 'border-white/15 bg-[#111528] hover:border-blue-400 text-slate-500'
                    }`}
                  >
                    {isUp && sym ? sym : '?'}
                  </button>
                );
              })}
            </div>
          )}

          {/* Feedback / Reveal Banner */}
          {myAnswer && state.revealedAnswerAr === null && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
                myAnswer.isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              }`}
            >
              <span>
                {myAnswer.isCorrect
                  ? `${copy.correctAnswerBurst} (+${myAnswer.pointsEarned})`
                  : myAnswer.summaryAr || copy.wrongAnswerMsg}
              </span>
              <span className="text-slate-300 text-xs font-mono-nums">
                {Object.keys(state.answeredBy).length}/{participants.length}
              </span>
            </div>
          )}

          {state.revealedAnswerAr !== null && (
            <div className="rounded-xl border border-blue-500/35 bg-blue-950/35 p-4 space-y-2">
              <div className="text-xs sm:text-sm font-extrabold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'ar' ? 'الإجابة:' : 'Answer:'} {state.revealedAnswerAr}
                </span>
              </div>
              {state.explanationAr && (
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  💡 {state.explanationAr}
                </p>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={() => onAction('next_stage')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  {lang === 'ar' ? 'الانتقال للمرحلة التالية' : 'Next Stage'}
                </button>
              )}
            </div>
          )}

          {!isLocked && !myAnswer && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onAction('skip_stage')}
                className="text-xs font-semibold text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تخطي المرحلة (0 نقطة)' : 'Skip Stage (0 pts)'}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Standings Leaderboard */}
      <div className="rounded-2xl border border-white/10 bg-[#090B14] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>{copy.questionStandings}</span>
          </div>
          {state.winnerId !== null && (
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'النتيجة النهائية' : 'Final Standings'}
            </span>
          )}
        </div>
        <div className="space-y-2">
          {state.standings.map((entry, idx) => {
            const pMeta = participants.find((p) => p.userId === entry.userId);
            const isMe = entry.userId === currentUserId;
            return (
              <div
                key={entry.userId}
                className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                  isMe ? 'border-violet-500/50 bg-violet-600/15' : 'border-white/10 bg-[#111528]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-white/5 text-xs font-mono-nums font-extrabold text-slate-300 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <PlayerAvatar
                    avatarId={entry.avatarId}
                    frameId={pMeta?.frameId || 'fr_none'}
                    size={30}
                  />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-white truncate">
                      {entry.displayName}
                      {isMe ? (lang === 'ar' ? ' (أنت)' : ' (You)') : ''}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono-nums">
                      {entry.solvedCount} {lang === 'ar' ? 'مراحل محلولة' : 'solved'}
                    </div>
                  </div>
                </div>
                <div className="text-sm font-extrabold text-amber-300 font-mono-nums shrink-0">
                  {entry.score} {lang === 'ar' ? 'نقطة' : 'pts'}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
