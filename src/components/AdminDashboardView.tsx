import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  Gamepad2,
  KeyRound,
  MessageSquare,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminDashboardSnapshot,
  DifficultyLevel,
  GameId,
  Language,
  UserProfile,
  UserRole,
} from '../../shared/types';
import type { GameCatalogEntry } from '../../server/gameData';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';

interface AdminDashboardViewProps {
  lang: Language;
  currentUser: UserProfile;
  gamesCatalog: GameCatalogEntry[];
  onUserUpdated: (user: UserProfile) => void;
  onCatalogRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export function AdminDashboardView({
  lang,
  gamesCatalog,
  onUserUpdated,
  onCatalogRefresh,
  onShowToast,
}: AdminDashboardViewProps) {
  const copy = t(lang);
  const [status, setStatus] = useState<{
    isAdmin: boolean;
    hasClaimedAdmin: boolean;
    envPasscodeConfigured: boolean;
  } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [snapshot, setSnapshot] = useState<AdminDashboardSnapshot | null>(null);
  const [tab, setTab] = useState<'overview' | 'users' | 'games' | 'clans' | 'moderation'>('overview');

  // Custom question form state
  const [qGame, setQGame] = useState<GameId>('ar2_smart_detective');
  const [qDiff, setQDiff] = useState<DifficultyLevel>('beginner');
  const [qPrompt, setQPrompt] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qOpt4, setQOpt4] = useState('');
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState('');

  const [replyByTicket, setReplyByTicket] = useState<Record<string, string>>({});

  async function loadStatusAndDashboard() {
    try {
      const st = await apiFetch<{
        isAdmin: boolean;
        hasClaimedAdmin: boolean;
        envPasscodeConfigured: boolean;
      }>('/api/admin/status');
      setStatus(st);
      if (st.isAdmin) {
        const dash = await apiFetch<{ snapshot: AdminDashboardSnapshot }>('/api/admin/dashboard');
        setSnapshot(dash.snapshot);
      }
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadStatusAndDashboard();
  }, []);

  async function handleClaimOrUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!status) return;
    const isClaimMode = !status.hasClaimedAdmin && !status.envPasscodeConfigured;
    const endpoint = isClaimMode ? '/api/admin/claim' : '/api/admin/unlock';
    try {
      const res = await apiFetch<{ user: UserProfile }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      onUserUpdated(res.user);
      setPasscode('');
      onShowToast(
        isClaimMode
          ? lang === 'ar'
            ? 'تم تفعيل صلاحيات الإدارة لهذا الحساب!'
            : 'Admin console initialized and unlocked!'
          : lang === 'ar'
          ? 'تم فتح لوحة الإدارة'
          : 'Admin console unlocked',
      );
      loadStatusAndDashboard();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleUpdateUser(
    targetId: string,
    patch: { role?: UserRole; isBanned?: boolean; coinsDelta?: number },
  ) {
    try {
      await apiFetch(`/api/admin/users/${targetId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      loadStatusAndDashboard();
      onShowToast(lang === 'ar' ? 'تم تحديث بيانات المستخدم' : 'User updated');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleToggleGame(gameId: GameId) {
    try {
      await apiFetch(`/api/admin/games/${gameId}/toggle`, { method: 'POST' });
      onCatalogRefresh();
      loadStatusAndDashboard();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleAddQuestion(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/questions', {
        method: 'POST',
        body: JSON.stringify({
          gameType: qGame,
          difficulty: qDiff,
          promptAr: qPrompt,
          options: [qOpt1, qOpt2, qOpt3, qOpt4].filter((x) => x.trim().length > 0),
          correctIndex: qCorrect,
          explanationAr: qExplanation,
        }),
      });
      setQPrompt('');
      setQOpt1('');
      setQOpt2('');
      setQOpt3('');
      setQOpt4('');
      setQExplanation('');
      loadStatusAndDashboard();
      onShowToast(lang === 'ar' ? 'تمت إضافة السؤال بنجاح!' : 'Custom question added!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleDeleteQuestion(id: string) {
    try {
      await apiFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
      loadStatusAndDashboard();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleDeleteClan(id: string) {
    try {
      await apiFetch(`/api/admin/clans/${id}`, { method: 'DELETE' });
      loadStatusAndDashboard();
      onShowToast(lang === 'ar' ? 'تم حذف الكلان' : 'Clan deleted');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleReviewReport(id: string, decision: 'resolved' | 'dismissed') {
    try {
      await apiFetch(`/api/admin/reports/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ status: decision, resolutionNote: `Reviewed: ${decision}` }),
      });
      loadStatusAndDashboard();
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  async function handleResolveTicket(id: string) {
    try {
      await apiFetch(`/api/admin/tickets/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ adminReply: replyByTicket[id] || '' }),
      });
      loadStatusAndDashboard();
      onShowToast(lang === 'ar' ? 'تم إغلاق التذكرة والرد عليها' : 'Ticket resolved');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  if (!status) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#111528] p-12 text-center text-sm text-slate-400">
        {lang === 'ar' ? 'جاري التحقق من صلاحيات الإدارة...' : 'Checking admin privileges...'}
      </div>
    );
  }

  if (!status.isAdmin) {
    const isFirstClaim = !status.hasClaimedAdmin && !status.envPasscodeConfigured;
    return (
      <div className="max-w-lg mx-auto rounded-3xl border border-violet-500/30 bg-[#111528] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center">
            <KeyRound className="w-6 h-6 text-violet-300" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">{copy.adminTitle}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {isFirstClaim
                ? lang === 'ar'
                  ? 'التفعيل الأولي: أنشئ رمز مرور الإدارة (6+ أحرف) لتعيين هذا الحساب كمسؤول رئيسي.'
                  : 'First-run setup: set an Admin Passcode (6+ chars) to bind primary admin role to this account.'
                : lang === 'ar'
                ? 'أدخل رمز الإدارة المصرح به لفتح لوحة التحكم الكاملة.'
                : 'Enter the authorized admin passcode to unlock console access.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleClaimOrUnlock} className="space-y-4">
          <input
            type="password"
            required
            minLength={6}
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={
              isFirstClaim
                ? lang === 'ar'
                  ? 'اختر رمز مرور للإدارة (6 أحرف فأكثر)'
                  : 'Choose admin passcode (min 6 chars)'
                : lang === 'ar'
                ? 'أدخل رمز مرور الإدارة'
                : 'Enter admin passcode'
            }
            className="w-full min-h-[46px] px-4 rounded-xl bg-[#090B14] border border-white/15 text-white text-sm"
          />
          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-extrabold cursor-pointer"
          >
            {isFirstClaim
              ? lang === 'ar'
                ? 'تفعيل لوحة الإدارة وحفظ الرمز'
                : 'Claim & Initialize Admin'
              : lang === 'ar'
              ? 'فتح لوحة الإدارة'
              : 'Unlock Admin Console'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-violet-500/25 bg-gradient-to-br from-[#161B36] via-[#111528] to-[#0D1428] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-violet-400" />
            <span>{copy.adminTitle}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {lang === 'ar'
              ? 'إدارة الحسابات، الكلانات، تفعيل/تعطيل الألعاب، الأسئلة المباشرة، البلاغات وتذاكر الدعم.'
              : 'Manage accounts, clans, game availability, live custom questions, reports, and support tickets.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#090B14] border border-white/10">
          {(
            [
              ['overview', lang === 'ar' ? 'الإحصائيات' : 'Overview'],
              ['users', lang === 'ar' ? 'المستخدمون' : 'Users'],
              ['games', lang === 'ar' ? 'الألعاب والأسئلة' : 'Games & Qs'],
              ['clans', lang === 'ar' ? 'الكلانات' : 'Clans'],
              ['moderation', lang === 'ar' ? 'البلاغات والدعم' : 'Reports & Support'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {snapshot && tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: lang === 'ar' ? 'إجمالي اللاعبين' : 'Total Users', val: snapshot.stats.totalUsers },
              { label: lang === 'ar' ? 'المتصلون الآن' : 'Online Now', val: snapshot.stats.onlineUsers },
              { label: lang === 'ar' ? 'المباريات المسجلة' : 'Matches', val: snapshot.stats.totalMatches },
              { label: lang === 'ar' ? 'البلاغات المعلقة' : 'Pending Reports', val: snapshot.stats.pendingReports },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-white/10 bg-[#111528] p-4">
                <div className="text-xs text-slate-400">{card.label}</div>
                <div className="text-2xl font-extrabold text-white font-mono-nums mt-1">
                  {card.val}
                </div>
              </div>
            ))}
          </div>

          <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-400" />
              <span>{lang === 'ar' ? 'سجل التدقيق والأمان المباشر' : 'Live Security & Audit Logs'}</span>
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto text-xs font-mono-nums">
              {snapshot.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-200">{log.summary}</span>
                  <span className="text-slate-500 shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {snapshot && tab === 'users' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-400" />
            <span>{lang === 'ar' ? 'إدارة الحسابات والصلاحيات' : 'User Accounts Management'}</span>
          </h2>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
            {snapshot.users.map((u) => (
              <div
                key={u.id}
                className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-white text-sm">
                    {u.displayName}{' '}
                    <span className="text-xs text-slate-400 font-normal">@{u.username}</span>
                    {u.isBanned && (
                      <span className="ms-2 text-[11px] font-bold text-rose-400">[BANNED]</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-nums">
                    Role: {u.role} · Coins: {u.coins} · Rank: {u.rankPoints} ({u.rankTier})
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateUser(u.id, { coinsDelta: 250 })}
                    className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Coins className="w-3.5 h-3.5" /> +250
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateUser(u.id, {
                        role: u.role === 'moderator' ? 'user' : 'moderator',
                      })
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-blue-600/20 border border-blue-500/35 text-blue-200 text-xs font-bold cursor-pointer"
                  >
                    {u.role === 'moderator' ? 'Set User' : 'Make Mod'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateUser(u.id, { isBanned: !u.isBanned })}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      u.isBanned
                        ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/35'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{u.isBanned ? 'Unban' : 'Ban'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {snapshot && tab === 'games' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-violet-400" />
              <span>{lang === 'ar' ? 'تفعيل / تعطيل الألعاب' : 'Enable / Disable Games'}</span>
            </h2>
            <div className="space-y-2 max-h-[480px] overflow-y-auto">
              {gamesCatalog.map((g) => {
                const disabled = snapshot.disabledGames.includes(g.id);
                return (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="text-xs sm:text-sm font-bold text-white">
                      {lang === 'ar' ? g.nameAr : g.nameEn}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleGame(g.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                        disabled
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      }`}
                    >
                      {disabled
                        ? lang === 'ar'
                          ? 'معطلة (اضغط للتفعيل)'
                          : 'Disabled (Enable)'
                        : lang === 'ar'
                        ? 'مفعلة'
                        : 'Enabled'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'ar' ? 'إضافة سؤال عربي مباشر' : 'Add Live Arabic Question'}</span>
            </h2>
            <form onSubmit={handleAddQuestion} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qGame}
                  onChange={(e) => setQGame(e.target.value as GameId)}
                  className="min-h-[40px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                >
                  {gamesCatalog
                    .filter((g) => g.category === 'arabic' || g.category === 'arabic_v2')
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nameAr}
                      </option>
                    ))}
                </select>
                <select
                  value={qDiff}
                  onChange={(e) => setQDiff(e.target.value as DifficultyLevel)}
                  className="min-h-[40px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                >
                  <option value="beginner">{copy.difficultyBeginner}</option>
                  <option value="intermediate">{copy.difficultyIntermediate}</option>
                  <option value="hard">{copy.difficultyHard}</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder={lang === 'ar' ? 'نص السؤال...' : 'Question prompt...'}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={qOpt1}
                  onChange={(e) => setQOpt1(e.target.value)}
                  placeholder="Option 1"
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                />
                <input
                  type="text"
                  required
                  value={qOpt2}
                  onChange={(e) => setQOpt2(e.target.value)}
                  placeholder="Option 2"
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                />
                <input
                  type="text"
                  value={qOpt3}
                  onChange={(e) => setQOpt3(e.target.value)}
                  placeholder="Option 3"
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                />
                <input
                  type="text"
                  value={qOpt4}
                  onChange={(e) => setQOpt4(e.target.value)}
                  placeholder="Option 4"
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qCorrect}
                  onChange={(e) => setQCorrect(Number(e.target.value))}
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                >
                  <option value={0}>Correct: #1</option>
                  <option value={1}>Correct: #2</option>
                  <option value={2}>Correct: #3</option>
                  <option value={3}>Correct: #4</option>
                </select>
                <input
                  type="text"
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder={lang === 'ar' ? 'شرح مختصر...' : 'Explanation...'}
                  className="min-h-[38px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ السؤال في البنك المباشر' : 'Save Live Question'}
              </button>
            </form>

            {snapshot.customQuestions.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pt-3 border-t border-white/10">
                {snapshot.customQuestions.map((cq) => (
                  <div
                    key={cq.id}
                    className="p-2.5 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="truncate text-slate-200">
                      [{cq.gameType}] {cq.promptAr}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(cq.id)}
                      className="text-rose-400 hover:text-rose-300 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {snapshot && tab === 'clans' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            {lang === 'ar' ? 'إدارة الكلانات' : 'Clans Moderation'} ({snapshot.clans.length})
          </h2>
          {snapshot.clans.length === 0 ? (
            <p className="text-sm text-slate-400">
              {lang === 'ar' ? 'لا توجد كلانات مسجلة حالياً.' : 'No clans created yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {snapshot.clans.map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white text-sm">
                      {c.name} [{c.tag}]
                    </div>
                    <div className="text-xs text-slate-400 font-mono-nums">
                      {c.memberCount} members · {c.totalPoints} pts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteClan(c.id)}
                    className="min-h-[36px] px-3 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'حذف' : 'Delete'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {snapshot && tab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>{lang === 'ar' ? 'مراجعة البلاغات' : 'Abuse Reports'}</span>
            </h2>
            {snapshot.reports.length === 0 ? (
              <p className="text-xs text-slate-400">
                {lang === 'ar' ? 'لا توجد بلاغات.' : 'No reports submitted.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {snapshot.reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>{rep.reason}</span>
                      <span className="text-amber-300">{rep.status}</span>
                    </div>
                    <p className="text-slate-300">{rep.details || '—'}</p>
                    {rep.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleReviewReport(rep.id, 'resolved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewReport(rep.id, 'dismissed')}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-bold cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/10 bg-[#111528] p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-400" />
              <span>{lang === 'ar' ? 'تذاكر الدعم الفني' : 'Support Tickets'}</span>
            </h2>
            {snapshot.tickets.length === 0 ? (
              <p className="text-xs text-slate-400">
                {lang === 'ar' ? 'لا توجد تذاكر دعم.' : 'No support tickets.'}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {snapshot.tickets.map((tk) => (
                  <div
                    key={tk.id}
                    className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>
                        [{tk.category}] {tk.subject} (@{tk.username})
                      </span>
                      <span className={tk.status === 'resolved' ? 'text-emerald-300' : 'text-amber-300'}>
                        {tk.status}
                      </span>
                    </div>
                    <p className="text-slate-300">{tk.message}</p>
                    {tk.status === 'open' ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={replyByTicket[tk.id] || ''}
                          onChange={(e) =>
                            setReplyByTicket({ ...replyByTicket, [tk.id]: e.target.value })
                          }
                          placeholder={lang === 'ar' ? 'اكتب رد الإدارة...' : 'Admin reply...'}
                          className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#111528] border border-white/15 text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleResolveTicket(tk.id)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Resolve</span>
                        </button>
                      </div>
                    ) : (
                      tk.adminReply && (
                        <div className="text-emerald-300">Reply: {tk.adminReply}</div>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
