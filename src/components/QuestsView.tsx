import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Coins, Flame, Sparkles, Target } from 'lucide-react';
import type { Language, QuestViewItem, UserProfile } from '../../shared/types';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';

interface QuestsViewProps {
  lang: Language;
  onUserUpdated: (user: UserProfile) => void;
  onShowToast: (msg: string) => void;
}

export function QuestsView({ lang, onUserUpdated, onShowToast }: QuestsViewProps) {
  const copy = t(lang);
  const [quests, setQuests] = useState<QuestViewItem[]>([]);
  const [tab, setTab] = useState<'daily' | 'weekly' | 'achievement'>('daily');
  const [claimingId, setClaimingId] = useState<string | null>(null);

  async function loadQuests() {
    try {
      const res = await apiFetch<{ quests: QuestViewItem[] }>('/api/quests');
      setQuests(res.quests);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadQuests();
  }, []);

  async function handleClaim(questId: string) {
    setClaimingId(questId);
    try {
      const res = await apiFetch<{ quest: QuestViewItem; user: UserProfile }>(
        `/api/quests/${questId}/claim`,
        { method: 'POST' },
      );
      onUserUpdated(res.user);
      setQuests((prev) => prev.map((q) => (q.id === questId ? res.quest : q)));
      onShowToast(
        lang === 'ar'
          ? `تم استلام +${res.quest.rewardCoins} عملة و +${res.quest.rewardXp} خبرة!`
          : `Claimed +${res.quest.rewardCoins} coins & +${res.quest.rewardXp} XP!`,
      );
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    } finally {
      setClaimingId(null);
    }
  }

  const visible = quests.filter((q) => q.type === tab);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#132136] via-[#111528] to-[#0D1428] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Target className="w-7 h-7 text-emerald-400" />
            <span>{copy.questsTitle}</span>
          </h1>
          <p className="text-sm text-slate-300">
            {lang === 'ar'
              ? 'أنجز المهام اليومية والأسبوعية وافتح الإنجازات لكسب عملات إضافية ونقاط خبرة ورانك.'
              : 'Complete daily quests, weekly challenges, and lifetime achievements for coins, XP, and rank points.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B14] border border-white/10 self-start md:self-center">
          {(
            [
              ['daily', lang === 'ar' ? 'يومية' : 'Daily'],
              ['weekly', lang === 'ar' ? 'أسبوعية' : 'Weekly'],
              ['achievement', lang === 'ar' ? 'إنجازات' : 'Achievements'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visible.map((q) => {
          const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
          return (
            <div
              key={q.id}
              className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-extrabold text-white">
                      {lang === 'ar' ? q.titleAr : q.titleEn}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {lang === 'ar' ? q.descAr : q.descEn}
                    </p>
                  </div>
                  {q.type === 'achievement' ? (
                    <Award className="w-5 h-5 text-amber-400 shrink-0" />
                  ) : (
                    <Flame className="w-5 h-5 text-emerald-400 shrink-0" />
                  )}
                </div>

                <div>
                  <div className="flex justify-between text-xs font-mono-nums text-slate-300 mb-1.5">
                    <span>
                      {q.progress} / {q.target}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#090B14] overflow-hidden border border-white/5">
                    <div
                      className={`h-full transition-all ${
                        q.completed ? 'bg-emerald-500' : 'bg-gradient-to-r from-violet-500 to-blue-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono-nums">
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+{q.rewardCoins}
                  </span>
                  <span className="text-blue-300 font-bold">+{q.rewardXp} XP</span>
                  <span className="text-violet-300 font-bold">+{q.rewardRankPoints} RP</span>
                </div>

                {q.claimed ? (
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تم الاستلام' : 'Claimed'}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!q.completed || claimingId === q.id}
                    onClick={() => handleClaim(q.id)}
                    className="min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'استلام الجائزة' : 'Claim'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
