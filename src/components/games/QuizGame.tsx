import React from 'react';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import type { Language, QuizState, RoomParticipant } from '../../../shared/types';
import { playSuccessChime, playTone } from '../../lib/sound';

interface QuizGameProps {
  lang: Language;
  state: QuizState;
  participants: RoomParticipant[];
  currentUserId: string;
  isHost: boolean;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
}

export function QuizGame({
  lang,
  state,
  participants,
  currentUserId,
  isHost,
  onAction,
}: QuizGameProps) {
  const q = state.currentQuestion;
  if (!q) return null;

  const myAnswer = state.answeredBy[currentUserId];
  const options = lang === 'ar' ? q.optionsAr : q.optionsEn;
  const allAnswered = Object.keys(state.answeredBy).length >= participants.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>{lang === 'ar' ? q.categoryAr : q.categoryEn}</span>
        <span className="font-mono-nums">
          {q.index + 1} / {q.total}
        </span>
      </div>

      <div className="p-6 rounded-2xl bg-[#090B14] border border-white/10 text-center">
        <h3 className="text-lg md:text-xl font-extrabold text-white leading-relaxed">
          {lang === 'ar' ? q.questionAr : q.questionEn}
        </h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((opt, idx) => {
          const isSelected = myAnswer?.optionIndex === idx;
          const isCorrectRevealed = state.revealedCorrectIndex === idx;
          const isWrongSelected =
            state.revealedCorrectIndex !== null && isSelected && !myAnswer?.isCorrect;

          let btnStyle =
            'border-white/15 bg-[#090B14] hover:border-violet-500 hover:bg-violet-600/15 text-white';
          if (isCorrectRevealed) {
            btnStyle = 'border-emerald-400 bg-emerald-600/25 text-emerald-200';
          } else if (isWrongSelected) {
            btnStyle = 'border-rose-400 bg-rose-600/25 text-rose-200';
          } else if (isSelected) {
            btnStyle = 'border-violet-400 bg-violet-600/30 text-white';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={Boolean(myAnswer)}
              onClick={() => {
                playTone(580, 80);
                onAction('answer', { optionIndex: idx });
              }}
              className={`min-h-[54px] px-4 py-3 rounded-xl border text-sm font-bold text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${btnStyle}`}
            >
              <span>{opt}</span>
              {isSelected && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            </button>
          );
        })}
      </div>

      {myAnswer && (
        <div className="text-center text-sm font-bold">
          {myAnswer.isCorrect ? (
            <span
              className="text-emerald-400"
              ref={(el) => {
                if (el) playSuccessChime();
              }}
            >
              {lang === 'ar'
                ? `إجابة صحيحة! +${myAnswer.pointsEarned} نقطة`
                : `Correct! +${myAnswer.pointsEarned} pts`}
            </span>
          ) : (
            <span className="text-rose-300">
              {lang === 'ar' ? 'إجابة خاطئة هذه المرة' : 'Incorrect this round'}
            </span>
          )}
        </div>
      )}

      {isHost && (allAnswered || state.revealedCorrectIndex !== null) && (
        <button
          type="button"
          onClick={() => onAction('next_question')}
          className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>
            {q.index + 1 >= q.total
              ? lang === 'ar'
                ? 'عرض النتيجة النهائية'
                : 'Finish Quiz'
              : lang === 'ar'
              ? 'السؤال التالي'
              : 'Next Question'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
