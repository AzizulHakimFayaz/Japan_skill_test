'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  Flame,
  Loader2,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { useGamification } from './GamificationContext';
import GamificationIcon from './GamificationIcon';

export default function StudyQuestBanner() {
  const { user } = useAuth();
  const { summary, claimingKey, openQuestDrawer, claimQuest } = useGamification();

  if (!user) {
    return (
      <div className="rounded-2xl bg-white/90 dark:bg-slate-950/75 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-theme-surface dark:bg-theme-surface border border-theme-border dark:border-theme-border text-japan-red flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-theme-ink dark:text-theme-coral">
              <Sparkles className="w-3 h-3" /> Guided Study Quests &amp; Leaderboard
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white leading-tight">
              Complete Starter Tasks, Earn Study Points &amp; Enter Top 50
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/accounts/signup"
            className="px-4 py-2 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors"
          >
            Start Earning Points <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/leaderboard?tab=weekly"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:border-japan-red hover:text-japan-red transition-colors"
          >
            Leaderboard
          </Link>
        </div>
      </div>
    );
  }

  if (!summary) return null;

  const dailyCheckin = (summary.daily_quests || []).find((q) => q.base_key === 'daily_checkin');
  const canClaimCheckin = Boolean(dailyCheckin && dailyCheckin.can_claim);
  const claimableCount = [
    ...(summary.starter_quests || []),
    ...(summary.daily_quests || []),
  ].filter((q) => q.can_claim).length;

  const nextTask = summary.next_recommended;
  const starterPct = summary.starter_progress?.total
    ? Math.round((summary.starter_progress.completed / summary.starter_progress.total) * 100)
    : 0;

  return (
    <div className="rounded-2xl bg-white/95 dark:bg-slate-950/80 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800/90 p-3.5 sm:p-4 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Tier, Points, Streak & Rank Pills */}
        <button
          type="button"
          onClick={openQuestDrawer}
          className="flex items-center gap-3 text-left group cursor-pointer min-w-0 flex-1"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-japan-red to-japan-redhover text-white flex items-center justify-center shadow-sm shadow-japan-red/20 shrink-0">
            <GamificationIcon name={summary.points.tier?.icon_name} className="w-5 h-5" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white group-hover:text-japan-red transition-colors">
                {summary.points.tier?.name}
              </span>
              <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 tabular-nums">
                {summary.points.total_points?.toLocaleString()} pts
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                <Flame className="w-3.5 h-3.5" /> {summary.points.study_streak || 0}d streak
              </span>
              {summary.ranks?.weekly_rank && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-theme-ink dark:text-theme-coral">
                  <Trophy className="w-3.5 h-3.5" /> Weekly #{summary.ranks.weekly_rank}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-center gap-2.5">
              <div className="flex-1 max-w-xs h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-japan-red to-theme-ink transition-all duration-300"
                  style={{ width: `${starterPct < 100 ? starterPct : summary.points.tier_progress_pct || 0}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {starterPct < 100
                  ? `Starter Path ${summary.starter_progress.completed}/${summary.starter_progress.total}`
                  : `Daily Quests ${summary.daily_progress.completed}/${summary.daily_progress.total}`}
              </span>
              {summary.needs_exam_date_reminder && (
                <Link
                  href="/student-portal?tab=profile"
                  onClick={(e) => e.stopPropagation()}
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold hover:underline"
                >
                  <CalendarCheck className="w-3 h-3" /> Set Exam Date
                </Link>
              )}
            </div>
          </div>
        </button>

        {/* Right: Primary Action CTA (Check-In / Next Guided Task / Open Quests) */}
        <div className="flex items-center gap-2 shrink-0">
          {canClaimCheckin ? (
            <button
              type="button"
              disabled={claimingKey === dailyCheckin.key}
              onClick={() => claimQuest(dailyCheckin.key)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
            >
              {claimingKey === dailyCheckin.key ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CalendarCheck className="w-3.5 h-3.5" />
              )}
              <span>Daily Check-In (+20)</span>
            </button>
          ) : nextTask && nextTask.can_claim ? (
            <button
              type="button"
              disabled={claimingKey === nextTask.key}
              onClick={() => claimQuest(nextTask.key)}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
            >
              {claimingKey === nextTask.key ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Target className="w-3.5 h-3.5" />
              )}
              <span>Claim +{nextTask.points} pts</span>
            </button>
          ) : nextTask?.href ? (
            <Link
              href={nextTask.href}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-theme-ink hover:bg-[#215160] text-white text-xs font-extrabold shadow-xs transition-colors"
            >
              <span>Next: {nextTask.cta}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : null}

          <button
            type="button"
            onClick={openQuestDrawer}
            className="relative inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold hover:border-japan-red hover:text-japan-red transition-colors cursor-pointer"
          >
            <Target className="w-3.5 h-3.5" />
            <span>Quests</span>
            {claimableCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-japan-red text-white text-[10px] font-black">
                {claimableCount}
              </span>
            )}
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
