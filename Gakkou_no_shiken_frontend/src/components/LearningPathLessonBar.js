'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import { ALL_PATH_DAYS } from '@/lib/learningPathData';

const STORAGE_KEY = 'gns_learning_path_v1';

export default function LearningPathLessonBar({ slug }) {
  const [completedDays, setCompletedDays] = useState([]);

  const matchedDay = useMemo(() => {
    if (!slug) return null;
    const targetHref = `/lessons/learn/${slug}`;
    return ALL_PATH_DAYS.find((d) =>
      d.tasks.some((t) => t.href === targetHref)
    ) || null;
  }, [slug]);

  const nextDay = useMemo(() => {
    if (!matchedDay) return null;
    return ALL_PATH_DAYS.find((d) => d.day === matchedDay.day + 1) || null;
  }, [matchedDay]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.completedDays)) {
          setCompletedDays(parsed.completedDays);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  if (!matchedDay) return null;

  const isDone = completedDays.includes(matchedDay.day);

  const handleToggleDone = () => {
    const next = isDone
      ? completedDays.filter((d) => d !== matchedDay.day)
      : [...completedDays, matchedDay.day].sort((a, b) => a - b);
    setCompletedDays(next);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...parsed,
          completedDays: next,
          activePhaseId: nextDay && !isDone ? nextDay.phaseId : matchedDay.phaseId,
        })
      );
    } catch {
      // ignore
    }
  };

  const nextHref = nextDay?.tasks?.[0]?.href || '/lessons/path';

  return (
    <div className="mt-8 rounded-2xl bg-theme-wash dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-japan-red flex items-center justify-center shrink-0">
          <Compass className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
            <span>30-Day Guided Path</span>
            <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
            <span className="font-mono">Day {String(matchedDay.day).padStart(2, '0')} / 30</span>
          </div>
          <p className="text-sm font-black text-slate-950 dark:text-white truncate mt-0.5">
            {matchedDay.title}
          </p>
          {nextDay && (
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Up next: Day {String(nextDay.day).padStart(2, '0')} — {nextDay.title}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleToggleDone}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
            isDone
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-theme-border dark:border-slate-700 hover:border-japan-red hover:text-japan-red'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{isDone ? `Day ${String(matchedDay.day).padStart(2, '0')} Completed` : `Mark Day ${String(matchedDay.day).padStart(2, '0')} Done`}</span>
        </button>

        <Link
          href={nextHref}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-extrabold transition-colors"
        >
          <span>{nextDay ? `Next: Day ${String(nextDay.day).padStart(2, '0')}` : 'Back to Path'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}
