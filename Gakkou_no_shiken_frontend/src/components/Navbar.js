'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthContext';
import ThemeToggle from './ThemeToggle';
import LanguageSwitcher from './LanguageSwitcher';
import { useLanguage } from './LanguageContext';
import NotificationBell from './NotificationBell';
import {
  Trophy,
  Home,
  BookOpen,
  Layers,
  User,
  ExternalLink,
  Shield,
  LogIn,
  LogOut,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  HelpCircle,
  FileText,
  Bell,
  Info,
  Mail,
  Gamepad2,
  GraduationCap,
  Compass,
  Radio,
} from 'lucide-react';


export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const dropdownRef = useRef(null);
  const { user, isAuthenticated, logout } = useAuth();
  const { t } = useLanguage();
  const pathname = usePathname();

  const isActive = (path) => pathname === path;

  // Active state helpers for grouped pillars
  const isExamsActive =
    isActive('/jft-basic') ||
    isActive('/ssw-skill-test') ||
    pathname.startsWith('/jlpt') ||
    pathname.startsWith('/live-exam') ||
    pathname.startsWith('/ssw-test') ||
    pathname.startsWith('/test') ||
    pathname.startsWith('/attempt');

  const isLeaderboardActive = pathname.startsWith('/leaderboard');

  const isLearningActive =
    pathname.startsWith('/student-portal') ||
    pathname.startsWith('/lessons') ||
    pathname.startsWith('/game-zone') ||
    pathname.startsWith('/books');

  const isToolsActive =
    pathname.startsWith('/tools') ||
    pathname.startsWith('/guides') ||
    pathname.startsWith('/notices');

  const isMoreActive =
    pathname.startsWith('/partners') ||
    isActive('/how-it-works') ||
    isActive('/about') ||
    isActive('/contact');

  // Auto-close dropdowns on navigation or outside click
  useEffect(() => {
    setActiveDropdown(null);
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#060913]/95 border-b border-theme-border dark:border-slate-800 shadow-xs transition-colors duration-300">
        <nav className="max-w-[1760px] 2xl:max-w-[1920px] mx-auto px-2.5 sm:px-6 md:px-8 lg:px-8 xl:px-10 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-2.5">
        {/* Brand Logo & Mobile Left Extended Menu Button */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 min-w-0">
          {/* Mobile Extended Menu Button */}
          <button
            onClick={() => setOpen(!open)}
            aria-label="Open mobile menu"
            className="p-1.5 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/90 active:scale-95 focus:outline-none transition-[color,background-color,border-color,transform] shrink-0 cursor-pointer lg:hidden"
          >
            {open ? <X className="h-5 w-5 sm:h-6 sm:w-6" /> : <Menu className="h-5 w-5 sm:h-6 sm:w-6" />}
          </button>

          <Link href="/" className="flex items-center gap-1.5 sm:gap-2 group btn-touch-active shrink-0 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-theme-ink/40 rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/img/logo.png"
              alt="Gakkou No Shiken - JFT & SSW CBT Mock Test"
              className="h-7 sm:h-8 xl:h-10 w-auto object-contain group-hover:scale-105 transition-transform duration-300 filter drop-shadow-sm shrink-0"
            />
            <div className="flex flex-col justify-center min-w-0">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <span className="font-black text-[13px] sm:text-base xl:text-lg tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
                  Gakkou No <span className="text-japan-red">Shiken</span>
                </span>
                <span className="hidden 2xl:inline-flex items-center px-1 py-0.5 rounded-md bg-theme-surface dark:bg-theme-surface text-japan-red border border-theme-border dark:border-theme-border text-[8px] xl:text-[9px] font-black tracking-wider uppercase whitespace-nowrap">
                  CBT 2026
                </span>
              </div>
              <div className="mt-0.5 text-[8.5px] sm:text-[10px] xl:text-[11px] font-black text-japan-red tracking-tight leading-none hidden min-[360px]:flex items-center gap-1 whitespace-nowrap">
                <span>JFT &amp; SSW Mock Tests</span>
                <span className="hidden 2xl:inline text-slate-400 dark:text-slate-500 font-bold">BD&apos;s #1 Portal</span>
              </div>
            </div>
          </Link>
        </div>

        {/* Desktop Menu Navigation - Grouped Dropdown Pillars */}
        <div ref={dropdownRef} className="hidden lg:flex lg:items-center lg:gap-1 xl:gap-2 shrink-0">
          <div className="flex items-center gap-0.5 xl:gap-1.5 shrink-0">
            {/* 1. HOME DIRECT LINK */}
            <Link
              href="/"
              className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2 xl:px-3 rounded-xl flex items-center gap-1 xl:gap-1.5 whitespace-nowrap shrink-0 ${
                isActive('/')
                  ? 'text-japan-red bg-theme-surface dark:bg-theme-surface shadow-2xs'
                  : 'text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red hover:bg-theme-surface/70 dark:hover:bg-slate-800/60'
              }`}
            >
              <Home className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
              <span>{t('home')}</span>
            </Link>

            {/* 2. MOCK TESTS DROPDOWN (JFT, JLPT, SSW, Live Test) */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('exams')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'exams' ? null : 'exams')}
                className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2 xl:px-3 rounded-xl flex items-center gap-1 xl:gap-1.5 whitespace-nowrap cursor-pointer ${
                  isExamsActive
                    ? 'text-japan-red bg-theme-surface dark:bg-theme-surface shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red hover:bg-theme-surface/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                <span>Mock Tests</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'exams' ? 'rotate-180 text-japan-red' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'exams' && (
                <div className="absolute top-full left-0 pt-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="w-[300px] rounded-2xl bg-white/95 dark:bg-[#0c1222]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xl shadow-slate-900/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] space-y-1">
                    <Link
                      href="/jft-basic"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/jft-basic')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">JFT-Basic Mock Tests</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            A1–A2
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Realistic CBT exam interface with listening audio
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/jlpt"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        pathname.startsWith('/jlpt')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-theme-surface0/10 text-japan-red flex items-center justify-center shrink-0 mt-0.5">
                        <GraduationCap className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">JLPT Mock Tests</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-rose-100 dark:bg-theme-surface text-japan-red dark:text-japan-red">
                            N5–N1
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Level checker, N5–N1 guide &amp; 32,000+ mock questions
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/ssw-skill-test"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/ssw-skill-test')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-900/10 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">SSW Sector Skills</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-300">
                            CBT
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Caregiving, Food Service, Agriculture &amp; more
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/live-exam"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-colors ${
                        pathname.startsWith('/live-exam')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-japan-red text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Radio className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Live Test</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-japan-red text-white">
                            LIVE
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Scheduled daily JFT-Basic &amp; JLPT 4-section CBT exams
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 3. GLOBAL LEADERBOARD (Center Spotlight Link) */}
            <Link
              href="/leaderboard"
              className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2.5 xl:px-3.5 rounded-xl flex items-center gap-1 xl:gap-1.5 whitespace-nowrap shrink-0 ${
                isLeaderboardActive
                  ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 shadow-2xs'
                  : 'text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-slate-800/60'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0 text-amber-500" />
              <span>Leaderboard</span>
            </Link>

            {/* 4. LESSON HUB DROPDOWN */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('learning')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'learning' ? null : 'learning')}
                className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2 xl:px-3 rounded-xl flex items-center gap-1 xl:gap-1.5 whitespace-nowrap cursor-pointer ${
                  isLearningActive
                    ? 'text-japan-red bg-theme-surface dark:bg-theme-surface shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red hover:bg-theme-surface/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                <span>Lesson Hub</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'learning' ? 'rotate-180 text-japan-red' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'learning' && (
                <div className="absolute top-full left-0 pt-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="w-[315px] rounded-2xl bg-white/95 dark:bg-[#0c1222]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xl shadow-slate-900/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] space-y-1">
                    {isAuthenticated && user?.owned_partner_school?.slug ? (
                      <Link
                        href={`/partner/${encodeURIComponent(user.owned_partner_school.slug)}`}
                        onClick={() => setActiveDropdown(null)}
                        className="flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200"
                      >
                        <div className="w-8 h-8 rounded-lg bg-japan-red text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black leading-tight">Sensei Portal</span>
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-japan-red text-white">
                              SENSEI
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            Manage courses, video uploads, schedule &amp; students
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <Link
                        href="/student-portal"
                        onClick={() => setActiveDropdown(null)}
                        className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                          isActive('/student-portal')
                            ? 'bg-theme-surface dark:bg-slate-800 text-japan-red'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-japan-red text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black leading-tight">Student Portal</span>
                            <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral">
                              LMS
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            Academy video courses, schedule &amp; study dashboard
                          </p>
                        </div>
                      </Link>
                    )}

                    <Link
                      href="/lessons/path"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-colors ${
                        isActive('/lessons/path')
                          ? 'bg-theme-surface dark:bg-slate-800 text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-theme-surface dark:bg-slate-800 text-japan-red border border-theme-border dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Compass className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">30-Day Guided Path</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-japan-red text-white">
                            NEW
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Day-by-day roadmap from Hiragana to JFT-Basic &amp; SSW
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/game-zone"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/game-zone')
                          ? 'bg-slate-50 dark:bg-slate-950/40 text-slate-700'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-0.5 shadow-xs border border-slate-200 dark:border-slate-800 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/img/game_zone_icon.png"
                          alt="Japanese Game Zone"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Japanese Game Zone</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-300">
                            8 Games
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Kanji Hunter, Word Match, 3 Lives arcade
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/lessons"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/lessons')
                          ? 'bg-slate-50 dark:bg-slate-950/40 text-slate-700'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-0.5 shadow-xs border border-slate-200 dark:border-slate-800 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/img/lessons_hub_icon.png"
                          alt="Structured Lessons"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Structured Lessons</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-300">
                            N5 • N4
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          50 Vocab &amp; 30 Kanji units with audio
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/books"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/books')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-0.5 shadow-xs border border-theme-border dark:border-theme-border bg-theme-surface">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/img/daily_vocab_icon.png"
                          alt="Books & Audio"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Books &amp; Audio Reader</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-rose-100 dark:bg-theme-surface text-japan-red dark:text-japan-red">
                            26 JAC Books
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Online PDF viewer with multi-language audio
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 4. TOOLS & RESOURCES DROPDOWN */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('tools')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'tools' ? null : 'tools')}
                className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2 xl:px-3 rounded-xl flex items-center gap-1 xl:gap-1.5 whitespace-nowrap cursor-pointer ${
                  isToolsActive
                    ? 'text-japan-red bg-theme-surface dark:bg-theme-surface shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red hover:bg-theme-surface/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0" />
                <span>Tools</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'tools' ? 'rotate-180 text-japan-red' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'tools' && (
                <div className="absolute top-full left-0 pt-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="w-[305px] rounded-2xl bg-white/95 dark:bg-[#0c1222]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xl shadow-slate-900/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] space-y-1">
                    <Link
                      href="/tools"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/tools')
                          ? 'bg-slate-50 dark:bg-slate-950/40 text-slate-700'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 mt-0.5 shadow-xs border border-slate-200 dark:border-slate-800 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/img/study_tools_icon.png"
                          alt="Candidate Tools"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Candidate Tools</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-300">
                            Free
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          3D Flashcards, Particle quiz &amp; Salary calc
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/guides/jft-basic-exam-guide"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        pathname.startsWith('/guides')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-500/10 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">CBT Exam Guides</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-850 text-slate-700 dark:text-slate-300">
                            3 Guides
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Prometric registration, pass marks &amp; rules
                        </p>
                      </div>
                    </Link>

                    <Link
                      href="/notices"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-start gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/notices')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-theme-surface0/10 text-japan-red dark:text-japan-red flex items-center justify-center shrink-0 mt-0.5">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black leading-tight">Notices &amp; Materials</span>
                          <span className="text-[9px] font-black px-1.5 py-0.2 rounded-md bg-rose-100 dark:bg-theme-surface text-japan-red dark:text-japan-red">
                            Live
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Dhaka Prometric seat alerts &amp; downloads
                        </p>
                      </div>
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* 5. MORE DROPDOWN */}
            <div
              className="relative"
              onMouseEnter={() => setActiveDropdown('more')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                type="button"
                onClick={() => setActiveDropdown(activeDropdown === 'more' ? null : 'more')}
                className={`text-xs xl:text-[13px] 2xl:text-sm font-bold transition-[color,background-color,border-color,transform] duration-200 py-1.5 px-2 xl:px-2.5 rounded-xl flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  isMoreActive
                    ? 'text-japan-red bg-theme-surface dark:bg-theme-surface shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red hover:bg-theme-surface/70 dark:hover:bg-slate-800/60'
                }`}
              >
                <span>More</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    activeDropdown === 'more' ? 'rotate-180 text-japan-red' : 'text-slate-400'
                  }`}
                />
              </button>

              {activeDropdown === 'more' && (
                <div className="absolute top-full right-0 pt-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="w-[230px] rounded-2xl bg-white/95 dark:bg-[#0c1222]/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 p-2 shadow-xl shadow-slate-900/10 dark:shadow-[0_12px_40px_rgba(0,0,0,0.6)] space-y-1">
                    <Link
                      href="/partners"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-center justify-between gap-2 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        pathname.startsWith('/partners')
                          ? 'bg-slate-50/80 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <GraduationCap className="w-4 h-4 text-slate-700" />
                        <span className="text-xs font-bold">Schools &amp; LPKs</span>
                      </span>
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-300">
                        FREE
                      </span>
                    </Link>

                    <Link
                      href="/how-it-works"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/how-it-works')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <HelpCircle className="w-4 h-4 text-slate-400" />
                      <span className="text-xs font-bold">How It Works</span>
                    </Link>

                    <Link
                      href="/about"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/about')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Info className="w-4 h-4 text-slate-400" />
                      <span className="text-xs font-bold">About Us</span>
                    </Link>

                    <Link
                      href="/contact"
                      onClick={() => setActiveDropdown(null)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl transition-[color,background-color,border-color,transform] ${
                        isActive('/contact')
                          ? 'bg-theme-surface dark:bg-theme-surface text-japan-red font-bold'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <Mail className="w-4 h-4 text-slate-400" />
                      <span className="text-xs font-bold">Contact &amp; Support</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Action Utilities Group */}
          <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
            {/* Notification Bell */}
            <NotificationBell />

            {/* Language Switcher */}
            <LanguageSwitcher />

            {/* Dark Mode Theme Toggle */}
            <ThemeToggle size="compact" />

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 shrink-0"></div>

            {isAuthenticated && user ? (
              <>
                {user.owned_partner_school?.slug ? (
                  <Link
                    href={`/partner/${encodeURIComponent(user.owned_partner_school.slug)}`}
                    className="text-xs font-extrabold text-slate-800 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/70 hover:bg-slate-100 border border-slate-200 dark:border-slate-800 transition-[color,background-color,border-color,transform] py-1.5 px-2.5 rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0"
                    title="Open Sensei LMS Dashboard"
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    <span>Sensei LMS</span>
                  </Link>
                ) : (
                  <Link
                    href="/student-portal"
                    className={`text-xs font-extrabold transition-[color,background-color,border-color,transform] py-1.5 px-2.5 rounded-xl flex items-center gap-1 whitespace-nowrap shrink-0 border ${
                      isActive('/student-portal')
                        ? 'bg-japan-red text-white border-japan-red'
                        : 'text-theme-ink dark:text-theme-coral bg-theme-surface/80 dark:bg-slate-900 hover:bg-theme-surface border-theme-border dark:border-slate-700'
                    }`}
                    title="Open Student Portal"
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                    <span>Student Portal</span>
                  </Link>
                )}
                {user.is_staff && (
                  <a
                    href={`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000'}/admin/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t('admin_panel')}
                    className="text-xs xl:text-[13px] 2xl:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red transition-[color,background-color,border-color,transform] py-1.5 px-2 rounded-xl hover:bg-theme-surface/70 dark:hover:bg-slate-800/60 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Shield className="w-3.5 h-3.5 text-japan-red shrink-0" />
                    <span className="hidden 2xl:inline">{t('admin_panel')}</span>
                    <ExternalLink className="w-3 h-3 opacity-60 shrink-0 hidden 2xl:inline" />
                  </a>
                )}
                <button
                  onClick={logout}
                  title={t('sign_out')}
                  aria-label={t('sign_out')}
                  className="text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1.5 rounded-xl transition-[color,background-color,border-color,transform] border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">{t('sign_out')}</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5 xl:gap-2 shrink-0">
                <Link
                  href="/accounts/login"
                  className="text-xs xl:text-sm font-bold text-slate-700 dark:text-slate-300 hover:text-japan-red dark:hover:text-japan-red transition-colors px-2 py-1.5 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 opacity-75 shrink-0" />
                  <span>{t('sign_in')}</span>
                </Link>
                <Link
                  href="/accounts/signup"
                  className="text-xs xl:text-sm font-extrabold bg-gradient-to-r from-japan-red to-japan-redhover hover:from-japan-redhover hover:to-japan-redhover text-white px-3 xl:px-4 py-1.5 xl:py-2 rounded-xl transition-[color,background-color,border-color,transform] shadow-md shadow-japan-red/20 hover:shadow-lg hover:shadow-japan-red/30 active:scale-95 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('register')}</span>
                </Link>
              </div>
            )}
          </div>
        </div>

          {/* Mobile & Tablet Top App Actions (Language / Theme Toggle / Notification / Tablet Portal CTA) */}
          <div className="flex items-center gap-1 sm:gap-2 lg:hidden shrink-0">
            <LanguageSwitcher compact={true} />
            <ThemeToggle size="compact" />

            {/* Mobile Notification Bell */}
            <NotificationBell align="right" compact={true} />

            {/* Tablet Quick Portal / Auth CTA (640px–1023px) */}
            {isAuthenticated && user ? (
              <Link
                href={
                  user.owned_partner_school?.slug
                    ? `/partner/${encodeURIComponent(user.owned_partner_school.slug)}`
                    : '/student-portal'
                }
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border border-theme-border dark:border-slate-700 bg-theme-surface/80 dark:bg-slate-900 text-theme-ink dark:text-theme-coral hover:bg-theme-surface transition-colors whitespace-nowrap"
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>{user.owned_partner_school?.slug ? 'Sensei LMS' : 'Portal'}</span>
              </Link>
            ) : (
              <Link
                href="/accounts/login"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-japan-red text-white hover:bg-japan-redhover transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>{t('sign_in')}</span>
              </Link>
            )}
          </div>
        </nav>
      </header>

      {/* Mobile Left Slide-Over Navigation Drawer (Outside header so fixed positioning is viewport-relative) */}
      {open && (
        <div className="lg:hidden">
          {/* Dim Backdrop Overlay */}
          <div
            onClick={() => setOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 transition-opacity duration-200 animate-fade-in"
          />

          {/* Sleek Off-Canvas Left Drawer */}
          <aside
            aria-label="Mobile Navigation Menu"
            className="fixed inset-y-0 left-0 w-[300px] sm:w-[330px] max-w-[86vw] h-[100dvh] bg-white dark:bg-[#070b16] border-r border-slate-200/90 dark:border-slate-800/90 shadow-2xl z-50 flex flex-col animate-in slide-in-from-left duration-200"
          >
            {/* Drawer Header */}
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/90 flex items-center justify-between shrink-0 bg-slate-50/80 dark:bg-slate-900/60">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/img/logo.png"
                  alt="Gakkou No Shiken"
                  className="h-7 w-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-black text-slate-900 dark:text-white truncate leading-none">
                    Gakkou No <span className="text-japan-red">Shiken</span>
                  </div>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 leading-none block mt-1">
                    CBT 2026 Portal
                  </span>
                </div>
              </div>

              <button
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Scrollable Navigation Zones */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4 overscroll-contain">
              {/* Zone 1: Quick Access 2x2 Grid */}
              <div>
                <div className="px-1 mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Quick Access
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                      isActive('/')
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isActive('/')
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                    }`}>
                      <Home className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate leading-tight">{t('home')}</div>
                      <div className={`text-[10px] truncate mt-0.5 ${isActive('/') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>Overview</div>
                    </div>
                  </Link>

                  {isAuthenticated && user?.owned_partner_school?.slug ? (
                    <Link
                      href={`/partner/${encodeURIComponent(user.owned_partner_school.slug)}`}
                      onClick={() => setOpen(false)}
                      className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                        pathname.startsWith('/partner/')
                          ? 'bg-japan-red text-white border-japan-red shadow-xs'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          pathname.startsWith('/partner/')
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate leading-tight">Sensei</div>
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            pathname.startsWith('/partner/') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Academy LMS
                        </div>
                      </div>
                    </Link>
                  ) : (
                    <Link
                      href="/student-portal"
                      onClick={() => setOpen(false)}
                      className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                        pathname.startsWith('/student-portal')
                          ? 'bg-japan-red text-white border-japan-red shadow-xs'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          pathname.startsWith('/student-portal')
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate leading-tight">Portal</div>
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            pathname.startsWith('/student-portal') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Student LMS
                        </div>
                      </div>
                    </Link>
                  )}

                  <Link
                    href="/live-exam"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                      pathname.startsWith('/live-exam')
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        pathname.startsWith('/live-exam')
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                      }`}
                    >
                      <Radio className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate leading-tight">Live Exam</div>
                      <div
                        className={`text-[10px] font-semibold truncate mt-0.5 ${
                          pathname.startsWith('/live-exam') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Daily CBT
                      </div>
                    </div>
                  </Link>

                  <Link
                    href="/lessons/path"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                      pathname.startsWith('/lessons/path')
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        pathname.startsWith('/lessons/path')
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                      }`}
                    >
                      <Compass className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate leading-tight">30-Day Path</div>
                      <div
                        className={`text-[10px] font-semibold truncate mt-0.5 ${
                          pathname.startsWith('/lessons/path') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Day-by-Day
                      </div>
                    </div>
                  </Link>

                  <Link
                    href="/game-zone"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                      pathname.startsWith('/game-zone')
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      pathname.startsWith('/game-zone')
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-japan-red'
                    }`}>
                      <Gamepad2 className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate leading-tight">Game Zone</div>
                      <div className={`text-[10px] font-semibold truncate mt-0.5 ${pathname.startsWith('/game-zone') ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>8 Games</div>
                    </div>
                  </Link>

                  <Link
                    href="/leaderboard"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-2xl border transition-colors flex items-center gap-2.5 ${
                      isLeaderboardActive
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isLeaderboardActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-amber-500'
                    }`}>
                      <Trophy className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate leading-tight">{t('leaderboard')}</div>
                      <div className={`text-[10px] font-semibold truncate mt-0.5 ${isLeaderboardActive ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'}`}>Ranks &amp; Fame</div>
                    </div>
                  </Link>
                </div>
              </div>

              {/* Zone 2: Mock Exams (Grouped Card) */}
              <div>
                <div className="px-1 mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Mock Exams
                </div>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 divide-y divide-slate-200/70 dark:divide-slate-800/80 overflow-hidden">
                  <Link
                    href="/jft-basic"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                      isActive('/jft-basic')
                        ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <BookOpen className="w-3.5 h-3.5 text-japan-red" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-xs font-extrabold block truncate leading-tight">{t('jft_basic')}</span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">A1–A2 CBT Mock Tests</span>
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>

                  <Link
                    href="/jlpt"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                      pathname.startsWith('/jlpt')
                        ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-3.5 h-3.5 text-japan-red" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-xs font-extrabold flex items-center gap-1.5 leading-tight">
                          <span className="truncate">JLPT Mock Tests</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-japan-red shrink-0" />
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">N5 to N1 Official Format</span>
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>

                  <Link
                    href="/ssw-skill-test"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                      isActive('/ssw-skill-test')
                        ? 'bg-theme-surface dark:bg-theme-surface text-japan-red'
                        : 'text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <Layers className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-xs font-extrabold block truncate leading-tight">{t('ssw_skills')}</span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate mt-0.5">Specified Skilled Worker</span>
                      </span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                </div>
              </div>

              {/* Zone 3: Study Suite 2x2 Grid */}
              <div>
                <div className="px-1 mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Study Suite
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/lessons"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-xl border transition-[color,background-color,border-color,transform] ${
                      pathname.startsWith('/lessons')
                        ? 'bg-theme-surface dark:bg-theme-surface border-theme-border dark:border-theme-border text-japan-red'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-japan-red shrink-0" />
                      <span className="text-xs font-extrabold truncate">Lessons</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">80 Curriculum Units</div>
                  </Link>

                  <Link
                    href="/books"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-xl border transition-[color,background-color,border-color,transform] ${
                      pathname.startsWith('/books')
                        ? 'bg-theme-surface dark:bg-theme-surface border-theme-border dark:border-theme-border text-japan-red'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-theme-ink dark:text-theme-coral shrink-0" />
                      <span className="text-xs font-extrabold truncate">PDF Books</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">Textbooks &amp; Audio</div>
                  </Link>

                  <Link
                    href="/tools"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-xl border transition-[color,background-color,border-color,transform] ${
                      pathname.startsWith('/tools')
                        ? 'bg-theme-surface dark:bg-theme-surface border-theme-border dark:border-theme-border text-japan-red'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="text-xs font-extrabold truncate">Study Tools</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">Flashcards &amp; Drills</div>
                  </Link>

                  <Link
                    href="/guides/jft-basic-exam-guide"
                    onClick={() => setOpen(false)}
                    className={`p-2.5 rounded-xl border transition-[color,background-color,border-color,transform] ${
                      pathname.startsWith('/guides')
                        ? 'bg-theme-surface dark:bg-theme-surface border-theme-border dark:border-theme-border text-japan-red'
                        : 'bg-white dark:bg-slate-900/60 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span className="text-xs font-extrabold truncate">Exam Guides</span>
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">3 CBT Blueprints</div>
                  </Link>
                </div>
              </div>

              {/* Zone 4: Community & Support */}
              <div>
                <div className="px-1 mb-2 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  Community &amp; Support
                </div>
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/40 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                  <Link
                    href="/notices"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 text-xs font-bold transition-colors flex items-center justify-between ${
                      pathname.startsWith('/notices')
                        ? 'bg-japan-red/10 dark:bg-rose-950/50 text-japan-red border-l-4 border-japan-red'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Bell className={`w-3.5 h-3.5 shrink-0 ${pathname.startsWith('/notices') ? 'text-japan-red' : 'text-slate-500 dark:text-slate-400'}`} />
                      <span>Notices &amp; Materials</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>

                  <Link
                    href="/partners"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 text-xs font-bold transition-colors flex items-center justify-between ${
                      pathname.startsWith('/partners')
                        ? 'bg-japan-red/10 dark:bg-rose-950/50 text-japan-red border-l-4 border-japan-red'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <GraduationCap className={`w-3.5 h-3.5 shrink-0 ${pathname.startsWith('/partners') ? 'text-japan-red' : 'text-theme-ink dark:text-theme-coral'}`} />
                      <span>Schools &amp; LPKs</span>
                    </span>
                    <span className="text-[10px] font-bold text-theme-ink dark:text-theme-coral">Partner Free</span>
                  </Link>

                  <Link
                    href="/how-it-works"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2.5 text-xs font-bold transition-colors flex items-center justify-between ${
                      isActive('/how-it-works')
                        ? 'bg-japan-red/10 dark:bg-rose-950/50 text-japan-red border-l-4 border-japan-red'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <HelpCircle className={`w-3.5 h-3.5 shrink-0 ${isActive('/how-it-works') ? 'text-japan-red' : 'text-slate-500 dark:text-slate-400'}`} />
                      <span>How It Works</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </Link>
                </div>

                {/* Compact 2-Column Utility Links */}
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <Link
                    href="/about"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
                      isActive('/about')
                        ? 'bg-japan-red text-white border-japan-red'
                        : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Info className={`w-3.5 h-3.5 shrink-0 ${isActive('/about') ? 'text-white' : 'text-slate-400'}`} />
                    <span>About Us</span>
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setOpen(false)}
                    className={`px-3 py-2 rounded-xl border text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 ${
                      isActive('/contact')
                        ? 'bg-japan-red text-white border-japan-red'
                        : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Mail className={`w-3.5 h-3.5 shrink-0 ${isActive('/contact') ? 'text-white' : 'text-slate-400'}`} />
                    <span>Contact</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Drawer Footer Account Area */}
            <div className="p-3 border-t border-slate-100 dark:border-slate-800/90 shrink-0 bg-slate-50/80 dark:bg-slate-900/60">
              {isAuthenticated && user ? (
                (() => {
                  const isSensei = Boolean(user.owned_partner_school?.slug);
                  const profileHref = isSensei
                    ? `/partner/${encodeURIComponent(user.owned_partner_school.slug)}?tab=profile`
                    : '/student-portal?tab=profile';
                  const rawImg = isSensei
                    ? user.owned_partner_school?.logo_url || user.avatar_url
                    : user.avatar_url;
                  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
                  const avatarSrc = rawImg
                    ? rawImg.startsWith('http')
                      ? rawImg
                      : `${apiBase.replace(/\/$/, '')}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`
                    : null;

                  return (
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        href={profileHref}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 min-w-0 group"
                      >
                        {avatarSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarSrc}
                            alt={user.username || 'Profile'}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-japan-red text-white text-xs font-black flex items-center justify-center shrink-0">
                            {user.username?.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <strong className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-japan-red transition-colors truncate block leading-tight">
                            {user.username}
                          </strong>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block mt-0.5">
                            {isSensei ? 'Sensei Profile' : 'My Profile'}
                          </span>
                        </div>
                      </Link>

                      <button
                        onClick={() => {
                          logout();
                          setOpen(false);
                        }}
                        className="text-[11px] font-bold bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <LogOut className="w-3 h-3" />
                        <span>{t('sign_out')}</span>
                      </button>
                    </div>
                  );
                })()
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/accounts/login"
                    onClick={() => setOpen(false)}
                    className="text-center font-bold text-slate-800 dark:text-slate-200 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-[color,background-color,border-color,transform] text-xs flex items-center justify-center gap-1"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t('sign_in')}</span>
                  </Link>
                  <Link
                    href="/accounts/signup"
                    onClick={() => setOpen(false)}
                    className="text-center font-extrabold bg-gradient-to-r from-japan-red to-japan-redhover text-white py-2 rounded-xl shadow-xs transition-[color,background-color,border-color,transform] text-xs flex items-center justify-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('register')}</span>
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
