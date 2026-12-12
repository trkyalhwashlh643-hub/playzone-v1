import React, { useState } from 'react';
import { Delete, CornerDownLeft } from 'lucide-react';
import type { Language, RoomParticipant, WordGuessState } from '../../../shared/types';
import { playSuccessChime, playTone } from '../../lib/sound';

interface WordGuessGameProps {
  lang: Language;
  state: WordGuessState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const KEYS_EN = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

const KEYS_AR = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ENTER', 'ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'DEL'],
];

export function WordGuessGame({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: WordGuessGameProps) {
  const [draft, setDraft] = useState('');
  const myAttempts = state.attemptsByPlayer[currentUserId] || [];
  const finished = Boolean(state.winnerId) || myAttempts.length >= state.maxAttempts;

  function submitGuess() {
    if (draft.length !== state.wordLength || finished) return;
    playTone(500, 70);
    onAction('guess', { guess: draft });
    setDraft('');
  }

  function handleKey(key: string) {
    if (finished) return;
    if (key === 'DEL') {
      setDraft((d) => d.slice(0, -1));
      return;
    }
    if (key === 'ENTER') {
      submitGuess();
      return;
    }
    if (draft.length < state.wordLength) {
      setDraft((d) => d + key);
    }
  }

  const keysLayout = state.lang === 'ar' ? KEYS_AR : KEYS_EN;

  // Color map for keyboard keys
  const letterStatus: Record<string, 'correct' | 'present' | 'absent'> = {};
  for (const att of myAttempts) {
    for (let i = 0; i < att.guess.length; i++) {
      const ch = att.guess[i];
      const fb = att.feedback[i];
      if (fb === 'correct') letterStatus[ch] = 'correct';
      else if (fb === 'present' && letterStatus[ch] !== 'correct') letterStatus[ch] = 'present';
      else if (!letterStatus[ch]) letterStatus[ch] = 'absent';
    }
  }

  if (state.winnerId === currentUserId) {
    playSuccessChime();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>
          {state.lang === 'ar' ? 'خمن الكلمة من 5 حروف' : 'Guess the 5-letter secret word'}
        </span>
        <span className="font-mono-nums">
          {myAttempts.length}/{state.maxAttempts}
        </span>
      </div>

      {state.revealedWord && (
        <div className="p-3 rounded-xl bg-violet-950/40 border border-violet-500/40 text-center text-sm font-bold text-white">
          {lang === 'ar' ? 'الكلمة السرية:' : 'Secret Word:'}{' '}
          <span className="text-amber-300 tracking-widest">{state.revealedWord}</span>
        </div>
      )}

      {/* 6 x 5 Grid */}
      <div className="space-y-2 max-w-[300px] mx-auto" dir={state.lang === 'ar' ? 'rtl' : 'ltr'}>
        {Array.from({ length: state.maxAttempts }, (_, r) => {
          const attempt = myAttempts[r];
          const isCurrent = r === myAttempts.length && !finished;
          return (
            <div key={r} className="grid grid-cols-5 gap-2">
              {Array.from({ length: state.wordLength }, (_, c) => {
                const char = attempt ? attempt.guess[c] : isCurrent ? draft[c] || '' : '';
                const fb = attempt?.feedback[c];
                const bg =
                  fb === 'correct'
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : fb === 'present'
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : fb === 'absent'
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : char
                    ? 'bg-[#161B33] border-violet-500 text-white'
                    : 'bg-[#090B14] border-white/10 text-white';

                return (
                  <div
                    key={c}
                    className={`aspect-square rounded-xl border-2 flex items-center justify-center text-xl font-extrabold ${bg}`}
                  >
                    {char}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Physical input fallback for Arabic/English */}
      {!finished && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitGuess();
          }}
          className="flex gap-2 max-w-[320px] mx-auto"
        >
          <input
            type="text"
            maxLength={state.wordLength}
            value={draft}
            onChange={(e) =>
              setDraft(state.lang === 'en' ? e.target.value.toUpperCase() : e.target.value)
            }
            placeholder={state.lang === 'ar' ? 'أو اكتب الكلمة هنا...' : 'Or type word here...'}
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white text-center font-bold"
          />
          <button
            type="submit"
            disabled={draft.length !== state.wordLength}
            className="min-h-[42px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
          >
            {lang === 'ar' ? 'تأكيد' : 'Submit'}
          </button>
        </form>
      )}

      {/* On-screen Keyboard */}
      <div className="space-y-1.5 max-w-lg mx-auto" dir="ltr">
        {keysLayout.map((row, ri) => (
          <div key={ri} className="flex justify-center gap-1">
            {row.map((k) => {
              const st = letterStatus[k];
              const cls =
                st === 'correct'
                  ? 'bg-emerald-600 text-white'
                  : st === 'present'
                  ? 'bg-amber-600 text-white'
                  : st === 'absent'
                  ? 'bg-slate-800/70 text-slate-500'
                  : 'bg-[#171C36] hover:bg-violet-600/40 text-slate-100';
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKey(k)}
                  className={`min-h-[40px] ${
                    k === 'ENTER' || k === 'DEL' ? 'px-2.5' : 'flex-1 max-w-[38px]'
                  } rounded-lg text-xs font-bold flex items-center justify-center cursor-pointer ${cls}`}
                >
                  {k === 'DEL' ? (
                    <Delete className="w-4 h-4" />
                  ) : k === 'ENTER' ? (
                    <CornerDownLeft className="w-4 h-4" />
                  ) : (
                    k
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Room progress */}
      {participants.length > 1 && (
        <div className="flex flex-wrap gap-3 text-xs text-slate-400 justify-center">
          {participants.map((p) => (
            <span key={p.userId}>
              {p.displayName}: {(state.attemptsByPlayer[p.userId] || []).length}/{state.maxAttempts}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
