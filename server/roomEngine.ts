import crypto from 'crypto';
import type {
  ArabicGameId,
  ArabicGameState,
  DifficultyLevel,
  DrawGuessState,
  DrawStroke,
  GameId,
  Language,
  LudoColor,
  LudoState,
  MafiaPublicState,
  MafiaRole,
  MemoryState,
  QuizState,
  RoomChatMessage,
  RoomParticipant,
  RoomPublicView,
  RPSState,
  VoiceSeat,
  WordGuessState,
  XOState,
} from '../shared/types';
import {
  ARABIC_QUESTION_BANK,
  DIFFICULTY_CONFIGS,
  isArabicGameId,
  type ArabicQuestionEntry,
} from './arabicQuestionBank';
import {
  DRAW_PROMPTS,
  GAMES_CATALOG,
  GIFT_ITEMS,
  MEMORY_SYMBOLS,
  QUIZ_BANK,
  SHOP_ITEMS,
  WORD_LIST_AR,
  WORD_LIST_EN,
} from './gameData';
import {
  getClanWarById,
  getCustomQuestionsForGame,
  getTournamentById,
  getUserById,
  isGameDisabled,
  pushNotification,
  recordMatchOutcome,
  sanitizeAndModerateText,
  sendVirtualGift,
  setTournamentMatchRoom,
  setWarActiveRoom,
  toPublicUser,
} from './store';
import {
  clearArabicV2Timer,
  handleArabicV2Action,
  initArabicV2Game,
  isArabicV2GameId,
  toArabicV2PublicState,
  type InternalArabicV2Data,
  type V2EngineCallbacks,
} from './v2Engine';

interface InternalMafiaData {
  roles: Record<string, MafiaRole>;
  phase: MafiaPublicState['phase'];
  round: number;
  aliveIds: string[];
  eliminated: MafiaPublicState['eliminated'];
  mafiaTargetId: string | null;
  doctorTargetId: string | null;
  detectiveTargetId: string | null;
  detectiveResults: Record<string, { targetId: string; isMafia: boolean } | null>;
  votes: Record<string, string>;
  actedThisPhase: string[];
  lastEventAr: string;
  lastEventEn: string;
  winnerTeam: 'mafia' | 'villagers' | null;
}

interface InternalWordGuessData {
  lang: Language;
  secretWord: string;
  maxAttempts: number;
  attemptsByPlayer: WordGuessState['attemptsByPlayer'];
  solvedBy: string[];
  winnerId: string | null;
}

interface InternalDrawGuessData {
  round: number;
  maxRounds: number;
  drawerOrder: string[];
  drawerId: string;
  secretWordObj: { ar: string; en: string };
  guessedIds: string[];
  strokes: DrawStroke[];
  roundEnded: boolean;
  winnerId: string | null;
}

interface InternalQuizData {
  questions: typeof QUIZ_BANK;
  currentIndex: number;
  answeredBy: QuizState['answeredBy'];
  revealedCorrectIndex: number | null;
  winnerId: string | null;
}

interface InternalRPSData {
  round: number;
  bestOf: number;
  pendingChoices: Record<string, 'rock' | 'paper' | 'scissors'>;
  lastReveal: RPSState['lastReveal'];
  winnerId: string | null;
}

interface InternalMemoryData {
  gridSize: 16 | 36;
  cards: string[];
  matchedIndices: number[];
  flippedIndices: number[];
  turnIndex: number;
  moves: number;
  winnerId: string | null;
}

interface InternalArabicData {
  gameType: ArabicGameId;
  difficulty: DifficultyLevel;
  pointsPerCorrect: number;
  timeLimitSec: number;
  questions: ArabicQuestionEntry[];
  currentIndex: number;
  questionStartedAt: number;
  questionEndsAt: number;
  answeredBy: ArabicGameState['answeredBy'];
  scoredQuestionKeys: Set<string>;
  correctCounts: Record<string, number>;
  revealedCorrectIndex: number | null;
  explanationAr: string | null;
  winnerId: string | null;
  timer?: ReturnType<typeof setTimeout>;
}

export interface InternalRoom {
  id: string;
  name: string;
  gameType: GameId;
  difficulty: DifficultyLevel;
  timed: boolean;
  isPrivate: boolean;
  hostId: string;
  maxPlayers: number;
  status: 'waiting' | 'playing' | 'finished';
  participants: RoomParticipant[];
  mutedChatUserIds: string[];
  chat: RoomChatMessage[];
  seatedSpeakers: string[];
  voiceSeats: VoiceSeat[];
  lang: Language;
  ludo?: LudoState;
  xo?: XOState;
  mafia?: InternalMafiaData;
  wordGuess?: InternalWordGuessData;
  drawGuess?: InternalDrawGuessData;
  quiz?: InternalQuizData;
  rps?: InternalRPSData;
  memory?: InternalMemoryData;
  arabic?: InternalArabicData;
  arabicV2?: InternalArabicV2Data;
  rewardSummary: RoomPublicView['rewardSummary'];
  warId?: string | null;
  tournamentId?: string | null;
  tournamentMatchId?: string | null;
  createdAt: number;
}

type BroadcastFn = (room: InternalRoom) => void;

const rooms = new Map<string, InternalRoom>();
let broadcastCallback: BroadcastFn | null = null;

export function setRoomBroadcastCallback(cb: BroadcastFn) {
  broadcastCallback = cb;
}

function emitRoomUpdate(room: InternalRoom) {
  if (broadcastCallback) broadcastCallback(room);
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createBotParticipant(seatIndex: number, botNum: number): RoomParticipant {
  const botNames = [
    { ar: 'بوت أوريون', en: 'Orion Bot', av: 'av_cyber_knight' },
    { ar: 'بوت ليرا', en: 'Lyra Bot', av: 'av_neon_fox' },
    { ar: 'بوت سبارك', en: 'Spark Bot', av: 'av_star_mage' },
    { ar: 'بوت فالكون', en: 'Falcon Bot', av: 'av_desert_falcon' },
    { ar: 'بوت أطلس', en: 'Atlas Bot', av: 'av_atlas' },
    { ar: 'بوت نوفا', en: 'Nova Bot', av: 'av_nova' },
  ];
  const pick = botNames[(botNum - 1) % botNames.length];
  return {
    userId: `bot_${crypto.randomUUID().slice(0, 6)}`,
    username: `bot_${botNum}`,
    displayName: pick.en,
    avatarId: pick.av,
    frameId: 'fr_none',
    level: 5,
    seatIndex,
    isReady: true,
    isBot: true,
    score: 0,
  };
}

export function getRoomById(roomId: string): InternalRoom | undefined {
  return rooms.get(roomId.toUpperCase());
}

export function listPublicRooms(): RoomPublicView[] {
  return Array.from(rooms.values())
    .filter((r) => !r.isPrivate)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 30)
    .map((r) => toRoomPublicView(r, ''));
}

function buildInitialVoiceSeats(hostId: string, displayName: string, avatarId: string): VoiceSeat[] {
  return Array.from({ length: 6 }, (_, i) =>
    i === 0
      ? { seatIndex: 0, userId: hostId, displayName, avatarId, isMuted: false, isSpeaking: false }
      : { seatIndex: i, userId: null, isMuted: false, isSpeaking: false },
  );
}

export function createRoom(input: {
  hostId: string;
  name: string;
  gameType: GameId;
  difficulty?: DifficultyLevel;
  timed?: boolean;
  isPrivate: boolean;
  maxPlayers?: number;
  lang?: Language;
  warId?: string | null;
  tournamentId?: string | null;
  tournamentMatchId?: string | null;
}): InternalRoom | { error: string } {
  const user = getUserById(input.hostId);
  if (!user || user.isBanned) return { error: 'USER_NOT_FOUND' };
  const gameMeta = GAMES_CATALOG.find((g) => g.id === input.gameType);
  if (!gameMeta) return { error: 'INVALID_GAME' };
  if (isGameDisabled(input.gameType)) return { error: 'GAME_DISABLED' };

  const id = generateRoomCode();
  const maxPlayers = Math.min(
    gameMeta.maxPlayers,
    Math.max(gameMeta.minPlayers, input.maxPlayers || gameMeta.maxPlayers),
  );
  const difficulty: DifficultyLevel =
    input.difficulty && ['beginner', 'intermediate', 'hard'].includes(input.difficulty)
      ? input.difficulty
      : 'beginner';

  const room: InternalRoom = {
    id,
    name: sanitizeAndModerateText(input.name.trim()).slice(0, 40) || `${user.displayName}'s Room`,
    gameType: input.gameType,
    difficulty,
    timed: input.timed ?? true,
    isPrivate: Boolean(input.isPrivate),
    hostId: user.id,
    maxPlayers,
    status: 'waiting',
    participants: [
      {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarId: user.avatarId,
        frameId: user.frameId,
        entranceId: user.entranceId,
        level: user.level,
        seatIndex: 0,
        isReady: true,
        isBot: false,
        score: 0,
      },
    ],
    mutedChatUserIds: [],
    chat: [
      {
        id: `msg_${crypto.randomUUID().slice(0, 8)}`,
        userId: 'system',
        username: 'system',
        displayName: 'PlayZone',
        avatarId: 'av_nova',
        text: `Room ${id} created`,
        type: 'system',
        createdAt: Date.now(),
      },
    ],
    seatedSpeakers: [user.id],
    voiceSeats: buildInitialVoiceSeats(user.id, user.displayName, user.avatarId),
    lang: input.lang || 'ar',
    rewardSummary: null,
    warId: input.warId || null,
    tournamentId: input.tournamentId || null,
    tournamentMatchId: input.tournamentMatchId || null,
    createdAt: Date.now(),
  };

  rooms.set(id, room);
  return room;
}

export function launchWarRoom(userId: string, warId: string): InternalRoom | { error: string } {
  const user = getUserById(userId);
  const war = getClanWarById(warId);
  if (!user) return { error: 'USER_NOT_FOUND' };
  if (!war || war.status !== 'active') return { error: 'WAR_NOT_ACTIVE' };
  if (user.clanId !== war.challengerClanId && user.clanId !== war.opponentClanId) {
    return { error: 'FORBIDDEN' };
  }

  if (war.activeRoomId) {
    const existing = rooms.get(war.activeRoomId);
    if (existing && existing.status !== 'finished') {
      return joinRoom(existing.id, userId);
    }
  }

  const created = createRoom({
    hostId: userId,
    name: `⚔️ ${war.challengerTag} vs ${war.opponentTag}`,
    gameType: war.gameType,
    isPrivate: false,
    warId: war.id,
    lang: 'ar',
  });
  if ('error' in created) return created;
  setWarActiveRoom(war.id, created.id);
  return created;
}

export function launchTournamentMatchRoom(
  userId: string,
  tournamentId: string,
  matchId: string,
): InternalRoom | { error: string } {
  const trn = getTournamentById(tournamentId);
  const user = getUserById(userId);
  if (!trn || !user) return { error: 'NOT_FOUND' };
  if (trn.status !== 'active') return { error: 'TOURNAMENT_NOT_ACTIVE' };
  const match = trn.matches.find((m) => m.id === matchId);
  if (!match) return { error: 'MATCH_NOT_FOUND' };
  if (match.status === 'finished') return { error: 'MATCH_ALREADY_FINISHED' };

  const isPlayerInMatch = match.player1Id === userId || match.player2Id === userId;
  if (!isPlayerInMatch && trn.createdBy !== userId && user.role !== 'admin') {
    return { error: 'FORBIDDEN' };
  }

  if (match.roomId) {
    const existing = rooms.get(match.roomId);
    if (existing && existing.status !== 'finished') {
      return joinRoom(existing.id, userId);
    }
  }

  const created = createRoom({
    hostId: userId,
    name: `🏆 ${trn.title} · R${match.round}`,
    gameType: trn.gameType,
    difficulty: trn.difficulty,
    timed: true,
    isPrivate: false,
    maxPlayers: 2,
    lang: 'ar',
    tournamentId: trn.id,
    tournamentMatchId: match.id,
  });
  if ('error' in created) return created;

  // If opponent in this bracket match is a bot, add the bracket bot automatically
  const oppId = match.player1Id === userId ? match.player2Id : match.player1Id;
  const opp = trn.participants.find((p) => p.userId === oppId);
  if (opp?.isBot) {
    created.participants.push({
      userId: opp.userId,
      username: opp.username,
      displayName: opp.displayName,
      avatarId: opp.avatarId,
      frameId: 'fr_royal_gold',
      level: 8,
      seatIndex: 1,
      isReady: true,
      isBot: true,
      score: 0,
    });
  }

  setTournamentMatchRoom(trn.id, match.id, created.id);
  emitRoomUpdate(created);
  return created;
}

export function joinRoom(roomId: string, userId: string): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  const user = getUserById(userId);
  if (!user || user.isBanned) return { error: 'USER_NOT_FOUND' };

  const existing = room.participants.find((p) => p.userId === userId);
  if (existing) {
    existing.displayName = user.displayName;
    existing.avatarId = user.avatarId;
    existing.frameId = user.frameId;
    existing.entranceId = user.entranceId;
    existing.level = user.level;
    return room;
  }

  const host = getUserById(room.hostId);
  if (host && (host.blockedIds.includes(userId) || user.blockedIds.includes(room.hostId))) {
    return { error: 'BLOCKED' };
  }

  if (room.participants.length >= room.maxPlayers) {
    const botIdx = room.participants.findIndex((p) => p.isBot);
    if (room.status === 'waiting' && botIdx !== -1) {
      room.participants.splice(botIdx, 1);
    } else {
      return { error: 'ROOM_FULL' };
    }
  }

  const participant: RoomParticipant = {
    userId: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarId: user.avatarId,
    frameId: user.frameId,
    entranceId: user.entranceId,
    level: user.level,
    seatIndex: room.participants.length,
    isReady: true,
    isBot: false,
    score: 0,
  };
  room.participants.push(participant);

  if (user.entranceId && user.entranceId !== 'ent_none') {
    const entItem = SHOP_ITEMS.find((i) => i.id === user.entranceId);
    room.chat.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      userId: user.id,
      username: user.username,
      displayName: user.displayName,
      avatarId: user.avatarId,
      text: entItem?.nameAr || user.entranceId,
      type: 'entrance',
      entranceId: user.entranceId,
      createdAt: Date.now(),
    });
  } else {
    room.chat.push({
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      userId: 'system',
      username: 'system',
      displayName: 'PlayZone',
      avatarId: 'av_nova',
      text: `${user.displayName} joined`,
      type: 'system',
      createdAt: Date.now(),
    });
  }

  emitRoomUpdate(room);
  return room;
}

export function leaveRoom(roomId: string, userId: string) {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return;
  room.participants = room.participants.filter((p) => p.userId !== userId);
  room.seatedSpeakers = room.seatedSpeakers.filter((id) => id !== userId);
  room.voiceSeats.forEach((s) => {
    if (s.userId === userId) {
      s.userId = null;
      s.displayName = undefined;
      s.avatarId = undefined;
      s.isMuted = false;
      s.isSpeaking = false;
    }
  });
  const humanParticipants = room.participants.filter((p) => !p.isBot);
  if (humanParticipants.length === 0) {
    if (room.arabic?.timer) clearTimeout(room.arabic.timer);
    clearArabicV2Timer(room);
    rooms.delete(room.id);
    return;
  }
  if (room.hostId === userId) {
    room.hostId = humanParticipants[0].userId;
  }
  emitRoomUpdate(room);
}

export function handleVoiceSeatAction(
  roomId: string,
  actorId: string,
  action: 'sit' | 'leave' | 'toggle_mute' | 'host_mute' | 'host_kick',
  seatIndex?: number,
): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  const actor = getUserById(actorId);
  const inRoom = room.participants.find((p) => p.userId === actorId);
  if (!actor || !inRoom) return { error: 'NOT_IN_ROOM' };

  if (action === 'sit') {
    const idx = Number(seatIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= room.voiceSeats.length) {
      return { error: 'INVALID_SEAT' };
    }
    const targetSeat = room.voiceSeats[idx];
    if (targetSeat.userId && targetSeat.userId !== actorId) {
      return { error: 'SEAT_OCCUPIED' };
    }
    // Remove actor from any previous seat
    room.voiceSeats.forEach((s) => {
      if (s.userId === actorId) {
        s.userId = null;
        s.displayName = undefined;
        s.avatarId = undefined;
        s.isMuted = false;
        s.isSpeaking = false;
      }
    });
    targetSeat.userId = actorId;
    targetSeat.displayName = actor.displayName;
    targetSeat.avatarId = actor.avatarId;
    targetSeat.isMuted = false;
    targetSeat.isSpeaking = false;
  } else if (action === 'leave') {
    room.voiceSeats.forEach((s) => {
      if (s.userId === actorId) {
        s.userId = null;
        s.displayName = undefined;
        s.avatarId = undefined;
        s.isMuted = false;
        s.isSpeaking = false;
      }
    });
  } else if (action === 'toggle_mute') {
    const mySeat = room.voiceSeats.find((s) => s.userId === actorId);
    if (!mySeat) return { error: 'NOT_SEATED' };
    mySeat.isMuted = !mySeat.isMuted;
    if (mySeat.isMuted) mySeat.isSpeaking = false;
  } else if (action === 'host_mute') {
    if (room.hostId !== actorId) return { error: 'NOT_HOST' };
    const idx = Number(seatIndex);
    const seat = room.voiceSeats[idx];
    if (!seat || !seat.userId) return { error: 'INVALID_SEAT' };
    seat.isMuted = !seat.isMuted;
    if (seat.isMuted) seat.isSpeaking = false;
  } else if (action === 'host_kick') {
    if (room.hostId !== actorId) return { error: 'NOT_HOST' };
    const idx = Number(seatIndex);
    const seat = room.voiceSeats[idx];
    if (!seat || !seat.userId) return { error: 'INVALID_SEAT' };
    seat.userId = null;
    seat.displayName = undefined;
    seat.avatarId = undefined;
    seat.isMuted = false;
    seat.isSpeaking = false;
  } else {
    return { error: 'INVALID_ACTION' };
  }

  room.seatedSpeakers = room.voiceSeats
    .map((s) => s.userId)
    .filter((id): id is string => Boolean(id));
  emitRoomUpdate(room);
  return room;
}

export function setVoiceSpeaking(roomId: string, userId: string, isSpeaking: boolean) {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return;
  const seat = room.voiceSeats.find((s) => s.userId === userId);
  if (!seat || seat.isMuted) return;
  seat.isSpeaking = Boolean(isSpeaking);
  emitRoomUpdate(room);
}

export function moderateRoomPlayer(
  roomId: string,
  actorId: string,
  targetUserId: string,
  action: 'mute_chat' | 'unmute_chat' | 'kick' | 'transfer_host',
): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  if (room.hostId !== actorId) return { error: 'NOT_HOST' };
  if (actorId === targetUserId) return { error: 'CANNOT_TARGET_SELF' };
  const target = room.participants.find((p) => p.userId === targetUserId);
  if (!target) return { error: 'TARGET_NOT_IN_ROOM' };

  if (action === 'mute_chat') {
    if (!room.mutedChatUserIds.includes(targetUserId)) {
      room.mutedChatUserIds.push(targetUserId);
    }
  } else if (action === 'unmute_chat') {
    room.mutedChatUserIds = room.mutedChatUserIds.filter((id) => id !== targetUserId);
  } else if (action === 'kick') {
    leaveRoom(room.id, targetUserId);
    return room;
  } else if (action === 'transfer_host') {
    if (target.isBot) return { error: 'CANNOT_TRANSFER_TO_BOT' };
    room.hostId = targetUserId;
  }

  emitRoomUpdate(room);
  return room;
}

export function inviteFriendToRoom(roomId: string, senderId: string, targetUserId: string): { ok: true } | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  const sender = getUserById(senderId);
  const target = getUserById(targetUserId);
  if (!sender || !target) return { error: 'USER_NOT_FOUND' };
  if (target.blockedIds.includes(senderId) || sender.blockedIds.includes(targetUserId)) {
    return { error: 'BLOCKED' };
  }
  if (!target.privacy.allowRoomInvites) {
    return { error: 'INVITES_DISABLED' };
  }
  const game = GAMES_CATALOG.find((g) => g.id === room.gameType);
  pushNotification({
    userId: targetUserId,
    type: 'room_invite',
    titleAr: 'دعوة إلى غرفة لعب',
    titleEn: 'Game Room Invite',
    bodyAr: `يدعوك ${sender.displayName} للانضمام إلى غرفة ${room.name} (${game?.nameAr || room.gameType}).`,
    bodyEn: `${sender.displayName} invited you to ${room.name} (${game?.nameEn || room.gameType}).`,
    relatedId: senderId,
    roomId: room.id,
  });
  return { ok: true };
}

export function addBotToRoom(roomId: string, actorId: string): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  if (room.hostId !== actorId) return { error: 'NOT_HOST' };
  if (room.warId) return { error: 'BOTS_NOT_ALLOWED_IN_WAR' };
  if (room.status !== 'waiting') return { error: 'ALREADY_STARTED' };
  const meta = GAMES_CATALOG.find((g) => g.id === room.gameType);
  if (!meta?.supportsBots) return { error: 'BOTS_NOT_SUPPORTED' };
  if (room.participants.length >= room.maxPlayers) return { error: 'ROOM_FULL' };

  const botNum = room.participants.filter((p) => p.isBot).length + 1;
  room.participants.push(createBotParticipant(room.participants.length, botNum));
  emitRoomUpdate(room);
  return room;
}

export function addChatMessage(roomId: string, userId: string, text: string): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  const sender = room.participants.find((p) => p.userId === userId);
  if (!sender) return { error: 'NOT_IN_ROOM' };
  if (room.mutedChatUserIds.includes(userId)) return { error: 'MUTED_IN_ROOM' };
  const user = getUserById(userId);
  const cleanText = sanitizeAndModerateText(text, Boolean(user?.privacy.minorSafeMode)).slice(0, 240);
  if (!cleanText) return { error: 'EMPTY_MESSAGE' };

  // Special check: Draw & Guess secret word matching
  if (room.status === 'playing' && room.gameType === 'draw_guess' && room.drawGuess && !room.drawGuess.roundEnded) {
    const dg = room.drawGuess;
    if (userId !== dg.drawerId && !dg.guessedIds.includes(userId)) {
      const normalizedGuess = cleanText.toLowerCase().trim();
      if (
        normalizedGuess === dg.secretWordObj.en.toLowerCase() ||
        normalizedGuess === dg.secretWordObj.ar.toLowerCase()
      ) {
        dg.guessedIds.push(userId);
        sender.score += 100;
        const drawer = room.participants.find((p) => p.userId === dg.drawerId);
        if (drawer) drawer.score += 50;

        room.chat.push({
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          userId,
          username: sender.username,
          displayName: sender.displayName,
          avatarId: sender.avatarId,
          text: cleanText,
          type: 'guess_correct',
          createdAt: Date.now(),
        });

        const guessers = room.participants.filter((p) => p.userId !== dg.drawerId && !p.isBot);
        if (guessers.length > 0 && dg.guessedIds.length >= guessers.length) {
          dg.roundEnded = true;
          advanceDrawRoundOrFinish(room);
        } else {
          emitRoomUpdate(room);
        }
        return room;
      }
    }
  }

  room.chat.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    username: sender.username,
    displayName: sender.displayName,
    avatarId: sender.avatarId,
    text: cleanText,
    type: 'chat',
    createdAt: Date.now(),
  });
  if (room.chat.length > 100) room.chat = room.chat.slice(-100);
  emitRoomUpdate(room);
  return room;
}

export function sendRoomGift(roomId: string, senderId: string, targetUserId: string, giftId: string) {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  const targetParticipant = room.participants.find((p) => p.userId === targetUserId);
  if (!targetParticipant || targetParticipant.isBot) return { error: 'INVALID_TARGET' };

  const res = sendVirtualGift(senderId, targetUserId, giftId);
  if ('error' in res) return res;

  const gift = GIFT_ITEMS.find((g) => g.id === giftId)!;
  const senderP = room.participants.find((p) => p.userId === senderId);
  room.chat.push({
    id: `msg_${crypto.randomUUID().slice(0, 8)}`,
    userId: senderId,
    username: res.sender.username,
    displayName: res.sender.displayName,
    avatarId: res.sender.avatarId,
    text: gift.id,
    type: 'gift',
    giftId: gift.id,
    targetName: targetParticipant.displayName,
    createdAt: Date.now(),
  });
  if (senderP) senderP.score += 5;
  emitRoomUpdate(room);
  return { ok: true, sender: res.sender };
}

function finalizeMatch(room: InternalRoom, winnerId: string | null) {
  if (room.status === 'finished') return;
  if (room.arabic?.timer) {
    clearTimeout(room.arabic.timer);
    room.arabic.timer = undefined;
  }
  clearArabicV2Timer(room);
  room.status = 'finished';
  const meta = GAMES_CATALOG.find((g) => g.id === room.gameType)!;
  const humanPlayers = room.participants.filter((p) => !p.isBot);

  const summaryPlayers = humanPlayers.map((p) => {
    const user = getUserById(p.userId);
    const result: 'win' | 'loss' | 'draw' =
      winnerId === null ? 'draw' : p.userId === winnerId ? 'win' : 'loss';
    return {
      userId: p.userId,
      username: p.username,
      displayName: user?.displayName || p.displayName,
      avatarId: user?.avatarId || p.avatarId,
      score: p.score,
      result,
    };
  });

  const isAnyArabic = isArabicGameId(room.gameType) || isArabicV2GameId(room.gameType);
  const arabicPointsAwarded: Record<string, number> | undefined = isAnyArabic
    ? Object.fromEntries(humanPlayers.map((p) => [p.userId, p.score]))
    : undefined;

  if (summaryPlayers.length > 0) {
    recordMatchOutcome({
      gameType: room.gameType,
      roomId: room.id,
      mode: humanPlayers.length > 1 ? 'multiplayer' : 'solo',
      players: summaryPlayers,
      winnerId,
      coinsAwarded: meta.rewardCoins,
      xpAwarded: meta.rewardXp,
      arabicPointsAwarded,
      difficulty: isAnyArabic ? room.difficulty : undefined,
      warId: room.warId || undefined,
      tournamentId: room.tournamentId || undefined,
      tournamentMatchId: room.tournamentMatchId || undefined,
    });
  }

  room.rewardSummary = {
    winnerId,
    coinsAwarded: meta.rewardCoins,
    xpAwarded: meta.rewardXp,
  };
  emitRoomUpdate(room);
}

function shuffleArabicQuestionOptions(
  gameType: ArabicGameId,
  entry: ArabicQuestionEntry,
): ArabicQuestionEntry {
  if (gameType === 'ar_true_false' || entry.options.length <= 2) {
    return { ...entry, options: [...entry.options] };
  }
  const tagged = entry.options.map((text, idx) => ({ text, isCorrect: idx === entry.correctIndex }));
  const mixed = shuffle(tagged);
  return {
    ...entry,
    options: mixed.map((m) => m.text),
    correctIndex: mixed.findIndex((m) => m.isCorrect),
  };
}

function scheduleArabicQuestionTimer(room: InternalRoom) {
  const ar = room.arabic;
  if (!ar || !room.timed || room.status !== 'playing') return;
  if (ar.timer) clearTimeout(ar.timer);

  const ms = Math.max(1000, ar.questionEndsAt - Date.now());
  ar.timer = setTimeout(() => {
    if (!room.arabic || room.status !== 'playing') return;
    const current = room.arabic.questions[room.arabic.currentIndex];
    if (current && room.arabic.revealedCorrectIndex === null) {
      room.arabic.revealedCorrectIndex = current.correctIndex;
      room.arabic.explanationAr = current.explanationAr;
      emitRoomUpdate(room);
      room.arabic.timer = setTimeout(() => {
        advanceArabicQuestion(room);
      }, 2200);
    }
  }, ms);
}

function advanceArabicQuestion(room: InternalRoom) {
  const ar = room.arabic;
  if (!ar || room.status !== 'playing') return;
  if (ar.timer) {
    clearTimeout(ar.timer);
    ar.timer = undefined;
  }

  if (ar.currentIndex + 1 >= ar.questions.length) {
    const sorted = [...room.participants].sort((a, b) => b.score - a.score);
    const topScore = sorted[0]?.score ?? 0;
    const tiedTop = sorted.filter((p) => p.score === topScore);
    const winnerId =
      room.participants.length === 1
        ? topScore > 0
          ? room.participants[0].userId
          : null
        : tiedTop.length === 1
        ? tiedTop[0].userId
        : null;
    ar.winnerId = winnerId;
    finalizeMatch(room, winnerId);
    return;
  }

  ar.currentIndex += 1;
  ar.answeredBy = {};
  ar.revealedCorrectIndex = null;
  ar.explanationAr = null;
  ar.questionStartedAt = Date.now();
  ar.questionEndsAt = room.timed ? ar.questionStartedAt + ar.timeLimitSec * 1000 : 0;
  emitRoomUpdate(room);
  if (room.timed) scheduleArabicQuestionTimer(room);
  scheduleBotIfNeeded(room);
}

function makeV2Callbacks(room: InternalRoom): V2EngineCallbacks {
  return {
    emitRoomUpdate: () => emitRoomUpdate(room),
    finalizeMatch: (winnerId: string | null) => finalizeMatch(room, winnerId),
  };
}

export function startGameInRoom(
  roomId: string,
  actorId: string,
  options?: {
    xoSize?: 3 | 4;
    memorySize?: 16 | 36;
    bestOf?: number;
    lang?: Language;
    difficulty?: DifficultyLevel;
    timed?: boolean;
  },
): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  if (room.hostId !== actorId) return { error: 'NOT_HOST' };
  if (isGameDisabled(room.gameType)) return { error: 'GAME_DISABLED' };

  const meta = GAMES_CATALOG.find((g) => g.id === room.gameType)!;
  if (meta.supportsBots && !room.warId) {
    const targetMin = room.gameType === 'mafia' ? Math.max(4, room.participants.length) : meta.minPlayers;
    while (room.participants.length < targetMin) {
      const botNum = room.participants.filter((p) => p.isBot).length + 1;
      room.participants.push(createBotParticipant(room.participants.length, botNum));
    }
  } else if (room.participants.length < meta.minPlayers) {
    return { error: 'NOT_ENOUGH_PLAYERS' };
  }

  if (options?.difficulty && ['beginner', 'intermediate', 'hard'].includes(options.difficulty)) {
    room.difficulty = options.difficulty;
  }
  if (typeof options?.timed === 'boolean') {
    room.timed = options.timed;
  }

  room.participants.forEach((p, idx) => {
    p.seatIndex = idx;
    p.score = 0;
  });
  room.status = 'playing';
  room.rewardSummary = null;
  if (options?.lang) room.lang = options.lang;

  switch (room.gameType) {
    case 'ludo': {
      const colorsList: LudoColor[] = ['red', 'blue', 'yellow', 'green'];
      const tokens: LudoState['tokens'] = {};
      const colors: LudoState['colors'] = {};
      room.participants.slice(0, 4).forEach((p, i) => {
        colors[p.userId] = colorsList[i];
        tokens[p.userId] = [
          { id: 0, progress: -1 },
          { id: 1, progress: -1 },
          { id: 2, progress: -1 },
          { id: 3, progress: -1 },
        ];
      });
      room.ludo = {
        turnIndex: 0,
        diceValue: null,
        hasRolled: false,
        tokens,
        colors,
        lastActionAr: 'بدأت المباراة! ارمِ النرد.',
        lastActionEn: 'Match started! Roll the dice.',
        winnerId: null,
      };
      scheduleBotIfNeeded(room);
      break;
    }

    case 'xo': {
      const size: 3 | 4 = options?.xoSize === 4 ? 4 : 3;
      const p0 = room.participants[0].userId;
      const p1 = room.participants[1].userId;
      room.xo = {
        size,
        board: Array(size * size).fill(null),
        turnSymbol: 'X',
        players: { X: p0, O: p1 },
        winnerId: null,
        isDraw: false,
        winLine: null,
      };
      scheduleBotIfNeeded(room);
      break;
    }

    case 'mafia': {
      const players = room.participants;
      const count = players.length;
      const mafiaCount = count >= 6 ? 2 : 1;
      const rolePool: MafiaRole[] = [];
      for (let i = 0; i < mafiaCount; i++) rolePool.push('mafia');
      rolePool.push('doctor');
      rolePool.push('detective');
      while (rolePool.length < count) rolePool.push('villager');
      const shuffledRoles = shuffle(rolePool);
      const roles: Record<string, MafiaRole> = {};
      players.forEach((p, i) => {
        roles[p.userId] = shuffledRoles[i];
      });
      room.mafia = {
        roles,
        phase: 'night_mafia',
        round: 1,
        aliveIds: players.map((p) => p.userId),
        eliminated: [],
        mafiaTargetId: null,
        doctorTargetId: null,
        detectiveTargetId: null,
        detectiveResults: {},
        votes: {},
        actedThisPhase: [],
        lastEventAr: 'حلّ الليل على القرية... تختار المافيا هدفها الآن.',
        lastEventEn: 'Night falls on the village... Mafia are choosing a target.',
        winnerTeam: null,
      };
      scheduleBotIfNeeded(room);
      break;
    }

    case 'word_guess': {
      const lang = room.lang;
      const pool = lang === 'ar' ? WORD_LIST_AR : WORD_LIST_EN;
      const secretWord = pool[crypto.randomInt(0, pool.length)];
      const attemptsByPlayer: WordGuessState['attemptsByPlayer'] = {};
      room.participants.forEach((p) => {
        attemptsByPlayer[p.userId] = [];
      });
      room.wordGuess = {
        lang,
        secretWord,
        maxAttempts: 6,
        attemptsByPlayer,
        solvedBy: [],
        winnerId: null,
      };
      break;
    }

    case 'draw_guess': {
      const order = room.participants.filter((p) => !p.isBot).map((p) => p.userId);
      const drawerId = order[0] || room.participants[0].userId;
      const prompt = DRAW_PROMPTS[crypto.randomInt(0, DRAW_PROMPTS.length)];
      room.drawGuess = {
        round: 1,
        maxRounds: Math.min(4, Math.max(2, order.length * 2)),
        drawerOrder: order.length > 0 ? order : [drawerId],
        drawerId,
        secretWordObj: prompt,
        guessedIds: [],
        strokes: [],
        roundEnded: false,
        winnerId: null,
      };
      break;
    }

    case 'quiz': {
      room.quiz = {
        questions: shuffle(QUIZ_BANK).slice(0, 6),
        currentIndex: 0,
        answeredBy: {},
        revealedCorrectIndex: null,
        winnerId: null,
      };
      scheduleBotIfNeeded(room);
      break;
    }

    case 'rps': {
      room.rps = {
        round: 1,
        bestOf: options?.bestOf === 5 ? 5 : 3,
        pendingChoices: {},
        lastReveal: null,
        winnerId: null,
      };
      break;
    }

    case 'memory': {
      const gridSize: 16 | 36 = options?.memorySize === 36 ? 36 : 16;
      const pairs = gridSize / 2;
      const selected = MEMORY_SYMBOLS.slice(0, pairs);
      const cards = shuffle([...selected, ...selected]);
      room.memory = {
        gridSize,
        cards,
        matchedIndices: [],
        flippedIndices: [],
        turnIndex: 0,
        moves: 0,
        winnerId: null,
      };
      break;
    }

    default: {
      if (isArabicV2GameId(room.gameType)) {
        initArabicV2Game(
          room,
          room.gameType,
          room.difficulty,
          room.timed,
          makeV2Callbacks(room),
        );
      } else if (isArabicGameId(room.gameType)) {
        if (room.arabic?.timer) clearTimeout(room.arabic.timer);
        const cfg = DIFFICULTY_CONFIGS[room.difficulty];
        const customQs: ArabicQuestionEntry[] = getCustomQuestionsForGame(room.gameType, room.difficulty).map((cq) => ({
          id: cq.id,
          promptAr: cq.promptAr,
          options: cq.options,
          correctIndex: cq.correctIndex,
          explanationAr: cq.explanationAr,
        }));
        const bank = [...customQs, ...ARABIC_QUESTION_BANK[room.gameType][room.difficulty]];
        const selected = shuffle(bank)
          .slice(0, cfg.questionsCount)
          .map((item) => shuffleArabicQuestionOptions(room.gameType as ArabicGameId, item));
        const now = Date.now();
        const correctCounts: Record<string, number> = {};
        room.participants.forEach((p) => {
          correctCounts[p.userId] = 0;
        });
        room.arabic = {
          gameType: room.gameType,
          difficulty: room.difficulty,
          pointsPerCorrect: cfg.pointsPerCorrect,
          timeLimitSec: cfg.timeLimitSec,
          questions: selected,
          currentIndex: 0,
          questionStartedAt: now,
          questionEndsAt: now + cfg.timeLimitSec * 1000,
          answeredBy: {},
          scoredQuestionKeys: new Set(),
          correctCounts,
          revealedCorrectIndex: null,
          explanationAr: null,
          winnerId: null,
        };
        if (room.timed) {
          scheduleArabicQuestionTimer(room);
        }
        scheduleBotIfNeeded(room);
      }
      break;
    }
  }

  emitRoomUpdate(room);
  return room;
}

// ---------- GAME ACTIONS ----------

const LUDO_START_OFFSETS = [0, 13, 26, 39];
const LUDO_SAFE_GLOBAL = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

function ludoGlobalPos(seatIndex: number, progress: number): number | null {
  if (progress < 0 || progress > 51) return null;
  return (LUDO_START_OFFSETS[seatIndex] + progress) % 52;
}

function ludoLegalTokenIds(tokens: { id: number; progress: number }[], dice: number): number[] {
  return tokens
    .filter((t) => {
      if (t.progress === 58) return false;
      if (t.progress === -1) return dice === 6;
      return t.progress + dice <= 58;
    })
    .map((t) => t.id);
}

export function handleGameAction(
  roomId: string,
  userId: string,
  action: string,
  payload: Record<string, unknown> = {},
): InternalRoom | { error: string } {
  const room = rooms.get(roomId.toUpperCase());
  if (!room) return { error: 'ROOM_NOT_FOUND' };
  if (room.status !== 'playing') return { error: 'GAME_NOT_PLAYING' };

  if (isArabicV2GameId(room.gameType)) {
    const res = handleArabicV2Action(room, userId, action, payload, makeV2Callbacks(room));
    if (res.error) return { error: res.error };
    return room;
  }

  if (isArabicGameId(room.gameType)) {
    return handleArabicAction(room, userId, action, payload);
  }

  switch (room.gameType) {
    case 'ludo':
      return handleLudoAction(room, userId, action, payload);
    case 'xo':
      return handleXOAction(room, userId, action, payload);
    case 'mafia':
      return handleMafiaAction(room, userId, action, payload);
    case 'word_guess':
      return handleWordGuessAction(room, userId, action, payload);
    case 'draw_guess':
      return handleDrawGuessAction(room, userId, action, payload);
    case 'quiz':
      return handleQuizAction(room, userId, action, payload);
    case 'rps':
      return handleRPSAction(room, userId, action, payload);
    case 'memory':
      return handleMemoryAction(room, userId, action, payload);
    default:
      return { error: 'UNKNOWN_GAME' };
  }
}

function handleLudoAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const state = room.ludo;
  if (!state || state.winnerId) return { error: 'GAME_ENDED' };
  const activePlayers = room.participants.slice(0, 4);
  const currentPlayer = activePlayers[state.turnIndex];
  if (!currentPlayer || currentPlayer.userId !== userId) return { error: 'NOT_YOUR_TURN' };

  if (action === 'roll') {
    if (state.hasRolled) return { error: 'ALREADY_ROLLED' };
    const dice = crypto.randomInt(1, 7);
    state.diceValue = dice;
    state.hasRolled = true;
    const legal = ludoLegalTokenIds(state.tokens[userId], dice);

    if (legal.length === 0) {
      state.lastActionAr = `${currentPlayer.displayName} رمى ${dice} — لا توجد حركة متاحة.`;
      state.lastActionEn = `${currentPlayer.displayName} rolled ${dice} — no legal moves.`;
      state.turnIndex = (state.turnIndex + 1) % activePlayers.length;
      state.hasRolled = false;
      emitRoomUpdate(room);
      scheduleBotIfNeeded(room);
      return room;
    }

    state.lastActionAr = `${currentPlayer.displayName} رمى ${dice}! اختر قطعة للتحريك.`;
    state.lastActionEn = `${currentPlayer.displayName} rolled ${dice}! Choose a token.`;
    emitRoomUpdate(room);
    return room;
  }

  if (action === 'move') {
    if (!state.hasRolled || state.diceValue === null) return { error: 'ROLL_FIRST' };
    const tokenId = Number(payload.tokenId);
    const dice = state.diceValue;
    const playerTokens = state.tokens[userId];
    const token = playerTokens?.find((t) => t.id === tokenId);
    if (!token) return { error: 'INVALID_TOKEN' };
    const legal = ludoLegalTokenIds(playerTokens, dice);
    if (!legal.includes(tokenId)) return { error: 'ILLEGAL_MOVE' };

    let bonusTurn = dice === 6;
    if (token.progress === -1) {
      token.progress = 0;
      state.lastActionAr = `${currentPlayer.displayName} أدخل قطعة إلى المسار!`;
      state.lastActionEn = `${currentPlayer.displayName} deployed a token!`;
    } else {
      token.progress += dice;
      if (token.progress === 58) {
        bonusTurn = true;
        currentPlayer.score += 25;
        state.lastActionAr = `${currentPlayer.displayName} أوصل قطعة إلى المنزل!`;
        state.lastActionEn = `${currentPlayer.displayName} reached home with a token!`;
      } else {
        state.lastActionAr = `${currentPlayer.displayName} حرّك قطعة ${dice} خطوات.`;
        state.lastActionEn = `${currentPlayer.displayName} moved a token ${dice} steps.`;
      }
    }

    // Capture check on main track
    const landedGlobal = ludoGlobalPos(currentPlayer.seatIndex, token.progress);
    if (landedGlobal !== null && !LUDO_SAFE_GLOBAL.has(landedGlobal)) {
      for (const other of activePlayers) {
        if (other.userId === userId) continue;
        for (const ot of state.tokens[other.userId]) {
          const otherGlobal = ludoGlobalPos(other.seatIndex, ot.progress);
          if (otherGlobal === landedGlobal) {
            ot.progress = -1;
            bonusTurn = true;
            currentPlayer.score += 20;
            state.lastActionAr = `${currentPlayer.displayName} أخرج قطعة ${other.displayName}!`;
            state.lastActionEn = `${currentPlayer.displayName} captured ${other.displayName}'s token!`;
          }
        }
      }
    }

    // Check win
    if (playerTokens.every((t) => t.progress === 58)) {
      state.winnerId = userId;
      currentPlayer.score += 100;
      finalizeMatch(room, userId);
      return room;
    }

    state.hasRolled = false;
    if (!bonusTurn) {
      state.turnIndex = (state.turnIndex + 1) % activePlayers.length;
    }
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  return { error: 'INVALID_ACTION' };
}

function checkXOWinner(board: (string | null)[], size: 3 | 4): { winnerSymbol: string; line: number[] } | null {
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) {
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  }
  for (let c = 0; c < size; c++) {
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  }
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));

  for (const line of lines) {
    const first = board[line[0]];
    if (first && line.every((idx) => board[idx] === first)) {
      return { winnerSymbol: first, line };
    }
  }
  return null;
}

function handleXOAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const state = room.xo;
  if (!state || state.winnerId || state.isDraw) return { error: 'GAME_ENDED' };
  if (action !== 'place') return { error: 'INVALID_ACTION' };

  const expectedPlayerId = state.players[state.turnSymbol];
  if (expectedPlayerId !== userId) return { error: 'NOT_YOUR_TURN' };
  const index = Number(payload.index);
  if (!Number.isInteger(index) || index < 0 || index >= state.board.length) return { error: 'INVALID_CELL' };
  if (state.board[index] !== null) return { error: 'CELL_TAKEN' };

  state.board[index] = state.turnSymbol;
  const win = checkXOWinner(state.board, state.size);
  if (win) {
    const winnerId = state.players[win.winnerSymbol as 'X' | 'O'];
    state.winnerId = winnerId;
    state.winLine = win.line;
    const winnerP = room.participants.find((p) => p.userId === winnerId);
    if (winnerP) winnerP.score = 100;
    finalizeMatch(room, winnerId);
    return room;
  }
  if (state.board.every((cell) => cell !== null)) {
    state.isDraw = true;
    finalizeMatch(room, null);
    return room;
  }

  state.turnSymbol = state.turnSymbol === 'X' ? 'O' : 'X';
  emitRoomUpdate(room);
  scheduleBotIfNeeded(room);
  return room;
}

function advanceMafiaPhase(room: InternalRoom) {
  const m = room.mafia;
  if (!m) return;

  const hasAliveRole = (role: MafiaRole) => m.aliveIds.some((id) => m.roles[id] === role);

  if (m.phase === 'night_mafia') {
    m.actedThisPhase = [];
    if (hasAliveRole('doctor')) {
      m.phase = 'night_doctor';
      m.lastEventAr = 'الطبيب يختار شخصاً لحمايته هذه الليلة...';
      m.lastEventEn = 'The Doctor is choosing someone to protect tonight...';
    } else if (hasAliveRole('detective')) {
      m.phase = 'night_detective';
      m.lastEventAr = 'المحقق يتحقق من أحد المشتبه بهم...';
      m.lastEventEn = 'The Detective is investigating a suspect...';
    } else {
      resolveMafiaNight(room);
    }
    return;
  }

  if (m.phase === 'night_doctor') {
    m.actedThisPhase = [];
    if (hasAliveRole('detective')) {
      m.phase = 'night_detective';
      m.lastEventAr = 'المحقق يتحقق من أحد المشتبه بهم...';
      m.lastEventEn = 'The Detective is investigating a suspect...';
    } else {
      resolveMafiaNight(room);
    }
    return;
  }

  if (m.phase === 'night_detective') {
    resolveMafiaNight(room);
    return;
  }

  if (m.phase === 'day_discuss') {
    m.phase = 'day_vote';
    m.votes = {};
    m.actedThisPhase = [];
    m.lastEventAr = 'وقت التصويت! اختر من تشك بأنه من المافيا.';
    m.lastEventEn = 'Voting time! Vote on who you suspect is Mafia.';
    return;
  }
}

function checkMafiaVictory(room: InternalRoom): boolean {
  const m = room.mafia;
  if (!m) return false;
  const aliveMafia = m.aliveIds.filter((id) => m.roles[id] === 'mafia').length;
  const aliveOthers = m.aliveIds.length - aliveMafia;

  if (aliveMafia === 0) {
    m.phase = 'finished';
    m.winnerTeam = 'villagers';
    m.lastEventAr = 'انتصر المواطنون! تم القضاء على جميع أفراد المافيا.';
    m.lastEventEn = 'Villagers win! All Mafia members were eliminated.';
    const firstHumanWinner = room.participants.find(
      (p) => !p.isBot && m.roles[p.userId] !== 'mafia',
    );
    room.participants.forEach((p) => {
      if (m.roles[p.userId] !== 'mafia') p.score += 100;
    });
    finalizeMatch(room, firstHumanWinner?.userId || null);
    return true;
  }

  if (aliveMafia >= aliveOthers) {
    m.phase = 'finished';
    m.winnerTeam = 'mafia';
    m.lastEventAr = 'انتصرت المافيا! سيطرت المافيا على القرية.';
    m.lastEventEn = 'Mafia wins! Mafia gained control of the village.';
    const firstMafiaHuman = room.participants.find(
      (p) => !p.isBot && m.roles[p.userId] === 'mafia',
    );
    room.participants.forEach((p) => {
      if (m.roles[p.userId] === 'mafia') p.score += 100;
    });
    finalizeMatch(room, firstMafiaHuman?.userId || null);
    return true;
  }
  return false;
}

function resolveMafiaNight(room: InternalRoom) {
  const m = room.mafia;
  if (!m) return;
  m.actedThisPhase = [];

  if (m.mafiaTargetId && m.mafiaTargetId !== m.doctorTargetId) {
    const victimId = m.mafiaTargetId;
    m.aliveIds = m.aliveIds.filter((id) => id !== victimId);
    m.eliminated.push({ userId: victimId, role: m.roles[victimId], reason: 'mafia' });
    const victimName = room.participants.find((p) => p.userId === victimId)?.displayName || victimId;
    m.lastEventAr = `أشرقت الشمس! تم إقصاء ${victimName} خلال الليل.`;
    m.lastEventEn = `Dawn breaks! ${victimName} was eliminated during the night.`;
  } else {
    m.lastEventAr = 'أشرقت الشمس! نجا الجميع هذه الليلة بفضل حماية الطبيب.';
    m.lastEventEn = 'Dawn breaks! Everyone survived the night thanks to the Doctor.';
  }

  m.mafiaTargetId = null;
  m.doctorTargetId = null;
  m.detectiveTargetId = null;

  if (checkMafiaVictory(room)) return;
  m.phase = 'day_discuss';
}

function handleMafiaAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const m = room.mafia;
  if (!m || m.phase === 'finished') return { error: 'GAME_ENDED' };
  if (!m.aliveIds.includes(userId)) return { error: 'ELIMINATED_PLAYER' };

  const targetId = typeof payload.targetId === 'string' ? payload.targetId : '';

  if (m.phase === 'night_mafia' && action === 'night_pick') {
    if (m.roles[userId] !== 'mafia') return { error: 'WRONG_ROLE' };
    if (!m.aliveIds.includes(targetId)) return { error: 'INVALID_TARGET' };
    m.mafiaTargetId = targetId;
    if (!m.actedThisPhase.includes(userId)) m.actedThisPhase.push(userId);
    advanceMafiaPhase(room);
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  if (m.phase === 'night_doctor' && action === 'night_pick') {
    if (m.roles[userId] !== 'doctor') return { error: 'WRONG_ROLE' };
    if (!m.aliveIds.includes(targetId)) return { error: 'INVALID_TARGET' };
    m.doctorTargetId = targetId;
    if (!m.actedThisPhase.includes(userId)) m.actedThisPhase.push(userId);
    advanceMafiaPhase(room);
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  if (m.phase === 'night_detective' && action === 'night_pick') {
    if (m.roles[userId] !== 'detective') return { error: 'WRONG_ROLE' };
    if (!m.aliveIds.includes(targetId)) return { error: 'INVALID_TARGET' };
    m.detectiveTargetId = targetId;
    m.detectiveResults[userId] = {
      targetId,
      isMafia: m.roles[targetId] === 'mafia',
    };
    if (!m.actedThisPhase.includes(userId)) m.actedThisPhase.push(userId);
    advanceMafiaPhase(room);
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  if (m.phase === 'day_discuss' && action === 'start_vote') {
    advanceMafiaPhase(room);
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  if (m.phase === 'day_vote' && action === 'vote') {
    if (targetId !== 'skip' && !m.aliveIds.includes(targetId)) return { error: 'INVALID_TARGET' };
    m.votes[userId] = targetId;
    if (!m.actedThisPhase.includes(userId)) m.actedThisPhase.push(userId);

    if (m.actedThisPhase.length >= m.aliveIds.length) {
      const counts = new Map<string, number>();
      for (const v of Object.values(m.votes)) {
        if (v !== 'skip') counts.set(v, (counts.get(v) || 0) + 1);
      }
      let topId: string | null = null;
      let topVotes = 0;
      let tie = false;
      for (const [cand, c] of counts.entries()) {
        if (c > topVotes) {
          topVotes = c;
          topId = cand;
          tie = false;
        } else if (c === topVotes) {
          tie = true;
        }
      }

      if (topId && !tie && topVotes > 0) {
        m.aliveIds = m.aliveIds.filter((id) => id !== topId);
        m.eliminated.push({ userId: topId, role: m.roles[topId], reason: 'vote' });
        const name = room.participants.find((p) => p.userId === topId)?.displayName || topId;
        m.lastEventAr = `صوّتت القرية على إقصاء ${name} (${m.roles[topId]}).`;
        m.lastEventEn = `The village voted to eliminate ${name} (${m.roles[topId]}).`;
      } else {
        m.lastEventAr = 'تعادل التصويت — لم يتم إقصاء أحد اليوم.';
        m.lastEventEn = 'Vote tied — nobody was eliminated today.';
      }

      if (checkMafiaVictory(room)) return room;
      m.round += 1;
      m.phase = 'night_mafia';
      m.votes = {};
      m.actedThisPhase = [];
    }

    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  return { error: 'INVALID_ACTION' };
}

function handleWordGuessAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const wg = room.wordGuess;
  if (!wg || wg.winnerId) return { error: 'GAME_ENDED' };
  if (action !== 'guess') return { error: 'INVALID_ACTION' };

  const rawGuess = typeof payload.guess === 'string' ? payload.guess.trim() : '';
  const guess = wg.lang === 'en' ? rawGuess.toUpperCase() : rawGuess;
  const target = wg.secretWord;
  if (guess.length !== target.length) return { error: 'INVALID_LENGTH' };

  const attempts = wg.attemptsByPlayer[userId] || [];
  if (attempts.length >= wg.maxAttempts) return { error: 'MAX_ATTEMPTS' };

  const feedback: ('correct' | 'present' | 'absent')[] = Array(target.length).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < target.length; i++) {
    if (guess[i] === target[i]) {
      feedback[i] = 'correct';
    } else {
      remaining[target[i]] = (remaining[target[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < target.length; i++) {
    if (feedback[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      feedback[i] = 'present';
      remaining[ch] -= 1;
    }
  }

  attempts.push({ guess, feedback });
  wg.attemptsByPlayer[userId] = attempts;

  if (guess === target) {
    wg.solvedBy.push(userId);
    wg.winnerId = userId;
    const p = room.participants.find((x) => x.userId === userId);
    if (p) p.score = (wg.maxAttempts - attempts.length + 1) * 25;
    finalizeMatch(room, userId);
    return room;
  }

  // If all players exhausted attempts, finish game
  const allExhausted = room.participants.every(
    (p) => (wg.attemptsByPlayer[p.userId]?.length || 0) >= wg.maxAttempts,
  );
  if (allExhausted) {
    finalizeMatch(room, null);
    return room;
  }

  emitRoomUpdate(room);
  return room;
}

function advanceDrawRoundOrFinish(room: InternalRoom) {
  const dg = room.drawGuess;
  if (!dg) return;
  if (dg.round >= dg.maxRounds) {
    const sorted = [...room.participants].sort((a, b) => b.score - a.score);
    dg.winnerId = sorted[0]?.userId || null;
    finalizeMatch(room, dg.winnerId);
    return;
  }
  dg.round += 1;
  const nextDrawerIndex = (dg.round - 1) % dg.drawerOrder.length;
  dg.drawerId = dg.drawerOrder[nextDrawerIndex];
  dg.secretWordObj = DRAW_PROMPTS[crypto.randomInt(0, DRAW_PROMPTS.length)];
  dg.guessedIds = [];
  dg.strokes = [];
  dg.roundEnded = false;
  emitRoomUpdate(room);
}

function handleDrawGuessAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const dg = room.drawGuess;
  if (!dg || dg.winnerId) return { error: 'GAME_ENDED' };

  if (action === 'stroke') {
    if (userId !== dg.drawerId) return { error: 'NOT_DRAWER' };
    const stroke = payload.stroke as DrawStroke | undefined;
    if (!stroke || !Array.isArray(stroke.points) || stroke.points.length === 0) {
      return { error: 'INVALID_STROKE' };
    }
    dg.strokes.push({
      id: String(stroke.id || crypto.randomUUID().slice(0, 8)),
      points: stroke.points.slice(0, 300),
      color: typeof stroke.color === 'string' ? stroke.color.slice(0, 20) : '#A78BFA',
      size: Math.min(24, Math.max(2, Number(stroke.size) || 4)),
    });
    if (dg.strokes.length > 200) dg.strokes = dg.strokes.slice(-200);
    emitRoomUpdate(room);

    // If playing solo with Bot guesser, let bot playfully guess after 4 strokes
    const hasHumanGuesser = room.participants.some((p) => !p.isBot && p.userId !== dg.drawerId);
    if (!hasHumanGuesser && dg.strokes.length >= 4 && !dg.roundEnded) {
      const bot = room.participants.find((p) => p.isBot);
      if (bot) {
        const drawer = room.participants.find((p) => p.userId === dg.drawerId);
        if (drawer) drawer.score += 60;
        room.chat.push({
          id: `msg_${crypto.randomUUID().slice(0, 8)}`,
          userId: bot.userId,
          username: bot.username,
          displayName: bot.displayName,
          avatarId: bot.avatarId,
          text: room.lang === 'ar' ? dg.secretWordObj.ar : dg.secretWordObj.en,
          type: 'guess_correct',
          createdAt: Date.now(),
        });
        dg.roundEnded = true;
        advanceDrawRoundOrFinish(room);
      }
    }
    return room;
  }

  if (action === 'clear') {
    if (userId !== dg.drawerId) return { error: 'NOT_DRAWER' };
    dg.strokes = [];
    emitRoomUpdate(room);
    return room;
  }

  if (action === 'undo') {
    if (userId !== dg.drawerId) return { error: 'NOT_DRAWER' };
    dg.strokes.pop();
    emitRoomUpdate(room);
    return room;
  }

  if (action === 'next_round') {
    if (userId !== room.hostId && userId !== dg.drawerId) return { error: 'NOT_ALLOWED' };
    advanceDrawRoundOrFinish(room);
    return room;
  }

  return { error: 'INVALID_ACTION' };
}

function handleQuizAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const qz = room.quiz;
  if (!qz || qz.winnerId) return { error: 'GAME_ENDED' };
  const current = qz.questions[qz.currentIndex];
  if (!current) return { error: 'NO_QUESTION' };

  if (action === 'answer') {
    if (qz.answeredBy[userId]) return { error: 'ALREADY_ANSWERED' };
    const optionIndex = Number(payload.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
      return { error: 'INVALID_OPTION' };
    }
    const isCorrect = optionIndex === current.correctIndex;
    const correctCountSoFar = Object.values(qz.answeredBy).filter((a) => a.isCorrect).length;
    const pointsEarned = isCorrect ? (correctCountSoFar === 0 ? 130 : 100) : 0;

    qz.answeredBy[userId] = { optionIndex, isCorrect, pointsEarned };
    const p = room.participants.find((x) => x.userId === userId);
    if (p) p.score += pointsEarned;

    if (Object.keys(qz.answeredBy).length >= room.participants.length) {
      qz.revealedCorrectIndex = current.correctIndex;
    }
    emitRoomUpdate(room);
    return room;
  }

  if (action === 'next_question') {
    if (userId !== room.hostId) return { error: 'NOT_HOST' };
    if (qz.currentIndex + 1 >= qz.questions.length) {
      const sorted = [...room.participants].sort((a, b) => b.score - a.score);
      qz.winnerId = sorted[0]?.userId || null;
      finalizeMatch(room, qz.winnerId);
      return room;
    }
    qz.currentIndex += 1;
    qz.answeredBy = {};
    qz.revealedCorrectIndex = null;
    emitRoomUpdate(room);
    scheduleBotIfNeeded(room);
    return room;
  }

  return { error: 'INVALID_ACTION' };
}

function rpsWinner(a: 'rock' | 'paper' | 'scissors', b: 'rock' | 'paper' | 'scissors'): 0 | 1 | 2 {
  if (a === b) return 0;
  if (
    (a === 'rock' && b === 'scissors') ||
    (a === 'paper' && b === 'rock') ||
    (a === 'scissors' && b === 'paper')
  ) {
    return 1;
  }
  return 2;
}

function handleRPSAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const rps = room.rps;
  if (!rps || rps.winnerId) return { error: 'GAME_ENDED' };
  if (action !== 'choose') return { error: 'INVALID_ACTION' };

  const choice = payload.choice as 'rock' | 'paper' | 'scissors';
  if (!['rock', 'paper', 'scissors'].includes(choice)) return { error: 'INVALID_CHOICE' };
  const p0 = room.participants[0];
  const p1 = room.participants[1];
  if (!p0 || !p1) return { error: 'NEED_TWO_PLAYERS' };
  if (userId !== p0.userId && userId !== p1.userId) return { error: 'NOT_PLAYER' };

  rps.pendingChoices[userId] = choice;

  // If opponent is bot, bot commits secretly too
  const botOpponent = [p0, p1].find((p) => p.isBot);
  if (botOpponent && !rps.pendingChoices[botOpponent.userId]) {
    const opts: ('rock' | 'paper' | 'scissors')[] = ['rock', 'paper', 'scissors'];
    rps.pendingChoices[botOpponent.userId] = opts[crypto.randomInt(0, 3)];
  }

  if (rps.pendingChoices[p0.userId] && rps.pendingChoices[p1.userId]) {
    const c0 = rps.pendingChoices[p0.userId];
    const c1 = rps.pendingChoices[p1.userId];
    const outcome = rpsWinner(c0, c1);
    let roundWinnerId: string | null = null;
    if (outcome === 1) {
      p0.score += 1;
      roundWinnerId = p0.userId;
    } else if (outcome === 2) {
      p1.score += 1;
      roundWinnerId = p1.userId;
    }
    rps.lastReveal = {
      choices: { [p0.userId]: c0, [p1.userId]: c1 },
      roundWinnerId,
    };
    rps.pendingChoices = {};
    rps.round += 1;

    const targetWins = Math.ceil(rps.bestOf / 2);
    if (p0.score >= targetWins || p1.score >= targetWins) {
      const winnerId = p0.score > p1.score ? p0.userId : p1.userId;
      rps.winnerId = winnerId;
      finalizeMatch(room, winnerId);
      return room;
    }
  }

  emitRoomUpdate(room);
  return room;
}

function handleMemoryAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const mem = room.memory;
  if (!mem || mem.winnerId) return { error: 'GAME_ENDED' };
  if (action !== 'flip') return { error: 'INVALID_ACTION' };

  const activePlayers = room.participants;
  const currentPlayer = activePlayers[mem.turnIndex % activePlayers.length];
  if (!currentPlayer || currentPlayer.userId !== userId) return { error: 'NOT_YOUR_TURN' };

  const index = Number(payload.index);
  if (!Number.isInteger(index) || index < 0 || index >= mem.cards.length) return { error: 'INVALID_CARD' };
  if (mem.matchedIndices.includes(index) || mem.flippedIndices.includes(index)) {
    return { error: 'CARD_ALREADY_OPEN' };
  }

  // If 2 cards were already flipped and didn't match, close them first on next click
  if (mem.flippedIndices.length >= 2) {
    mem.flippedIndices = [];
  }

  mem.flippedIndices.push(index);
  if (mem.flippedIndices.length === 2) {
    mem.moves += 1;
    const [a, b] = mem.flippedIndices;
    if (mem.cards[a] === mem.cards[b]) {
      mem.matchedIndices.push(a, b);
      mem.flippedIndices = [];
      currentPlayer.score += 10;

      if (mem.matchedIndices.length === mem.cards.length) {
        const sorted = [...activePlayers].sort((x, y) => y.score - x.score);
        mem.winnerId = sorted[0]?.userId || userId;
        finalizeMatch(room, mem.winnerId);
        return room;
      }
    } else {
      // Reveal briefly, then advance turn after 850ms
      const snapshotFlipped = [...mem.flippedIndices];
      emitRoomUpdate(room);
      setTimeout(() => {
        if (
          room.memory &&
          room.memory.flippedIndices.length === 2 &&
          room.memory.flippedIndices[0] === snapshotFlipped[0] &&
          room.memory.flippedIndices[1] === snapshotFlipped[1]
        ) {
          room.memory.flippedIndices = [];
          room.memory.turnIndex = (room.memory.turnIndex + 1) % room.participants.length;
          emitRoomUpdate(room);
          scheduleBotIfNeeded(room);
        }
      }, 850);
      return room;
    }
  }

  emitRoomUpdate(room);
  return room;
}

function handleArabicAction(
  room: InternalRoom,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
): InternalRoom | { error: string } {
  const ar = room.arabic;
  if (!ar || ar.winnerId) return { error: 'GAME_ENDED' };
  const player = room.participants.find((p) => p.userId === userId);
  if (!player) return { error: 'NOT_PLAYER' };

  if (action === 'answer') {
    const current = ar.questions[ar.currentIndex];
    if (!current) return { error: 'NO_QUESTION' };
    if (ar.revealedCorrectIndex !== null) return { error: 'QUESTION_CLOSED' };
    if (room.timed && ar.questionEndsAt > 0 && Date.now() > ar.questionEndsAt + 800) return { error: 'TIME_UP' };

    const scoreKey = `${userId}:${current.id}`;
    if (ar.answeredBy[userId] || ar.scoredQuestionKeys.has(scoreKey)) {
      return { error: 'ALREADY_ANSWERED' };
    }

    const optionIndex = Number(payload.optionIndex);
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= current.options.length) {
      return { error: 'INVALID_OPTION' };
    }

    ar.scoredQuestionKeys.add(scoreKey);
    const isCorrect = optionIndex === current.correctIndex;
    const pointsEarned = isCorrect ? ar.pointsPerCorrect : 0;

    ar.answeredBy[userId] = { optionIndex, isCorrect, pointsEarned };
    if (isCorrect) {
      player.score += pointsEarned;
      ar.correctCounts[userId] = (ar.correctCounts[userId] || 0) + 1;
    }

    if (Object.keys(ar.answeredBy).length >= room.participants.length) {
      if (ar.timer) clearTimeout(ar.timer);
      ar.revealedCorrectIndex = current.correctIndex;
      ar.explanationAr = current.explanationAr;
      emitRoomUpdate(room);
      ar.timer = setTimeout(() => {
        advanceArabicQuestion(room);
      }, 2200);
      return room;
    }

    emitRoomUpdate(room);
    return room;
  }

  if (action === 'next_question') {
    if (userId !== room.hostId) return { error: 'NOT_HOST' };
    advanceArabicQuestion(room);
    return room;
  }

  return { error: 'INVALID_ACTION' };
}

// ---------- BOT AI AUTOMATION ----------

function scheduleBotIfNeeded(room: InternalRoom) {
  if (room.status !== 'playing') return;

  if (room.gameType === 'ludo' && room.ludo && !room.ludo.winnerId) {
    const active = room.participants.slice(0, 4);
    const current = active[room.ludo.turnIndex];
    if (current?.isBot) {
      setTimeout(() => {
        if (room.status !== 'playing' || !room.ludo) return;
        const curr = room.participants.slice(0, 4)[room.ludo.turnIndex];
        if (!curr || curr.userId !== current.userId) return;
        if (!room.ludo.hasRolled) {
          handleLudoAction(room, curr.userId, 'roll', {});
          if (room.ludo && room.ludo.hasRolled && room.ludo.diceValue !== null) {
            const legal = ludoLegalTokenIds(room.ludo.tokens[curr.userId], room.ludo.diceValue);
            if (legal.length > 0) {
              setTimeout(() => {
                if (!room.ludo || room.status !== 'playing') return;
                const tokens = room.ludo.tokens[curr.userId];
                // Prefer furthest token or entering board
                const best = legal.sort((a, b) => {
                  const pa = tokens.find((t) => t.id === a)?.progress ?? -1;
                  const pb = tokens.find((t) => t.id === b)?.progress ?? -1;
                  return pb - pa;
                })[0];
                handleLudoAction(room, curr.userId, 'move', { tokenId: best });
              }, 550);
            }
          }
        }
      }, 650);
    }
  }

  if (room.gameType === 'xo' && room.xo && !room.xo.winnerId && !room.xo.isDraw) {
    const xo = room.xo;
    const expectedId = xo.players[xo.turnSymbol];
    const bot = room.participants.find((p) => p.userId === expectedId && p.isBot);
    if (bot) {
      setTimeout(() => {
        if (room.status !== 'playing' || !room.xo) return;
        const empty = room.xo.board
          .map((v, i) => (v === null ? i : -1))
          .filter((i) => i !== -1);
        if (empty.length === 0) return;

        // Smart bot: win if possible, block opponent if needed, else center or random
        const botSym = room.xo.turnSymbol;
        const oppSym = botSym === 'X' ? 'O' : 'X';
        let chosen = -1;
        for (const idx of empty) {
          const test = [...room.xo.board];
          test[idx] = botSym;
          if (checkXOWinner(test, room.xo.size)) {
            chosen = idx;
            break;
          }
        }
        if (chosen === -1) {
          for (const idx of empty) {
            const test = [...room.xo.board];
            test[idx] = oppSym;
            if (checkXOWinner(test, room.xo.size)) {
              chosen = idx;
              break;
            }
          }
        }
        if (chosen === -1) {
          const center = room.xo.size === 3 ? 4 : 5;
          chosen = empty.includes(center) ? center : empty[crypto.randomInt(0, empty.length)];
        }
        handleXOAction(room, bot.userId, 'place', { index: chosen });
      }, 550);
    }
  }

  if (room.gameType === 'mafia' && room.mafia && room.mafia.phase !== 'finished') {
    const m = room.mafia;
    if (m.phase === 'night_mafia') {
      const aliveMafiaBots = m.aliveIds.filter(
        (id) => m.roles[id] === 'mafia' && room.participants.find((p) => p.userId === id)?.isBot,
      );
      const anyHumanMafia = m.aliveIds.some(
        (id) => m.roles[id] === 'mafia' && !room.participants.find((p) => p.userId === id)?.isBot,
      );
      if (!anyHumanMafia && aliveMafiaBots.length > 0) {
        setTimeout(() => {
          if (!room.mafia || room.mafia.phase !== 'night_mafia') return;
          const targets = room.mafia.aliveIds.filter((id) => room.mafia!.roles[id] !== 'mafia');
          if (targets.length > 0) {
            handleMafiaAction(room, aliveMafiaBots[0], 'night_pick', {
              targetId: targets[crypto.randomInt(0, targets.length)],
            });
          }
        }, 900);
      }
    } else if (m.phase === 'night_doctor') {
      const docId = m.aliveIds.find((id) => m.roles[id] === 'doctor');
      const docIsBot = docId && room.participants.find((p) => p.userId === docId)?.isBot;
      if (docId && docIsBot) {
        setTimeout(() => {
          if (!room.mafia || room.mafia.phase !== 'night_doctor') return;
          const t = room.mafia.aliveIds[crypto.randomInt(0, room.mafia.aliveIds.length)];
          handleMafiaAction(room, docId, 'night_pick', { targetId: t });
        }, 900);
      }
    } else if (m.phase === 'night_detective') {
      const detId = m.aliveIds.find((id) => m.roles[id] === 'detective');
      const detIsBot = detId && room.participants.find((p) => p.userId === detId)?.isBot;
      if (detId && detIsBot) {
        setTimeout(() => {
          if (!room.mafia || room.mafia.phase !== 'night_detective') return;
          const others = room.mafia.aliveIds.filter((id) => id !== detId);
          const t = others[crypto.randomInt(0, others.length)] || detId;
          handleMafiaAction(room, detId, 'night_pick', { targetId: t });
        }, 900);
      }
    } else if (m.phase === 'day_vote') {
      const unvotedBots = m.aliveIds.filter(
        (id) => !m.votes[id] && room.participants.find((p) => p.userId === id)?.isBot,
      );
      if (unvotedBots.length > 0) {
        setTimeout(() => {
          if (!room.mafia || room.mafia.phase !== 'day_vote') return;
          for (const botId of unvotedBots) {
            if (room.mafia.phase !== 'day_vote') break;
            const choices = room.mafia.aliveIds.filter((id) => id !== botId);
            const target = choices[crypto.randomInt(0, choices.length)] || 'skip';
            handleMafiaAction(room, botId, 'vote', { targetId: target });
          }
        }, 1000);
      }
    }
  }

  if (room.gameType === 'quiz' && room.quiz && !room.quiz.winnerId) {
    const bots = room.participants.filter((p) => p.isBot && !room.quiz!.answeredBy[p.userId]);
    if (bots.length > 0) {
      setTimeout(() => {
        if (!room.quiz || room.status !== 'playing') return;
        for (const b of bots) {
          if (!room.quiz.answeredBy[b.userId]) {
            const correct = room.quiz.questions[room.quiz.currentIndex]?.correctIndex ?? 0;
            const guess = crypto.randomInt(0, 10) < 7 ? correct : crypto.randomInt(0, 4);
            handleQuizAction(room, b.userId, 'answer', { optionIndex: guess });
          }
        }
      }, 1200);
    }
  }

  if (room.gameType === 'memory' && room.memory && !room.memory.winnerId) {
    const active = room.participants;
    const curr = active[room.memory.turnIndex % active.length];
    if (curr?.isBot) {
      setTimeout(() => {
        if (!room.memory || room.status !== 'playing') return;
        const available = room.memory.cards
          .map((_, idx) => idx)
          .filter(
            (idx) =>
              !room.memory!.matchedIndices.includes(idx) &&
              !room.memory!.flippedIndices.includes(idx),
          );
        if (available.length >= 2) {
          const c1 = available[crypto.randomInt(0, available.length)];
          handleMemoryAction(room, curr.userId, 'flip', { index: c1 });
          setTimeout(() => {
            if (!room.memory || room.status !== 'playing') return;
            const avail2 = room.memory.cards
              .map((_, idx) => idx)
              .filter(
                (idx) =>
                  !room.memory!.matchedIndices.includes(idx) &&
                  !room.memory!.flippedIndices.includes(idx),
              );
            if (avail2.length > 0) {
              const c2 = avail2[crypto.randomInt(0, avail2.length)];
              handleMemoryAction(room, curr.userId, 'flip', { index: c2 });
            }
          }, 450);
        }
      }, 650);
    }
  }

  if (isArabicGameId(room.gameType) && room.arabic && !room.arabic.winnerId) {
    const ar = room.arabic;
    const bots = room.participants.filter((p) => p.isBot && !ar.answeredBy[p.userId]);
    if (bots.length > 0) {
      const qIdx = ar.currentIndex;
      setTimeout(() => {
        if (!room.arabic || room.status !== 'playing' || room.arabic.currentIndex !== qIdx) return;
        const currQ = room.arabic.questions[qIdx];
        if (!currQ || room.arabic.revealedCorrectIndex !== null) return;
        const accuracyThreshold =
          room.arabic.difficulty === 'beginner' ? 5 : room.arabic.difficulty === 'intermediate' ? 7 : 8;
        for (const b of bots) {
          if (!room.arabic.answeredBy[b.userId]) {
            const pickCorrect = crypto.randomInt(0, 10) < accuracyThreshold;
            const guess = pickCorrect
              ? currQ.correctIndex
              : crypto.randomInt(0, currQ.options.length);
            handleArabicAction(room, b.userId, 'answer', { optionIndex: guess });
          }
        }
      }, 1500);
    }
  }
}

export function toRoomPublicView(room: InternalRoom, viewerId: string): RoomPublicView {
  const viewer = viewerId ? getUserById(viewerId) : undefined;
  const blockedSet = new Set(viewer?.blockedIds || []);

  let gameState: RoomPublicView['gameState'] = null;
  if (room.status !== 'waiting') {
    if (room.gameType === 'ludo' && room.ludo) {
      gameState = room.ludo;
    } else if (room.gameType === 'xo' && room.xo) {
      gameState = room.xo;
    } else if (room.gameType === 'mafia' && room.mafia) {
      const m = room.mafia;
      const myRole = m.roles[viewerId];
      gameState = {
        phase: m.phase,
        round: m.round,
        aliveIds: m.aliveIds,
        eliminated: m.eliminated,
        votes: m.votes,
        myRole: m.phase === 'finished' ? myRole : myRole,
        mafiaTeamIds:
          myRole === 'mafia' || m.phase === 'finished'
            ? Object.keys(m.roles).filter((id) => m.roles[id] === 'mafia')
            : undefined,
        detectiveResult: m.detectiveResults[viewerId] || null,
        lastEventAr: m.lastEventAr,
        lastEventEn: m.lastEventEn,
        winnerTeam: m.winnerTeam,
        actedThisPhase: m.actedThisPhase,
      };
    } else if (room.gameType === 'word_guess' && room.wordGuess) {
      const wg = room.wordGuess;
      gameState = {
        lang: wg.lang,
        wordLength: wg.secretWord.length,
        maxAttempts: wg.maxAttempts,
        attemptsByPlayer: wg.attemptsByPlayer,
        solvedBy: wg.solvedBy,
        winnerId: wg.winnerId,
        revealedWord: room.status === 'finished' ? wg.secretWord : undefined,
      };
    } else if (room.gameType === 'draw_guess' && room.drawGuess) {
      const dg = room.drawGuess;
      const word = room.lang === 'ar' ? dg.secretWordObj.ar : dg.secretWordObj.en;
      const showWord = viewerId === dg.drawerId || dg.roundEnded || room.status === 'finished';
      gameState = {
        round: dg.round,
        maxRounds: dg.maxRounds,
        drawerId: dg.drawerId,
        wordHint: Array.from(word).map((c) => (c === ' ' ? ' ' : '_')).join(' '),
        secretWord: showWord ? word : undefined,
        wordLength: Array.from(word).length,
        guessedIds: dg.guessedIds,
        strokes: dg.strokes,
        roundEnded: dg.roundEnded,
        winnerId: dg.winnerId,
      };
    } else if (room.gameType === 'quiz' && room.quiz) {
      const qz = room.quiz;
      const q = qz.questions[qz.currentIndex];
      gameState = {
        currentQuestion: q
          ? {
              index: qz.currentIndex,
              total: qz.questions.length,
              categoryAr: q.categoryAr,
              categoryEn: q.categoryEn,
              questionAr: q.questionAr,
              questionEn: q.questionEn,
              optionsAr: q.optionsAr,
              optionsEn: q.optionsEn,
            }
          : null,
        answeredBy: qz.answeredBy,
        revealedCorrectIndex: qz.revealedCorrectIndex,
        winnerId: qz.winnerId,
      };
    } else if (room.gameType === 'rps' && room.rps) {
      gameState = {
        round: room.rps.round,
        bestOf: room.rps.bestOf,
        committedIds: Object.keys(room.rps.pendingChoices),
        lastReveal: room.rps.lastReveal,
        winnerId: room.rps.winnerId,
      };
    } else if (room.gameType === 'memory' && room.memory) {
      const mem = room.memory;
      const revealedValues: Record<number, string> = {};
      for (const idx of mem.matchedIndices) revealedValues[idx] = mem.cards[idx];
      for (const idx of mem.flippedIndices) revealedValues[idx] = mem.cards[idx];
      gameState = {
        gridSize: mem.gridSize,
        revealedValues,
        matchedIndices: mem.matchedIndices,
        flippedIndices: mem.flippedIndices,
        turnIndex: mem.turnIndex,
        moves: mem.moves,
        winnerId: mem.winnerId,
      };
    } else if (isArabicGameId(room.gameType) && room.arabic) {
      const ar = room.arabic;
      const q = ar.questions[ar.currentIndex];
      const standings = [...room.participants]
        .map((p) => ({
          userId: p.userId,
          displayName: p.displayName,
          avatarId: p.avatarId,
          score: p.score,
          correctCount: ar.correctCounts[p.userId] || 0,
        }))
        .sort((a, b) => b.score - a.score);
      gameState = {
        gameType: ar.gameType,
        difficulty: ar.difficulty,
        pointsPerCorrect: ar.pointsPerCorrect,
        currentQuestion: q
          ? {
              id: q.id,
              index: ar.currentIndex,
              total: ar.questions.length,
              promptAr: q.promptAr,
              scrambledLetters: q.scrambledLetters,
              options: q.options,
              pointsValue: ar.pointsPerCorrect,
              timeLimitSec: ar.timeLimitSec,
            }
          : null,
        questionStartedAt: ar.questionStartedAt,
        questionEndsAt: ar.questionEndsAt,
        answeredBy: ar.answeredBy,
        revealedCorrectIndex: ar.revealedCorrectIndex,
        explanationAr: ar.explanationAr,
        standings,
        winnerId: ar.winnerId,
      };
    } else if (isArabicV2GameId(room.gameType) && room.arabicV2) {
      gameState = toArabicV2PublicState(room, viewerId);
    }
  }

  return {
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    difficulty: room.difficulty,
    timed: room.timed,
    isPrivate: room.isPrivate,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    status: room.status,
    participants: room.participants,
    mutedChatUserIds: room.mutedChatUserIds,
    chat: room.chat.filter((m) => !blockedSet.has(m.userId)),
    voiceStage: {
      phase2NoteAr: 'منصة الصوت التفاعلية نشطة · اجلس على مقعد للتحكم بالمايكروفون',
      phase2NoteEn: 'Interactive Voice Seats active · Take a seat to toggle your mic',
      seatedSpeakers: room.seatedSpeakers,
      seats: room.voiceSeats,
    },
    gameState,
    rewardSummary: room.rewardSummary,
    warId: room.warId || null,
    tournamentId: room.tournamentId || null,
    tournamentMatchId: room.tournamentMatchId || null,
    createdAt: room.createdAt,
  };
}

export function getOnlinePlayersDirectory(viewerId: string) {
  const viewer = getUserById(viewerId);
  if (!viewer) return [];
  const seen = new Set<string>();
  const result = [];
  for (const r of rooms.values()) {
    for (const p of r.participants) {
      if (p.isBot || p.userId === viewerId || seen.has(p.userId)) continue;
      const u = getUserById(p.userId);
      if (u && !viewer.blockedIds.includes(u.id)) {
        seen.add(u.id);
        result.push(toPublicUser(u, viewerId));
      }
    }
  }
  return result;
}
