import React, { useEffect, useRef, useState } from 'react';
import { Award, CheckCircle2, Clock, Flame, Sparkles, Trophy, XCircle } from 'lucide-react';
import type {
  ArabicGameState,
  DifficultyLevel,
  Language,
  RoomParticipant,
} from '../../../shared/types';
import { t } from '../../i18n';
import { playErrorTone, playSuccessChime } from '../../lib/sound';
import { PlayerAvatar } from '../BrandAndAvatars';

interface ArabicGameArenaProps {
  lang: Language;
  state: ArabicGameState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const DIFFICULTY_META: Record<
  DifficultyLevel,
  {
    labelAr: string;
    labelEn: string;
    dot: string;
    pillClass: string;
  }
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

export function ArabicGameArena({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: ArabicGameArenaProps) {
  const copy = t(lang);
  const [now, setNow] = useState(() => Date.now());
  const [burstPoints, setBurstPoints] = useState<number | null>(null);
  const lastFeedbackKeyRef = useRef<string | null>(null);

  const q = state.currentQuestion;
  const myAnswer = state.answeredBy[currentUserId];
  const myStanding = state.standings.find((s) => s.userId === currentUserId);
  const diffMeta = DIFFICULTY_META[state.difficulty] || DIFFICULTY_META.beginner;

  useEffect(() => {
    if (!q || state.winnerId !== null || state.revealedCorrectIndex !== null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 120);
    return () => clearInterval(id);
  }, [q?.id, state.winnerId, state.revealedCorrectIndex]);

  useEffect(() => {
    if (!q || !myAnswer) return;
    const key = `${q.id}:${myAnswer.optionIndex}`;
    if (lastFeedbackKeyRef.current === key) return;
    lastFeedbackKeyRef.current = key;

    if (myAnswer.isCorrect) {
      playSuccessChime();
      setBurstPoints(myAnswer.pointsEarned);
      const timer = setTimeout(() => setBurstPoints(null), 1600);
      return () => clearTimeout(timer);
    } else {
      playErrorTone();
    }
  }, [q?.id, myAnswer?.optionIndex, myAnswer?.isCorrect, myAnswer?.pointsEarned]);

  const timeLimitSec = q?.timeLimitSec || 20;
  const remainingMs = q ? Math.max(0, state.questionEndsAt - now) : 0;
  const timeLeftSec = Math.ceil(remainingMs / 1000);
  const progressPct = q
    ? Math.max(0, Math.min(100, (remainingMs / (timeLimitSec * 1000)) * 100))
    : 0;
  const isTimeExpired = Boolean(q && remainingMs <= 0 && state.revealedCorrectIndex === null);
  const optionsLocked = Boolean(myAnswer || state.revealedCorrectIndex !== null || isTimeExpired);

  return (
    <div className="space-y-5" dir="rtl">
      {/* Arena Status Header: Difficulty, Progress, Score, Timer */}
      <div className="rounded-2xl border border-white/10 bg-[#090B14] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-extrabold ${diffMeta.pillClass}`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${diffMeta.dot}`} />
            <span>{lang === 'ar' ? diffMeta.labelAr : diffMeta.labelEn}</span>
            <span className="font-mono-nums">
              · +{state.pointsPerCorrect} {lang === 'ar' ? 'نقطة' : 'pts'}
            </span>
          </span>

          {q && (
            <span className="px-3 py-1.5 rounded-xl bg-[#111528] border border-white/10 text-xs font-bold text-slate-200 font-mono-nums">
              {lang === 'ar'
                ? `السؤال ${q.index + 1} من ${q.total}`
                : `Question ${q.index + 1} / ${q.total}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {q && state.winnerId === null && (
            <div
              className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold font-mono-nums flex items-center gap-1.5 ${
                timeLeftSec <= 5
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300 animate-pulse'
                  : 'border-blue-500/35 bg-blue-500/10 text-blue-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {state.revealedCorrectIndex !== null ? '0' : timeLeftSec} {copy.secondsLeft}
              </span>
            </div>
          )}

          <div className="px-3.5 py-1.5 rounded-xl bg-violet-600/20 border border-violet-500/35 text-xs font-extrabold text-violet-200 font-mono-nums flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {myStanding?.score ?? 0} {lang === 'ar' ? 'نقطة' : 'pts'}
            </span>
          </div>
        </div>
      </div>

      {/* Live Countdown Bar */}
      {q && state.winnerId === null && (
        <div className="h-2 rounded-full bg-[#090B14] overflow-hidden border border-white/10">
          <div
            className={`h-full transition-all duration-150 ${
              state.revealedCorrectIndex !== null
                ? 'bg-slate-600'
                : timeLeftSec <= 5
                ? 'bg-rose-500'
                : timeLeftSec <= 10
                ? 'bg-amber-400'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${state.revealedCorrectIndex !== null ? 0 : progressPct}%` }}
          />
        </div>
      )}

      {/* Correct Answer Burst Effect */}
      {burstPoints !== null && (
        <div className="rounded-2xl border border-emerald-400/60 bg-gradient-to-r from-emerald-950/90 via-emerald-900/70 to-teal-950/90 p-3.5 flex items-center justify-center gap-2.5 text-emerald-200 font-extrabold shadow-lg shadow-emerald-950/50 animate-bounce">
          <Sparkles className="w-5 h-5 text-emerald-300" />
          <span>{copy.correctAnswerBurst}</span>
          <span className="font-mono-nums text-lg text-white">+{burstPoints}</span>
        </div>
      )}

      {/* Active Question Card */}
      {q && state.winnerId === null ? (
        <div className="rounded-2xl border border-white/10 bg-[#090B14] p-5 md:p-6 space-y-5">
          <h3 className="text-lg md:text-2xl font-extrabold text-white leading-relaxed text-center">
            {q.promptAr}
          </h3>

          {/* Scrambled Arabic Letter Tiles for ar_scramble */}
          {q.scrambledLetters && q.scrambledLetters.length > 0 && (
            <div className="space-y-2 text-center">
              <div className="text-xs font-semibold text-slate-400">
                {copy.scrambledLettersHint}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {q.scrambledLetters.map((letter, idx) => (
                  <span
                    key={`${letter}-${idx}`}
                    className="w-11 h-11 rounded-xl bg-gradient-to-b from-violet-600/30 to-blue-600/20 border border-violet-400/40 text-white text-lg font-extrabold flex items-center justify-center shadow-inner"
                  >
                    {letter}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Answer Options */}
          <div
            className={`grid gap-3 ${
              q.options.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {q.options.map((opt, idx) => {
              const isMyPick = myAnswer?.optionIndex === idx;
              const isRevealed = state.revealedCorrectIndex !== null;
              const isCorrectOption = isRevealed && state.revealedCorrectIndex === idx;
              const isMyWrongPick = isRevealed && isMyPick && !isCorrectOption;

              let btnClass =
                'border-white/15 bg-[#111528] hover:border-violet-400 hover:bg-violet-600/15 text-white';
              if (isCorrectOption) {
                btnClass =
                  'border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/50';
              } else if (isMyWrongPick) {
                btnClass = 'border-rose-500 bg-rose-500/20 text-rose-100';
              } else if (isMyPick) {
                btnClass = 'border-violet-400 bg-violet-600/25 text-white';
              } else if (optionsLocked) {
                btnClass = 'border-white/10 bg-[#111528]/60 text-slate-400';
              }

              return (
                <button
                  key={`${q.id}-${idx}`}
                  type="button"
                  disabled={optionsLocked}
                  onClick={() => onAction('answer', { optionIndex: idx })}
                  className={`min-h-[56px] px-4 py-3 rounded-xl border text-sm md:text-base font-bold flex items-center justify-between gap-3 transition-all text-start cursor-pointer disabled:cursor-default ${btnClass}`}
                >
                  <span className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-lg bg-white/10 text-xs font-mono-nums font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="leading-snug">{opt}</span>
                  </span>
                  {isCorrectOption && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                  {isMyWrongPick && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Feedback / Waiting / Reveal Explanation */}
          {myAnswer && state.revealedCorrectIndex === null && (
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
                  : copy.wrongAnswerMsg}
              </span>
              <span className="text-slate-300 text-xs">
                {Object.keys(state.answeredBy).length}/{participants.length}{' '}
                {lang === 'ar' ? 'أجابوا' : 'answered'}
              </span>
            </div>
          )}

          {isTimeExpired && !myAnswer && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm font-bold text-amber-200 text-center">
              {copy.timeUpMsg}
            </div>
          )}

          {state.revealedCorrectIndex !== null && (
            <div className="rounded-xl border border-blue-500/35 bg-blue-950/35 p-4 space-y-1.5">
              {state.explanationAr && (
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed font-semibold">
                  💡 {state.explanationAr}
                </p>
              )}
              <p className="text-xs text-blue-300 font-bold">{copy.nextQuestionSoon}</p>
            </div>
          )}
        </div>
      ) : null}

      {/* Live / End-of-Round Player Standings Leaderboard */}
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
                  isMe
                    ? 'border-violet-500/50 bg-violet-600/15'
                    : 'border-white/10 bg-[#111528]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-lg text-xs font-mono-nums font-extrabold flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                        : idx === 1
                        ? 'bg-slate-400/20 text-slate-200 border border-slate-400/30'
                        : idx === 2
                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                        : 'bg-white/5 text-slate-400'
                    }`}
                  >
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
                      {lang === 'ar'
                        ? `${entry.correctCount} إجابات صحيحة`
                        : `${entry.correctCount} correct`}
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
