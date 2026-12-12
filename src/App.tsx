import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Clock,
  Coins,
  Compass,
  Crown,
  Dices,
  Flame,
  Gamepad2,
  Gift,
  Globe,
  Grid3X3,
  HelpCircle,
  KeyRound,
  Languages,
  Layers,
  MessageCircle,
  Mic,
  Paintbrush,
  Plus,
  Scissors,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  Trophy,
  Users,
  VenetianMask,
  WholeWord,
} from 'lucide-react';
import heroArenaImg from '/src/assets/images/playzone_hero_arena_1797065666968.jpg';
import type {
  ArabicGameId,
  ArabicV2GameId,
  ClanColor,
  ClanEmblemId,
  DifficultyLevel,
  DirectMessageItem,
  GameId,
  GiftItem,
  Language,
  NotificationItem,
  PublicUser,
  RoomPublicView,
  ShopItem,
  UserProfile,
} from '../shared/types';
import type { DifficultyConfig } from '../server/arabicQuestionBank';
import type { CountryOption, GameCatalogEntry } from '../server/gameData';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ArabicGamesHubView } from './components/ArabicGamesHubView';
import { AuthScreen } from './components/AuthScreen';
import { PlayerAvatar, PlayZoneLogo } from './components/BrandAndAvatars';
import { getCountryMeta, RankTierText } from './components/ClanBadge';
import { DirectMessagesDrawer } from './components/DirectMessagesDrawer';
import { FriendsAndPlayersView } from './components/FriendsAndPlayersView';
import { GameRoomView } from './components/GameRoomView';
import { GlobalHubView, type GlobalSubTab } from './components/GlobalHubView';
import { LegalSupportStoreView } from './components/LegalSupportStoreView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { ProfileSecurityView } from './components/ProfileSecurityView';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { QuestsView } from './components/QuestsView';
import { ShopView } from './components/ShopView';
import { TournamentsView } from './components/TournamentsView';
import { t, translateApiError } from './i18n';
import { apiFetch, createUserSocket, setAuthToken } from './lib/api';

type MainTab =
  | 'lobby'
  | 'arabic'
  | 'games'
  | 'rooms'
  | 'global'
  | 'friends'
  | 'shop'
  | 'profile'
  | 'tournaments'
  | 'quests'
  | 'admin'
  | 'legal';

const DEFAULT_DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  beginner: {
    id: 'beginner',
    nameAr: 'مبتدئ',
    nameEn: 'Beginner',
    descAr: 'أسئلة سهلة ومباشرة · مناسب للمبتدئين',
    descEn: 'Easy & accessible questions · Great for beginners',
    pointsPerCorrect: 10,
    questionsCount: 5,
    timeLimitSec: 20,
    color: 'emerald',
  },
  intermediate: {
    id: 'intermediate',
    nameAr: 'متوسط',
    nameEn: 'Intermediate',
    descAr: 'أسئلة متوسطة · تحتاج إلى تركيز ومعرفة',
    descEn: 'Moderate questions · Requires focus & knowledge',
    pointsPerCorrect: 25,
    questionsCount: 5,
    timeLimitSec: 16,
    color: 'amber',
  },
  hard: {
    id: 'hard',
    nameAr: 'صعب',
    nameEn: 'Hard',
    descAr: 'أسئلة صعبة · تحديات تحتاج إلى تفكير عميق',
    descEn: 'Hard challenges · Demands deep thinking & precision',
    pointsPerCorrect: 50,
    questionsCount: 5,
    timeLimitSec: 12,
    color: 'rose',
  },
};

function GameIcon({ id }: { id: GameId }) {
  const cls = 'w-6 h-6';
  switch (id) {
    case 'ludo':
      return <Dices className={`${cls} text-rose-400`} />;
    case 'xo':
      return <Grid3X3 className={`${cls} text-blue-400`} />;
    case 'mafia':
      return <VenetianMask className={`${cls} text-violet-400`} />;
    case 'word_guess':
      return <WholeWord className={`${cls} text-emerald-400`} />;
    case 'draw_guess':
      return <Paintbrush className={`${cls} text-amber-400`} />;
    case 'quiz':
      return <HelpCircle className={`${cls} text-sky-400`} />;
    case 'rps':
      return <Scissors className={`${cls} text-fuchsia-400`} />;
    case 'memory':
      return <Layers className={`${cls} text-indigo-400`} />;
    default:
      return <BookOpen className={`${cls} text-emerald-400`} />;
  }
}

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('lobby');
  const [globalInitialSubTab, setGlobalInitialSubTab] = useState<GlobalSubTab>('players');
  const [gamesCatalog, setGamesCatalog] = useState<GameCatalogEntry[]>([]);
  const [disabledGames, setDisabledGames] = useState<string[]>([]);
  const [difficultyConfigs, setDifficultyConfigs] = useState<Record<DifficultyLevel, DifficultyConfig>>(
    DEFAULT_DIFFICULTY_CONFIGS,
  );
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [gifts, setGifts] = useState<GiftItem[]>([]);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [clanEmblems, setClanEmblems] = useState<readonly ClanEmblemId[]>([]);
  const [clanColors, setClanColors] = useState<readonly ClanColor[]>([]);
  const [publicRooms, setPublicRooms] = useState<RoomPublicView[]>([]);
  const [friends, setFriends] = useState<PublicUser[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomPublicView | null>(null);

  const [gameFilter, setGameFilter] = useState<'all' | 'board' | 'social' | 'word' | 'brain'>('all');
  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showDmDrawer, setShowDmDrawer] = useState(false);
  const [dmInitialPeer, setDmInitialPeer] = useState<PublicUser | null>(null);
  const [incomingDm, setIncomingDm] = useState<DirectMessageItem | null>(null);

  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomGame, setNewRoomGame] = useState<GameId>('ludo');
  const [newRoomDifficulty, setNewRoomDifficulty] = useState<DifficultyLevel>('beginner');
  const [newRoomTimed, setNewRoomTimed] = useState(true);
  const [newRoomPrivate, setNewRoomPrivate] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const copy = t(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  function loadCatalog() {
    apiFetch<{
      games: GameCatalogEntry[];
      difficultyConfigs?: Record<DifficultyLevel, DifficultyConfig>;
      shop: ShopItem[];
      gifts: GiftItem[];
      countries: CountryOption[];
      clanEmblems: ClanEmblemId[];
      clanColors: ClanColor[];
      disabledGames?: string[];
    }>('/api/catalog')
      .then((res) => {
        setGamesCatalog(res.games);
        if (res.difficultyConfigs) setDifficultyConfigs(res.difficultyConfigs);
        setShopItems(res.shop);
        setGifts(res.gifts);
        setCountries(res.countries || []);
        setClanEmblems(res.clanEmblems || []);
        setClanColors(res.clanColors || []);
        setDisabledGames(res.disabledGames || []);
      })
      .catch(() => {});
  }

  useEffect(() => {
    loadCatalog();
  }, []);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  async function refreshDashboardData() {
    if (!user) return;
    try {
      const [roomsRes, friendsRes, notifRes, meRes] = await Promise.all([
        apiFetch<{ rooms: RoomPublicView[] }>('/api/rooms'),
        apiFetch<{ friends: PublicUser[] }>('/api/friends'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
        apiFetch<{ user: UserProfile }>('/api/profile/me'),
      ]);
      setPublicRooms(roomsRes.rooms);
      setFriends(friendsRes.friends);
      setNotifications(notifRes.notifications);
      setUser(meRes.user);
    } catch {
      // ignore transient poll errors
    }
  }

  useEffect(() => {
    if (!user) return;
    refreshDashboardData();
    const timer = setInterval(refreshDashboardData, 15000);
    const userWs = createUserSocket((payload) => {
      const data = payload as { type?: string; message?: DirectMessageItem };
      if (data.type === 'dm:new' && data.message) {
        setIncomingDm(data.message);
        refreshDashboardData();
      }
    });
    return () => {
      clearInterval(timer);
      userWs?.close();
    };
  }, [user?.id]);

  async function handleQuickPlay(gameId: GameId) {
    if (!user) return;
    const game = gamesCatalog.find((g) => g.id === gameId);
    try {
      const res = await apiFetch<{ room: RoomPublicView }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: lang === 'ar' ? `غرفة ${game?.nameAr || gameId}` : `${game?.nameEn || gameId} Room`,
          gameType: gameId,
          isPrivate: false,
          lang,
        }),
      });
      setActiveRoom(res.room);
      refreshDashboardData();
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleStartArabicRoom(opts: {
    gameId: ArabicGameId | ArabicV2GameId;
    difficulty: DifficultyLevel;
    timed: boolean;
    isPrivate: boolean;
    autoStart: boolean;
  }) {
    if (!user) return;
    const game = gamesCatalog.find((g) => g.id === opts.gameId);
    try {
      const created = await apiFetch<{ room: RoomPublicView }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: lang === 'ar' ? `غرفة ${game?.nameAr || opts.gameId}` : `${game?.nameEn || opts.gameId}`,
          gameType: opts.gameId,
          difficulty: opts.difficulty,
          timed: opts.timed,
          isPrivate: opts.isPrivate,
          lang,
        }),
      });
      if (opts.autoStart) {
        const started = await apiFetch<{ room: RoomPublicView }>(
          `/api/rooms/${created.room.id}/start`,
          {
            method: 'POST',
            body: JSON.stringify({ difficulty: opts.difficulty, timed: opts.timed }),
          },
        );
        setActiveRoom(started.room);
      } else {
        setActiveRoom(created.room);
      }
      refreshDashboardData();
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    const isArabic = newRoomGame.startsWith('ar_') || newRoomGame.startsWith('ar2_');
    try {
      const res = await apiFetch<{ room: RoomPublicView }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          name: newRoomName,
          gameType: newRoomGame,
          difficulty: isArabic ? newRoomDifficulty : undefined,
          timed: isArabic ? newRoomTimed : true,
          isPrivate: newRoomPrivate,
          lang,
        }),
      });
      setShowCreateRoomModal(false);
      setNewRoomName('');
      setActiveRoom(res.room);
      refreshDashboardData();
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleJoinRoom(roomId: string) {
    const clean = roomId.trim().toUpperCase();
    if (!clean) return;
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${clean}/join`, {
        method: 'POST',
      });
      setJoinCodeInput('');
      setActiveRoom(res.room);
      refreshDashboardData();
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleLeaveActiveRoom() {
    if (!activeRoom) return;
    const rid = activeRoom.id;
    setActiveRoom(null);
    await apiFetch(`/api/rooms/${rid}/leave`, { method: 'POST' }).catch(() => {});
    refreshDashboardData();
  }

  async function handleClaimDaily() {
    try {
      const res = await apiFetch<{ coinsAdded: number; streak: number; user: UserProfile }>(
        '/api/daily-reward',
        { method: 'POST' },
      );
      setUser(res.user);
      showToast(
        lang === 'ar'
          ? `تمت إضافة +${res.coinsAdded} عملة إلى رصيدك!`
          : `Claimed +${res.coinsAdded} daily coins!`,
      );
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleMarkNotificationsRead() {
    await apiFetch('/api/notifications/read', { method: 'POST' }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  async function handleAcceptClanInvite(clanId: string) {
    try {
      const res = await apiFetch<{ user: UserProfile }>(`/api/clans/${clanId}/accept-invite`, {
        method: 'POST',
      });
      setUser(res.user);
      setGlobalInitialSubTab('clans');
      setActiveTab('global');
      showToast(lang === 'ar' ? 'انضممت إلى الكلان بنجاح!' : 'Joined clan!');
      refreshDashboardData();
    } catch (err) {
      showToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  if (!user) {
    return (
      <AuthScreen
        lang={lang}
        countries={countries}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onAuthenticated={(u) => setUser(u)}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const onlineFriends = friends.filter((f) => f.isOnline);
  const canClaimDaily =
    !user.lastDailyClaim || Date.now() - user.lastDailyClaim >= 24 * 60 * 60 * 1000;
  const coreGames = gamesCatalog.filter(
    (g) => g.category !== 'arabic' && g.category !== 'arabic_v2',
  );
  const filteredGames = coreGames.filter((g) => gameFilter === 'all' || g.category === gameFilter);
  const userCountry = getCountryMeta(user.country, countries);
  const isNewRoomArabic = newRoomGame.startsWith('ar_') || newRoomGame.startsWith('ar2_');

  const navItems: { id: MainTab; label: string }[] = [
    { id: 'lobby', label: copy.navLobby },
    { id: 'arabic', label: copy.navArabic },
    { id: 'rooms', label: copy.navRooms },
    { id: 'global', label: copy.navGlobal },
    { id: 'friends', label: copy.navFriends },
  ];

  return (
    <div className="min-h-screen bg-[#090B14] text-slate-100 pb-24 md:pb-10">
      {/* Desktop & Mobile Top Navigation Contract (3 clean zones, max 5 concise links) */}
      <header className="sticky top-0 z-40 h-16 bg-[#090B14]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => {
              setActiveRoom(null);
              setActiveTab('lobby');
            }}
            className="cursor-pointer"
          >
            <PlayZoneLogo size={34} />
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-semibold">
            {navItems.map((item) => {
              const isActive = !activeRoom && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveRoom(null);
                    setActiveTab(item.id);
                  }}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-violet-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary profile action */}
          <button
            type="button"
            onClick={() => {
              setActiveRoom(null);
              setActiveTab('profile');
            }}
            className="flex items-center gap-2.5 min-h-[44px] px-2.5 py-1 rounded-xl hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlayerAvatar avatarId={user.avatarId} frameId={user.frameId} size={34} isOnline />
            <span className="text-sm font-bold text-white max-w-[120px] truncate">
              {user.displayName}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6 space-y-6">
        <PWAInstallBanner lang={lang} />

        {/* Player Status & Utility Strip (below top bar) */}
        {!activeRoom && (
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-3">
                <PlayerAvatar avatarId={user.avatarId} frameId={user.frameId} size={46} isOnline />
                <div>
                  <div className="font-extrabold text-white text-base flex items-center gap-1.5">
                    <span>{user.displayName}</span>
                    <span>{userCountry.flag}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono-nums flex flex-wrap items-center gap-2">
                    <span>
                      {copy.level} {user.level} · {user.xp} {copy.xp}
                    </span>
                    <span>·</span>
                    <RankTierText tier={user.rankTier} lang={lang} points={user.rankPoints} />
                  </div>
                </div>
              </div>

              <div className="h-8 w-px bg-white/10 hidden sm:block" />

              <div className="flex flex-wrap items-center gap-4 text-sm font-mono-nums">
                <div className="flex items-center gap-1.5 font-bold text-amber-400">
                  <Coins className="w-4 h-4" />
                  <span>{user.coins.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1.5 text-violet-300 font-semibold">
                  <Crown className="w-4 h-4" />
                  <span>
                    {user.wins} {copy.wins}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <Flame className="w-4 h-4 text-emerald-400" />
                  <span>
                    {user.arabicPoints.toLocaleString()} {lang === 'ar' ? 'عربي' : 'AR'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canClaimDaily && (
                <button
                  type="button"
                  onClick={handleClaimDaily}
                  className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>{copy.claimDaily}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab('tournaments')}
                className={`min-h-[40px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                  activeTab === 'tournaments'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-[#090B14] border-white/10 hover:border-amber-400/50 text-slate-200'
                }`}
              >
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>{copy.tournamentsShort}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('quests')}
                className={`min-h-[40px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                  activeTab === 'quests'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#090B14] border-white/10 hover:border-emerald-400/50 text-slate-200'
                }`}
              >
                <Target className="w-4 h-4 text-emerald-400" />
                <span>{copy.questsShort}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className={`min-h-[40px] px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
                  activeTab === 'shop'
                    ? 'bg-violet-600/25 border-violet-500 text-white'
                    : 'bg-[#090B14] border-white/10 hover:border-violet-500/50 text-slate-200'
                }`}
              >
                <ShoppingBag className="w-4 h-4 text-violet-400" />
                <span>{copy.navShop}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setDmInitialPeer(null);
                  setShowDmDrawer(true);
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#090B14] border border-white/10 hover:border-blue-500/50 text-slate-200 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 text-blue-400" />
                <span className="hidden sm:inline">{copy.dmTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowNotifDrawer(true)}
                className="relative min-h-[40px] min-w-[40px] px-3 rounded-xl bg-[#090B14] border border-white/10 hover:border-violet-500/50 text-slate-200 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <Bell className="w-4 h-4 text-violet-400" />
                {unreadCount > 0 && (
                  <span className="font-mono-nums text-amber-400 font-extrabold">
                    ({unreadCount})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                className="min-h-[40px] px-3 rounded-xl bg-[#090B14] border border-white/10 hover:border-blue-500/50 text-slate-200 flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              >
                <Globe className="w-4 h-4 text-blue-400" />
                <span>{copy.langSwitch}</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Room View */}
        {activeRoom ? (
          <GameRoomView
            lang={lang}
            room={activeRoom}
            currentUser={user}
            gamesCatalog={gamesCatalog}
            gifts={gifts}
            onRoomUpdated={setActiveRoom}
            onUserUpdated={setUser}
            onLeave={handleLeaveActiveRoom}
            onShowToast={showToast}
          />
        ) : activeTab === 'lobby' ? (
          <div className="space-y-8">
            {/* Hero Spotlight + Quick Room Entry */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 relative rounded-3xl overflow-hidden border border-white/10 bg-[#111528] min-h-[250px] flex flex-col justify-end">
                <img
                  src={heroArenaImg}
                  alt="PlayZone Gaming Lounge"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-65"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090B14] via-[#090B14]/65 to-transparent" />
                <div className="relative z-10 p-6 md:p-8 space-y-4">
                  <h1 className="text-2xl md:text-4xl font-extrabold text-white max-w-lg">
                    {lang === 'ar'
                      ? 'أهلاً بك في ساحة PlayZone V2'
                      : 'Welcome to PlayZone V2 Arena'}
                  </h1>
                  <p className="text-sm text-slate-300 max-w-md">
                    {lang === 'ar'
                      ? '43 لعبة تفاعلية، بطولات خروج المغلوب، مقاعد صوتية، كلانات، ومهام يومية في منصة واحدة.'
                      : '43 interactive games, knockout tournaments, live voice seats, clans, and daily quests.'}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateRoomModal(true)}
                      className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{copy.createRoom}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('arabic')}
                      className="min-h-[46px] px-5 rounded-xl bg-emerald-600/25 border border-emerald-400/40 hover:bg-emerald-600/35 text-emerald-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Languages className="w-4 h-4 text-emerald-300" />
                      <span>{copy.navArabic} (35)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('tournaments')}
                      className="min-h-[46px] px-5 rounded-xl bg-amber-500/20 border border-amber-400/40 hover:bg-amber-500/30 text-amber-100 text-sm font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Trophy className="w-4 h-4 text-amber-300" />
                      <span>{copy.tournamentsShort}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: Join by Code & Online Friends */}
              <div className="lg:col-span-5 flex flex-col gap-5">
                <div className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-blue-400" />
                    <span>{copy.joinByCode}</span>
                  </h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleJoinRoom(joinCodeInput);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      maxLength={8}
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder={lang === 'ar' ? 'أدخل الرمز (مثال: PZ4829)' : 'Room code (e.g. PZ4829)'}
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm font-mono-nums uppercase text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer whitespace-nowrap"
                    >
                      {copy.join}
                    </button>
                  </form>
                </div>

                <div className="flex-1 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>{copy.onlineFriends}</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('friends')}
                      className="text-xs font-semibold text-violet-400 hover:text-violet-300 cursor-pointer"
                    >
                      {copy.navFriends}
                    </button>
                  </div>
                  {onlineFriends.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">{copy.noOnlineFriends}</p>
                  ) : (
                    <div className="space-y-2">
                      {onlineFriends.slice(0, 4).map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[#090B14] border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <PlayerAvatar
                              avatarId={f.avatarId}
                              frameId={f.frameId}
                              size={34}
                              isOnline
                            />
                            <span className="text-sm font-semibold text-white truncate">
                              {f.displayName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDmInitialPeer(f);
                              setShowDmDrawer(true);
                            }}
                            className="text-xs text-blue-400 hover:text-blue-300 font-bold cursor-pointer"
                          >
                            {lang === 'ar' ? 'مراسلة' : 'DM'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Core 8 Games Grid */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-xl md:text-2xl font-extrabold text-white">{copy.gamesTitle}</h2>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111528] border border-white/10">
                  {(
                    [
                      ['all', copy.allGames],
                      ['board', copy.boardGames],
                      ['social', copy.socialGames],
                      ['word', copy.wordGames],
                      ['brain', copy.brainGames],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setGameFilter(key)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        gameFilter === key
                          ? 'bg-violet-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredGames.map((g) => {
                  const isDisabled = disabledGames.includes(g.id);
                  return (
                    <div
                      key={g.id}
                      className={`rounded-2xl border border-white/10 bg-[#111528] hover:border-violet-500/40 p-5 flex flex-col justify-between gap-4 transition-colors ${
                        isDisabled ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-[#090B14] border border-white/10 flex items-center justify-center">
                          <GameIcon id={g.id} />
                        </div>
                        <div>
                          <h3 className="text-lg font-extrabold text-white">
                            {lang === 'ar' ? g.nameAr : g.nameEn}
                          </h3>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            {lang === 'ar' ? g.descAr : g.descEn}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3 pt-2 border-t border-white/5">
                        <div className="text-xs text-slate-400 font-mono-nums">
                          {g.minPlayers}–{g.maxPlayers} {copy.playersCount} · +{g.rewardCoins} 🪙
                        </div>
                        <button
                          type="button"
                          disabled={isDisabled}
                          onClick={() => handleQuickPlay(g.id)}
                          className="w-full min-h-[42px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:bg-slate-800 disabled:text-slate-400 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Gamepad2 className="w-4 h-4" />
                          <span>
                            {isDisabled
                              ? lang === 'ar'
                                ? 'معطلة مؤقتاً'
                                : 'Temporarily Disabled'
                              : copy.playNow}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Voice & Live Rooms Preview Section */}
            <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 md:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                    <Mic className="w-4 h-4 text-violet-400" />
                    <span>{copy.voiceLoungeTitle}</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">{copy.voiceSeatsTitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('rooms')}
                  className="text-xs font-bold text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  {copy.publicRooms} →
                </button>
              </div>

              {publicRooms.length === 0 ? (
                <div className="py-6 text-center text-sm text-slate-400">
                  {lang === 'ar'
                    ? 'لا توجد غرف عامة مفتوحة حالياً — أنشئ أول غرفة وادعُ أصدقاءك!'
                    : 'No active public rooms yet — create the first room and invite friends!'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {publicRooms.slice(0, 6).map((rm) => {
                    const gm = gamesCatalog.find((x) => x.id === rm.gameType);
                    return (
                      <div
                        key={rm.id}
                        className="p-4 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-white text-sm truncate">{rm.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {lang === 'ar' ? gm?.nameAr : gm?.nameEn} · {rm.participants.length}/
                            {rm.maxPlayers} · {rm.id}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleJoinRoom(rm.id)}
                          className="min-h-[38px] px-3.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          {copy.join}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : activeTab === 'arabic' ? (
          <ArabicGamesHubView
            lang={lang}
            user={user}
            gamesCatalog={gamesCatalog}
            disabledGames={disabledGames}
            difficultyConfigs={difficultyConfigs}
            onStartArabicRoom={handleStartArabicRoom}
          />
        ) : activeTab === 'games' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-2xl md:text-3xl font-extrabold text-white">{copy.gamesTitle}</h1>
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111528] border border-white/10">
                {(
                  [
                    ['all', copy.allGames],
                    ['board', copy.boardGames],
                    ['social', copy.socialGames],
                    ['word', copy.wordGames],
                    ['brain', copy.brainGames],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGameFilter(key)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                      gameFilter === key
                        ? 'bg-violet-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredGames.map((g) => {
                const isDisabled = disabledGames.includes(g.id);
                return (
                  <div
                    key={g.id}
                    className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#090B14] border border-white/10 flex items-center justify-center">
                        <GameIcon id={g.id} />
                      </div>
                      <div>
                        <h2 className="text-lg font-extrabold text-white">
                          {lang === 'ar' ? g.nameAr : g.nameEn}
                        </h2>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {lang === 'ar' ? g.descAr : g.descEn}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3 pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400 font-mono-nums">
                        {g.minPlayers}–{g.maxPlayers} {copy.playersCount} · +{g.rewardCoins} 🪙 · +
                        {g.rewardXp} XP
                      </div>
                      <button
                        type="button"
                        disabled={isDisabled}
                        onClick={() => handleQuickPlay(g.id)}
                        className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
                      >
                        {isDisabled
                          ? lang === 'ar'
                            ? 'معطلة'
                            : 'Disabled'
                          : copy.playNow}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeTab === 'rooms' ? (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-extrabold text-white">{copy.publicRooms}</h1>
                <p className="text-sm text-slate-400 mt-1">{copy.voiceSeatsTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateRoomModal(true)}
                className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 text-white text-sm font-bold flex items-center gap-2 self-start cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{copy.createRoom}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJoinRoom(joinCodeInput);
              }}
              className="rounded-2xl border border-white/10 bg-[#111528] p-4 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                maxLength={8}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder={lang === 'ar' ? 'انضم إلى غرفة خاصة بإدخال الرمز...' : 'Join private room by code...'}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-sm font-mono-nums uppercase text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer"
              >
                {copy.join}
              </button>
            </form>

            {publicRooms.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#111528] p-12 text-center text-slate-400">
                {lang === 'ar'
                  ? 'لا توجد غرف عامة نشطة الآن. اضغط "إنشاء غرفة" لبدء غرفة جديدة!'
                  : 'No active public rooms yet. Click "Create Room" to host one!'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {publicRooms.map((rm) => {
                  const gm = gamesCatalog.find((x) => x.id === rm.gameType);
                  return (
                    <div
                      key={rm.id}
                      className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-extrabold text-white truncate">{rm.name}</h3>
                          <span className="font-mono-nums text-xs text-violet-300">{rm.id}</span>
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {lang === 'ar' ? gm?.nameAr : gm?.nameEn} · {rm.participants.length}/
                          {rm.maxPlayers} {copy.playersCount} · {rm.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoinRoom(rm.id)}
                        className="w-full min-h-[42px] rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                      >
                        {copy.join}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeTab === 'global' ? (
          <GlobalHubView
            lang={lang}
            currentUser={user}
            countries={countries}
            gamesCatalog={gamesCatalog}
            clanEmblems={clanEmblems}
            clanColors={clanColors}
            initialSubTab={globalInitialSubTab}
            onUserUpdated={setUser}
            onOpenRoom={(rm) => setActiveRoom(rm)}
            onOpenTournaments={() => setActiveTab('tournaments')}
            onShowToast={showToast}
          />
        ) : activeTab === 'friends' ? (
          <FriendsAndPlayersView
            lang={lang}
            currentUser={user}
            gifts={gifts}
            onUserUpdated={setUser}
            onOpenDm={(peer) => {
              setDmInitialPeer(peer);
              setShowDmDrawer(true);
            }}
            onShowToast={showToast}
          />
        ) : activeTab === 'shop' ? (
          <ShopView
            lang={lang}
            user={user}
            shopItems={shopItems}
            onUserUpdated={setUser}
            onShowToast={showToast}
          />
        ) : activeTab === 'tournaments' ? (
          <TournamentsView
            lang={lang}
            currentUser={user}
            gamesCatalog={gamesCatalog}
            onOpenRoom={(rm) => setActiveRoom(rm)}
            onShowToast={showToast}
          />
        ) : activeTab === 'quests' ? (
          <QuestsView lang={lang} onUserUpdated={setUser} onShowToast={showToast} />
        ) : activeTab === 'admin' ? (
          <AdminDashboardView
            lang={lang}
            currentUser={user}
            gamesCatalog={gamesCatalog}
            onUserUpdated={setUser}
            onCatalogRefresh={loadCatalog}
            onShowToast={showToast}
          />
        ) : activeTab === 'legal' ? (
          <LegalSupportStoreView lang={lang} onShowToast={showToast} />
        ) : (
          <ProfileSecurityView
            lang={lang}
            user={user}
            countries={countries}
            gamesCatalog={gamesCatalog}
            onUserUpdated={setUser}
            onLogout={() => {
              setAuthToken(null);
              setActiveRoom(null);
              setUser(null);
            }}
            onShowToast={showToast}
          />
        )}

        {/* Footer quick links for Store Kit, Support, Privacy, Admin */}
        {!activeRoom && (
          <footer className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
            <span>PlayZone V2 Social Gaming Platform</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('tournaments')}
                className="hover:text-white cursor-pointer"
              >
                {copy.tournamentsShort}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('quests')}
                className="hover:text-white cursor-pointer"
              >
                {copy.questsShort}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('legal')}
                className="hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>{copy.legalStoreTitle}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-violet-400" />
                <span>{copy.adminTitle}</span>
              </button>
            </div>
          </footer>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      {!activeRoom && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0E1A]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-5 items-center">
          {(
            [
              { id: 'lobby', label: copy.navLobby, icon: Compass },
              { id: 'arabic', label: copy.navArabic, icon: Languages },
              { id: 'rooms', label: copy.navRooms, icon: Gamepad2 },
              { id: 'global', label: copy.navGlobal, icon: Trophy },
              { id: 'friends', label: copy.navFriends, icon: Users },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 ${
                  active ? 'text-violet-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold truncate max-w-[68px]">{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Create Room Modal */}
      {showCreateRoomModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRoom}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4"
          >
            <h2 className="text-xl font-extrabold text-white">{copy.createRoom}</h2>
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.roomName}
              </label>
              <input
                type="text"
                maxLength={40}
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: تحدي الأصدقاء' : 'e.g. Friends Lounge'}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.selectGame}
              </label>
              <select
                value={newRoomGame}
                onChange={(e) => setNewRoomGame(e.target.value as GameId)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
              >
                {gamesCatalog.map((g) => (
                  <option key={g.id} value={g.id} disabled={disabledGames.includes(g.id)}>
                    {lang === 'ar' ? g.nameAr : g.nameEn} ({g.minPlayers}–{g.maxPlayers})
                    {disabledGames.includes(g.id) ? ' [Disabled]' : ''}
                  </option>
                ))}
              </select>
            </div>

            {isNewRoomArabic && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                    {copy.chooseDifficulty}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['beginner', 'intermediate', 'hard'] as DifficultyLevel[]).map((lvl) => {
                      const cfg = difficultyConfigs[lvl];
                      const active = newRoomDifficulty === lvl;
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setNewRoomDifficulty(lvl)}
                          className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold cursor-pointer ${
                            active
                              ? lvl === 'beginner'
                                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                                : lvl === 'intermediate'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-rose-400 bg-rose-500/20 text-rose-200'
                              : 'border-white/10 bg-[#090B14] text-slate-400'
                          }`}
                        >
                          {lang === 'ar' ? cfg.nameAr : cfg.nameEn} (+{cfg.pointsPerCorrect})
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#090B14] border border-white/10 text-xs font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newRoomTimed}
                    onChange={(e) => setNewRoomTimed(e.target.checked)}
                    className="w-4 h-4 accent-violet-500"
                  />
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>{copy.optionalTimer}</span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewRoomPrivate(false)}
                className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                  !newRoomPrivate
                    ? 'border-violet-500 bg-violet-600/25 text-white'
                    : 'border-white/10 bg-[#090B14] text-slate-400'
                }`}
              >
                {copy.publicRoom}
              </button>
              <button
                type="button"
                onClick={() => setNewRoomPrivate(true)}
                className={`min-h-[44px] rounded-xl border text-xs font-bold cursor-pointer ${
                  newRoomPrivate
                    ? 'border-violet-500 bg-violet-600/25 text-white'
                    : 'border-white/10 bg-[#090B14] text-slate-400'
                }`}
              >
                {copy.privateRoom}
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateRoomModal(false)}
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

      {/* Direct Messages Drawer */}
      {showDmDrawer && (
        <DirectMessagesDrawer
          lang={lang}
          currentUserId={user.id}
          initialPeer={dmInitialPeer}
          incomingMessage={incomingDm}
          onClose={() => setShowDmDrawer(false)}
          onShowToast={showToast}
        />
      )}

      {/* Notifications Drawer */}
      {showNotifDrawer && (
        <NotificationsDrawer
          lang={lang}
          notifications={notifications}
          onClose={() => setShowNotifDrawer(false)}
          onMarkAllRead={handleMarkNotificationsRead}
          onJoinRoom={handleJoinRoom}
          onAcceptClanInvite={handleAcceptClanInvite}
          onOpenClanWars={() => {
            setActiveRoom(null);
            setGlobalInitialSubTab('wars');
            setActiveTab('global');
          }}
          onOpenTournaments={() => {
            setActiveRoom(null);
            setActiveTab('tournaments');
          }}
          onOpenDm={() => {
            setDmInitialPeer(null);
            setShowDmDrawer(true);
          }}
        />
      )}

      {/* Toast Message */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#181E38] border border-violet-500/50 text-white text-sm font-bold shadow-xl flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
