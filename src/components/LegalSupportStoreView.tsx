import React, { useEffect, useState } from 'react';
import {
  FileText,
  HelpCircle,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { Language, SupportTicket } from '../../shared/types';
import { t, translateApiError } from '../i18n';
import { apiFetch } from '../lib/api';
import appIconImg from '/src/assets/images/playzone_app_icon_1797069665332.jpg';
import splashScreenImg from '/src/assets/images/playzone_splash_screen_1797069665636.jpg';

interface LegalSupportStoreViewProps {
  lang: Language;
  onShowToast: (msg: string) => void;
}

export function LegalSupportStoreView({ lang, onShowToast }: LegalSupportStoreViewProps) {
  const copy = t(lang);
  const [tab, setTab] = useState<'support' | 'privacy' | 'terms' | 'store'>('support');
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<'bug' | 'account' | 'safety' | 'feedback'>('feedback');
  const [message, setMessage] = useState('');

  async function loadTickets() {
    try {
      const res = await apiFetch<{ tickets: SupportTicket[] }>('/api/support/my');
      setTickets(res.tickets);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadTickets();
  }, []);

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ ticket: SupportTicket }>('/api/support', {
        method: 'POST',
        body: JSON.stringify({ subject, category, message }),
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setSubject('');
      setMessage('');
      onShowToast(lang === 'ar' ? 'تم إرسال تذكرة الدعم بنجاح!' : 'Support ticket submitted!');
    } catch (err) {
      onShowToast(translateApiError(err instanceof Error ? err.message : 'ERROR', lang));
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-blue-500/25 bg-gradient-to-br from-[#141C38] via-[#111528] to-[#0D1428] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-blue-400" />
            <span>{copy.legalStoreTitle}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            {lang === 'ar'
              ? 'مركز المساعدة وتذاكر الدعم، سياسة الخصوصية، شروط الاستخدام، وجاهزية النشر على متاجر Google Play وApp Store.'
              : 'Support center, Privacy Policy, Terms of Use, and Mobile Store Publishing Readiness.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[#090B14] border border-white/10">
          {(
            [
              ['support', lang === 'ar' ? 'الدعم الفني' : 'Support', HelpCircle],
              ['privacy', lang === 'ar' ? 'سياسة الخصوصية' : 'Privacy', ShieldCheck],
              ['terms', lang === 'ar' ? 'شروط الاستخدام' : 'Terms', FileText],
              ['store', lang === 'ar' ? 'تجهيز المتاجر' : 'Store Kit', Smartphone],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                tab === id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitTicket}
            className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'فتح تذكرة دعم جديدة' : 'Submit Support Request'}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {lang === 'ar' ? 'التصنيف' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'bug' | 'account' | 'safety' | 'feedback')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              >
                <option value="feedback">{lang === 'ar' ? 'اقتراح أو ملاحظة' : 'Feedback'}</option>
                <option value="bug">{lang === 'ar' ? 'مشكلة تقنية' : 'Technical Bug'}</option>
                <option value="account">{lang === 'ar' ? 'الحساب والعملات' : 'Account & Coins'}</option>
                <option value="safety">{lang === 'ar' ? 'الأمان والحماية' : 'Safety & Abuse'}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {lang === 'ar' ? 'الموضوع' : 'Subject'}
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {lang === 'ar' ? 'التفاصيل' : 'Message'}
              </label>
              <textarea
                rows={4}
                required
                minLength={6}
                maxLength={800}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#090B14] border border-white/15 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{lang === 'ar' ? 'إرسال الطلب' : 'Submit Ticket'}</span>
            </button>
          </form>

          <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-3">
            <h2 className="text-lg font-bold text-white">
              {lang === 'ar' ? 'تذاكري السابقة' : 'My Support Tickets'}
            </h2>
            {tickets.length === 0 ? (
              <p className="text-sm text-slate-400">
                {lang === 'ar' ? 'لا توجد تذاكر دعم مرسلة بعد.' : 'No support tickets yet.'}
              </p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {tickets.map((tk) => (
                  <div
                    key={tk.id}
                    className="p-4 rounded-xl bg-[#090B14] border border-white/10 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span>{tk.subject}</span>
                      <span className={tk.status === 'resolved' ? 'text-emerald-300' : 'text-amber-300'}>
                        {tk.status}
                      </span>
                    </div>
                    <p className="text-slate-300">{tk.message}</p>
                    {tk.adminReply && (
                      <div className="pt-1.5 border-t border-white/10 text-emerald-300 font-semibold">
                        {lang === 'ar' ? 'رد الدعم:' : 'Support Reply:'} {tk.adminReply}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'privacy' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4 text-sm text-slate-200 leading-relaxed">
          <h2 className="text-xl font-extrabold text-white">
            {lang === 'ar' ? 'سياسة الخصوصية وحماية البيانات — PlayZone' : 'PlayZone Privacy Policy'}
          </h2>
          <p>
            {lang === 'ar'
              ? '1. البيانات المجمّعة: يخزن تطبيق PlayZone فقط اسم المستخدم، الاسم الظاهر، الدولة المختارة، صورة الملف الشخصي، وإحصائيات اللعب والبطولات. كلمات المرور تُشفّر بخوارزمية scrypt ولا تُحفظ كنص صريح.'
              : '1. Data Collected: PlayZone stores only your username, display name, country, avatar/cosmetic selections, and match/tournament statistics. Passwords are hashed with scrypt and never stored in plaintext.'}
          </p>
          <p>
            {lang === 'ar'
              ? '2. الأمان والخصوصية: يمكنك تفعيل وضع الأمان للقاصرين وتقييد الرسائل الخاصة للأصدقاء فقط وحظر أي مستخدم أو الإبلاغ عن المخالفات في أي وقت. يقوم الخادم تلقائياً بتصفية الألفاظ المسيئة وحجب أرقام الهواتف والروابط الخارجية المشبوهة.'
              : '2. Safety & Controls: Users can enable Minor Safe Mode, restrict direct messages to Friends Only, block accounts, and submit abuse reports. Server-side moderation filters abusive language and external PII.'}
          </p>
          <p>
            {lang === 'ar'
              ? '3. الأذونات: لا يطلب التطبيق أذونات غير ضرورية؛ الوصول للمايكروفون يُطلب فقط عند تفعيل غرف الصوت المستقبلية وبموافقة المستخدم الصريحة.'
              : '3. Permissions: No intrusive device permissions are required. Microphone access is optional and requested only on explicit voice interaction.'}
          </p>
        </section>
      )}

      {tab === 'terms' && (
        <section className="rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4 text-sm text-slate-200 leading-relaxed">
          <h2 className="text-xl font-extrabold text-white">
            {lang === 'ar' ? 'شروط الاستخدام وقواعد اللعب العادل' : 'Terms of Use & Fair Play'}
          </h2>
          <p>
            {lang === 'ar'
              ? '1. اللعب الترفيهي والعملات الافتراضية: جميع العملات والهدايا والجوائز داخل PlayZone هي عناصر افتراضية ترفيهية بالكامل ولا تمثل أموالاً حقيقية أو مراهنات مالية بأي شكل.'
              : '1. Virtual Entertainment Only: All coins, gifts, shop outfits, and tournament prizes are strictly virtual in-app rewards with zero real-money value or gambling mechanics.'}
          </p>
          <p>
            {lang === 'ar'
              ? '2. مكافحة الغش: احتساب النتائج والنقاط يتم التحقق منه عبر الخادم لمنع تكرار الإجابات أو تعديل النقاط. أي محاولة تلاعب تؤدي إلى تقييد الحساب.'
              : '2. Anti-Cheat Integrity: Match outcomes, scores, and quest rewards are validated server-side with anti-duplicate protection.'}
          </p>
          <p>
            {lang === 'ar'
              ? '3. التصنيف العمري: المنصة مناسبة للأعمار 12+ مع التزام جميع اللاعبين باحترام المجتمع.'
              : '3. Age Rating: Rated 12+ for competitive social multiplayer and interactive puzzles.'}
          </p>
        </section>
      )}

      {tab === 'store' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white">
              {lang === 'ar' ? 'الأيقونة وشاشة البداية المعتمدة' : 'App Store Icon & Splash Preview'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#090B14] border border-white/10 text-center space-y-2">
                <img
                  src={appIconImg}
                  alt="PlayZone App Icon"
                  className="w-28 h-28 rounded-3xl mx-auto object-cover border border-violet-500/40"
                />
                <div className="text-xs font-bold text-white">1024×1024 / 512×512 Icon</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#090B14] border border-white/10 text-center space-y-2">
                <img
                  src={splashScreenImg}
                  alt="PlayZone Splash"
                  className="w-24 h-36 rounded-2xl mx-auto object-cover border border-blue-500/40"
                />
                <div className="text-xs font-bold text-white">Mobile Splash Screen</div>
              </div>
            </div>
          </section>

          <section className="lg:col-span-6 rounded-2xl border border-white/10 bg-[#111528] p-6 space-y-3 text-xs sm:text-sm text-slate-200">
            <h2 className="text-lg font-extrabold text-white">
              {lang === 'ar' ? 'بطاقة النشر (Google Play & App Store)' : 'Store Publishing Metadata'}
            </h2>
            <div className="p-3.5 rounded-xl bg-[#090B14] border border-white/10 space-y-1.5 font-mono-nums">
              <div>Package ID: app.playzone.social</div>
              <div>Age Rating: 12+ (Simulated Fantasy / Social Multiplayer)</div>
              <div>PWA Manifest & Service Worker: Active</div>
              <div>Capacitor Android / iOS Bridge: Configured</div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {lang === 'ar'
                ? 'تم إعداد ملفات الأيقونات والشعارات، شاشة البداية، ودعم التثبيت المباشر على هواتف Android وiPhone كتطبيق PWA أصلي، بالإضافة إلى إعداد Capacitor لتصدير حزمة AAB لمتجر Google Play ومشروع Xcode لمتجر App Store.'
                : 'Configured with PWA installable icons, Apple touch icons, splash screen, offline detection, and Capacitor bundle config for Android AAB and iOS App Store builds.'}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
