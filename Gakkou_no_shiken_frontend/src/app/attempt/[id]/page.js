'use client';

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { getAttemptResults } from '@/lib/api';
import { formatPrompt, renderUnderline, getCategoryLabel, getCategoryChipClass } from '@/lib/utils';
import { exportToPdf } from '@/lib/pdfExport';
import { useAuth } from '@/components/AuthContext';
import confetti from 'canvas-confetti';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowRight,
  FileText,
  Award,
  Layers,
  Sparkles,
  Download,
  Printer,
  Loader2,
  ShieldCheck,
  Check,
  X,
  Share2,
  Keyboard,
} from 'lucide-react';
import ZoomableImage from '@/components/ZoomableImage';
import AdsterraNativeBanner from '@/components/AdsterraNativeBanner';
import AdsterraBanner300x250 from '@/components/AdsterraBanner300x250';

export default function AttemptResultsPage({ params: paramsPromise }) {
  const params = use(paramsPromise);
  const searchParams = useSearchParams();
  const previewToken = searchParams?.get('preview');
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);

  useEffect(() => {
    getAttemptResults(params.id, previewToken)
      .then((res) => {
        setData(res);
        if (res.attempt?.passed) {
          try {
            confetti({
              particleCount: 100,
              spread: 70,
              origin: { y: 0.6 },
            });
          } catch {
            // ignore if confetti fails
          }
        }
      })
      .catch((err) => {
        setError(err.message || 'Failed to load results');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [params.id, previewToken]);

  const handleExportPdf = async () => {
    if (isExporting || !data) return;
    try {
      setIsExporting(true);
      setExportNotice({ type: 'info', message: 'Generating high-resolution PDF score report...' });
      
      const safeTitle = (data.test?.title || 'Exam').replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `GakkouNoShiken_Result_${safeTitle}_Attempt_${data.attempt?.id || 'Report'}.pdf`;

      await exportToPdf('official-score-certificate', {
        filename,
        title: `${data.test?.title || 'JFT-Basic'} - Practice CBT Score Report`,
        quality: 2,
      });

      setExportNotice({ type: 'success', message: 'Score report PDF downloaded successfully!' });
      setTimeout(() => setExportNotice(null), 4000);
    } catch (err) {
      console.error('PDF export failed:', err);
      setExportNotice({ type: 'error', message: 'Failed to generate PDF. Please try the Print button instead.' });
      setTimeout(() => setExportNotice(null), 5000);
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-japan-red border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-bold text-slate-600 dark:text-slate-400">Calculating your practice score report...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-16 h-16 bg-rose-50 dark:bg-rose-950/60 text-japan-red rounded-full flex items-center justify-center text-2xl font-black">
          <AlertCircle className="w-8 h-8 text-japan-red" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{error || 'Score report not available'}</h2>
        <Link href="/" className="px-6 py-2.5 bg-japan-red text-white text-xs font-bold rounded-xl">
          Back to Portal
        </Link>
      </div>
    );
  }

  const { attempt, test, section_breakdown, questions, candidate } = data;

  const completedDateObj = attempt.completed_at ? new Date(attempt.completed_at) : null;
  const formattedDate = completedDateObj
    ? completedDateObj.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
    : '';
  const ymdDate = completedDateObj
    ? `${completedDateObj.getFullYear()}/${String(completedDateObj.getMonth() + 1).padStart(2, '0')}/${String(
        completedDateObj.getDate()
      ).padStart(2, '0')}`
    : '—';

  const candidateDisplayName =
    candidate?.full_name ||
    user?.full_name ||
    (user?.username ? `@${user.username}` : `Candidate #${attempt.id}`);
  const candidateAvatarUrl = candidate?.avatar_url || user?.profile?.avatar_url || null;
  const candidateCountry = candidate?.country || user?.profile?.country || 'Global / Online';
  const mockRefCode = `GNS-CBT-${String(attempt.id).padStart(6, '0')}`;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-12">
      {/* Toast Notification for PDF export */}
      {exportNotice && (
        <div className="no-print fixed top-20 right-4 sm:right-6 left-4 sm:left-auto z-50 animate-fade-in-down max-w-sm">
          <div
            className={`p-4 rounded-2xl shadow-2xl border flex items-center gap-3 ${
              exportNotice.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500/50 backdrop-blur-md'
                : exportNotice.type === 'error'
                ? 'bg-rose-950/90 text-rose-100 border-rose-500/50 backdrop-blur-md'
                : 'bg-slate-900/90 text-slate-100 border-indigo-500/50 backdrop-blur-md'
            }`}
          >
            {exportNotice.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : exportNotice.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <Loader2 className="w-5 h-5 text-indigo-400 animate-spin shrink-0" />
            )}
            <p className="text-xs font-bold leading-snug">{exportNotice.message}</p>
          </div>
        </div>
      )}

      {/* Admin Draft Evaluation Notice */}
      {data?.attempt?.is_preview && (
        <div className="no-print bg-amber-500/10 border border-amber-500/30 rounded-3xl p-4 sm:p-5 text-amber-800 dark:text-amber-300 flex items-center gap-3.5 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Administrator Draft Preview Mode
            </div>
            <p className="text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 mt-0.5">
              This practice test is currently in <strong>Draft</strong>. All answers, scaled scores, and section breakdowns below have been evaluated for practice review.
            </p>
          </div>
        </div>
      )}

      {/* Action Bar & Retake Options (Hidden on Print) */}
      <div className="no-print bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>Exam Completed</span>
            </span>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getCategoryChipClass(test.category)}`}>
              {getCategoryLabel(test.category)}
            </span>
            {attempt.passed ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                <Check className="w-3 h-3" />
                <span>Passed</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black uppercase bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                <X className="w-3 h-3" />
                <span>Did Not Pass</span>
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-japan-navy dark:text-white mt-1">{test.title} Results</h1>
          {formattedDate && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Submitted on {formattedDate}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary PDF Export Button */}
          <button
            onClick={handleExportPdf}
            disabled={isExporting}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-gradient-to-r from-japan-red to-rose-600 hover:from-japan-redhover hover:to-rose-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-md shadow-red-500/20 active:scale-95 cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Export PDF Result</span>
              </>
            )}
          </button>

          {/* Secondary Print Button */}
          <button
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition-all active:scale-95 cursor-pointer"
            title="Print or Save as PDF using browser"
          >
            <Printer className="w-4 h-4" />
            <span className="hidden sm:inline">Print</span>
          </button>

          <Link
            href={test.category === 'skill' ? `/ssw-test/${test.id}` : `/test/${test.id}`}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all active:scale-95"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">Retake</span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all active:scale-95"
          >
            <Layers className="w-4 h-4" />
            <span className="hidden sm:inline">All Tests</span>
          </Link>
        </div>
      </div>

      {/* GNS VERIFIED MOCK TEST ASSESSMENT RESULT REPORT (Formal Bilingual Certificate Layout) */}
      <div
        id="official-score-certificate"
        className="bg-white text-slate-900 border border-slate-300 rounded-2xl sm:rounded-3xl p-5 sm:p-10 shadow-2xl font-sans space-y-6 relative overflow-hidden"
      >
        {/* Top Brand Strip */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/img/logo.png"
              alt="Gakkou No Shiken Logo"
              className="h-8 sm:h-9 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-slate-800 block leading-tight">
                GAKKOU NO SHIKEN • 学校の試験
              </span>
              <span className="text-[9px] sm:text-[10px] font-bold text-japan-red font-mono block">
                www.gakkounoshiken.site
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-300 text-slate-800 text-[10px] sm:text-xs font-mono font-bold shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{mockRefCode}</span>
          </div>
        </div>

        {/* Centered Bilingual Certificate Title */}
        <div className="text-center space-y-1 pt-1">
          <h2 className="text-lg sm:text-2xl font-black text-slate-950 tracking-wide">
            {test.category === 'skill'
              ? '特定技能評価試験 模擬試験 判定結果通知書'
              : '日本語基礎テスト 模擬試験 判定結果通知書'}
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-slate-700">
            {test.category === 'skill'
              ? 'Gakkou No Shiken SSW Mock Test — Notification of Assessment Results'
              : 'Gakkou No Shiken JFT-Basic Mock Test — Notification of Assessment Results'}
          </p>
        </div>

        {/* Candidate Photo + Formal Bilingual Key-Value Details */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-8 pt-2 px-1 sm:px-4">
          {/* Left: Candidate Portrait Photo */}
          <div className="w-28 h-32 sm:w-32 sm:h-36 rounded-lg overflow-hidden border border-slate-300 bg-slate-100 shadow-xs shrink-0 flex items-center justify-center">
            {candidateAvatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={candidateAvatarUrl}
                alt={candidateDisplayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center text-slate-500 p-2 text-center">
                <div className="w-12 h-12 rounded-full bg-[#2C687B] text-white font-black text-xl flex items-center justify-center mb-1.5">
                  {candidateDisplayName.replace(/^@/, '').slice(0, 1).toUpperCase()}
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  No Photo Set
                </span>
              </div>
            )}
          </div>

          {/* Right: Bilingual Metadata Rows */}
          <div className="flex-1 w-full space-y-2 text-xs sm:text-sm">
            {[
              { ja: '受験番号', en: 'Mock Attempt ID', val: mockRefCode, mono: true },
              { ja: '氏名', en: 'Name', val: candidateDisplayName.toUpperCase(), bold: true },
              { ja: '国籍・地域', en: 'Country / Region', val: candidateCountry },
              { ja: '模擬試験名', en: 'Mock Exam', val: test.title },
              { ja: '受験地', en: 'Test Location', val: 'Online CBT (Gakkou No Shiken)' },
              { ja: '受験日', en: 'Test Date', val: `${ymdDate} (yyyy/mm/dd)`, mono: true },
            ].map((row) => (
              <div key={row.en} className="grid grid-cols-12 items-baseline gap-2 border-b border-slate-100 pb-1.5 last:border-b-0">
                <div className="col-span-5 sm:col-span-4 leading-tight">
                  <span className="font-bold text-slate-900 block text-xs sm:text-sm">{row.ja}</span>
                  <span className="text-[10px] font-semibold text-slate-500 block">{row.en}</span>
                </div>
                <div
                  className={`col-span-7 sm:col-span-8 text-slate-900 flex items-baseline gap-2 ${
                    row.bold ? 'font-black tracking-wide' : 'font-semibold'
                  } ${row.mono ? 'font-mono' : ''}`}
                >
                  <span className="text-slate-400">:</span>
                  <span className="break-words">{row.val}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Intro Line */}
        <div className="pt-1 text-xs sm:text-sm text-slate-800 leading-snug">
          <p className="font-bold">模擬試験の結果をお知らせします。</p>
          <p className="text-slate-600">Your mock test results are as follows.</p>
        </div>

        {/* Formal Bordered Assessment Result Box */}
        <div className="border border-slate-400 rounded-md p-4 sm:p-6 space-y-6 bg-white">
          {/* Score Header Row */}
          <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <div className="leading-tight">
                <span className="text-sm sm:text-base font-black text-slate-900 block">総合得点 :</span>
                <span className="text-[10px] sm:text-xs font-bold text-slate-500 block">Total Score</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl sm:text-3xl font-black font-mono text-slate-950">
                  {test.category === 'skill' ? `${attempt.percentage}%` : attempt.scaled_score}
                </span>
                <span className="text-xs sm:text-sm font-bold text-slate-700 leading-tight">
                  {test.category === 'skill' ? `(${attempt.score}/${attempt.total_questions})` : '点'}
                  <span className="block text-[10px] font-semibold text-slate-500">
                    {test.category === 'skill' ? 'correct' : 'points'}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-4 sm:gap-6 text-xs text-slate-700">
              {test.category === 'skill' ? (
                <>
                  <div className="leading-tight">
                    <span className="font-bold">(得点範囲 : 0 - 100%</span>
                    <span className="block text-[10px] text-slate-500">Range of Scores</span>
                  </div>
                  <div className="leading-tight">
                    <span className="font-bold">判定基準点 : 60% 以上)</span>
                    <span className="block text-[10px] text-slate-500">Passing Score</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="leading-tight">
                    <span className="font-bold">(得点範囲 : 10 - 250 点</span>
                    <span className="block text-[10px] text-slate-500">Range of Scores &nbsp; points</span>
                  </div>
                  <div className="leading-tight">
                    <span className="font-bold">判定基準点 : 200 点)</span>
                    <span className="block text-[10px] text-slate-500">Passing Score &nbsp; points</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Warm Orange -> Yellow -> Green Gradient Score Scale Bar (Exact Reference Style) */}
          <div className="pt-4 pb-2">
            {test.category === 'skill' ? (
              <div className="space-y-1.5">
                <div className="relative w-full py-2">
                  <div
                    className="w-full h-3 rounded-full shadow-inner"
                    style={{
                      background:
                        'linear-gradient(90deg, #ea8c2e 0%, #f5b942 40%, #d6d94c 60%, #7ac143 82%, #4caf50 100%)',
                    }}
                  />
                  {/* 60% Passing Tick */}
                  <div className="absolute left-[60%] top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  <div className="absolute left-0 top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  <div className="absolute right-0 top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  {/* Score Marker Circle */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                    style={{ left: `${Math.min(100, Math.max(0, attempt.percentage))}%` }}
                  >
                    <span className="absolute -top-6 text-xs font-black font-mono text-slate-900 whitespace-nowrap">
                      {attempt.percentage}%
                    </span>
                    <div className="w-4 h-4 rounded-full border-2 border-amber-500 bg-white flex items-center justify-center shadow">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    </div>
                  </div>
                </div>
                <div className="relative w-full h-4 text-[11px] font-bold text-slate-700 font-mono">
                  <span className="absolute left-0">0%</span>
                  <span className="absolute left-[60%] -translate-x-1/2 text-slate-900">60%</span>
                  <span className="absolute right-0">100%</span>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative w-full py-2">
                  <div
                    className="w-full h-3 rounded-full shadow-inner"
                    style={{
                      background:
                        'linear-gradient(90deg, #ea8c2e 0%, #f5b942 35%, #d6d94c 68%, #7ac143 84%, #4caf50 100%)',
                    }}
                  />
                  {/* 10, 200, 250 Vertical Ticks */}
                  <div className="absolute left-0 top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  <div className="absolute left-[79.16%] top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  <div className="absolute right-0 top-0.5 bottom-0.5 w-0.5 bg-slate-900" />
                  {/* Candidate Score Marker Circle */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                    style={{ left: `${Math.min(100, Math.max(0, attempt.scaled_score_percent))}%` }}
                  >
                    <span className="absolute -top-6 text-xs font-black font-mono text-slate-900 whitespace-nowrap">
                      {attempt.scaled_score}
                    </span>
                    <div className="w-4 h-4 rounded-full border-2 border-amber-500 bg-white flex items-center justify-center shadow">
                      <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    </div>
                  </div>
                </div>
                <div className="relative w-full h-4 text-[11px] font-bold text-slate-700 font-mono">
                  <span className="absolute left-0">10</span>
                  <span className="absolute left-[79.16%] -translate-x-1/2 text-slate-900">200</span>
                  <span className="absolute right-0">250</span>
                </div>
              </div>
            )}
          </div>

          {/* Bilingual Assessment Verdict Statement */}
          <div className="space-y-1.5 text-xs sm:text-sm text-slate-800 leading-relaxed pt-1">
            {attempt.passed ? (
              <>
                <p className="font-bold text-slate-900">
                  {test.category === 'skill'
                    ? 'あなたは学校の試験（GNS）模擬試験において、特定技能評価試験の合格基準（60%以上）に達していると判定されました。'
                    : 'あなたは学校の試験（GNS）模擬試験において、ある程度日常会話ができ、生活に支障がない程度の日本語能力水準（CEFR A2）に達していると判定されました。'}
                </p>
                <p className="text-slate-600 text-xs sm:text-[13px]">
                  {test.category === 'skill'
                    ? 'You were assessed on this Gakkou No Shiken mock test to have met the 60% passing benchmark for Specified Skilled Worker (SSW) preparation.'
                    : 'You were assessed on this Gakkou No Shiken mock test to have reached a level of Japanese language proficiency (CEFR A2) to be able to engage in everyday conversation to a certain extent and without difficulties in daily life.'}
                </p>
              </>
            ) : (
              <>
                <p className="font-bold text-slate-900">
                  {test.category === 'skill'
                    ? '今回の模擬試験では合格基準（60%）に達しませんでした（現在の判定：不合格）。'
                    : `今回の模擬試験では判定基準点（200点）に達しませんでした（現在の判定：${attempt.assessment_level}）。`}
                </p>
                <p className="text-slate-600 text-xs sm:text-[13px]">
                  {test.category === 'skill'
                    ? 'Your simulated score is currently below the 60% passing threshold. Review your weakest sections below and retake a mock test to pass.'
                    : `Your simulated score (${attempt.scaled_score}/250 — ${attempt.assessment_level}) is currently below the 200-point CEFR A2 passing threshold. Review your section accuracy below and practice again.`}
                </p>
              </>
            )}
          </div>

          {/* Section-by-Section Accuracy Bars (Warm Orange -> Green Gradient) */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <div className="text-xs sm:text-sm leading-snug">
              <h3 className="font-bold text-slate-900">セクション毎の正答率は次のとおりです。</h3>
              <p className="text-slate-600 text-xs">The percentage of correct answers for each section are as follows.</p>
            </div>

            <div className="space-y-4 pt-1">
              {Object.entries(section_breakdown).map(([secKey, secData]) => (
                <div key={secKey} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-1.5 sm:gap-4">
                  <div className="sm:col-span-4 text-xs sm:text-sm leading-snug">
                    <div className="font-bold text-slate-900">{secData.name_ja}</div>
                    <div className="text-slate-600 text-[11px]">{secData.name_en}</div>
                  </div>
                  <div className="sm:col-span-8 relative py-3">
                    <div
                      className="w-full h-2.5 rounded-full shadow-inner"
                      style={{
                        background:
                          'linear-gradient(90deg, #ea8c2e 0%, #f5b942 40%, #c8d94c 72%, #7ac143 100%)',
                      }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${Math.min(100, Math.max(0, secData.pct))}%` }}
                    >
                      <span className="absolute -top-5 text-[11px] font-black font-mono text-slate-900 whitespace-nowrap">
                        {secData.pct}%
                      </span>
                      <div className="w-4 h-4 rounded-full border-2 border-amber-500 bg-white flex items-center justify-center shadow">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* GNS Approved Stamp & Clear Independent Mock-Test Verification Notice */}
        <div className="pt-4 border-t border-slate-300 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-start">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-black text-emerald-800 uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                GNS Verified Mock Test
              </span>
              <a
                href="https://www.gakkounoshiken.site"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-mono font-extrabold text-japan-red hover:underline"
              >
                https://www.gakkounoshiken.site
              </a>
            </div>
            <p className="text-[10px] sm:text-[11px] text-slate-600 max-w-xl leading-relaxed">
              <strong className="text-slate-800">Notice:</strong> This is a GNS-verified practice mock test score report generated by <strong>Gakkou No Shiken (学校の試験)</strong> for study and self-assessment only. It is <strong>NOT</strong> an official Japan Foundation, Prometric, or government test center certificate.
            </p>
          </div>

          {/* GNS Approved Japanese Hanko Stamp */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-red-500 bg-red-50/60 flex flex-col items-center justify-center text-center p-1 transform rotate-[-4deg] select-none shadow-xs">
              <span className="text-[7.5px] font-black text-red-600 uppercase tracking-tight block leading-none">GNS APPROVED</span>
              <span className="text-[11px] font-black text-red-700 block leading-none my-0.5">模擬採点</span>
              <span className="text-[6.5px] font-extrabold text-red-600 uppercase tracking-wider block leading-none">MOCK TEST</span>
            </div>
          </div>
        </div>
      </div>

      {/* PDF Export Banner Directly Below Scorecard (no-print) */}
      <div className="no-print bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 rounded-3xl p-5 sm:p-6 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2">
            <FileText className="w-4 h-4 text-indigo-400" />
            <strong className="text-sm font-extrabold text-white">Save Your Practice Score Report</strong>
          </div>
          <p className="text-xs text-slate-300">
            Download your JFT-Basic score report in high-resolution PDF format to keep for your records or share with your language academy.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            onClick={handleExportPdf}
            disabled={isExporting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-5 bg-gradient-to-r from-japan-red to-rose-600 hover:from-japan-redhover hover:to-rose-700 text-white text-xs font-black rounded-xl transition-all shadow-lg shadow-red-500/25 active:scale-95 cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating PDF...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download PDF Scorecard</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Adsterra Native Sponsored Banner (Result Section) */}
      <AdsterraNativeBanner />

      {/* Detailed Question Review */}
      <div className="space-y-6 pt-4">
        <h2 className="text-xl font-bold text-japan-navy dark:text-white border-b border-slate-200 dark:border-slate-800 pb-2">Detailed Question Review</h2>

        {questions.map((question, qIdx) => (
          <React.Fragment key={question.id}>
            <div
              className={`border rounded-3xl p-6 shadow-xs space-y-4 ${
                question.is_answered_correctly
                  ? 'border-green-200 dark:border-green-800/70 bg-white dark:bg-slate-900/90'
                  : 'border-red-200 dark:border-red-800/70 bg-white dark:bg-slate-900/90'
              }`}
            >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-3">
              <span
                className={`inline-flex items-center gap-1.5 py-0.5 px-2.5 rounded-full text-xs font-semibold ${
                  question.is_answered_correctly
                    ? 'bg-green-100 dark:bg-green-950/80 text-green-800 dark:text-green-300'
                    : 'bg-red-100 dark:bg-red-950/80 text-red-800 dark:text-red-300'
                }`}
              >
                {question.is_answered_correctly ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                    <span>Correct</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    <span>Incorrect</span>
                  </>
                )}
              </span>
              <span className="text-xs font-bold font-mono text-slate-400 dark:text-slate-500">Question {qIdx + 1}</span>
            </div>

            <div className="text-base font-bold text-slate-800 dark:text-slate-100">
              {question.resolved_instruction && (
                <div
                  className="text-xs text-slate-500 dark:text-slate-400 font-normal mb-1"
                  dangerouslySetInnerHTML={{ __html: renderUnderline(question.resolved_instruction) }}
                />
              )}
              <div dangerouslySetInnerHTML={{ __html: formatPrompt(question.prompt) }} />
            </div>

            {question.image_url && (
              <div className="inline-block bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700 rounded-xl p-2 max-w-sm">
                <ZoomableImage
                  src={question.image_url}
                  alt="Question illustration"
                  className="max-h-48 w-auto rounded-lg object-contain"
                  caption="Question Illustration"
                />
              </div>
            )}

            {question.audio_url && (
              <div className="p-3 bg-slate-900 text-white max-w-md rounded-xl">
                <audio
                  controls
                  controlsList="nodownload noplaybackrate"
                  onContextMenu={(e) => e.preventDefault()}
                  src={question.audio_url}
                  className="w-full"
                ></audio>
              </div>
            )}

            {/* Options List or Typing Review */}
            {question.type === 'typing' || question.type === 'audio_typing' ? (
              <div className="space-y-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <Keyboard className="w-4 h-4 text-amber-500" />
                  <span>タイピング入力回答 (Candidate Typed Answer)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Candidate's Typed Input */}
                  <div
                    className={`p-3 rounded-xl border ${
                      question.is_answered_correctly
                        ? 'bg-green-50 dark:bg-green-950/60 border-green-300 dark:border-green-700 text-green-950 dark:text-green-100'
                        : 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-700 text-red-950 dark:text-rose-100'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-black text-slate-400 block mb-1">
                      あなたの入力 (Your Input)
                    </span>
                    <strong className="text-base font-mono block">
                      {question.typed_answer ? `"${question.typed_answer}"` : <span className="italic text-slate-400 font-normal">(未入力 / No input provided)</span>}
                    </strong>
                  </div>

                  {/* Accepted Correct Answers */}
                  <div className="p-3 rounded-xl border bg-emerald-50/50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                    <span className="text-[10px] uppercase font-black text-slate-400 block mb-1">
                      正解として認められる回答 (Accepted Correct Answers)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {question.options?.filter((o) => o.is_correct).map((opt, oIdx) => (
                        <span key={oIdx} className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-100 font-mono font-bold text-xs">
                          {opt.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {question.options.map((option) => {
                  const isSelected = option.id === question.selected_option_id;
                  const isCorrect = option.is_correct;

                  let optionStyles = 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
                  if (isSelected && isCorrect) {
                    optionStyles = 'bg-green-100 dark:bg-green-950/80 border-green-300 dark:border-green-700 text-green-900 dark:text-green-200 font-bold';
                  } else if (isSelected && !isCorrect) {
                    optionStyles = 'bg-red-100 dark:bg-red-950/80 border-red-300 dark:border-red-700 text-red-900 dark:text-red-200 font-bold';
                  } else if (isCorrect) {
                    optionStyles = 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 font-semibold';
                  }

                  return (
                    <div
                      key={option.id}
                      className={`p-3 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${optionStyles}`}
                    >
                      <div className="flex items-center gap-3">
                        {option.image_url && (
                          <ZoomableImage
                            src={option.image_url}
                            alt="Option illustration"
                            className="max-h-20 sm:max-h-24 w-auto object-contain rounded border border-slate-300 dark:border-slate-700 bg-white p-1"
                            caption="Option Illustration"
                          />
                        )}
                        {option.label && <span>{option.label}</span>}
                      </div>

                      {isSelected && isCorrect && (
                        <span className="text-xs font-bold text-green-700 dark:text-green-300 bg-green-200 dark:bg-green-900/60 px-2 py-0.5 rounded self-start sm:self-auto flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-green-700 dark:text-green-300" />
                          <span>Your Answer (Correct)</span>
                        </span>
                      )}
                      {isSelected && !isCorrect && (
                        <span className="text-xs font-bold text-red-700 dark:text-red-300 bg-red-200 dark:bg-red-900/60 px-2 py-0.5 rounded self-start sm:self-auto flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-red-700 dark:text-red-300" />
                          <span>Your Answer (Incorrect)</span>
                        </span>
                      )}
                      {!isSelected && isCorrect && (
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded self-start sm:self-auto flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                          <span>Correct Answer</span>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </React.Fragment>
        ))}
      </div>

      {/* Adsterra 300x250 Box Display Banner (Bottom Result Review) */}
      <AdsterraBanner300x250 />
    </div>
  );
}
