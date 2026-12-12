import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AdminDashboardSnapshot,
  AuditEvent,
  ClanChatMessage,
  ClanColor,
  ClanDetailView,
  ClanEmblemId,
  ClanJoinRequest,
  ClanLeaderboardEntry,
  ClanMember,
  ClanPublicView,
  ClanRole,
  ClanWar,
  CustomQuestionEntry,
  DifficultyLevel,
  DirectMessageItem,
  DirectThreadSummary,
  FriendRequest,
  GameId,
  GlobalLeaderboardEntry,
  LeaderboardPeriod,
  MatchRecord,
  NotificationItem,
  PrivacySettings,
  PublicUser,
  QuestUserStats,
  QuestViewItem,
  RankTier,
  ReportRecord,
  SupportTicket,
  Tournament,
  TournamentMatch,
  TournamentParticipant,
  UserProfile,
  UserRole,
} from '../shared/types';
import {
  CLAN_COLORS,
  CLAN_EMBLEMS,
  COUNTRIES,
  GAMES_CATALOG,
  GIFT_ITEMS,
  SHOP_ITEMS,
} from './gameData';

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface ClanPointEvent {
  points: number;
  createdAt: number;
}

interface StoredClan {
  id: string;
  name: string;
  tag: string;
  description: string;
  emblemId: ClanEmblemId;
  color: ClanColor;
  leaderId: string;
  totalPoints: number;
  warsWon: number;
  warsPlayed: number;
  maxMembers: number;
  medals: string[];
  members: Record<string, { role: ClanRole; contributedPoints: number; joinedAt: number }>;
  chat: ClanChatMessage[];
  pointEvents: ClanPointEvent[];
  createdAt: number;
}

interface DatabaseSchema {
  users: Record<string, StoredUser>;
  friendRequests: FriendRequest[];
  notifications: NotificationItem[];
  matches: MatchRecord[];
  reports: ReportRecord[];
  clans: Record<string, StoredClan>;
  clanRequests: ClanJoinRequest[];
  clanWars: Record<string, ClanWar>;
  tournaments: Record<string, Tournament>;
  directMessages: DirectMessageItem[];
  customQuestions: CustomQuestionEntry[];
  supportTickets: SupportTicket[];
  auditLogs: AuditEvent[];
  disabledGames: string[];
  adminConfig: {
    adminCredentialHash?: string;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'playzone-db.json');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const onlineSocketsCount = new Map<string, number>();

type ClanBroadcastFn = (clanId: string) => void;
let clanBroadcastCallback: ClanBroadcastFn | null = null;

export function setClanBroadcastCallback(cb: ClanBroadcastFn) {
  clanBroadcastCallback = cb;
}

function emitClanUpdate(clanId: string) {
  if (clanBroadcastCallback) clanBroadcastCallback(clanId);
}

export function computeLevel(xp: number): number {
  return Math.max(1, Math.floor(xp / 200) + 1);
}

export function computeRankTier(rankPoints: number): RankTier {
  if (rankPoints >= 4500) return 'champion';
  if (rankPoints >= 3600) return 'grandmaster';
  if (rankPoints >= 2800) return 'master';
  if (rankPoints >= 2000) return 'diamond';
  if (rankPoints >= 1200) return 'platinum';
  if (rankPoints >= 700) return 'gold';
  if (rankPoints >= 300) return 'silver';
  return 'bronze';
}

function getDailyDateKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function getWeekKey(ts = Date.now()): string {
  const d = new Date(ts);
  const year = d.getUTCFullYear();
  const start = new Date(Date.UTC(year, 0, 1));
  const days = Math.floor((d.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  const week = Math.floor(days / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

function freshQuestStats(now = Date.now()): QuestUserStats {
  return {
    matchesPlayedToday: 0,
    winsToday: 0,
    arabicCorrectToday: 0,
    giftsSentToday: 0,
    dailyDateKey: getDailyDateKey(now),
    matchesPlayedWeek: 0,
    winsWeek: 0,
    weekKey: getWeekKey(now),
    uniqueGamesPlayed: [],
    tournamentsWon: 0,
  };
}

function rollQuestStatsPeriod(stats: QuestUserStats, now = Date.now()): QuestUserStats {
  const today = getDailyDateKey(now);
  const week = getWeekKey(now);
  if (stats.dailyDateKey !== today) {
    stats.dailyDateKey = today;
    stats.matchesPlayedToday = 0;
    stats.winsToday = 0;
    stats.arabicCorrectToday = 0;
    stats.giftsSentToday = 0;
  }
  if (stats.weekKey !== week) {
    stats.weekKey = week;
    stats.matchesPlayedWeek = 0;
    stats.winsWeek = 0;
  }
  if (!Array.isArray(stats.uniqueGamesPlayed)) stats.uniqueGamesPlayed = [];
  if (typeof stats.tournamentsWon !== 'number') stats.tournamentsWon = 0;
  return stats;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeUserRecord(u: Partial<StoredUser>): StoredUser {
  const xp = typeof u.xp === 'number' ? u.xp : 0;
  const rankPoints = typeof u.rankPoints === 'number' ? u.rankPoints : 0;
  const ownedAvatars = Array.isArray(u.ownedAvatars) ? u.ownedAvatars : ['av_nova', 'av_atlas'];
  const ownedFrames = Array.isArray(u.ownedFrames) ? u.ownedFrames : ['fr_none'];
  const ownedBackgrounds = Array.isArray(u.ownedBackgrounds) && u.ownedBackgrounds.length > 0
    ? u.ownedBackgrounds
    : ['bg_default'];
  const ownedEntrances = Array.isArray(u.ownedEntrances) && u.ownedEntrances.length > 0
    ? u.ownedEntrances
    : ['ent_none'];

  const gameRanks: StoredUser['gameRanks'] = {};
  if (u.gameRanks && typeof u.gameRanks === 'object') {
    for (const [gid, stat] of Object.entries(u.gameRanks)) {
      if (!stat) continue;
      const pts = typeof stat.points === 'number' ? stat.points : 0;
      gameRanks[gid] = {
        points: pts,
        tier: computeRankTier(pts),
        wins: stat.wins || 0,
        gamesPlayed: stat.gamesPlayed || 0,
      };
    }
  }

  const questStats = rollQuestStatsPeriod({
    ...freshQuestStats(u.createdAt || Date.now()),
    ...(u.questStats || {}),
  });

  const privacy: PrivacySettings = {
    profilePublic: u.privacy?.profilePublic ?? true,
    allowFriendRequests: u.privacy?.allowFriendRequests ?? true,
    allowRoomInvites: u.privacy?.allowRoomInvites ?? true,
    showOnline: u.privacy?.showOnline ?? true,
    minorSafeMode: Boolean(u.privacy?.minorSafeMode),
    allowDirectMessages: u.privacy?.allowDirectMessages || 'everyone',
  };

  return {
    id: u.id || '',
    username: u.username || '',
    displayName: u.displayName || u.username || '',
    passwordHash: u.passwordHash || '',
    avatarId: u.avatarId || 'av_nova',
    frameId: u.frameId || 'fr_none',
    backgroundId: ownedBackgrounds.includes(u.backgroundId || '') ? u.backgroundId! : 'bg_default',
    entranceId: ownedEntrances.includes(u.entranceId || '') ? u.entranceId! : 'ent_none',
    country: u.country || 'SA',
    bio: u.bio || '',
    level: computeLevel(xp),
    xp,
    rankPoints,
    rankTier: computeRankTier(rankPoints),
    gameRanks,
    medals: Array.isArray(u.medals) ? u.medals : [],
    clanId: u.clanId ?? null,
    wins: u.wins || 0,
    gamesPlayed: u.gamesPlayed || 0,
    charmPoints: u.charmPoints || 0,
    arabicPoints: typeof u.arabicPoints === 'number' ? u.arabicPoints : 0,
    role: u.role === 'admin' || u.role === 'moderator' ? u.role : 'user',
    isBanned: Boolean(u.isBanned),
    isOnline: Boolean(u.isOnline),
    lastActiveAt: u.lastActiveAt || Date.now(),
    coins: typeof u.coins === 'number' ? u.coins : 1000,
    ownedAvatars,
    ownedFrames,
    ownedBackgrounds,
    ownedEntrances,
    lastDailyClaim: u.lastDailyClaim ?? null,
    dailyStreak: u.dailyStreak || 0,
    blockedIds: Array.isArray(u.blockedIds) ? u.blockedIds : [],
    questStats,
    claimedQuests: u.claimedQuests && typeof u.claimedQuests === 'object' ? u.claimedQuests : {},
    unlockedAchievements: Array.isArray(u.unlockedAchievements) ? u.unlockedAchievements : [],
    privacy,
    createdAt: u.createdAt || Date.now(),
  };
}

function emptyDatabase(): DatabaseSchema {
  return {
    users: {},
    friendRequests: [],
    notifications: [],
    matches: [],
    reports: [],
    clans: {},
    clanRequests: [],
    clanWars: {},
    tournaments: {},
    directMessages: [],
    customQuestions: [],
    supportTickets: [],
    auditLogs: [],
    disabledGames: [],
    adminConfig: {},
  };
}

function loadDatabase(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const empty = emptyDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const normalizedUsers: Record<string, StoredUser> = {};
    for (const [uid, u] of Object.entries(parsed.users || {})) {
      normalizedUsers[uid] = normalizeUserRecord(u);
    }
    const normalizedReports: ReportRecord[] = (parsed.reports || []).map((r) => ({
      ...r,
      status: r.status || 'pending',
    }));
    return {
      users: normalizedUsers,
      friendRequests: parsed.friendRequests || [],
      notifications: parsed.notifications || [],
      matches: parsed.matches || [],
      reports: normalizedReports,
      clans: parsed.clans || {},
      clanRequests: parsed.clanRequests || [],
      clanWars: parsed.clanWars || {},
      tournaments: parsed.tournaments || {},
      directMessages: parsed.directMessages || [],
      customQuestions: parsed.customQuestions || [],
      supportTickets: parsed.supportTickets || [],
      auditLogs: parsed.auditLogs || [],
      disabledGames: Array.isArray(parsed.disabledGames) ? parsed.disabledGames : [],
      adminConfig: parsed.adminConfig || {},
    };
  } catch {
    return emptyDatabase();
  }
}

const db: DatabaseSchema = loadDatabase();

function saveDatabase() {
  ensureDataDir();
  const tmpPath = `${DB_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function recordAuditEvent(
  type: AuditEvent['type'],
  summary: string,
  actorId?: string,
) {
  db.auditLogs.unshift({
    id: `aud_${crypto.randomUUID().slice(0, 10)}`,
    type,
    actorId,
    summary: summary.slice(0, 240),
    createdAt: Date.now(),
  });
  if (db.auditLogs.length > 300) {
    db.auditLogs = db.auditLogs.slice(0, 300);
  }
}

// ---------- CONTENT MODERATION & SAFETY ----------

const BLOCKED_TERMS = [
  'كلب', 'حمار', 'غبي', 'تافه', 'احمق', 'لعنة', 'حقير', 'منحط',
  'idiot', 'stupid', 'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'kill yourself',
];

export function sanitizeAndModerateText(input: string, maskPii = false): string {
  let clean = input.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  for (const term of BLOCKED_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    clean = clean.replace(regex, '***');
  }
  if (maskPii) {
    // Mask email addresses, phone-like sequences, and external links for youth safety
    clean = clean
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[بريد محمي]')
      .replace(/(?:https?:\/\/|www\.)\S+/gi, '[رابط محمي]')
      .replace(/(?:\+?\d[\s-]?){7,14}/g, '[رقم محمي]');
  }
  return clean;
}

// ---------- CRYPTO & AUTH ----------

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function signSessionToken(userId: string): string {
  const issuedAt = Date.now();
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: issuedAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      iat?: number;
    };
    if (!parsed.uid) return null;
    const user = db.users[parsed.uid];
    if (!user || user.isBanned) return null;
    if (!parsed.iat || Date.now() - parsed.iat > 30 * 24 * 60 * 60 * 1000) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export function setUserSocketCount(userId: string, delta: number) {
  const next = Math.max(0, (onlineSocketsCount.get(userId) || 0) + delta);
  if (next === 0) {
    onlineSocketsCount.delete(userId);
  } else {
    onlineSocketsCount.set(userId, next);
  }
  const user = db.users[userId];
  if (user) {
    user.lastActiveAt = Date.now();
  }
}

export function isUserOnline(userId: string): boolean {
  const user = db.users[userId];
  if (!user || user.isBanned) return false;
  if (!user.privacy.showOnline) return false;
  return (onlineSocketsCount.get(userId) || 0) > 0 || Date.now() - user.lastActiveAt < 2 * 60 * 1000;
}

export function toPublicUser(user: StoredUser, viewerId?: string): PublicUser {
  const showOnline =
    viewerId === user.id ? true : user.privacy.showOnline && isUserOnline(user.id);
  const hideBio = (!user.privacy.profilePublic || user.privacy.minorSafeMode) && viewerId !== user.id;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarId: user.avatarId,
    frameId: user.frameId,
    backgroundId: user.backgroundId || 'bg_default',
    entranceId: user.entranceId || 'ent_none',
    country: user.country || 'SA',
    bio: hideBio ? '' : user.bio,
    level: computeLevel(user.xp),
    xp: user.xp,
    rankPoints: user.rankPoints || 0,
    rankTier: computeRankTier(user.rankPoints || 0),
    gameRanks: user.gameRanks || {},
    medals: [...(user.medals || [])],
    clanId: user.clanId ?? null,
    wins: user.wins,
    gamesPlayed: user.gamesPlayed,
    charmPoints: user.charmPoints,
    arabicPoints: user.arabicPoints || 0,
    role: user.role || 'user',
    isBanned: Boolean(user.isBanned),
    isOnline: showOnline,
    lastActiveAt: user.lastActiveAt,
    privacy: user.privacy,
  };
}

export function toSelfProfile(user: StoredUser): UserProfile {
  const rolled = rollQuestStatsPeriod({ ...user.questStats });
  user.questStats = rolled;
  return {
    ...toPublicUser(user, user.id),
    coins: user.coins,
    ownedAvatars: [...user.ownedAvatars],
    ownedFrames: [...user.ownedFrames],
    ownedBackgrounds: [...(user.ownedBackgrounds || ['bg_default'])],
    ownedEntrances: [...(user.ownedEntrances || ['ent_none'])],
    lastDailyClaim: user.lastDailyClaim,
    dailyStreak: user.dailyStreak,
    blockedIds: [...user.blockedIds],
    questStats: { ...rolled, uniqueGamesPlayed: [...rolled.uniqueGamesPlayed] },
    claimedQuests: { ...(user.claimedQuests || {}) },
    unlockedAchievements: [...(user.unlockedAchievements || [])],
    createdAt: user.createdAt,
  };
}

export function createUser(input: {
  username: string;
  displayName: string;
  password: string;
  avatarId: string;
  country?: string;
}): { user: UserProfile; token: string } | { error: string } {
  const cleanUsername = input.username.trim();
  const cleanDisplay = sanitizeAndModerateText(input.displayName.trim() || cleanUsername);

  if (!/^[a-zA-Z0-9_\u0600-\u06FF]{3,20}$/.test(cleanUsername)) {
    return { error: 'INVALID_USERNAME' };
  }
  if (input.password.length < 6) {
    return { error: 'WEAK_PASSWORD' };
  }
  const exists = Object.values(db.users).some(
    (u) => u.username.toLowerCase() === cleanUsername.toLowerCase(),
  );
  if (exists) {
    return { error: 'USERNAME_TAKEN' };
  }

  const starterAvatars = ['av_nova', 'av_atlas'];
  const chosenAvatar = starterAvatars.includes(input.avatarId) ? input.avatarId : 'av_nova';
  const validCountry = COUNTRIES.some((c) => c.code === input.country) ? input.country! : 'SA';
  const id = `u_${crypto.randomUUID().slice(0, 12)}`;
  const now = Date.now();

  const newUser: StoredUser = {
    id,
    username: cleanUsername,
    displayName: cleanDisplay.slice(0, 32),
    passwordHash: hashPassword(input.password),
    avatarId: chosenAvatar,
    frameId: 'fr_none',
    backgroundId: 'bg_default',
    entranceId: 'ent_none',
    country: validCountry,
    bio: '',
    level: 1,
    xp: 0,
    rankPoints: 0,
    rankTier: 'bronze',
    gameRanks: {},
    medals: [],
    clanId: null,
    wins: 0,
    gamesPlayed: 0,
    charmPoints: 0,
    arabicPoints: 0,
    role: 'user',
    isBanned: false,
    isOnline: true,
    lastActiveAt: now,
    coins: 1000,
    ownedAvatars: [...starterAvatars],
    ownedFrames: ['fr_none'],
    ownedBackgrounds: ['bg_default'],
    ownedEntrances: ['ent_none'],
    lastDailyClaim: null,
    dailyStreak: 0,
    blockedIds: [],
    questStats: freshQuestStats(now),
    claimedQuests: {},
    unlockedAchievements: [],
    privacy: {
      profilePublic: true,
      allowFriendRequests: true,
      allowRoomInvites: true,
      showOnline: true,
      minorSafeMode: false,
      allowDirectMessages: 'everyone',
    },
    createdAt: now,
  };

  db.users[id] = newUser;
  pushNotification({
    userId: id,
    type: 'system',
    titleAr: 'مرحباً بك في PlayZone V2!',
    titleEn: 'Welcome to PlayZone V2!',
    bodyAr: 'تم منحك 1000 عملة ترحيبية. استكشف 43 لعبة والبطولات والكلانات الآن.',
    bodyEn: 'You received 1,000 starter coins. Explore 43 games, tournaments, and clans now.',
  });
  recordAuditEvent('auth', `New account registered: @${cleanUsername}`, id);
  saveDatabase();

  return {
    user: toSelfProfile(newUser),
    token: signSessionToken(id),
  };
}

export function loginUser(
  username: string,
  password: string,
): { user: UserProfile; token: string } | { error: string } {
  const clean = username.trim().toLowerCase();
  const user = Object.values(db.users).find((u) => u.username.toLowerCase() === clean);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: 'INVALID_CREDENTIALS' };
  }
  if (user.isBanned) {
    return { error: 'ACCOUNT_BANNED' };
  }
  user.lastActiveAt = Date.now();
  saveDatabase();
  return {
    user: toSelfProfile(user),
    token: signSessionToken(user.id),
  };
}

export function getUserById(userId: string): StoredUser | undefined {
  return db.users[userId];
}

export function touchUser(userId: string) {
  const u = db.users[userId];
  if (u) {
    u.lastActiveAt = Date.now();
  }
}

export function updateUserProfile(
  userId: string,
  patch: {
    displayName?: string;
    bio?: string;
    country?: string;
    avatarId?: string;
    frameId?: string;
    backgroundId?: string;
    entranceId?: string;
    privacy?: Partial<PrivacySettings>;
  },
): UserProfile | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'NOT_FOUND' };

  if (typeof patch.displayName === 'string') {
    const trimmed = sanitizeAndModerateText(patch.displayName.trim());
    if (trimmed.length < 2 || trimmed.length > 32) return { error: 'INVALID_DISPLAY_NAME' };
    user.displayName = trimmed;
  }
  if (typeof patch.bio === 'string') {
    user.bio = sanitizeAndModerateText(patch.bio.trim(), true).slice(0, 160);
  }
  if (typeof patch.country === 'string') {
    if (COUNTRIES.some((c) => c.code === patch.country)) {
      user.country = patch.country;
    }
  }
  if (typeof patch.avatarId === 'string') {
    if (!user.ownedAvatars.includes(patch.avatarId)) return { error: 'AVATAR_NOT_OWNED' };
    user.avatarId = patch.avatarId;
  }
  if (typeof patch.frameId === 'string') {
    if (!user.ownedFrames.includes(patch.frameId)) return { error: 'FRAME_NOT_OWNED' };
    user.frameId = patch.frameId;
  }
  if (typeof patch.backgroundId === 'string') {
    if (!user.ownedBackgrounds.includes(patch.backgroundId)) return { error: 'BACKGROUND_NOT_OWNED' };
    user.backgroundId = patch.backgroundId;
  }
  if (typeof patch.entranceId === 'string') {
    if (!user.ownedEntrances.includes(patch.entranceId)) return { error: 'ENTRANCE_NOT_OWNED' };
    user.entranceId = patch.entranceId;
  }
  if (patch.privacy) {
    const minorSafe = patch.privacy.minorSafeMode ?? user.privacy.minorSafeMode ?? false;
    user.privacy = {
      profilePublic: minorSafe ? false : (patch.privacy.profilePublic ?? user.privacy.profilePublic),
      allowFriendRequests: patch.privacy.allowFriendRequests ?? user.privacy.allowFriendRequests,
      allowRoomInvites: patch.privacy.allowRoomInvites ?? user.privacy.allowRoomInvites,
      showOnline: patch.privacy.showOnline ?? user.privacy.showOnline,
      minorSafeMode: minorSafe,
      allowDirectMessages: minorSafe
        ? 'friends'
        : (patch.privacy.allowDirectMessages ?? user.privacy.allowDirectMessages ?? 'everyone'),
    };
  }
  user.lastActiveAt = Date.now();
  saveDatabase();
  return toSelfProfile(user);
}

export function claimDailyReward(
  userId: string,
): { coinsAdded: number; streak: number; user: UserProfile } | { error: string; nextClaimAt: number } {
  const user = db.users[userId];
  if (!user) return { error: 'NOT_FOUND', nextClaimAt: 0 };
  const now = Date.now();
  const ONE_DAY = 24 * 60 * 60 * 1000;

  if (user.lastDailyClaim && now - user.lastDailyClaim < ONE_DAY) {
    return { error: 'ALREADY_CLAIMED', nextClaimAt: user.lastDailyClaim + ONE_DAY };
  }

  const keepStreak = user.lastDailyClaim && now - user.lastDailyClaim < ONE_DAY * 2;
  user.dailyStreak = keepStreak ? (user.dailyStreak % 7) + 1 : 1;
  const coinsAdded = 150 + (user.dailyStreak - 1) * 50;
  user.coins += coinsAdded;
  user.xp += 25;
  user.level = computeLevel(user.xp);
  user.lastDailyClaim = now;
  saveDatabase();
  return { coinsAdded, streak: user.dailyStreak, user: toSelfProfile(user) };
}

export function buyShopItem(userId: string, itemId: string): { user: UserProfile } | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'NOT_FOUND' };
  const item = SHOP_ITEMS.find((i) => i.id === itemId);
  if (!item) return { error: 'ITEM_NOT_FOUND' };

  if (item.category === 'avatar') {
    if (user.ownedAvatars.includes(item.id)) return { error: 'ALREADY_OWNED' };
    if (user.coins < item.price) return { error: 'INSUFFICIENT_COINS' };
    user.coins -= item.price;
    user.ownedAvatars.push(item.id);
    user.avatarId = item.id;
  } else if (item.category === 'frame') {
    if (user.ownedFrames.includes(item.id)) return { error: 'ALREADY_OWNED' };
    if (user.coins < item.price) return { error: 'INSUFFICIENT_COINS' };
    user.coins -= item.price;
    user.ownedFrames.push(item.id);
    user.frameId = item.id;
  } else if (item.category === 'background') {
    if (user.ownedBackgrounds.includes(item.id)) return { error: 'ALREADY_OWNED' };
    if (user.coins < item.price) return { error: 'INSUFFICIENT_COINS' };
    user.coins -= item.price;
    user.ownedBackgrounds.push(item.id);
    user.backgroundId = item.id;
  } else if (item.category === 'entrance') {
    if (user.ownedEntrances.includes(item.id)) return { error: 'ALREADY_OWNED' };
    if (user.coins < item.price) return { error: 'INSUFFICIENT_COINS' };
    user.coins -= item.price;
    user.ownedEntrances.push(item.id);
    user.entranceId = item.id;
  }
  saveDatabase();
  return { user: toSelfProfile(user) };
}

export function sendVirtualGift(
  senderId: string,
  targetUserId: string,
  giftId: string,
): { sender: UserProfile; receiver: PublicUser; gift: (typeof GIFT_ITEMS)[number] } | { error: string } {
  const sender = db.users[senderId];
  const receiver = db.users[targetUserId];
  if (!sender || !receiver) return { error: 'USER_NOT_FOUND' };
  if (senderId === targetUserId) return { error: 'CANNOT_GIFT_SELF' };
  if (receiver.blockedIds.includes(senderId) || sender.blockedIds.includes(targetUserId)) {
    return { error: 'BLOCKED' };
  }
  const gift = GIFT_ITEMS.find((g) => g.id === giftId);
  if (!gift) return { error: 'GIFT_NOT_FOUND' };
  if (sender.coins < gift.price) return { error: 'INSUFFICIENT_COINS' };

  sender.coins -= gift.price;
  sender.xp += 15;
  sender.level = computeLevel(sender.xp);
  rollQuestStatsPeriod(sender.questStats);
  sender.questStats.giftsSentToday += 1;

  receiver.charmPoints += gift.charmValue;
  receiver.coins += Math.floor(gift.price * 0.25);

  pushNotification({
    userId: receiver.id,
    type: 'gift_received',
    titleAr: 'هدية جديدة!',
    titleEn: 'New Virtual Gift!',
    bodyAr: `أرسل لك ${sender.displayName} ${gift.nameAr} (+${gift.charmValue} نقطة جاذبية).`,
    bodyEn: `${sender.displayName} sent you ${gift.nameEn} (+${gift.charmValue} charm).`,
    relatedId: sender.id,
  });

  saveDatabase();
  return { sender: toSelfProfile(sender), receiver: toPublicUser(receiver, senderId), gift };
}

export function pushNotification(input: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>) {
  const note: NotificationItem = {
    ...input,
    id: `n_${crypto.randomUUID().slice(0, 10)}`,
    read: false,
    createdAt: Date.now(),
  };
  db.notifications.unshift(note);
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
  return note;
}

export function getUserNotifications(userId: string): NotificationItem[] {
  return db.notifications.filter((n) => n.userId === userId).slice(0, 40);
}

export function markNotificationsRead(userId: string) {
  for (const n of db.notifications) {
    if (n.userId === userId) n.read = true;
  }
  saveDatabase();
}

export function searchPlayers(viewerId: string, queryText: string): PublicUser[] {
  const viewer = db.users[viewerId];
  const q = queryText.trim().toLowerCase();
  return Object.values(db.users)
    .filter((u) => {
      if (u.id === viewerId || u.isBanned) return false;
      if (viewer?.blockedIds.includes(u.id)) return false;
      if (u.blockedIds.includes(viewerId)) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
      );
    })
    .slice(0, 30)
    .map((u) => toPublicUser(u, viewerId));
}

export function areFriends(userAId: string, userBId: string): boolean {
  return db.friendRequests.some(
    (fr) =>
      fr.status === 'accepted' &&
      ((fr.fromId === userAId && fr.toId === userBId) ||
        (fr.fromId === userBId && fr.toId === userAId)),
  );
}

export function getFriendsData(userId: string) {
  const user = db.users[userId];
  if (!user) return { friends: [], incomingRequests: [], outgoingRequests: [] };

  const accepted = db.friendRequests.filter(
    (fr) => fr.status === 'accepted' && (fr.fromId === userId || fr.toId === userId),
  );
  const friendIds = accepted
    .map((fr) => (fr.fromId === userId ? fr.toId : fr.fromId))
    .filter((fid) => !user.blockedIds.includes(fid));

  const friends = friendIds
    .map((fid) => db.users[fid])
    .filter((u): u is StoredUser => Boolean(u) && !u.isBanned)
    .map((u) => toPublicUser(u, userId));

  const incomingRequests = db.friendRequests
    .filter((fr) => fr.status === 'pending' && fr.toId === userId && !user.blockedIds.includes(fr.fromId))
    .map((fr) => ({
      ...fr,
      user: db.users[fr.fromId] ? toPublicUser(db.users[fr.fromId], userId) : null,
    }))
    .filter((fr) => fr.user !== null);

  const outgoingRequests = db.friendRequests
    .filter((fr) => fr.status === 'pending' && fr.fromId === userId)
    .map((fr) => ({
      ...fr,
      user: db.users[fr.toId] ? toPublicUser(db.users[fr.toId], userId) : null,
    }))
    .filter((fr) => fr.user !== null);

  return { friends, incomingRequests, outgoingRequests };
}

export function sendFriendRequest(fromId: string, toId: string): { request: FriendRequest } | { error: string } {
  const from = db.users[fromId];
  const to = db.users[toId];
  if (!from || !to) return { error: 'USER_NOT_FOUND' };
  if (fromId === toId) return { error: 'CANNOT_ADD_SELF' };
  if (to.blockedIds.includes(fromId) || from.blockedIds.includes(toId)) return { error: 'BLOCKED' };
  if (!to.privacy.allowFriendRequests) return { error: 'FRIEND_REQUESTS_DISABLED' };

  const existing = db.friendRequests.find(
    (fr) =>
      ((fr.fromId === fromId && fr.toId === toId) || (fr.fromId === toId && fr.toId === fromId)) &&
      (fr.status === 'pending' || fr.status === 'accepted'),
  );
  if (existing) return { error: existing.status === 'accepted' ? 'ALREADY_FRIENDS' : 'REQUEST_PENDING' };

  const request: FriendRequest = {
    id: `fr_${crypto.randomUUID().slice(0, 10)}`,
    fromId,
    toId,
    status: 'pending',
    createdAt: Date.now(),
  };
  db.friendRequests.push(request);

  pushNotification({
    userId: toId,
    type: 'friend_request',
    titleAr: 'طلب صداقة جديد',
    titleEn: 'New Friend Request',
    bodyAr: `أرسل لك ${from.displayName} طلب صداقة.`,
    bodyEn: `${from.displayName} sent you a friend request.`,
    relatedId: fromId,
  });

  saveDatabase();
  return { request };
}

export function respondFriendRequest(
  userId: string,
  requestId: string,
  action: 'accept' | 'decline',
): { ok: true } | { error: string } {
  const req = db.friendRequests.find((fr) => fr.id === requestId && fr.toId === userId && fr.status === 'pending');
  if (!req) return { error: 'REQUEST_NOT_FOUND' };
  req.status = action === 'accept' ? 'accepted' : 'declined';

  if (action === 'accept') {
    const acceptor = db.users[userId];
    if (acceptor) {
      pushNotification({
        userId: req.fromId,
        type: 'friend_accepted',
        titleAr: 'تم قبول طلب الصداقة',
        titleEn: 'Friend Request Accepted',
        bodyAr: `أصبح ${acceptor.displayName} صديقك الآن!`,
        bodyEn: `${acceptor.displayName} accepted your friend request!`,
        relatedId: userId,
      });
    }
  }
  saveDatabase();
  return { ok: true };
}

export function blockUser(userId: string, targetId: string): { user: UserProfile } | { error: string } {
  const user = db.users[userId];
  const target = db.users[targetId];
  if (!user || !target) return { error: 'USER_NOT_FOUND' };
  if (userId === targetId) return { error: 'CANNOT_BLOCK_SELF' };
  if (!user.blockedIds.includes(targetId)) {
    user.blockedIds.push(targetId);
  }
  db.friendRequests = db.friendRequests.filter(
    (fr) => !((fr.fromId === userId && fr.toId === targetId) || (fr.fromId === targetId && fr.toId === userId)),
  );
  saveDatabase();
  return { user: toSelfProfile(user) };
}

export function unblockUser(userId: string, targetId: string): { user: UserProfile } | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'USER_NOT_FOUND' };
  user.blockedIds = user.blockedIds.filter((id) => id !== targetId);
  saveDatabase();
  return { user: toSelfProfile(user) };
}

export function createReport(input: {
  reporterId: string;
  targetUserId: string;
  reason: string;
  details: string;
  roomId?: string;
}): ReportRecord | { error: string } {
  if (!db.users[input.reporterId] || !db.users[input.targetUserId]) {
    return { error: 'USER_NOT_FOUND' };
  }
  const report: ReportRecord = {
    id: `rep_${crypto.randomUUID().slice(0, 10)}`,
    reporterId: input.reporterId,
    targetUserId: input.targetUserId,
    reason: sanitizeAndModerateText(input.reason).slice(0, 80),
    details: sanitizeAndModerateText(input.details).slice(0, 400),
    roomId: input.roomId,
    status: 'pending',
    createdAt: Date.now(),
  };
  db.reports.unshift(report);
  recordAuditEvent('moderation', `Report filed against ${input.targetUserId}`, input.reporterId);
  saveDatabase();
  return report;
}

function awardMedalIfAbsent(medals: string[], medal: string) {
  if (!medals.includes(medal)) medals.push(medal);
}

// ---------- QUESTS & ACHIEVEMENTS ----------

interface QuestTemplate {
  id: string;
  type: 'daily' | 'weekly' | 'achievement';
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  rewardRankPoints: number;
  progressFn: (u: StoredUser) => number;
}

const QUEST_TEMPLATES: QuestTemplate[] = [
  {
    id: 'dq_play_3',
    type: 'daily',
    titleAr: 'نجم الساحة اليومي',
    titleEn: 'Daily Arena Starter',
    descAr: 'العب 3 مباريات اليوم في أي لعبة داخل PlayZone.',
    descEn: 'Play 3 matches today in any PlayZone game.',
    target: 3,
    rewardCoins: 120,
    rewardXp: 40,
    rewardRankPoints: 15,
    progressFn: (u) => u.questStats.matchesPlayedToday,
  },
  {
    id: 'dq_win_1',
    type: 'daily',
    titleAr: 'انتصار اليوم',
    titleEn: 'Daily Victory',
    descAr: 'حقق فوزاً واحداً على الأقل اليوم.',
    descEn: 'Win at least 1 match today.',
    target: 1,
    rewardCoins: 160,
    rewardXp: 60,
    rewardRankPoints: 25,
    progressFn: (u) => u.questStats.winsToday,
  },
  {
    id: 'dq_arabic_50',
    type: 'daily',
    titleAr: 'تحدي الفكر العربي',
    titleEn: 'Arabic Brain Points',
    descAr: 'اجمع 50 نقطة اليوم في قسم الألعاب العربية.',
    descEn: 'Earn 50 points today in the Arabic Games hub.',
    target: 50,
    rewardCoins: 150,
    rewardXp: 55,
    rewardRankPoints: 20,
    progressFn: (u) => u.questStats.arabicCorrectToday,
  },
  {
    id: 'dq_gift_1',
    type: 'daily',
    titleAr: 'روح الصداقة',
    titleEn: 'Social Spirit',
    descAr: 'أرسل هدية افتراضية واحدة لصديق أو لاعب في الغرفة.',
    descEn: 'Send 1 virtual gift to a friend or room player.',
    target: 1,
    rewardCoins: 90,
    rewardXp: 35,
    rewardRankPoints: 10,
    progressFn: (u) => u.questStats.giftsSentToday,
  },
  {
    id: 'wq_play_15',
    type: 'weekly',
    titleAr: 'ماراثون الأسبوع',
    titleEn: 'Weekly Marathon',
    descAr: 'أكمل 15 مباراة خلال هذا الأسبوع.',
    descEn: 'Complete 15 matches this week.',
    target: 15,
    rewardCoins: 500,
    rewardXp: 180,
    rewardRankPoints: 70,
    progressFn: (u) => u.questStats.matchesPlayedWeek,
  },
  {
    id: 'wq_win_5',
    type: 'weekly',
    titleAr: 'سلسلة الأبطال الأسبوعية',
    titleEn: 'Weekly Winner Streak',
    descAr: 'فز في 5 مباريات خلال هذا الأسبوع.',
    descEn: 'Win 5 matches this week.',
    target: 5,
    rewardCoins: 650,
    rewardXp: 240,
    rewardRankPoints: 100,
    progressFn: (u) => u.questStats.winsWeek,
  },
  {
    id: 'ach_first_win',
    type: 'achievement',
    titleAr: 'الفوز الأول',
    titleEn: 'First Blood Victory',
    descAr: 'حقق أول فوز لك في PlayZone.',
    descEn: 'Achieve your very first victory in PlayZone.',
    target: 1,
    rewardCoins: 100,
    rewardXp: 50,
    rewardRankPoints: 20,
    progressFn: (u) => u.wins,
  },
  {
    id: 'ach_explorer_5',
    type: 'achievement',
    titleAr: 'مستكشف الألعاب',
    titleEn: 'Game Explorer',
    descAr: 'جرّب 5 ألعاب مختلفة على الأقل.',
    descEn: 'Play at least 5 different games.',
    target: 5,
    rewardCoins: 280,
    rewardXp: 110,
    rewardRankPoints: 45,
    progressFn: (u) => u.questStats.uniqueGamesPlayed.length,
  },
  {
    id: 'ach_arabic_scholar',
    type: 'achievement',
    titleAr: 'فارس اللغة والمعرفة',
    titleEn: 'Arabic Knowledge Master',
    descAr: 'اجمع 300 نقطة في الألعاب العربية.',
    descEn: 'Accumulate 300 points in Arabic games.',
    target: 300,
    rewardCoins: 420,
    rewardXp: 160,
    rewardRankPoints: 65,
    progressFn: (u) => u.arabicPoints,
  },
  {
    id: 'ach_tournament_champ',
    type: 'achievement',
    titleAr: 'بطل البطولات',
    titleEn: 'Tournament Conqueror',
    descAr: 'تُوج بلقب بطولة رسمية بنظام خروج المغلوب.',
    descEn: 'Win a knockout tournament championship.',
    target: 1,
    rewardCoins: 600,
    rewardXp: 250,
    rewardRankPoints: 120,
    progressFn: (u) => u.questStats.tournamentsWon,
  },
  {
    id: 'ach_diamond_tier',
    type: 'achievement',
    titleAr: 'أسطورة التصنيف الماسي',
    titleEn: 'Diamond Rank Legend',
    descAr: 'اصل إلى 2000 نقطة تصنيف عالمي.',
    descEn: 'Reach 2,000 Global Rank Points.',
    target: 2000,
    rewardCoins: 750,
    rewardXp: 300,
    rewardRankPoints: 80,
    progressFn: (u) => u.rankPoints,
  },
];

function isQuestClaimed(u: StoredUser, tmpl: QuestTemplate): boolean {
  if (tmpl.type === 'achievement') {
    return u.unlockedAchievements.includes(tmpl.id) || Boolean(u.claimedQuests[tmpl.id]);
  }
  const expectedKey = tmpl.type === 'daily' ? u.questStats.dailyDateKey : u.questStats.weekKey;
  return u.claimedQuests[tmpl.id] === expectedKey;
}

export function getUserQuests(userId: string): QuestViewItem[] {
  const user = db.users[userId];
  if (!user) return [];
  rollQuestStatsPeriod(user.questStats);
  return QUEST_TEMPLATES.map((t) => {
    const progress = Math.min(t.target, Math.max(0, t.progressFn(user)));
    return {
      id: t.id,
      type: t.type,
      titleAr: t.titleAr,
      titleEn: t.titleEn,
      descAr: t.descAr,
      descEn: t.descEn,
      target: t.target,
      progress,
      rewardCoins: t.rewardCoins,
      rewardXp: t.rewardXp,
      rewardRankPoints: t.rewardRankPoints,
      completed: progress >= t.target,
      claimed: isQuestClaimed(user, t),
    };
  });
}

export function claimQuestReward(
  userId: string,
  questId: string,
): { user: UserProfile; quests: QuestViewItem[] } | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'NOT_FOUND' };
  rollQuestStatsPeriod(user.questStats);
  const tmpl = QUEST_TEMPLATES.find((q) => q.id === questId);
  if (!tmpl) return { error: 'QUEST_NOT_FOUND' };
  if (isQuestClaimed(user, tmpl)) return { error: 'ALREADY_CLAIMED' };

  const progress = tmpl.progressFn(user);
  if (progress < tmpl.target) return { error: 'QUEST_NOT_COMPLETED' };

  if (tmpl.type === 'achievement') {
    if (!user.unlockedAchievements.includes(tmpl.id)) {
      user.unlockedAchievements.push(tmpl.id);
    }
    user.claimedQuests[tmpl.id] = 'unlocked';
    awardMedalIfAbsent(user.medals, tmpl.id);
  } else if (tmpl.type === 'daily') {
    user.claimedQuests[tmpl.id] = user.questStats.dailyDateKey;
  } else {
    user.claimedQuests[tmpl.id] = user.questStats.weekKey;
  }

  user.coins += tmpl.rewardCoins;
  user.xp += tmpl.rewardXp;
  user.level = computeLevel(user.xp);
  user.rankPoints += tmpl.rewardRankPoints;
  user.rankTier = computeRankTier(user.rankPoints);

  saveDatabase();
  return { user: toSelfProfile(user), quests: getUserQuests(userId) };
}

// ---------- MATCH OUTCOMES & PER-GAME RANKS ----------

export function recordMatchOutcome(record: Omit<MatchRecord, 'id' | 'createdAt'>) {
  const winRankDelta = record.mode === 'multiplayer' ? 40 : 25;
  const fullRecord: MatchRecord = {
    ...record,
    rankDelta: winRankDelta,
    id: `m_${crypto.randomUUID().slice(0, 10)}`,
    createdAt: Date.now(),
  };
  db.matches.unshift(fullRecord);
  if (db.matches.length > 1500) {
    db.matches = db.matches.slice(0, 1500);
  }

  const now = Date.now();
  const touchedClans = new Set<string>();

  for (const p of record.players) {
    const user = db.users[p.userId];
    if (!user) continue;
    rollQuestStatsPeriod(user.questStats, now);

    user.gamesPlayed += 1;
    user.questStats.matchesPlayedToday += 1;
    user.questStats.matchesPlayedWeek += 1;
    if (!user.questStats.uniqueGamesPlayed.includes(record.gameType)) {
      user.questStats.uniqueGamesPlayed.push(record.gameType);
    }

    const arabicEarned = record.arabicPointsAwarded?.[p.userId] || 0;
    let rpDelta = 0;
    let clanDelta = 0;

    if (p.result === 'win') {
      user.wins += 1;
      user.questStats.winsToday += 1;
      user.questStats.winsWeek += 1;
      user.coins += record.coinsAwarded;
      user.xp += record.xpAwarded;
      rpDelta = winRankDelta;
      clanDelta = 40;
      awardMedalIfAbsent(user.medals, 'first_win');
    } else if (p.result === 'draw') {
      user.coins += Math.floor(record.coinsAwarded * 0.45);
      user.xp += Math.floor(record.xpAwarded * 0.6);
      rpDelta = 12;
      clanDelta = 15;
    } else {
      user.coins += Math.floor(record.coinsAwarded * 0.2);
      user.xp += Math.floor(record.xpAwarded * 0.35);
      rpDelta = -5;
      clanDelta = 5;
    }

    if (arabicEarned > 0) {
      user.arabicPoints = (user.arabicPoints || 0) + arabicEarned;
      user.questStats.arabicCorrectToday += arabicEarned;
      user.xp += Math.max(5, Math.round(arabicEarned / 4));
      rpDelta += Math.max(4, Math.round(arabicEarned / 5));
      clanDelta += Math.max(4, Math.round(arabicEarned / 6));
    }

    // Per-game rank progression across all 8 tiers
    const prevGameRank = user.gameRanks[record.gameType] || {
      points: 0,
      tier: 'bronze' as RankTier,
      wins: 0,
      gamesPlayed: 0,
    };
    const nextGamePts = Math.max(0, prevGameRank.points + Math.max(5, rpDelta));
    user.gameRanks[record.gameType] = {
      points: nextGamePts,
      tier: computeRankTier(nextGamePts),
      wins: prevGameRank.wins + (p.result === 'win' ? 1 : 0),
      gamesPlayed: prevGameRank.gamesPlayed + 1,
    };

    user.level = computeLevel(user.xp);
    user.rankPoints = Math.max(0, (user.rankPoints || 0) + rpDelta);
    user.rankTier = computeRankTier(user.rankPoints);

    if (user.rankPoints >= 700) awardMedalIfAbsent(user.medals, 'rank_gold');
    if (user.rankPoints >= 2000) awardMedalIfAbsent(user.medals, 'rank_diamond');
    if (user.rankPoints >= 2800) awardMedalIfAbsent(user.medals, 'rank_master');
    if (user.rankPoints >= 4500) awardMedalIfAbsent(user.medals, 'rank_champion');

    if (user.clanId && db.clans[user.clanId]) {
      const clan = db.clans[user.clanId];
      clan.totalPoints += clanDelta;
      clan.pointEvents.push({ points: clanDelta, createdAt: now });
      if (clan.pointEvents.length > 1000) clan.pointEvents = clan.pointEvents.slice(-1000);
      if (clan.members[user.id]) {
        clan.members[user.id].contributedPoints += clanDelta;
      }
      touchedClans.add(clan.id);
    }
  }

  // Update Global Top 3 medals dynamically
  const topUsers = Object.values(db.users)
    .filter((u) => !u.isBanned)
    .sort((a, b) => b.rankPoints - a.rankPoints || b.wins - a.wins)
    .slice(0, 3);
  topUsers.forEach((tu, idx) => {
    if (tu.rankPoints > 0) {
      if (idx === 0) awardMedalIfAbsent(tu.medals, 'global_champion');
      awardMedalIfAbsent(tu.medals, 'global_top3');
    }
  });

  if (record.warId) {
    resolveWarMatchOutcome(
      record.warId,
      fullRecord.id,
      record.roomId,
      record.gameType,
      record.winnerId,
      record.players.map((p) => p.userId),
    );
  }

  if (record.tournamentId && record.tournamentMatchId) {
    resolveTournamentMatch(
      record.tournamentId,
      record.tournamentMatchId,
      record.winnerId,
    );
  }

  saveDatabase();
  for (const cid of touchedClans) emitClanUpdate(cid);
  return fullRecord;
}

export function getUserMatches(userId: string): MatchRecord[] {
  return db.matches
    .filter((m) => m.players.some((p) => p.userId === userId))
    .slice(0, 30);
}

// ---------- GLOBAL LEADERBOARDS ----------

function getPeriodCutoff(period: LeaderboardPeriod): number {
  const now = Date.now();
  if (period === 'weekly') return now - 7 * 24 * 60 * 60 * 1000;
  if (period === 'monthly') return now - 30 * 24 * 60 * 60 * 1000;
  if (period === 'yearly') return now - 365 * 24 * 60 * 60 * 1000;
  return 0;
}

export function getGlobalLeaderboard(
  period: LeaderboardPeriod = 'all',
  gameType: GameId | 'all' = 'all',
  country = 'all',
): GlobalLeaderboardEntry[] {
  const cutoff = getPeriodCutoff(period);
  const usePerGameAllTime = period === 'all' && gameType !== 'all';
  const useAggregatedMatches = period !== 'all';

  const statsByUser = new Map<string, { points: number; wins: number; games: number }>();

  if (useAggregatedMatches) {
    for (const m of db.matches) {
      if (cutoff > 0 && m.createdAt < cutoff) continue;
      if (gameType !== 'all' && m.gameType !== gameType) continue;
      for (const p of m.players) {
        const cur = statsByUser.get(p.userId) || { points: 0, wins: 0, games: 0 };
        cur.games += 1;
        const arBonus = m.arabicPointsAwarded?.[p.userId] ? Math.round((m.arabicPointsAwarded[p.userId] || 0) / 5) : 0;
        if (p.result === 'win') {
          cur.wins += 1;
          cur.points += (m.rankDelta || 25) + arBonus;
        } else if (p.result === 'draw') {
          cur.points += 12 + arBonus;
        } else {
          cur.points += 5 + arBonus;
        }
        statsByUser.set(p.userId, cur);
      }
    }
  }

  const allUsers = Object.values(db.users).filter(
    (u) => !u.isBanned && (country === 'all' || u.country === country),
  );
  const ranked = allUsers
    .map((u) => {
      const agg = statsByUser.get(u.id);
      const gameStat = gameType !== 'all' ? u.gameRanks?.[gameType] : undefined;
      const pts = useAggregatedMatches
        ? (agg?.points ?? 0)
        : usePerGameAllTime
        ? (gameStat?.points ?? 0)
        : u.rankPoints;
      const wins = useAggregatedMatches
        ? (agg?.wins ?? 0)
        : usePerGameAllTime
        ? (gameStat?.wins ?? 0)
        : u.wins;
      const games = useAggregatedMatches
        ? (agg?.games ?? 0)
        : usePerGameAllTime
        ? (gameStat?.gamesPlayed ?? 0)
        : u.gamesPlayed;
      const clan = u.clanId ? db.clans[u.clanId] : undefined;
      return {
        user: u,
        pts,
        wins,
        games,
        tier: usePerGameAllTime ? computeRankTier(pts) : computeRankTier(u.rankPoints),
        clanTag: clan?.tag || null,
        clanColor: clan?.color || null,
      };
    })
    .filter((entry) =>
      !useAggregatedMatches && !usePerGameAllTime
        ? true
        : entry.games > 0 || entry.pts > 0 || allUsers.length <= 20,
    )
    .sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.user.xp - a.user.xp)
    .slice(0, 100);

  return ranked.map((item, idx) => {
    const rank = idx + 1;
    const medal: GlobalLeaderboardEntry['medal'] =
      item.pts > 0
        ? rank === 1
          ? 'gold'
          : rank === 2
          ? 'silver'
          : rank === 3
          ? 'bronze'
          : rank <= 10
          ? 'top10'
          : null
        : null;
    return {
      rank,
      userId: item.user.id,
      username: item.user.username,
      displayName: item.user.displayName,
      avatarId: item.user.avatarId,
      frameId: item.user.frameId,
      country: item.user.country || 'SA',
      level: computeLevel(item.user.xp),
      rankPoints: item.pts,
      rankTier: item.tier,
      wins: item.wins,
      gamesPlayed: item.games,
      medal,
      clanTag: item.clanTag,
      clanColor: item.clanColor,
    };
  });
}

export function getLeaderboard(viewerId: string): PublicUser[] {
  return Object.values(db.users)
    .filter((u) => !u.isBanned)
    .sort((a, b) => b.rankPoints - a.rankPoints || b.xp - a.xp || b.wins - a.wins)
    .slice(0, 20)
    .map((u) => toPublicUser(u, viewerId));
}

// ---------- CLANS SYSTEM ----------

function getClanPointsForPeriod(clan: StoredClan, days: number): number {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return clan.pointEvents
    .filter((ev) => ev.createdAt >= cutoff)
    .reduce((acc, ev) => acc + ev.points, 0);
}

export function toClanPublicView(clan: StoredClan): ClanPublicView {
  const members: ClanMember[] = Object.entries(clan.members)
    .map(([uid, meta]) => {
      const u = db.users[uid];
      if (!u) return null;
      return {
        userId: u.id,
        username: u.username,
        displayName: u.displayName,
        avatarId: u.avatarId,
        frameId: u.frameId,
        country: u.country || 'SA',
        rankPoints: u.rankPoints || 0,
        level: computeLevel(u.xp),
        role: meta.role,
        contributedPoints: meta.contributedPoints,
        joinedAt: meta.joinedAt,
      };
    })
    .filter((m): m is ClanMember => m !== null)
    .sort((a, b) => {
      const roleOrder = { leader: 0, co_leader: 1, member: 2 };
      return roleOrder[a.role] - roleOrder[b.role] || b.contributedPoints - a.contributedPoints;
    });

  return {
    id: clan.id,
    name: clan.name,
    tag: clan.tag,
    description: clan.description,
    emblemId: clan.emblemId,
    color: clan.color,
    leaderId: clan.leaderId,
    totalPoints: clan.totalPoints,
    weeklyPoints: getClanPointsForPeriod(clan, 7),
    monthlyPoints: getClanPointsForPeriod(clan, 30),
    warsWon: clan.warsWon,
    warsPlayed: clan.warsPlayed,
    memberCount: members.length,
    maxMembers: clan.maxMembers,
    medals: [...clan.medals],
    members,
    createdAt: clan.createdAt,
  };
}

export function toClanDetailView(clan: StoredClan, viewerId: string): ClanDetailView {
  const base = toClanPublicView(clan);
  const isMember = Boolean(clan.members[viewerId]);
  const joinRequests = isMember
    ? db.clanRequests.filter((r) => r.clanId === clan.id)
    : [];
  return {
    ...base,
    chat: isMember ? clan.chat.slice(-80) : [],
    joinRequests,
  };
}

export function createClan(
  userId: string,
  input: {
    name: string;
    tag: string;
    description: string;
    emblemId: ClanEmblemId;
    color: ClanColor;
  },
): { clan: ClanDetailView; user: UserProfile } | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'USER_NOT_FOUND' };
  if (user.clanId && db.clans[user.clanId]) return { error: 'ALREADY_IN_CLAN' };

  const name = sanitizeAndModerateText(input.name.trim());
  const tag = input.tag.trim().toUpperCase();
  if (name.length < 3 || name.length > 28) return { error: 'INVALID_CLAN_NAME' };
  if (tag.length < 2 || tag.length > 5) return { error: 'INVALID_CLAN_TAG' };

  const nameExists = Object.values(db.clans).some(
    (c) => c.name.toLowerCase() === name.toLowerCase(),
  );
  if (nameExists) return { error: 'CLAN_NAME_TAKEN' };

  const tagExists = Object.values(db.clans).some((c) => c.tag.toUpperCase() === tag);
  if (tagExists) return { error: 'CLAN_TAG_TAKEN' };

  const emblemId = CLAN_EMBLEMS.includes(input.emblemId) ? input.emblemId : 'shield';
  const color = CLAN_COLORS.includes(input.color) ? input.color : 'violet';
  const id = `clan_${crypto.randomUUID().slice(0, 10)}`;
  const now = Date.now();

  const clan: StoredClan = {
    id,
    name,
    tag,
    description: sanitizeAndModerateText(input.description.trim()).slice(0, 180),
    emblemId,
    color,
    leaderId: userId,
    totalPoints: 0,
    warsWon: 0,
    warsPlayed: 0,
    maxMembers: 50,
    medals: [],
    members: {
      [userId]: {
        role: 'leader',
        contributedPoints: 0,
        joinedAt: now,
      },
    },
    chat: [
      {
        id: `cmsg_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        username: user.username,
        displayName: user.displayName,
        avatarId: user.avatarId,
        role: 'leader',
        text: `${name} [${tag}]`,
        createdAt: now,
      },
    ],
    pointEvents: [],
    createdAt: now,
  };

  db.clans[id] = clan;
  user.clanId = id;
  db.clanRequests = db.clanRequests.filter((r) => r.userId !== userId);
  saveDatabase();
  return { clan: toClanDetailView(clan, userId), user: toSelfProfile(user) };
}

export function listClans(queryText = ''): ClanPublicView[] {
  const q = queryText.trim().toLowerCase();
  return Object.values(db.clans)
    .filter((c) => !q || c.name.toLowerCase().includes(q) || c.tag.toLowerCase().includes(q))
    .sort((a, b) => b.totalPoints - a.totalPoints || Object.keys(b.members).length - Object.keys(a.members).length)
    .slice(0, 60)
    .map(toClanPublicView);
}

export function getClanDetail(clanId: string, viewerId: string): ClanDetailView | null {
  const clan = db.clans[clanId];
  if (!clan) return null;
  return toClanDetailView(clan, viewerId);
}

export function requestJoinClan(userId: string, clanId: string): { request: ClanJoinRequest } | { error: string } {
  const user = db.users[userId];
  const clan = db.clans[clanId];
  if (!user || !clan) return { error: 'NOT_FOUND' };
  if (user.clanId && db.clans[user.clanId]) return { error: 'ALREADY_IN_CLAN' };
  if (Object.keys(clan.members).length >= clan.maxMembers) return { error: 'CLAN_FULL' };

  const duplicate = db.clanRequests.find((r) => r.clanId === clanId && r.userId === userId);
  if (duplicate) return { error: 'REQUEST_PENDING' };

  const request: ClanJoinRequest = {
    id: `creq_${crypto.randomUUID().slice(0, 10)}`,
    clanId,
    userId,
    username: user.username,
    displayName: user.displayName,
    avatarId: user.avatarId,
    country: user.country || 'SA',
    rankPoints: user.rankPoints || 0,
    createdAt: Date.now(),
  };
  db.clanRequests.push(request);

  for (const [mid, meta] of Object.entries(clan.members)) {
    if (meta.role === 'leader' || meta.role === 'co_leader') {
      pushNotification({
        userId: mid,
        type: 'system',
        titleAr: 'طلب انضمام للكلان',
        titleEn: 'Clan Join Request',
        bodyAr: `طلب ${user.displayName} الانضمام إلى كلان ${clan.name}.`,
        bodyEn: `${user.displayName} requested to join ${clan.name}.`,
        clanId: clan.id,
      });
    }
  }
  saveDatabase();
  emitClanUpdate(clan.id);
  return { request };
}

export function respondClanJoinRequest(
  actorId: string,
  clanId: string,
  requestId: string,
  action: 'accept' | 'decline',
): { clan: ClanDetailView } | { error: string } {
  const clan = db.clans[clanId];
  if (!clan) return { error: 'CLAN_NOT_FOUND' };
  const actorRole = clan.members[actorId]?.role;
  if (actorRole !== 'leader' && actorRole !== 'co_leader') return { error: 'FORBIDDEN' };

  const reqIdx = db.clanRequests.findIndex((r) => r.id === requestId && r.clanId === clanId);
  if (reqIdx === -1) return { error: 'REQUEST_NOT_FOUND' };
  const req = db.clanRequests[reqIdx];
  db.clanRequests.splice(reqIdx, 1);

  if (action === 'accept') {
    const targetUser = db.users[req.userId];
    if (!targetUser) return { error: 'USER_NOT_FOUND' };
    if (targetUser.clanId && db.clans[targetUser.clanId]) return { error: 'USER_ALREADY_IN_CLAN' };
    if (Object.keys(clan.members).length >= clan.maxMembers) return { error: 'CLAN_FULL' };

    clan.members[targetUser.id] = {
      role: 'member',
      contributedPoints: 0,
      joinedAt: Date.now(),
    };
    targetUser.clanId = clan.id;
    db.clanRequests = db.clanRequests.filter((r) => r.userId !== targetUser.id);
    pushNotification({
      userId: targetUser.id,
      type: 'system',
      titleAr: 'تم قبولك في الكلان!',
      titleEn: 'Clan Request Accepted!',
      bodyAr: `أصبحت عضواً في كلان ${clan.name} [${clan.tag}].`,
      bodyEn: `You are now a member of ${clan.name} [${clan.tag}].`,
      clanId: clan.id,
    });
  }

  saveDatabase();
  emitClanUpdate(clan.id);
  return { clan: toClanDetailView(clan, actorId) };
}

export function inviteFriendToClan(
  actorId: string,
  clanId: string,
  targetUserId: string,
): { ok: true } | { error: string } {
  const clan = db.clans[clanId];
  const actor = db.users[actorId];
  const target = db.users[targetUserId];
  if (!clan || !actor || !target) return { error: 'NOT_FOUND' };
  const actorRole = clan.members[actorId]?.role;
  if (actorRole !== 'leader' && actorRole !== 'co_leader') return { error: 'FORBIDDEN' };
  if (target.blockedIds.includes(actorId) || actor.blockedIds.includes(targetUserId)) {
    return { error: 'BLOCKED' };
  }
  if (target.clanId && db.clans[target.clanId]) return { error: 'USER_ALREADY_IN_CLAN' };

  pushNotification({
    userId: targetUserId,
    type: 'clan_invite',
    titleAr: `دعوة للانضمام إلى كلان ${clan.name}`,
    titleEn: `Clan Invite: ${clan.name}`,
    bodyAr: `يدعوك ${actor.displayName} للانضمام إلى كلان ${clan.name} [${clan.tag}].`,
    bodyEn: `${actor.displayName} invited you to join ${clan.name} [${clan.tag}].`,
    relatedId: actorId,
    clanId: clan.id,
  });
  saveDatabase();
  return { ok: true };
}

export function acceptClanInvite(
  userId: string,
  clanId: string,
): { clan: ClanDetailView; user: UserProfile } | { error: string } {
  const user = db.users[userId];
  const clan = db.clans[clanId];
  if (!user || !clan) return { error: 'NOT_FOUND' };
  if (user.clanId && db.clans[user.clanId]) return { error: 'ALREADY_IN_CLAN' };
  if (Object.keys(clan.members).length >= clan.maxMembers) return { error: 'CLAN_FULL' };

  const hasInvite = db.notifications.some(
    (n) => n.userId === userId && n.type === 'clan_invite' && n.clanId === clanId,
  );
  if (!hasInvite) return { error: 'NO_INVITE' };

  clan.members[userId] = {
    role: 'member',
    contributedPoints: 0,
    joinedAt: Date.now(),
  };
  user.clanId = clan.id;
  db.clanRequests = db.clanRequests.filter((r) => r.userId !== userId);
  saveDatabase();
  emitClanUpdate(clan.id);
  return { clan: toClanDetailView(clan, userId), user: toSelfProfile(user) };
}

export function updateClanMemberRole(
  actorId: string,
  clanId: string,
  targetUserId: string,
  role: ClanRole,
): { clan: ClanDetailView } | { error: string } {
  const clan = db.clans[clanId];
  if (!clan) return { error: 'CLAN_NOT_FOUND' };
  if (clan.leaderId !== actorId) return { error: 'FORBIDDEN' };
  if (!clan.members[targetUserId]) return { error: 'NOT_A_MEMBER' };
  if (actorId === targetUserId) return { error: 'CANNOT_CHANGE_SELF' };

  if (role === 'leader') {
    clan.members[actorId].role = 'co_leader';
    clan.members[targetUserId].role = 'leader';
    clan.leaderId = targetUserId;
  } else {
    clan.members[targetUserId].role = role;
  }
  saveDatabase();
  emitClanUpdate(clan.id);
  return { clan: toClanDetailView(clan, actorId) };
}

export function kickClanMember(
  actorId: string,
  clanId: string,
  targetUserId: string,
): { clan: ClanDetailView } | { error: string } {
  const clan = db.clans[clanId];
  if (!clan) return { error: 'CLAN_NOT_FOUND' };
  const actorRole = clan.members[actorId]?.role;
  const targetRole = clan.members[targetUserId]?.role;
  if (!actorRole || !targetRole) return { error: 'NOT_A_MEMBER' };
  if (actorId === targetUserId) return { error: 'CANNOT_KICK_SELF' };
  if (actorRole === 'member') return { error: 'FORBIDDEN' };
  if (actorRole === 'co_leader' && targetRole !== 'member') return { error: 'FORBIDDEN' };

  delete clan.members[targetUserId];
  const targetUser = db.users[targetUserId];
  if (targetUser) targetUser.clanId = null;

  saveDatabase();
  emitClanUpdate(clan.id);
  return { clan: toClanDetailView(clan, actorId) };
}

export function leaveClan(userId: string, clanId: string): { user: UserProfile } | { error: string } {
  const user = db.users[userId];
  const clan = db.clans[clanId];
  if (!user || !clan) return { error: 'NOT_FOUND' };
  if (!clan.members[userId]) return { error: 'NOT_A_MEMBER' };

  const wasLeader = clan.leaderId === userId;
  delete clan.members[userId];
  user.clanId = null;

  const remainingIds = Object.keys(clan.members);
  if (remainingIds.length === 0) {
    delete db.clans[clanId];
    db.clanRequests = db.clanRequests.filter((r) => r.clanId !== clanId);
  } else if (wasLeader) {
    const nextLeader =
      remainingIds.find((id) => clan.members[id].role === 'co_leader') || remainingIds[0];
    clan.members[nextLeader].role = 'leader';
    clan.leaderId = nextLeader;
  }

  saveDatabase();
  if (db.clans[clanId]) emitClanUpdate(clanId);
  return { user: toSelfProfile(user) };
}

export function postClanChat(
  userId: string,
  clanId: string,
  text: string,
): { clan: ClanDetailView } | { error: string } {
  const user = db.users[userId];
  const clan = db.clans[clanId];
  if (!user || !clan) return { error: 'NOT_FOUND' };
  const member = clan.members[userId];
  if (!member) return { error: 'FORBIDDEN' };
  const clean = sanitizeAndModerateText(text, Boolean(user.privacy.minorSafeMode)).slice(0, 260);
  if (!clean) return { error: 'EMPTY_MESSAGE' };

  clan.chat.push({
    id: `cmsg_${crypto.randomUUID().slice(0, 8)}`,
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarId: user.avatarId,
    role: member.role,
    text: clean,
    createdAt: Date.now(),
  });
  if (clan.chat.length > 150) clan.chat = clan.chat.slice(-150);
  saveDatabase();
  emitClanUpdate(clan.id);
  return { clan: toClanDetailView(clan, userId) };
}

export function getClanLeaderboard(period: 'weekly' | 'monthly' | 'all' = 'all'): ClanLeaderboardEntry[] {
  const clans = Object.values(db.clans);
  const scored = clans
    .map((c) => {
      const pts =
        period === 'weekly'
          ? getClanPointsForPeriod(c, 7)
          : period === 'monthly'
          ? getClanPointsForPeriod(c, 30)
          : c.totalPoints;
      return { clan: c, pts };
    })
    .sort((a, b) => b.pts - a.pts || b.clan.warsWon - a.clan.warsWon)
    .slice(0, 100);

  return scored.map((item, idx) => {
    const rank = idx + 1;
    const medal: ClanLeaderboardEntry['medal'] =
      item.pts > 0 ? (rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : null) : null;
    return {
      rank,
      id: item.clan.id,
      name: item.clan.name,
      tag: item.clan.tag,
      emblemId: item.clan.emblemId,
      color: item.clan.color,
      memberCount: Object.keys(item.clan.members).length,
      points: item.pts,
      warsWon: item.clan.warsWon,
      warsPlayed: item.clan.warsPlayed,
      medal,
    };
  });
}

// ---------- CLAN WARS SYSTEM ----------

export function listClanWars(clanId?: string): ClanWar[] {
  return Object.values(db.clanWars)
    .filter((w) => !clanId || w.challengerClanId === clanId || w.opponentClanId === clanId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}

export function getClanWarById(warId: string): ClanWar | undefined {
  return db.clanWars[warId];
}

export function setWarActiveRoom(warId: string, roomId: string | null) {
  const war = db.clanWars[warId];
  if (!war) return;
  war.activeRoomId = roomId;
  saveDatabase();
}

export function challengeClan(
  actorId: string,
  input: {
    targetClanId: string;
    gameType: GameId;
    bestOf: 3 | 5;
    title: string;
  },
): { war: ClanWar } | { error: string } {
  const actor = db.users[actorId];
  if (!actor || !actor.clanId) return { error: 'NOT_IN_CLAN' };
  const myClan = db.clans[actor.clanId];
  const oppClan = db.clans[input.targetClanId];
  if (!myClan || !oppClan) return { error: 'CLAN_NOT_FOUND' };
  if (myClan.id === oppClan.id) return { error: 'CANNOT_CHALLENGE_SELF' };

  const actorRole = myClan.members[actorId]?.role;
  if (actorRole !== 'leader' && actorRole !== 'co_leader') return { error: 'FORBIDDEN' };

  const duplicate = Object.values(db.clanWars).some(
    (w) =>
      (w.status === 'pending' || w.status === 'active') &&
      ((w.challengerClanId === myClan.id && w.opponentClanId === oppClan.id) ||
        (w.challengerClanId === oppClan.id && w.opponentClanId === myClan.id)),
  );
  if (duplicate) return { error: 'WAR_ALREADY_EXISTS' };

  const bestOf: 3 | 5 = input.bestOf === 5 ? 5 : 3;
  const war: ClanWar = {
    id: `war_${crypto.randomUUID().slice(0, 10)}`,
    title: sanitizeAndModerateText(input.title.trim()).slice(0, 48) || `${myClan.tag} vs ${oppClan.tag}`,
    gameType: input.gameType,
    bestOf,
    status: 'pending',
    challengerClanId: myClan.id,
    challengerName: myClan.name,
    challengerTag: myClan.tag,
    challengerEmblem: myClan.emblemId,
    challengerColor: myClan.color,
    challengerScore: 0,
    opponentClanId: oppClan.id,
    opponentName: oppClan.name,
    opponentTag: oppClan.tag,
    opponentEmblem: oppClan.emblemId,
    opponentColor: oppClan.color,
    opponentScore: 0,
    activeRoomId: null,
    winnerClanId: null,
    matches: [],
    createdBy: actorId,
    createdAt: Date.now(),
    finishedAt: null,
  };
  db.clanWars[war.id] = war;

  for (const [mid, meta] of Object.entries(oppClan.members)) {
    if (meta.role === 'leader' || meta.role === 'co_leader') {
      pushNotification({
        userId: mid,
        type: 'clan_war_challenge',
        titleAr: `تحدي حرب كلانات من ${myClan.name}`,
        titleEn: `Clan War Challenge from ${myClan.name}`,
        bodyAr: `تحدى كلان ${myClan.name} [${myClan.tag}] كلانكم في حرب (${war.gameType}).`,
        bodyEn: `${myClan.name} [${myClan.tag}] challenged your clan to a ${war.gameType} war.`,
        warId: war.id,
        clanId: oppClan.id,
      });
    }
  }

  saveDatabase();
  return { war };
}

export function respondClanWar(
  actorId: string,
  warId: string,
  action: 'accept' | 'decline',
): { war: ClanWar } | { error: string } {
  const war = db.clanWars[warId];
  if (!war || war.status !== 'pending') return { error: 'WAR_NOT_FOUND' };
  const oppClan = db.clans[war.opponentClanId];
  if (!oppClan) return { error: 'CLAN_NOT_FOUND' };
  const role = oppClan.members[actorId]?.role;
  if (role !== 'leader' && role !== 'co_leader') return { error: 'FORBIDDEN' };

  war.status = action === 'accept' ? 'active' : 'declined';
  saveDatabase();
  return { war };
}

function resolveWarMatchOutcome(
  warId: string,
  matchId: string,
  roomId: string,
  gameType: GameId,
  winnerUserId: string | null,
  participantUserIds: string[],
) {
  const war = db.clanWars[warId];
  if (!war || war.status !== 'active') return;
  war.activeRoomId = null;

  const hasChallenger = participantUserIds.some((uid) => db.users[uid]?.clanId === war.challengerClanId);
  const hasOpponent = participantUserIds.some((uid) => db.users[uid]?.clanId === war.opponentClanId);
  if (!hasChallenger || !hasOpponent || !winnerUserId) return;

  const winnerUser = db.users[winnerUserId];
  if (!winnerUser || !winnerUser.clanId) return;

  let winnerClanId: string | null = null;
  if (winnerUser.clanId === war.challengerClanId) {
    war.challengerScore += 1;
    winnerClanId = war.challengerClanId;
  } else if (winnerUser.clanId === war.opponentClanId) {
    war.opponentScore += 1;
    winnerClanId = war.opponentClanId;
  } else {
    return;
  }

  war.matches.push({
    matchId,
    roomId,
    gameType,
    winnerClanId,
    winnerUserId,
    createdAt: Date.now(),
  });

  const targetWins = Math.ceil(war.bestOf / 2);
  if (war.challengerScore >= targetWins || war.opponentScore >= targetWins) {
    const victoriousClanId =
      war.challengerScore > war.opponentScore ? war.challengerClanId : war.opponentClanId;
    war.status = 'finished';
    war.winnerClanId = victoriousClanId;
    war.finishedAt = Date.now();

    const chClan = db.clans[war.challengerClanId];
    const opClan = db.clans[war.opponentClanId];
    if (chClan) chClan.warsPlayed += 1;
    if (opClan) opClan.warsPlayed += 1;

    const winClan = db.clans[victoriousClanId];
    if (winClan) {
      winClan.warsWon += 1;
      winClan.totalPoints += 250;
      winClan.pointEvents.push({ points: 250, createdAt: Date.now() });
      awardMedalIfAbsent(winClan.medals, 'war_victor');

      for (const uid of Object.keys(winClan.members)) {
        const u = db.users[uid];
        if (!u) continue;
        if (participantUserIds.includes(uid)) {
          u.coins += 150;
          u.rankPoints += 50;
          u.rankTier = computeRankTier(u.rankPoints);
          awardMedalIfAbsent(u.medals, 'war_champion');
        }
      }
      emitClanUpdate(winClan.id);
    }
  }
}

// ---------- DIRECT MESSAGES ----------

export function getDirectThreads(userId: string): DirectThreadSummary[] {
  const user = db.users[userId];
  if (!user) return [];

  const peerMap = new Map<string, DirectMessageItem | null>();

  // Include friends
  const { friends } = getFriendsData(userId);
  for (const f of friends) {
    peerMap.set(f.id, null);
  }

  // Include existing DM peers
  for (const dm of db.directMessages) {
    if (dm.fromId !== userId && dm.toId !== userId) continue;
    const peerId = dm.fromId === userId ? dm.toId : dm.fromId;
    if (user.blockedIds.includes(peerId)) continue;
    const peer = db.users[peerId];
    if (!peer || peer.isBanned || peer.blockedIds.includes(userId)) continue;
    const existing = peerMap.get(peerId);
    if (!existing || dm.createdAt > existing.createdAt) {
      peerMap.set(peerId, dm);
    }
  }

  const summaries: DirectThreadSummary[] = [];
  for (const [peerId, lastMessage] of peerMap.entries()) {
    const peer = db.users[peerId];
    if (!peer || peer.isBanned) continue;
    summaries.push({
      peer: toPublicUser(peer, userId),
      lastMessage,
    });
  }

  return summaries.sort((a, b) => (b.lastMessage?.createdAt || 0) - (a.lastMessage?.createdAt || 0));
}

export function getDirectMessages(userId: string, peerId: string): DirectMessageItem[] | { error: string } {
  const user = db.users[userId];
  const peer = db.users[peerId];
  if (!user || !peer) return { error: 'USER_NOT_FOUND' };
  if (user.blockedIds.includes(peerId) || peer.blockedIds.includes(userId)) {
    return { error: 'BLOCKED' };
  }
  return db.directMessages
    .filter(
      (m) =>
        (m.fromId === userId && m.toId === peerId) ||
        (m.fromId === peerId && m.toId === userId),
    )
    .slice(-100);
}

export function sendDirectMessage(
  fromId: string,
  toId: string,
  text: string,
): { message: DirectMessageItem } | { error: string } {
  const from = db.users[fromId];
  const to = db.users[toId];
  if (!from || !to) return { error: 'USER_NOT_FOUND' };
  if (fromId === toId) return { error: 'CANNOT_DM_SELF' };
  if (from.isBanned || to.isBanned) return { error: 'ACCOUNT_BANNED' };
  if (from.blockedIds.includes(toId) || to.blockedIds.includes(fromId)) {
    return { error: 'BLOCKED' };
  }

  const isFriends = areFriends(fromId, toId);
  if (to.privacy.allowDirectMessages === 'none') {
    return { error: 'DM_DISABLED' };
  }
  if ((to.privacy.allowDirectMessages === 'friends' || to.privacy.minorSafeMode || from.privacy.minorSafeMode) && !isFriends) {
    return { error: 'DM_FRIENDS_ONLY' };
  }

  const clean = sanitizeAndModerateText(
    text,
    Boolean(from.privacy.minorSafeMode || to.privacy.minorSafeMode),
  ).slice(0, 400);
  if (!clean) return { error: 'EMPTY_MESSAGE' };

  const message: DirectMessageItem = {
    id: `dm_${crypto.randomUUID().slice(0, 10)}`,
    fromId,
    toId,
    text: clean,
    createdAt: Date.now(),
  };

  db.directMessages.push(message);
  if (db.directMessages.length > 3000) {
    db.directMessages = db.directMessages.slice(-3000);
  }

  pushNotification({
    userId: toId,
    type: 'direct_message',
    titleAr: `رسالة من ${from.displayName}`,
    titleEn: `Message from ${from.displayName}`,
    bodyAr: clean.slice(0, 80),
    bodyEn: clean.slice(0, 80),
    relatedId: fromId,
  });

  saveDatabase();
  return { message };
}

// ---------- TOURNAMENTS SYSTEM ----------

export function listTournaments(): Tournament[] {
  return Object.values(db.tournaments)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 40);
}

export function getTournamentById(id: string): Tournament | undefined {
  return db.tournaments[id];
}

export function createTournament(
  actorId: string,
  input: {
    title: string;
    gameType: GameId;
    difficulty?: DifficultyLevel;
    maxParticipants?: 4 | 8 | 16;
    mode?: 'solo' | 'clan';
    prizeCoins?: number;
  },
): { tournament: Tournament } | { error: string } {
  const user = db.users[actorId];
  if (!user) return { error: 'USER_NOT_FOUND' };
  const game = GAMES_CATALOG.find((g) => g.id === input.gameType);
  if (!game || isGameDisabled(input.gameType)) return { error: 'INVALID_GAME' };

  const maxParticipants: 4 | 8 | 16 =
    input.maxParticipants === 16 ? 16 : input.maxParticipants === 8 ? 8 : 4;
  const mode: 'solo' | 'clan' = input.mode === 'clan' ? 'clan' : 'solo';
  if (mode === 'clan' && !user.clanId) return { error: 'NOT_IN_CLAN' };

  const difficulty: DifficultyLevel =
    input.difficulty && ['beginner', 'intermediate', 'hard'].includes(input.difficulty)
      ? input.difficulty
      : 'intermediate';

  const prizeCoins = Math.min(2500, Math.max(200, Number(input.prizeCoins) || maxParticipants * 100));
  const prizeXp = Math.round(prizeCoins * 0.4);
  const clan = user.clanId ? db.clans[user.clanId] : undefined;

  const id = `trn_${crypto.randomUUID().slice(0, 10)}`;
  const tournament: Tournament = {
    id,
    title: sanitizeAndModerateText(input.title.trim()).slice(0, 48) || `بطولة ${game.nameAr}`,
    gameType: input.gameType,
    difficulty,
    maxParticipants,
    mode,
    prizeCoins,
    prizeXp,
    status: 'registration',
    createdBy: actorId,
    participants: [
      {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarId: user.avatarId,
        isBot: false,
        clanId: clan?.id || null,
        clanTag: clan?.tag || null,
      },
    ],
    matches: [],
    winnerId: null,
    winnerName: null,
    createdAt: Date.now(),
    finishedAt: null,
  };

  db.tournaments[id] = tournament;
  recordAuditEvent('tournament', `Tournament created: ${tournament.title} (${maxParticipants} players)`, actorId);
  saveDatabase();
  return { tournament };
}

export function joinTournament(
  userId: string,
  tournamentId: string,
): { tournament: Tournament } | { error: string } {
  const user = db.users[userId];
  const trn = db.tournaments[tournamentId];
  if (!user || !trn) return { error: 'NOT_FOUND' };
  if (trn.status !== 'registration') return { error: 'REGISTRATION_CLOSED' };
  if (trn.participants.some((p) => p.userId === userId)) return { error: 'ALREADY_JOINED' };
  if (trn.participants.length >= trn.maxParticipants) return { error: 'TOURNAMENT_FULL' };

  const clan = user.clanId ? db.clans[user.clanId] : undefined;
  if (trn.mode === 'clan' && !clan) return { error: 'NOT_IN_CLAN' };

  trn.participants.push({
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarId: user.avatarId,
    isBot: false,
    clanId: clan?.id || null,
    clanTag: clan?.tag || null,
  });

  saveDatabase();
  return { tournament: trn };
}

export function fillTournamentBots(
  actorId: string,
  tournamentId: string,
): { tournament: Tournament } | { error: string } {
  const trn = db.tournaments[tournamentId];
  const actor = db.users[actorId];
  if (!trn || !actor) return { error: 'NOT_FOUND' };
  if (trn.createdBy !== actorId && actor.role !== 'admin') return { error: 'FORBIDDEN' };
  if (trn.status !== 'registration') return { error: 'REGISTRATION_CLOSED' };

  const botProfiles = [
    { name: 'صقر البطولة', av: 'av_desert_falcon' },
    { name: 'فارس النجوم', av: 'av_cyber_knight' },
    { name: 'ساحر التحدي', av: 'av_star_mage' },
    { name: 'نيون بوت', av: 'av_neon_fox' },
    { name: 'أطلس برو', av: 'av_atlas' },
    { name: 'الساموراي', av: 'av_cyber_samurai' },
    { name: 'الفرعون', av: 'av_pharaoh_gold' },
    { name: 'أوريون', av: 'av_prism' },
  ];

  let idx = trn.participants.length;
  while (trn.participants.length < trn.maxParticipants) {
    const bp = botProfiles[idx % botProfiles.length];
    trn.participants.push({
      userId: `tbot_${crypto.randomUUID().slice(0, 6)}`,
      username: `bot_${idx + 1}`,
      displayName: `${bp.name} #${idx + 1}`,
      avatarId: bp.av,
      isBot: true,
      clanId: null,
      clanTag: trn.mode === 'clan' ? 'BOT' : null,
    });
    idx += 1;
  }

  saveDatabase();
  return { tournament: trn };
}

function advanceTournamentWinnerInternal(trn: Tournament, match: TournamentMatch, winnerId: string) {
  match.winnerId = winnerId;
  match.status = 'finished';

  const nextRound = match.round + 1;
  const nextIndex = Math.floor(match.matchIndex / 2);
  const nextMatch = trn.matches.find((m) => m.round === nextRound && m.matchIndex === nextIndex);

  if (nextMatch) {
    if (match.matchIndex % 2 === 0) {
      nextMatch.player1Id = winnerId;
    } else {
      nextMatch.player2Id = winnerId;
    }
    // If both players in nextMatch are bots, resolve instantly
    if (nextMatch.player1Id && nextMatch.player2Id) {
      const p1 = trn.participants.find((p) => p.userId === nextMatch.player1Id);
      const p2 = trn.participants.find((p) => p.userId === nextMatch.player2Id);
      if (p1?.isBot && p2?.isBot) {
        const autoWinner = crypto.randomInt(0, 2) === 0 ? p1.userId : p2.userId;
        advanceTournamentWinnerInternal(trn, nextMatch, autoWinner);
      }
    }
    return;
  }

  // Final round completed — declare champion!
  const champ = trn.participants.find((p) => p.userId === winnerId);
  trn.status = 'finished';
  trn.winnerId = winnerId;
  trn.winnerName = champ?.displayName || winnerId;
  trn.finishedAt = Date.now();

  if (champ && !champ.isBot) {
    const u = db.users[champ.userId];
    if (u) {
      u.coins += trn.prizeCoins;
      u.xp += trn.prizeXp;
      u.level = computeLevel(u.xp);
      u.rankPoints += 120;
      u.rankTier = computeRankTier(u.rankPoints);
      u.questStats.tournamentsWon += 1;
      awardMedalIfAbsent(u.medals, 'tournament_champion');

      pushNotification({
        userId: u.id,
        type: 'tournament_update',
        titleAr: `تُوّجت بطلاً في ${trn.title}!`,
        titleEn: `Tournament Champion: ${trn.title}!`,
        bodyAr: `فزت بجائزة ${trn.prizeCoins} عملة و +120 نقطة تصنيف ووسام البطولة.`,
        bodyEn: `You won ${trn.prizeCoins} coins, +120 rank points, and a tournament medal.`,
        tournamentId: trn.id,
      });

      if (trn.mode === 'clan' && u.clanId && db.clans[u.clanId]) {
        const clan = db.clans[u.clanId];
        clan.totalPoints += 300;
        clan.pointEvents.push({ points: 300, createdAt: Date.now() });
        awardMedalIfAbsent(clan.medals, 'tournament_clan_victor');
        emitClanUpdate(clan.id);
      }
    }
  }
}

export function startTournament(
  actorId: string,
  tournamentId: string,
): { tournament: Tournament } | { error: string } {
  const trn = db.tournaments[tournamentId];
  const actor = db.users[actorId];
  if (!trn || !actor) return { error: 'NOT_FOUND' };
  if (trn.createdBy !== actorId && actor.role !== 'admin') return { error: 'FORBIDDEN' };
  if (trn.status !== 'registration') return { error: 'ALREADY_STARTED' };
  if (trn.participants.length < 2) return { error: 'NOT_ENOUGH_PLAYERS' };

  // Pad up to bracket power of 2 with bots automatically if needed
  if (trn.participants.length < trn.maxParticipants) {
    fillTournamentBots(actorId, tournamentId);
  }

  const totalRounds = Math.log2(trn.maxParticipants);
  const matches: TournamentMatch[] = [];
  const shuffled = [...trn.participants];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  for (let r = 1; r <= totalRounds; r++) {
    const matchesInRound = trn.maxParticipants / Math.pow(2, r);
    for (let idx = 0; idx < matchesInRound; idx++) {
      matches.push({
        id: `tm_${r}_${idx}`,
        round: r,
        matchIndex: idx,
        player1Id: r === 1 ? shuffled[idx * 2]?.userId || null : null,
        player2Id: r === 1 ? shuffled[idx * 2 + 1]?.userId || null : null,
        winnerId: null,
        roomId: null,
        status: 'pending',
      });
    }
  }

  trn.matches = matches;
  trn.status = 'active';

  // Auto-resolve any Round 1 bot-vs-bot matches immediately
  for (const m of trn.matches.filter((x) => x.round === 1)) {
    const p1 = trn.participants.find((p) => p.userId === m.player1Id);
    const p2 = trn.participants.find((p) => p.userId === m.player2Id);
    if (p1?.isBot && p2?.isBot) {
      const autoWinner = crypto.randomInt(0, 2) === 0 ? p1.userId : p2.userId;
      advanceTournamentWinnerInternal(trn, m, autoWinner);
    }
  }

  recordAuditEvent('tournament', `Tournament started: ${trn.title}`, actorId);
  saveDatabase();
  return { tournament: trn };
}

export function setTournamentMatchRoom(
  tournamentId: string,
  matchId: string,
  roomId: string,
) {
  const trn = db.tournaments[tournamentId];
  if (!trn) return;
  const match = trn.matches.find((m) => m.id === matchId);
  if (!match) return;
  match.roomId = roomId;
  match.status = 'live';
  saveDatabase();
}

export function resolveTournamentMatch(
  tournamentId: string,
  matchId: string,
  winnerUserId: string | null,
) {
  const trn = db.tournaments[tournamentId];
  if (!trn || trn.status !== 'active') return;
  const match = trn.matches.find((m) => m.id === matchId);
  if (!match || match.status === 'finished') return;

  const resolvedWinner =
    winnerUserId && (winnerUserId === match.player1Id || winnerUserId === match.player2Id)
      ? winnerUserId
      : (match.player1Id || match.player2Id);
  if (!resolvedWinner) return;

  advanceTournamentWinnerInternal(trn, match, resolvedWinner);
  saveDatabase();
}

// ---------- CUSTOM QUESTIONS, SUPPORT TICKETS & ADMIN ----------

export function isGameDisabled(gameType: GameId): boolean {
  return db.disabledGames.includes(gameType);
}

export function getDisabledGames(): string[] {
  return [...db.disabledGames];
}

export function getCustomQuestionsForGame(
  gameType: GameId,
  difficulty: DifficultyLevel,
): CustomQuestionEntry[] {
  return db.customQuestions.filter(
    (q) => q.gameType === gameType && q.difficulty === difficulty,
  );
}

export function createSupportTicket(
  userId: string,
  input: {
    subject: string;
    message: string;
    category: SupportTicket['category'];
  },
): { ticket: SupportTicket } | { error: string } {
  const user = db.users[userId];
  if (!user) return { error: 'USER_NOT_FOUND' };
  const subject = sanitizeAndModerateText(input.subject).slice(0, 100);
  const message = sanitizeAndModerateText(input.message).slice(0, 600);
  if (subject.length < 3 || message.length < 6) return { error: 'INVALID_INPUT' };

  const ticket: SupportTicket = {
    id: `tkt_${crypto.randomUUID().slice(0, 10)}`,
    userId,
    username: user.username,
    subject,
    message,
    category: ['bug', 'account', 'safety', 'feedback'].includes(input.category) ? input.category : 'feedback',
    status: 'open',
    createdAt: Date.now(),
  };
  db.supportTickets.unshift(ticket);
  saveDatabase();
  return { ticket };
}

export function getMySupportTickets(userId: string): SupportTicket[] {
  return db.supportTickets.filter((t) => t.userId === userId).slice(0, 20);
}

export function isUserAdmin(userId: string): boolean {
  const user = db.users[userId];
  return Boolean(user && !user.isBanned && (user.role === 'admin' || user.role === 'moderator'));
}

export function getAdminAuthStatus(userId: string) {
  const user = db.users[userId];
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const hasAdminCredential = envConfigured || Boolean(db.adminConfig.adminCredentialHash);
  return {
    isAdmin: Boolean(user && (user.role === 'admin' || user.role === 'moderator')),
    hasAdminCredential,
    isEnvConfigured: envConfigured,
  };
}

export function claimOrUnlockAdmin(
  userId: string,
  passcode: string,
  mode: 'claim' | 'unlock',
): { user: UserProfile } | { error: string } {
  const user = db.users[userId];
  if (!user || user.isBanned) return { error: 'USER_NOT_FOUND' };
  const cleanCode = passcode.trim();
  if (cleanCode.length < 6) return { error: 'WEAK_ADMIN_PASSCODE' };

  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length > 0) {
    const a = Buffer.from(cleanCode);
    const b = Buffer.from(envPass);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { error: 'INVALID_ADMIN_PASSCODE' };
    }
    user.role = 'admin';
    recordAuditEvent('admin', `@${user.username} unlocked Admin via environment passcode`, user.id);
    saveDatabase();
    return { user: toSelfProfile(user) };
  }

  if (mode === 'claim') {
    if (db.adminConfig.adminCredentialHash) {
      return { error: 'ADMIN_ALREADY_CLAIMED' };
    }
    db.adminConfig.adminCredentialHash = hashPassword(cleanCode);
    user.role = 'admin';
    recordAuditEvent('admin', `@${user.username} claimed initial Admin role`, user.id);
    saveDatabase();
    return { user: toSelfProfile(user) };
  }

  if (!db.adminConfig.adminCredentialHash || !verifyPassword(cleanCode, db.adminConfig.adminCredentialHash)) {
    return { error: 'INVALID_ADMIN_PASSCODE' };
  }
  user.role = 'admin';
  recordAuditEvent('admin', `@${user.username} unlocked Admin session`, user.id);
  saveDatabase();
  return { user: toSelfProfile(user) };
}

export function getAdminSnapshot(): AdminDashboardSnapshot {
  const usersList = Object.values(db.users)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((u) => toSelfProfile(u));

  return {
    stats: {
      totalUsers: usersList.length,
      onlineUsers: usersList.filter((u) => isUserOnline(u.id)).length,
      bannedUsers: usersList.filter((u) => u.isBanned).length,
      totalMatches: db.matches.length,
      totalClans: Object.keys(db.clans).length,
      activeTournaments: Object.values(db.tournaments).filter((t) => t.status !== 'finished' && t.status !== 'cancelled').length,
      pendingReports: db.reports.filter((r) => r.status === 'pending').length,
      openTickets: db.supportTickets.filter((t) => t.status === 'open').length,
      customQuestionsCount: db.customQuestions.length,
    },
    users: usersList,
    disabledGames: [...db.disabledGames],
    reports: db.reports.slice(0, 60),
    clans: Object.values(db.clans).map(toClanPublicView),
    tournaments: Object.values(db.tournaments).sort((a, b) => b.createdAt - a.createdAt),
    customQuestions: db.customQuestions,
    tickets: db.supportTickets.slice(0, 60),
    auditLogs: db.auditLogs.slice(0, 100),
  };
}

export function adminUpdateUser(
  actorId: string,
  targetUserId: string,
  patch: {
    role?: UserRole;
    isBanned?: boolean;
    coinsDelta?: number;
  },
): { snapshot: AdminDashboardSnapshot } | { error: string } {
  const actor = db.users[actorId];
  const target = db.users[targetUserId];
  if (!actor || !target) return { error: 'USER_NOT_FOUND' };
  if (actor.role !== 'admin') return { error: 'FORBIDDEN' };

  if (typeof patch.isBanned === 'boolean' && target.id !== actorId) {
    target.isBanned = patch.isBanned;
    recordAuditEvent('moderation', `User @${target.username} ${patch.isBanned ? 'banned' : 'unbanned'}`, actorId);
  }
  if (patch.role && ['user', 'moderator', 'admin'].includes(patch.role) && target.id !== actorId) {
    target.role = patch.role;
    recordAuditEvent('admin', `User @${target.username} role set to ${patch.role}`, actorId);
  }
  if (typeof patch.coinsDelta === 'number' && Number.isFinite(patch.coinsDelta)) {
    target.coins = Math.max(0, target.coins + Math.round(patch.coinsDelta));
    recordAuditEvent('admin', `Coins adjusted (${patch.coinsDelta}) for @${target.username}`, actorId);
  }

  saveDatabase();
  return { snapshot: getAdminSnapshot() };
}

export function adminToggleGame(
  actorId: string,
  gameType: GameId,
): { disabledGames: string[] } | { error: string } {
  if (!GAMES_CATALOG.some((g) => g.id === gameType)) return { error: 'INVALID_GAME' };
  const idx = db.disabledGames.indexOf(gameType);
  if (idx === -1) {
    db.disabledGames.push(gameType);
    recordAuditEvent('admin', `Disabled game ${gameType}`, actorId);
  } else {
    db.disabledGames.splice(idx, 1);
    recordAuditEvent('admin', `Enabled game ${gameType}`, actorId);
  }
  saveDatabase();
  return { disabledGames: [...db.disabledGames] };
}

export function adminAddCustomQuestion(
  actorId: string,
  input: {
    gameType: GameId;
    difficulty: DifficultyLevel;
    promptAr: string;
    options: string[];
    correctIndex: number;
    explanationAr: string;
  },
): { question: CustomQuestionEntry; snapshot: AdminDashboardSnapshot } | { error: string } {
  if (!GAMES_CATALOG.some((g) => g.id === input.gameType)) return { error: 'INVALID_GAME' };
  const promptAr = sanitizeAndModerateText(input.promptAr).slice(0, 260);
  const options = input.options.map((o) => sanitizeAndModerateText(o).slice(0, 120)).filter(Boolean);
  if (promptAr.length < 4 || options.length < 2) return { error: 'INVALID_QUESTION' };
  const correctIndex = Math.min(options.length - 1, Math.max(0, Number(input.correctIndex) || 0));

  const question: CustomQuestionEntry = {
    id: `cq_${crypto.randomUUID().slice(0, 10)}`,
    gameType: input.gameType,
    difficulty: ['beginner', 'intermediate', 'hard'].includes(input.difficulty) ? input.difficulty : 'beginner',
    promptAr,
    options,
    correctIndex,
    explanationAr: sanitizeAndModerateText(input.explanationAr || 'تمت الإجابة بنجاح').slice(0, 260),
    createdBy: actorId,
    createdAt: Date.now(),
  };

  db.customQuestions.unshift(question);
  recordAuditEvent('admin', `Added custom question for ${input.gameType}`, actorId);
  saveDatabase();
  return { question, snapshot: getAdminSnapshot() };
}

export function adminDeleteCustomQuestion(actorId: string, questionId: string): { snapshot: AdminDashboardSnapshot } {
  db.customQuestions = db.customQuestions.filter((q) => q.id !== questionId);
  recordAuditEvent('admin', `Deleted custom question ${questionId}`, actorId);
  saveDatabase();
  return { snapshot: getAdminSnapshot() };
}

export function adminDeleteClan(actorId: string, clanId: string): { snapshot: AdminDashboardSnapshot } | { error: string } {
  const clan = db.clans[clanId];
  if (!clan) return { error: 'CLAN_NOT_FOUND' };
  for (const uid of Object.keys(clan.members)) {
    if (db.users[uid]) db.users[uid].clanId = null;
  }
  delete db.clans[clanId];
  db.clanRequests = db.clanRequests.filter((r) => r.clanId !== clanId);
  recordAuditEvent('moderation', `Admin removed clan ${clan.name} [${clan.tag}]`, actorId);
  saveDatabase();
  return { snapshot: getAdminSnapshot() };
}

export function adminReviewReport(
  actorId: string,
  reportId: string,
  status: 'resolved' | 'dismissed',
  resolutionNote = '',
): { snapshot: AdminDashboardSnapshot } | { error: string } {
  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) return { error: 'REPORT_NOT_FOUND' };
  rep.status = status;
  rep.reviewedBy = actorId;
  rep.resolutionNote = sanitizeAndModerateText(resolutionNote).slice(0, 200);
  rep.reviewedAt = Date.now();
  recordAuditEvent('moderation', `Report ${reportId} marked ${status}`, actorId);
  saveDatabase();
  return { snapshot: getAdminSnapshot() };
}

export function adminResolveTicket(
  actorId: string,
  ticketId: string,
  adminReply: string,
): { snapshot: AdminDashboardSnapshot } | { error: string } {
  const tkt = db.supportTickets.find((t) => t.id === ticketId);
  if (!tkt) return { error: 'TICKET_NOT_FOUND' };
  tkt.status = 'resolved';
  tkt.adminReply = sanitizeAndModerateText(adminReply).slice(0, 400);
  pushNotification({
    userId: tkt.userId,
    type: 'system',
    titleAr: `رد الدعم على: ${tkt.subject}`,
    titleEn: `Support Reply: ${tkt.subject}`,
    bodyAr: tkt.adminReply || 'تمت معالجة طلب الدعم الخاص بك.',
    bodyEn: tkt.adminReply || 'Your support ticket has been resolved.',
  });
  recordAuditEvent('admin', `Resolved support ticket ${ticketId}`, actorId);
  saveDatabase();
  return { snapshot: getAdminSnapshot() };
}
