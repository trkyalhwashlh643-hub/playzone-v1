import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import type { Language } from '../../shared/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallBanner({ lang }: { lang: Language }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferredPrompt(null);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  }

  return (
    <>
      {!isOnline && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/50 px-4 py-2.5 text-xs font-bold text-amber-200 flex items-center justify-center gap-2">
          <WifiOff className="w-4 h-4" />
          <span>
            {lang === 'ar'
              ? 'أنت غير متصل بالإنترنت حالياً — يتم تشغيل الواجهة المحفوظة مؤقتاً.'
              : 'You are currently offline — running cached PWA shell.'}
          </span>
        </div>
      )}

      {deferredPrompt && !dismissed && (
        <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-r from-violet-950/70 to-blue-950/70 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm font-bold text-white">
            <Download className="w-4 h-4 text-violet-300 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'ثبّت تطبيق PlayZone على جهازك لتجربة أسرع بملء الشاشة!'
                : 'Install PlayZone on your device for full-screen mobile play!'}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleInstall}
              className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold cursor-pointer"
            >
              {lang === 'ar' ? 'تثبيت الآن' : 'Install'}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
