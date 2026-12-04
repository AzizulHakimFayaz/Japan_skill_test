'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import MobileDock from './MobileDock';
import SupportChatWidget from './SupportChatWidget';

export default function AppLayout({ children }) {
  const pathname = usePathname();
  const isQuizPage = pathname?.startsWith('/test/') || pathname?.startsWith('/ssw-test/');
  const isAuthPage =
    pathname === '/accounts/login' ||
    pathname === '/accounts/signup' ||
    pathname === '/accounts/forgot-password' ||
    pathname === '/accounts/reset-password';
  const isHomePage = pathname === '/';

  if (isQuizPage || isAuthPage) {
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />

      <main className="flex-grow pt-3 sm:pt-5 md:pt-6 lg:pt-8 pb-24 sm:pb-12 max-w-[1600px] 2xl:max-w-[1800px] w-full mx-auto px-3 sm:px-6 md:px-8 lg:px-10 xl:px-12 overflow-x-clip relative z-10">
        {children}
      </main>

      <Footer />
      <MobileDock />
      {isHomePage && <SupportChatWidget />}
    </>
  );
}
