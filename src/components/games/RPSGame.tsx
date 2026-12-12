import React from 'react';
import { Hand, Scissors, Shield } from 'lucide-react';
import type { Language, RoomParticipant, RPSState } from '../../../shared/types';
import { playTone } from '../../lib/sound';

interface RPSGameProps {
  lang: Language;
  state: RPSState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const CHOICES: {
  id: 'rock' | 'paper' | 'scissors';
  ar: string;
  en: string;
  emoji: string;
}[] = [
  { id: 'rock', ar: 'حجر', en: 'Rock', emoji: '🪨' },
  { id: 'paper', ar: 'ورقة', en: 'Paper', emoji: '📄' },
  { id: 'scissors', ar: 'مقص', en: 'Scissors', emoji: '✂️' },
];

export function RPSGame({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: RPSGameProps) {
  const p0 = participants[0];
  const p1 = participants[1];
  const hasCommitted = state.committedIds.includes(currentUserId);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        {[p0, p1].map(
          (p) =>
            p && (
              <div
                key={p.userId}
                className="p-4 rounded-2xl bg-[#090B14] border border-white/10 text-center space-y-1"
              >
                <div className="text-sm font-bold text-white truncate">{p.displayName}</div>
                <div className="text-3xl font-extrabold font-mono-nums text-violet-400">
                  {p.score}
                </div>
                <div className="text-xs text-slate-400">
                  {state.committedIds.includes(p.userId)
                    ? lang === 'ar'
                      ? 'تم الاختيار'
                      : 'Locked in'
                    : lang === 'ar'
                    ? 'يفكر...'
                    : 'Choosing...'}
                </div>
              </div>
            ),
        )}
      </div>

      {state.lastReveal && p0 && p1 && (
        <div className="p-4 rounded-2xl bg-[#161B33] border border-violet-500/30 text-center space-y-2">
          <div className="text-xs text-slate-400">
            {lang === 'ar' ? 'نتيجة الجولة السابقة' : 'Previous Round Reveal'}
          </div>
          <div className="flex items-center justify-center gap-8 text-3xl">
            <span>{CHOICES.find((c) => c.id === state.lastReveal!.choices[p0.userId])?.emoji}</span>
            <span className="text-sm font-bold text-slate-400">VS</span>
            <span>{CHOICES.find((c) => c.id === state.lastReveal!.choices[p1.userId])?.emoji}</span>
          </div>
          <div className="text-sm font-bold text-emerald-400">
            {state.lastReveal.roundWinnerId
              ? `${
                  participants.find((p) => p.userId === state.lastReveal!.roundWinnerId)?.displayName
                } ${lang === 'ar' ? 'فاز بالجولة!' : 'won the round!'}`
              : lang === 'ar'
              ? 'تعادل في هذه الجولة'
              : 'Round Draw'}
          </div>
        </div>
      )}

      {!state.winnerId && (
        <div className="space-y-3">
          <div className="text-center text-sm font-semibold text-slate-300">
            {lang === 'ar'
              ? `الجولة ${state.round} (الأفضل من ${state.bestOf})`
              : `Round ${state.round} (Best of ${state.bestOf})`}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {CHOICES.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={hasCommitted}
                onClick={() => {
                  playTone(520, 75);
                  onAction('choose', { choice: c.id });
                }}
                className="min-h-[96px] p-4 rounded-2xl border border-white/15 bg-[#090B14] hover:border-violet-500 hover:bg-violet-600/15 disabled:opacity-45 flex flex-col items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span className="text-3xl">{c.emoji}</span>
                <span className="text-sm font-bold text-white">
                  {lang === 'ar' ? c.ar : c.en}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <Shield className="w-3.5 h-3.5" />
          {lang === 'ar' ? 'اختيار مشفر حتى يكشف الطرفان' : 'Simultaneous secret reveal'}
        </span>
        <Hand className="w-3.5 h-3.5" />
        <Scissors className="w-3.5 h-3.5" />
      </div>
    </div>
  );
}
