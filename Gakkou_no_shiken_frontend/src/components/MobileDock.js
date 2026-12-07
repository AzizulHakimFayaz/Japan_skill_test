'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthContext';
import { Home, BookOpen, Gamepad2, Trophy, User, LogIn } from 'lucide-react';

export default function MobileDock() {
  const pathname = usePathname();
  const { user, isAuthenticated } = useAuth();

  // Don't show dock inside full-screen CBT quiz or live exam room
  if (
    (pathname?.startsWith('/test/') ||
      pathname?.startsWith('/ssw-test/') ||
      pathname?.startsWith('/live-exam/')) &&
    !pathname?.includes('/submit')
  ) {
    return null;
  }

  const isHome = pathname === '/';
  const isCharacters =
    pathname?.startsWith('/lessons/learn/hiragana') ||
    pathname?.startsWith('/lessons/learn/katakana');
  const isLessons = pathname?.startsWith('/lessons') && !isCharacters;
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
    <nav
      aria-label="Mobile Navigation"
      className="fixed bottom-0 inset-x-0 z-50 sm:hidden bg-white/95 dark:bg-[#060913]/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800/90 shadow-lg transition-colors duration-300 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-6 h-14 max-w-lg mx-auto px-0.5">
        {/* Tab 1: Home */}
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isHome
              ? 'text-japan-red font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
        >
          <div className={`p-1 rounded-xl transition-colors ${isHome ? 'bg-theme-surface text-japan-red' : ''}`}>
            <Home className="w-[18px] h-[18px]" />
          </div>
          <span className="text-[9.5px] leading-tight">Home</span>
        </Link>

        {/* Tab 2: Characters (あ) */}
        <Link
          href="/lessons/learn/hiragana"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isCharacters
              ? 'text-japan-red font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
        >
          <div
            className={`w-[26px] h-[26px] rounded-xl flex items-center justify-center text-[15px] font-black leading-none transition-colors ${isCharacters ? 'bg-theme-surface text-japan-red' : ''
              }`}
          >
            あ
          </div>
          <span className="text-[9.5px] leading-tight">Chars</span>
        </Link>

        {/* Tab 3: Lesson Hub */}
        <Link
          href="/lessons"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isLessons
              ? 'text-japan-red font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
        >
          <div className={`p-1 rounded-xl transition-colors ${isLessons ? 'bg-theme-surface text-japan-red' : ''}`}>
            <BookOpen className="w-[18px] h-[18px]" />
          </div>
          <span className="text-[9.5px] leading-tight">Lessons</span>
        </Link>

        {/* Tab 4: Game Zone */}
        <Link
          href="/game-zone"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isGameZone
              ? 'text-japan-red font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
        >
          <div className={`p-1 rounded-xl transition-colors ${isGameZone ? 'bg-theme-surface text-japan-red' : ''}`}>
            <Gamepad2 className="w-[18px] h-[18px]" />
          </div>
          <span className="text-[9.5px] leading-tight">Games</span>
        </Link>

        {/* Tab 5: Leaderboard */}
        <Link
          href="/leaderboard"
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isLeaderboard
              ? 'text-amber-600 dark:text-amber-400 font-black'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
            }`}
        >
          <div
            className={`p-1 rounded-xl transition-colors ${isLeaderboard ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' : ''
              }`}
          >
            <Trophy className="w-[18px] h-[18px]" />
          </div>
          <span className="text-[9.5px] leading-tight">Ranks</span>
        </Link>

        {/* Tab 6: Profile / Login */}
        {isAuthenticated && user ? (
          <Link
            href={profileHref}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isProfile
                ? 'text-japan-red font-black'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${isProfile ? 'bg-theme-surface text-japan-red' : ''}`}>
              <User className="w-[18px] h-[18px]" />
            </div>
            <span className="text-[9.5px] leading-tight truncate max-w-[46px]">{user.username || 'Account'}</span>
          </Link>
        ) : (
          <Link
            href="/accounts/login"
            className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${isProfile
                ? 'text-japan-red font-black'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
              }`}
          >
            <div className={`p-1 rounded-xl transition-colors ${isProfile ? 'bg-theme-surface text-japan-red' : ''}`}>
              <LogIn className="w-[18px] h-[18px]" />
            </div>
            <span className="text-[9.5px] leading-tight">Sign In</span>
          </Link>
        )}
      </div>
    </nav>
  );
}
