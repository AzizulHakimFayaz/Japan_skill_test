'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getJlptOverview, getJlptSets } from '@/lib/api';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Search,
} from 'lucide-react';

const JLPT_LEVEL_META = {
  N5: {
    level: 'N5',
    rank: 1,
    jaRank: '初級',
    label: 'Beginner',
    cefr: 'CEFR A1',
    kanji: '~100 Kanji',
    vocab: '~800 Words',
    hours: '150 hrs',
    goal: 'Master Hiragana, Katakana, basic greetings, and simple everyday Japanese phrases.',
  },
  N4: {
    level: 'N4',
    rank: 2,
    jaRank: '基礎',
    label: 'Elementary',
    cefr: 'CEFR A2',
    kanji: '~300 Kanji',
    vocab: '~1,500 Words',
    hours: '300 hrs',
    goal: 'Handle everyday conversations, workplace instructions, and JFT-Basic / SSW visa requirements.',
  },
  N3: {
    level: 'N3',
    rank: 3,
    jaRank: '中級',
    label: 'Intermediate',
    cefr: 'CEFR B1',
    kanji: '~650 Kanji',
    vocab: '~3,750 Words',
    hours: '450 hrs',
    goal: 'Understand natural workplace Japanese, news summaries, and everyday written articles.',
  },
  N2: {
    level: 'N2',
    rank: 4,
    jaRank: '上級',
    label: 'Pre-Advanced',
    cefr: 'CEFR B2',
    kanji: '~1,000 Kanji',
    vocab: '~6,000 Words',
    hours: '600 hrs',
    goal: 'Read newspapers, follow fast native discussions, and qualify for Japanese universities & companies.',
  },
  N1: {
    level: 'N1',
    rank: 5,
    jaRank: '最上級',
    label: 'Advanced Master',
    cefr: 'CEFR C1',
    kanji: '~2,000+ Kanji',
    vocab: '~10,000+ Words',
    hours: '900+ hrs',
    goal: 'Comprehend complex academic papers, legal/editorial Japanese, and nuanced native speech effortlessly.',
  },
};

const LEVEL_ORDER = ['N5', 'N4', 'N3', 'N2', 'N1'];

export default function JlptLevelLibraryPage() {
  const params = useParams();
  const rawLevel = String(params?.level || 'N5').toUpperCase();
  const activeLevel = JLPT_LEVEL_META[rawLevel] ? rawLevel : 'N5';
  const meta = JLPT_LEVEL_META[activeLevel];

  const [overview, setOverview] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [readyOnly, setReadyOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [setsData, setSetsData] = useState({ count: 0, total_pages: 1, results: [] });
  const [setsLoading, setSetsLoading] = useState(true);

  useEffect(() => {
    setSelectedCategory('all');
    setReadyOnly(false);
    setSearchTerm('');
    setPage(1);
  }, [activeLevel]);

  useEffect(() => {
    let active = true;
    getJlptOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const fetchSets = useCallback(async () => {
    setSetsLoading(true);
    try {
      const data = await getJlptSets({
        level: activeLevel,
        category: selectedCategory,
        readyOnly,
        search: searchTerm.trim(),
        page,
        pageSize: 18,
      });
      setSetsData(data || { count: 0, total_pages: 1, results: [] });
    } catch {
      setSetsData({ count: 0, total_pages: 1, results: [] });
    } finally {
      setSetsLoading(false);
    }
  }, [activeLevel, selectedCategory, readyOnly, searchTerm, page]);

  useEffect(() => {
    const t = setTimeout(fetchSets, 120);
    return () => clearTimeout(t);
  }, [fetchSets]);

  const levelMap = {};
  (overview?.levels || []).forEach((l) => {
    levelMap[l.level] = l;
  });

  const activeLevelInfo = levelMap[activeLevel];
  const activeCategories = activeLevelInfo?.categories || [];

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#060913] text-slate-900 dark:text-slate-100 pb-24">
      {/* Top Editorial Level Header */}
      <section className="border-b border-theme-border dark:border-slate-800 bg-theme-wash/60 dark:bg-[#0a0f1d]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
          {/* Back Breadcrumb + Level Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <Link
              href="/jlpt"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-japan-red dark:hover:text-theme-coral transition-colors self-start"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to JLPT Hub &amp; Level Roadmap</span>
            </Link>

            <nav aria-label="Switch JLPT level" className="grid grid-cols-5 sm:flex gap-1.5 sm:gap-2">
              {LEVEL_ORDER.map((lvl) => {
                const info = levelMap[lvl];
                const isActive = activeLevel === lvl;
                return (
                  <Link
                    key={lvl}
                    href={`/jlpt/${lvl.toLowerCase()}`}
                    className={`py-2 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-black transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 border ${
                      isActive
                        ? 'bg-japan-red text-white border-japan-red shadow-xs'
                        : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{lvl}</span>
                    {info?.ready_sets > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-md font-bold tabular-nums ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {info.ready_sets}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Title + Compact Spec Strip */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-2">
            <div className="space-y-2 max-w-2xl">
              <div className="flex items-center gap-2.5 text-xs font-bold text-theme-ink dark:text-theme-coral">
                <span>JLPT {meta.level} — {meta.label}</span>
                <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
                <span className="text-slate-500 dark:text-slate-400">{meta.jaRank} · {meta.cefr}</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-slate-950 dark:text-white leading-tight">
                JLPT {activeLevel} Mock Test Library
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {meta.goal}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0 lg:w-[380px]">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Kanji</div>
                <div className="text-xs sm:text-sm font-black text-slate-950 dark:text-white mt-0.5 tabular-nums">
                  {meta.kanji}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Vocabulary</div>
                <div className="text-xs sm:text-sm font-black text-slate-950 dark:text-white mt-0.5 tabular-nums">
                  {meta.vocab}
                </div>
              </div>
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 px-3 py-2.5">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Study Time</div>
                <div className="text-xs sm:text-sm font-black text-japan-red mt-0.5 tabular-nums">
                  {meta.hours}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Mock Test Library Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        {/* Filter Bar: Category Tabs + Graded Only + Search */}
        <div className="space-y-3 md:space-y-0 md:flex md:items-center md:justify-between md:gap-4 pb-4 border-b border-theme-border/80 dark:border-slate-800">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 md:flex-wrap scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 border tabular-nums ${
                selectedCategory === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-800'
              }`}
            >
              All ({activeLevelInfo?.total_sets || setsData.count || 0})
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.category);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 border tabular-nums ${
                  selectedCategory === cat.category
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-800'
                }`}
              >
                {cat.category} ({readyOnly ? cat.ready_sets : cat.total_sets})
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-700 px-3 py-2 rounded-xl whitespace-nowrap">
              <input
                type="checkbox"
                checked={readyOnly}
                onChange={(e) => {
                  setReadyOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded text-japan-red focus:ring-japan-red"
              />
              <span>Graded Only</span>
            </label>

            <div className="relative flex-1 sm:flex-none">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${activeLevel}...`}
                className="pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-700 focus:border-japan-red text-xs font-semibold outline-none w-full sm:w-48"
              />
            </div>
          </div>
        </div>

        {/* Mock Test Cards */}
        {setsLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 py-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-40 rounded-2xl bg-theme-surface/50 dark:bg-slate-900 border border-theme-border/60 dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : setsData.results.length === 0 ? (
          <div className="py-16 text-center space-y-3 rounded-2xl border border-theme-border dark:border-slate-800 bg-white dark:bg-slate-900">
            <Layers className="w-10 h-10 text-theme-coral mx-auto" />
            <h2 className="text-base sm:text-lg font-black">No matching JLPT {activeLevel} sets</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {readyOnly
                ? `Turn off "Graded Only" to browse all ${activeLevelInfo?.total_sets || 0} ${activeLevel} practice sets.`
                : 'Try clearing your search or switching category.'}
            </p>
            {readyOnly && (
              <button
                type="button"
                onClick={() => setReadyOnly(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black cursor-pointer"
              >
                Show All {activeLevel} Sets
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {setsData.results.map((s) => {
                const mins = Math.max(1, Math.round((s.time_limit_seconds || 1080) / 60));
                return (
                  <Link
                    key={s.id}
                    href={`/jlpt/test/${s.id}`}
                    className="group rounded-2xl border border-theme-border dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-japan-red/60 dark:hover:border-theme-coral/60 transition-[border-color,box-shadow] p-5 flex flex-col justify-between gap-4 shadow-2xs hover:shadow-md"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-black">
                            {s.level}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-slate-300 text-[11px] font-bold">
                            {s.category}
                          </span>
                        </div>
                        {s.is_ready ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold">
                            <CheckCircle2 className="w-3 h-3" /> Graded
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                            Preview
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-black text-slate-950 dark:text-white group-hover:text-japan-red dark:group-hover:text-theme-coral transition-colors leading-snug">
                        {s.title}
                      </h3>

                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5 text-japan-red" />
                          {s.question_count} Qs
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {mins}m
                        </span>
                        {s.user_best_score !== null && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-extrabold">
                            <Award className="w-3.5 h-3.5" />
                            Best: {s.user_best_score}/{s.question_count}
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-black text-center transition-colors flex items-center justify-center gap-1.5 ${
                        s.is_ready
                          ? 'bg-japan-red group-hover:bg-japan-redhover text-white'
                          : 'bg-slate-900 group-hover:bg-japan-red dark:bg-slate-800 text-white'
                      }`}
                    >
                      <span>{s.is_ready ? 'Start Mock Exam' : 'Preview Questions'}</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </Link>
                );
              })}
            </div>

            {setsData.total_pages > 1 && (
              <div className="mt-6 flex items-center justify-between border-t border-theme-border/80 dark:border-slate-800 pt-4">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  Page {setsData.page || page} / {setsData.total_pages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-theme-border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold disabled:opacity-40 hover:bg-theme-surface cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= setsData.total_pages}
                    onClick={() => setPage((p) => Math.min(setsData.total_pages, p + 1))}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-theme-border dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold disabled:opacity-40 hover:bg-theme-surface cursor-pointer transition-colors"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
