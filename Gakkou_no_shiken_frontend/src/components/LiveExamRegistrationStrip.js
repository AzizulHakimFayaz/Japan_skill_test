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
  return {
    hrs: String(hrs).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

export default function LiveExamRegistrationStrip({
  examTypeFilter = 'all', // 'all' | 'jft' | 'jlpt'
  chapterIndex = '03',
  title = 'Daily Live Exam Registration',
  subtitle = 'Synchronized JFT-Basic and JLPT live CBT sessions with global rankings, ten-minute alerts, and zero repeated questions.',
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

  return (
    <div className="space-y-5">
      {/* Editorial Section Header (Hallmark Floor: sentence case labels, no uppercase tracking, no decorative dots) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-theme-border/80 dark:border-slate-800 pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-baseline gap-3 flex-wrap">
            {chapterIndex && (
              <span className="text-sm font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
                {chapterIndex}
              </span>
            )}
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words min-w-0">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        <Link
          href="/live-exam"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-japan-red dark:text-theme-coral hover:underline underline-offset-4 shrink-0 self-start sm:self-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red rounded-md"
        >
          <span>All live exams</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      {toast && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-semibold flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {loading ? (
        <div
          className={`grid grid-cols-1 ${
            examTypeFilter === 'all' ? 'lg:grid-cols-2' : ''
          } gap-5`}
        >
          {(examTypeFilter === 'all' ? [1, 2] : [1]).map((n) => (
            <div
              key={n}
              className="h-52 rounded-2xl bg-theme-surface/60 dark:bg-slate-900/70 border border-theme-border dark:border-slate-800"
            />
          ))}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            isSingleBand ? '' : compact ? 'lg:grid-cols-2' : 'lg:grid-cols-2'
          } gap-5`}
        >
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
            const clock = splitCountdown(secsLeft);
            const isAcademy = Boolean(s.is_academy_exam);

            const statusLabel =
              liveStatus === 'live'
                ? 'Live now'
                : liveStatus === 'starting_soon'
                ? 'Starting soon'
                : liveStatus === 'ended'
                ? 'Ended'
                : 'Open for registration';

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
                ? `JLPT ${s.jlpt_level || 'N4'} live CBT`
                : 'JFT-Basic live CBT';

            return (
              <article
                key={s.id}
                className={`rounded-2xl bg-white dark:bg-slate-900 border transition-colors overflow-hidden ${
                  liveStatus === 'live'
                    ? 'border-japan-red dark:border-rose-500'
                    : 'border-theme-border dark:border-slate-800 hover:border-theme-coral/80 dark:hover:border-slate-700'
                } ${isSingleBand ? 'grid grid-cols-1 lg:grid-cols-12' : 'flex flex-col justify-between'}`}
              >
                {/* Left / Main Timetable Zone */}
                <div
                  className={`${
                    isSingleBand
                      ? 'lg:col-span-8 p-5 sm:p-7 flex flex-col justify-between gap-5'
                      : 'p-5 sm:p-6 space-y-5 flex-1'
                  }`}
                >
                  <div className="space-y-2.5">
                    {/* Quiet sentence-case metadata row (zero uppercase tracking, zero pulsing dots) */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-slate-200 border border-theme-border/80 dark:border-slate-700">
                          {typeLabel}
                        </span>
                        {isAcademy && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{s.partner_school_name || 'Academy exclusive'}</span>
                          </span>
                        )}
                        {s.target_batch && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Batch {s.target_batch}
                          </span>
                        )}
                      </div>

                      <span className={`text-xs ${statusTone}`}>{statusLabel}</span>
                    </div>

                    {/* Clear editorial title */}
                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug break-words min-w-0">
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="hover:text-japan-red dark:hover:text-theme-coral transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red rounded-xs"
                      >
                        {s.title}
                      </Link>
                    </h3>
                  </div>

                  {/* Structured 4-cell Hairline Timetable (replaces cluttered chip boxes & middle dots) */}
                  <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-theme-border/70 dark:border-slate-800">
                    <div>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Start time
                      </dt>
                      <dd className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {s.local_start_label}
                      </dd>
                      <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                        {s.timezone_name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Duration
                      </dt>
                      <dd className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {s.duration_minutes} min
                      </dd>
                      <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                        Synced clock
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Exam paper
                      </dt>
                      <dd className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {s.total_questions} questions
                      </dd>
                      <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                        4 CBT sections
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Candidates
                      </dt>
                      <dd className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {s.registered_count || 0} registered
                      </dd>
                      <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                        {liveStatus === 'ended'
                          ? `${s.participants_count || 0} finished`
                          : '10 min reminder'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Right / Bottom Synchronized Clock & Action Rail */}
                <div
                  className={`${
                    isSingleBand
                      ? 'lg:col-span-4 bg-theme-surface/55 dark:bg-slate-950/70 border-t lg:border-t-0 lg:border-l border-theme-border/80 dark:border-slate-800 p-5 sm:p-7 flex flex-col justify-between gap-5'
                      : 'bg-theme-surface/55 dark:bg-slate-950/70 border-t border-theme-border/80 dark:border-slate-800 px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4'
                  }`}
                >
                  {/* Signature Tabular Countdown Clock */}
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {liveStatus === 'live'
                        ? 'Exam window closes in'
                        : liveStatus === 'ended'
                        ? 'Session status'
                        : 'Starts in'}
                    </div>
                    {liveStatus === 'ended' ? (
                      <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">
                        Standings published
                      </div>
                    ) : (
                      <div
                        className={`flex items-baseline gap-1.5 mt-1 font-extrabold tabular-nums tracking-tight ${
                          isSingleBand ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl'
                        } ${
                          liveStatus === 'live'
                            ? 'text-japan-red dark:text-rose-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        <span>{clock.hrs}</span>
                        <span className="text-xs font-medium text-slate-400">h</span>
                        <span>{clock.mins}</span>
                        <span className="text-xs font-medium text-slate-400">m</span>
                        <span>{clock.secs}</span>
                        <span className="text-xs font-medium text-slate-400">s</span>
                      </div>
                    )}
                  </div>

                  {/* Primary Action + Secondary Arena Link */}
                  <div
                    className={`flex ${
                      isSingleBand ? 'flex-col gap-2.5' : 'items-center gap-2.5 flex-wrap'
                    }`}
                  >
                    {liveStatus === 'live' ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{s.my_attempt?.is_completed ? 'View my score' : 'Enter live exam'}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </Link>
                    ) : liveStatus === 'ended' ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-japan-red text-white text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>View standings</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </Link>
                    ) : s.is_registered ? (
                      <Link
                        href={`/live-exam/${s.id}`}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Registered — open hall</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRegister(s)}
                        disabled={busyId === s.id}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        {busyId === s.id ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                        ) : (
                          <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>Register now</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    )}

                    {isSingleBand && (
                      <Link
                        href="/live-exam"
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-theme-border dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-japan-red text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-japan-red"
                      >
                        <span>Open dedicated live exam page</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </Link>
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
