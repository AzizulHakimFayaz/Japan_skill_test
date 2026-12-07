'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Radio,
  Clock,
  Users,
  CheckCircle2,
  ArrowRight,
  Bell,
  Trophy,
  Building2,
  Calendar,
  Layers,
  Loader2,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import ScrollReveal from './ScrollReveal';
import { getLiveExamsHub, registerLiveExam } from '@/lib/api';

function formatCountdown(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function LiveExamRegistrationStrip({
  chapterIndex = '03',
  title = 'Daily Live Exam Registration',
  subtitle = 'Synchronized timed JFT-Basic & JLPT CBT live exams with global rankings, 10-minute alerts, and zero repeat questions.',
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
      // ignore transient network errors on home page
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
      setToast(res?.message || `Registered for ${session.title}!`);
      setTimeout(() => setToast(''), 4000);
      await loadHub();
    } catch (err) {
      setToast(err?.message || 'Could not register right now.');
      setTimeout(() => setToast(''), 4000);
    } finally {
      setBusyId(null);
    }
  };

  const allCards = [...academySessions, ...sessions];

  if (!loading && allCards.length === 0) return null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Editorial Section Header matching PracticeTestGrid */}
      <ScrollReveal variant="up" duration={600}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5 sm:pb-4">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              {chapterIndex && (
                <span className="font-mono text-xs font-extrabold text-slate-400 dark:text-slate-500">
                  {chapterIndex}
                </span>
              )}
              <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <span>{title}</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-japan-red dark:text-rose-300 border border-rose-200 dark:border-rose-800/70">
                <span className="w-1.5 h-1.5 rounded-full bg-japan-red animate-pulse" />
                Live CBT Arena
              </span>
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>

          <Link
            href="/live-exam"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-black text-japan-red dark:text-theme-coral hover:underline whitespace-nowrap shrink-0"
          >
            <span>Open Live Arena</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </ScrollReveal>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${compact ? 'md:grid-cols-2' : 'md:grid-cols-2'} gap-4 sm:gap-5`}>
          {allCards.map((s) => {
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

            const isAcademy = Boolean(s.is_academy_exam);

            return (
              <div
                key={s.id}
                className={`group relative rounded-2xl bg-white dark:bg-[#0f1629] border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-md ${
                  liveStatus === 'live'
                    ? 'border-japan-red/70 dark:border-rose-500/70'
                    : isAcademy
                    ? 'border-indigo-200 dark:border-indigo-800/80 hover:border-indigo-400'
                    : 'border-slate-200/90 dark:border-slate-800 hover:border-theme-coral/70'
                }`}
              >
                {/* Top accent bar */}
                <div
                  className={`h-1 w-full ${
                    liveStatus === 'live'
                      ? 'bg-japan-red'
                      : isAcademy
                      ? 'bg-indigo-600'
                      : s.exam_type === 'jlpt'
                      ? 'bg-slate-900 dark:bg-theme-coral'
                      : 'bg-japan-red'
                  }`}
                />

                <div className="p-4 sm:p-5 flex flex-col justify-between gap-4 h-full">
                  <div className="space-y-2.5">
                    {/* Top badges */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isAcademy && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            <Building2 className="w-3 h-3" />
                            {s.partner_school_name || 'Academy Live'}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {s.exam_type === 'jlpt' ? `JLPT ${s.jlpt_level || 'N4'}` : 'JFT-Basic'}
                        </span>
                        {s.target_batch && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            Batch: {s.target_batch}
                          </span>
                        )}
                      </div>

                      {liveStatus === 'live' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 dark:bg-rose-950/70 text-japan-red dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          <Radio className="w-3 h-3 animate-pulse" />
                          Live Now
                        </span>
                      ) : liveStatus === 'starting_soon' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          <Bell className="w-3 h-3" />
                          Starting Soon
                        </span>
                      ) : liveStatus === 'ended' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          <Trophy className="w-3 h-3" />
                          Ended
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          Open Registration
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug group-hover:text-japan-red dark:group-hover:text-theme-coral transition-colors">
                      {s.title}
                    </h3>

                    {/* Metadata chips */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                        <Calendar className="w-3 h-3 text-japan-red" />
                        {s.local_start_label} ({s.timezone_name})
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {s.duration_minutes} mins
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                        <Layers className="w-3 h-3 text-slate-500" />
                        4 Sections · {s.total_questions} Qs
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                        <Users className="w-3 h-3 text-emerald-600" />
                        {s.registered_count || 0} Registered
                      </span>
                    </div>
                  </div>

                  {/* Bottom countdown + action button */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      {liveStatus === 'live' ? (
                        <span className="text-japan-red dark:text-rose-400 font-black font-mono">
                          Closes in {formatCountdown(secsLeft)}
                        </span>
                      ) : liveStatus === 'ended' ? (
                        <span>Final standings published</span>
                      ) : (
                        <span>
                          Starts in{' '}
                          <strong className="font-mono text-slate-900 dark:text-white">
                            {formatCountdown(secsLeft)}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {liveStatus === 'live' ? (
                        <Link
                          href={`/live-exam/${s.id}`}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-black shadow-xs transition cursor-pointer"
                        >
                          <Radio className="w-3.5 h-3.5" />
                          <span>{s.my_attempt?.is_completed ? 'View My Score' : 'Enter Live Exam →'}</span>
                        </Link>
                      ) : liveStatus === 'ended' ? (
                        <Link
                          href={`/live-exam/${s.id}`}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-japan-red text-white text-xs font-black transition"
                        >
                          <Trophy className="w-3.5 h-3.5" />
                          <span>View Standings →</span>
                        </Link>
                      ) : s.is_registered ? (
                        <Link
                          href={`/live-exam/${s.id}`}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Registered · Open Hall</span>
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRegister(s)}
                          disabled={busyId === s.id}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover disabled:opacity-60 text-white text-xs font-black shadow-xs transition cursor-pointer"
                        >
                          {busyId === s.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Bell className="w-3.5 h-3.5" />
                          )}
                          <span>Register Now →</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
