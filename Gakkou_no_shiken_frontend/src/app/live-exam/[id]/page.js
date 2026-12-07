'use client';

import React, { useState, useEffect, use, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { startLiveExam, submitLiveExam, getLiveExamResults } from '@/lib/api';
import { useAuth } from '@/components/AuthContext';
import OfficialCbtQuizEngine from '@/components/OfficialCbtQuizEngine';

const REVIEW_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'id', label: 'Indonesia' },
  { code: 'ne', label: 'नेपाली' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'tl', label: 'Tagalog' },
  { code: 'hi', label: 'हिन्दी' },
];

function formatLateLabel(secs) {
  const m = Math.floor((secs || 0) / 60);
  const s = Math.floor((secs || 0) % 60);
  if (m <= 0) return `${s} seconds`;
  return s > 0 ? `${m} min ${s} sec` : `${m} min`;
}

function formatHms(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function LiveExamCbtRoomInner({ params: paramsPromise }) {
  const params = use(paramsPromise);
  const sessionId = params?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPreviewParam = ['1', 'true', 'yes'].includes((searchParams?.get('preview') || '').toLowerCase());
  const senseiKeyParam = (searchParams?.get('key') || '').trim();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [gateState, setGateState] = useState(null); // { type: 'upcoming'|'ended'|'error', detail, session, resultsHall }
  const [examData, setExamData] = useState(null);
  const [showLateModal, setShowLateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultData, setResultData] = useState(null);
  const [reviewLang, setReviewLang] = useState('en');
  const [showReview, setShowReview] = useState(false);

  const loadExam = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setGateState(null);
    try {
      const data = await startLiveExam(sessionId, isPreviewParam, senseiKeyParam);
      if (data?.already_submitted) {
        setResultData({
          result: {
            ...data.attempt,
            pass_mark: data.session?.exam_type === 'jft' ? 200 : 90,
          },
          leaderboard: data.leaderboard || [],
          review: [],
          session: data.session,
        });
      } else {
        setExamData(data);
        if (data.session?.is_late_entry && !data.is_admin_preview) {
          setShowLateModal(true);
        }
      }
    } catch (err) {
      if (err?.status === 401) {
        try {
          const pubRes = await getLiveExamResults(sessionId);
          if (pubRes?.session?.status === 'ended') {
            setGateState({
              type: 'ended',
              detail: 'This live exam has ended. Entry is closed — view the official standings below.',
              session: pubRes.session,
              resultsHall: pubRes,
            });
            return;
          }
        } catch {}
        router.push(`/accounts/login?next=/live-exam/${sessionId}${isPreviewParam ? '?preview=1' : ''}`);
        return;
      }
      const sess = err?.data?.session || null;
      const st = sess?.status || 'error';
      if (st === 'ended') {
        let pubRes = null;
        try {
          pubRes = await getLiveExamResults(sessionId);
        } catch {}
        setGateState({
          type: 'ended',
          detail: err?.data?.detail || 'This live exam has ended. Entry is closed.',
          session: pubRes?.session || sess,
          resultsHall: pubRes,
        });
        return;
      }
      setGateState({
        type: st === 'upcoming' || st === 'starting_soon' ? 'upcoming' : 'error',
        detail: err?.data?.detail || err?.message || 'Unable to enter live exam.',
        session: sess,
        resultsHall: null,
      });
    } finally {
      setLoading(false);
    }
  }, [sessionId, isPreviewParam, router]);

  useEffect(() => {
    loadExam();
  }, [loadExam]);

  const handleCbtSubmit = useCallback(
    async (answersPayload) => {
      if (!sessionId || submitting) return;
      setSubmitting(true);
      try {
        const res = await submitLiveExam(sessionId, answersPayload);
        setResultData({
          result: res.result,
          review: res.review || [],
          leaderboard: res.leaderboard || [],
          session: examData?.session,
        });
      } catch (err) {
        alert(err?.data?.detail || 'Failed to submit live exam. Please try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [sessionId, submitting, examData]
  );

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-10 h-10 border-4 border-[#6B9E2B] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-slate-700">Loading Official JFT CBT Live Exam...</p>
      </div>
    );
  }

  // Gate State (Ended -> Public Post-Exam Results Hall; Upcoming -> Waiting Room)
  if (gateState) {
    if (gateState.type === 'ended') {
      const hall = gateState.resultsHall;
      const standings = hall?.leaderboard || [];
      const nextSess = hall?.next_session || null;
      const sessMeta = hall?.session || gateState.session;

      return (
        <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#060913] text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                href="/live-exam"
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-japan-red transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Live Exam Arena</span>
              </Link>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-extrabold">
                Exam Ended · Entry Closed
              </span>
            </div>

            <div className="rounded-2xl bg-theme-wash/70 dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-japan-red dark:text-theme-coral">
                  Official Post-Exam Results Hall
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white tracking-tight">
                  {sessMeta?.title || 'Completed Daily Live Exam'}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  This live exam window has ended and cannot be entered anymore. Below are all candidates who participated, how many problems they solved, their rank in this exam, and their overall global rank.
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-white dark:bg-slate-950 border border-theme-border dark:border-slate-800 px-5 py-3.5 text-center tabular-nums">
                <div className="text-2xl font-black text-slate-950 dark:text-white">{standings.length}</div>
                <div className="text-[11px] font-semibold text-slate-500">Participants</div>
              </div>
            </div>

            {nextSess && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-japan-red/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-japan-red dark:text-theme-coral">
                    Next Random Live Exam Open for Registration
                  </div>
                  <div className="text-base font-black text-slate-950 dark:text-white">
                    {nextSess.title} · {nextSess.local_start_label} ({nextSess.timezone_name})
                  </div>
                </div>
                <Link
                  href="/live-exam"
                  className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs sm:text-sm font-extrabold transition-colors shrink-0"
                >
                  <span>Register for Next Exam</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            )}

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 overflow-hidden">
              <div className="px-6 py-4 border-b border-theme-border/80 dark:border-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-japan-red" />
                  <h2 className="text-base font-black text-slate-950 dark:text-white">
                    Final Rankings &amp; Problems Solved
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {sessMeta?.total_questions || 40} Total Questions
                </span>
              </div>

              {standings.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No candidates submitted answers during this live session.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
                    <thead>
                      <tr className="bg-theme-wash/60 dark:bg-slate-950 border-b border-theme-border dark:border-slate-800 text-xs font-bold text-slate-500">
                        <th className="py-3 px-4">Live Rank</th>
                        <th className="py-3 px-4">Candidate</th>
                        <th className="py-3 px-4">Problems Solved</th>
                        <th className="py-3 px-4">Score</th>
                        <th className="py-3 px-4">Overall Rank</th>
                        <th className="py-3 px-4">Entry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {standings.map((row) => (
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
                            {row.scaled_score}/{row.max_score}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-theme-ink dark:text-theme-coral">
                            {row.overall_rank ? `Overall #${row.overall_rank}` : '—'}
                          </td>
                          <td className="py-3.5 px-4 text-xs">
                            {row.is_late_entry ? `Late +${formatLateLabel(row.late_by_seconds)}` : 'On Time'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-theme-wash dark:bg-[#060913] flex items-center justify-center p-4">
        <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-6 sm:p-8 text-center space-y-5 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-theme-surface dark:bg-slate-800 text-japan-red flex items-center justify-center mx-auto">
            {gateState.type === 'upcoming' ? <Clock className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-black text-slate-950 dark:text-white">
              {gateState.session?.title || 'Daily Live Exam Hall'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">{gateState.detail}</p>
            {gateState.session?.local_start_label && gateState.type === 'upcoming' && (
              <p className="text-xs font-bold text-theme-ink dark:text-theme-coral pt-1">
                Official Start: {gateState.session.local_start_label} ({gateState.session.timezone_name})
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/live-exam"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-theme-border dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-theme-surface transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Live Exam Arena</span>
            </Link>
            {gateState.type === 'upcoming' && user?.is_staff && (
              <Link
                href={`/live-exam/${sessionId}?preview=1`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6B9E2B] hover:bg-[#5A8226] text-white text-xs font-extrabold transition-colors"
              >
                <Eye className="w-4 h-4" />
                <span>Admin Preview CBT UI</span>
              </Link>
            )}
            {gateState.type === 'upcoming' && (
              <button
                type="button"
                onClick={loadExam}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-extrabold cursor-pointer transition-colors"
              >
                <span>Check Again</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Post-Exam Scorecard & Live Leaderboard Screen
  if (resultData) {
    const res = resultData.result;
    const isJft = (resultData.session?.exam_type || (res.max_score === 250 ? 'jft' : 'jlpt')) === 'jft';
    const breakdownEntries = Object.values(res.section_breakdown || {});

    return (
      <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#060913] text-slate-900 dark:text-slate-100 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/live-exam"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-japan-red transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Live Exam Arena</span>
            </Link>
            <span className="font-mono text-xs font-bold text-slate-400">
              {resultData.session?.title || 'Live Exam Scorecard'}
            </span>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-theme-border/80 dark:border-slate-800">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-black ${
                      res.passed
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/60 text-japan-red border border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {res.passed ? 'PASSED' : 'NEEDS MORE PRACTICE'}
                  </span>
                  {res.is_late_entry && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold">
                      Late Entry (+{formatLateLabel(res.late_by_seconds)})
                    </span>
                  )}
                  {res.my_rank && (
                    <span className="px-2.5 py-1 rounded-lg bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-xs font-black">
                      Live Rank #{res.my_rank}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-950 dark:text-white pt-1">
                  {isJft ? 'JFT-Basic Live Exam Scorecard' : 'JLPT Live Exam Scorecard'}
                </h1>
              </div>

              <div className="text-left sm:text-right tabular-nums">
                <div className="text-4xl sm:text-5xl font-black text-japan-red leading-none">
                  {res.scaled_score}
                  <span className="text-lg font-bold text-slate-400"> / {res.max_score}</span>
                </div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                  {res.correct_count} / {res.total_questions} solved · Pass mark: {res.pass_mark}
                </div>
              </div>
            </div>

            {breakdownEntries.length > 0 && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
                {breakdownEntries.map((sec, idx) => {
                  const pct = sec.total > 0 ? Math.round((sec.correct / sec.total) * 100) : 0;
                  return (
                    <div
                      key={idx}
                      className="rounded-xl bg-theme-wash/50 dark:bg-slate-950 border border-theme-border/80 dark:border-slate-800 p-4 space-y-2"
                    >
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-300 truncate">
                        {sec.name}
                      </div>
                      <div className="text-xl font-black text-slate-950 dark:text-white">
                        {sec.correct}/{sec.total}
                        <span className="text-xs font-semibold text-slate-400 ml-1.5">({pct}%)</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-japan-red rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(resultData.review || []).length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowReview((v) => !v)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Globe className="w-4 h-4" />
                  <span>{showReview ? 'Hide Answer Review' : 'Review Answers & Explanations'}</span>
                </button>
              </div>
            )}
          </div>

          {showReview && (resultData.review || []).length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-black text-slate-950 dark:text-white">
                  Answer Review ({resultData.review.length} Questions)
                </h2>
                <div className="flex items-center gap-1 overflow-x-auto">
                  {REVIEW_LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => setReviewLang(l.code)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        reviewLang === l.code
                          ? 'bg-japan-red text-white'
                          : 'bg-theme-surface dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {resultData.review.map((item, idx) => {
                  const expl =
                    typeof item.explanation === 'object' && item.explanation
                      ? item.explanation[reviewLang] || item.explanation.en || item.explanation.English || ''
                      : '';
                  return (
                    <div
                      key={item.id || idx}
                      className="rounded-xl border border-theme-border/80 dark:border-slate-800 p-4 space-y-1.5 text-xs sm:text-sm"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-bold text-slate-950 dark:text-white">
                          <span className="font-mono text-slate-400 mr-2">Q{idx + 1}</span>
                          {item.prompt}
                        </div>
                        {item.is_correct ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-japan-red shrink-0 mt-0.5" />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs pt-1">
                        <span className={item.is_correct ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-japan-red font-bold'}>
                          Your Answer: {item.selected_label}
                        </span>
                        {!item.is_correct && (
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            Correct: {item.correct_label}
                          </span>
                        )}
                      </div>
                      {expl && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 pt-1 leading-relaxed">
                          {expl}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(resultData.leaderboard || []).length > 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 overflow-hidden">
              <div className="px-6 py-4 border-b border-theme-border/80 dark:border-slate-800 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-japan-red" />
                <h2 className="text-base font-black text-slate-950 dark:text-white">
                  Live Session Leaderboard
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm tabular-nums">
                  <thead>
                    <tr className="bg-theme-wash/60 dark:bg-slate-950 border-b border-theme-border dark:border-slate-800 text-xs font-bold text-slate-500">
                      <th className="py-3 px-4">Live Rank</th>
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-4">Solved</th>
                      <th className="py-3 px-4">Score</th>
                      <th className="py-3 px-4">Overall Rank</th>
                      <th className="py-3 px-4">Entry</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {resultData.leaderboard.map((row) => (
                      <tr key={row.username}>
                        <td className="py-3 px-4 font-mono font-black">#{row.rank}</td>
                        <td className="py-3 px-4 font-bold">{row.full_name}</td>
                        <td className="py-3 px-4 font-semibold">
                          {row.correct_count}/{row.total_questions}
                        </td>
                        <td className="py-3 px-4 font-mono font-black text-japan-red">
                          {row.scaled_score}/{row.max_score}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-theme-ink dark:text-theme-coral">
                          {row.overall_rank ? `Overall #${row.overall_rank}` : '—'}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {row.is_late_entry ? `Late +${formatLateLabel(row.late_by_seconds)}` : 'On Time'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // EXACT SAME SINGLE JFT CBT ENGINE AS /test/[id] (Zero Duplicate UI!)
  // =========================================================================
  const session = examData?.session || {};
  const isAdminPreview = Boolean(examData?.is_admin_preview);
  const steps = examData?.steps || [];
  const totalQ = steps.reduce((acc, s) => acc + (s.questions?.length || 0), 0);

  const customLabels = {};
  const customShorts = {};
  (examData?.sections || []).forEach((s) => {
    customLabels[s.key] = s.name;
    customShorts[s.key] = s.short;
  });

  const externalQuizData = {
    test: {
      id: session.id,
      title: session.title || 'Daily Live Exam',
      category: 'basic',
      is_published: !isAdminPreview,
      is_actual_exam_demo: false,
      time_limit_seconds: session.remaining_seconds ?? 3600,
    },
    steps,
    total_steps: steps.length,
    total_questions: totalQ,
  };

  return (
    <>
      <OfficialCbtQuizEngine
        externalQuizData={externalQuizData}
        initialTimeSeconds={session.remaining_seconds ?? 3600}
        initialAnswers={examData?.saved_answers || {}}
        customSectionLabels={Object.keys(customLabels).length > 0 ? customLabels : null}
        customSectionShortLabels={Object.keys(customShorts).length > 0 ? customShorts : null}
        isAdminPreview={isAdminPreview}
        exitPreviewHref="/live-exam"
        lateEntryBanner={
          session.is_late_entry && !isAdminPreview
            ? {
                lateLabel: formatLateLabel(session.late_by_seconds),
                startLabel: session.local_start_label,
                timezoneName: session.timezone_name,
              }
            : null
        }
        onCustomSubmit={handleCbtSubmit}
      />

      {/* EXPLICIT LATE ENTRY NOTICE MODAL (Dismissible overlay over the fixed JFT CBT UI) */}
      {showLateModal && session.is_late_entry && !isAdminPreview && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-white border-2 border-[#D97706] p-6 space-y-4 shadow-xl text-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#B45309]">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <h2 className="text-lg font-black text-slate-950">You Entered Late</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowLateModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              This daily live exam started at{' '}
              <strong>
                {session.local_start_label} ({session.timezone_name})
              </strong>
              . You are entering{' '}
              <strong className="text-[#B45309]">{formatLateLabel(session.late_by_seconds)} late</strong>.
            </p>
            <div className="rounded-xl bg-[#FEF3C7] border border-[#F59E0B] p-3.5 text-xs font-bold text-[#78350F] tabular-nums">
              Remaining synced exam time:{' '}
              <strong className="font-mono text-sm">{formatHms(session.remaining_seconds)}</strong>. The exam will auto-submit when the official live clock reaches 00:00:00.
            </div>
            <button
              type="button"
              onClick={() => setShowLateModal(false)}
              className="w-full py-2.5 rounded-lg bg-[#6B9E2B] hover:bg-[#5A8226] text-white text-sm font-black cursor-pointer transition-colors"
            >
              Understood — Continue Exam Now
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default function LiveExamCbtRoomPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="w-10 h-10 border-4 border-[#6B9E2B] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LiveExamCbtRoomInner params={params} />
    </Suspense>
  );
}
