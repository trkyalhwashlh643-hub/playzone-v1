import React, { useEffect, useState } from 'react';
import {
  Bot,
  Crown,
  Play,
  Plus,
  Shield,
  Swords,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  DifficultyLevel,
  GameId,
  Language,
  RoomPublicView,
  Tournament,
  UserProfile,
} from '../../shared/types';
import type { GameCatalogEntry } from '../../server/gameData';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';

interface TournamentsViewProps {
  lang: Language;
  currentUser: UserProfile;
  gamesCatalog: GameCatalogEntry[];
  onOpenRoom: (room: RoomPublicView) => void;
  onShowToast: (msg: string) => void;
}

export function TournamentsView({
  lang,
  currentUser,
  gamesCatalog,
  onOpenRoom,
  onShowToast,
}: TournamentsViewProps) {
  const copy = t(lang);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selected, setSelected] = useState<Tournament | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [gameType, setGameType] = useState<GameId>('ar2_million_questions');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('intermediate');
  const [maxParticipants, setMaxParticipants] = useState<4 | 8 | 16>(4);
  const [mode, setMode] = useState<'solo' | 'clan'>('solo');
  const [prizeCoins, setPrizeCoins] = useState(500);

  async function loadTournaments() {
    try {
      const res = await apiFetch<{ tournaments: Tournament[] }>('/api/tournaments');
      setTournaments(res.tournaments);
      if (selected) {
        const refreshed = res.tournaments.find((x) => x.id === selected.id);
        if (refreshed) setSelected(refreshed);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadTournaments();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ tournament: Tournament }>('/api/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          title,
          gameType,
          difficulty,
          maxParticipants,
          mode,
          prizeCoins,
        }),
      });
      setShowCreate(false);
      setTitle('');
      setSelected(res.tournament);
      loadTournaments();
      onShowToast(lang === 'ar' ? 'تم إنشاء البطولة بنجاح!' : 'Tournament created!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleJoin(id: string) {
    try {
      const res = await apiFetch<{ tournament: Tournament }>(`/api/tournaments/${id}/join`, {
        method: 'POST',
      });
      setSelected(res.tournament);
      loadTournaments();
      onShowToast(lang === 'ar' ? 'تم تسجيلك في البطولة!' : 'Registered in tournament!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleFillBots(id: string) {
    try {
      const res = await apiFetch<{ tournament: Tournament }>(`/api/tournaments/${id}/fill-bots`, {
        method: 'POST',
      });
      setSelected(res.tournament);
      loadTournaments();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleStart(id: string) {
    try {
      const res = await apiFetch<{ tournament: Tournament }>(`/api/tournaments/${id}/start`, {
        method: 'POST',
      });
      setSelected(res.tournament);
      loadTournaments();
      onShowToast(lang === 'ar' ? 'انطلقت البطولة وتم إنشاء جدول المواجهات!' : 'Bracket started!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleLaunchMatch(trnId: string, matchId: string) {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(
        `/api/tournaments/${trnId}/matches/${matchId}/launch`,
        { method: 'POST' },
      );
      onOpenRoom(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  const participantName = (trn: Tournament, userId: string | null) => {
    if (!userId) return lang === 'ar' ? 'بانتظار المتأهل' : 'TBD';
    const p = trn.participants.find((x) => x.userId === userId);
    if (!p) return userId;
    return p.clanTag ? `[${p.clanTag}] ${p.displayName}` : p.displayName;
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-amber-500/25 bg-gradient-to-br from-[#1A1635] via-[#111528] to-[#0D1428] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-3xl font-extrabold text-white flex items-center gap-2.5">
            <Trophy className="w-7 h-7 text-amber-400" />
            <span>{copy.tournamentsTitle}</span>
          </h1>
          <p className="text-sm text-slate-300">
            {lang === 'ar'
              ? 'أنشئ بطولات خروج المغلوب لـ 4 أو 8 أو 16 لاعباً أو تحديات بين الكلانات مع جوائز عملات وميداليات الأبطال.'
              : 'Create 4, 8, or 16-player knockout tournaments (solo or clan mode) with verified brackets and champion awards.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-slate-950 font-extrabold text-sm flex items-center gap-2 self-start sm:self-center cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إنشاء بطولة جديدة' : 'Create Tournament'}</span>
        </button>
      </div>

      {/* Tournament Grid or Selected Bracket View */}
      {!selected ? (
        tournaments.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-12 text-center space-y-4">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto opacity-80" />
            <p className="text-sm text-slate-400">
              {lang === 'ar'
                ? 'لا توجد بطولات منشأة حالياً. أنشئ أول بطولة وأعلن التحدي!'
                : 'No tournaments yet. Create the first knockout tournament!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tournaments.map((trn) => {
              const gm = gamesCatalog.find((g) => g.id === trn.gameType);
              return (
                <button
                  key={trn.id}
                  type="button"
                  onClick={() => setSelected(trn)}
                  className="text-start rounded-2xl border border-white/10 hover:border-amber-400/50 bg-[#111528] p-5 space-y-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-extrabold text-white text-lg truncate">{trn.title}</h2>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                        trn.status === 'finished'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : trn.status === 'active'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-violet-500/20 text-violet-300'
                      }`}
                    >
                      {trn.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-300 flex flex-wrap gap-2">
                    <span>{lang === 'ar' ? gm?.nameAr : gm?.nameEn}</span>
                    <span>·</span>
                    <span>{trn.mode === 'clan' ? (lang === 'ar' ? 'كلانات' : 'Clan') : (lang === 'ar' ? 'فردي' : 'Solo')}</span>
                  </div>
                  <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs font-mono-nums text-slate-400">
                    <span>
                      {trn.participants.length}/{trn.maxParticipants}{' '}
                      {lang === 'ar' ? 'مشارك' : 'players'}
                    </span>
                    <span className="text-amber-300 font-bold">🏆 {trn.prizeCoins} 🪙</span>
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="min-h-[40px] px-4 rounded-xl bg-[#111528] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              ← {lang === 'ar' ? 'كل البطولات' : 'All Tournaments'}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {selected.status === 'registration' &&
                !selected.participants.some((p) => p.userId === currentUser.id) && (
                  <button
                    type="button"
                    onClick={() => handleJoin(selected.id)}
                    className="min-h-[42px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'تسجيل في البطولة' : 'Register'}</span>
                  </button>
                )}
              {selected.status === 'registration' &&
                selected.createdBy === currentUser.id &&
                selected.participants.length < selected.maxParticipants && (
                  <button
                    type="button"
                    onClick={() => handleFillBots(selected.id)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bot className="w-4 h-4 text-blue-400" />
                    <span>{lang === 'ar' ? 'إكمال بالبوتات' : 'Fill Remaining with Bots'}</span>
                  </button>
                )}
              {selected.status === 'registration' &&
                selected.createdBy === currentUser.id && (
                  <button
                    type="button"
                    onClick={() => handleStart(selected.id)}
                    className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'بدء جدول البطولة' : 'Start Bracket'}</span>
                  </button>
                )}
            </div>
          </div>

          {selected.winnerName && (
            <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-950/60 via-[#111528] to-violet-950/60 p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Crown className="w-8 h-8 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs text-amber-300 font-bold">
                    {lang === 'ar' ? 'بطل البطولة المتوّج' : 'Tournament Champion'}
                  </div>
                  <div className="text-xl font-extrabold text-white">{selected.winnerName}</div>
                </div>
              </div>
              <div className="text-sm font-mono-nums font-extrabold text-amber-300">
                +{selected.prizeCoins} 🪙 · +{selected.prizeXp} XP
              </div>
            </div>
          )}

          {/* Participants List */}
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
            <div className="flex items-center justify-between text-sm font-bold text-white">
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                <span>
                  {selected.title} ({selected.participants.length}/{selected.maxParticipants})
                </span>
              </span>
              <span className="text-xs font-mono-nums text-amber-300">
                🏆 {selected.prizeCoins} 🪙
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {selected.participants.map((p) => (
                <div
                  key={p.userId}
                  className="px-3 py-2 rounded-xl bg-[#090B14] border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5"
                >
                  {p.clanTag && <Shield className="w-3.5 h-3.5 text-violet-400" />}
                  <span>
                    {p.clanTag ? `[${p.clanTag}] ` : ''}
                    {p.displayName}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Knockout Bracket by Round */}
          {selected.matches.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Swords className="w-4 h-4 text-violet-400" />
                <span>{lang === 'ar' ? 'شجرة المواجهات المباشرة' : 'Knockout Bracket'}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {Array.from(new Set(selected.matches.map((m) => m.round)))
                  .sort((a, b) => a - b)
                  .map((round) => (
                    <div key={round} className="space-y-3">
                      <div className="text-xs font-extrabold text-violet-300 uppercase">
                        {lang === 'ar' ? `الجولة ${round}` : `Round ${round}`}
                      </div>
                      {selected.matches
                        .filter((m) => m.round === round)
                        .map((m) => {
                          const canLaunch =
                            m.status !== 'finished' &&
                            m.player1Id &&
                            m.player2Id &&
                            (m.player1Id === currentUser.id ||
                              m.player2Id === currentUser.id ||
                              selected.createdBy === currentUser.id);
                          return (
                            <div
                              key={m.id}
                              className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 space-y-2.5 text-xs"
                            >
                              <div
                                className={`font-bold flex items-center justify-between ${
                                  m.winnerId && m.winnerId === m.player1Id
                                    ? 'text-emerald-300'
                                    : 'text-white'
                                }`}
                              >
                                <span className="truncate">{participantName(selected, m.player1Id)}</span>
                                {m.winnerId === m.player1Id && <span>✓</span>}
                              </div>
                              <div className="border-t border-white/10" />
                              <div
                                className={`font-bold flex items-center justify-between ${
                                  m.winnerId && m.winnerId === m.player2Id
                                    ? 'text-emerald-300'
                                    : 'text-white'
                                }`}
                              >
                                <span className="truncate">{participantName(selected, m.player2Id)}</span>
                                {m.winnerId === m.player2Id && <span>✓</span>}
                              </div>
                              {canLaunch && (
                                <button
                                  type="button"
                                  onClick={() => handleLaunchMatch(selected.id, m.id)}
                                  className="w-full min-h-[34px] rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold cursor-pointer"
                                >
                                  {m.roomId
                                    ? lang === 'ar'
                                      ? 'دخول المباراة'
                                      : 'Enter Match'
                                    : lang === 'ar'
                                    ? 'بدء المواجهة'
                                    : 'Launch Match'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Tournament Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-white">
                {lang === 'ar' ? 'إنشاء بطولة جديدة' : 'New Tournament'}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {lang === 'ar' ? 'عنوان البطولة' : 'Title'}
              </label>
              <input
                type="text"
                required
                maxLength={48}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: كأس الأبطال الأسبوعي' : 'Weekly Champions Cup'}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {copy.selectGame}
              </label>
              <select
                value={gameType}
                onChange={(e) => setGameType(e.target.value as GameId)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              >
                {gamesCatalog.map((g) => (
                  <option key={g.id} value={g.id}>
                    {lang === 'ar' ? g.nameAr : g.nameEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {lang === 'ar' ? 'عدد المتنافسين' : 'Bracket Size'}
                </label>
                <select
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(Number(e.target.value) as 4 | 8 | 16)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
                >
                  <option value={4}>4</option>
                  <option value={8}>8</option>
                  <option value={16}>16</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {lang === 'ar' ? 'النمط' : 'Mode'}
                </label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as 'solo' | 'clan')}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
                >
                  <option value="solo">{lang === 'ar' ? 'فردي' : 'Solo'}</option>
                  <option value="clan">{lang === 'ar' ? 'كلانات' : 'Clan'}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {copy.chooseDifficulty}
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
                >
                  <option value="beginner">{copy.difficultyBeginner}</option>
                  <option value="intermediate">{copy.difficultyIntermediate}</option>
                  <option value="hard">{copy.difficultyHard}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {lang === 'ar' ? 'جائزة البطل (عملات)' : 'Prize Coins'}
                </label>
                <input
                  type="number"
                  min={100}
                  max={5000}
                  step={50}
                  value={prizeCoins}
                  onChange={(e) => setPrizeCoins(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm font-mono-nums text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[42px] px-4 rounded-xl bg-slate-800 text-xs font-bold text-slate-200"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                {copy.create}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
