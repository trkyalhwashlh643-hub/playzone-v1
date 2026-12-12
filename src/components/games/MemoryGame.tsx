import React from 'react';
import type { Language, MemoryState, RoomParticipant } from '../../../shared/types';
import { playSuccessChime, playTone } from '../../lib/sound';

interface MemoryGameProps {
  lang: Language;
  state: MemoryState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function MemoryGame({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: MemoryGameProps) {
  const activePlayer = participants[state.turnIndex % participants.length];
  const isMyTurn = activePlayer?.userId === currentUserId && !state.winnerId;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10 text-sm">
        <span className="font-bold text-white">
          {state.winnerId
            ? lang === 'ar'
              ? `الفائز: ${participants.find((p) => p.userId === state.winnerId)?.displayName || ''}`
              : `Winner: ${participants.find((p) => p.userId === state.winnerId)?.displayName || ''}`
            : isMyTurn
            ? lang === 'ar'
              ? 'دورك لاكتشاف بطاقتين'
              : 'Your turn to flip 2 cards'
            : `${lang === 'ar' ? 'دور:' : 'Turn:'} ${activePlayer?.displayName || ''}`}
        </span>
        <span className="font-mono-nums text-xs text-slate-400">
          {lang === 'ar' ? 'المحاولات:' : 'Moves:'} {state.moves} ·{' '}
          {state.matchedIndices.length / 2}/{state.gridSize / 2}
        </span>
      </div>

      <div
        className={`grid gap-2.5 mx-auto ${
          state.gridSize === 36 ? 'grid-cols-6 max-w-[420px]' : 'grid-cols-4 max-w-[340px]'
        }`}
        dir="ltr"
      >
        {Array.from({ length: state.gridSize }, (_, idx) => {
          const isMatched = state.matchedIndices.includes(idx);
          const isFlipped = state.flippedIndices.includes(idx);
          const symbol = state.revealedValues[idx];

          return (
            <button
              key={idx}
              type="button"
              disabled={!isMyTurn || isMatched || isFlipped || state.flippedIndices.length >= 2}
              onClick={() => {
                playTone(620, 60);
                onAction('flip', { index: idx });
              }}
              className={`aspect-square rounded-xl border text-2xl flex items-center justify-center transition-all cursor-pointer ${
                isMatched
                  ? 'border-emerald-400/60 bg-emerald-600/20'
                  : isFlipped
                  ? 'border-violet-400 bg-violet-600/25'
                  : isMyTurn
                  ? 'border-white/15 bg-[#12172E] hover:border-blue-400'
                  : 'border-white/10 bg-[#090B14]'
              }`}
            >
              {symbol ? (
                <span>{symbol}</span>
              ) : (
                <span className="text-xs font-bold text-violet-400/50">PZ</span>
              )}
            </button>
          );
        })}
      </div>
      {state.winnerId === currentUserId && (
        <span
          className="hidden"
          ref={(el) => {
            if (el) playSuccessChime();
          }}
        />
      )}
    </div>
  );
}
