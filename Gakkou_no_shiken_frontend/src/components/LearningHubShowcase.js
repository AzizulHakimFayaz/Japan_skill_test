'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  ArrowRight,
  Flame,
  Compass,
  ShieldCheck,
  Award,
  BookOpen,
  GraduationCap,
  Briefcase,
  BookMarked,
  FileText,
  Building2,
  Trophy,
  Layers,
  Radio,
} from 'lucide-react';

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'mocktests', label: 'Mock Tests' },
  { id: 'study', label: 'Lessons & Books' },
  { id: 'games_tools', label: 'Games & Tools' },
  { id: 'academies', label: 'Schools & Info' },
];

const SUITE_CARDS = [
  {
    id: 'jft-basic',
    category: 'mocktests',
    tier: 'primary',
    href: '/jft-basic',
    title: 'JFT-Basic Mock Tests',
    mobileTitle: 'JFT-Basic',
    badge: 'A1 • A2 CBT',
    desc: 'Authentic Prometric CBT simulator with native listening audio & instant 250-point CEFR score.',
    mobileSub: 'A2 CBT • 4 Sections',
    cta: 'Start JFT-Basic',
    mobileCta: 'Start',
    meta: '4 Sections',
    ctaStyle: 'primary',
    icon: BookOpen,
    iconCls: 'bg-japan-red text-white',
  },
  {
    id: 'jlpt',
    category: 'mocktests',
    tier: 'primary',
    href: '/jlpt',
    title: 'JLPT Mock Hub',
    mobileTitle: 'JLPT N5–N1',
    badge: 'N5 – N1 • New',
    desc: '3-min level checker, N5–N1 difficulty guide & 32,800+ questions with 7-language explanations.',
    mobileSub: '1,935 Mock Sets',
    cta: 'Explore JLPT',
    mobileCta: 'Explore',
    meta: '1,935 Sets',
    ctaStyle: 'primary',
    icon: GraduationCap,
    iconCls: 'bg-slate-900 dark:bg-slate-800 text-white group-hover:bg-japan-red',
  },
  {
    id: 'ssw',
    category: 'mocktests',
    tier: 'primary',
    href: '/ssw-skill-test',
    title: 'SSW Skill Tests',
    mobileTitle: 'SSW Skills',
    badge: 'Specified Skilled',
    desc: 'Sector-specific CBT mock exams for Caregiving, Food Service, Agriculture & Construction.',
    mobileSub: 'Work Visa • 12 Sectors',
    cta: 'Practice SSW',
    mobileCta: 'Practice',
    meta: 'Work Visa',
    ctaStyle: 'ink',
    icon: Briefcase,
    iconCls: 'bg-theme-surface dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-theme-ink dark:text-theme-coral',
  },
  {
    id: 'lessons',
    category: 'study',
    tier: 'secondary',
    href: '/lessons',
    title: 'Lessons Hub',
    mobileTitle: 'Lessons',
    badge: '80 Units',
    desc: '50 Vocab & 30 Kanji units with native audio & 7-language meanings.',
    mobileSub: '80 Units • N5–N4',
    cta: 'Start Lessons',
    mobileCta: 'Study',
    meta: 'N5 • N4',
    ctaStyle: 'ink',
    img: '/img/lessons_hub_icon.png',
  },
  {
    id: 'game-zone',
    category: 'games_tools',
    tier: 'secondary',
    href: '/game-zone',
    title: 'Game Zone',
    mobileTitle: 'Game Zone',
    badge: '8 Games',
    badgeIcon: Flame,
    desc: 'Kanji Hunter, Word Match, Sentence Builder & Arcade Ranks.',
    mobileSub: '8 Arcade Modes',
    cta: 'Play Now',
    mobileCta: 'Play',
    meta: 'Arcade',
    ctaStyle: 'ink',
    img: '/img/game_zone_icon.png',
  },
  {
    id: 'tools',
    category: 'games_tools',
    tier: 'secondary',
    href: '/tools',
    title: 'Study Tools',
    mobileTitle: 'Study Tools',
    badge: 'Free Tools',
    badgeIcon: Compass,
    desc: 'Flashcards, Particle Drills, JAC Textbooks & Salary Calculator.',
    mobileSub: 'Free Utilities',
    cta: 'Open Tools',
    mobileCta: 'Open',
    meta: 'Utilities',
    ctaStyle: 'ink',
    img: '/img/study_tools_icon.png',
  },
  {
    id: 'live-exam',
    category: 'mocktests',
    tier: 'secondary',
    href: '/live-exam',
    title: 'Daily Live Exams',
    mobileTitle: 'Live Exam',
    badge: 'Daily · Live',
    desc: 'Scheduled daily JFT-Basic & JLPT 4-section CBT exams with 10-min alerts & live rankings.',
    mobileSub: 'Daily Live CBT',
    cta: 'Enter Live Arena',
    mobileCta: 'Live',
    meta: 'JFT & JLPT',
    ctaStyle: 'primary',
    icon: Radio,
    iconCls: 'bg-japan-red text-white',
  },
  {
    id: 'learning-path',
    category: 'study',
    tier: 'extra',
    href: '/lessons/path',
    title: '30-Day Guided Path',
    mobileTitle: '30-Day Path',
    badge: 'Day-by-Day',
    desc: 'Structured 5-phase roadmap from Hiragana to JFT-Basic A2 & SSW with milestone tests.',
    mobileSub: '30-Day Roadmap',
    cta: 'Start 30-Day Path',
    mobileCta: 'Start',
    meta: '5 Phases',
    ctaStyle: 'primary',
    icon: Compass,
    iconCls: 'bg-japan-red text-white',
  },
  {
    id: 'about',
    category: 'academies',
    tier: 'extra',
    href: '/about',
    title: 'About Us',
    mobileTitle: 'About Us',
    badge: 'Verified',
    badgeIcon: Award,
    desc: 'Prometric fidelity, audio engine, partner schools & mission.',
    mobileSub: '100% Match',
    cta: 'Learn More',
    mobileCta: 'View',
    meta: '100% Match',
    ctaStyle: 'primary',
    icon: ShieldCheck,
    iconCls: 'bg-theme-surface dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-theme-ink dark:text-theme-coral',
  },
  // Extra rich cards shown when specific category tabs are active
  {
    id: 'all-tests',
    category: 'mocktests',
    tier: 'extra',
    href: '/tests',
    title: 'All Practice Sets',
    mobileTitle: 'All Sets',
    badge: 'Full Catalog',
    desc: 'Browse every JFT-Basic, JLPT & SSW mock exam with filters and search.',
    mobileSub: 'Browse All',
    cta: 'View All Tests',
    mobileCta: 'Browse',
    meta: 'Catalog',
    ctaStyle: 'ink',
    icon: Layers,
    iconCls: 'bg-theme-surface dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-theme-ink dark:text-theme-coral',
  },
  {
    id: 'books',
    category: 'study',
    tier: 'extra',
    href: '/books',
    title: '26 JAC PDF Books',
    mobileTitle: 'PDF Books',
    badge: '15 Languages',
    desc: 'Official JAC construction & SSW textbooks with synchronized cloud audio.',
    mobileSub: '26 Books + Audio',
    cta: 'Read Books',
    mobileCta: 'Read',
    meta: 'PDF + Audio',
    ctaStyle: 'primary',
    icon: BookMarked,
    iconCls: 'bg-japan-red text-white',
  },
  {
    id: 'guides',
    category: 'study',
    tier: 'extra',
    href: '/guides',
    title: 'Exam Study Guides',
    mobileTitle: 'Exam Guides',
    badge: '2026 Guides',
    desc: 'Step-by-step registration, scoring, JFT vs JLPT & 30-day study plans.',
    mobileSub: '15 Guides',
    cta: 'Read Guides',
    mobileCta: 'Read',
    meta: 'Blueprints',
    ctaStyle: 'ink',
    icon: FileText,
    iconCls: 'bg-slate-900 dark:bg-slate-800 text-white',
  },
  {
    id: 'leaderboard',
    category: 'games_tools',
    tier: 'extra',
    href: '/leaderboard',
    title: 'National Ranks',
    mobileTitle: 'Leaderboard',
    badge: 'Live Hall',
    desc: 'Compete on the global & country leaderboard with verified CBT scores.',
    mobileSub: 'Top Scorers',
    cta: 'View Ranks',
    mobileCta: 'Ranks',
    meta: 'Global',
    ctaStyle: 'primary',
    icon: Trophy,
    iconCls: 'bg-amber-500 text-white',
  },
  {
    id: 'partners',
    category: 'academies',
    tier: 'extra',
    href: '/partners',
    title: 'Schools & LPKs',
    mobileTitle: 'Partner Schools',
    badge: 'Free Sensei LMS',
    desc: 'Partner Japanese academies with batch tracking, video courses & Join PINs.',
    mobileSub: 'Free LMS',
    cta: 'Partner Portal',
    mobileCta: 'Explore',
    meta: 'Academies',
    ctaStyle: 'primary',
    icon: Building2,
    iconCls: 'bg-slate-900 dark:bg-slate-800 text-white',
  },
];

export default function LearningHubShowcase() {
  const [activeTab, setActiveTab] = useState('all');

  const cardBase =
    'group relative h-full flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 hover:border-theme-coral hover:bg-[#FFFFFF]/50 dark:hover:bg-slate-800/80 p-5 shadow-2xs hover:shadow-md active:scale-[0.99] transition-[border-color,box-shadow,transform] duration-200 cursor-pointer text-left';
  const badgeBase =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-border text-[11px] font-bold border border-theme-border dark:border-slate-700';
  const ctaPrimary =
    'inline-flex items-center gap-1 text-xs font-black text-white px-3 py-1.5 rounded-lg bg-japan-red group-hover:bg-japan-redhover shadow-2xs transition-colors';
  const ctaInk =
    'inline-flex items-center gap-1 text-xs font-black text-white px-3 py-1.5 rounded-lg bg-slate-900 group-hover:bg-japan-red dark:bg-slate-800 dark:group-hover:bg-japan-red shadow-2xs transition-colors';

  const primaryCards = SUITE_CARDS.filter((c) => c.tier === 'primary');
  const secondaryCards = SUITE_CARDS.filter((c) => c.tier === 'secondary');
  const filteredCards =
    activeTab === 'all'
      ? SUITE_CARDS.filter((c) => c.tier === 'primary' || c.tier === 'secondary')
      : SUITE_CARDS.filter((c) => c.category === activeTab);

  const renderDesktopCard = (card, isLarge = false) => {
    const Icon = card.icon;
    return (
      <Link
        key={card.id}
        href={card.href}
        className={`group relative h-full flex flex-col justify-between rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 hover:border-japan-red/60 dark:hover:border-theme-coral/60 ${
          isLarge ? 'p-6' : 'p-4.5'
        } shadow-2xs hover:shadow-md active:scale-[0.99] transition-[border-color,box-shadow,transform] duration-200 cursor-pointer text-left overflow-hidden`}
      >
        {isLarge && (
          <div className="absolute inset-x-0 top-0 h-[3px] bg-transparent group-hover:bg-japan-red transition-colors duration-200" />
        )}
        <div className={isLarge ? 'space-y-3' : 'space-y-2'}>
          <div className="flex items-center justify-between gap-2">
            {card.img ? (
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-theme-border dark:border-slate-700 bg-[#FFFFFF] group-hover:scale-105 transition-transform shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.img} alt={card.title} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div
                className={`${
                  isLarge ? 'w-11 h-11' : 'w-9 h-9'
                } rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform shrink-0 ${card.iconCls}`}
              >
                <Icon className={isLarge ? 'w-5 h-5' : 'w-4 h-4'} />
              </div>
            )}
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {card.badge}
            </span>
          </div>
          <div>
            <h3
              className={`${
                isLarge ? 'text-lg xl:text-xl' : 'text-[15px]'
              } font-black text-slate-950 dark:text-white group-hover:text-japan-red dark:group-hover:text-theme-coral transition-colors leading-snug tracking-tight`}
            >
              {card.title}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 font-medium mt-1.5 leading-relaxed line-clamp-2">
              {card.desc}
            </p>
          </div>
        </div>
        <div className="pt-3.5 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-extrabold transition-colors ${
              isLarge
                ? 'text-japan-red dark:text-theme-coral'
                : 'text-slate-800 dark:text-slate-200 group-hover:text-japan-red dark:group-hover:text-theme-coral'
            }`}
          >
            <span>{card.cta}</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </span>
          <span className="text-[11px] font-mono font-semibold text-slate-400 dark:text-slate-500">
            {card.meta}
          </span>
        </div>
      </Link>
    );
  };

  return (
    <section className="relative pt-6 sm:pt-10 border-t border-theme-border/80 dark:border-slate-800/80">
      {/* ===================================================================
          SHARED HEADER + INTERACTIVE PILL FILTER NAVBAR (Refreshes Cards Live!)
         =================================================================== */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-block font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
              01
            </span>
            <h2 className="text-base sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight truncate">
              Exams, Lessons, Games &amp; Study Tools
            </h2>
          </div>
          <p className="hidden sm:block text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
            Practice tests, JLPT trainers, grammar drills, and partner academy tools in one place.
          </p>
        </div>

        {/* Interactive Category Filter Pill Tabs */}
        <div
          role="tablist"
          aria-label="Filter study suite"
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0 scrollbar-none shrink-0"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition-colors whitespace-nowrap cursor-pointer border ${isActive
                    ? 'bg-japan-red text-white border-japan-red shadow-xs'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-700'
                  }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================
          MOBILE COMPACT VIEW (< sm) — Live Filtered Cards
         =================================================================== */}
      <div key={`mob-${activeTab}`} className="sm:hidden animate-fade-in">
        {activeTab === 'all' ? (
          <div className="space-y-2.5">
            {/* Row 1: Compact Horizontal Swipeable Exam Cards */}
            <div className="flex overflow-x-auto snap-x snap-mandatory gap-2 pb-0.5 scrollbar-none">
              {primaryCards.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="w-[162px] shrink-0 snap-start rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-theme-border dark:border-slate-700/80 p-2.5 flex flex-col justify-between gap-2 active:scale-[0.98] transition"
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconCls}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-900 dark:text-white truncate leading-tight">
                          {item.mobileTitle}
                        </p>
                        <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {item.mobileSub}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center justify-center gap-1 w-full py-1 rounded-lg text-[10px] font-black text-white ${item.ctaStyle === 'primary' ? 'bg-japan-red' : 'bg-slate-900 dark:bg-slate-700'
                        }`}
                    >
                      <span>{item.mobileCta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Row 2: Compact 2×2 Supporting Hub Tiles */}
            <div className="grid grid-cols-2 gap-2">
              {secondaryCards.map((hub) => {
                const Icon = hub.icon;
                return (
                  <Link
                    key={hub.id}
                    href={hub.href}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200/90 dark:border-slate-800 active:scale-[0.98] transition"
                  >
                    {hub.img ? (
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-theme-border dark:border-slate-700 bg-white shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={hub.img} alt={hub.mobileTitle} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${hub.iconCls}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate leading-tight">
                        {hub.mobileTitle}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {hub.mobileSub}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filteredCards.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="rounded-xl bg-slate-50/80 dark:bg-slate-800/60 border border-theme-border dark:border-slate-700/80 p-2.5 flex flex-col justify-between gap-2 active:scale-[0.98] transition"
                >
                  <div className="flex items-center gap-2">
                    {item.img ? (
                      <div className="w-8 h-8 rounded-lg overflow-hidden border border-theme-border dark:border-slate-700 bg-white shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.img} alt={item.mobileTitle} className="w-full h-full object-cover" />
                      </div>
                    ) : (
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconCls}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate leading-tight">
                        {item.mobileTitle}
                      </p>
                      <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                        {item.mobileSub}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center justify-center gap-1 w-full py-1 rounded-lg text-[10px] font-black text-white ${item.ctaStyle === 'primary' ? 'bg-japan-red' : 'bg-slate-900 dark:bg-slate-700'
                      }`}
                  >
                    <span>{item.mobileCta}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* ===================================================================
          TABLET & DESKTOP VIEW (sm+) — Live Filtered Cards
         =================================================================== */}
      <div key={`desk-${activeTab}`} className="hidden sm:block relative z-10 animate-fade-in">
        {activeTab === 'all' ? (
          <>
            <div className="grid grid-cols-3 gap-4 mb-4">
              {primaryCards.map((c) => renderDesktopCard(c, true))}
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {secondaryCards.map((c) => renderDesktopCard(c, false))}
            </div>
          </>
        ) : (
          <div
            className={`grid gap-4 ${filteredCards.length === 2
                ? 'grid-cols-2'
                : filteredCards.length === 3
                  ? 'grid-cols-3'
                  : 'sm:grid-cols-2 lg:grid-cols-4'
              }`}
          >
            {filteredCards.map((c) => renderDesktopCard(c, true))}
          </div>
        )}
      </div>
    </section>
  );
}
