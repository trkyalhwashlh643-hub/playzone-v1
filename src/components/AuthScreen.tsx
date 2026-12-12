import React, { useState } from 'react';
import { Globe, Lock, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import heroArenaImg from '/src/assets/images/playzone_hero_arena_1797065666968.jpg';
import type { Language, UserProfile } from '../../shared/types';
import type { CountryOption } from '../../server/gameData';
import { t, translateApiError } from '../i18n';
import { apiFetch, setAuthToken } from '../lib/api';
import { PlayerAvatar, PlayZoneLogo } from './BrandAndAvatars';

interface AuthScreenProps {
  lang: Language;
  countries: CountryOption[];
  onToggleLang: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthScreen({ lang, countries, onToggleLang, onAuthenticated }: AuthScreenProps) {
  const copy = t(lang);
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState('av_nova');
  const [country, setCountry] = useState('SA');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? { username, displayName: displayName || username, password, avatarId, country }
          : { username, password };
      const res = await apiFetch<{ user: UserProfile; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'REQUEST_FAILED';
      setErrorMsg(translateApiError(code, lang));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#090B14] text-slate-100 flex flex-col">
      <header className="w-full max-w-7xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <PlayZoneLogo size={36} />
        <button
          type="button"
          onClick={onToggleLang}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-white/10 bg-[#121629] hover:bg-[#191F38] text-sm font-semibold text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Globe className="w-4 h-4 text-blue-400" />
          <span>{copy.langSwitch}</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 relative rounded-3xl overflow-hidden border border-white/10 bg-[#111528] min-h-[300px] flex flex-col justify-end">
          <img
            src={heroArenaImg}
            alt="PlayZone Arena"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090B14] via-[#090B14]/65 to-transparent" />
          <div className="relative z-10 p-8 md:p-10 space-y-4">
            <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-tight max-w-xl">
              {lang === 'ar'
                ? 'العب مع أصدقائك في غرف حية وتحديات جماعية'
                : 'Play together in live rooms and competitive challenges'}
            </h1>
            <p className="text-slate-300 text-base md:text-lg max-w-lg leading-relaxed">
              {copy.authSubtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span>{lang === 'ar' ? '43 لعبة تفاعلية' : '43 Live Games'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'غرف عامة وخاصة' : 'Public & Private Rooms'}</span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'عملات ومستويات' : 'Coins & Levels'}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#111528] p-6 md:p-8 flex flex-col justify-center">
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[#090B14] border border-white/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[44px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {copy.signUp}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[44px] rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-violet-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {copy.signIn}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.username}
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={lang === 'ar' ? 'مثال: ahmed_pro' : 'e.g. alex_pro'}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                  {copy.displayName}
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الذي يظهر للاعبين' : 'Name shown in rooms'}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                {copy.password}
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                />
                <Lock className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 end-3.5 pointer-events-none" />
              </div>
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-sm font-semibold text-slate-300 mb-1.5">
                    {copy.country}
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white focus:outline-none focus:border-violet-500"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {lang === 'ar' ? c.nameAr : c.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-sm font-semibold text-slate-300 mb-2">
                    {copy.chooseAvatar}
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { id: 'av_nova', label: lang === 'ar' ? 'نوفا' : 'Nova' },
                      { id: 'av_atlas', label: lang === 'ar' ? 'أطلس' : 'Atlas' },
                    ].map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarId(av.id)}
                        className={`min-h-[56px] p-2.5 rounded-xl border flex items-center gap-3 transition-colors ${
                          avatarId === av.id
                            ? 'border-violet-500 bg-violet-600/20 text-white'
                            : 'border-white/10 bg-[#090B14] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <PlayerAvatar avatarId={av.id} size={38} alt={av.label} />
                        <span className="text-sm font-semibold">{av.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-sm">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {mode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{mode === 'register' ? copy.createAccountBtn : copy.loginBtn}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
              {lang === 'ar' ? 'حسابات محمية وتشفير لكلمات المرور' : 'Encrypted password accounts'}
            </span>
            <button
              type="button"
              onClick={() => setMode(mode === 'register' ? 'login' : 'register')}
              className="text-violet-400 hover:text-violet-300 font-semibold"
            >
              {mode === 'register' ? copy.signIn : copy.signUp}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
