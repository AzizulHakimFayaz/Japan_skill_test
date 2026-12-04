'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { getJlptSetDetail, submitJlptSet } from '@/lib/api';
import {
  ArrowLeft,
  Clock,
  CheckCircle2,
  XCircle,
  Lightbulb,
  Globe,
  RotateCcw,
  BookOpen,
  Award,
  Send,
  AlertCircle,
} from 'lucide-react';

const EXPLANATION_LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'bn', label: 'বাংলা', short: 'BN' },
  { code: 'id', label: 'Indonesia', short: 'ID' },
  { code: 'ne', label: 'नेपाली', short: 'NE' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
  { code: 'tl', label: 'Tagalog', short: 'TL' },
  { code: 'hi', label: 'हिन्दी', short: 'HI' },
];

function renderHighlighted(text, underline) {
  if (!text) return null;
  if (!underline || !text.includes(underline)) return <span>{text}</span>;
  const parts = text.split(underline);
  return (
    <>
      {parts.map((p, idx) => (
        <React.Fragment key={idx}>
          {p}
          {idx < parts.length - 1 && (
            <span className="underline decoration-2 decoration-japan-red underline-offset-4 font-black text-japan-red dark:text-red-400 px-0.5">
              {underline}
            </span>
          )}
        </React.Fragment>
      ))}
    </>
  );
}

function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function JlptTestRunnerPage({ params }) {
  const resolvedParams = use(params);
  const setId = resolvedParams?.id;

  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState({});
  const [openHints, setOpenHints] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(1080);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [expLang, setExpLang] = useState('en');

  useEffect(() => {
    if (!setId) return;
    let active = true;
    setLoading(true);
    setError('');
    getJlptSetDetail(setId)
      .then((data) => {
        if (!active) return;
        setExam(data);
        setSecondsLeft(data?.time_limit_seconds || 1080);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Could not load this JLPT mock test.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setId]);

  useEffect(() => {
    if (!exam || result) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [exam, result]);

  const handleSubmit = async () => {
    if (!exam || submitting) return;
    setSubmitting(true);
    try {
      const res = await submitJlptSet(exam.id, answers);
      setResult(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err?.message || 'Failed to submit exam.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setOpenHints({});
    setResult(null);
    setSecondsLeft(exam?.time_limit_seconds || 1080);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 px-8 py-10 text-center space-y-3 shadow-sm">
          <div className="w-10 h-10 border-4 border-japan-red border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-600 dark:text-slate-400">
            Loading JLPT Mock Test...
          </p>
        </div>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <AlertCircle className="w-12 h-12 text-japan-red mx-auto" />
          <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            Unable to Load JLPT Set
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">{error}</p>
          <Link
            href="/jlpt"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs sm:text-sm font-black transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to JLPT Hub
          </Link>
        </div>
      </div>
    );
  }

  const passagesById = {};
  (exam.passages || []).forEach((p) => {
    passagesById[p.id] = p;
  });

  const answeredCount = Object.keys(answers).length;
  const totalQ = (exam.questions || []).length;
  const progressPct = totalQ > 0 ? Math.round((answeredCount / totalQ) * 100) : 0;
  const hasAnyGradable = Boolean(
    result?.review?.some((q) => q.is_gradable)
  );

  return (
    <div className="max-w-5xl mx-auto text-slate-900 dark:text-slate-100 pb-10 space-y-5">
      {/* Sticky Exam Topbar Card (Matching JLPT Hub Design) */}
      <div className="sticky top-[62px] sm:top-[72px] z-30 rounded-2xl sm:rounded-3xl bg-white/95 dark:bg-[#0c1222]/95 backdrop-blur-md border border-theme-border dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-3.5 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <Link
              href="/jlpt"
              className="p-2 rounded-xl bg-theme-surface dark:bg-slate-800 hover:bg-theme-border/70 dark:hover:bg-slate-700 text-theme-ink dark:text-theme-coral transition shrink-0"
              title="Back to JLPT Hub"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] sm:text-[11px] font-black shrink-0">
                  JLPT {exam.level}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-[10px] sm:text-[11px] font-bold truncate">
                  {exam.category}
                </span>
              </div>
              <h1 className="text-xs sm:text-base font-black truncate mt-0.5">{exam.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {!result && (
              <>
                <div className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-theme-surface/80 dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-[11px] sm:text-xs font-black flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-japan-red shrink-0" />
                  <span>{formatTimer(secondsLeft)}</span>
                </div>
                <div className="hidden md:block text-xs font-extrabold text-slate-500 dark:text-slate-400">
                  {answeredCount}/{totalQ} Answered
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-[11px] sm:text-xs font-black shadow-xs cursor-pointer disabled:opacity-60 transition"
                >
                  <Send className="w-3.5 h-3.5 shrink-0" />
                  <span>{submitting ? 'Grading...' : 'Submit'}</span>
                </button>
              </>
            )}
            {result && (
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-slate-900 hover:bg-japan-red dark:bg-white dark:hover:bg-japan-red text-white dark:text-slate-900 dark:hover:text-white text-[11px] sm:text-xs font-black cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retake Test
              </button>
            )}
          </div>
        </div>

        {/* Slim Live Progress Bar */}
        {!result && totalQ > 0 && (
          <div className="h-1 w-full bg-theme-surface dark:bg-slate-800">
            <div
              className="h-full bg-japan-red transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      <div className="space-y-4 sm:space-y-5">
        {!exam.is_ready && !result && (
          <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-4 flex items-start gap-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 shadow-2xs">
            <AlertCircle className="w-5 h-5 text-japan-red shrink-0 mt-0.5" />
            <div>
              <strong>Practice Preview Mode:</strong> Official answer keys and full 7-language explanations for this set are being uploaded. You can still practice all {totalQ} questions and view sentence meanings after submitting.
            </div>
          </div>
        )}

        {/* RESULT SUMMARY + 7-LANGUAGE EXPLANATION SWITCHER */}
        {result && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-5 sm:p-7 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="space-y-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase border ${
                      hasAnyGradable
                        ? result.passed
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-rose-50 dark:bg-rose-950/50 text-japan-red dark:text-rose-300 border-rose-200 dark:border-rose-800'
                        : 'bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral border-theme-border dark:border-slate-700'
                    }`}
                  >
                    <Award className="w-3.5 h-3.5" />
                    {hasAnyGradable
                      ? result.passed
                        ? 'Passed (60%+)'
                        : 'Keep Practicing (< 60%)'
                      : 'Practice Preview Completed'}
                  </span>

                  {hasAnyGradable ? (
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                      Score: {result.score} / {result.total_questions}{' '}
                      <span className="text-japan-red">({result.percentage}%)</span>
                    </h2>
                  ) : (
                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                      {answeredCount} / {totalQ} Questions Practiced
                    </h2>
                  )}

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    {hasAnyGradable
                      ? 'Review every question below and switch explanations into your preferred language.'
                      : 'Answer keys for this set are being uploaded soon. Review your selected answers and sentence meanings below.'}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                  <Link
                    href="/jlpt"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-theme-surface dark:bg-slate-800 hover:bg-theme-border/70 dark:hover:bg-slate-700 text-theme-ink dark:text-theme-coral text-xs font-extrabold transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> More JLPT Tests
                  </Link>
                  <button
                    type="button"
                    onClick={handleRetake}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-black transition cursor-pointer shadow-xs"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Retake This Set
                  </button>
                </div>
              </div>
            </div>

            {/* 7-Language Explanation Bar (Swipeable on Mobile, Wrap on Desktop) */}
            <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-black text-slate-700 dark:text-slate-200 shrink-0">
                <Globe className="w-4 h-4 text-japan-red" />
                <span>Explanation Language:</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap scrollbar-none">
                {EXPLANATION_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setExpLang(lang.code)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap shrink-0 border ${
                      expLang === lang.code
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs'
                        : 'bg-[#FFFFFF] dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-theme-border dark:border-slate-700 hover:bg-theme-surface dark:hover:bg-slate-700'
                    }`}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* QUESTIONS LIST */}
        <div className="space-y-4 sm:space-y-5">
          {(result ? result.review : exam.questions || []).map((q, idx) => {
            const passage = q.passage_id ? passagesById[q.passage_id] : null;
            const prevPassageId =
              idx > 0
                ? (result ? result.review : exam.questions)[idx - 1]?.passage_id
                : null;
            const showPassage = passage && passage.id !== prevPassageId;
            const userSelected = result ? q.user_answer_index : answers[q.id];
            const hintText = q.hints?.[expLang] || q.hints?.en || Object.values(q.hints || {})[0];
            const explanationText =
              q.explanation?.[expLang] ||
              q.explanation?.en ||
              Object.values(q.explanation || {}).find((v) => v && String(v).trim());

            return (
              <div key={q.id} className="space-y-3">
                {showPassage && (
                  <div className="rounded-2xl sm:rounded-3xl bg-theme-surface/60 dark:bg-slate-900 border border-theme-border dark:border-slate-700 p-4 sm:p-5">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-[11px] font-black uppercase text-theme-ink dark:text-theme-coral mb-3">
                      <BookOpen className="w-3.5 h-3.5 text-japan-red" /> Reading Passage
                    </div>
                    <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line font-medium text-slate-800 dark:text-slate-200">
                      {passage.body_ja}
                    </p>
                  </div>
                )}

                <div
                  className={`rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0f1629] border p-4 sm:p-6 shadow-2xs transition-colors ${
                    result && q.is_gradable
                      ? q.is_correct
                        ? 'border-emerald-300 dark:border-emerald-800'
                        : 'border-rose-300 dark:border-rose-800'
                      : 'border-theme-border dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black">
                        Q{idx + 1}
                      </span>
                      {q.section && (
                        <span className="px-2 py-0.5 rounded-lg bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-[11px] font-bold">
                          {q.section}
                        </span>
                      )}
                    </div>

                    {result && q.is_gradable && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black ${
                          q.is_correct
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-japan-red dark:text-rose-300'
                        }`}
                      >
                        {q.is_correct ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" /> Incorrect
                          </>
                        )}
                      </span>
                    )}

                    {!result && hintText && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-theme-surface dark:bg-slate-800 border border-theme-border dark:border-slate-700 text-theme-ink dark:text-theme-coral text-[11px] font-bold hover:bg-theme-border/60 dark:hover:bg-slate-700 cursor-pointer transition"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-japan-red" />
                        <span>{openHints[q.id] ? 'Hide Hint' : 'Hint'}</span>
                      </button>
                    )}
                  </div>

                  {q.instruction && (
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                      {q.instruction}
                    </p>
                  )}

                  <p className="text-base sm:text-lg font-bold leading-relaxed mb-4">
                    {renderHighlighted(q.question, q.underline)}
                  </p>

                  {!result && openHints[q.id] && hintText && (
                    <div className="mb-4 rounded-xl bg-theme-surface/70 dark:bg-slate-900 border border-theme-border dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-300">
                      <strong>Hint:</strong> {hintText}
                    </div>
                  )}

                  {/* Options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(q.options || []).map((opt, optIdx) => {
                      const optNum = optIdx + 1;
                      const isPicked = userSelected === optNum;
                      const isCorrectOpt = result && q.answer_index === optNum;
                      const isWrongPick = result && isPicked && q.answer_index && q.answer_index !== optNum;
                      const isUngradedPick = result && isPicked && !q.answer_index;

                      let btnStyle =
                        'bg-slate-50/80 dark:bg-slate-900 border-theme-border/80 dark:border-slate-700 hover:border-japan-red/60 hover:bg-theme-surface/40';
                      if ((!result && isPicked) || isUngradedPick) {
                        btnStyle =
                          'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs';
                      } else if (isCorrectOpt) {
                        btnStyle =
                          'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-black';
                      } else if (isWrongPick) {
                        btnStyle =
                          'bg-rose-50 dark:bg-rose-950/50 border-japan-red text-rose-900 dark:text-rose-200';
                      }

                      return (
                        <button
                          key={optNum}
                          type="button"
                          disabled={Boolean(result)}
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: optNum,
                            }))
                          }
                          className={`flex items-center gap-3 p-3 rounded-xl border text-left text-sm font-bold transition ${
                            result ? 'cursor-default' : 'cursor-pointer'
                          } ${btnStyle}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                              (!result && isPicked) || isUngradedPick
                                ? 'bg-japan-red text-white'
                                : isCorrectOpt
                                ? 'bg-emerald-600 text-white'
                                : isWrongPick
                                ? 'bg-japan-red text-white'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-theme-border dark:border-slate-700'
                            }`}
                          >
                            {optNum}
                          </span>
                          <span className="flex-1">{opt}</span>
                          {isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                          {isWrongPick && <XCircle className="w-4 h-4 text-japan-red shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Post-Submission Explanation Box */}
                  {result && (
                    <div className="mt-4 rounded-2xl bg-theme-surface/50 dark:bg-slate-900/80 border border-theme-border dark:border-slate-800 p-4 space-y-2 text-xs sm:text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-black text-slate-900 dark:text-white">
                        <span>
                          Explanation (
                          {EXPLANATION_LANGUAGES.find((l) => l.code === expLang)?.label})
                        </span>
                        {q.answer_index ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Correct Answer: #{q.answer_index}{' '}
                            {q.answer_text || q.options?.[q.answer_index - 1] || ''}
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400 font-bold">
                            Answer key coming soon
                          </span>
                        )}
                      </div>

                      {explanationText ? (
                        <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                          {explanationText}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {hintText && (
                            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                              <strong className="text-slate-900 dark:text-white">
                                Sentence Meaning:
                              </strong>{' '}
                              {hintText}
                            </p>
                          )}
                          <p className="text-slate-500 dark:text-slate-400 italic text-xs">
                            {q.answer_index
                              ? 'Detailed explanation for this question is not uploaded yet — check back soon!'
                              : 'Official answer key & detailed explanation for this question are being updated soon.'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Submit CTA (Responsive Stack on Mobile) */}
        {!result && totalQ > 0 && (
          <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 text-center sm:text-left">
              You have answered <strong className="text-slate-900 dark:text-white">{answeredCount}</strong> of{' '}
              <strong className="text-slate-900 dark:text-white">{totalQ}</strong> questions.
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs sm:text-sm font-black shadow-sm cursor-pointer disabled:opacity-60 transition"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Grading...' : 'Submit & View Explanations'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
