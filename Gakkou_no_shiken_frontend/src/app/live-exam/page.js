'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  Radio,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { getLiveExamsHub, registerLiveExam } from '@/lib/api';

function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function formatLateMinutes(seconds) {
  const mins = Math.floor((seconds || 0) / 60);
  const secs = Math.floor((seconds || 0) % 60);
  if (mins <= 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export default function LiveExamArenaPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();

  const [sessions, setSessions] = useState([]);
  const [recentEnded, setRecentEnded] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [registeringId, setRegisteringId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [browserNotifPerm, setBrowserNotifPerm] = useState('default');
  const [activeLeaderboardTab, setActiveLeaderboardTab] = useState('jft');

  const fetchHub = useCallback(async () => {
    setError(null);
    try {
      const data = await getLiveExamsHub();
      if (data?.server_now) {
        const srvMs = new Date(data.server_now).getTime();
        setClockOffsetMs(srvMs - Date.now());
      }
      setSessions(data?.sessions || []);
      setRecentEnded(data?.recent_ended || []);
      setAnnouncements(data?.announcements || []);
    } catch (err) {
      setError(err?.message || 'Unable to load today’s live exam schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHub();
    const poll = setInterval(fetchHub, 45000);
    return () => clearInterval(poll);
  }, [fetchHub]);

  useEffect(() => {
    const tick = setInterval(() => {
      setNowMs(Date.now() + clockOffsetMs);
    }, 1000);
    return () => clearInterval(tick);
  }, [clockOffsetMs]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserNotifPerm(window.Notification.permission);
    }
  }, []);

  const requestBrowserAlert = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserNotifPerm(perm);
      if (perm === 'granted') {
        setToastMsg('Browser 10-minute exam reminders enabled.');
        setTimeout(() => setToastMsg(''), 3500);
      }
    } catch {
      // ignore
    }
  };

  const handleRegister = async (session) => {
    if (!isAuthenticated) {
      router.push('/accounts/login?next=/live-exam');
      return;
    }
    setRegisteringId(session.id);
    try {
      const res = await registerLiveExam(session.id);
      setToastMsg(res?.message || `Registered for ${session.title}!`);
      setTimeout(() => setToastMsg(''), 4500);
      await fetchHub();
    } catch (err) {
      setToastMsg(err?.data?.detail || err?.message || 'Registration failed.');
      setTimeout(() => setToastMsg(''), 4000);
    } finally {
      setRegisteringId(null);
    }
  };

  const computeLiveTiming = (sess) => {
    const startMs = new Date(sess.starts_at).getTime();
    const endMs = new Date(sess.ends_at).getTime();
    const remWindowMs = (sess.reminder_minutes_before || 10) * 60 * 1000;

    if (nowMs < startMs) {
      const secsUntil = Math.max(0, Math.floor((startMs - nowMs) / 1000));
      return {
        status: startMs - nowMs <= remWindowMs ? 'starting_soon' : 'upcoming',
        secondsUntilStart: secsUntil,
        remainingSeconds: sess.duration_seconds,
        lateBySeconds: 0,
      };
    }
    if (nowMs < endMs) {
      return {
        status: 'live',
        secondsUntilStart: 0,
        remainingSeconds: Math.max(1, Math.floor((endMs - nowMs) / 1000)),
        lateBySeconds: Math.max(0, Math.floor((nowMs - startMs) / 1000)),
      };
    }
    return {
      status: 'ended',
      secondsUntilStart: 0,
      remainingSeconds: 0,
      lateBySeconds: sess.duration_seconds,
    };
  };

  const allLeaderboardSources = [...sessions, ...recentEnded];
  const activeLeaderboardSession =
    allLeaderboardSources.find((s) => s.exam_type === activeLeaderboardTab && (s.leaderboard?.length || 0) > 0) ||
    allLeaderboardSources.find((s) => s.exam_type === activeLeaderboardTab) ||
    sessions[0];

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#060913] text-slate-900 dark:text-slate-100 pb-24">
      {/* =====================================================================
          1. EDITORIAL HERO HEADER
         ===================================================================== */}
      <section className="relative border-b border-theme-border dark:border-slate-800 bg-theme-wash/70 dark:bg-[#0a0f1d]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--gns-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--gns-grid-line) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-japan-red dark:text-theme-coral">
                <Radio className="w-4 h-4 shrink-0" />
                <span>Daily Synchronized Live Exam Arena · JFT-Basic &amp; JLPT</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-[-0.03em] leading-[1.06] text-slate-950 dark:text-white">
                Compete Live Every Day
                <br />
                Inside the Real CBT Room.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                One scheduled <strong>JFT-Basic</strong> live exam and one <strong>JLPT</strong> live exam run every day at a fixed time. Fresh questions are drawn randomly from all 4 sections so every candidate faces the exact same fair paper.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {typeof window !== 'undefined' && 'Notification' in window && browserNotifPerm !== 'granted' && (
                <button
                  type="button"
                  onClick={requestBrowserAlert}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-700 hover:border-japan-red text-xs font-extrabold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4 text-japan-red" />
                  <span>Enable 10-Min Browser Alert</span>
                </button>
              )}
              <button
                type="button"
                onClick={fetchHub}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Clock</span>
              </button>
            </div>
          </div>

          {toastMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {/* Site-Wide Latest Live Exam Winner & Weekly Top-10 Announcements */}
          {announcements.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {announcements.slice(0, 2).map((ann) => (
                <Link
                  key={ann.id}
                  href={ann.action_url || '/live-exam'}
                  className="group rounded-xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 hover:border-japan-red p-4 flex items-start justify-between gap-3 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-bold text-japan-red dark:text-theme-coral">
                      <Trophy className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {ann.kind === 'live_winners'
                          ? 'Live Exam Top Rankings Announced'
                          : ann.kind === 'weekly_top10'
                          ? 'Weekly Top 10 Champions'
                          : 'Next Random Live Exam Open'}
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-950 dark:text-white group-hover:text-japan-red transition-colors truncate">
                      {ann.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {ann.message}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-japan-red shrink-0 mt-1" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 space-y-12">
        {/* =====================================================================
            2. DAILY LIVE EXAM CARDS (JFT-BASIC + JLPT)
           ===================================================================== */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-80 rounded-2xl bg-theme-surface/50 dark:bg-slate-900 border border-theme-border dark:border-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-8 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-japan-red mx-auto" />
            <h2 className="text-lg font-black">Live Exam Server Unavailable</h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <button
              type="button"
              onClick={fetchHub}
              className="px-4 py-2 rounded-xl bg-japan-red text-white text-xs font-extrabold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {sessions.map((sess) => {
              const timing = computeLiveTiming(sess);
              const isJft = sess.exam_type === 'jft';
              const isLive = timing.status === 'live';
              const isStartingSoon = timing.status === 'starting_soon';
              const isLateNow = isLive && timing.lateBySeconds >= 60;

              return (
                <article
                  key={sess.id}
                  className={`rounded-2xl bg-white dark:bg-slate-900 border p-6 sm:p-7 flex flex-col justify-between gap-6 shadow-xs ${
                    isLive
                      ? 'border-japan-red shadow-md'
                      : 'border-theme-border dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-5">
                    {/* Top Status & Exam Track Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-black">
                          {isJft ? 'JFT-Basic CBT' : `JLPT ${sess.jlpt_level || 'N4'} CBT`}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          4 Sections · {sess.total_questions} Random Qs
                        </span>
                      </div>

                      {isLive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-japan-red text-white text-xs font-black">
                          <Radio className="w-3.5 h-3.5" />
                          <span>LIVE NOW</span>
                        </span>
                      ) : isStartingSoon ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-xs font-black">
                          <Bell className="w-3.5 h-3.5" />
                          <span>Starting Within {sess.reminder_minutes_before || 10}m</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-xs font-bold">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Scheduled</span>
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <div className="space-y-1.5">
                      <h2 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                        {sess.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {sess.description}
                      </p>
                    </div>

                    {/* Synchronized Clock & Countdown Ledger */}
                    <div className="rounded-xl bg-theme-wash/70 dark:bg-slate-950 border border-theme-border/80 dark:border-slate-800 p-4 grid grid-cols-3 divide-x divide-theme-border/80 dark:divide-slate-800 tabular-nums">
                      <div className="pr-3">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Daily Time
                        </div>
                        <div className="text-sm sm:text-base font-black text-slate-950 dark:text-white mt-0.5">
                          {sess.local_start_label}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {sess.timezone_name}
                        </div>
                      </div>

                      <div className="px-3">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {isLive ? 'Time Remaining' : 'Starts In'}
                        </div>
                        <div className="text-sm sm:text-base font-mono font-black text-japan-red mt-0.5">
                          {isLive
                            ? formatCountdown(timing.remainingSeconds)
                            : formatCountdown(timing.secondsUntilStart)}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {sess.duration_minutes} min total
                        </div>
                      </div>

                      <div className="pl-3">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Registered
                        </div>
                        <div className="text-sm sm:text-base font-black text-slate-950 dark:text-white mt-0.5 flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                          <span>{sess.registered_count}</span>
                        </div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          {sess.participants_count} finished
                        </div>
                      </div>
                    </div>

                    {/* 4-Section Random Pool Breakdown */}
                    <div className="grid grid-cols-2 gap-2">
                      {(sess.sections_summary || []).map((sec, i) => (
                        <div
                          key={sec.key}
                          className="rounded-xl border border-theme-border/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                            <span className="font-mono text-slate-400 mr-1.5">0{i + 1}</span>
                            {sec.name}
                          </span>
                          <span className="font-mono font-bold text-theme-ink dark:text-theme-coral shrink-0 tabular-nums">
                            {sec.count} Qs
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Late-Entry Notice when exam is already in progress */}
                    {isLateNow && !sess.my_attempt?.is_completed && (
                      <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-black">Exam already started — you are {formatLateMinutes(timing.lateBySeconds)} late.</strong>{' '}
                          You can still enter right now, and your CBT timer will automatically sync to the remaining{' '}
                          <strong className="font-mono">{formatCountdown(timing.remainingSeconds)}</strong>.
                        </div>
                      </div>
                    )}

                    {/* Already Completed Result Pill */}
                    {sess.my_attempt?.is_completed && (
                      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-200">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Completed · Score:{' '}
                            <strong className="font-mono">
                              {sess.my_attempt.scaled_score}/{sess.my_attempt.max_score}
                            </strong>{' '}
                            ({sess.my_attempt.passed ? 'PASS' : 'REVIEW'})
                          </span>
                        </div>
                        {sess.my_attempt.is_late_entry && (
                          <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            Joined {formatLateMinutes(sess.my_attempt.late_by_seconds)} late
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Primary Action Footer */}
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    {isLive ? (
                      <Link
                        href={
                          isAuthenticated
                            ? `/live-exam/${sess.id}`
                            : `/accounts/login?next=/live-exam/${sess.id}`
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-sm font-black transition-colors"
                      >
                        <GraduationCap className="w-4 h-4" />
                        <span>
                          {sess.my_attempt?.is_completed
                            ? 'View My Score & Live Standings'
                            : isLateNow
                            ? `Join Live Exam Late (${formatCountdown(timing.remainingSeconds)} left)`
                            : 'Enter Live CBT Exam Hall'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    ) : sess.is_registered ? (
                      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Registered · Notification will arrive {sess.reminder_minutes_before || 10} min before start
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                          Unlocks in {formatCountdown(timing.secondsUntilStart)}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={registeringId === sess.id}
                        onClick={() => handleRegister(sess)}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-950 dark:bg-white hover:bg-japan-red dark:hover:bg-theme-surface text-white dark:text-slate-950 text-sm font-black transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Bell className="w-4 h-4" />
                        <span>
                          {registeringId === sess.id
                            ? 'Registering...'
                            : `Register for Today's ${isJft ? 'JFT-Basic' : 'JLPT'} Live Exam`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}

                    {/* Staff / Admin One-Click Draft CBT Preview */}
                    {user?.is_staff && !isLive && (
                      <Link
                        href={`/live-exam/${sess.id}?preview=1`}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-[#2F5E1E] text-[#2F5E1E] dark:text-emerald-400 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-extrabold transition-colors"
                      >
                        <span>Admin: Preview Live CBT Interface Now</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* =====================================================================
            3. HOW DAILY LIVE EXAMS WORK (3-COLUMN EDITORIAL RULES)
           ===================================================================== */}
        <section className="pt-8 border-t border-theme-border/80 dark:border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
              <ShieldCheck className="w-4 h-4 text-japan-red" />
              <span>01 · Fair Randomized 4-Section Paper</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Every day the server randomly draws fresh questions from all 4 sections and locks that exact set for today&apos;s session, conducted in the official Prometric-style JFT CBT interface.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
              <Bell className="w-4 h-4 text-japan-red" />
              <span>02 · Registration &amp; 10-Min Alerts</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Registering sends an immediate confirmation notice, and an automatic alert triggers 10 minutes before the live hall opens via your notification bell and email.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
              <Clock className="w-4 h-4 text-japan-red" />
              <span>03 · Mid-Exam Late Entry Sync</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Missed the start bell? You can still enter mid-exam — the hall displays how many minutes late you joined and syncs your countdown clock to the shared closing time.
            </p>
          </div>
        </section>

        {/* =====================================================================
            4. TODAY'S LIVE EXAM LEADERBOARD
           ===================================================================== */}
        <section className="pt-8 border-t border-theme-border/80 dark:border-slate-800/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
                <Trophy className="w-4 h-4 text-japan-red" />
                <span>Synchronized Session Standings</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight mt-1">
                {activeLeaderboardSession?.title || 'Today’s Live Exam Leaderboard'}
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 bg-theme-surface dark:bg-slate-900 p-1 rounded-xl border border-theme-border dark:border-slate-800 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveLeaderboardTab('jft')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  activeLeaderboardTab === 'jft'
                    ? 'bg-japan-red text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                JFT-Basic Live
              </button>
              <button
                type="button"
                onClick={() => setActiveLeaderboardTab('jlpt')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  activeLeaderboardTab === 'jlpt'
                    ? 'bg-japan-red text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                JLPT Live
              </button>
            </div>
          </div>

          {!activeLeaderboardSession || (activeLeaderboardSession.leaderboard || []).length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-10 text-center space-y-2">
              <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                No completed submissions for this session yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Register above and be the first candidate on today&apos;s Live Exam leaderboard!
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-theme-border dark:border-slate-800 bg-theme-wash/60 dark:bg-slate-950 text-xs font-bold text-slate-500 dark:text-slate-400">
                      <th className="py-3 px-4">Live Rank</th>
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-4">Problems Solved</th>
                      <th className="py-3 px-4">Score</th>
                      <th className="py-3 px-4">Overall Rank</th>
                      <th className="py-3 px-4">Entry Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm tabular-nums">
                    {activeLeaderboardSession.leaderboard.map((row) => (
                      <tr key={row.username} className="hover:bg-theme-wash/40 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4 font-mono font-black text-slate-950 dark:text-white">
                          #{row.rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-extrabold text-slate-950 dark:text-white">{row.full_name}</div>
                          <div className="text-[11px] text-slate-400">@{row.username} · {row.country}</div>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                          {row.correct_count} / {row.total_questions}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-black text-japan-red">
                          {row.scaled_score} / {row.max_score}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-theme-ink dark:text-theme-coral">
                          {row.overall_rank ? `Overall #${row.overall_rank}` : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          {row.is_late_entry ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold">
                              Late +{formatLateMinutes(row.late_by_seconds)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold">
                              On Time
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* =====================================================================
            5. RECENT COMPLETED LIVE EXAMS (POST-EXAM PUBLIC RESULTS ARCHIVE)
           ===================================================================== */}
        {recentEnded.length > 0 && (
          <section className="pt-8 border-t border-theme-border/80 dark:border-slate-800/80 space-y-4">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-950 dark:text-white tracking-tight">
                Recent Completed Live Exams
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Entry is closed for completed sessions — open any session to view every participant, problems solved, live rank, and overall rank.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentEnded.map((ended) => (
                <Link
                  key={ended.id}
                  href={`/live-exam/${ended.id}`}
                  className="group rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 hover:border-japan-red p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="text-theme-ink dark:text-theme-coral">
                        {ended.exam_type === 'jft' ? 'JFT-Basic Live' : `JLPT ${ended.jlpt_level} Live`}
                      </span>
                      <span className="font-mono text-slate-400">{ended.exam_date}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-slate-950 dark:text-white group-hover:text-japan-red transition-colors">
                      {ended.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {ended.participants_count} participant(s) · {ended.total_questions} questions
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-japan-red dark:text-theme-coral">
                    <span>View Full Results &amp; Standings</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
