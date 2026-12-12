import React, { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Flag,
  Gift,
  MessageCircle,
  Search,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  FriendRequest,
  GiftItem,
  Language,
  PublicUser,
  UserProfile,
} from '../../shared/types';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';
import { PlayerAvatar } from './BrandAndAvatars';

interface FriendsAndPlayersViewProps {
  lang: Language;
  currentUser: UserProfile;
  gifts: GiftItem[];
  onUserUpdated: (user: UserProfile) => void;
  onOpenDm?: (peer: PublicUser) => void;
  onShowToast: (msg: string) => void;
}

interface IncomingReqItem extends FriendRequest {
  user: PublicUser;
}

export function FriendsAndPlayersView({
  lang,
  currentUser,
  gifts,
  onUserUpdated,
  onOpenDm,
  onShowToast,
}: FriendsAndPlayersViewProps) {
  const copy = t(lang);
  const [friends, setFriends] = useState<PublicUser[]>([]);
  const [incoming, setIncoming] = useState<IncomingReqItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicUser[]>([]);
  const [leaderboard, setLeaderboard] = useState<PublicUser[]>([]);
  const [giftTarget, setGiftTarget] = useState<PublicUser | null>(null);
  const [reportTarget, setReportTarget] = useState<PublicUser | null>(null);
  const [reportReason, setReportReason] = useState('Harassment');
  const [reportDetails, setReportDetails] = useState('');

  async function loadAll() {
    try {
      const [frRes, lbRes, searchRes] = await Promise.all([
        apiFetch<{ friends: PublicUser[]; incomingRequests: IncomingReqItem[] }>('/api/friends'),
        apiFetch<{ players: PublicUser[] }>('/api/leaderboard'),
        apiFetch<{ players: PublicUser[] }>(`/api/players?q=${encodeURIComponent(searchQuery)}`),
      ]);
      setFriends(frRes.friends);
      setIncoming(frRes.incomingRequests);
      setLeaderboard(lbRes.players);
      setSearchResults(searchRes.players);
    } catch {
      // Handled silently or via toast
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ players: PublicUser[] }>(
        `/api/players?q=${encodeURIComponent(searchQuery)}`,
      );
      setSearchResults(res.players);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleAddFriend(targetUserId: string) {
    try {
      await apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      onShowToast(lang === 'ar' ? 'تم إرسال طلب الصداقة' : 'Friend request sent');
      loadAll();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleRespond(requestId: string, action: 'accept' | 'decline') {
    try {
      await apiFetch('/api/friends/respond', {
        method: 'POST',
        body: JSON.stringify({ requestId, action }),
      });
      onShowToast(
        action === 'accept'
          ? lang === 'ar'
            ? 'تمت إضافة الصديق'
            : 'Friend added'
          : lang === 'ar'
          ? 'تم رفض الطلب'
          : 'Request declined',
      );
      loadAll();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleBlock(targetUserId: string) {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/security/block', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      onUserUpdated(res.user);
      onShowToast(lang === 'ar' ? 'تم حظر المستخدم بنجاح' : 'User blocked');
      loadAll();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleSendGift(giftId: string) {
    if (!giftTarget) return;
    try {
      const res = await apiFetch<{ sender: UserProfile }>('/api/gifts/send', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: giftTarget.id, giftId }),
      });
      onUserUpdated(res.sender);
      onShowToast(lang === 'ar' ? 'تم إرسال الهدية!' : 'Gift sent!');
      setGiftTarget(null);
      loadAll();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await apiFetch('/api/security/report', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId: reportTarget.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      onShowToast(lang === 'ar' ? 'تم استلام البلاغ، شكراً لحفاظك على أمان المجتمع' : 'Report submitted');
      setReportTarget(null);
      setReportDetails('');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  const friendIds = new Set(friends.map((f) => f.id));

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">{copy.friendsTitle}</h1>
          <p className="text-sm text-slate-400 mt-1">
            {lang === 'ar'
              ? 'ابحث عن اللاعبين، أرسل طلبات الصداقة، وأهدِ الهدايا الافتراضية.'
              : 'Find players, manage friend requests, and send virtual gifts.'}
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full md:w-96">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={copy.searchPlayers}
              className="w-full min-h-[44px] ps-10 pe-4 rounded-xl bg-[#111528] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            {lang === 'ar' ? 'بحث' : 'Search'}
          </button>
        </form>
      </div>

      {incoming.length > 0 && (
        <section className="rounded-2xl border border-violet-500/30 bg-[#111528] p-5 space-y-4">
          <h2 className="text-lg font-bold text-white">{copy.pendingRequests}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incoming.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar avatarId={req.user.avatarId} frameId={req.user.frameId} size={44} />
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{req.user.displayName}</div>
                    <div className="text-xs text-slate-400 truncate">
                      @{req.user.username} · Lv.{req.user.level}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRespond(req.id, 'accept')}
                    className="min-h-[40px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{copy.accept}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(req.id, 'decline')}
                    className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{copy.decline}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
          <h2 className="text-lg font-bold text-white">{copy.myFriends}</h2>
          {friends.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              {lang === 'ar'
                ? 'لا يوجد أصدقاء بعد. ابحث عن لاعبين لإضافتهم.'
                : 'No friends yet. Search players to connect.'}
            </p>
          ) : (
            <div className="space-y-3">
              {friends.map((fr) => (
                <div
                  key={fr.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      avatarId={fr.avatarId}
                      frameId={fr.frameId}
                      size={44}
                      isOnline={fr.isOnline}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{fr.displayName}</div>
                      <div className="text-xs text-slate-400 truncate">
                        @{fr.username} · {copy.level} {fr.level} · {fr.wins} {copy.wins}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenDm && (
                      <button
                        type="button"
                        onClick={() => onOpenDm(fr)}
                        title={copy.dmTitle}
                        className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 flex items-center justify-center cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setGiftTarget(fr)}
                      title={copy.sendGift}
                      className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 text-violet-300 flex items-center justify-center cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportTarget(fr)}
                      title={copy.reportUser}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBlock(fr.id)}
                      title={copy.blockUser}
                      className="min-h-[40px] min-w-[40px] rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <Ban className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
          <h2 className="text-lg font-bold text-white">
            {searchQuery.trim()
              ? lang === 'ar'
                ? 'نتائج البحث'
                : 'Search Results'
              : lang === 'ar'
              ? 'اللاعبون المسجلون'
              : 'Registered Players'}
          </h2>
          {searchResults.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              {lang === 'ar' ? 'لم يتم العثور على لاعبين مطابقين.' : 'No matching players found.'}
            </p>
          ) : (
            <div className="space-y-3">
              {searchResults.map((p) => {
                const isFriend = friendIds.has(p.id);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#090B14] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar avatarId={p.avatarId} frameId={p.frameId} size={42} isOnline={p.isOnline} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{p.displayName}</div>
                        <div className="text-xs text-slate-400 truncate">
                          @{p.username} · Lv.{p.level} · {p.xp} XP
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isFriend ? (
                        <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1 px-2">
                          <UserCheck className="w-4 h-4" />
                          {lang === 'ar' ? 'صديق' : 'Friend'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddFriend(p.id)}
                          className="min-h-[40px] px-3 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{copy.addFriend}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReportTarget(p)}
                        title={copy.reportUser}
                        className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                      >
                        <Flag className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-amber-400" />
          <h2 className="text-lg font-bold text-white">{copy.leaderboard}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 text-xs">
                <th className="py-2.5 px-3 text-start">#</th>
                <th className="py-2.5 px-3 text-start">{copy.displayName}</th>
                <th className="py-2.5 px-3 text-end">{copy.level}</th>
                <th className="py-2.5 px-3 text-end">{copy.xp}</th>
                <th className="py-2.5 px-3 text-end">{copy.wins}</th>
                <th className="py-2.5 px-3 text-end">{copy.charm}</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((player, idx) => (
                <tr
                  key={player.id}
                  className={`border-b border-white/5 ${
                    player.id === currentUser.id ? 'bg-violet-600/10' : ''
                  }`}
                >
                  <td className="py-3 px-3 font-mono-nums font-bold text-slate-300">{idx + 1}</td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar avatarId={player.avatarId} frameId={player.frameId} size={32} />
                      <span className="font-semibold text-white">{player.displayName}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-end font-mono-nums text-blue-300">{player.level}</td>
                  <td className="py-3 px-3 text-end font-mono-nums text-slate-300">{player.xp}</td>
                  <td className="py-3 px-3 text-end font-mono-nums text-emerald-400">{player.wins}</td>
                  <td className="py-3 px-3 text-end font-mono-nums text-violet-300">{player.charmPoints}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {giftTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {copy.sendGift} — {giftTarget.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setGiftTarget(null)}
                className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {gifts.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendGift(g.id)}
                  className="min-h-[52px] px-4 py-3 rounded-xl bg-[#090B14] border border-white/10 hover:border-violet-500 flex items-center justify-between cursor-pointer"
                >
                  <div className="text-start">
                    <div className="font-bold text-white">
                      {lang === 'ar' ? g.nameAr : g.nameEn}
                    </div>
                    <div className="text-xs text-slate-400">
                      +{g.charmValue} {copy.charm}
                    </div>
                  </div>
                  <span className="font-mono-nums font-bold text-amber-400">{g.price} 🪙</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitReport}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {copy.reportUser}: {reportTarget.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.reportReason}
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
              >
                <option value="Harassment">{lang === 'ar' ? 'إساءة أو مضايقة' : 'Harassment'}</option>
                <option value="Cheating">{lang === 'ar' ? 'غش أو تلاعب' : 'Cheating / Exploiting'}</option>
                <option value="Spam">{lang === 'ar' ? 'رسائل مزعجة' : 'Spam'}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.reportDetails}
              </label>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#090B14] border border-white/15 text-white text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold"
              >
                {copy.submitReport}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
