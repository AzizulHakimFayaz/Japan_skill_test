'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Cookie, X } from 'lucide-react';
import { getCookieConsent, setCookieConsent } from '@/lib/cookies';

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = getCookieConsent();
    if (!existing) {
      const timer = setTimeout(() => setVisible(true), 600);
      return () => clearTimeout(timer);
    }
  }, []);

  if (!visible) return null;

  const choose = (mode) => {
    setCookieConsent(mode);
    setVisible(false);
  };

  return (
    <aside
      role="dialog"
      aria-label="Cookie preferences"
      className="fixed bottom-16 sm:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:max-w-md z-50 rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 shadow-xl p-4 sm:p-5 no-print"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-theme-surface dark:bg-slate-800 text-japan-red flex items-center justify-center shrink-0 mt-0.5 border border-theme-border/80 dark:border-slate-700">
            <Cookie className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
              We use cookies
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Cookies save your theme, language, and login preferences, and help keep mock exams free via our ad partners.{' '}
              <Link
                href="/privacy"
                className="font-semibold text-japan-red dark:text-theme-coral hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red rounded-xs"
              >
                Privacy policy
              </Link>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => choose('essential')}
          aria-label="Close cookie notice"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3.5 flex items-center gap-2 justify-end">
        <button
          type="button"
          onClick={() => choose('essential')}
          className="px-3.5 py-2 rounded-xl border border-theme-border dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
        >
          Essential only
        </button>
        <button
          type="button"
          onClick={() => choose('all')}
          className="px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
        >
          Accept all
        </button>
      </div>
    </aside>
  );
}
