import React from 'react';
import { Bell, CheckCheck, MessageCircle, Shield, Swords, Trophy, X } from 'lucide-react';
import type { Language, NotificationItem } from '../../shared/types';
import { t } from '../i18n';

interface NotificationsDrawerProps {
  lang: Language;
  notifications: NotificationItem[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onJoinRoom: (roomId: string) => void;
  onAcceptClanInvite: (clanId: string) => void;
  onOpenClanWars: () => void;
  onOpenTournaments?: () => void;
  onOpenDm?: () => void;
}

export function NotificationsDrawer({
  lang,
  notifications,
  onClose,
  onMarkAllRead,
  onJoinRoom,
  onAcceptClanInvite,
  onOpenClanWars,
  onOpenTournaments,
  onOpenDm,
}: NotificationsDrawerProps) {
  const copy = t(lang);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-md bg-[#111528] border-s border-white/10 h-full flex flex-col">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-white text-lg">
            <Bell className="w-5 h-5 text-violet-400" />
            <span>{copy.notifications}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="min-h-[38px] px-3 rounded-lg bg-[#090B14] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{copy.markAllRead}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-12">{copy.noNotifications}</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border transition-colors ${
                  n.read
                    ? 'bg-[#090B14]/70 border-white/5'
                    : 'bg-violet-950/25 border-violet-500/35'
                }`}
              >
                <div className="font-bold text-sm text-white">
                  {lang === 'ar' ? n.titleAr : n.titleEn}
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {lang === 'ar' ? n.bodyAr : n.bodyEn}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>{new Date(n.createdAt).toLocaleTimeString()}</span>
                  <div className="flex items-center gap-2">
                    {n.roomId && (
                      <button
                        type="button"
                        onClick={() => {
                          onJoinRoom(n.roomId!);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs cursor-pointer"
                      >
                        {copy.join} ({n.roomId})
                      </button>
                    )}
                    {n.type === 'clan_invite' && n.clanId && (
                      <button
                        type="button"
                        onClick={() => {
                          onAcceptClanInvite(n.clanId!);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>{copy.acceptClanInvite}</span>
                      </button>
                    )}
                    {n.type === 'clan_war_challenge' && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenClanWars();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        <span>{copy.viewWars}</span>
                      </button>
                    )}
                    {n.type === 'tournament_update' && onOpenTournaments && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenTournaments();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>{copy.tournamentsShort}</span>
                      </button>
                    )}
                    {n.type === 'direct_message' && onOpenDm && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenDm();
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{copy.dmTitle}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
