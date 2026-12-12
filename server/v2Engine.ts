import crypto from 'crypto';
import type {
  ArabicV2GameId,
  ArabicV2GameState,
  ArabicV2StagePublic,
  DifficultyLevel,
  GameId,
  RoomParticipant,
} from '../shared/types';
import { DIFFICULTY_CONFIGS } from './arabicQuestionBank';
import {
  ARABIC_V2_BANK,
  isArabicV2GameId,
  type ArabicV2StageEntry,
} from './arabicV2Bank';
import { GAMES_CATALOG } from './gameData';
import { getCustomQuestionsForGame } from './store';

export interface InternalArabicV2Stage extends ArabicV2StageEntry {
  shuffledRightWords?: string[];
  shuffledEvents?: string[];
  shuffledCardSymbols?: string[];
  sortedNumbers?: number[];
}

export interface InternalArabicV2Data {
  gameType: ArabicV2GameId;
  difficulty: DifficultyLevel;
  pointsPerCorrect: number;
  timed: boolean;
  timeLimitSec: number;
  howToPlayAr: string;
  howToPlayEn: string;
  stages: InternalArabicV2Stage[];
  currentIndex: number;
  stageStartedAt: number;
  stageEndsAt: number;
  answeredBy: ArabicV2GameState['answeredBy'];
  scoredStageKeys: Set<string>;
  solvedCounts: Record<string, number>;
  revealedAnswerAr: string | null;
  explanationAr: string | null;
  winnerId: string | null;
  // Per-stage interactive state per user
  mazePosByUser: Record<string, { x: number; y: number }>;
  numberProgressByUser: Record<string, number[]>;
  jigsawTilesByUser: Record<string, number[]>;
  wordLinkSolvedByUser: Record<string, number[]>;
  cardFlippedByUser: Record<string, number[]>;
  cardMatchedByUser: Record<string, number[]>;
  wordGridFoundByUser: Record<string, string[]>;
  millionaireEliminatedByUser: Record<string, number[]>;
  millionaireUsedLifelinesByUser: Record<string, string[]>;
  millionairePollByUser: Record<string, number[]>;
  timer?: ReturnType<typeof setTimeout>;
}

export interface V2RoomContext {
  id: string;
  status: 'waiting' | 'playing' | 'finished';
  gameType: GameId;
  difficulty: DifficultyLevel;
  timed: boolean;
  hostId: string;
  participants: RoomParticipant[];
  arabicV2?: InternalArabicV2Data;
}

export interface V2EngineCallbacks {
  emitRoomUpdate: () => void;
  finalizeMatch: (winnerId: string | null) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeArabicText(s: string): string {
  return s
    .trim()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآ]/g, 'ا')
    .replace(/\s+/g, ' ');
}

function prepareStage(
  gameType: ArabicV2GameId,
  entry: ArabicV2StageEntry,
  participants: RoomParticipant[],
): InternalArabicV2Stage {
  const stage: InternalArabicV2Stage = { ...entry };
  if (stage.mode === 'choice' || stage.mode === 'millionaire') {
    if (stage.options && typeof stage.correctIndex === 'number') {
      const tagged = stage.options.map((text, idx) => ({
        text,
        isCorrect: idx === stage.correctIndex,
      }));
      const mixed = shuffle(tagged);
      stage.options = mixed.map((m) => m.text);
      stage.correctIndex = mixed.findIndex((m) => m.isCorrect);
    }
  } else if (stage.mode === 'word_link' && stage.wordLink) {
    stage.shuffledRightWords = shuffle(stage.wordLink.pairs.map((p) => p.right));
  } else if (stage.mode === 'order_events' && stage.orderEvents) {
    let mixed = shuffle(stage.orderEvents.chronological);
    if (mixed.every((v, idx) => v === stage.orderEvents!.chronological[idx]) && mixed.length > 1) {
      mixed = [mixed[1], mixed[0], ...mixed.slice(2)];
    }
    stage.shuffledEvents = mixed;
  } else if (stage.mode === 'card_match' && stage.cardMatch) {
    stage.shuffledCardSymbols = shuffle([...stage.cardMatch.symbols, ...stage.cardMatch.symbols]);
  } else if (stage.mode === 'number_order' && stage.numberOrder) {
    stage.sortedNumbers = [...stage.numberOrder.numbers].sort((a, b) =>
      stage.numberOrder!.direction === 'asc' ? a - b : b - a,
    );
  }
  void gameType;
  void participants;
  return stage;
}

function resetPerStageUserMaps(
  v2: InternalArabicV2Data,
  stage: InternalArabicV2Stage,
  participants: RoomParticipant[],
) {
  v2.answeredBy = {};
  v2.revealedAnswerAr = null;
  v2.explanationAr = null;
  v2.mazePosByUser = {};
  v2.numberProgressByUser = {};
  v2.jigsawTilesByUser = {};
  v2.wordLinkSolvedByUser = {};
  v2.cardFlippedByUser = {};
  v2.cardMatchedByUser = {};
  v2.wordGridFoundByUser = {};
  v2.millionaireEliminatedByUser = {};
  v2.millionairePollByUser = {};

  let baseJigsawTiles: number[] | null = null;
  if (stage.mode === 'jigsaw' && stage.jigsaw) {
    const count = stage.jigsaw.gridSize * stage.jigsaw.gridSize;
    baseJigsawTiles = shuffle(Array.from({ length: count }, (_, i) => i));
    if (baseJigsawTiles.every((v, i) => v === i) && count >= 2) {
      [baseJigsawTiles[0], baseJigsawTiles[1]] = [baseJigsawTiles[1], baseJigsawTiles[0]];
    }
  }

  for (const p of participants) {
    if (stage.mode === 'maze' && stage.maze) {
      v2.mazePosByUser[p.userId] = { ...stage.maze.start };
    }
    if (stage.mode === 'number_order') {
      v2.numberProgressByUser[p.userId] = [];
    }
    if (stage.mode === 'jigsaw' && baseJigsawTiles) {
      v2.jigsawTilesByUser[p.userId] = [...baseJigsawTiles];
    }
    if (stage.mode === 'word_link') {
      v2.wordLinkSolvedByUser[p.userId] = [];
    }
    if (stage.mode === 'card_match') {
      v2.cardFlippedByUser[p.userId] = [];
      v2.cardMatchedByUser[p.userId] = [];
    }
    if (stage.mode === 'word_grid') {
      v2.wordGridFoundByUser[p.userId] = [];
    }
    if (stage.mode === 'millionaire') {
      v2.millionaireEliminatedByUser[p.userId] = [];
    }
  }
}

function getRevealText(stage: InternalArabicV2Stage): string {
  if ((stage.mode === 'choice' || stage.mode === 'millionaire') && stage.options && typeof stage.correctIndex === 'number') {
    return stage.options[stage.correctIndex] || '';
  }
  if (stage.mode === 'escape_lock' && stage.escapeLock) return stage.escapeLock.code;
  if (stage.mode === 'crossword' && stage.answerText) return stage.answerText;
  if (stage.mode === 'cipher' && stage.cipher) return stage.cipher.answer;
  if (stage.mode === 'word_search' && stage.wordSearch) return stage.wordSearch.targetWord;
  if (stage.mode === 'order_events' && stage.orderEvents) return stage.orderEvents.chronological.join(' ← ');
  if (stage.mode === 'number_order' && stage.sortedNumbers) return stage.sortedNumbers.join(' ، ');
  if (stage.mode === 'word_grid' && stage.validWords) return stage.validWords.slice(0, 4).join('، ');
  return stage.explanationAr;
}

export function clearArabicV2Timer(room: V2RoomContext) {
  if (room.arabicV2?.timer) {
    clearTimeout(room.arabicV2.timer);
    room.arabicV2.timer = undefined;
  }
}

function scheduleStageTimer(room: V2RoomContext, callbacks: V2EngineCallbacks) {
  const v2 = room.arabicV2;
  if (!v2 || !v2.timed || room.status !== 'playing') return;
  clearArabicV2Timer(room);

  const ms = Math.max(1000, v2.stageEndsAt - Date.now());
  v2.timer = setTimeout(() => {
    if (!room.arabicV2 || room.status !== 'playing') return;
    const stage = room.arabicV2.stages[room.arabicV2.currentIndex];
    if (stage && room.arabicV2.revealedAnswerAr === null) {
      room.arabicV2.revealedAnswerAr = getRevealText(stage);
      room.arabicV2.explanationAr = stage.explanationAr;
      callbacks.emitRoomUpdate();
      room.arabicV2.timer = setTimeout(() => {
        advanceArabicV2Stage(room, callbacks);
      }, 2200);
    }
  }, ms);
}

function advanceArabicV2Stage(room: V2RoomContext, callbacks: V2EngineCallbacks) {
  const v2 = room.arabicV2;
  if (!v2 || room.status !== 'playing') return;
  clearArabicV2Timer(room);

  if (v2.currentIndex + 1 >= v2.stages.length) {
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
    v2.winnerId = winnerId;
    callbacks.finalizeMatch(winnerId);
    return;
  }

  v2.currentIndex += 1;
  const nextStage = v2.stages[v2.currentIndex];
  resetPerStageUserMaps(v2, nextStage, room.participants);
  v2.stageStartedAt = Date.now();
  v2.stageEndsAt = v2.timed ? v2.stageStartedAt + v2.timeLimitSec * 1000 : 0;

  callbacks.emitRoomUpdate();
  scheduleStageTimer(room, callbacks);
  scheduleArabicV2Bot(room, callbacks);
}

function getStageTimeLimit(stage: ArabicV2StageEntry, baseSec: number): number {
  if (stage.mode === 'choice' || stage.mode === 'millionaire' || stage.mode === 'spot_diff') {
    return baseSec + 6;
  }
  return baseSec + 25; // Extra interactive time for puzzle, maze, jigsaw, word grid, etc.
}

export function initArabicV2Game(
  room: V2RoomContext,
  gameType: ArabicV2GameId,
  difficulty: DifficultyLevel,
  timed: boolean,
  callbacks: V2EngineCallbacks,
) {
  clearArabicV2Timer(room);
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  const meta = GAMES_CATALOG.find((g) => g.id === gameType);

  const builtInBank = ARABIC_V2_BANK[gameType][difficulty] || [];
  const customEntries: ArabicV2StageEntry[] = getCustomQuestionsForGame(gameType, difficulty).map((cq) => ({
    id: cq.id,
    mode: gameType === 'ar2_million_questions' ? 'millionaire' : 'choice',
    promptAr: cq.promptAr,
    options: cq.options,
    correctIndex: cq.correctIndex,
    explanationAr: cq.explanationAr,
  }));

  const combined = [...customEntries, ...builtInBank];
  const maxStages = gameType === 'ar2_million_questions' ? Math.min(5, combined.length) : Math.min(cfg.questionsCount, combined.length);
  const selectedRaw = gameType === 'ar2_million_questions' ? combined.slice(0, maxStages) : shuffle(combined).slice(0, maxStages);
  const stages = selectedRaw.map((entry) => prepareStage(gameType, entry, room.participants));

  const solvedCounts: Record<string, number> = {};
  room.participants.forEach((p) => {
    solvedCounts[p.userId] = 0;
  });

  const firstStage = stages[0];
  const timeLimitSec = getStageTimeLimit(firstStage, cfg.timeLimitSec);
  const now = Date.now();

  const v2: InternalArabicV2Data = {
    gameType,
    difficulty,
    pointsPerCorrect: cfg.pointsPerCorrect,
    timed,
    timeLimitSec,
    howToPlayAr: meta?.howToPlayAr || meta?.descAr || '',
    howToPlayEn: meta?.howToPlayEn || meta?.descEn || '',
    stages,
    currentIndex: 0,
    stageStartedAt: now,
    stageEndsAt: timed ? now + timeLimitSec * 1000 : 0,
    answeredBy: {},
    scoredStageKeys: new Set(),
    solvedCounts,
    revealedAnswerAr: null,
    explanationAr: null,
    winnerId: null,
    mazePosByUser: {},
    numberProgressByUser: {},
    jigsawTilesByUser: {},
    wordLinkSolvedByUser: {},
    cardFlippedByUser: {},
    cardMatchedByUser: {},
    wordGridFoundByUser: {},
    millionaireEliminatedByUser: {},
    millionaireUsedLifelinesByUser: {},
    millionairePollByUser: {},
  };

  resetPerStageUserMaps(v2, firstStage, room.participants);
  room.arabicV2 = v2;
  scheduleStageTimer(room, callbacks);
  scheduleArabicV2Bot(room, callbacks);
}

function awardStageSolve(
  room: V2RoomContext,
  v2: InternalArabicV2Data,
  stage: InternalArabicV2Stage,
  userId: string,
  pointsMultiplier: number,
  summaryAr: string,
  callbacks: V2EngineCallbacks,
) {
  const dedupeKey = `${v2.currentIndex}:${userId}`;
  if (v2.scoredStageKeys.has(dedupeKey)) return;
  v2.scoredStageKeys.add(dedupeKey);

  const earned = Math.max(5, Math.round(v2.pointsPerCorrect * pointsMultiplier));
  v2.answeredBy[userId] = {
    isCorrect: true,
    pointsEarned: earned,
    summaryAr,
  };
  v2.solvedCounts[userId] = (v2.solvedCounts[userId] || 0) + 1;
  const p = room.participants.find((x) => x.userId === userId);
  if (p) p.score += earned;

  checkStageCompletionOrEmit(room, v2, stage, callbacks);
}

function checkStageCompletionOrEmit(
  room: V2RoomContext,
  v2: InternalArabicV2Data,
  stage: InternalArabicV2Stage,
  callbacks: V2EngineCallbacks,
) {
  const allSolvedOrAnswered = Object.keys(v2.answeredBy).length >= room.participants.length;
  const someoneSolvedInteractive =
    stage.mode !== 'choice' &&
    stage.mode !== 'millionaire' &&
    Object.values(v2.answeredBy).some((a) => a.isCorrect);

  if (allSolvedOrAnswered || someoneSolvedInteractive) {
    v2.revealedAnswerAr = getRevealText(stage);
    v2.explanationAr = stage.explanationAr;
    clearArabicV2Timer(room);
    callbacks.emitRoomUpdate();
    v2.timer = setTimeout(() => {
      advanceArabicV2Stage(room, callbacks);
    }, 2000);
  } else {
    callbacks.emitRoomUpdate();
  }
}

export function handleArabicV2Action(
  room: V2RoomContext,
  userId: string,
  action: string,
  payload: Record<string, unknown>,
  callbacks: V2EngineCallbacks,
): { error?: string } {
  const v2 = room.arabicV2;
  if (!v2 || v2.winnerId) return { error: 'GAME_ENDED' };
  const stage = v2.stages[v2.currentIndex];
  if (!stage) return { error: 'NO_STAGE' };
  if (!room.participants.some((p) => p.userId === userId)) return { error: 'NOT_IN_ROOM' };

  if (action === 'next_stage') {
    if (userId !== room.hostId) return { error: 'NOT_HOST' };
    advanceArabicV2Stage(room, callbacks);
    return {};
  }

  if (action === 'skip_stage') {
    if (v2.answeredBy[userId] || v2.revealedAnswerAr !== null) return { error: 'ALREADY_ANSWERED' };
    v2.answeredBy[userId] = { isCorrect: false, pointsEarned: 0, summaryAr: 'تم التخطي' };
    checkStageCompletionOrEmit(room, v2, stage, callbacks);
    return {};
  }

  if (v2.revealedAnswerAr !== null || v2.answeredBy[userId]) {
    return { error: 'ALREADY_ANSWERED' };
  }

  // 1. Standard Choice & Millionaire
  if ((stage.mode === 'choice' || stage.mode === 'millionaire') && action === 'answer') {
    const optionIndex = Number(payload.optionIndex);
    if (!stage.options || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= stage.options.length) {
      return { error: 'INVALID_OPTION' };
    }
    const isCorrect = optionIndex === stage.correctIndex;
    const dedupeKey = `${v2.currentIndex}:${userId}`;
    if (v2.scoredStageKeys.has(dedupeKey)) return { error: 'ALREADY_SCORED' };
    v2.scoredStageKeys.add(dedupeKey);

    const pointsEarned = isCorrect ? v2.pointsPerCorrect : 0;
    v2.answeredBy[userId] = { isCorrect, pointsEarned };
    if (isCorrect) {
      v2.solvedCounts[userId] = (v2.solvedCounts[userId] || 0) + 1;
      const p = room.participants.find((x) => x.userId === userId);
      if (p) p.score += pointsEarned;
    }
    checkStageCompletionOrEmit(room, v2, stage, callbacks);
    return {};
  }

  if (stage.mode === 'millionaire' && action === 'lifeline') {
    const kind = String(payload.type || '');
    const used = v2.millionaireUsedLifelinesByUser[userId] || [];
    if (!['50_50', 'audience', 'skip'].includes(kind)) return { error: 'INVALID_LIFELINE' };
    if (used.includes(kind)) return { error: 'LIFELINE_ALREADY_USED' };
    used.push(kind);
    v2.millionaireUsedLifelinesByUser[userId] = used;

    if (kind === '50_50' && stage.options) {
      const wrong = stage.options
        .map((_, idx) => idx)
        .filter((idx) => idx !== stage.correctIndex);
      v2.millionaireEliminatedByUser[userId] = shuffle(wrong).slice(0, 2);
      callbacks.emitRoomUpdate();
      return {};
    }
    if (kind === 'audience' && stage.options) {
      const poll = stage.options.map((_, idx) =>
        idx === stage.correctIndex ? crypto.randomInt(55, 74) : crypto.randomInt(5, 16),
      );
      const sum = poll.reduce((a, b) => a + b, 0);
      const normalized = poll.map((v) => Math.round((v / sum) * 100));
      v2.millionairePollByUser[userId] = normalized;
      callbacks.emitRoomUpdate();
      return {};
    }
    if (kind === 'skip') {
      awardStageSolve(room, v2, stage, userId, 0.5, 'تخطي باستخدام وسيلة مساعدة', callbacks);
      return {};
    }
  }

  // 2. Word Grid
  if (stage.mode === 'word_grid' && action === 'submit_word') {
    const raw = normalizeArabicText(String(payload.word || ''));
    if (raw.length < 2) return { error: 'WORD_TOO_SHORT' };
    const found = v2.wordGridFoundByUser[userId] || [];
    if (found.some((w) => normalizeArabicText(w) === raw)) return { error: 'WORD_ALREADY_FOUND' };
    const valid = (stage.validWords || []).some((w) => normalizeArabicText(w) === raw);
    if (!valid) return { error: 'INVALID_GRID_WORD' };

    found.push(raw);
    v2.wordGridFoundByUser[userId] = found;
    if (found.length >= (stage.targetCount || 2)) {
      awardStageSolve(room, v2, stage, userId, 1, `كوّن ${found.length} كلمات صحيحة`, callbacks);
    } else {
      callbacks.emitRoomUpdate();
    }
    return {};
  }

  // 3. Escape Room Lock
  if (stage.mode === 'escape_lock' && action === 'submit_code' && stage.escapeLock) {
    const attempt = normalizeArabicText(String(payload.code || ''));
    const target = normalizeArabicText(stage.escapeLock.code);
    if (attempt !== target) {
      return { error: 'WRONG_CODE_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, 'تم فتح القفل بنجاح!', callbacks);
    return {};
  }

  // 4. Crossword
  if (stage.mode === 'crossword' && action === 'submit_word' && stage.answerText) {
    const attempt = normalizeArabicText(String(payload.word || ''));
    const target = normalizeArabicText(stage.answerText);
    if (attempt !== target) {
      return { error: 'WRONG_CROSSWORD_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, `إجابة صحيحة: ${stage.answerText}`, callbacks);
    return {};
  }

  // 5. Cipher
  if (stage.mode === 'cipher' && action === 'submit_cipher' && stage.cipher) {
    const attempt = normalizeArabicText(String(payload.text || ''));
    const target = normalizeArabicText(stage.cipher.answer);
    if (attempt !== target) {
      return { error: 'WRONG_CIPHER_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, `تم فك الشفرة: ${stage.cipher.answer}`, callbacks);
    return {};
  }

  // 6. Spot the Difference
  if (stage.mode === 'spot_diff' && action === 'pick_cell' && stage.spotDiff) {
    const idx = Number(payload.index);
    if (!Number.isInteger(idx) || idx < 0 || idx >= stage.spotDiff.leftCells.length) {
      return { error: 'INVALID_CELL' };
    }
    if (idx !== stage.spotDiff.diffIndex) {
      return { error: 'WRONG_CELL_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, 'اكتشفت الاختلاف بدقة!', callbacks);
    return {};
  }

  // 7. Number Order
  if (stage.mode === 'number_order' && action === 'tap_number' && stage.sortedNumbers) {
    const val = Number(payload.value);
    const prog = v2.numberProgressByUser[userId] || [];
    const expected = stage.sortedNumbers[prog.length];
    if (val !== expected) {
      v2.numberProgressByUser[userId] = [];
      callbacks.emitRoomUpdate();
      return { error: 'WRONG_NUMBER_ORDER_RESET' };
    }
    prog.push(val);
    v2.numberProgressByUser[userId] = prog;
    if (prog.length >= stage.sortedNumbers.length) {
      awardStageSolve(room, v2, stage, userId, 1, 'ترتيب مثالي للأرقام!', callbacks);
    } else {
      callbacks.emitRoomUpdate();
    }
    return {};
  }

  // 8. Word Search
  if (stage.mode === 'word_search' && action === 'submit_cells' && stage.wordSearch) {
    const rawCells = Array.isArray(payload.cells) ? (payload.cells as { r: number; c: number }[]) : [];
    const ws = stage.wordSearch;
    if (rawCells.length !== Array.from(ws.targetWord).length) {
      return { error: 'WRONG_SELECTION_TRY_AGAIN' };
    }
    const seen = new Set<string>();
    let spelled = '';
    for (let i = 0; i < rawCells.length; i++) {
      const r = Number(rawCells[i]?.r);
      const c = Number(rawCells[i]?.c);
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= ws.size || c < 0 || c >= ws.size) {
        return { error: 'INVALID_CELL' };
      }
      const key = `${r},${c}`;
      if (seen.has(key)) return { error: 'DUPLICATE_CELL' };
      seen.add(key);
      if (i > 0) {
        const pr = Number(rawCells[i - 1].r);
        const pc = Number(rawCells[i - 1].c);
        if (Math.abs(r - pr) > 1 || Math.abs(c - pc) > 1) {
          return { error: 'CELLS_NOT_CONNECTED' };
        }
      }
      spelled += ws.grid[r][c];
    }
    if (normalizeArabicText(spelled) !== normalizeArabicText(ws.targetWord)) {
      return { error: 'WRONG_WORD_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, `تم العثور على كلمة «${ws.targetWord}»`, callbacks);
    return {};
  }

  // 9. Jigsaw Mosaic
  if (stage.mode === 'jigsaw' && action === 'swap' && stage.jigsaw) {
    const from = Number(payload.from);
    const to = Number(payload.to);
    const tiles = v2.jigsawTilesByUser[userId];
    if (!tiles || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= tiles.length || to >= tiles.length) {
      return { error: 'INVALID_TILE' };
    }
    [tiles[from], tiles[to]] = [tiles[to], tiles[from]];
    if (tiles.every((v, idx) => v === idx)) {
      awardStageSolve(room, v2, stage, userId, 1, 'أكتملت اللوحة الهندسية!', callbacks);
    } else {
      callbacks.emitRoomUpdate();
    }
    return {};
  }

  // 10. Maze
  if (stage.mode === 'maze' && action === 'move' && stage.maze) {
    const dir = String(payload.dir || '');
    const pos = v2.mazePosByUser[userId] || { ...stage.maze.start };
    let nx = pos.x;
    let ny = pos.y;
    if (dir === 'up') ny -= 1;
    else if (dir === 'down') ny += 1;
    else if (dir === 'left') nx -= 1;
    else if (dir === 'right') nx += 1;
    else return { error: 'INVALID_DIRECTION' };

    if (nx < 0 || nx >= stage.maze.width || ny < 0 || ny >= stage.maze.height) {
      return { error: 'WALL_BLOCKED' };
    }
    if (stage.maze.grid[ny]?.[nx] !== 0) {
      return { error: 'WALL_BLOCKED' };
    }
    v2.mazePosByUser[userId] = { x: nx, y: ny };
    if (nx === stage.maze.goal.x && ny === stage.maze.goal.y) {
      awardStageSolve(room, v2, stage, userId, 1, 'وصلت إلى هدف المتاهة!', callbacks);
    } else {
      callbacks.emitRoomUpdate();
    }
    return {};
  }

  // 11. Word Link Pairs
  if (stage.mode === 'word_link' && action === 'link_pair' && stage.wordLink && stage.shuffledRightWords) {
    const leftIdx = Number(payload.leftIndex);
    const rightIdx = Number(payload.rightIndex);
    const pair = stage.wordLink.pairs[leftIdx];
    const rightWord = stage.shuffledRightWords[rightIdx];
    if (!pair || !rightWord) return { error: 'INVALID_PAIR' };

    const solved = v2.wordLinkSolvedByUser[userId] || [];
    if (solved.includes(leftIdx)) return {};

    if (pair.right !== rightWord) {
      return { error: 'PAIR_MISMATCH_TRY_AGAIN' };
    }
    solved.push(leftIdx);
    v2.wordLinkSolvedByUser[userId] = solved;
    if (solved.length >= stage.wordLink.pairs.length) {
      awardStageSolve(room, v2, stage, userId, 1, 'تم ربط جميع الأزواج بنجاح!', callbacks);
    } else {
      callbacks.emitRoomUpdate();
    }
    return {};
  }

  // 12. Order Events
  if (stage.mode === 'order_events' && action === 'submit_order' && stage.orderEvents) {
    const ordered = Array.isArray(payload.ordered) ? (payload.ordered as string[]) : [];
    const target = stage.orderEvents.chronological;
    if (ordered.length !== target.length || !ordered.every((v, idx) => v === target[idx])) {
      return { error: 'WRONG_TIMELINE_TRY_AGAIN' };
    }
    awardStageSolve(room, v2, stage, userId, 1, 'ترتيب زمني دقيق!', callbacks);
    return {};
  }

  // 13. Card Match
  if (stage.mode === 'card_match' && action === 'flip' && stage.shuffledCardSymbols) {
    const idx = Number(payload.index);
    const symbols = stage.shuffledCardSymbols;
    if (!Number.isInteger(idx) || idx < 0 || idx >= symbols.length) return { error: 'INVALID_CARD' };
    const matched = v2.cardMatchedByUser[userId] || [];
    let flipped = v2.cardFlippedByUser[userId] || [];
    if (matched.includes(idx)) return { error: 'ALREADY_MATCHED' };
    if (flipped.includes(idx)) return {};

    if (flipped.length >= 2) {
      flipped = [];
    }
    flipped.push(idx);
    v2.cardFlippedByUser[userId] = flipped;

    if (flipped.length === 2) {
      const [a, b] = flipped;
      if (symbols[a] === symbols[b]) {
        matched.push(a, b);
        v2.cardMatchedByUser[userId] = matched;
        v2.cardFlippedByUser[userId] = [];
        if (matched.length >= symbols.length) {
          awardStageSolve(room, v2, stage, userId, 1, 'طابقت جميع البطاقات بنجاح!', callbacks);
          return {};
        }
      }
    }
    callbacks.emitRoomUpdate();
    return {};
  }

  return { error: 'INVALID_ACTION' };
}

export function scheduleArabicV2Bot(room: V2RoomContext, callbacks: V2EngineCallbacks) {
  const v2 = room.arabicV2;
  if (!v2 || v2.winnerId || room.status !== 'playing') return;
  const bots = room.participants.filter((p) => p.isBot && !v2.answeredBy[p.userId]);
  if (bots.length === 0) return;

  const stageIdx = v2.currentIndex;
  const delayMs = v2.stages[stageIdx]?.mode === 'choice' || v2.stages[stageIdx]?.mode === 'millionaire' ? 2200 : 7500;

  setTimeout(() => {
    if (!room.arabicV2 || room.status !== 'playing' || room.arabicV2.currentIndex !== stageIdx) return;
    const stage = room.arabicV2.stages[stageIdx];
    if (!stage || room.arabicV2.revealedAnswerAr !== null) return;

    const acc = room.arabicV2.difficulty === 'beginner' ? 5 : room.arabicV2.difficulty === 'intermediate' ? 7 : 8;
    for (const bot of bots) {
      if (room.arabicV2.answeredBy[bot.userId]) continue;
      if ((stage.mode === 'choice' || stage.mode === 'millionaire') && stage.options && typeof stage.correctIndex === 'number') {
        const pickRight = crypto.randomInt(0, 10) < acc;
        const idx = pickRight ? stage.correctIndex : crypto.randomInt(0, stage.options.length);
        handleArabicV2Action(room, bot.userId, 'answer', { optionIndex: idx }, callbacks);
      } else {
        // For interactive puzzle modes, bot attempts after longer delay so humans lead
        const botSucceeds = crypto.randomInt(0, 10) < 6;
        if (botSucceeds) {
          awardStageSolve(room, room.arabicV2, stage, bot.userId, 1, 'حل المرحلة بنجاح', callbacks);
        } else {
          room.arabicV2.answeredBy[bot.userId] = { isCorrect: false, pointsEarned: 0 };
          checkStageCompletionOrEmit(room, room.arabicV2, stage, callbacks);
        }
      }
    }
  }, delayMs);
}

export function toArabicV2PublicState(room: V2RoomContext, _viewerId: string): ArabicV2GameState | null {
  const v2 = room.arabicV2;
  if (!v2) return null;
  const stage = v2.stages[v2.currentIndex];

  let publicStage: ArabicV2StagePublic | null = null;
  if (stage) {
    publicStage = {
      id: stage.id,
      index: v2.currentIndex,
      total: v2.stages.length,
      mode: stage.mode,
      promptAr: stage.promptAr,
      clueLinesAr: stage.clueLinesAr,
      options: stage.options,
      flagCode: stage.flagCode,
      mapRegion: stage.mapRegion,
      iqPattern: stage.iqPattern,
    };

    if (stage.mode === 'maze' && stage.maze) {
      publicStage.maze = {
        width: stage.maze.width,
        height: stage.maze.height,
        grid: stage.maze.grid,
        posByUser: v2.mazePosByUser,
        goal: stage.maze.goal,
      };
    } else if (stage.mode === 'number_order' && stage.numberOrder) {
      publicStage.numberOrder = {
        numbers: stage.numberOrder.numbers,
        direction: stage.numberOrder.direction,
        progressByUser: v2.numberProgressByUser,
      };
    } else if (stage.mode === 'word_search' && stage.wordSearch) {
      publicStage.wordSearch = stage.wordSearch;
    } else if (stage.mode === 'jigsaw' && stage.jigsaw) {
      publicStage.jigsaw = {
        theme: stage.jigsaw.theme,
        gridSize: stage.jigsaw.gridSize,
        tilesByUser: v2.jigsawTilesByUser,
      };
    } else if (stage.mode === 'spot_diff' && stage.spotDiff) {
      publicStage.spotDiff = {
        rows: stage.spotDiff.rows,
        cols: stage.spotDiff.cols,
        leftCells: stage.spotDiff.leftCells,
        rightCells: stage.spotDiff.rightCells,
      };
    } else if (stage.mode === 'cipher' && stage.cipher) {
      publicStage.cipher = {
        encodedText: stage.cipher.encodedText,
        keyHints: stage.cipher.keyHints,
        answerLength: Array.from(stage.cipher.answer).length,
      };
    } else if (stage.mode === 'word_link' && stage.wordLink && stage.shuffledRightWords) {
      publicStage.wordLink = {
        leftWords: stage.wordLink.pairs.map((p) => p.left),
        rightWords: stage.shuffledRightWords,
        solvedPairsByUser: v2.wordLinkSolvedByUser,
      };
    } else if (stage.mode === 'order_events' && stage.shuffledEvents) {
      publicStage.orderEvents = {
        events: stage.shuffledEvents,
      };
    } else if (stage.mode === 'card_match' && stage.shuffledCardSymbols) {
      const revealedByUser: Record<string, Record<number, string>> = {};
      for (const p of room.participants) {
        const revealed: Record<number, string> = {};
        for (const idx of v2.cardMatchedByUser[p.userId] || []) {
          revealed[idx] = stage.shuffledCardSymbols[idx];
        }
        for (const idx of v2.cardFlippedByUser[p.userId] || []) {
          revealed[idx] = stage.shuffledCardSymbols[idx];
        }
        revealedByUser[p.userId] = revealed;
      }
      publicStage.cardMatch = {
        cardsCount: stage.shuffledCardSymbols.length,
        revealedByUser,
        matchedByUser: v2.cardMatchedByUser,
        flippedByUser: v2.cardFlippedByUser,
      };
    } else if (stage.mode === 'escape_lock' && stage.escapeLock) {
      publicStage.escapeLock = {
        lockLength: Array.from(stage.escapeLock.code).length,
        hintAr: stage.escapeLock.hintAr,
      };
    } else if (stage.mode === 'millionaire') {
      const ladder = [1000, 10000, 100000, 500000, 1000000];
      publicStage.millionaire = {
        prizeLadder: ladder,
        currentPrize: ladder[Math.min(v2.currentIndex, ladder.length - 1)],
        eliminatedByUser: v2.millionaireEliminatedByUser,
        usedLifelinesByUser: v2.millionaireUsedLifelinesByUser,
        audiencePollByUser: v2.millionairePollByUser,
      };
    } else if (stage.mode === 'crossword' && stage.crossword) {
      publicStage.crossword = stage.crossword;
    } else if (stage.mode === 'word_grid' && stage.letters) {
      publicStage.wordGrid = {
        letters: stage.letters,
        targetCount: stage.targetCount || 2,
        foundWordsByUser: v2.wordGridFoundByUser,
      };
    }
  }

  const standings = [...room.participants]
    .map((p) => ({
      userId: p.userId,
      displayName: p.displayName,
      avatarId: p.avatarId,
      score: p.score,
      solvedCount: v2.solvedCounts[p.userId] || 0,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    gameType: v2.gameType,
    difficulty: v2.difficulty,
    pointsPerCorrect: v2.pointsPerCorrect,
    timed: v2.timed,
    timeLimitSec: v2.timeLimitSec,
    howToPlayAr: v2.howToPlayAr,
    howToPlayEn: v2.howToPlayEn,
    stage: publicStage,
    stageStartedAt: v2.stageStartedAt,
    stageEndsAt: v2.stageEndsAt,
    answeredBy: v2.answeredBy,
    revealedAnswerAr: v2.revealedAnswerAr,
    explanationAr: v2.explanationAr,
    standings,
    winnerId: v2.winnerId,
  };
}

export { isArabicV2GameId };
