'use client';

import React, { useState, useEffect, useRef, use, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Flag,
  Globe,
  Radio,
  ShieldCheck,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { startLiveExam, submitLiveExam, getLiveExamResults } from '@/lib/api';
import { formatPrompt, renderUnderline } from '@/lib/utils';
import { useAuth } from '@/components/AuthContext';
import ExamSecurityGuard from '@/components/ExamSecurityGuard';
import ZoomableImage from '@/components/ZoomableImage';

const TRANSLATION_LANGUAGES = [
  { key: 'Bengali', altKey: 'bn', label: 'Bengali (বাংলা)' },
  { key: 'English', altKey: 'en', label: 'English' },
  { key: 'Indonesian', altKey: 'id', label: 'Indonesian (Bahasa)' },
  { key: 'Nepali', altKey: 'ne', label: 'Nepali (नेपाली)' },
  { key: 'Vietnamese', altKey: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { key: 'Tagalog', altKey: 'tl', label: 'Tagalog' },
  { key: 'Hindi', altKey: 'hi', label: 'Hindi (हिन्दी)' },
  { key: 'Chinese', altKey: 'zh', label: 'Chinese (中文)' },
  { key: 'Myanmar', altKey: 'my', label: 'Myanmar (မြန်မာ)' },
  { key: 'Thai', altKey: 'th', label: 'Thai (ไทย)' },
];

const REVIEW_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'id', label: 'Indonesia' },
  { code: 'ne', label: 'नेपाली' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'tl', label: 'Tagalog' },
  { code: 'hi', label: 'हिन्दी' },
];

function formatTimer(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatLateLabel(secs) {
  const m = Math.floor((secs || 0) / 60);
  const s = Math.floor((secs || 0) % 60);
  if (m <= 0) return `${s} seconds`;
  return s > 0 ? `${m} min ${s} sec` : `${m} min`;
}

function LiveExamCbtRoomInner({ params: paramsPromise }) {
  const params = use(paramsPromise);
  const sessionId = params?.id;
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPreviewParam = ['1', 'true', 'yes'].includes((searchParams?.get('preview') || '').toLowerCase());
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [gateState, setGateState] = useState(null); // { type: 'upcoming'|'ended'|'error', detail, session, resultsHall }
  const [examData, setExamData] = useState(null);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [showLateModal, setShowLateModal] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLangKey, setSelectedLangKey] = useState('English');
  const [submitting, setSubmitting] = useState(false);
  const [resultData, setResultData] = useState(null);
  const [reviewLang, setReviewLang] = useState('en');
  const [showReview, setShowReview] = useState(false);

  const submittedRef = useRef(false);
  const answersRef = useRef({});
  answersRef.current = answers;

  const loadExam = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setGateState(null);
    try {
      const data = await startLiveExam(sessionId, isPreviewParam);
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
        setAnswers(data.saved_answers || {});
        setTimeLeft(data.session?.remaining_seconds ?? 3600);
        if (data.session?.is_late_entry) {
          setShowLateModal(true);
        }
      }
    } catch (err) {
      if (err?.status === 401) {
        // Check if this session has already ended so even guests can view public Post-Exam Results Hall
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
        router.push(`/accounts/login?next=/live-exam/${sessionId}`);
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

  const handleFinalSubmit = useCallback(async () => {
    if (submittedRef.current || !sessionId) return;
    submittedRef.current = true;
    setSubmitting(true);
    setShowSubmitConfirm(false);
    try {
      const res = await submitLiveExam(sessionId, answersRef.current);
      setResultData({
        result: res.result,
        review: res.review || [],
        leaderboard: res.leaderboard || [],
        session: examData?.session,
      });
    } catch (err) {
      submittedRef.current = false;
      alert(err?.data?.detail || 'Failed to submit live exam. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [sessionId, examData]);

  // Synchronized live countdown clock (auto-submits at 00:00 — paused in Admin Preview)
  useEffect(() => {
    if (!examData || examData.is_admin_preview || resultData || timeLeft === null) return;
    if (timeLeft <= 0) {
      handleFinalSubmit();
      return;
    }
    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(t);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [examData, resultData, timeLeft, handleFinalSubmit]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F2F2F2] flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-10 h-10 border-4 border-[#2F5E1E] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold text-slate-700">Connecting to Live CBT Exam Hall...</p>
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

            {/* Locked Session Summary Banner */}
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

            {/* Next Scheduled Live Exam Callout */}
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

            {/* Complete Participants Table */}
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F5E1E] hover:bg-[#234716] text-white text-xs font-extrabold transition-colors"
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

  // Post-Exam Results & Live Leaderboard Screen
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

          {/* Official Scorecard */}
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
                  {res.correct_count} / {res.total_questions} correct · Pass mark: {res.pass_mark}
                </div>
              </div>
            </div>

            {/* 4-Section Breakdown */}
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

            {/* Review Toggle */}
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

          {/* Question-by-Question Review */}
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

          {/* Session Leaderboard */}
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
  // AUTHENTIC PROMETRIC JFT 4-SECTION CBT LIVE EXAM UI (Matches /test/[id])
  // =========================================================================
  const steps = examData?.steps || [];
  const sections = examData?.sections || [];
  const session = examData?.session || {};
  const isAdminPreview = Boolean(examData?.is_admin_preview);
  const step = steps[currentStepIdx];
  const question = step?.questions?.[0];
  const totalSteps = steps.length;
  const answeredCount = Object.keys(answers).filter((k) => answers[k] !== null && answers[k] !== undefined).length;
  const isLowTime = !isAdminPreview && timeLeft !== null && timeLeft <= 300;
  const activeSectionSteps = steps.filter((s) => s.section === step?.section);

  const getTranslationText = (q, langObj) => {
    if (!q?.translations || typeof q.translations !== 'object') return '';
    return (
      q.translations[langObj.key] ||
      q.translations[langObj.altKey] ||
      q.translations[langObj.key.toLowerCase()] ||
      ''
    );
  };

  return (
    <div className="min-h-[100dvh] bg-[#E5E7EB] text-[#000000] flex flex-col select-none">
      <ExamSecurityGuard isActive={!isAdminPreview} />

      {/* 0. ADMIN DRAFT PREVIEW BAR */}
      {isAdminPreview && (
        <div className="bg-slate-950 text-white px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>ADMIN DRAFT PREVIEW MODE:</strong> Viewing exact Prometric JFT CBT UI for{' '}
              {session.title} (starts at {session.local_start_label} {session.timezone_name}). No attempt is recorded.
            </span>
          </div>
          <Link
            href="/live-exam"
            className="px-3 py-1 rounded bg-white text-slate-950 text-[11px] font-black hover:bg-slate-200 transition-colors"
          >
            Exit Preview
          </Link>
        </div>
      )}

      {/* 1. OFFICIAL PROMETRIC CBT TOP HEADER */}
      <header className="bg-[#FFFFFF] border-b-2 border-[#94A3B8] px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#2F5E1E] text-white text-xs font-black shrink-0">
            <Radio className="w-3.5 h-3.5" />
            <span>{isAdminPreview ? 'PREVIEW CBT' : 'LIVE CBT'}</span>
          </span>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-black text-slate-950 truncate">{session.title}</h1>
            <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
              Question {currentStepIdx + 1} of {totalSteps} · {answeredCount} answered
            </p>
          </div>
        </div>

        {/* 4-Section Prometric Tabs (Desktop) */}
        <div className="hidden xl:flex items-center gap-1">
          {sections.map((sec, idx) => {
            const isCurrent = step?.section === sec.key;
            const firstIdxInSec = steps.findIndex((s) => s.section === sec.key);
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => {
                  if (firstIdxInSec !== -1) setCurrentStepIdx(firstIdxInSec);
                }}
                className={`px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                  isCurrent
                    ? 'cbt-tab-green'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-md'
                }`}
              >
                {idx + 1}. {sec.name}
              </button>
            );
          })}
        </div>

        {/* Live Synced Countdown Clock + Finish Button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border-2 font-mono text-sm font-black tabular-nums ${
              isLowTime
                ? 'bg-red-50 border-red-600 text-red-700'
                : 'bg-[#F8FAFC] border-[#475569] text-slate-950'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>{formatTimer(timeLeft)}</span>
          </div>

          {!isAdminPreview && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowSubmitConfirm(true)}
              className="px-3.5 py-1.5 rounded bg-[#DB1A1A] hover:bg-[#B81515] text-white text-xs sm:text-sm font-black cursor-pointer transition-colors disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Finish Exam'}
            </button>
          )}
        </div>
      </header>

      {/* 2. PERSISTENT LATE-ENTRY WARNING BANNER */}
      {session.is_late_entry && (
        <div className="bg-[#FEF3C7] border-b-2 border-[#D97706] px-4 py-2 text-xs sm:text-sm font-bold text-[#78350F] flex flex-wrap items-center justify-center gap-2 text-center">
          <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
          <span>
            <strong>Late Entry Notice:</strong> You joined{' '}
            <strong>{formatLateLabel(session.late_by_seconds)} late</strong> (exam started at{' '}
            {session.local_start_label} {session.timezone_name}). Your clock is synchronized with
            the live closing time.
          </span>
        </div>
      )}

      {/* 3. MOBILE / TABLET 4-SECTION TABS */}
      <div className="xl:hidden bg-white border-b border-slate-300 px-3 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {sections.map((sec, idx) => {
          const isCurrent = step?.section === sec.key;
          const firstIdxInSec = steps.findIndex((s) => s.section === sec.key);
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => {
                if (firstIdxInSec !== -1) setCurrentStepIdx(firstIdxInSec);
              }}
              className={`px-3 py-1.5 text-xs font-extrabold whitespace-nowrap cursor-pointer shrink-0 ${
                isCurrent ? 'cbt-tab-green' : 'bg-slate-100 text-slate-800 rounded-md'
              }`}
            >
              {idx + 1}. {sec.name}
            </button>
          );
        })}
      </div>

      {/* 4. AUTHENTIC PROMETRIC SPLIT WORKSPACE (Left Green Chevron Sidebar + Right White Canvas) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 w-full max-w-[1600px] mx-auto bg-white border-x border-slate-300">
        {/* LEFT PROMETRIC SIDEBAR: Green Chevron Tabs for Active Section */}
        <aside className="lg:w-28 xl:w-32 bg-[#F1F5F9] border-b lg:border-b-0 lg:border-r-2 border-slate-300 p-2 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto shrink-0 custom-scrollbar">
          <div className="hidden lg:block text-[10px] font-black text-slate-600 uppercase tracking-wide pb-1.5 border-b border-slate-300 text-center">
            {step?.section_label?.split(' ')[0] || 'Section'}
          </div>
          {activeSectionSteps.map((st, secIdx) => {
            const globalIdx = steps.indexOf(st);
            const qId = st.questions?.[0]?.id;
            const isAnswered = answers[qId] !== undefined && answers[qId] !== null;
            const isFlagged = Boolean(flagged[qId]);
            const isActive = globalIdx === currentStepIdx;

            return (
              <button
                key={st.step_num}
                type="button"
                onClick={() => setCurrentStepIdx(globalIdx)}
                className={`min-w-[44px] lg:w-full h-8 text-xs font-black flex items-center justify-between px-2 transition-opacity shadow-2xs relative cursor-pointer shrink-0 ${
                  isActive ? 'cbt-chevron-tab' : 'cbt-tab-green opacity-90 hover:opacity-100'
                }`}
              >
                <span className="tabular-nums">{secIdx + 1}</span>
                <span className="flex items-center gap-0.5 pr-1">
                  {isFlagged && <Flag className="w-2.5 h-2.5 text-amber-300" />}
                  {isAnswered && <span className="text-[10px] font-extrabold text-amber-200">✓</span>}
                </span>
              </button>
            );
          })}
        </aside>

        {/* RIGHT PROMETRIC WHITE CANVAS */}
        <main className="flex-1 min-h-0 bg-white flex flex-col justify-between">
          {/* Section Bar + Flag */}
          <div className="bg-[#F8FAFC] border-b border-slate-300 px-4 sm:px-6 py-2 flex items-center justify-between gap-2">
            <span className="text-xs sm:text-sm font-extrabold text-slate-800">
              {step?.section_label || 'Live CBT Section'} — Question {currentStepIdx + 1} / {totalSteps}
            </span>
            {question && (
              <button
                type="button"
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [question.id]: !prev[question.id] }))
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs border text-xs font-extrabold cursor-pointer transition-colors ${
                  flagged[question.id]
                    ? 'bg-amber-400 border-amber-600 text-slate-950'
                    : 'bg-white border-slate-400 hover:bg-slate-100 text-slate-800'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{flagged[question.id] ? 'Flagged' : 'Flag'}</span>
              </button>
            )}
          </div>

          {/* Question Body */}
          {question ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
              <div className="max-w-4xl mx-auto space-y-4">
                {/* OFFICIAL LIGHT-BLUE PROMPT BOX CONTAINER (#EBF6FF) */}
                <div className="bg-[#EBF6FF] border border-[#C5E1F5] p-4 sm:p-6 rounded-xs space-y-3 shadow-2xs">
                  {step.group?.instruction && (
                    <div
                      className="text-sm sm:text-base text-slate-900 font-medium leading-relaxed whitespace-pre-line"
                      dangerouslySetInnerHTML={{ __html: renderUnderline(step.group.instruction) }}
                    />
                  )}
                  {question.instruction && (
                    <div
                      className="text-xs sm:text-sm font-bold text-slate-700 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: renderUnderline(question.instruction) }}
                    />
                  )}
                  <div className="text-lg sm:text-2xl font-bold text-slate-950 leading-relaxed tracking-wide">
                    {question.underline && question.prompt?.includes(question.underline) ? (
                      question.prompt.split(question.underline).map((part, i, arr) => (
                        <React.Fragment key={i}>
                          {part}
                          {i < arr.length - 1 && (
                            <u className="font-black text-[#DB1A1A]">{question.underline}</u>
                          )}
                        </React.Fragment>
                      ))
                    ) : (
                      <span dangerouslySetInnerHTML={{ __html: formatPrompt(question.prompt || '') }} />
                    )}
                  </div>
                </div>

                {/* OFFICIAL "YOUR LANGUAGE" TRANSLATION HELPER BUTTON */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowLanguageModal(true)}
                    className="inline-flex items-center justify-between gap-3 text-xs font-semibold bg-[#F5F5F5] hover:bg-[#EAEAEA] border border-[#A0A0A0] text-slate-900 px-3 py-1.5 rounded-xs shadow-2xs cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-slate-600" />
                      <span>Your Language</span>
                    </span>
                    <ExternalLink className="w-3 h-3 text-slate-500" />
                  </button>
                </div>

                {/* Shared Passage or Question Image */}
                {(step.group?.image || question.image) && (
                  <div className="my-2 flex justify-start">
                    <ZoomableImage
                      src={step.group?.image || question.image}
                      alt="Question visual"
                      className="max-h-64 sm:max-h-80 w-auto object-contain rounded border border-slate-300 shadow-xs"
                    />
                  </div>
                )}

                {/* Official Dark Audio Player Box */}
                {(step.group?.audio || question.audio) && (
                  <div className="my-2 p-3 bg-slate-900 text-white rounded-xl max-w-md shadow-xs">
                    <audio
                      controls
                      controlsList="nodownload noplaybackrate"
                      onContextMenu={(e) => e.preventDefault()}
                      src={step.group?.audio || question.audio}
                      className="w-full h-9"
                    />
                  </div>
                )}

                {/* Official Prometric Choice Boxes (.cbt-choice-box) */}
                <div className="space-y-2.5 pt-2">
                  {(question.options || []).map((opt, idx) => {
                    const isSelected = String(answers[question.id]) === String(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [question.id]: opt.id,
                          }))
                        }
                        className={`cbt-choice-box rounded-xs flex items-center gap-3 ${
                          isSelected ? 'selected' : ''
                        }`}
                      >
                        <span
                          className={`w-7 h-7 rounded-xs border border-black flex items-center justify-center text-xs font-black shrink-0 ${
                            isSelected
                              ? 'bg-[#D97706] text-white border-[#D97706]'
                              : 'bg-slate-100 text-black'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <span className="flex-1 text-left">
                          {opt.label}
                          {opt.image && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={opt.image} alt={`Option ${idx + 1}`} className="mt-2 max-h-28 object-contain" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-sm text-slate-600">No question available.</div>
          )}

          {/* Bottom Official Prometric Controls */}
          <div className="bg-[#F1F5F9] border-t-2 border-slate-300 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentStepIdx <= 0}
              onClick={() => setCurrentStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-white border-2 border-slate-500 text-slate-900 text-xs sm:text-sm font-black disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>

            <span className="text-xs font-bold text-slate-600 hidden sm:inline tabular-nums">
              Step {currentStepIdx + 1} / {totalSteps}
            </span>

            {currentStepIdx < totalSteps - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-[#2F5E1E] hover:bg-[#234716] text-white text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : isAdminPreview ? (
              <Link
                href="/live-exam"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-slate-900 text-white text-xs sm:text-sm font-black"
              >
                <span>End Preview</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-[#DB1A1A] hover:bg-[#B81515] text-white text-xs sm:text-sm font-black cursor-pointer transition-colors"
              >
                <span>Submit Live Exam</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </main>
      </div>

      {/* YOUR LANGUAGE TRANSLATION MODAL */}
      {showLanguageModal && question && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl bg-white border-2 border-slate-400 overflow-hidden shadow-xl">
            <div className="bg-[#2F5E1E] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black">
                <Globe className="w-4 h-4" />
                <span>Your Language — Instruction Helper</span>
              </div>
              <button
                type="button"
                onClick={() => setShowLanguageModal(false)}
                className="p-1 rounded hover:bg-white/20 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {TRANSLATION_LANGUAGES.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setSelectedLangKey(l.key)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                      selectedLangKey === l.key
                        ? 'bg-[#2F5E1E] text-white border-[#2F5E1E]'
                        : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="rounded-lg bg-[#EBF6FF] border border-[#C5E1F5] p-4 text-sm text-slate-900 leading-relaxed min-h-[72px]">
                {(() => {
                  const activeLang =
                    TRANSLATION_LANGUAGES.find((l) => l.key === selectedLangKey) || TRANSLATION_LANGUAGES[1];
                  const txt = getTranslationText(question, activeLang);
                  return txt || 'No translated instruction hint available for this question in the selected language.';
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LATE ENTRY MODAL (Explicit Pop-up when Candidate Enters Mid-Exam) */}
      {showLateModal && session.is_late_entry && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white border-2 border-[#D97706] p-6 space-y-4 shadow-xl">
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
              Remaining synced exam time: <strong className="font-mono text-sm">{formatTimer(timeLeft)}</strong>. The exam will auto-submit when the official live clock reaches 00:00.
            </div>
            <button
              type="button"
              onClick={() => setShowLateModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#2F5E1E] hover:bg-[#234716] text-white text-sm font-black cursor-pointer transition-colors"
            >
              Understood — Continue Exam Now
            </button>
          </div>
        </div>
      )}

      {/* SUBMIT CONFIRMATION MODAL */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-white border border-slate-300 p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2 text-slate-950">
              <ShieldCheck className="w-5 h-5 text-[#2F5E1E]" />
              <h2 className="text-lg font-black">Submit Daily Live Exam?</h2>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              You have answered <strong>{answeredCount}</strong> of <strong>{totalSteps}</strong> questions. Once submitted, your score will be finalized on today&apos;s live exam leaderboard.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Return to Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="px-5 py-2 rounded-xl bg-[#DB1A1A] hover:bg-[#B81515] text-white text-xs font-black cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LiveExamCbtRoomPage({ params }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F2F2] flex items-center justify-center p-6">
          <div className="w-10 h-10 border-4 border-[#2F5E1E] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LiveExamCbtRoomInner params={params} />
    </Suspense>
  );
}
