import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'http';
import path from 'path';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  ClanColor,
  ClanEmblemId,
  ClanRole,
  DifficultyLevel,
  GameId,
  Language,
  LeaderboardPeriod,
} from './shared/types';
import { DIFFICULTY_CONFIGS } from './server/arabicQuestionBank';
import {
  CLAN_COLORS,
  CLAN_EMBLEMS,
  COUNTRIES,
  GAMES_CATALOG,
  GIFT_ITEMS,
  SHOP_ITEMS,
} from './server/gameData';
import {
  addBotToRoom,
  addChatMessage,
  createRoom,
  getRoomById,
  handleGameAction,
  handleVoiceSeatAction,
  inviteFriendToRoom,
  joinRoom,
  launchTournamentMatchRoom,
  launchWarRoom,
  leaveRoom,
  listPublicRooms,
  moderateRoomPlayer,
  sendRoomGift,
  setRoomBroadcastCallback,
  setVoiceSpeaking,
  startGameInRoom,
  toRoomPublicView,
} from './server/roomEngine';
import {
  acceptClanInvite,
  adminAddCustomQuestion,
  adminDeleteClan,
  adminDeleteCustomQuestion,
  adminResolveTicket,
  adminReviewReport,
  adminToggleGame,
  adminUpdateUser,
  blockUser,
  buyShopItem,
  challengeClan,
  claimDailyReward,
  claimOrUnlockAdmin,
  claimQuestReward,
  createClan,
  createReport,
  createSupportTicket,
  createTournament,
  createUser,
  fillTournamentBots,
  getAdminAuthStatus,
  getAdminSnapshot,
  getClanDetail,
  getClanLeaderboard,
  getDirectMessages,
  getDirectThreads,
  getDisabledGames,
  getFriendsData,
  getGlobalLeaderboard,
  getLeaderboard,
  getMySupportTickets,
  getTournamentById,
  getUserById,
  getUserMatches,
  getUserNotifications,
  getUserQuests,
  inviteFriendToClan,
  isUserAdmin,
  joinTournament,
  kickClanMember,
  leaveClan,
  listClans,
  listClanWars,
  listTournaments,
  loginUser,
  markNotificationsRead,
  postClanChat,
  requestJoinClan,
  respondClanJoinRequest,
  respondClanWar,
  respondFriendRequest,
  searchPlayers,
  sendDirectMessage,
  sendFriendRequest,
  sendVirtualGift,
  setClanBroadcastCallback,
  setUserSocketCount,
  startTournament,
  toPublicUser,
  toSelfProfile,
  touchUser,
  unblockUser,
  updateClanMemberRole,
  updateUserProfile,
  verifySessionToken,
} from './server/store';

interface AuthenticatedRequest extends Request {
  userId?: string;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

const authAttempts = new Map<string, { count: number; resetAt: number }>();
function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  entry.count += 1;
  if (entry.count > 25) {
    return res.status(429).json({ error: 'TOO_MANY_REQUESTS' });
  }
  return next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const userId = verifySessionToken(token);
  if (!userId) {
    return res.status(401).json({ error: 'UNAUTHORIZED' });
  }
  req.userId = userId;
  touchUser(userId);
  return next();
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.userId || !isUserAdmin(req.userId)) {
    return res.status(403).json({ error: 'FORBIDDEN' });
  }
  return next();
}

// ---------- CATALOG ----------
app.get('/api/catalog', (_req, res) => {
  res.json({
    games: GAMES_CATALOG,
    difficultyConfigs: DIFFICULTY_CONFIGS,
    shop: SHOP_ITEMS,
    gifts: GIFT_ITEMS,
    countries: COUNTRIES,
    clanEmblems: CLAN_EMBLEMS,
    clanColors: CLAN_COLORS,
    disabledGames: getDisabledGames(),
  });
});

// ---------- AUTH & PROFILE ----------
app.post('/api/auth/register', rateLimitAuth, (req, res) => {
  const { username, displayName, password, avatarId, country } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = createUser({
    username,
    displayName: typeof displayName === 'string' ? displayName : username,
    password,
    avatarId: typeof avatarId === 'string' ? avatarId : 'av_nova',
    country: typeof country === 'string' ? country : 'SA',
  });
  if ('error' in result) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post('/api/auth/login', rateLimitAuth, (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = loginUser(username, password);
  if ('error' in result) {
    return res.status(401).json(result);
  }
  return res.json(result);
});

app.get('/api/profile/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = getUserById(req.userId!);
  if (!user) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ user: toSelfProfile(user) });
});

app.patch('/api/profile/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const { displayName, bio, country, avatarId, frameId, backgroundId, entranceId, privacy } = req.body || {};
  const result = updateUserProfile(req.userId!, {
    displayName,
    bio,
    country,
    avatarId,
    frameId,
    backgroundId,
    entranceId,
    privacy,
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json({ user: result });
});

app.get('/api/players', requireAuth, (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  return res.json({ players: searchPlayers(req.userId!, q) });
});

app.get('/api/players/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const target = getUserById(String(req.params.id));
  if (!target) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ player: toPublicUser(target, req.userId!) });
});

// ---------- COINS, DAILY REWARDS, SHOP & GIFTS ----------
app.post('/api/daily-reward', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = claimDailyReward(req.userId!);
  if ('error' in result) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post('/api/shop/buy', requireAuth, (req: AuthenticatedRequest, res) => {
  const { itemId } = req.body || {};
  if (typeof itemId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = buyShopItem(req.userId!, itemId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/gifts/send', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId, giftId } = req.body || {};
  if (typeof targetUserId !== 'string' || typeof giftId !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = sendVirtualGift(req.userId!, targetUserId, giftId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

// ---------- FRIENDS & NOTIFICATIONS ----------
app.get('/api/friends', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json(getFriendsData(req.userId!));
});

app.post('/api/friends/request', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId } = req.body || {};
  if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = sendFriendRequest(req.userId!, targetUserId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/friends/respond', requireAuth, (req: AuthenticatedRequest, res) => {
  const { requestId, action } = req.body || {};
  if (typeof requestId !== 'string' || (action !== 'accept' && action !== 'decline')) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = respondFriendRequest(req.userId!, requestId, action);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.get('/api/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ notifications: getUserNotifications(req.userId!) });
});

app.post('/api/notifications/read', requireAuth, (req: AuthenticatedRequest, res) => {
  markNotificationsRead(req.userId!);
  return res.json({ ok: true });
});

// ---------- MATCHES & LEADERBOARD ----------
app.get('/api/matches', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ matches: getUserMatches(req.userId!) });
});

app.get('/api/leaderboard', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ players: getLeaderboard(req.userId!) });
});

app.get('/api/leaderboards/global', requireAuth, (req, res) => {
  const periodRaw = String(req.query.period || 'all');
  const period: LeaderboardPeriod = (['weekly', 'monthly', 'yearly', 'all'].includes(periodRaw)
    ? periodRaw
    : 'all') as LeaderboardPeriod;
  const gameRaw = String(req.query.game || 'all');
  const validGames = new Set(['all', ...GAMES_CATALOG.map((g) => g.id)]);
  const gameType = (validGames.has(gameRaw) ? gameRaw : 'all') as GameId | 'all';
  const country = typeof req.query.country === 'string' && req.query.country ? req.query.country : 'all';
  return res.json({ entries: getGlobalLeaderboard(period, gameType, country) });
});

app.get('/api/leaderboards/clans', requireAuth, (req, res) => {
  const periodRaw = String(req.query.period || 'all');
  const period = (['weekly', 'monthly', 'all'].includes(periodRaw) ? periodRaw : 'all') as
    | 'weekly'
    | 'monthly'
    | 'all';
  return res.json({ entries: getClanLeaderboard(period) });
});

// ---------- CLANS ----------
app.get('/api/clans', requireAuth, (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  return res.json({ clans: listClans(q) });
});

app.post('/api/clans', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, tag, description, emblemId, color } = req.body || {};
  if (typeof name !== 'string' || typeof tag !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = createClan(req.userId!, {
    name,
    tag,
    description: typeof description === 'string' ? description : '',
    emblemId: emblemId as ClanEmblemId,
    color: color as ClanColor,
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.get('/api/clans/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const clan = getClanDetail(String(req.params.id), req.userId!);
  if (!clan) return res.status(404).json({ error: 'CLAN_NOT_FOUND' });
  return res.json({ clan });
});

app.post('/api/clans/:id/request', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = requestJoinClan(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clans/:id/requests/:requestId/respond', requireAuth, (req: AuthenticatedRequest, res) => {
  const { action } = req.body || {};
  if (action !== 'accept' && action !== 'decline') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = respondClanJoinRequest(
    req.userId!,
    String(req.params.id),
    String(req.params.requestId),
    action,
  );
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clans/:id/invite', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId } = req.body || {};
  if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = inviteFriendToClan(req.userId!, String(req.params.id), targetUserId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clans/:id/accept-invite', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = acceptClanInvite(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.patch('/api/clans/:id/members/:targetUserId/role', requireAuth, (req: AuthenticatedRequest, res) => {
  const { role } = req.body || {};
  if (!['leader', 'co_leader', 'member'].includes(role)) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = updateClanMemberRole(
    req.userId!,
    String(req.params.id),
    String(req.params.targetUserId),
    role as ClanRole,
  );
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.delete('/api/clans/:id/members/:targetUserId', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = kickClanMember(
    req.userId!,
    String(req.params.id),
    String(req.params.targetUserId),
  );
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clans/:id/leave', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = leaveClan(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clans/:id/chat', requireAuth, (req: AuthenticatedRequest, res) => {
  const { text } = req.body || {};
  if (typeof text !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = postClanChat(req.userId!, String(req.params.id), text);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

// ---------- CLAN WARS ----------
app.get('/api/clan-wars', requireAuth, (req, res) => {
  const clanId = typeof req.query.clanId === 'string' ? req.query.clanId : undefined;
  return res.json({ wars: listClanWars(clanId) });
});

app.post('/api/clan-wars', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetClanId, gameType, bestOf, title } = req.body || {};
  if (typeof targetClanId !== 'string' || typeof gameType !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = challengeClan(req.userId!, {
    targetClanId,
    gameType: gameType as GameId,
    bestOf: bestOf === 5 ? 5 : 3,
    title: typeof title === 'string' ? title : '',
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clan-wars/:id/respond', requireAuth, (req: AuthenticatedRequest, res) => {
  const { action } = req.body || {};
  if (action !== 'accept' && action !== 'decline') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = respondClanWar(req.userId!, String(req.params.id), action);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/clan-wars/:id/launch-room', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = launchWarRoom(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

// ---------- SECURITY: BLOCK & REPORT ----------
app.post('/api/security/block', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId } = req.body || {};
  if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = blockUser(req.userId!, targetUserId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/security/unblock', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId } = req.body || {};
  if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = unblockUser(req.userId!, targetUserId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/security/report', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId, reason, details, roomId } = req.body || {};
  if (typeof targetUserId !== 'string' || typeof reason !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = createReport({
    reporterId: req.userId!,
    targetUserId,
    reason,
    details: typeof details === 'string' ? details : '',
    roomId: typeof roomId === 'string' ? roomId : undefined,
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json({ report: result });
});

// ---------- ROOMS & MULTIPLAYER ----------
app.get('/api/rooms', requireAuth, (_req, res) => {
  return res.json({ rooms: listPublicRooms() });
});

app.post('/api/rooms', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, gameType, difficulty, timed, isPrivate, maxPlayers, lang } = req.body || {};
  const room = createRoom({
    hostId: req.userId!,
    name: typeof name === 'string' ? name : '',
    gameType: gameType as GameId,
    difficulty: typeof difficulty === 'string' ? (difficulty as DifficultyLevel) : undefined,
    timed: typeof timed === 'boolean' ? timed : true,
    isPrivate: Boolean(isPrivate),
    maxPlayers: typeof maxPlayers === 'number' ? maxPlayers : undefined,
    lang: lang === 'en' ? 'en' : ('ar' as Language),
  });
  if ('error' in room) return res.status(400).json(room);
  return res.json({ room: toRoomPublicView(room, req.userId!) });
});

app.get('/api/rooms/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const room = getRoomById(String(req.params.id));
  if (!room) return res.status(404).json({ error: 'ROOM_NOT_FOUND' });
  return res.json({ room: toRoomPublicView(room, req.userId!) });
});

app.post('/api/rooms/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const room = joinRoom(String(req.params.id), req.userId!);
  if ('error' in room) return res.status(400).json(room);
  return res.json({ room: toRoomPublicView(room, req.userId!) });
});

app.post('/api/rooms/:id/leave', requireAuth, (req: AuthenticatedRequest, res) => {
  leaveRoom(String(req.params.id), req.userId!);
  return res.json({ ok: true });
});

app.post('/api/rooms/:id/invite', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId } = req.body || {};
  if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = inviteFriendToRoom(String(req.params.id), req.userId!, targetUserId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/rooms/:id/bot', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = addBotToRoom(String(req.params.id), req.userId!);
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

app.post('/api/rooms/:id/start', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = startGameInRoom(String(req.params.id), req.userId!, req.body || {});
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

app.post('/api/rooms/:id/action', requireAuth, (req: AuthenticatedRequest, res) => {
  const { action, payload } = req.body || {};
  if (typeof action !== 'string') return res.status(400).json({ error: 'INVALID_ACTION' });
  const result = handleGameAction(String(req.params.id), req.userId!, action, payload || {});
  if ('error' in result) return res.status(400).json(result);
  const updatedUser = getUserById(req.userId!);
  return res.json({
    room: toRoomPublicView(result, req.userId!),
    user: updatedUser ? toSelfProfile(updatedUser) : undefined,
  });
});

app.post('/api/rooms/:id/chat', requireAuth, (req: AuthenticatedRequest, res) => {
  const { text } = req.body || {};
  if (typeof text !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = addChatMessage(String(req.params.id), req.userId!, text);
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

app.post('/api/rooms/:id/gift', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId, giftId } = req.body || {};
  if (typeof targetUserId !== 'string' || typeof giftId !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = sendRoomGift(String(req.params.id), req.userId!, targetUserId, giftId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/rooms/:id/voice', requireAuth, (req: AuthenticatedRequest, res) => {
  const { action, seatIndex } = req.body || {};
  if (!['sit', 'leave', 'toggle_mute', 'host_mute', 'host_kick'].includes(action)) {
    return res.status(400).json({ error: 'INVALID_ACTION' });
  }
  const result = handleVoiceSeatAction(String(req.params.id), req.userId!, action, seatIndex);
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

app.post('/api/rooms/:id/moderate', requireAuth, (req: AuthenticatedRequest, res) => {
  const { targetUserId, action } = req.body || {};
  if (
    typeof targetUserId !== 'string' ||
    !['mute_chat', 'unmute_chat', 'kick', 'transfer_host'].includes(action)
  ) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = moderateRoomPlayer(String(req.params.id), req.userId!, targetUserId, action);
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

// ---------- QUESTS & ACHIEVEMENTS ----------
app.get('/api/quests', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ quests: getUserQuests(req.userId!) });
});

app.post('/api/quests/:id/claim', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = claimQuestReward(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

// ---------- DIRECT MESSAGES ----------
app.get('/api/dm/threads', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ threads: getDirectThreads(req.userId!) });
});

app.get('/api/dm/:peerId', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = getDirectMessages(req.userId!, String(req.params.peerId));
  if ('error' in result) return res.status(400).json(result);
  return res.json({ messages: result });
});

app.post('/api/dm/:peerId', requireAuth, (req: AuthenticatedRequest, res) => {
  const { text } = req.body || {};
  if (typeof text !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const peerId = String(req.params.peerId);
  const result = sendDirectMessage(req.userId!, peerId, text);
  if ('error' in result) return res.status(400).json(result);
  emitDirectMessageToUsers(result.message);
  return res.json(result);
});

// ---------- TOURNAMENTS ----------
app.get('/api/tournaments', requireAuth, (_req, res) => {
  return res.json({ tournaments: listTournaments() });
});

app.post('/api/tournaments', requireAuth, (req: AuthenticatedRequest, res) => {
  const { title, gameType, difficulty, maxParticipants, mode, prizeCoins } = req.body || {};
  if (typeof gameType !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = createTournament(req.userId!, {
    title: typeof title === 'string' ? title : '',
    gameType: gameType as GameId,
    difficulty: typeof difficulty === 'string' ? (difficulty as DifficultyLevel) : 'intermediate',
    maxParticipants: maxParticipants === 16 ? 16 : maxParticipants === 8 ? 8 : 4,
    mode: mode === 'clan' ? 'clan' : 'solo',
    prizeCoins: typeof prizeCoins === 'number' ? prizeCoins : undefined,
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.get('/api/tournaments/:id', requireAuth, (req, res) => {
  const trn = getTournamentById(String(req.params.id));
  if (!trn) return res.status(404).json({ error: 'NOT_FOUND' });
  return res.json({ tournament: trn });
});

app.post('/api/tournaments/:id/join', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = joinTournament(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/tournaments/:id/fill-bots', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = fillTournamentBots(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/tournaments/:id/start', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = startTournament(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/tournaments/:id/matches/:matchId/launch', requireAuth, (req: AuthenticatedRequest, res) => {
  const result = launchTournamentMatchRoom(
    req.userId!,
    String(req.params.id),
    String(req.params.matchId),
  );
  if ('error' in result) return res.status(400).json(result);
  return res.json({ room: toRoomPublicView(result, req.userId!) });
});

// ---------- SUPPORT TICKETS ----------
app.get('/api/support/my', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ tickets: getMySupportTickets(req.userId!) });
});

app.post('/api/support', requireAuth, (req: AuthenticatedRequest, res) => {
  const { subject, message, category } = req.body || {};
  if (typeof subject !== 'string' || typeof message !== 'string') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = createSupportTicket(req.userId!, { subject, message, category });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

// ---------- ADMIN DASHBOARD & RBAC ----------
app.get('/api/admin/status', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json(getAdminAuthStatus(req.userId!));
});

app.post('/api/admin/claim', requireAuth, rateLimitAuth, (req: AuthenticatedRequest, res) => {
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = claimOrUnlockAdmin(req.userId!, passcode, 'claim');
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/admin/unlock', requireAuth, rateLimitAuth, (req: AuthenticatedRequest, res) => {
  const { passcode } = req.body || {};
  if (typeof passcode !== 'string') return res.status(400).json({ error: 'INVALID_INPUT' });
  const result = claimOrUnlockAdmin(req.userId!, passcode, 'unlock');
  if ('error' in result) return res.status(403).json(result);
  return res.json(result);
});

app.get('/api/admin/dashboard', requireAuth, requireAdmin, (_req, res) => {
  return res.json({ snapshot: getAdminSnapshot() });
});

app.patch('/api/admin/users/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { role, isBanned, coinsDelta } = req.body || {};
  const result = adminUpdateUser(req.userId!, String(req.params.id), { role, isBanned, coinsDelta });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/admin/games/:id/toggle', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const result = adminToggleGame(req.userId!, String(req.params.id) as GameId);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/admin/questions', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { gameType, difficulty, promptAr, options, correctIndex, explanationAr } = req.body || {};
  if (typeof gameType !== 'string' || typeof promptAr !== 'string' || !Array.isArray(options)) {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = adminAddCustomQuestion(req.userId!, {
    gameType: gameType as GameId,
    difficulty: difficulty as DifficultyLevel,
    promptAr,
    options,
    correctIndex: Number(correctIndex) || 0,
    explanationAr: typeof explanationAr === 'string' ? explanationAr : '',
  });
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.delete('/api/admin/questions/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  return res.json(adminDeleteCustomQuestion(req.userId!, String(req.params.id)));
});

app.delete('/api/admin/clans/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const result = adminDeleteClan(req.userId!, String(req.params.id));
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/admin/reports/:id/review', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { status, resolutionNote } = req.body || {};
  if (status !== 'resolved' && status !== 'dismissed') {
    return res.status(400).json({ error: 'INVALID_INPUT' });
  }
  const result = adminReviewReport(req.userId!, String(req.params.id), status, resolutionNote);
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

app.post('/api/admin/tickets/:id/resolve', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const { adminReply } = req.body || {};
  const result = adminResolveTicket(req.userId!, String(req.params.id), typeof adminReply === 'string' ? adminReply : '');
  if ('error' in result) return res.status(400).json(result);
  return res.json(result);
});

// ---------- HTTP + WEBSOCKET + VITE ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientSocket extends WebSocket {
  userId?: string;
  roomId?: string;
  clanId?: string;
}

const roomSubscribers = new Map<string, Set<ClientSocket>>();
const clanSubscribers = new Map<string, Set<ClientSocket>>();
const userSockets = new Map<string, Set<ClientSocket>>();

function emitDirectMessageToUsers(message: { fromId: string; toId: string }) {
  for (const uid of [message.fromId, message.toId]) {
    const sockets = userSockets.get(uid);
    if (!sockets) continue;
    for (const sock of sockets) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(JSON.stringify({ type: 'dm:new', message }));
      }
    }
  }
}

setRoomBroadcastCallback((room) => {
  const subs = roomSubscribers.get(room.id);
  if (!subs) return;
  for (const client of subs) {
    if (client.readyState === WebSocket.OPEN && client.userId) {
      const view = toRoomPublicView(room, client.userId);
      const user = getUserById(client.userId);
      client.send(
        JSON.stringify({
          type: 'room:state',
          room: view,
          user: user ? toSelfProfile(user) : undefined,
        }),
      );
    }
  }
});

setClanBroadcastCallback((clanId) => {
  const subs = clanSubscribers.get(clanId);
  if (!subs) return;
  for (const client of subs) {
    if (client.readyState === WebSocket.OPEN && client.userId) {
      const clan = getClanDetail(clanId, client.userId);
      if (clan) {
        client.send(JSON.stringify({ type: 'clan:state', clan }));
      }
    }
  }
});

wss.on('connection', (ws: ClientSocket, req) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const token = url.searchParams.get('token');
  const uid = verifySessionToken(token);
  if (!uid) {
    ws.close(4001, 'Unauthorized');
    return;
  }
  ws.userId = uid;
  setUserSocketCount(uid, 1);
  if (!userSockets.has(uid)) userSockets.set(uid, new Set());
  userSockets.get(uid)!.add(ws);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString()) as {
        type: string;
        roomId?: string;
        clanId?: string;
        action?: string;
        payload?: Record<string, unknown>;
        text?: string;
        seatIndex?: number;
        isSpeaking?: boolean;
        peerId?: string;
      };
      if (msg.type === 'room:subscribe' && msg.roomId) {
        const rid = msg.roomId.toUpperCase();
        if (ws.roomId && ws.roomId !== rid) {
          roomSubscribers.get(ws.roomId)?.delete(ws);
        }
        ws.roomId = rid;
        if (!roomSubscribers.has(rid)) roomSubscribers.set(rid, new Set());
        roomSubscribers.get(rid)!.add(ws);
        const room = getRoomById(rid);
        if (room) {
          ws.send(JSON.stringify({ type: 'room:state', room: toRoomPublicView(room, uid) }));
        }
      } else if (msg.type === 'room:unsubscribe' && ws.roomId) {
        roomSubscribers.get(ws.roomId)?.delete(ws);
        ws.roomId = undefined;
      } else if (msg.type === 'clan:subscribe' && msg.clanId) {
        const cid = msg.clanId;
        if (ws.clanId && ws.clanId !== cid) {
          clanSubscribers.get(ws.clanId)?.delete(ws);
        }
        ws.clanId = cid;
        if (!clanSubscribers.has(cid)) clanSubscribers.set(cid, new Set());
        clanSubscribers.get(cid)!.add(ws);
        const clan = getClanDetail(cid, uid);
        if (clan) {
          ws.send(JSON.stringify({ type: 'clan:state', clan }));
        }
      } else if (msg.type === 'clan:unsubscribe' && ws.clanId) {
        clanSubscribers.get(ws.clanId)?.delete(ws);
        ws.clanId = undefined;
      } else if (msg.type === 'clan:chat' && ws.clanId && typeof msg.text === 'string') {
        const res = postClanChat(uid, ws.clanId, msg.text);
        if ('error' in res) {
          ws.send(JSON.stringify({ type: 'error', error: res.error }));
        }
      } else if (msg.type === 'game:action' && ws.roomId && msg.action) {
        const res = handleGameAction(ws.roomId, uid, msg.action, msg.payload || {});
        if ('error' in res) {
          ws.send(JSON.stringify({ type: 'error', error: res.error }));
        }
      } else if (msg.type === 'room:chat' && ws.roomId && typeof msg.text === 'string') {
        const res = addChatMessage(ws.roomId, uid, msg.text);
        if ('error' in res) {
          ws.send(JSON.stringify({ type: 'error', error: res.error }));
        }
      } else if (msg.type === 'voice:seat' && ws.roomId && msg.action) {
        const res = handleVoiceSeatAction(
          ws.roomId,
          uid,
          msg.action as 'sit' | 'leave' | 'toggle_mute' | 'host_mute' | 'host_kick',
          msg.seatIndex,
        );
        if ('error' in res) {
          ws.send(JSON.stringify({ type: 'error', error: res.error }));
        }
      } else if (msg.type === 'voice:speaking' && ws.roomId) {
        setVoiceSpeaking(ws.roomId, uid, Boolean(msg.isSpeaking));
      } else if (msg.type === 'dm:send' && msg.peerId && typeof msg.text === 'string') {
        const res = sendDirectMessage(uid, msg.peerId, msg.text);
        if ('error' in res) {
          ws.send(JSON.stringify({ type: 'error', error: res.error }));
        } else {
          emitDirectMessageToUsers(res.message);
        }
      }
    } catch {
      // Ignore malformed packets
    }
  });

  ws.on('close', () => {
    if (ws.roomId) {
      roomSubscribers.get(ws.roomId)?.delete(ws);
    }
    if (ws.clanId) {
      clanSubscribers.get(ws.clanId)?.delete(ws);
    }
    if (ws.userId) {
      userSockets.get(ws.userId)?.delete(ws);
      setUserSocketCount(ws.userId, -1);
    }
  });
});

async function bootstrap() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`PlayZone server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
