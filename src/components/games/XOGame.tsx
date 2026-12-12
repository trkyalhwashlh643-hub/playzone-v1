import React from 'react';
import type { Language, RoomParticipant, XOState } from '../../../shared/types';
import { playTone } from '../../lib/sound';

interface XOGameProps {
  lang: Language;
  state: XOState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function XOGame({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: XOGameProps) {
  const activePlayerId = state.players[state.turnSymbol];
  const isMyTurn = activePlayerId === currentUserId && !state.winnerId && !state.isDraw;
  const playerX = participants.find((p) => p.userId === state.players.X);
  const playerO = participants.find((p) => p.userId === state.players.O);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
        <div
          className={`p-3 rounded-xl border ${
            state.turnSymbol === 'X' && !state.winnerId && !state.isDraw
              ? 'border-violet-500 bg-violet-600/20'
              : 'border-white/10 bg-[#090B14]'
          }`}
        >
          <div className="text-xs text-slate-400">X</div>
          <div className="font-bold text-white truncate">{playerX?.displayName || 'Player X'}</div>
        </div>
        <div
          className={`p-3 rounded-xl border ${
            state.turnSymbol === 'O' && !state.winnerId && !state.isDraw
              ? 'border-blue-500 bg-blue-600/20'
              : 'border-white/10 bg-[#090B14]'
          }`}
        >
          <div className="text-xs text-slate-400">O</div>
          <div className="font-bold text-white truncate">{playerO?.displayName || 'Player O'}</div>
        </div>
      </div>

      <div className="text-center text-sm font-bold text-slate-200">
        {state.winnerId
          ? lang === 'ar'
            ? `الفائز: ${participants.find((p) => p.userId === state.winnerId)?.displayName || ''}`
            : `Winner: ${participants.find((p) => p.userId === state.winnerId)?.displayName || ''}`
          : state.isDraw
          ? lang === 'ar'
            ? 'تعادل!'
            : 'Draw!'
          : isMyTurn
          ? lang === 'ar'
            ? `دورك (${state.turnSymbol})`
            : `Your turn (${state.turnSymbol})`
          : lang === 'ar'
          ? `بانتظار حركة ${state.turnSymbol}...`
          : `Waiting for ${state.turnSymbol}...`}
      </div>

      <div
        className={`grid gap-3 mx-auto ${
          state.size === 4 ? 'grid-cols-4 max-w-[340px]' : 'grid-cols-3 max-w-[300px]'
        }`}
        dir="ltr"
      >
        {state.board.map((cell, idx) => {
          const isWinCell = state.winLine?.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              disabled={!isMyTurn || cell !== null}
              onClick={() => {
                playTone(540, 75);
                onAction('place', { index: idx });
              }}
              className={`aspect-square min-h-[68px] rounded-2xl border text-3xl font-extrabold flex items-center justify-center transition-all cursor-pointer ${
                isWinCell
                  ? 'border-emerald-400 bg-emerald-500/20'
                  : cell === null && isMyTurn
                  ? 'border-white/15 bg-[#090B14] hover:border-violet-500 hover:bg-violet-600/10'
                  : 'border-white/10 bg-[#090B14]'
              }`}
            >
              {cell === 'X' && <span className="text-violet-400">X</span>}
              {cell === 'O' && <span className="text-blue-400">O</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
