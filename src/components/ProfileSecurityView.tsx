import React, { useEffect, useState } from 'react';
import { Award, Flame, History, LogOut, Save, Shield, UserX } from 'lucide-react';
import type { Language, MatchRecord, PrivacySettings, UserProfile } from '../../shared/types';
import type { CountryOption, GameCatalogEntry } from '../../server/gameData';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';
import { PlayerAvatar, PROFILE_BACKGROUNDS } from './BrandAndAvatars';
import { getCountryMeta, MedalItem, RankTierText } from './ClanBadge';

interface ProfileSecurityViewProps {
  lang: Language;
  user: UserProfile;
  countries: CountryOption[];
  gamesCatalog: GameCatalogEntry[];
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onShowToast: (msg: string) => void;
}

export function ProfileSecurityView({
  lang,
  user,
  countries,
  gamesCatalog,
  onUserUpdated,
  onLogout,
  onShowToast,
}: ProfileSecurityViewProps) {
  const copy = t(lang);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [country, setCountry] = useState(user.country || 'SA');
  const [privacy, setPrivacy] = useState<PrivacySettings>(user.privacy);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(user.displayName);
    setBio(user.bio);
    setCountry(user.country || 'SA');
    setPrivacy(user.privacy);
  }, [user]);

  useEffect(() => {
    apiFetch<{ matches: MatchRecord[] }>('/api/matches')
      .then((res) => setMatches(res.matches))
      .catch(() => {});
  }, [user.gamesPlayed]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio, country, privacy }),
      });
      onUserUpdated(res.user);
      onShowToast(lang === 'ar' ? 'تم حفظ الملف وإعدادات الخصوصية' : 'Profile & privacy saved');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    } finally {
      setSaving(false);
    }
  }

  async function handleUnblock(targetUserId: string) {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/security/unblock', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      onUserUpdated(res.user);
      onShowToast(lang === 'ar' ? 'تم إلغاء الحظر' : 'User unblocked');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  const xpProgress = user.xp % 200;
  const xpPct = Math.min(100, Math.round((xpProgress / 200) * 100));
  const countryMeta = getCountryMeta(user.country, countries);
  const bgImg = PROFILE_BACKGROUNDS[user.backgroundId || 'bg_default'];
  const gameRankEntries = Object.entries(user.gameRanks || {});

  return (
    <div className="space-y-8">
      <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#111528] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        {bgImg && (
          <>
            <img
              src={bgImg}
              alt="Profile theme background"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#090B14]/90 via-[#090B14]/75 to-[#090B14]/85" />
          </>
        )}

        <div className="relative z-10 flex items-center gap-5">
          <PlayerAvatar avatarId={user.avatarId} frameId={user.frameId} size={80} isOnline />
          <div className="space-y-1.5">
            <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <span>{user.displayName}</span>
              <span title={lang === 'ar' ? countryMeta.nameAr : countryMeta.nameEn}>
                {countryMeta.flag}
              </span>
            </h1>
            <div className="text-sm text-slate-300 flex flex-wrap items-center gap-2">
              <span>@{user.username}</span>
              <span>·</span>
              <span>
                {copy.level} {user.level}
              </span>
              <span>·</span>
              <RankTierText tier={user.rankTier} lang={lang} points={user.rankPoints} />
              <span>·</span>
              <span>
                {user.wins} {copy.wins} / {user.gamesPlayed} {copy.matches}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-amber-300 font-bold font-mono-nums">
                <Flame className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {copy.arabicPoints}: {user.arabicPoints.toLocaleString()}
                </span>
              </span>
            </div>
            <div className="w-56 max-w-full">
              <div className="flex justify-between text-xs text-slate-300 mb-1 font-mono-nums">
                <span>XP {xpProgress}/200</span>
                <span>{xpPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#090B14] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 to-blue-500"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
            {user.medals.length > 0 && (
              <div className="pt-2 flex flex-wrap items-center gap-4">
                {user.medals.map((m) => (
                  <MedalItem key={m} medalKey={m} lang={lang} />
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="relative z-10 min-h-[44px] px-5 rounded-xl border border-rose-500/30 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 text-sm font-bold flex items-center gap-2 self-start md:self-center cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{copy.signOut}</span>
        </button>
      </div>

      {/* Per-Game Ranks Card */}
      <section className="rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4">
        <div className="flex items-center gap-2 text-white font-bold">
          <Award className="w-5 h-5 text-amber-400" />
          <span>{copy.perGameRanks}</span>
        </div>
        {gameRankEntries.length === 0 ? (
          <p className="text-sm text-slate-400">
            {lang === 'ar'
              ? 'العب مباريات في أي لعبة لبناء تصنيفك الخاص بكل لعبة.'
              : 'Play matches in any game to unlock per-game ranks.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {gameRankEntries.map(([gId, stat]) => {
              const gm = gamesCatalog.find((g) => g.id === gId);
              return (
                <div
                  key={gId}
                  className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 space-y-1.5"
                >
                  <div className="font-bold text-white text-sm truncate">
                    {gm ? (lang === 'ar' ? gm.nameAr : gm.nameEn) : gId}
                  </div>
                  <div className="text-xs">
                    <RankTierText tier={stat.tier} lang={lang} points={stat.points} />
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono-nums">
                    {stat.wins} {copy.wins} / {stat.gamesPlayed} {copy.matches}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-5"
        >
          <h2 className="text-lg font-bold text-white">{copy.editProfile}</h2>
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-1.5">
              {copy.displayName}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={32}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-1.5">
              {copy.country}
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
            >
              {countries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {lang === 'ar' ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-1.5">{copy.bio}</label>
            <textarea
              rows={2}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#090B14] border border-white/15 text-white text-sm"
            />
          </div>

          <div className="pt-2 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-white font-bold">
              <Shield className="w-4 h-4 text-blue-400" />
              <span>{copy.privacySettings}</span>
            </div>

            {(
              [
                ['profilePublic', copy.privacyPublic],
                ['allowFriendRequests', copy.privacyFriendReq],
                ['allowRoomInvites', copy.privacyRoomInvites],
                ['showOnline', copy.privacyOnline],
                ['minorSafeMode', copy.minorSafeMode],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#090B14] border border-white/10 cursor-pointer"
              >
                <span className="text-sm text-slate-200">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(privacy[key])}
                  onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                  className="w-5 h-5 accent-violet-500 rounded"
                />
              </label>
            ))}

            <div className="p-3 rounded-xl bg-[#090B14] border border-white/10 space-y-2">
              <label className="block text-xs font-semibold text-slate-300">
                {copy.allowDmLabel}
              </label>
              <select
                value={privacy.allowDirectMessages || 'everyone'}
                onChange={(e) =>
                  setPrivacy({
                    ...privacy,
                    allowDirectMessages: e.target.value as 'everyone' | 'friends' | 'none',
                  })
                }
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#111528] border border-white/15 text-xs text-white"
              >
                <option value="everyone">{copy.dmEveryone}</option>
                <option value="friends">{copy.dmFriends}</option>
                <option value="none">{copy.dmNone}</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{copy.saveChanges}</span>
          </button>
        </form>

        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4">
            <div className="flex items-center gap-2 text-white font-bold">
              <UserX className="w-4 h-4 text-rose-400" />
              <span>{copy.blockedUsers}</span>
            </div>
            {user.blockedIds.length === 0 ? (
              <p className="text-sm text-slate-400">
                {lang === 'ar' ? 'لا يوجد مستخدمون محظورون.' : 'No blocked users.'}
              </p>
            ) : (
              <div className="space-y-2">
                {user.blockedIds.map((bid) => (
                  <div
                    key={bid}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#090B14] border border-white/10"
                  >
                    <span className="text-sm font-mono-nums text-slate-300">{bid}</span>
                    <button
                      type="button"
                      onClick={() => handleUnblock(bid)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                    >
                      {copy.unblock}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4">
            <div className="flex items-center gap-2 text-white font-bold">
              <History className="w-4 h-4 text-violet-400" />
              <span>{copy.matchHistory}</span>
            </div>
            {matches.length === 0 ? (
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'لم تلعب أي مباراة بعد. انضم إلى غرفة أو ابدأ لعبة!'
                  : 'No matches recorded yet. Join a room or start playing!'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {matches.map((m) => {
                  const me = m.players.find((p) => p.userId === user.id);
                  return (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-white text-sm uppercase">{m.gameType}</div>
                        <div className="text-xs text-slate-400">
                          {m.mode} · {new Date(m.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-end font-mono-nums">
                        <div
                          className={`text-sm font-bold ${
                            me?.result === 'win'
                              ? 'text-emerald-400'
                              : me?.result === 'draw'
                              ? 'text-amber-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {me?.result === 'win'
                            ? lang === 'ar'
                              ? 'فوز'
                              : 'WIN'
                            : me?.result === 'draw'
                            ? lang === 'ar'
                              ? 'تعادل'
                              : 'DRAW'
                            : lang === 'ar'
                            ? 'خسارة'
                            : 'LOSS'}
                        </div>
                        <div className="text-xs text-slate-400">
                          +{me?.result === 'win' ? m.coinsAwarded : Math.floor(m.coinsAwarded * 0.2)} 🪙
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
