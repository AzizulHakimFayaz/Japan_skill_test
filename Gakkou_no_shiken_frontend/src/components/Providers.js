'use client';

import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { LanguageProvider } from './LanguageContext';
import { AuthProvider } from './AuthContext';
import AnimatedThemeBackground from './AnimatedThemeBackground';
import AppLayout from './AppLayout';
import CountryConfirmationBanner from './CountryConfirmationBanner';
import PartnerInviteBanner from './PartnerInviteBanner';
import SmartPopupNoticeModal from './SmartPopupNoticeModal';
import AdsterraSocialBar from './AdsterraSocialBar';
import { GamificationProvider } from './GamificationContext';

export default function Providers({ children }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AnimatedThemeBackground />
        <AuthProvider>
          <GamificationProvider>
            <AdsterraSocialBar />
            <CountryConfirmationBanner />
            <PartnerInviteBanner />
            <SmartPopupNoticeModal />
            <AppLayout>{children}</AppLayout>
          </GamificationProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

