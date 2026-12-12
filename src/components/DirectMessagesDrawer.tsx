import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import type {
  DirectMessageItem,
  DirectThreadSummary,
  Language,
  PublicUser,
} from '../../shared/types';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';
import { PlayerAvatar } from './BrandAndAvatars';

interface DirectMessagesDrawerProps {
  lang: Language;
  currentUserId: string;
  initialPeer?: PublicUser | null;
  incomingMessage?: DirectMessageItem | null;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export function DirectMessagesDrawer({
  lang,
  currentUserId,
  initialPeer = null,
  incomingMessage,
  onClose,
  onShowToast,
}: DirectMessagesDrawerProps) {
  const copy = t(lang);
  const [threads, setThreads] = useState<DirectThreadSummary[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<PublicUser | null>(initialPeer);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  async function loadThreads() {
    try {
      const res = await apiFetch<{ threads: DirectThreadSummary[] }>('/api/dm/threads');
      setThreads(res.threads);
      if (!selectedPeer && res.threads.length > 0) {
        setSelectedPeer(res.threads[0].peer);
      }
    } catch {
      // ignore
    }
  }

  async function loadMessages(peerId: string) {
    try {
      const res = await apiFetch<{ messages: DirectMessageItem[] }>(`/api/dm/${peerId}`);
      setMessages(res.messages);
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (initialPeer) setSelectedPeer(initialPeer);
  }, [initialPeer?.id]);

  useEffect(() => {
    if (selectedPeer) {
      loadMessages(selectedPeer.id);
    }
  }, [selectedPeer?.id]);

  useEffect(() => {
    if (!incomingMessage) return;
    if (
      selectedPeer &&
      (incomingMessage.fromId === selectedPeer.id || incomingMessage.toId === selectedPeer.id)
    ) {
      setMessages((prev) =>
        prev.some((m) => m.id === incomingMessage.id) ? prev : [...prev, incomingMessage],
      );
    }
    loadThreads();
  }, [incomingMessage?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPeer || !text.trim()) return;
    const body = text;
    setText('');
    try {
      const res = await apiFetch<{ message: DirectMessageItem }>(`/api/dm/${selectedPeer.id}`, {
        method: 'POST',
        body: JSON.stringify({ text: body }),
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message],
      );
      loadThreads();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-2xl bg-[#111528] border-s border-white/10 h-full flex flex-col">
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-extrabold text-white text-lg">
            <MessageCircle className="w-5 h-5 text-blue-400" />
            <span>{copy.dmTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 overflow-hidden">
          {/* Threads list */}
          <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-e border-white/10 overflow-y-auto p-3 space-y-2 max-h-48 sm:max-h-none">
            {threads.length === 0 && !selectedPeer ? (
              <p className="text-xs text-slate-400 p-3 text-center">
                {lang === 'ar'
                  ? 'لا توجد محادثات بعد. افتح صفحة الأصدقاء لبدء محادثة خاصة.'
                  : 'No direct conversations yet. Start one from Friends.'}
              </p>
            ) : (
              threads.map((th) => {
                const active = selectedPeer?.id === th.peer.id;
                return (
                  <button
                    key={th.peer.id}
                    type="button"
                    onClick={() => setSelectedPeer(th.peer)}
                    className={`w-full p-2.5 rounded-xl border text-start flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? 'border-blue-500/50 bg-blue-600/20'
                        : 'border-white/5 bg-[#090B14] hover:border-white/20'
                    }`}
                  >
                    <PlayerAvatar avatarId={th.peer.avatarId} frameId={th.peer.frameId} size={36} isOnline={th.peer.isOnline} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{th.peer.displayName}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {th.lastMessage ? th.lastMessage.text : `@${th.peer.username}`}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Conversation */}
          <div className="sm:col-span-8 flex flex-col overflow-hidden bg-[#090B14]/60">
            {selectedPeer ? (
              <>
                <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2.5">
                  <PlayerAvatar avatarId={selectedPeer.avatarId} frameId={selectedPeer.frameId} size={32} isOnline={selectedPeer.isOnline} />
                  <div>
                    <div className="text-sm font-bold text-white">{selectedPeer.displayName}</div>
                    <div className="text-[11px] text-slate-400">@{selectedPeer.username}</div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {messages.map((m) => {
                    const isMine = m.fromId === currentUserId;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            isMine
                              ? 'bg-violet-600 text-white'
                              : 'bg-[#111528] border border-white/10 text-slate-200'
                          }`}
                        >
                          <p className="break-words">{m.text}</p>
                          <div className="text-[10px] opacity-70 mt-1 font-mono-nums">
                            {new Date(m.createdAt).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>

                <form onSubmit={handleSend} className="p-3 border-t border-white/10 flex gap-2">
                  <input
                    type="text"
                    maxLength={400}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder={lang === 'ar' ? 'اكتب رسالة خاصة...' : 'Write a direct message...'}
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#111528] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 p-6 text-center">
                {lang === 'ar'
                  ? 'اختر صديقاً لعرض الرسائل المباشرة'
                  : 'Select a player to open Direct Messages'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
