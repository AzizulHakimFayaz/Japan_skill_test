'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Loader2,
  Radio,
  Trophy,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { getLiveExamsHub, registerLiveExam } from '@/lib/api';

function splitCountdown(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

function formatBatchLabel(raw) {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return '';
  return /^batch\b/i.test(cleaned) ? cleaned : `Batch ${cleaned}`;
}

export default function LiveExamRegistrationStrip({
  examTypeFilter = 'all', // 'all' | 'jft' | 'jlpt'
  chapterIndex = '03',
  title = 'Daily Live Exam Registration',
  subtitle = 'Synchronized JFT-Basic and JLPT live CBT sessions with rankings and zero repeated questions.',
  compact = false,
}) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [academySessions, setAcademySessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');

  const loadHub = useCallback(async () => {
    try {
      const data = await getLiveExamsHub();
      setSessions(data?.sessions || []);
      setAcademySessions(
        (data?.academy_sessions || []).filter((s) => s.status !== 'ended').slice(0, 4)
      );
    } catch {
      // ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHub();
  }, [loadHub, isAuthenticated]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const handleRegister = async (session) => {
    if (!isAuthenticated) {
      router.push(`/accounts/login?next=${encodeURIComponent('/live-exam')}`);
      return;
    }
    setBusyId(session.id);
    try {
      const res = await registerLiveExam(session.id);
      setToast(res?.message || `Registered for ${session.title}.`);
      setTimeout(() => setToast(''), 4000);
      await loadHub();
    } catch (err) {
      setToast(err?.message || 'Could not complete registration right now.');
      setTimeout(() => setToast(''), 4000);
    } finally {
      setBusyId(null);
    }
  };

  const filteredCards = useMemo(() => {
    const combined = [...academySessions, ...sessions];
    if (examTypeFilter === 'jft' || examTypeFilter === 'jlpt') {
      return combined.filter((s) => s.exam_type === examTypeFilter);
    }
    return combined;
  }, [academySessions, sessions, examTypeFilter]);

  if (!loading && filteredCards.length === 0) return null;

  const isSingleBand = filteredCards.length === 1;
  const gridColsClass = isSingleBand
    ? 'grid-cols-1'
    : filteredCards.length >= 3 && !compact
    ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
    : 'grid-cols-1 md:grid-cols-2';

  return (
    <div className="space-y-3.5">
      {/* Compact Editorial Section Header */}
      <div className="flex items-end justify-between gap-3 border-b border-theme-border/80 dark:border-slate-800 pb-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5 flex-wrap">
            {chapterIndex && (
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                {chapterIndex}
              </span>
            )}
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words min-w-0">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
              {subtitle}
            </p>
          )}
        </div>

        <Link
          href="/live-exam"
          className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-japan-red dark:text-theme-coral hover:underline underline-offset-4 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red rounded-md"
        >
          <span>All live exams</span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {toast && (
        <div
          role="status"
          className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {loading ? (
        <div className={`grid grid-cols-1 ${examTypeFilter === 'all' ? 'md:grid-cols-2 lg:grid-cols-3' : ''} gap-3.5`}>
          {(examTypeFilter === 'all' ? [1, 2] : [1]).map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl bg-theme-surface/60 dark:bg-slate-900/70 border border-theme-border dark:border-slate-800"
            />
          ))}
        </div>
      ) : (
        <div className={`grid ${gridColsClass} gap-3.5`}>
          {filteredCards.map((s) => {
            const startMs = new Date(s.starts_at).getTime();
            const endMs = new Date(s.ends_at).getTime();
            const liveStatus =
              nowMs < startMs
                ? startMs - nowMs <= (s.reminder_minutes_before || 10) * 60 * 1000
                  ? 'starting_soon'
                  : 'upcoming'
                : nowMs < endMs
                ? 'live'
                : 'ended';
            const secsLeft =
              liveStatus === 'live'
                ? Math.max(0, Math.floor((endMs - nowMs) / 1000))
                : Math.max(0, Math.floor((startMs - nowMs) / 1000));
            const clockStr = splitCountdown(secsLeft);
            const isAcademy = Boolean(s.is_academy_exam);
            const batchLabel = formatBatchLabel(s.target_batch);

            const statusLabel =
              liveStatus === 'live'
                ? 'Live now'
                : liveStatus === 'starting_soon'
                ? 'Starting soon'
                : liveStatus === 'ended'
                ? 'Ended'
                : 'Open';

            const statusTone =
              liveStatus === 'live'
                ? 'text-japan-red dark:text-rose-400 font-bold'
                : liveStatus === 'starting_soon'
                ? 'text-amber-700 dark:text-amber-300 font-bold'
                : liveStatus === 'ended'
                ? 'text-slate-500 dark:text-slate-400 font-semibold'
                : 'text-emerald-700 dark:text-emerald-400 font-semibold';

            const typeLabel =
              s.exam_type === 'jlpt'
                ? `JLPT ${s.jlpt_level || 'N4'}`
                : 'JFT-Basic';

            return (
              <article
                key={s.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border transition-colors overflow-hidden ${
                  liveStatus === 'live'
                    ? 'border-japan-red dark:border-rose-500'
                    : 'border-theme-border dark:border-slate-800 hover:border-theme-coral/80 dark:hover:border-slate-700'
                } ${
                  isSingleBand
                    ? 'p-4 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4'
                    : 'p-4 flex flex-col justify-between gap-3'
                }`}
              >
                {/* Identity & Compact Spec Row */}
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-slate-200 border border-theme-border/80 dark:border-slate-700">
                        {typeLabel}
                      </span>
                      {isAcademy && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate max-w-[120px]">{s.partner_school_name || 'Academy'}</span>
                        </span>
                      )}
                      {batchLabel && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          {batchLabel}
                        </span>
                      )}
                    </div>
                    <span className={`text-[11px] shrink-0 ${statusTone}`}>{statusLabel}</span>
                  </div>

                  <h3 className="text-sm sm:text-[15px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug truncate">
                    <Link
                      href={`/live-exam/${s.id}`}
                      className="hover:text-japan-red dark:hover:text-theme-coral transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red rounded-xs"
                    >
                      {s.title}
                    </Link>
                  </h3>

                  {/* Slim single-row specs with subtle hairlines */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {s.local_start_label}
                    </span>
                    <span className="pl-3 border-l border-theme-border dark:border-slate-700">
                      {s.duration_minutes} min
                    </span>
                    <span className="pl-3 border-l border-theme-border dark:border-slate-700">
                      {s.total_questions} Qs
                    </span>
                    <span className="pl-3 border-l border-theme-border dark:border-slate-700">
                      {s.registered_count || 0} reg
                    </span>
                  </div>
                </div>

                {/* Compact Countdown + Action Bar */}
                <div
                  className={`flex items-center justify-between gap-3 ${
                    isSingleBand
                      ? 'pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-theme-border/70 dark:border-slate-800 lg:pl-5 shrink-0'
                      : 'pt-3 border-t border-theme-border/70 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-none">
                      {liveStatus === 'live'
                        ? 'Closes in'
                        : liveStatus === 'ended'
                        ? 'Status'
                        : 'Starts in'}
                    </div>
                    <div
                      className={`text-sm font-extrabold tabular-nums mt-0.5 leading-tight ${
                        liveStatus === 'live'
                          ? 'text-japan-red dark:text-rose-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {liveStatus === 'ended' ? 'Standings ready' : clockStr}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {liveStatus === 'live' ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{s.my_attempt?.is_completed ? 'My score' : 'Enter live'}</span>
                      </Link>
                    ) : liveStatus === 'ended' ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-japan-red text-white text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Standings</span>
                      </Link>
                    ) : s.is_registered ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Registered</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRegister(s)}
                        disabled={busyId === s.id}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        {busyId === s.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>Register</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
