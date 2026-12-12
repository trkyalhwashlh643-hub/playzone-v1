import React, { useState } from 'react';
import {
  Ban,
  BookOpen,
  Brain,
  Calculator,
  CheckSquare,
  Clock,
  Compass,
  Eye,
  Feather,
  Flag,
  Flame,
  Globe2,
  Grid,
  HelpCircle,
  KeyRound,
  Languages,
  Layers,
  Lightbulb,
  Link2,
  ListOrdered,
  Lock,
  MapPin,
  MessageSquareQuote,
  Puzzle,
  Search,
  Shuffle,
  Sparkles,
  Swords,
  Trophy,
  UserSearch,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  ArabicGameId,
  ArabicV2GameId,
  DifficultyLevel,
  Language,
  UserProfile,
} from '../../shared/types';
import type { DifficultyConfig } from '../../server/arabicQuestionBank';
import type { GameCatalogEntry } from '../../server/gameData';
import { t } from '../i18n';
import { RankTierText } from './ClanBadge';

type AnyArabicGameId = ArabicGameId | ArabicV2GameId;

interface ArabicGamesHubViewProps {
  lang: Language;
  user: UserProfile;
  gamesCatalog: GameCatalogEntry[];
  disabledGames?: string[];
  difficultyConfigs: Record<DifficultyLevel, DifficultyConfig>;
  onStartArabicRoom: (opts: {
    gameId: AnyArabicGameId;
    difficulty: DifficultyLevel;
    timed: boolean;
    isPrivate: boolean;
    autoStart: boolean;
  }) => Promise<void>;
}

function ArabicGameIcon({ id }: { id: AnyArabicGameId }) {
  const cls = 'w-6 h-6';
  switch (id) {
    case 'ar_words':
      return <Languages className={`${cls} text-violet-400`} />;
    case 'ar_guess_proverb':
      return <MessageSquareQuote className={`${cls} text-amber-400`} />;
    case 'ar_complete_proverb':
      return <Feather className={`${cls} text-emerald-400`} />;
    case 'ar_who_is':
      return <UserSearch className={`${cls} text-blue-400`} />;
    case 'ar_riddles':
      return <Lightbulb className={`${cls} text-yellow-400`} />;
    case 'ar_true_false':
      return <CheckSquare className={`${cls} text-teal-400`} />;
    case 'ar_fastest':
      return <Zap className={`${cls} text-rose-400`} />;
    case 'ar_scramble':
      return <Shuffle className={`${cls} text-fuchsia-400`} />;
    case 'ar_odd_one':
      return <Puzzle className={`${cls} text-orange-400`} />;
    case 'ar_culture':
      return <BookOpen className={`${cls} text-indigo-400`} />;
    case 'ar_countries':
      return <Globe2 className={`${cls} text-cyan-400`} />;
    case 'ar_capitals':
      return <MapPin className={`${cls} text-sky-400`} />;
    case 'ar_meanings':
      return <Sparkles className={`${cls} text-purple-400`} />;
    case 'ar_complete_sentence':
      return <Compass className={`${cls} text-lime-400`} />;
    case 'ar_proverbs_wisdom':
      return <HelpCircle className={`${cls} text-pink-400`} />;
    // V2 20 Interactive Games
    case 'ar2_word_grid':
      return <Grid className={`${cls} text-violet-400`} />;
    case 'ar2_smart_detective':
      return <Search className={`${cls} text-amber-400`} />;
    case 'ar2_escape_room':
      return <Lock className={`${cls} text-rose-400`} />;
    case 'ar2_world_map':
      return <Globe2 className={`${cls} text-cyan-400`} />;
    case 'ar2_crossword':
      return <Grid className={`${cls} text-blue-400`} />;
    case 'ar2_math_genius':
      return <Calculator className={`${cls} text-emerald-400`} />;
    case 'ar2_spot_diff':
      return <Eye className={`${cls} text-pink-400`} />;
    case 'ar2_number_order':
      return <ListOrdered className={`${cls} text-sky-400`} />;
    case 'ar2_word_search':
      return <Search className={`${cls} text-indigo-400`} />;
    case 'ar2_jigsaw':
      return <Puzzle className={`${cls} text-orange-400`} />;
    case 'ar2_cipher':
      return <KeyRound className={`${cls} text-amber-300`} />;
    case 'ar2_maze':
      return <Compass className={`${cls} text-teal-400`} />;
    case 'ar2_word_link':
      return <Link2 className={`${cls} text-lime-400`} />;
    case 'ar2_iq_test':
      return <Brain className={`${cls} text-fuchsia-400`} />;
    case 'ar2_guess_flag':
      return <Flag className={`${cls} text-rose-400`} />;
    case 'ar2_order_events':
      return <ListOrdered className={`${cls} text-yellow-400`} />;
    case 'ar2_card_match':
      return <Layers className={`${cls} text-purple-400`} />;
    case 'ar2_fix_word':
      return <Feather className={`${cls} text-emerald-300`} />;
    case 'ar2_million_questions':
      return <Trophy className={`${cls} text-amber-400`} />;
    case 'ar2_friend_duel':
      return <Swords className={`${cls} text-blue-300`} />;
  }
}

const CARD_THEMES: Record<
  DifficultyLevel,
  {
    dot: string;
    selectedBorder: string;
    idleBorder: string;
    badgeText: string;
    pointsText: string;
  }
> = {
  beginner: {
    dot: 'bg-emerald-400',
    selectedBorder: 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/35',
    idleBorder: 'border-emerald-500/30 bg-[#090B14] hover:border-emerald-400/70',
    badgeText: 'text-emerald-300',
    pointsText: 'text-emerald-400',
  },
  intermediate: {
    dot: 'bg-amber-400',
    selectedBorder: 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/35',
    idleBorder: 'border-amber-500/30 bg-[#090B14] hover:border-amber-400/70',
    badgeText: 'text-amber-300',
    pointsText: 'text-amber-400',
  },
  hard: {
    dot: 'bg-rose-400',
    selectedBorder: 'border-rose-400 bg-rose-500/15 ring-2 ring-rose-400/35',
    idleBorder: 'border-rose-500/30 bg-[#090B14] hover:border-rose-400/70',
    badgeText: 'text-rose-300',
    pointsText: 'text-rose-400',
  },
};

export function ArabicGamesHubView({
  lang,
  user,
  gamesCatalog,
  disabledGames = [],
  difficultyConfigs,
  onStartArabicRoom,
}: ArabicGamesHubViewProps) {
  const copy = t(lang);
  const [catFilter, setCatFilter] = useState<'all' | 'arabic_v2' | 'arabic'>('all');
  const [selectedGame, setSelectedGame] = useState<GameCatalogEntry | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel>('beginner');
  const [timed, setTimed] = useState<boolean>(true);
  const [launching, setLaunching] = useState(false);

  const allArabicGames = gamesCatalog.filter(
    (g) => g.category === 'arabic_v2' || g.category === 'arabic',
  );
  const visibleGames = allArabicGames.filter(
    (g) => catFilter === 'all' || g.category === catFilter,
  );

  const activeConfig = difficultyConfigs[selectedDifficulty];
  const difficulties: DifficultyLevel[] = ['beginner', 'intermediate', 'hard'];

  async function handleLaunch(isPrivate: boolean, autoStart: boolean) {
    if (!selectedGame || launching) return;
    setLaunching(true);
    try {
      await onStartArabicRoom({
        gameId: selectedGame.id as AnyArabicGameId,
        difficulty: selectedDifficulty,
        timed,
        isPrivate,
        autoStart,
      });
      setSelectedGame(null);
    } finally {
      setLaunching(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-violet-500/25 bg-gradient-to-br from-[#161B36] via-[#111528] to-[#0D1428] p-6 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">
            {copy.arabicV2Title}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">{copy.arabicV2Subtitle}</p>
        </div>

        <div className="rounded-2xl border border-amber-400/30 bg-[#090B14]/85 px-5 py-3.5 flex items-center gap-3.5 shrink-0 self-start md:self-center">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
            <Flame className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-semibold">{copy.arabicPoints}</div>
            <div className="text-2xl font-extrabold text-white font-mono-nums">
              {user.arabicPoints.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs + Difficulty Overview */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111528] border border-white/10">
          {(
            [
              ['all', copy.filterAllArabic],
              ['arabic_v2', copy.filterV2Interactive],
              ['arabic', copy.filterV1Challenges],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCatFilter(id)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                catFilter === id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {difficulties.map((level) => {
            const cfg = difficultyConfigs[level];
            const theme = CARD_THEMES[level];
            return (
              <div
                key={level}
                className={`rounded-xl border px-3 py-2 flex items-center gap-2 text-xs ${theme.idleBorder}`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${theme.dot}`} />
                <span className={`font-extrabold ${theme.badgeText}`}>
                  {lang === 'ar' ? cfg.nameAr : cfg.nameEn}
                </span>
                <span className={`font-mono-nums font-bold ${theme.pointsText}`}>
                  +{cfg.pointsPerCorrect}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleGames.map((g, index) => {
          const isDisabled = disabledGames.includes(g.id);
          const gameRank = user.gameRanks?.[g.id];
          const isV2 = g.category === 'arabic_v2';
          return (
            <div
              key={g.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                isDisabled
                  ? 'border-rose-500/25 bg-[#111528]/60 opacity-75'
                  : 'border-white/10 bg-[#111528] hover:border-violet-500/45'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-[#090B14] border border-white/10 flex items-center justify-center">
                    <ArabicGameIcon id={g.id as AnyArabicGameId} />
                  </div>
                  <div className="flex items-center gap-2">
                    {isV2 && (
                      <span className="text-[11px] font-bold text-cyan-300">
                        {lang === 'ar' ? 'تفاعلية V2' : 'V2 Interactive'}
                      </span>
                    )}
                    <span className="text-xs font-mono-nums text-slate-500">
                      #{String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white">{g.nameAr}</h2>
                  {lang === 'en' && <div className="text-xs text-violet-300 font-semibold">{g.nameEn}</div>}
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    {lang === 'ar' ? g.descAr : g.descEn}
                  </p>
                </div>

                {gameRank && (
                  <div className="text-xs pt-1">
                    <RankTierText tier={gameRank.tier} lang={lang} points={gameRank.points} />
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-3 border-t border-white/5">
                <div className="flex items-center justify-between text-xs text-slate-400 font-mono-nums">
                  <span>
                    1–{g.maxPlayers} {copy.playersCount}
                  </span>
                  <span>10 / 25 / 50 {lang === 'ar' ? 'نقطة' : 'pts'}</span>
                </div>
                {isDisabled ? (
                  <div className="w-full min-h-[44px] rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5">
                    <Ban className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'معطلة للصيانة' : 'Maintenance'}</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDifficulty('beginner');
                      setTimed(true);
                      setSelectedGame(g);
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {copy.chooseDifficulty}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Difficulty + Optional Timer + How-To-Play Modal */}
      {selectedGame && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#111528] p-5 sm:p-7 space-y-5 my-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#090B14] border border-white/10 flex items-center justify-center shrink-0">
                  <ArabicGameIcon id={selectedGame.id as AnyArabicGameId} />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-white">{selectedGame.nameAr}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {lang === 'ar' ? selectedGame.descAr : selectedGame.descEn}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGame(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-[#090B14] border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                aria-label={copy.cancel}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(selectedGame.howToPlayAr || selectedGame.howToPlayEn) && (
              <div className="rounded-2xl border border-violet-500/30 bg-violet-950/25 p-3.5 flex items-start gap-2.5 text-xs text-slate-200">
                <BookOpen className="w-4 h-4 text-violet-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold text-violet-300 me-1.5">{copy.howToPlay}:</span>
                  <span>{lang === 'ar' ? selectedGame.howToPlayAr : selectedGame.howToPlayEn}</span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="text-sm font-bold text-slate-200">{copy.chooseDifficulty}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {difficulties.map((level) => {
                  const cfg = difficultyConfigs[level];
                  const theme = CARD_THEMES[level];
                  const active = selectedDifficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setSelectedDifficulty(level)}
                      className={`rounded-2xl border p-4 text-start space-y-2.5 transition-all cursor-pointer ${
                        active ? theme.selectedBorder : theme.idleBorder
                      }`}
                    >
                      <div className="flex items-center gap-2 font-extrabold text-base text-white">
                        <span className={`w-3 h-3 rounded-full ${theme.dot}`} />
                        <span>{lang === 'ar' ? cfg.nameAr : cfg.nameEn}</span>
                      </div>
                      <div className={`text-2xl font-extrabold font-mono-nums ${theme.pointsText}`}>
                        +{cfg.pointsPerCorrect}{' '}
                        <span className="text-xs font-bold text-slate-300">
                          {lang === 'ar' ? 'نقطة' : 'pts'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {lang === 'ar' ? cfg.descAr : cfg.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Timer Toggle */}
            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#090B14] border border-white/10 cursor-pointer">
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-200">
                <Clock className="w-4 h-4 text-blue-400" />
                <span>{timed ? copy.optionalTimer : copy.untimedMode}</span>
              </div>
              <input
                type="checkbox"
                checked={timed}
                onChange={(e) => setTimed(e.target.checked)}
                className="w-5 h-5 accent-violet-500 rounded"
              />
            </label>

            {activeConfig && (
              <div className="rounded-2xl border border-white/10 bg-[#090B14] p-4 grid grid-cols-3 gap-3 text-center font-mono-nums">
                <div>
                  <div className="text-[11px] text-slate-400">{copy.questionsCount}</div>
                  <div className="text-base font-extrabold text-white mt-0.5">
                    {activeConfig.questionsCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">{copy.pointsPerQuestion}</div>
                  <div className="text-base font-extrabold text-violet-300 mt-0.5">
                    +{activeConfig.pointsPerCorrect}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">{copy.maxPoints}</div>
                  <div className="text-base font-extrabold text-amber-300 mt-0.5">
                    {activeConfig.questionsCount * activeConfig.pointsPerCorrect}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={launching}
                onClick={() => handleLaunch(false, true)}
                className="min-h-[48px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Clock className="w-4 h-4" />
                <span>{copy.playSoloOrPublic}</span>
              </button>
              <button
                type="button"
                disabled={launching}
                onClick={() => handleLaunch(true, false)}
                className="min-h-[48px] px-5 rounded-xl border border-blue-500/40 bg-blue-600/15 hover:bg-blue-600/25 text-blue-100 text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Users className="w-4 h-4" />
                <span>{copy.challengeFriends}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
