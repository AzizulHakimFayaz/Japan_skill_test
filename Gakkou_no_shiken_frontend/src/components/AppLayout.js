'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileDock from './MobileDock';
import SupportChatWidget from './SupportChatWidget';
import CookieConsentBanner from './CookieConsentBanner';

export default function AppLayout({ children }) {
  const pathname = usePathname();
  const isQuizPage =
    pathname?.startsWith('/test/') ||
    pathname?.startsWith('/ssw-test/') ||
    pathname?.startsWith('/live-exam/');
  const isAuthPage =
    pathname === '/accounts/login' ||
    pathname === '/accounts/signup' ||
    pathname === '/accounts/forgot-password' ||
    pathname === '/accounts/reset-password';
  const isPortalPage =
    pathname?.startsWith('/student-portal') || pathname?.startsWith('/partner/');
  const isHomePage = pathname === '/';

  if (isQuizPage || isAuthPage || isPortalPage) {
    return <div className="relative z-10 min-h-[100dvh] w-full">{children}</div>;
  }

  return (
    <>
      <Navbar />

      <main
        className={`flex-grow ${
          isHomePage ? 'pt-3 sm:pt-5 lg:pt-0' : 'pt-3 sm:pt-5 md:pt-6 lg:pt-8'
        } pb-24 sm:pb-12 max-w-[1760px] 2xl:max-w-[1920px] w-full mx-auto px-3 sm:px-6 md:px-8 lg:px-8 xl:px-10 relative z-10`}
      >
        {children}
      </main>

      <Footer />
      <MobileDock />
      <CookieConsentBanner />
      {isHomePage && <SupportChatWidget />}
    </>
  );
}
