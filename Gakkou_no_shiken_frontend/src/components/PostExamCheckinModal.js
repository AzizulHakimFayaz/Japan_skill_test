'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Loader2,
  MessageSquare,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { submitPostExamCheckin } from '@/lib/api';

const TARGET_EXAM_OPTIONS = [
  { value: 'jft_basic', label: 'JFT-Basic (A2 Standard)' },
  { value: 'ssw_nursing', label: 'SSW: Nursing Care' },
  { value: 'ssw_food', label: 'SSW: Food Service' },
  { value: 'ssw_agriculture', label: 'SSW: Agriculture' },
  { value: 'ssw_construction', label: 'SSW: Construction' },
  { value: 'ssw_manufacturing', label: 'SSW: Manufacturing' },
  { value: 'ssw_accommodation', label: 'SSW: Accommodation' },
  { value: 'jlpt_n4', label: 'JLPT N4' },
  { value: 'jlpt_n3', label: 'JLPT N3' },
  { value: 'other', label: 'Other Examination' },
];

export default function PostExamCheckinModal({ user, summary, onClose, onCompleted }) {
  const [mode, setMode] = useState('completed'); // 'completed' | 'extend'
  const [outcome, setOutcome] = useState('passed'); // 'passed' | 'retaking'
  const [officialScore, setOfficialScore] = useState('');
  const [matchRating, setMatchRating] = useState(5);
  const [questionsRecalled, setQuestionsRecalled] = useState('');
  const [adviceForJuniors, setAdviceForJuniors] = useState('');

  const [newExamDate, setNewExamDate] = useState('');
  const [newTargetExam, setNewTargetExam] = useState(summary?.target_exam || 'jft_basic');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [alumniCard, setAlumniCard] = useState(null);
  const [extendedInfo, setExtendedInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  const avatarSrc = user?.profile?.avatar_url || summary?.user_avatar_url || null;
  const displayName = summary?.user_full_name || user?.first_name || user?.username || 'Candidate';
  const examDateLabel = summary?.planned_exam_date
    ? new Date(summary.planned_exam_date).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'recently';

  const handleDismiss = async () => {
    try {
      await submitPostExamCheckin({ action: 'dismiss' });
    } catch {
      // Non-blocking
    }
    onClose?.();
  };

  const handleSubmitCompleted = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await submitPostExamCheckin({
        action: 'completed',
        outcome,
        official_score: officialScore.trim(),
        match_rating: matchRating,
        questions_recalled: questionsRecalled.trim(),
        advice_for_juniors: adviceForJuniors.trim(),
      });
      setAlumniCard(res?.hall_of_fame_entry || null);
      if (typeof window !== 'undefined') {
        try {
          confetti({
            particleCount: window.innerWidth < 640 ? 45 : 90,
            spread: 75,
            origin: { y: 0.65 },
            colors: ['#DB1A1A', '#2C687B', '#8CC7C4', '#f59e0b'],
            disableForReducedMotion: true,
          });
        } catch {}
      }
      onCompleted?.(res?.summary || null);
    } catch (err) {
      setError(err?.message || 'Unable to submit report right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExtend = async (e) => {
    e.preventDefault();
    if (!newExamDate) {
      setError('Please pick your new upcoming exam date.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await submitPostExamCheckin({
        action: 'extend',
        new_exam_date: newExamDate,
        target_exam: newTargetExam,
      });
      setExtendedInfo(res);
      onCompleted?.(res?.summary || null);
    } catch (err) {
      setError(err?.message || 'Unable to extend exam date right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleShareAlumni = async () => {
    const scorePart = alumniCard?.official_score ? ` (${alumniCard.official_score})` : '';
    const text = `I graduated into the Gakkou No Shiken Hall of Fame${scorePart}! Prepare for JFT-Basic, JLPT & SSW free at:`;
    const url = 'https://www.gakkounoshiken.site/leaderboard?tab=hall_of_fame';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Gakkou No Shiken Hall of Fame', text, url });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={handleDismiss}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0c1222] border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl pb-6 sm:pb-0 animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
      >
        {/* Mobile Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Success View 1: Graduated to Hall of Fame Card */}
        {alumniCard ? (
          <div className="p-6 text-center space-y-4">
            <div className="relative w-20 h-20 mx-auto">
              {avatarSrc ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={avatarSrc}
                  alt={displayName}
                  className="w-20 h-20 rounded-full object-cover border-3 border-amber-400 shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-theme-ink to-slate-900 text-white text-xl font-black flex items-center justify-center border-3 border-amber-400">
                  {displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-amber-500 text-white border-2 border-white dark:border-[#0c1222] flex items-center justify-center shadow-md">
                <Award className="w-4 h-4" />
              </span>
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Hall of Fame Inducted
              </span>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mt-2">
                Thank You, {displayName}!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Your exam experience was shared with Support and your achievement is permanently honored in the{' '}
                <strong>{alumniCard.exam_cohort_label}</strong> Hall of Fame (+100 Alumni Points).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-[#152538] to-theme-ink text-white text-left space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-teal-200">{alumniCard.exam_cohort_label}</span>
                <span className="font-black text-amber-300">{alumniCard.final_points?.toLocaleString()} pts</span>
              </div>
              <div className="text-base font-black">{alumniCard.full_name}</div>
              <div className="text-xs text-teal-100">{alumniCard.exam_track}</div>
              {alumniCard.official_score && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Official Result: {alumniCard.official_score}
                </div>
              )}
              {alumniCard.student_tip && (
                <p className="text-xs text-slate-200 italic pt-1 border-t border-white/10">
                  &ldquo;{alumniCard.student_tip}&rdquo;
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleShareAlumni}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Share2 className="w-4 h-4" /> {copied ? 'Link Copied' : 'Share Alumni Card'}
              </button>
              <Link
                href="/leaderboard?tab=hall_of_fame"
                onClick={onClose}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold"
              >
                View Hall of Fame <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        ) : extendedInfo ? (
          /* Success View 2: Extended Exam Date */
          <div className="p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-theme-ink dark:text-theme-coral flex items-center justify-center">
              <Calendar className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">New Exam Season Ready</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                Your target exam date is now <strong>{extendedInfo.planned_exam_date}</strong>. Your previous exam
                cycle has been archived in the Hall of Fame, and you start your new Active Season with{' '}
                <strong>{extendedInfo.head_start_points ?? 0} pts</strong> Veteran Head-Start.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold cursor-pointer"
            >
              Continue Studying <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          /* Main Post-Exam Check-In Form */
          <>
            <div className="relative px-6 pt-5 pb-4 bg-gradient-to-b from-teal-50/80 to-transparent dark:from-teal-950/30 border-b border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close check-in"
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3.5">
                <div className="relative w-14 h-14 shrink-0">
                  {avatarSrc ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      className="w-14 h-14 rounded-full object-cover border-2 border-theme-ink shadow-sm"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-theme-ink to-slate-900 text-white font-black text-base flex items-center justify-center">
                      {displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-theme-ink text-white border-2 border-white dark:border-[#0c1222] flex items-center justify-center">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="min-w-0 pr-6">
                  <div className="text-[10px] font-black uppercase tracking-wider text-theme-ink dark:text-theme-coral">
                    Post-Exam Check-In ({examDateLabel})
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-tight">
                    Welcome back, {displayName}! How did your exam go?
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    We also left a direct check-in message in your Support Chat.
                  </p>
                </div>
              </div>

              {/* 2-Tab Switcher */}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setMode('completed');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                    mode === 'completed'
                      ? 'bg-japan-red text-white border-japan-red shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" /> Completed Exam
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('extend');
                    setError('');
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                    mode === 'extend'
                      ? 'bg-theme-ink text-white border-theme-ink shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" /> Extend Exam Date
                </button>
              </div>
            </div>

            <div className="p-6">
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
                  {error}
                </div>
              )}

              {mode === 'completed' ? (
                <form onSubmit={handleSubmitCompleted} className="space-y-4">
                  {/* Tap 1: Outcome */}
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1.5">
                      Exam Outcome
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOutcome('passed')}
                        className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                          outcome === 'passed'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-400 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" /> Passed Exam
                      </button>
                      <button
                        type="button"
                        onClick={() => setOutcome('retaking')}
                        className={`p-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                          outcome === 'retaking'
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 text-amber-700 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <RotateCcw className="w-4 h-4" /> Completed / Retaking
                      </button>
                    </div>
                  </div>

                  {/* Official Score + Star Accuracy Rating */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                        Official Score (Optional)
                      </label>
                      <input
                        type="text"
                        value={officialScore}
                        onChange={(e) => setOfficialScore(e.target.value)}
                        placeholder="e.g. 218 / 250 or Passed N4"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                        Mock Test Match Rating
                      </label>
                      <div className="flex items-center gap-1.5 h-[38px]">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setMatchRating(star)}
                            className="p-1 cursor-pointer"
                            aria-label={`Rate ${star} out of 5`}
                          >
                            <Star
                              className={`w-5 h-5 transition-colors ${
                                star <= matchRating
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Questions Asked */}
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                      What Questions or Topics Were Asked? (Sent to Support)
                    </label>
                    <textarea
                      rows={2}
                      value={questionsRecalled}
                      onChange={(e) => setQuestionsRecalled(e.target.value)}
                      placeholder="e.g. Listening part had train announcements, kanji for hospital & schedule..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white resize-none"
                    />
                  </div>

                  {/* 1-Sentence Tip for Public Hall of Fame */}
                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                      1-Sentence Tip for Juniors (Shown in Public Hall of Fame)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={adviceForJuniors}
                      onChange={(e) => setAdviceForJuniors(e.target.value)}
                      placeholder="e.g. Practice listening section daily and finish at least 5 timed mocks!"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold shadow-md shadow-red-500/20 cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                    <span>Submit &amp; Join Hall of Fame (+100 pts)</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSubmitExtend} className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/50 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    Extending your date archives your completed exam cycle permanently in the{' '}
                    <strong>Hall of Fame</strong> and starts a fresh Active Leaderboard season with a{' '}
                    <strong>15% Veteran Head-Start (up to 300 pts)</strong>.
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                      New Target Exam Date
                    </label>
                    <input
                      type="date"
                      required
                      min={new Date().toISOString().split('T')[0]}
                      value={newExamDate}
                      onChange={(e) => setNewExamDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500 mb-1">
                      Next Target Exam Track
                    </label>
                    <select
                      value={newTargetExam}
                      onChange={(e) => setNewTargetExam(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                    >
                      {TARGET_EXAM_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-theme-ink hover:bg-[#215160] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                    <span>Save New Exam Date &amp; Start New Season</span>
                  </button>
                </form>
              )}

              {/* Footer Shortcut Links */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
                <Link
                  href="/leaderboard?tab=hall_of_fame"
                  onClick={handleDismiss}
                  className="font-bold text-theme-ink dark:text-theme-coral hover:underline inline-flex items-center gap-1"
                >
                  <Award className="w-3.5 h-3.5" /> View Hall of Fame
                </Link>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" /> Reply in Support Chat Later
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
