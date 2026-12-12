import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  LogOut,
  Plus,
  Search,
  Send,
  Shield,
  Swords,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  ClanColor,
  ClanDetailView,
  ClanEmblemId,
  ClanLeaderboardEntry,
  ClanPublicView,
  ClanRole,
  ClanWar,
  GameId,
  GlobalLeaderboardEntry,
  Language,
  LeaderboardPeriod,
  PublicUser,
  RoomPublicView,
  UserProfile,
} from '../../shared/types';
import type { CountryOption, GameCatalogEntry } from '../../server/gameData';
import {
  t,
  translateApiError,
  translateClanRole,
} from '../i18n';
import { apiFetch, createClanSocket } from '../lib/api';
import { PlayerAvatar } from './BrandAndAvatars';
import {
  CLAN_COLOR_STYLES,
  ClanEmblemBadge,
  getCountryMeta,
  MedalItem,
  RankTierText,
} from './ClanBadge';

export type GlobalSubTab = 'players' | 'clans' | 'top_clans' | 'wars';

interface GlobalHubViewProps {
  lang: Language;
  currentUser: UserProfile;
  countries: CountryOption[];
  gamesCatalog: GameCatalogEntry[];
  clanEmblems: readonly ClanEmblemId[];
  clanColors: readonly ClanColor[];
  initialSubTab?: GlobalSubTab;
  onUserUpdated: (user: UserProfile) => void;
  onOpenRoom: (room: RoomPublicView) => void;
  onOpenTournaments?: () => void;
  onShowToast: (msg: string) => void;
}

export function GlobalHubView({
  lang,
  currentUser,
  countries,
  gamesCatalog,
  clanEmblems,
  clanColors,
  initialSubTab = 'players',
  onUserUpdated,
  onOpenRoom,
  onOpenTournaments,
  onShowToast,
}: GlobalHubViewProps) {
  const copy = t(lang);
  const [subTab, setSubTab] = useState<GlobalSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Global Player Leaderboard state
  const [playerPeriod, setPlayerPeriod] = useState<LeaderboardPeriod>('all');
  const [playerGameFilter, setPlayerGameFilter] = useState<GameId | 'all'>('all');
  const [playerCountryFilter, setPlayerCountryFilter] = useState<string>('all');
  const [globalPlayers, setGlobalPlayers] = useState<GlobalLeaderboardEntry[]>([]);

  // Clan Leaderboard state
  const [clanPeriod, setClanPeriod] = useState<'weekly' | 'monthly' | 'all'>('all');
  const [topClans, setTopClans] = useState<ClanLeaderboardEntry[]>([]);

  // Clans Directory & Detail state
  const [clansQuery, setClansQuery] = useState('');
  const [clansList, setClansList] = useState<ClanPublicView[]>([]);
  const [selectedClan, setSelectedClan] = useState<ClanDetailView | null>(null);
  const [clanChatText, setClanChatText] = useState('');
  const clanChatEndRef = useRef<HTMLDivElement | null>(null);
  const clanWsRef = useRef<WebSocket | null>(null);

  // Create Clan Modal state
  const [showCreateClanModal, setShowCreateClanModal] = useState(false);
  const [newClanName, setNewClanName] = useState('');
  const [newClanTag, setNewClanTag] = useState('');
  const [newClanDesc, setNewClanDesc] = useState('');
  const [newClanEmblem, setNewClanEmblem] = useState<ClanEmblemId>('dragon');
  const [newClanColor, setNewClanColor] = useState<ClanColor>('violet');

  // Invite Friend to Clan Modal state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [friends, setFriends] = useState<PublicUser[]>([]);

  // Clan Wars state
  const [wars, setWars] = useState<ClanWar[]>([]);
  const [showChallengeModal, setShowChallengeModal] = useState(false);
  const [warOpponentId, setWarOpponentId] = useState('');
  const [warGameType, setWarGameType] = useState<GameId>('xo');
  const [warBestOf, setWarBestOf] = useState<3 | 5>(3);
  const [warTitle, setWarTitle] = useState('');

  async function loadGlobalPlayers() {
    try {
      const res = await apiFetch<{ entries: GlobalLeaderboardEntry[] }>(
        `/api/leaderboards/global?period=${playerPeriod}&game=${playerGameFilter}&country=${encodeURIComponent(playerCountryFilter)}`,
      );
      setGlobalPlayers(res.entries);
    } catch {
      // ignore
    }
  }

  async function loadTopClans() {
    try {
      const res = await apiFetch<{ entries: ClanLeaderboardEntry[] }>(
        `/api/leaderboards/clans?period=${clanPeriod}`,
      );
      setTopClans(res.entries);
    } catch {
      // ignore
    }
  }

  async function loadClansDirectory(q = clansQuery) {
    try {
      const res = await apiFetch<{ clans: ClanPublicView[] }>(
        `/api/clans?q=${encodeURIComponent(q)}`,
      );
      setClansList(res.clans);
    } catch {
      // ignore
    }
  }

  async function loadWars() {
    try {
      const res = await apiFetch<{ wars: ClanWar[] }>('/api/clan-wars');
      setWars(res.wars);
    } catch {
      // ignore
    }
  }

  async function openClanDetail(clanId: string) {
    try {
      const res = await apiFetch<{ clan: ClanDetailView }>(`/api/clans/${clanId}`);
      setSelectedClan(res.clan);
      setSubTab('clans');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  useEffect(() => {
    if (subTab === 'players') loadGlobalPlayers();
  }, [subTab, playerPeriod, playerGameFilter, playerCountryFilter]);

  useEffect(() => {
    if (subTab === 'top_clans') loadTopClans();
  }, [subTab, clanPeriod]);

  useEffect(() => {
    if (subTab === 'clans') loadClansDirectory();
  }, [subTab]);

  useEffect(() => {
    if (subTab === 'wars') {
      loadWars();
      loadClansDirectory('');
    }
  }, [subTab]);

  // Live Clan WebSocket subscription when viewing a Clan Page
  useEffect(() => {
    if (!selectedClan) {
      clanWsRef.current?.close();
      clanWsRef.current = null;
      return;
    }
    const ws = createClanSocket(selectedClan.id, (msg: unknown) => {
      const data = msg as { type?: string; clan?: ClanDetailView; error?: string };
      if (data.type === 'clan:state' && data.clan && data.clan.id === selectedClan.id) {
        setSelectedClan(data.clan);
      } else if (data.type === 'error' && data.error) {
        onShowToast(translateApiError(data.error, lang));
      }
    });
    clanWsRef.current = ws;
    return () => {
      ws?.close();
      clanWsRef.current = null;
    };
  }, [selectedClan?.id]);

  useEffect(() => {
    clanChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedClan?.chat.length]);

  async function handleCreateClan(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ clan: ClanDetailView; user: UserProfile }>('/api/clans', {
        method: 'POST',
        body: JSON.stringify({
          name: newClanName,
          tag: newClanTag,
          description: newClanDesc,
          emblemId: newClanEmblem,
          color: newClanColor,
        }),
      });
      onUserUpdated(res.user);
      setShowCreateClanModal(false);
      setNewClanName('');
      setNewClanTag('');
      setNewClanDesc('');
      setSelectedClan(res.clan);
      loadClansDirectory('');
      onShowToast(lang === 'ar' ? 'تم إنشاء الكلان بنجاح!' : 'Clan created!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleRequestJoin(clanId: string) {
    try {
      await apiFetch(`/api/clans/${clanId}/request`, { method: 'POST' });
      onShowToast(lang === 'ar' ? 'تم إرسال طلب الانضمام إلى قادة الكلان' : 'Join request sent');
      openClanDetail(clanId);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleRespondJoinRequest(clanId: string, requestId: string, action: 'accept' | 'decline') {
    try {
      const res = await apiFetch<{ clan: ClanDetailView }>(
        `/api/clans/${clanId}/requests/${requestId}/respond`,
        {
          method: 'POST',
          body: JSON.stringify({ action }),
        },
      );
      setSelectedClan(res.clan);
      loadClansDirectory();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function openInviteModal() {
    setShowInviteModal(true);
    try {
      const res = await apiFetch<{ friends: PublicUser[] }>('/api/friends');
      setFriends(res.friends);
    } catch {
      // ignore
    }
  }

  async function handleInviteFriend(clanId: string, targetUserId: string) {
    try {
      await apiFetch(`/api/clans/${clanId}/invite`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      onShowToast(lang === 'ar' ? 'تم إرسال دعوة الكلان' : 'Clan invite sent');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleUpdateRole(clanId: string, targetUserId: string, role: ClanRole) {
    try {
      const res = await apiFetch<{ clan: ClanDetailView }>(
        `/api/clans/${clanId}/members/${targetUserId}/role`,
        {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        },
      );
      setSelectedClan(res.clan);
      onShowToast(lang === 'ar' ? 'تم تحديث الصلاحية' : 'Member role updated');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleKickMember(clanId: string, targetUserId: string) {
    try {
      const res = await apiFetch<{ clan: ClanDetailView }>(
        `/api/clans/${clanId}/members/${targetUserId}`,
        { method: 'DELETE' },
      );
      setSelectedClan(res.clan);
      loadClansDirectory();
      onShowToast(lang === 'ar' ? 'تم طرد العضو من الكلان' : 'Member removed from clan');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleLeaveClan(clanId: string) {
    try {
      const res = await apiFetch<{ user: UserProfile }>(`/api/clans/${clanId}/leave`, {
        method: 'POST',
      });
      onUserUpdated(res.user);
      setSelectedClan(null);
      loadClansDirectory('');
      onShowToast(lang === 'ar' ? 'لقد غادرت الكلان' : 'You left the clan');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleSendClanChat(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClan || !clanChatText.trim()) return;
    const text = clanChatText;
    setClanChatText('');
    if (clanWsRef.current && clanWsRef.current.readyState === WebSocket.OPEN) {
      clanWsRef.current.send(JSON.stringify({ type: 'clan:chat', text }));
      return;
    }
    try {
      const res = await apiFetch<{ clan: ClanDetailView }>(`/api/clans/${selectedClan.id}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setSelectedClan(res.clan);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleOpenChallengeModal(preselectClanId = '') {
    const res = await apiFetch<{ clans: ClanPublicView[] }>('/api/clans').catch(() => ({
      clans: clansList,
    }));
    setClansList(res.clans);
    const eligibleOpponents = res.clans.filter((c) => c.id !== currentUser.clanId);
    setWarOpponentId(preselectClanId || eligibleOpponents[0]?.id || '');
    setShowChallengeModal(true);
  }

  async function handleSubmitWarChallenge(e: React.FormEvent) {
    e.preventDefault();
    if (!warOpponentId) return;
    try {
      await apiFetch<{ war: ClanWar }>('/api/clan-wars', {
        method: 'POST',
        body: JSON.stringify({
          targetClanId: warOpponentId,
          gameType: warGameType,
          bestOf: warBestOf,
          title: warTitle,
        }),
      });
      setShowChallengeModal(false);
      setWarTitle('');
      setSubTab('wars');
      loadWars();
      onShowToast(lang === 'ar' ? 'تم إرسال تحدي حرب الكلانات!' : 'Clan War challenge sent!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleRespondWar(warId: string, action: 'accept' | 'decline') {
    try {
      await apiFetch(`/api/clan-wars/${warId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      loadWars();
      onShowToast(
        action === 'accept'
          ? lang === 'ar'
            ? 'بدأت الحرب! يمكن للأعضاء دخول غرفة المواجهة الآن.'
            : 'War accepted! Members can now launch the war match.'
          : lang === 'ar'
          ? 'تم رفض التحدي'
          : 'War declined',
      );
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleLaunchWarRoom(warId: string) {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/clan-wars/${warId}/launch-room`, {
        method: 'POST',
      });
      onOpenRoom(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const myClanInfo = clansList.find((c) => c.id === currentUser.clanId) || null;
  const myClanRole =
    myClanInfo?.members.find((m) => m.userId === currentUser.id)?.role ||
    (selectedClan?.id === currentUser.clanId
      ? selectedClan.members.find((m) => m.userId === currentUser.id)?.role
      : undefined);

  return (
    <div className="space-y-6">
      {/* Header + 4 Sub-tabs */}
      <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">{copy.globalHubTitle}</h1>
          <p className="text-sm text-slate-400 mt-1">{copy.globalHubSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#090B14] border border-white/10">
          {(
            [
              { id: 'players', label: copy.tabTopPlayers, icon: Trophy },
              { id: 'clans', label: copy.tabClans, icon: Shield },
              { id: 'top_clans', label: copy.tabTopClans, icon: Crown },
              { id: 'wars', label: copy.tabClanWars, icon: Swords },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setSubTab(id);
                  if (id !== 'clans') setSelectedClan(null);
                }}
                className={`min-h-[42px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-blue-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. GLOBAL TOP 100 PLAYERS */}
      {subTab === 'players' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 md:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-amber-400" />
              <h2 className="text-xl font-extrabold text-white">{copy.top100Title}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Period Selector */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B14] border border-white/10">
                {(
                  [
                    ['weekly', copy.periodWeekly],
                    ['monthly', copy.periodMonthly],
                    ['yearly', copy.periodYearly],
                    ['all', copy.periodAll],
                  ] as const
                ).map(([p, label]) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlayerPeriod(p)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      playerPeriod === p
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Per-Game Filter */}
              <select
                value={playerGameFilter}
                onChange={(e) => setPlayerGameFilter(e.target.value as GameId | 'all')}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-xs font-bold text-white"
              >
                <option value="all">{copy.allGames}</option>
                {gamesCatalog.map((g) => (
                  <option key={g.id} value={g.id}>
                    {lang === 'ar' ? g.nameAr : g.nameEn}
                  </option>
                ))}
              </select>

              {/* Country Filter */}
              <select
                value={playerCountryFilter}
                onChange={(e) => setPlayerCountryFilter(e.target.value)}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-xs font-bold text-white"
              >
                <option value="all">{copy.allCountries}</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>

              {onOpenTournaments && (
                <button
                  type="button"
                  onClick={onOpenTournaments}
                  className="min-h-[42px] px-3.5 rounded-xl bg-amber-500/15 border border-amber-400/35 hover:bg-amber-500/25 text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{copy.tournamentsShort}</span>
                </button>
              )}
            </div>
          </div>

          {globalPlayers.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              {lang === 'ar'
                ? 'لا توجد نتائج مسجلة لهذه الفترة أو اللعبة بعد. العب أول مباراة لتظهر في التصنيف العالمي!'
                : 'No ranked matches recorded for this period/game yet. Play a match to enter the global rankings!'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-3 px-3 text-start">#</th>
                    <th className="py-3 px-3 text-start">{copy.displayName}</th>
                    <th className="py-3 px-3 text-start">{copy.country}</th>
                    <th className="py-3 px-3 text-start">{copy.rankTier}</th>
                    <th className="py-3 px-3 text-end">{copy.rankPoints}</th>
                    <th className="py-3 px-3 text-end">{copy.wins}</th>
                    <th className="py-3 px-3 text-end">{copy.medals}</th>
                  </tr>
                </thead>
                <tbody>
                  {globalPlayers.map((entry) => {
                    const countryMeta = getCountryMeta(entry.country, countries);
                    return (
                      <tr
                        key={entry.userId}
                        className={`border-b border-white/5 ${
                          entry.userId === currentUser.id ? 'bg-violet-600/12' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-3.5 px-3 font-mono-nums font-extrabold text-white">
                          {entry.rank}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            <PlayerAvatar
                              avatarId={entry.avatarId}
                              frameId={entry.frameId}
                              size={36}
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-white flex items-center gap-1.5">
                                <span className="truncate">{entry.displayName}</span>
                                {entry.clanTag && (
                                  <span className="text-xs font-mono-nums text-violet-300">
                                    [{entry.clanTag}]
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-400">
                                @{entry.username} · Lv.{entry.level}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-slate-200 whitespace-nowrap">
                          <span className="me-1.5">{countryMeta.flag}</span>
                          <span className="text-xs">
                            {lang === 'ar' ? countryMeta.nameAr : countryMeta.nameEn}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-xs whitespace-nowrap">
                          <RankTierText tier={entry.rankTier} lang={lang} />
                        </td>
                        <td className="py-3.5 px-3 text-end font-mono-nums font-extrabold text-amber-300">
                          {entry.rankPoints.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-3 text-end font-mono-nums text-emerald-400">
                          {entry.wins}/{entry.gamesPlayed}
                        </td>
                        <td className="py-3.5 px-3 text-end whitespace-nowrap">
                          {entry.medal ? (
                            <MedalItem medalKey={entry.medal} lang={lang} />
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 2. CLANS DIRECTORY & CLAN PROFILE PAGE */}
      {subTab === 'clans' && !selectedClan && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadClansDirectory(clansQuery);
              }}
              className="flex items-center gap-2 flex-1 max-w-md"
            >
              <div className="relative flex-1">
                <input
                  type="text"
                  value={clansQuery}
                  onChange={(e) => {
                    setClansQuery(e.target.value);
                    loadClansDirectory(e.target.value);
                  }}
                  placeholder={copy.searchClans}
                  className="w-full min-h-[44px] ps-10 pe-4 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white placeholder:text-slate-500"
                />
                <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
              </div>
            </form>

            <div className="flex flex-wrap items-center gap-2.5">
              {currentUser.clanId && (
                <button
                  type="button"
                  onClick={() => openClanDetail(currentUser.clanId!)}
                  className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>{copy.myClan}</span>
                </button>
              )}
              {!currentUser.clanId && (
                <button
                  type="button"
                  onClick={() => setShowCreateClanModal(true)}
                  className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.createClan}</span>
                </button>
              )}
            </div>
          </div>

          {clansList.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111528] p-12 text-center space-y-4">
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'لا توجد كلانات مطابقة حتى الآن. كن أول من يؤسس كلاناً في PlayZone!'
                  : 'No clans found yet. Be the first to found a PlayZone clan!'}
              </p>
              {!currentUser.clanId && (
                <button
                  type="button"
                  onClick={() => setShowCreateClanModal(true)}
                  className="min-h-[44px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.createClan}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clansList.map((clan) => {
                const palette = CLAN_COLOR_STYLES[clan.color] || CLAN_COLOR_STYLES.violet;
                return (
                  <button
                    key={clan.id}
                    type="button"
                    onClick={() => openClanDetail(clan.id)}
                    className="text-start rounded-2xl border border-white/10 hover:border-violet-500/45 bg-[#111528] p-5 space-y-4 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <ClanEmblemBadge emblemId={clan.emblemId} color={clan.color} size={48} />
                        <div className="min-w-0">
                          <div className="font-extrabold text-white text-base truncate">
                            {clan.name}
                          </div>
                          <div className={`text-xs font-mono-nums font-bold ${palette.text}`}>
                            [{clan.tag}]
                          </div>
                        </div>
                      </div>
                      <div className="text-end font-mono-nums shrink-0">
                        <div className="text-sm font-extrabold text-amber-300">
                          {clan.totalPoints.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-400">{copy.clanPoints}</div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2 min-h-[32px]">
                      {clan.description ||
                        (lang === 'ar'
                          ? 'كلان تنافسي نشط في ساحات PlayZone.'
                          : 'Active competitive clan in PlayZone.')}
                    </p>

                    <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-slate-300 font-mono-nums">
                      <span>
                        {clan.memberCount}/{clan.maxMembers} {copy.clanMembers}
                      </span>
                      <span>
                        {clan.warsWon}/{clan.warsPlayed}{' '}
                        {lang === 'ar' ? 'حروب' : 'wars'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* DEDICATED CLAN PAGE */}
      {subTab === 'clans' && selectedClan && (
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedClan(null);
                loadClansDirectory();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[#111528] border border-white/10 hover:border-white/25 text-sm font-bold text-slate-200 flex items-center gap-2 cursor-pointer"
            >
              <BackIcon className="w-4 h-4" />
              <span>{copy.backToClans}</span>
            </button>
          </div>

          {(() => {
            const palette = CLAN_COLOR_STYLES[selectedClan.color] || CLAN_COLOR_STYLES.violet;
            const myMember = selectedClan.members.find((m) => m.userId === currentUser.id);
            const isMember = Boolean(myMember);
            const isLeader = myMember?.role === 'leader';
            const isOfficer = myMember?.role === 'leader' || myMember?.role === 'co_leader';
            const canChallengeThisClan =
              Boolean(currentUser.clanId) &&
              currentUser.clanId !== selectedClan.id &&
              (myClanRole === 'leader' || myClanRole === 'co_leader');

            return (
              <>
                <div
                  className={`rounded-3xl border border-white/10 bg-gradient-to-r ${palette.glow} via-[#111528] to-[#111528] p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6`}
                >
                  <div className="flex items-start sm:items-center gap-5">
                    <ClanEmblemBadge
                      emblemId={selectedClan.emblemId}
                      color={selectedClan.color}
                      size={72}
                    />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-2xl md:text-3xl font-extrabold text-white">
                          {selectedClan.name}
                        </h2>
                        <span className={`font-mono-nums text-base font-extrabold ${palette.text}`}>
                          [{selectedClan.tag}]
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 max-w-xl">
                        {selectedClan.description ||
                          (lang === 'ar'
                            ? 'فريق PlayZone تنافسي يسعى لصدارة التصنيف العالمي.'
                            : 'Competitive PlayZone clan aiming for the Global Top 100.')}
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-4 text-xs font-mono-nums text-slate-200">
                        <span>
                          {selectedClan.memberCount}/{selectedClan.maxMembers} {copy.clanMembers}
                        </span>
                        <span>·</span>
                        <span className="text-amber-300 font-bold">
                          {selectedClan.totalPoints.toLocaleString()} {copy.clanPoints}
                        </span>
                        <span>·</span>
                        <span>
                          {copy.periodWeekly}: {selectedClan.weeklyPoints.toLocaleString()}
                        </span>
                        <span>·</span>
                        <span>
                          {lang === 'ar' ? 'حروب:' : 'Wars:'} {selectedClan.warsWon}/
                          {selectedClan.warsPlayed}
                        </span>
                      </div>
                      {selectedClan.medals.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-3">
                          {selectedClan.medals.map((m) => (
                            <MedalItem key={m} medalKey={m} lang={lang} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {!isMember && !currentUser.clanId && (
                      <button
                        type="button"
                        onClick={() => handleRequestJoin(selectedClan.id)}
                        className="min-h-[44px] px-5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>{copy.requestJoin}</span>
                      </button>
                    )}

                    {isOfficer && (
                      <button
                        type="button"
                        onClick={openInviteModal}
                        className="min-h-[44px] px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>{copy.inviteToClan}</span>
                      </button>
                    )}

                    {canChallengeThisClan && (
                      <button
                        type="button"
                        onClick={() => handleOpenChallengeModal(selectedClan.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Swords className="w-4 h-4" />
                        <span>{copy.challengeClan}</span>
                      </button>
                    )}

                    {isMember && (
                      <button
                        type="button"
                        onClick={() => handleLeaveClan(selectedClan.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>{copy.leaveClan}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Join Requests Panel for Leaders/Co-Leaders */}
                {isOfficer && selectedClan.joinRequests.length > 0 && (
                  <div className="rounded-2xl border border-violet-500/35 bg-[#111528] p-5 space-y-3">
                    <h3 className="text-base font-bold text-white">
                      {copy.joinRequests} ({selectedClan.joinRequests.length})
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedClan.joinRequests.map((req) => {
                        const cMeta = getCountryMeta(req.country, countries);
                        return (
                          <div
                            key={req.id}
                            className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <PlayerAvatar avatarId={req.avatarId} size={38} />
                              <div className="min-w-0">
                                <div className="font-bold text-white text-sm truncate">
                                  {cMeta.flag} {req.displayName}
                                </div>
                                <div className="text-xs text-slate-400 font-mono-nums">
                                  @{req.username} · {req.rankPoints} pts
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  handleRespondJoinRequest(selectedClan.id, req.id, 'accept')
                                }
                                className="min-h-[38px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{copy.accept}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRespondJoinRequest(selectedClan.id, req.id, 'decline')
                                }
                                className="min-h-[38px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Roster */}
                  <div
                    className={`${
                      isMember ? 'lg:col-span-7' : 'lg:col-span-12'
                    } rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4`}
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-400" />
                        <span>
                          {copy.clanMembers} ({selectedClan.memberCount})
                        </span>
                      </h3>
                    </div>

                    <div className="space-y-2.5">
                      {selectedClan.members.map((m) => {
                        const cMeta = getCountryMeta(m.country, countries);
                        const canKick =
                          m.userId !== currentUser.id &&
                          ((isLeader && m.role !== 'leader') ||
                            (myMember?.role === 'co_leader' && m.role === 'member'));
                        return (
                          <div
                            key={m.userId}
                            className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <PlayerAvatar
                                avatarId={m.avatarId}
                                frameId={m.frameId}
                                size={42}
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-white text-sm flex items-center gap-2">
                                  <span>{cMeta.flag}</span>
                                  <span className="truncate">{m.displayName}</span>
                                  <span
                                    className={`text-xs font-semibold ${
                                      m.role === 'leader'
                                        ? 'text-amber-400'
                                        : m.role === 'co_leader'
                                        ? 'text-violet-300'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    · {translateClanRole(m.role, lang)}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400 font-mono-nums">
                                  Lv.{m.level} · {m.rankPoints} rank · {copy.contributedPoints}:{' '}
                                  {m.contributedPoints}
                                </div>
                              </div>
                            </div>

                            {m.userId !== currentUser.id && (isLeader || canKick) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isLeader && m.role === 'member' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateRole(selectedClan.id, m.userId, 'co_leader')
                                    }
                                    title={copy.promoteCoLeader}
                                    className="min-h-[36px] px-2.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 text-violet-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                    <span>{copy.promoteCoLeader}</span>
                                  </button>
                                )}
                                {isLeader && m.role === 'co_leader' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateRole(selectedClan.id, m.userId, 'member')
                                      }
                                      title={copy.demoteMember}
                                      className="min-h-[36px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                      <span>{copy.demoteMember}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleUpdateRole(selectedClan.id, m.userId, 'leader')
                                      }
                                      title={copy.transferLeader}
                                      className="min-h-[36px] px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      <Crown className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                {canKick && (
                                  <button
                                    type="button"
                                    onClick={() => handleKickMember(selectedClan.id, m.userId)}
                                    title={copy.kickMember}
                                    className="min-h-[36px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <UserMinus className="w-3.5 h-3.5" />
                                    <span>{copy.kickMember}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Private Live Clan Chat (Members Only) */}
                  {isMember && (
                    <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col h-[460px]">
                      <div className="text-base font-bold text-white mb-3 flex items-center gap-2">
                        <Flame className="w-4 h-4 text-violet-400" />
                        <span>{copy.clanChat}</span>
                      </div>

                      <div className="flex-1 overflow-y-auto space-y-2.5 pe-1">
                        {selectedClan.chat.map((msg) => (
                          <div
                            key={msg.id}
                            className="rounded-xl bg-[#090B14] border border-white/5 px-3.5 py-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-violet-300">
                                {msg.displayName}{' '}
                                <span className="text-[11px] font-normal text-slate-500">
                                  ({translateClanRole(msg.role, lang)})
                                </span>
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono-nums">
                                {new Date(msg.createdAt).toLocaleTimeString()}
                              </span>
                            </div>
                            <p className="text-slate-200 break-words">{msg.text}</p>
                          </div>
                        ))}
                        <div ref={clanChatEndRef} />
                      </div>

                      <form onSubmit={handleSendClanChat} className="mt-3 flex gap-2">
                        <input
                          type="text"
                          maxLength={260}
                          value={clanChatText}
                          onChange={(e) => setClanChatText(e.target.value)}
                          placeholder={copy.clanChatPlaceholder}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-xs text-white placeholder:text-slate-500"
                        />
                        <button
                          type="submit"
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white flex items-center justify-center cursor-pointer"
                          aria-label={copy.send}
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </section>
      )}

      {/* 3. TOP CLANS GLOBAL LEADERBOARD */}
      {subTab === 'top_clans' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 md:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-400" />
              <h2 className="text-xl font-extrabold text-white">{copy.topClansTitle}</h2>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#090B14] border border-white/10 self-start">
              {(
                [
                  ['weekly', copy.periodWeekly],
                  ['monthly', copy.periodMonthly],
                  ['all', copy.periodAll],
                ] as const
              ).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setClanPeriod(p)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                    clanPeriod === p ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {topClans.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              {lang === 'ar'
                ? 'لا توجد كلانات مسجلة بعد.'
                : 'No clans registered yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-start">
                <thead>
                  <tr className="border-b border-white/10 text-xs text-slate-400">
                    <th className="py-3 px-3 text-start">#</th>
                    <th className="py-3 px-3 text-start">{copy.clanName}</th>
                    <th className="py-3 px-3 text-end">{copy.clanMembers}</th>
                    <th className="py-3 px-3 text-end">{lang === 'ar' ? 'حروب الكلان' : 'Wars'}</th>
                    <th className="py-3 px-3 text-end">{copy.clanPoints}</th>
                    <th className="py-3 px-3 text-end">{copy.medals}</th>
                  </tr>
                </thead>
                <tbody>
                  {topClans.map((entry) => {
                    const palette = CLAN_COLOR_STYLES[entry.color] || CLAN_COLOR_STYLES.violet;
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => openClanDetail(entry.id)}
                        className={`border-b border-white/5 cursor-pointer ${
                          entry.id === currentUser.clanId
                            ? 'bg-violet-600/12'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-3.5 px-3 font-mono-nums font-extrabold text-white">
                          {entry.rank}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            <ClanEmblemBadge
                              emblemId={entry.emblemId}
                              color={entry.color}
                              size={38}
                            />
                            <div>
                              <div className="font-bold text-white">{entry.name}</div>
                              <div className={`text-xs font-mono-nums font-bold ${palette.text}`}>
                                [{entry.tag}]
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-end font-mono-nums text-slate-200">
                          {entry.memberCount}
                        </td>
                        <td className="py-3.5 px-3 text-end font-mono-nums text-emerald-400">
                          {entry.warsWon}/{entry.warsPlayed}
                        </td>
                        <td className="py-3.5 px-3 text-end font-mono-nums font-extrabold text-amber-300">
                          {entry.points.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-3 text-end whitespace-nowrap">
                          {entry.medal ? (
                            <MedalItem medalKey={entry.medal} lang={lang} />
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 4. CLAN WARS */}
      {subTab === 'wars' && (
        <section className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                <Swords className="w-5 h-5 text-amber-400" />
                <span>{copy.tabClanWars}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {lang === 'ar'
                  ? 'تحديات تنافسية رسمية بين الكلانات — الفائز يحصل على +250 نقطة للكلان وميدالية بطل الحرب ومكافآت للأعضاء.'
                  : 'Official clan-vs-clan battles — winners earn +250 Clan Points, War Victor medals, and participant rewards.'}
              </p>
            </div>

            {currentUser.clanId && (myClanRole === 'leader' || myClanRole === 'co_leader') && (
              <button
                type="button"
                onClick={() => handleOpenChallengeModal()}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white text-sm font-bold flex items-center gap-2 self-start cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>{copy.challengeClan}</span>
              </button>
            )}
          </div>

          {wars.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#111528] p-12 text-center text-sm text-slate-400">
              {lang === 'ar'
                ? 'لا توجد حروب كلانات مسجلة حتى الآن. يمكن لقادة الكلانات ونوابهم إرسال تحدي حرب جديد!'
                : 'No clan wars recorded yet. Clan Leaders or Co-Leaders can challenge a rival clan!'}
            </div>
          ) : (
            <div className="space-y-4">
              {wars.map((war) => {
                const gm = gamesCatalog.find((g) => g.id === war.gameType);
                const isInvolved =
                  currentUser.clanId === war.challengerClanId ||
                  currentUser.clanId === war.opponentClanId;
                const isOpponentOfficer =
                  currentUser.clanId === war.opponentClanId &&
                  (myClanRole === 'leader' || myClanRole === 'co_leader');

                return (
                  <div
                    key={war.id}
                    className="rounded-2xl border border-white/10 bg-[#111528] p-5 md:p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <div className="font-bold text-white text-sm">
                        {war.title} · {lang === 'ar' ? gm?.nameAr : gm?.nameEn} ·{' '}
                        {lang === 'ar' ? `الأفضل من ${war.bestOf}` : `Best of ${war.bestOf}`}
                      </div>
                      <span
                        className={`font-bold ${
                          war.status === 'active'
                            ? 'text-emerald-400'
                            : war.status === 'pending'
                            ? 'text-amber-300'
                            : war.status === 'finished'
                            ? 'text-violet-300'
                            : 'text-slate-500'
                        }`}
                      >
                        {war.status === 'active'
                          ? lang === 'ar'
                            ? 'حرب نشطة'
                            : 'Active War'
                          : war.status === 'pending'
                          ? lang === 'ar'
                            ? 'بانتظار القبول'
                            : 'Pending Acceptance'
                          : war.status === 'finished'
                          ? lang === 'ar'
                            ? 'حرب منتهية'
                            : 'Finished'
                          : lang === 'ar'
                          ? 'مرفوضة'
                          : 'Declined'}
                      </span>
                    </div>

                    {/* Scoreboard */}
                    <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center rounded-2xl bg-[#090B14] border border-white/10 p-4 md:p-5">
                      <div className="md:col-span-4 flex items-center gap-3">
                        <ClanEmblemBadge
                          emblemId={war.challengerEmblem}
                          color={war.challengerColor}
                          size={48}
                        />
                        <div className="min-w-0">
                          <div className="font-extrabold text-white truncate">
                            {war.challengerName}
                          </div>
                          <div className="text-xs font-mono-nums text-violet-300">
                            [{war.challengerTag}]
                          </div>
                        </div>
                      </div>

                      <div className="md:col-span-3 text-center font-mono-nums">
                        <div className="text-3xl font-extrabold text-white tracking-wider">
                          {war.challengerScore} <span className="text-slate-500">:</span>{' '}
                          {war.opponentScore}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{copy.warScoreboard}</div>
                      </div>

                      <div className="md:col-span-4 flex items-center justify-end gap-3">
                        <div className="min-w-0 text-end">
                          <div className="font-extrabold text-white truncate">
                            {war.opponentName}
                          </div>
                          <div className="text-xs font-mono-nums text-blue-300">
                            [{war.opponentTag}]
                          </div>
                        </div>
                        <ClanEmblemBadge
                          emblemId={war.opponentEmblem}
                          color={war.opponentColor}
                          size={48}
                        />
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-400">
                        {war.status === 'finished' && war.winnerClanId && (
                          <span className="text-amber-300 font-bold flex items-center gap-1.5">
                            <Trophy className="w-4 h-4" />
                            {lang === 'ar'
                              ? `الكلان الفائز: ${
                                  war.winnerClanId === war.challengerClanId
                                    ? war.challengerName
                                    : war.opponentName
                                } (+250 نقطة للكلان)`
                              : `Winner: ${
                                  war.winnerClanId === war.challengerClanId
                                    ? war.challengerName
                                    : war.opponentName
                                } (+250 Clan Points)`}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {war.status === 'pending' && isOpponentOfficer && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRespondWar(war.id, 'accept')}
                              className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                              <span>{copy.accept}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespondWar(war.id, 'decline')}
                              className="min-h-[42px] px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                            >
                              {copy.decline}
                            </button>
                          </>
                        )}

                        {war.status === 'active' && isInvolved && (
                          <button
                            type="button"
                            onClick={() => handleLaunchWarRoom(war.id)}
                            className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
                          >
                            <Swords className="w-4 h-4" />
                            <span>
                              {copy.launchWarMatch}
                              {war.activeRoomId ? ` (${war.activeRoomId})` : ''}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {war.matches.length > 0 && (
                      <div className="pt-3 border-t border-white/5 space-y-1.5">
                        <div className="text-xs font-bold text-slate-400">{copy.warMatchesLog}</div>
                        <div className="flex flex-wrap gap-2">
                          {war.matches.map((m, idx) => (
                            <div
                              key={m.matchId}
                              className="px-3 py-1.5 rounded-lg bg-[#090B14] border border-white/10 text-xs font-mono-nums text-slate-300"
                            >
                              #{idx + 1} ·{' '}
                              {m.winnerClanId === war.challengerClanId
                                ? war.challengerTag
                                : war.opponentTag}{' '}
                              🏆
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* CREATE CLAN MODAL */}
      {showCreateClanModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClan}
            className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-white">{copy.createClan}</h2>
              <button
                type="button"
                onClick={() => setShowCreateClanModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {copy.clanName}
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={28}
                  value={newClanName}
                  onChange={(e) => setNewClanName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثال: فرسان النخبة' : 'e.g. Apex Knights'}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {copy.clanTag}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={5}
                  value={newClanTag}
                  onChange={(e) => setNewClanTag(e.target.value.toUpperCase())}
                  placeholder="APEX"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm font-mono-nums uppercase text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {copy.clanDesc}
              </label>
              <textarea
                rows={2}
                maxLength={180}
                value={newClanDesc}
                onChange={(e) => setNewClanDesc(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300 mb-2">
                {copy.clanEmblem}
              </span>
              <div className="grid grid-cols-4 gap-2">
                {clanEmblems.map((emb) => (
                  <button
                    key={emb}
                    type="button"
                    onClick={() => setNewClanEmblem(emb)}
                    className={`min-h-[54px] rounded-xl border flex items-center justify-center cursor-pointer ${
                      newClanEmblem === emb
                        ? 'border-violet-500 bg-violet-600/20'
                        : 'border-white/10 bg-[#090B14]'
                    }`}
                  >
                    <ClanEmblemBadge emblemId={emb} color={newClanColor} size={36} />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-300 mb-2">
                {copy.clanColor}
              </span>
              <div className="flex flex-wrap gap-2.5">
                {clanColors.map((col) => {
                  const palette = CLAN_COLOR_STYLES[col];
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewClanColor(col)}
                      style={{ backgroundColor: palette.swatch }}
                      className={`w-10 h-10 rounded-xl border-2 cursor-pointer ${
                        newClanColor === col ? 'border-white scale-105' : 'border-transparent opacity-70'
                      }`}
                      aria-label={col}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateClanModal(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-bold cursor-pointer"
              >
                {copy.create}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* INVITE FRIEND TO CLAN MODAL */}
      {showInviteModal && selectedClan && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">{copy.inviteToClan}</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {friends.length === 0 ? (
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'أضف أصدقاء أولاً من تبويب الأصدقاء لتتمكن من دعوتهم للكلان.'
                  : 'Add friends in the Friends tab first to invite them to your clan.'}
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {friends.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#090B14] border border-white/10"
                  >
                    <div>
                      <div className="font-semibold text-white text-sm">{f.displayName}</div>
                      <div className="text-xs text-slate-400">@{f.username}</div>
                    </div>
                    {f.clanId ? (
                      <span className="text-xs text-slate-500">
                        {lang === 'ar' ? 'في كلان' : 'In a clan'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleInviteFriend(selectedClan.id, f.id)}
                        className="min-h-[36px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                      >
                        {copy.inviteFriend}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CHALLENGE CLAN WAR MODAL */}
      {showChallengeModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitWarChallenge}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-white">{copy.challengeClan}</h2>
              <button
                type="button"
                onClick={() => setShowChallengeModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {copy.selectOpponentClan}
              </label>
              <select
                required
                value={warOpponentId}
                onChange={(e) => setWarOpponentId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              >
                {clansList
                  .filter((c) => c.id !== currentUser.clanId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} [{c.tag}] ({c.totalPoints} pts)
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {copy.selectGame}
              </label>
              <select
                value={warGameType}
                onChange={(e) => setWarGameType(e.target.value as GameId)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              >
                {gamesCatalog
                  .filter((g) => g.minPlayers >= 2)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {lang === 'ar' ? g.nameAr : g.nameEn}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {copy.bestOf}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {([3, 5] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setWarBestOf(b)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                      warBestOf === b
                        ? 'border-amber-500 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-[#090B14] text-slate-400'
                    }`}
                  >
                    {lang === 'ar' ? `الأفضل من ${b}` : `Best of ${b}`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                {copy.warTitle}
              </label>
              <input
                type="text"
                maxLength={48}
                value={warTitle}
                onChange={(e) => setWarTitle(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: حرب القمة' : 'e.g. Summit Showdown'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowChallengeModal(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-800 text-slate-200 text-sm font-semibold cursor-pointer"
              >
                {copy.cancel}
              </button>
              <button
                type="submit"
                disabled={!warOpponentId}
                className="min-h-[44px] px-6 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 disabled:opacity-50 text-white text-sm font-bold cursor-pointer"
              >
                {copy.challengeClan}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
