import React from 'react';
import { Dices, Star } from 'lucide-react';
import type { Language, LudoColor, LudoState, RoomParticipant } from '../../../shared/types';
import { playSuccessChime, playTone } from '../../lib/sound';

interface LudoBoardProps {
  lang: Language;
  state: LudoState;
  participants: RoomParticipant[];
  currentUserId: string;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

// 15x15 coordinates (row, col) for the 52-cell global clockwise Ludo track
const TRACK_COORDS: [number, number][] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const HOME_COLUMNS: Record<LudoColor, [number, number][]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  blue: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  green: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
};

const YARD_SPOTS: Record<LudoColor, [number, number][]> = {
  red: [[1.6, 1.6], [1.6, 3.6], [3.6, 1.6], [3.6, 3.6]],
  blue: [[1.6, 10.6], [1.6, 12.6], [3.6, 10.6], [3.6, 12.6]],
  yellow: [[10.6, 10.6], [10.6, 12.6], [12.6, 10.6], [12.6, 12.6]],
  green: [[10.6, 1.6], [10.6, 3.6], [12.6, 1.6], [12.6, 3.6]],
};

const START_OFFSETS = [0, 13, 26, 39];
const SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const COLOR_HEX: Record<LudoColor, { bg: string; border: string; text: string }> = {
  red: { bg: '#EF4444', border: '#FCA5A5', text: 'text-rose-400' },
  blue: { bg: '#3B82F6', border: '#93C5FD', text: 'text-blue-400' },
  yellow: { bg: '#F59E0B', border: '#FDE68A', text: 'text-amber-400' },
  green: { bg: '#10B981', border: '#6EE7B7', text: 'text-emerald-400' },
};

export function LudoBoard({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: LudoBoardProps) {
  const activePlayers = participants.slice(0, 4);
  const currentPlayer = activePlayers[state.turnIndex];
  const isMyTurn = currentPlayer?.userId === currentUserId && !state.winnerId;

  const myTokens = state.tokens[currentUserId] || [];
  const legalIds =
    isMyTurn && state.hasRolled && state.diceValue !== null
      ? myTokens
          .filter((t) => (t.progress === -1 ? state.diceValue === 6 : t.progress + state.diceValue! <= 58))
          .map((t) => t.id)
      : [];

  function getCoord(seatIndex: number, color: LudoColor, tokenId: number, progress: number): [number, number] {
    if (progress === -1) return YARD_SPOTS[color][tokenId];
    if (progress >= 58) return [7, 7];
    if (progress >= 52) return HOME_COLUMNS[color][progress - 52];
    const gIdx = (START_OFFSETS[seatIndex] + progress) % 52;
    return TRACK_COORDS[gIdx];
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10">
        <div className="text-sm font-semibold text-slate-200">
          {lang === 'ar' ? state.lastActionAr : state.lastActionEn}
        </div>
        <div className="flex items-center gap-3">
          {state.diceValue !== null && (
            <div className="px-3 py-1.5 rounded-lg bg-[#161B33] border border-violet-500/40 font-mono-nums font-extrabold text-lg text-violet-300">
              🎲 {state.diceValue}
            </div>
          )}
          <button
            type="button"
            disabled={!isMyTurn || state.hasRolled}
            onClick={() => {
              playTone(440, 80);
              onAction('roll');
            }}
            className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-2 cursor-pointer"
          >
            <Dices className="w-4 h-4" />
            <span>{lang === 'ar' ? 'ارمِ النرد' : 'Roll Dice'}</span>
          </button>
        </div>
      </div>

      {/* Player turn badges */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {activePlayers.map((p, idx) => {
          const color = state.colors[p.userId] || 'red';
          const isTurn = idx === state.turnIndex && !state.winnerId;
          const finishedCount = (state.tokens[p.userId] || []).filter((t) => t.progress === 58).length;
          return (
            <div
              key={p.userId}
              className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                isTurn
                  ? 'border-violet-400 bg-violet-600/20'
                  : 'border-white/10 bg-[#090B14]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: COLOR_HEX[color].bg }}
                />
                <span className="font-bold text-white truncate">{p.displayName}</span>
              </div>
              <span className="font-mono-nums text-slate-300 shrink-0">{finishedCount}/4</span>
            </div>
          );
        })}
      </div>

      {/* 15x15 Ludo Board */}
      <div className="w-full max-w-[460px] mx-auto aspect-square relative rounded-2xl overflow-hidden border border-white/15 bg-[#0D1224] select-none" dir="ltr">
        <div className="grid grid-cols-15 grid-rows-15 w-full h-full">
          {Array.from({ length: 225 }, (_, i) => {
            const r = Math.floor(i / 15);
            const c = i % 15;

            // Corner Yards
            const isRedYard = r < 6 && c < 6;
            const isBlueYard = r < 6 && c > 8;
            const isGreenYard = r > 8 && c < 6;
            const isYellowYard = r > 8 && c > 8;
            const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;

            let bg = 'bg-[#121830]';
            if (isRedYard) bg = 'bg-rose-950/60';
            else if (isBlueYard) bg = 'bg-blue-950/60';
            else if (isYellowYard) bg = 'bg-amber-950/55';
            else if (isGreenYard) bg = 'bg-emerald-950/60';
            else if (isCenter) bg = 'bg-violet-950/70';
            else if (r === 7 && c >= 1 && c <= 5) bg = 'bg-rose-600/35';
            else if (c === 7 && r >= 1 && r <= 5) bg = 'bg-blue-600/35';
            else if (r === 7 && c >= 9 && c <= 13) bg = 'bg-amber-500/35';
            else if (c === 7 && r >= 9 && r <= 13) bg = 'bg-emerald-600/35';
            else if (r === 6 && c === 1) bg = 'bg-rose-500/50';
            else if (r === 1 && c === 8) bg = 'bg-blue-500/50';
            else if (r === 8 && c === 13) bg = 'bg-amber-500/50';
            else if (r === 13 && c === 6) bg = 'bg-emerald-500/50';

            const trackIdx = TRACK_COORDS.findIndex(([tr, tc]) => tr === r && tc === c);
            const isSafe = trackIdx !== -1 && SAFE_GLOBAL.has(trackIdx);

            return (
              <div
                key={i}
                className={`${bg} border-[0.5px] border-white/10 flex items-center justify-center`}
              >
                {isSafe && <Star className="w-2.5 h-2.5 text-white/40" />}
                {r === 7 && c === 7 && <span className="text-xs">🏆</span>}
              </div>
            );
          })}
        </div>

        {/* Tokens Overlay */}
        {activePlayers.map((p) => {
          const color = state.colors[p.userId] || 'red';
          const tokens = state.tokens[p.userId] || [];
          return tokens.map((t) => {
            const [row, col] = getCoord(p.seatIndex, color, t.id, t.progress);
            const isMovable = p.userId === currentUserId && legalIds.includes(t.id);
            const offsetJitter = (t.id - 1.5) * (t.progress >= 0 ? 1.2 : 0);
            return (
              <button
                key={`${p.userId}_${t.id}`}
                type="button"
                disabled={!isMovable}
                onClick={() => {
                  if (isMovable) {
                    playSuccessChime();
                    onAction('move', { tokenId: t.id });
                  }
                }}
                style={{
                  top: `${((row + 0.5) / 15) * 100}%`,
                  left: `${((col + 0.5) / 15) * 100}%`,
                  transform: `translate(calc(-50% + ${offsetJitter}px), calc(-50% + ${offsetJitter}px))`,
                  backgroundColor: COLOR_HEX[color].bg,
                  borderColor: COLOR_HEX[color].border,
                }}
                className={`absolute w-[5.8%] h-[5.8%] min-w-[18px] min-h-[18px] rounded-full border-2 shadow-md transition-all duration-200 flex items-center justify-center text-[9px] font-bold text-white ${
                  isMovable
                    ? 'z-30 ring-4 ring-white/80 scale-125 cursor-pointer animate-bounce'
                    : 'z-20 cursor-default'
                }`}
                title={`${p.displayName} #${t.id + 1}`}
              >
                {t.id + 1}
              </button>
            );
          });
        })}
      </div>
    </div>
  );
}
