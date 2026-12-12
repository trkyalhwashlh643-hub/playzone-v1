import React, { useState } from 'react';
import { Check, Coins, Gift, Image, Sparkles } from 'lucide-react';
import type { Language, ShopItem, UserProfile } from '../../shared/types';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';
import { ENTRANCE_STYLES, PlayerAvatar, PROFILE_BACKGROUNDS } from './BrandAndAvatars';

interface ShopViewProps {
  lang: Language;
  user: UserProfile;
  shopItems: ShopItem[];
  onUserUpdated: (user: UserProfile) => void;
  onShowToast: (msg: string) => void;
}

export function ShopView({
  lang,
  user,
  shopItems,
  onUserUpdated,
  onShowToast,
}: ShopViewProps) {
  const copy = t(lang);
  const [tab, setTab] = useState<'avatar' | 'frame' | 'background' | 'entrance'>('avatar');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = shopItems.filter((item) => item.category === tab);

  const canClaimDaily =
    !user.lastDailyClaim || Date.now() - user.lastDailyClaim >= 24 * 60 * 60 * 1000;

  async function handleClaimDaily() {
    try {
      const res = await apiFetch<{ coinsAdded: number; streak: number; user: UserProfile }>(
        '/api/daily-reward',
        { method: 'POST' },
      );
      onUserUpdated(res.user);
      onShowToast(
        lang === 'ar'
          ? `تم استلام +${res.coinsAdded} عملة (سلسلة ${res.streak} أيام)`
          : `Claimed +${res.coinsAdded} coins (Day ${res.streak} streak)`,
      );
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  function isItemOwned(item: ShopItem) {
    if (item.category === 'avatar') return user.ownedAvatars.includes(item.id);
    if (item.category === 'frame') return user.ownedFrames.includes(item.id);
    if (item.category === 'background') return (user.ownedBackgrounds || ['bg_default']).includes(item.id);
    return (user.ownedEntrances || ['ent_none']).includes(item.id);
  }

  function isItemEquipped(item: ShopItem) {
    if (item.category === 'avatar') return user.avatarId === item.id;
    if (item.category === 'frame') return user.frameId === item.id;
    if (item.category === 'background') return (user.backgroundId || 'bg_default') === item.id;
    return (user.entranceId || 'ent_none') === item.id;
  }

  async function handleBuyOrEquip(item: ShopItem) {
    const owned = isItemOwned(item);
    setBusyId(item.id);
    try {
      if (owned) {
        const patch =
          item.category === 'avatar'
            ? { avatarId: item.id }
            : item.category === 'frame'
            ? { frameId: item.id }
            : item.category === 'background'
            ? { backgroundId: item.id }
            : { entranceId: item.id };
        const res = await apiFetch<{ user: UserProfile }>('/api/profile/me', {
          method: 'PATCH',
          body: JSON.stringify(patch),
        });
        onUserUpdated(res.user);
        onShowToast(lang === 'ar' ? 'تم التفعيل بنجاح' : 'Equipped successfully');
      } else {
        const res = await apiFetch<{ user: UserProfile }>('/api/shop/buy', {
          method: 'POST',
          body: JSON.stringify({ itemId: item.id }),
        });
        onUserUpdated(res.user);
        onShowToast(lang === 'ar' ? 'تم الشراء والتفعيل!' : 'Purchased and equipped!');
      }
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#161B33] to-[#111528] p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">{copy.shopTitle}</h1>
          <p className="text-sm text-slate-300">
            {lang === 'ar'
              ? 'استخدم العملات الافتراضية لفتح الأزياء والإطارات وخلفيات الملف الشخصي وتأثيرات الدخول داخل الغرف.'
              : 'Spend virtual coins on outfits, frames, profile backgrounds, and room entrance effects.'}
          </p>
          <div className="flex items-center gap-4 pt-1 text-sm text-slate-300">
            <span className="flex items-center gap-1.5 font-mono-nums font-bold text-amber-400">
              <Coins className="w-4 h-4" />
              {user.coins.toLocaleString()} {copy.coins}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums">
              {copy.streak}: {user.dailyStreak}/7
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClaimDaily}
          disabled={!canClaimDaily}
          className={`min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            canClaimDaily
              ? 'bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white'
              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>{canClaimDaily ? copy.claimDaily : copy.claimedToday}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 p-1 rounded-xl bg-[#111528] border border-white/10 w-fit">
        {(
          [
            ['avatar', copy.avatarsTab],
            ['frame', copy.framesTab],
            ['background', copy.backgroundsTab],
            ['entrance', copy.entrancesTab],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[42px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              tab === id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {filtered.map((item) => {
          const isOwned = isItemOwned(item);
          const isEquipped = isItemEquipped(item);
          const bgPreview = item.category === 'background' ? PROFILE_BACKGROUNDS[item.id] : null;
          const entrancePreview = item.category === 'entrance' ? ENTRANCE_STYLES[item.id] : null;

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-white/10 bg-[#111528] p-5 flex flex-col items-center text-center justify-between gap-4"
            >
              <div className="w-full space-y-3 flex flex-col items-center">
                {item.category === 'background' ? (
                  <div className="w-full h-24 rounded-xl overflow-hidden border border-white/15 bg-[#090B14] flex items-center justify-center">
                    {bgPreview ? (
                      <img
                        src={bgPreview}
                        alt={lang === 'ar' ? item.nameAr : item.nameEn}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Image className="w-7 h-7 text-slate-500" />
                    )}
                  </div>
                ) : item.category === 'entrance' ? (
                  <div
                    className={`w-full py-5 px-3 rounded-xl border text-center space-y-1 ${
                      entrancePreview?.badgeCls || 'border-white/10 bg-[#090B14] text-slate-300'
                    }`}
                  >
                    <div className="text-2xl">{entrancePreview?.icon || '✨'}</div>
                    <div className="text-xs font-extrabold">{user.displayName}</div>
                  </div>
                ) : (
                  <PlayerAvatar
                    avatarId={item.category === 'avatar' ? item.id : user.avatarId}
                    frameId={item.category === 'frame' ? item.id : 'fr_none'}
                    size={88}
                    alt={lang === 'ar' ? item.nameAr : item.nameEn}
                  />
                )}

                <div className="space-y-1">
                  <div className="font-bold text-white text-base">
                    {lang === 'ar' ? item.nameAr : item.nameEn}
                  </div>
                  {(item.descAr || item.descEn) && (
                    <p className="text-xs text-slate-400 leading-relaxed">
                      {lang === 'ar' ? item.descAr : item.descEn}
                    </p>
                  )}
                  <div className="text-xs text-slate-400">
                    {item.rarity} ·{' '}
                    <span className="font-mono-nums text-amber-400">
                      {item.price === 0 ? (lang === 'ar' ? 'مجاني' : 'Free') : `${item.price} 🪙`}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isEquipped || busyId === item.id}
                onClick={() => handleBuyOrEquip(item)}
                className={`w-full min-h-[44px] px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  isEquipped
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                    : isOwned
                    ? 'bg-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-violet-600 hover:bg-violet-500 text-white'
                }`}
              >
                {isEquipped ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{copy.equipped}</span>
                  </>
                ) : isOwned ? (
                  <span>{copy.equip}</span>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {copy.buy} ({item.price})
                    </span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
