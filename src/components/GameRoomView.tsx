import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Clock,
  Crown,
  Copy,
  Flag,
  Gift,
  LogOut,
  MessageSquareOff,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ArabicGameState,
  ArabicV2GameState,
  DifficultyLevel,
  DrawGuessState,
  GameId,
  GiftItem,
  Language,
  LudoState,
  MafiaPublicState,
  MemoryState,
  PublicUser,
  QuizState,
  RoomPublicView,
  RPSState,
  UserProfile,
  WordGuessState,
  XOState,
} from '../../shared/types';
import type { GameCatalogEntry } from '../../server/gameData';
import { t, translateApiError } from '../i18n';
import { apiFetch, createRoomSocket } from '../lib/api';
import { isSoundMuted, setSoundMuted } from '../lib/sound';
import { ENTRANCE_STYLES, PlayerAvatar } from './BrandAndAvatars';
import { ArabicGameArena } from './games/ArabicGameArena';
import { ArabicV2Arena } from './games/ArabicV2Arena';
import { DrawGuessGame } from './games/DrawGuessGame';
import { LudoBoard } from './games/LudoBoard';
import { MafiaGame } from './games/MafiaGame';
import { MemoryGame } from './games/MemoryGame';
import { QuizGame } from './games/QuizGame';
import { RPSGame } from './games/RPSGame';
import { WordGuessGame } from './games/WordGuessGame';
import { XOGame } from './games/XOGame';

interface GameRoomViewProps {
  lang: Language;
  room: RoomPublicView;
  currentUser: UserProfile;
  gamesCatalog: GameCatalogEntry[];
  gifts: GiftItem[];
  onRoomUpdated: (room: RoomPublicView) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLeave: () => void;
  onShowToast: (msg: string) => void;
}

export function GameRoomView({
  lang,
  room,
  currentUser,
  gamesCatalog,
  gifts,
  onRoomUpdated,
  onUserUpdated,
  onLeave,
  onShowToast,
}: GameRoomViewProps) {
  const copy = t(lang);
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(isSoundMuted());
  const [friends, setFriends] = useState<PublicUser[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [giftTargetId, setGiftTargetId] = useState<string | null>(null);
  const [xoSize, setXoSize] = useState<3 | 4>(3);
  const [memorySize, setMemorySize] = useState<16 | 36>(16);
  const [bestOf, setBestOf] = useState<3 | 5>(3);
  const [wordLang, setWordLang] = useState<Language>(lang);
  const [arabicDifficulty, setArabicDifficulty] = useState<DifficultyLevel>(
    room.difficulty || 'beginner',
  );
  const [roomTimed, setRoomTimed] = useState<boolean>(room.timed !== false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const gameMeta = gamesCatalog.find((g) => g.id === room.gameType);
  const isHost = room.hostId === currentUser.id;
  const isArabicGame = room.gameType.startsWith('ar_') || room.gameType.startsWith('ar2_');
  const isMutedInChat = (room.mutedChatUserIds || []).includes(currentUser.id);
  const myVoiceSeat = (room.voiceStage.seats || []).find((s) => s.userId === currentUser.id);

  useEffect(() => {
    if (room.difficulty) {
      setArabicDifficulty(room.difficulty);
    }
    if (typeof room.timed === 'boolean') {
      setRoomTimed(room.timed);
    }
  }, [room.difficulty, room.timed]);

  useEffect(() => {
    const ws = createRoomSocket(room.id, (msg: unknown) => {
      const data = msg as { type?: string; room?: RoomPublicView; user?: UserProfile; error?: string };
      if (data.type === 'room:state' && data.room) {
        onRoomUpdated(data.room);
        if (data.user) onUserUpdated(data.user);
      } else if (data.type === 'error' && data.error) {
        onShowToast(translateApiError(data.error, lang));
      }
    });
    wsRef.current = ws;
    return () => {
      ws?.close();
      wsRef.current = null;
    };
  }, [room.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.chat.length]);

  async function openInviteModal() {
    setShowInviteModal(true);
    try {
      const res = await apiFetch<{ friends: PublicUser[] }>('/api/friends');
      setFriends(res.friends);
    } catch {
      // ignore
    }
  }

  async function handleStartGame() {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${room.id}/start`, {
        method: 'POST',
        body: JSON.stringify({
          xoSize,
          memorySize,
          bestOf,
          lang: wordLang,
          difficulty: isArabicGame ? arabicDifficulty : undefined,
          timed: isArabicGame ? roomTimed : undefined,
        }),
      });
      onRoomUpdated(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleAddBot() {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${room.id}/bot`, {
        method: 'POST',
      });
      onRoomUpdated(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleGameAction(action: string, payload: Record<string, unknown> = {}) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'game:action', action, payload }));
      return;
    }
    try {
      const res = await apiFetch<{ room: RoomPublicView; user?: UserProfile }>(
        `/api/rooms/${room.id}/action`,
        {
          method: 'POST',
          body: JSON.stringify({ action, payload }),
        },
      );
      onRoomUpdated(res.room);
      if (res.user) onUserUpdated(res.user);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleV2PuzzleAction(
    action: string,
    payload: Record<string, unknown> = {},
  ): Promise<boolean> {
    try {
      const res = await apiFetch<{ room: RoomPublicView; user?: UserProfile }>(
        `/api/rooms/${room.id}/action`,
        {
          method: 'POST',
          body: JSON.stringify({ action, payload }),
        },
      );
      onRoomUpdated(res.room);
      if (res.user) onUserUpdated(res.user);
      return true;
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
      return false;
    }
  }

  async function handleVoiceAction(
    action: 'sit' | 'leave' | 'toggle_mute' | 'host_mute' | 'host_kick',
    seatIndex?: number,
  ) {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${room.id}/voice`, {
        method: 'POST',
        body: JSON.stringify({ action, seatIndex }),
      });
      onRoomUpdated(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleToggleSpeaking() {
    if (!myVoiceSeat || myVoiceSeat.isMuted) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: 'voice:speaking', isSpeaking: !myVoiceSeat.isSpeaking }),
      );
    }
  }

  async function handleModerateParticipant(
    targetUserId: string,
    action: 'mute_chat' | 'unmute_chat' | 'kick' | 'transfer_host',
  ) {
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${room.id}/moderate`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId, action }),
      });
      onRoomUpdated(res.room);
      onShowToast(lang === 'ar' ? 'تم تطبيق إجراء الإشراف' : 'Moderation updated');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText;
    setChatText('');
    try {
      const res = await apiFetch<{ room: RoomPublicView }>(`/api/rooms/${room.id}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      onRoomUpdated(res.room);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleInviteFriend(targetUserId: string) {
    try {
      await apiFetch(`/api/rooms/${room.id}/invite`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      onShowToast(lang === 'ar' ? 'تم إرسال الدعوة' : 'Invitation sent');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleSendRoomGift(giftId: string) {
    if (!giftTargetId) return;
    try {
      const res = await apiFetch<{ sender: UserProfile }>(`/api/rooms/${room.id}/gift`, {
        method: 'POST',
        body: JSON.stringify({ targetUserId: giftTargetId, giftId }),
      });
      onUserUpdated(res.sender);
      setGiftTargetId(null);
      onShowToast(lang === 'ar' ? 'تم إرسال الهدية في الغرفة!' : 'Gift sent in room!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleReportParticipant(targetUserId: string) {
    try {
      await apiFetch('/api/security/report', {
        method: 'POST',
        body: JSON.stringify({
          targetUserId,
          reason: 'Room misconduct',
          details: `Reported from room ${room.id}`,
          roomId: room.id,
        }),
      });
      onShowToast(lang === 'ar' ? 'تم إرسال البلاغ' : 'Player reported');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  function renderGameCanvas(gameType: GameId) {
    if (!room.gameState) return null;
    switch (gameType) {
      case 'ludo':
        return (
          <LudoBoard
            lang={lang}
            state={room.gameState as LudoState}
            participants={room.participants}
            currentUserId={currentUser.id}
            onAction={handleGameAction}
          />
        );
      case 'xo':
        return (
          <XOGame
            lang={lang}
            state={room.gameState as XOState}
            participants={room.participants}
            currentUserId={currentUser.id}
            onAction={handleGameAction}
          />
        );
      case 'mafia':
        return (
          <MafiaGame
            lang={lang}
            state={room.gameState as MafiaPublicState}
            participants={room.participants}
            currentUserId={currentUser.id}
            isHost={isHost}
            onAction={handleGameAction}
          />
        );
      case 'word_guess':
        return (
          <WordGuessGame
            lang={lang}
            state={room.gameState as WordGuessState}
            participants={room.participants}
            currentUserId={currentUser.id}
            onAction={handleGameAction}
          />
        );
      case 'draw_guess':
        return (
          <DrawGuessGame
            lang={lang}
            state={room.gameState as DrawGuessState}
            participants={room.participants}
            currentUserId={currentUser.id}
            isHost={isHost}
            onAction={handleGameAction}
          />
        );
      case 'quiz':
        return (
          <QuizGame
            lang={lang}
            state={room.gameState as QuizState}
            participants={room.participants}
            currentUserId={currentUser.id}
            isHost={isHost}
            onAction={handleGameAction}
          />
        );
      case 'rps':
        return (
          <RPSGame
            lang={lang}
            state={room.gameState as RPSState}
            participants={room.participants}
            currentUserId={currentUser.id}
            onAction={handleGameAction}
          />
        );
      case 'memory':
        return (
          <MemoryGame
            lang={lang}
            state={room.gameState as MemoryState}
            participants={room.participants}
            currentUserId={currentUser.id}
            onAction={handleGameAction}
          />
        );
      default:
        if (gameType.startsWith('ar2_')) {
          return (
            <ArabicV2Arena
              lang={lang}
              state={room.gameState as ArabicV2GameState}
              participants={room.participants}
              currentUserId={currentUserIdSafe(currentUser.id)}
              isHost={isHost}
              onAction={handleV2PuzzleAction}
            />
          );
        }
        if (gameType.startsWith('ar_')) {
          return (
            <ArabicGameArena
              lang={lang}
              state={room.gameState as ArabicGameState}
              participants={room.participants}
              currentUserId={currentUser.id}
              onAction={handleGameAction}
            />
          );
        }
        return null;
    }
  }

  function currentUserIdSafe(id: string) {
    return id;
  }

  return (
    <div className="space-y-5">
      {room.warId && (
        <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-950/50 via-[#111528] to-violet-950/50 px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
              <Flag className="w-4 h-4" />
            </div>
            <div className="text-xs sm:text-sm font-bold text-amber-100">{copy.warLiveNote}</div>
          </div>
          <span className="font-mono-nums text-xs text-amber-300 shrink-0">{room.warId}</span>
        </div>
      )}

      {/* Room Header */}
      <div className="rounded-2xl border border-white/10 bg-[#111528] p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-white">{room.name}</h1>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(room.id).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#090B14] border border-white/10 text-xs font-mono-nums text-violet-300 flex items-center gap-1.5 cursor-pointer"
            >
              <span>{room.id}</span>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-xs text-slate-400">
            {lang === 'ar' ? gameMeta?.nameAr : gameMeta?.nameEn} ·{' '}
            {room.isPrivate ? copy.privateRoom : copy.publicRoom} ·{' '}
            {room.participants.length}/{room.maxPlayers} {copy.playersCount}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              setSoundMuted(next);
            }}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-[#090B14] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            title="Toggle sound effects"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={openInviteModal}
            className="min-h-[42px] px-3.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/30 text-blue-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{copy.inviteFriend}</span>
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="min-h-[42px] px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{copy.leaveRoom}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Game Stage + Sidebar (Participants, Voice Preview, Chat) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-5">
          {room.status === 'waiting' && (
            <div className="py-6 space-y-6 text-center">
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold text-white">
                  {lang === 'ar' ? gameMeta?.nameAr : gameMeta?.nameEn}
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  {lang === 'ar' ? gameMeta?.descAr : gameMeta?.descEn}
                </p>
              </div>

              {/* Game-specific setup options for host */}
              {isHost && (
                <div className="flex flex-wrap justify-center gap-3">
                  {room.gameType === 'xo' && (
                    <div className="flex items-center gap-2 p-1 rounded-xl bg-[#090B14] border border-white/10">
                      {[3, 4].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setXoSize(s as 3 | 4)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            xoSize === s ? 'bg-violet-600 text-white' : 'text-slate-400'
                          }`}
                        >
                          {s}×{s}
                        </button>
                      ))}
                    </div>
                  )}
                  {room.gameType === 'memory' && (
                    <div className="flex items-center gap-2 p-1 rounded-xl bg-[#090B14] border border-white/10">
                      {[16, 36].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setMemorySize(s as 16 | 36)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            memorySize === s ? 'bg-violet-600 text-white' : 'text-slate-400'
                          }`}
                        >
                          {s === 16 ? '4×4' : '6×6'}
                        </button>
                      ))}
                    </div>
                  )}
                  {room.gameType === 'rps' && (
                    <div className="flex items-center gap-2 p-1 rounded-xl bg-[#090B14] border border-white/10">
                      {[3, 5].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBestOf(b as 3 | 5)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            bestOf === b ? 'bg-violet-600 text-white' : 'text-slate-400'
                          }`}
                        >
                          {lang === 'ar' ? `الأفضل من ${b}` : `Best of ${b}`}
                        </button>
                      ))}
                    </div>
                  )}
                  {room.gameType === 'word_guess' && (
                    <div className="flex items-center gap-2 p-1 rounded-xl bg-[#090B14] border border-white/10">
                      {(['ar', 'en'] as Language[]).map((wl) => (
                        <button
                          key={wl}
                          type="button"
                          onClick={() => setWordLang(wl)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            wordLang === wl ? 'bg-violet-600 text-white' : 'text-slate-400'
                          }`}
                        >
                          {wl === 'ar' ? 'كلمات عربية' : 'English Words'}
                        </button>
                      ))}
                    </div>
                  )}
                  {isArabicGame && (
                    <div className="w-full max-w-xl space-y-2.5">
                      <div className="grid grid-cols-3 gap-2.5">
                        {(
                          [
                            { id: 'beginner', label: copy.difficultyBeginner, pts: 10, sec: 20, dot: 'bg-emerald-400', activeCls: 'border-emerald-400 bg-emerald-500/15 text-emerald-200' },
                            { id: 'intermediate', label: copy.difficultyIntermediate, pts: 25, sec: 16, dot: 'bg-amber-400', activeCls: 'border-amber-400 bg-amber-500/15 text-amber-200' },
                            { id: 'hard', label: copy.difficultyHard, pts: 50, sec: 12, dot: 'bg-rose-400', activeCls: 'border-rose-400 bg-rose-500/15 text-rose-200' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setArabicDifficulty(opt.id)}
                            className={`rounded-xl border p-3 text-center space-y-1 cursor-pointer transition-all ${
                              arabicDifficulty === opt.id
                                ? opt.activeCls
                                : 'border-white/10 bg-[#090B14] text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold">
                              <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                              <span>{opt.label}</span>
                            </div>
                            <div className="text-xs font-mono-nums font-bold">
                              +{opt.pts} · 5 Qs · {opt.sec}s
                            </div>
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#090B14] border border-white/10 cursor-pointer text-xs font-bold text-slate-200">
                        <span className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-blue-400" />
                          <span>{roomTimed ? copy.optionalTimer : copy.untimedMode}</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={roomTimed}
                          onChange={(e) => setRoomTimed(e.target.checked)}
                          className="w-4 h-4 accent-violet-500"
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}

              {!isHost && isArabicGame && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#090B14] border border-white/10 text-xs font-bold text-slate-300">
                  <span>{copy.chooseDifficulty}:</span>
                  <span className="text-violet-300">
                    {arabicDifficulty === 'beginner'
                      ? `${copy.difficultyBeginner} (+10)`
                      : arabicDifficulty === 'intermediate'
                      ? `${copy.difficultyIntermediate} (+25)`
                      : `${copy.difficultyHard} (+50)`}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                {isHost ? (
                  <>
                    {!room.warId && gameMeta?.supportsBots && room.participants.length < room.maxPlayers && (
                      <button
                        type="button"
                        onClick={handleAddBot}
                        className="min-h-[46px] px-5 rounded-xl border border-white/15 bg-[#090B14] hover:bg-white/5 text-slate-200 text-sm font-bold flex items-center gap-2 cursor-pointer"
                      >
                        <Bot className="w-4 h-4 text-blue-400" />
                        <span>{copy.addBot}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="min-h-[46px] px-7 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-extrabold flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>{copy.startGame}</span>
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-slate-400">{copy.waitingPlayers}</p>
                )}
              </div>
            </div>
          )}

          {room.status !== 'waiting' && renderGameCanvas(room.gameType)}

          {room.status === 'finished' && room.rewardSummary && (
            <div className="p-5 rounded-2xl border border-violet-500/40 bg-gradient-to-r from-violet-950/60 to-blue-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-lg font-extrabold text-white">
                  {room.rewardSummary.winnerId === currentUser.id
                    ? copy.victory
                    : room.rewardSummary.winnerId === null
                    ? copy.draw
                    : copy.defeat}
                </div>
                <div className="text-sm text-slate-300 mt-0.5 font-mono-nums">
                  {room.rewardSummary.winnerId &&
                    `${
                      room.participants.find((p) => p.userId === room.rewardSummary!.winnerId)
                        ?.displayName || ''
                    } · `}
                  +{room.rewardSummary.winnerId === currentUser.id ? room.rewardSummary.coinsAwarded : Math.floor(room.rewardSummary.coinsAwarded * 0.2)}{' '}
                  🪙 · +{room.rewardSummary.winnerId === currentUser.id ? room.rewardSummary.xpAwarded : Math.floor(room.rewardSummary.xpAwarded * 0.35)} XP
                </div>
              </div>
              {isHost && (
                <button
                  type="button"
                  onClick={handleStartGame}
                  className="min-h-[44px] px-5 rounded-xl bg-white text-slate-950 hover:bg-slate-200 font-extrabold text-sm flex items-center gap-2 cursor-pointer self-start sm:self-center"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{copy.playAgain}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Voice Stage Preview + Participants + Live Chat */}
        <div className="lg:col-span-4 space-y-5">
          {/* Interactive Voice Stage (6 Seats) */}
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-4 space-y-3">
            <div className="flex items-center justify-between text-sm font-bold text-white">
              <span className="flex items-center gap-2">
                {myVoiceSeat && !myVoiceSeat.isMuted ? (
                  <Mic className="w-4 h-4 text-emerald-400" />
                ) : (
                  <MicOff className="w-4 h-4 text-slate-400" />
                )}
                <span>{copy.voiceSeatsTitle}</span>
              </span>
              {myVoiceSeat && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleVoiceAction('toggle_mute')}
                    className="px-2.5 py-1 rounded-lg bg-[#090B14] border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    {myVoiceSeat.isMuted ? copy.unmuteMic : copy.muteMic}
                  </button>
                  {!myVoiceSeat.isMuted && (
                    <button
                      type="button"
                      onClick={handleToggleSpeaking}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        myVoiceSeat.isSpeaking
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#090B14] border-white/10 text-slate-300'
                      }`}
                    >
                      {lang === 'ar' ? 'تحدث' : 'Speak'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleVoiceAction('leave')}
                    className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-bold text-rose-200 cursor-pointer"
                  >
                    {copy.leaveSeat}
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(room.voiceStage.seats || []).map((seat) => {
                const occupied = Boolean(seat.userId);
                const isMe = seat.userId === currentUser.id;
                return (
                  <div
                    key={seat.seatIndex}
                    className={`rounded-xl border p-2 text-center space-y-1.5 ${
                      seat.isSpeaking && !seat.isMuted
                        ? 'border-emerald-400 bg-emerald-500/10'
                        : occupied
                        ? 'border-violet-500/35 bg-[#090B14]'
                        : 'border-white/10 bg-[#090B14]/70'
                    }`}
                  >
                    {occupied ? (
                      <>
                        <div className="flex justify-center">
                          <PlayerAvatar avatarId={seat.avatarId || 'av_nova'} size={34} />
                        </div>
                        <div className="text-[11px] font-bold text-white truncate">
                          {seat.displayName}
                        </div>
                        <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400">
                          {seat.isMuted ? (
                            <MicOff className="w-3 h-3 text-rose-400" />
                          ) : (
                            <Mic className="w-3 h-3 text-emerald-400" />
                          )}
                          {isHost && !isMe && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleVoiceAction('host_mute', seat.seatIndex)}
                                className="text-amber-300 hover:underline ms-1 cursor-pointer"
                                title="Host mute"
                              >
                                {lang === 'ar' ? 'كتم' : 'Mute'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVoiceAction('host_kick', seat.seatIndex)}
                                className="text-rose-300 hover:underline ms-1 cursor-pointer"
                                title="Remove from seat"
                              >
                                ×
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleVoiceAction('sit', seat.seatIndex)}
                        className="w-full py-3 flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-slate-400 hover:text-violet-300 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                        <span>{copy.sitSeat}</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Participants + Host Moderation */}
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-4 space-y-3">
            <div className="flex items-center justify-between text-sm font-bold text-white">
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                {copy.participants} ({room.participants.length}/{room.maxPlayers})
              </span>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {room.participants.map((p) => {
                const isTargetMuted = (room.mutedChatUserIds || []).includes(p.userId);
                return (
                  <div
                    key={p.userId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#090B14] border border-white/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar avatarId={p.avatarId} frameId={p.frameId} size={34} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {p.displayName} {p.userId === room.hostId ? `(${copy.host})` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-nums">
                          {p.isBot ? 'AI Bot' : `Lv.${p.level}`} · {p.score} pts
                        </div>
                      </div>
                    </div>
                    {!p.isBot && p.userId !== currentUser.id && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setGiftTargetId(p.userId)}
                          className="p-1.5 rounded-lg hover:bg-violet-600/25 text-violet-300 cursor-pointer"
                          title={copy.sendGift}
                        >
                          <Gift className="w-3.5 h-3.5" />
                        </button>
                        {isHost && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleModerateParticipant(
                                  p.userId,
                                  isTargetMuted ? 'unmute_chat' : 'mute_chat',
                                )
                              }
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                isTargetMuted
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'hover:bg-amber-500/20 text-slate-400 hover:text-amber-300'
                              }`}
                              title={isTargetMuted ? 'Unmute chat' : 'Mute chat'}
                            >
                              <MessageSquareOff className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleModerateParticipant(p.userId, 'transfer_host')}
                              className="p-1.5 rounded-lg hover:bg-blue-500/20 text-slate-400 hover:text-blue-300 cursor-pointer"
                              title="Transfer host"
                            >
                              <Crown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleModerateParticipant(p.userId, 'kick')}
                              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                              title="Kick player"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReportParticipant(p.userId)}
                          className="p-1.5 rounded-lg hover:bg-rose-600/25 text-slate-400 hover:text-rose-300 cursor-pointer"
                          title={copy.reportUser}
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Text Chat */}
          <div className="rounded-2xl border border-white/10 bg-[#111528] p-4 flex flex-col h-[340px]">
            <div className="flex items-center justify-between text-sm font-bold text-white mb-3">
              <span>{lang === 'ar' ? 'المحادثة المباشرة' : 'Live Room Chat'}</span>
              {isMutedInChat && (
                <span className="text-[11px] text-rose-300 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'مكتوم' : 'Muted'}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pe-1">
              {room.chat.map((msg) => {
                const entStyle = msg.entranceId ? ENTRANCE_STYLES[msg.entranceId] : null;
                return (
                  <div
                    key={msg.id}
                    className={`text-xs rounded-xl px-3 py-2 ${
                      msg.type === 'entrance'
                        ? `border font-bold text-center ${
                            entStyle?.badgeCls ||
                            'border-amber-400/40 bg-amber-500/15 text-amber-200'
                          }`
                        : msg.type === 'system'
                        ? 'bg-white/5 text-slate-400 text-center'
                        : msg.type === 'guess_correct'
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 font-bold'
                        : msg.type === 'gift'
                        ? 'bg-violet-500/15 border border-violet-500/30 text-violet-200'
                        : 'bg-[#090B14] text-slate-200'
                    }`}
                  >
                    {msg.type === 'entrance' ? (
                      <span>
                        {entStyle?.icon || '✨'} {msg.displayName}{' '}
                        {lang === 'ar' ? 'دخل الغرفة بتأثير مميز!' : 'entered with flair!'}
                      </span>
                    ) : msg.type === 'system' ? (
                      <span>{msg.text}</span>
                    ) : msg.type === 'guess_correct' ? (
                      <span>
                        🎉 {msg.displayName}{' '}
                        {lang === 'ar' ? 'خمّن الكلمة الصحيحة!' : 'guessed the word!'}
                      </span>
                    ) : msg.type === 'gift' ? (
                      <span>
                        🎁 {msg.displayName} → {msg.targetName}
                      </span>
                    ) : (
                      <div>
                        <span className="font-bold text-violet-300">{msg.displayName}: </span>
                        <span className="break-words">{msg.text}</span>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="mt-3 flex gap-2">
              <input
                type="text"
                disabled={isMutedInChat}
                maxLength={240}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={
                  isMutedInChat
                    ? lang === 'ar'
                      ? 'تم كتم الدردشة لك في هذه الغرفة'
                      : 'Muted in this room'
                    : copy.chatPlaceholder
                }
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={isMutedInChat}
                className="min-h-[42px] min-w-[42px] rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
                aria-label={copy.send}
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Invite Friends Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#111528] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">{copy.inviteFriend}</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-slate-400 hover:text-white text-sm font-bold"
              >
                ✕
              </button>
            </div>
            {friends.length === 0 ? (
              <p className="text-sm text-slate-400">
                {lang === 'ar'
                  ? 'أضف أصدقاء من تبويب الأصدقاء أو شارك رمز الغرفة: '
                  : 'Add friends in the Friends tab or share room code: '}
                <span className="font-mono-nums font-bold text-violet-300">{room.id}</span>
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {friends.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#090B14] border border-white/10"
                  >
                    <span className="font-semibold text-white text-sm">{f.displayName}</span>
                    <button
                      type="button"
                      onClick={() => handleInviteFriend(f.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                    >
                      {copy.inviteFriend}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Room Gift Modal */}
      {giftTargetId && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#111528] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white">{copy.sendGift}</h3>
              <button
                type="button"
                onClick={() => setGiftTargetId(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2">
              {gifts.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSendRoomGift(g.id)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B14] border border-white/10 hover:border-violet-500 flex items-center justify-between text-sm cursor-pointer"
                >
                  <span className="font-bold text-white">
                    {lang === 'ar' ? g.nameAr : g.nameEn}
                  </span>
                  <span className="font-mono-nums text-amber-400">{g.price} 🪙</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
