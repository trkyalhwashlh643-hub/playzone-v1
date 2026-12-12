export type Language = 'ar' | 'en';

export type ArabicGameId =
  | 'ar_words'
  | 'ar_guess_proverb'
  | 'ar_complete_proverb'
  | 'ar_who_is'
  | 'ar_riddles'
  | 'ar_true_false'
  | 'ar_fastest'
  | 'ar_scramble'
  | 'ar_odd_one'
  | 'ar_culture'
  | 'ar_countries'
  | 'ar_capitals'
  | 'ar_meanings'
  | 'ar_complete_sentence'
  | 'ar_proverbs_wisdom';

export type ArabicV2GameId =
  | 'ar2_word_grid'
  | 'ar2_smart_detective'
  | 'ar2_escape_room'
  | 'ar2_world_map'
  | 'ar2_crossword'
  | 'ar2_math_genius'
  | 'ar2_spot_diff'
  | 'ar2_number_order'
  | 'ar2_word_search'
  | 'ar2_jigsaw'
  | 'ar2_cipher'
  | 'ar2_maze'
  | 'ar2_word_link'
  | 'ar2_iq_test'
  | 'ar2_guess_flag'
  | 'ar2_order_events'
  | 'ar2_card_match'
  | 'ar2_fix_word'
  | 'ar2_million_questions'
  | 'ar2_friend_duel';

export type GameId =
  | 'ludo'
  | 'xo'
  | 'mafia'
  | 'word_guess'
  | 'draw_guess'
  | 'quiz'
  | 'rps'
  | 'memory'
  | ArabicGameId
  | ArabicV2GameId;

export type DifficultyLevel = 'beginner' | 'intermediate' | 'hard';

export interface PrivacySettings {
  profilePublic: boolean;
  allowFriendRequests: boolean;
  allowRoomInvites: boolean;
  showOnline: boolean;
  minorSafeMode?: boolean;
  allowDirectMessages?: 'everyone' | 'friends' | 'none';
}

export type RankTier =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'grandmaster'
  | 'champion';

export interface GameRankStat {
  points: number;
  tier: RankTier;
  wins: number;
  gamesPlayed: number;
}

export type UserRole = 'user' | 'moderator' | 'admin';

export type LeaderboardPeriod = 'weekly' | 'monthly' | 'yearly' | 'all';

export type ClanRole = 'leader' | 'co_leader' | 'member';
export type ClanEmblemId =
  | 'dragon'
  | 'phoenix'
  | 'shield'
  | 'crown'
  | 'sword'
  | 'wolf'
  | 'star'
  | 'bolt';
export type ClanColor = 'violet' | 'blue' | 'emerald' | 'amber' | 'rose' | 'cyan';
export type ClanWarStatus = 'pending' | 'active' | 'finished' | 'declined';

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  backgroundId: string;
  entranceId: string;
  country: string;
  bio: string;
  level: number;
  xp: number;
  rankPoints: number;
  rankTier: RankTier;
  gameRanks: Record<string, GameRankStat>;
  medals: string[];
  clanId: string | null;
  wins: number;
  gamesPlayed: number;
  charmPoints: number;
  arabicPoints: number;
  role: UserRole;
  isBanned?: boolean;
  isOnline: boolean;
  lastActiveAt: number;
  privacy: PrivacySettings;
}

export interface QuestUserStats {
  matchesPlayedToday: number;
  winsToday: number;
  arabicCorrectToday: number;
  giftsSentToday: number;
  dailyDateKey: string;
  matchesPlayedWeek: number;
  winsWeek: number;
  weekKey: string;
  uniqueGamesPlayed: string[];
  tournamentsWon: number;
}

export interface UserProfile extends PublicUser {
  coins: number;
  ownedAvatars: string[];
  ownedFrames: string[];
  ownedBackgrounds: string[];
  ownedEntrances: string[];
  lastDailyClaim: number | null;
  dailyStreak: number;
  blockedIds: string[];
  questStats: QuestUserStats;
  claimedQuests: Record<string, string>;
  unlockedAchievements: string[];
  createdAt: number;
}

export interface FriendRequest {
  id: string;
  fromId: string;
  toId: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type:
    | 'friend_request'
    | 'friend_accepted'
    | 'room_invite'
    | 'gift_received'
    | 'clan_invite'
    | 'clan_war_challenge'
    | 'tournament_update'
    | 'direct_message'
    | 'system';
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  relatedId?: string;
  roomId?: string;
  clanId?: string;
  warId?: string;
  tournamentId?: string;
  read: boolean;
  createdAt: number;
}

export interface MatchPlayerSummary {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  score: number;
  result: 'win' | 'loss' | 'draw';
}

export interface MatchRecord {
  id: string;
  gameType: GameId;
  roomId: string;
  mode: 'multiplayer' | 'solo';
  players: MatchPlayerSummary[];
  winnerId: string | null;
  coinsAwarded: number;
  xpAwarded: number;
  rankDelta?: number;
  arabicPointsAwarded?: Record<string, number>;
  difficulty?: DifficultyLevel;
  warId?: string;
  tournamentId?: string;
  tournamentMatchId?: string;
  createdAt: number;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetUserId: string;
  reason: string;
  details: string;
  roomId?: string;
  status: 'pending' | 'resolved' | 'dismissed';
  reviewedBy?: string;
  resolutionNote?: string;
  createdAt: number;
  reviewedAt?: number;
}

export interface ShopItem {
  id: string;
  category: 'avatar' | 'frame' | 'background' | 'entrance';
  nameAr: string;
  nameEn: string;
  descAr?: string;
  descEn?: string;
  price: number;
  rarity: 'starter' | 'rare' | 'epic';
  previewImage?: string;
  effectKey?: string;
}

export interface GiftItem {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
  charmValue: number;
  iconKey: 'rose' | 'crown' | 'rocket' | 'trophy' | 'diamond';
}

export interface RoomParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  entranceId?: string;
  level: number;
  seatIndex: number;
  isReady: boolean;
  isBot: boolean;
  score: number;
}

export interface VoiceSeat {
  seatIndex: number;
  userId: string | null;
  displayName?: string;
  avatarId?: string;
  isMuted: boolean;
  isSpeaking?: boolean;
}

export interface RoomChatMessage {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  text: string;
  type: 'chat' | 'system' | 'gift' | 'guess_correct' | 'entrance';
  giftId?: string;
  targetName?: string;
  entranceId?: string;
  createdAt: number;
}

export interface DrawStroke {
  id: string;
  points: { x: number; y: number }[];
  color: string;
  size: number;
}

export type LudoColor = 'red' | 'blue' | 'yellow' | 'green';

export interface LudoToken {
  id: number;
  progress: number;
}

export interface LudoState {
  turnIndex: number;
  diceValue: number | null;
  hasRolled: boolean;
  tokens: Record<string, LudoToken[]>;
  colors: Record<string, LudoColor>;
  lastActionAr: string;
  lastActionEn: string;
  winnerId: string | null;
}

export interface XOState {
  size: 3 | 4;
  board: (string | null)[];
  turnSymbol: 'X' | 'O';
  players: { X: string; O: string };
  winnerId: string | null;
  isDraw: boolean;
  winLine: number[] | null;
}

export type MafiaRole = 'mafia' | 'doctor' | 'detective' | 'villager';
export type MafiaPhase = 'night_mafia' | 'night_doctor' | 'night_detective' | 'day_discuss' | 'day_vote' | 'finished';

export interface MafiaPublicState {
  phase: MafiaPhase;
  round: number;
  aliveIds: string[];
  eliminated: { userId: string; role: MafiaRole; reason: 'mafia' | 'vote' }[];
  votes: Record<string, string>;
  myRole?: MafiaRole;
  mafiaTeamIds?: string[];
  detectiveResult?: { targetId: string; isMafia: boolean } | null;
  lastEventAr: string;
  lastEventEn: string;
  winnerTeam: 'mafia' | 'villagers' | null;
  actedThisPhase: string[];
}

export interface WordGuessAttempt {
  guess: string;
  feedback: ('correct' | 'present' | 'absent')[];
}

export interface WordGuessState {
  lang: Language;
  wordLength: number;
  maxAttempts: number;
  attemptsByPlayer: Record<string, WordGuessAttempt[]>;
  solvedBy: string[];
  winnerId: string | null;
  revealedWord?: string;
}

export interface DrawGuessState {
  round: number;
  maxRounds: number;
  drawerId: string;
  wordHint: string;
  secretWord?: string;
  wordLength: number;
  guessedIds: string[];
  strokes: DrawStroke[];
  roundEnded: boolean;
  winnerId: string | null;
}

export interface QuizQuestionPublic {
  index: number;
  total: number;
  categoryAr: string;
  categoryEn: string;
  questionAr: string;
  questionEn: string;
  optionsAr: string[];
  optionsEn: string[];
}

export interface QuizState {
  currentQuestion: QuizQuestionPublic | null;
  answeredBy: Record<string, { optionIndex: number; isCorrect: boolean; pointsEarned: number }>;
  revealedCorrectIndex: number | null;
  winnerId: string | null;
}

export interface RPSState {
  round: number;
  bestOf: number;
  committedIds: string[];
  lastReveal: {
    choices: Record<string, 'rock' | 'paper' | 'scissors'>;
    roundWinnerId: string | null;
  } | null;
  winnerId: string | null;
}

export interface MemoryState {
  gridSize: 16 | 36;
  revealedValues: Record<number, string>;
  matchedIndices: number[];
  flippedIndices: number[];
  turnIndex: number;
  moves: number;
  winnerId: string | null;
}

export interface ArabicQuestionPublic {
  id: string;
  index: number;
  total: number;
  promptAr: string;
  scrambledLetters?: string[];
  options: string[];
  pointsValue: number;
  timeLimitSec: number;
}

export interface ArabicGameState {
  gameType: ArabicGameId;
  difficulty: DifficultyLevel;
  pointsPerCorrect: number;
  currentQuestion: ArabicQuestionPublic | null;
  questionStartedAt: number;
  questionEndsAt: number;
  answeredBy: Record<
    string,
    {
      optionIndex: number;
      isCorrect: boolean;
      pointsEarned: number;
    }
  >;
  revealedCorrectIndex: number | null;
  explanationAr?: string | null;
  standings: {
    userId: string;
    displayName: string;
    avatarId: string;
    score: number;
    correctCount: number;
  }[];
  winnerId: string | null;
}

export type ArabicV2StageMode =
  | 'choice'
  | 'maze'
  | 'number_order'
  | 'word_search'
  | 'jigsaw'
  | 'spot_diff'
  | 'cipher'
  | 'word_link'
  | 'order_events'
  | 'card_match'
  | 'escape_lock'
  | 'millionaire'
  | 'crossword'
  | 'word_grid';

export interface ArabicV2StagePublic {
  id: string;
  index: number;
  total: number;
  mode: ArabicV2StageMode;
  promptAr: string;
  clueLinesAr?: string[];
  options?: string[];
  flagCode?: string;
  mapRegion?: string;
  iqPattern?: { cells: string[]; missingLabel: string };
  maze?: {
    width: number;
    height: number;
    grid: number[][];
    posByUser: Record<string, { x: number; y: number }>;
    goal: { x: number; y: number };
  };
  numberOrder?: {
    numbers: number[];
    direction: 'asc' | 'desc';
    progressByUser: Record<string, number[]>;
  };
  wordSearch?: {
    size: number;
    grid: string[][];
    targetWord: string;
    hintAr: string;
  };
  jigsaw?: {
    theme: 'oasis' | 'cosmos' | 'palace' | 'falcon';
    gridSize: number;
    tilesByUser: Record<string, number[]>;
  };
  spotDiff?: {
    rows: number;
    cols: number;
    leftCells: string[];
    rightCells: string[];
  };
  cipher?: {
    encodedText: string;
    keyHints: { symbol: string; letter: string }[];
    answerLength: number;
  };
  wordLink?: {
    leftWords: string[];
    rightWords: string[];
    solvedPairsByUser: Record<string, number[]>;
  };
  orderEvents?: {
    events: string[];
  };
  cardMatch?: {
    cardsCount: number;
    revealedByUser: Record<string, Record<number, string>>;
    matchedByUser: Record<string, number[]>;
    flippedByUser: Record<string, number[]>;
  };
  escapeLock?: {
    lockLength: number;
    hintAr: string;
  };
  millionaire?: {
    prizeLadder: number[];
    currentPrize: number;
    eliminatedByUser: Record<string, number[]>;
    usedLifelinesByUser: Record<string, string[]>;
    audiencePollByUser: Record<string, number[]>;
  };
  crossword?: {
    clueAr: string;
    wordLength: number;
    hintLetters: string;
  };
  wordGrid?: {
    letters: string[];
    targetCount: number;
    foundWordsByUser: Record<string, string[]>;
  };
}

export interface ArabicV2GameState {
  gameType: ArabicV2GameId;
  difficulty: DifficultyLevel;
  pointsPerCorrect: number;
  timed: boolean;
  timeLimitSec: number;
  howToPlayAr: string;
  howToPlayEn: string;
  stage: ArabicV2StagePublic | null;
  stageStartedAt: number;
  stageEndsAt: number;
  answeredBy: Record<
    string,
    {
      isCorrect: boolean;
      pointsEarned: number;
      summaryAr?: string;
    }
  >;
  revealedAnswerAr: string | null;
  explanationAr: string | null;
  standings: {
    userId: string;
    displayName: string;
    avatarId: string;
    score: number;
    solvedCount: number;
  }[];
  winnerId: string | null;
}

export interface RoomPublicView {
  id: string;
  name: string;
  gameType: GameId;
  difficulty?: DifficultyLevel;
  timed?: boolean;
  isPrivate: boolean;
  hostId: string;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  participants: RoomParticipant[];
  mutedChatUserIds: string[];
  chat: RoomChatMessage[];
  voiceStage: {
    phase2NoteAr: string;
    phase2NoteEn: string;
    seatedSpeakers: string[];
    seats: VoiceSeat[];
  };
  gameState:
    | LudoState
    | XOState
    | MafiaPublicState
    | WordGuessState
    | DrawGuessState
    | QuizState
    | RPSState
    | MemoryState
    | ArabicGameState
    | ArabicV2GameState
    | null;
  rewardSummary?: {
    winnerId: string | null;
    coinsAwarded: number;
    xpAwarded: number;
  } | null;
  warId?: string | null;
  tournamentId?: string | null;
  tournamentMatchId?: string | null;
  createdAt: number;
}

export interface GlobalLeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  country: string;
  level: number;
  rankPoints: number;
  rankTier: RankTier;
  wins: number;
  gamesPlayed: number;
  medal: 'gold' | 'silver' | 'bronze' | 'top10' | null;
  clanTag?: string | null;
  clanColor?: ClanColor | null;
}

export interface ClanMember {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  frameId: string;
  country: string;
  rankPoints: number;
  level: number;
  role: ClanRole;
  contributedPoints: number;
  joinedAt: number;
}

export interface ClanChatMessage {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  role: ClanRole;
  text: string;
  createdAt: number;
}

export interface ClanJoinRequest {
  id: string;
  clanId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  country: string;
  rankPoints: number;
  createdAt: number;
}

export interface ClanPublicView {
  id: string;
  name: string;
  tag: string;
  description: string;
  emblemId: ClanEmblemId;
  color: ClanColor;
  leaderId: string;
  totalPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  warsWon: number;
  warsPlayed: number;
  memberCount: number;
  maxMembers: number;
  medals: string[];
  members: ClanMember[];
  createdAt: number;
}

export interface ClanDetailView extends ClanPublicView {
  chat: ClanChatMessage[];
  joinRequests: ClanJoinRequest[];
}

export interface ClanLeaderboardEntry {
  rank: number;
  id: string;
  name: string;
  tag: string;
  emblemId: ClanEmblemId;
  color: ClanColor;
  memberCount: number;
  points: number;
  warsWon: number;
  warsPlayed: number;
  medal: 'gold' | 'silver' | 'bronze' | null;
}

export interface ClanWarMatchLog {
  matchId: string;
  roomId: string;
  gameType: GameId;
  winnerClanId: string | null;
  winnerUserId: string | null;
  createdAt: number;
}

export interface ClanWar {
  id: string;
  title: string;
  gameType: GameId;
  bestOf: 3 | 5;
  status: ClanWarStatus;
  challengerClanId: string;
  challengerName: string;
  challengerTag: string;
  challengerEmblem: ClanEmblemId;
  challengerColor: ClanColor;
  challengerScore: number;
  opponentClanId: string;
  opponentName: string;
  opponentTag: string;
  opponentEmblem: ClanEmblemId;
  opponentColor: ClanColor;
  opponentScore: number;
  activeRoomId: string | null;
  winnerClanId: string | null;
  matches: ClanWarMatchLog[];
  createdBy: string;
  createdAt: number;
  finishedAt: number | null;
}

export type TournamentStatus = 'registration' | 'active' | 'finished' | 'cancelled';

export interface TournamentParticipant {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  isBot: boolean;
  clanId?: string | null;
  clanTag?: string | null;
}

export interface TournamentMatch {
  id: string;
  round: number; // 1 = R16/QF/SF depending on bracket size
  matchIndex: number;
  player1Id: string | null;
  player2Id: string | null;
  winnerId: string | null;
  roomId: string | null;
  status: 'pending' | 'live' | 'finished';
}

export interface Tournament {
  id: string;
  title: string;
  gameType: GameId;
  difficulty: DifficultyLevel;
  maxParticipants: 4 | 8 | 16;
  mode: 'solo' | 'clan';
  prizeCoins: number;
  prizeXp: number;
  status: TournamentStatus;
  createdBy: string;
  participants: TournamentParticipant[];
  matches: TournamentMatch[];
  winnerId: string | null;
  winnerName: string | null;
  createdAt: number;
  finishedAt: number | null;
}

export interface QuestViewItem {
  id: string;
  type: 'daily' | 'weekly' | 'achievement';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  target: number;
  progress: number;
  rewardCoins: number;
  rewardXp: number;
  rewardRankPoints: number;
  claimed: boolean;
  completed: boolean;
}

export interface DirectMessageItem {
  id: string;
  fromId: string;
  toId: string;
  text: string;
  createdAt: number;
}

export interface DirectThreadSummary {
  peer: PublicUser;
  lastMessage: DirectMessageItem | null;
}

export interface CustomQuestionEntry {
  id: string;
  gameType: GameId;
  difficulty: DifficultyLevel;
  promptAr: string;
  options: string[];
  correctIndex: number;
  explanationAr: string;
  createdBy: string;
  createdAt: number;
}

export interface SupportTicket {
  id: string;
  userId: string;
  username: string;
  subject: string;
  message: string;
  category: 'bug' | 'account' | 'safety' | 'feedback';
  status: 'open' | 'resolved';
  adminReply?: string;
  createdAt: number;
}

export interface AuditEvent {
  id: string;
  type: 'auth' | 'match' | 'moderation' | 'admin' | 'tournament' | 'error';
  actorId?: string;
  summary: string;
  createdAt: number;
}

export interface AdminDashboardSnapshot {
  stats: {
    totalUsers: number;
    onlineUsers: number;
    bannedUsers: number;
    totalMatches: number;
    totalClans: number;
    activeTournaments: number;
    pendingReports: number;
    openTickets: number;
    customQuestionsCount: number;
  };
  users: UserProfile[];
  disabledGames: string[];
  reports: ReportRecord[];
  clans: ClanPublicView[];
  tournaments: Tournament[];
  customQuestions: CustomQuestionEntry[];
  tickets: SupportTicket[];
  auditLogs: AuditEvent[];
}
