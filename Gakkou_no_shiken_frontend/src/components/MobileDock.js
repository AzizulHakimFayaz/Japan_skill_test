'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthContext';
import { Home, Sparkles, Gamepad2, Trophy, User, LogIn } from 'lucide-react';

export default function MobileDock() {
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuth();

  // Don't show dock inside full-screen CBT quiz
  if ((pathname?.startsWith('/test/') || pathname?.startsWith('/ssw-test/')) && !pathname?.includes('/submit')) {
    return null;
  }

  const isHome = pathname === '/';
  const isTools = pathname?.startsWith('/tools');
  const isGameZone = pathname?.startsWith('/game-zone');
  const isLeaderboard = pathname?.includes('/leaderboard');
  const ownedSchoolSlug = user?.owned_partner_school?.slug || null;
  const profileHref = ownedSchoolSlug
    ? `/partner/${encodeURIComponent(ownedSchoolSlug)}?tab=profile`
    : '/student-portal?tab=profile';

  const isProfile =
    pathname?.startsWith('/student-portal') ||
    (ownedSchoolSlug && pathname?.startsWith(`/partner/${ownedSchoolSlug}`)) ||
    pathname?.includes('/my-results') ||
    pathname?.includes('/login') ||
    pathname?.includes('/signup');

  return (
    <nav aria-label="Mobile Navigation" className="fixed bottom-0 inset-x-0 z-50 sm:hidden bg-white/95 dark:bg-[#060913]/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800/90 shadow-lg transition-colors duration-300 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-14 max-w-lg mx-auto px-1">
        {/* Tab 1: Home */}
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
            isHome ? 'text-japan-red dark:text-japan-red font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <div className={`p-1 rounded-xl transition-all ${isHome ? 'bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red' : ''}`}>
            <Home className="w-5 h-5" />
          </div>
          <span className="text-[10px] leading-tight">Home</span>
        </Link>

        {/* Tab 2: Tools */}
        <Link
          href="/tools"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
            isTools ? 'text-japan-red dark:text-japan-red font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <div className={`p-1 rounded-xl transition-all ${isTools ? 'bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red' : ''}`}>
            <Sparkles className="w-5 h-5" />
          </div>
          <span className="text-[10px] leading-tight">Tools</span>
        </Link>

        {/* Tab 3: Game Zone */}
        <Link
          href="/game-zone"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
            isGameZone ? 'text-japan-red dark:text-japan-red font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <div className={`p-1 rounded-xl transition-all ${isGameZone ? 'bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red' : ''}`}>
            <Gamepad2 className="w-5 h-5" />
          </div>
          <span className="text-[10px] leading-tight">Game Zone</span>
        </Link>

        {/* Tab 4: Leaderboard */}
        <Link
          href="/leaderboard"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
            isLeaderboard ? 'text-amber-600 dark:text-amber-400 font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
          }`}
        >
          <div className={`p-1 rounded-xl transition-all ${isLeaderboard ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' : ''}`}>
            <Trophy className="w-5 h-5" />
          </div>
          <span className="text-[10px] leading-tight">Ranks</span>
        </Link>

        {/* Tab 5: Profile / Login (Role-aware: Sensei -> Sensei Portal Profile, Student -> Student Portal Profile) */}
        {isAuthenticated && user ? (
          <Link
            href={profileHref}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
              isProfile ? 'text-japan-red dark:text-japan-red font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl transition-all ${isProfile ? 'bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red' : ''}`}>
              <User className="w-5 h-5" />
            </div>
            <span className="text-[10px] leading-tight truncate max-w-[50px]">{user.username || 'Account'}</span>
          </Link>
        ) : (
          <Link
            href="/accounts/login"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-all ${
              isProfile ? 'text-japan-red dark:text-japan-red font-black' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
          >
            <div className={`p-1 rounded-xl transition-all ${isProfile ? 'bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red' : ''}`}>
              <LogIn className="w-5 h-5" />
            </div>
            <span className="text-[10px] leading-tight">Sign In</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
