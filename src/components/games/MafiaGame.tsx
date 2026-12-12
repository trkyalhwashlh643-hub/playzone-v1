import React, { useState } from 'react';
import { Eye, EyeOff, Moon, Shield, Skull, Sun, Vote } from 'lucide-react';
import type { Language, MafiaPublicState, MafiaRole, RoomParticipant } from '../../../shared/types';
import { playTone } from '../../lib/sound';

interface MafiaGameProps {
  lang: Language;
  state: MafiaPublicState;
  participants: RoomParticipant[];
  currentUserId: string;
  isHost: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

const ROLE_LABELS: Record<MafiaRole, { ar: string; en: string; color: string }> = {
  mafia: { ar: 'مافيا', en: 'Mafia', color: 'text-rose-400' },
  doctor: { ar: 'طبيب', en: 'Doctor', color: 'text-emerald-400' },
  detective: { ar: 'محقق', en: 'Detective', color: 'text-blue-400' },
  villager: { ar: 'مواطن', en: 'Villager', color: 'text-violet-300' },
};

export function MafiaGame({
  lang,
  state,
  participants,
  currentUserId,
  onAction,
}: MafiaGameProps) {
  const [hideRole, setHideRole] = useState(false);
  const isAlive = state.aliveIds.includes(currentUserId);
  const myRole = state.myRole;
  const isNight = state.phase.startsWith('night_');

  const canActNight =
    isAlive &&
    ((state.phase === 'night_mafia' && myRole === 'mafia') ||
      (state.phase === 'night_doctor' && myRole === 'doctor') ||
      (state.phase === 'night_detective' && myRole === 'detective')) &&
    !state.actedThisPhase.includes(currentUserId);

  const canVote = isAlive && state.phase === 'day_vote' && !state.votes[currentUserId];

  return (
    <div className="space-y-5">
      {/* Phase Banner */}
      <div
        className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isNight
            ? 'bg-indigo-950/40 border-violet-500/30'
            : 'bg-amber-950/20 border-amber-500/30'
        }`}
      >
        <div className="flex items-center gap-3">
          {isNight ? (
            <Moon className="w-5 h-5 text-violet-400 shrink-0" />
          ) : (
            <Sun className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <div>
            <div className="text-xs text-slate-400">
              {lang === 'ar' ? `الجولة ${state.round}` : `Round ${state.round}`}
            </div>
            <div className="font-bold text-white text-sm">
              {lang === 'ar' ? state.lastEventAr : state.lastEventEn}
            </div>
          </div>
        </div>

        {myRole && (
          <div className="flex items-center gap-2 bg-[#090B14] px-3.5 py-2 rounded-xl border border-white/10">
            <span className="text-xs text-slate-400">
              {lang === 'ar' ? 'دورك:' : 'Role:'}
            </span>
            <span className={`text-sm font-extrabold ${ROLE_LABELS[myRole].color}`}>
              {hideRole ? '••••' : lang === 'ar' ? ROLE_LABELS[myRole].ar : ROLE_LABELS[myRole].en}
            </span>
            <button
              type="button"
              onClick={() => setHideRole(!hideRole)}
              className="text-slate-400 hover:text-white p-1"
              title="Toggle role privacy"
            >
              {hideRole ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            </button>
          </div>
        )}
      </div>

      {state.detectiveResult && (
        <div className="p-3.5 rounded-xl bg-blue-950/40 border border-blue-500/40 text-sm text-blue-200 flex items-center gap-2">
          <Shield className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'ar'
              ? `نتيجة التحقيق: ${
                  participants.find((p) => p.userId === state.detectiveResult!.targetId)?.displayName
                } ${state.detectiveResult.isMafia ? 'من المافيا!' : 'بريء.'}`
              : `Investigation: ${
                  participants.find((p) => p.userId === state.detectiveResult!.targetId)?.displayName
                } is ${state.detectiveResult.isMafia ? 'MAFIA!' : 'NOT Mafia.'}`}
          </span>
        </div>
      )}

      {/* Action guidance */}
      {state.phase === 'day_discuss' && isAlive && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10">
          <span className="text-sm text-slate-300">
            {lang === 'ar'
              ? 'ناقشوا في الدردشة ثم انتقلوا للتصويت.'
              : 'Discuss in room chat, then open the vote.'}
          </span>
          <button
            type="button"
            onClick={() => onAction('start_vote')}
            className="min-h-[40px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Vote className="w-4 h-4" />
            <span>{lang === 'ar' ? 'ابدأ التصويت' : 'Open Vote'}</span>
          </button>
        </div>
      )}

      {/* Players Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {participants.map((p) => {
          const alive = state.aliveIds.includes(p.userId);
          const elim = state.eliminated.find((e) => e.userId === p.userId);
          const isMafiaAlly = state.mafiaTeamIds?.includes(p.userId);
          const voteCount = Object.values(state.votes).filter((v) => v === p.userId).length;

          const selectable =
            alive &&
            ((canActNight && (state.phase !== 'night_detective' || p.userId !== currentUserId)) ||
              (canVote && p.userId !== currentUserId));

          return (
            <button
              key={p.userId}
              type="button"
              disabled={!selectable}
              onClick={() => {
                playTone(380, 90);
                if (canActNight) onAction('night_pick', { targetId: p.userId });
                else if (canVote) onAction('vote', { targetId: p.userId });
              }}
              className={`p-3.5 rounded-2xl border text-start transition-all ${
                !alive
                  ? 'border-white/5 bg-[#090B14]/50 opacity-55'
                  : selectable
                  ? 'border-violet-500/50 bg-[#141933] hover:border-violet-400 cursor-pointer'
                  : 'border-white/10 bg-[#090B14]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white text-sm truncate">{p.displayName}</span>
                {!alive && <Skull className="w-4 h-4 text-rose-400 shrink-0" />}
              </div>
              <div className="mt-1.5 text-xs text-slate-400 flex items-center justify-between">
                <span>
                  {!alive && elim
                    ? lang === 'ar'
                      ? ROLE_LABELS[elim.role].ar
                      : ROLE_LABELS[elim.role].en
                    : isMafiaAlly
                    ? lang === 'ar'
                      ? 'حليف مافيا'
                      : 'Mafia Ally'
                    : alive
                    ? lang === 'ar'
                      ? 'على قيد الحياة'
                      : 'Alive'
                    : ''}
                </span>
                {state.phase === 'day_vote' && voteCount > 0 && (
                  <span className="font-mono-nums text-amber-400 font-bold">{voteCount}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {canVote && (
        <button
          type="button"
          onClick={() => onAction('vote', { targetId: 'skip' })}
          className="w-full min-h-[42px] rounded-xl border border-white/15 bg-[#090B14] hover:bg-white/5 text-slate-300 text-xs font-bold cursor-pointer"
        >
          {lang === 'ar' ? 'تخطي التصويت' : 'Skip Vote'}
        </button>
      )}
    </div>
  );
}
