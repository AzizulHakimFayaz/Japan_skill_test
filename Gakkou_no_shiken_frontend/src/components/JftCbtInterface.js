'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  Eye,
  ExternalLink,
  Flag,
  Globe,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatPrompt, renderUnderline } from '@/lib/utils';
import ExamSecurityGuard from '@/components/ExamSecurityGuard';
import ZoomableImage from '@/components/ZoomableImage';

const DEFAULT_SECTION_KEYS = ['script_vocab', 'conversation', 'listening', 'reading'];
const DEFAULT_SECTION_LABELS = {
  script_vocab: 'Script and Vocabulary',
  conversation: 'Conversation and Expression',
  listening: 'Listening Comprehension',
  reading: 'Reading Comprehension',
};
const DEFAULT_SECTION_SHORT = {
  script_vocab: 'Scri...',
  conversation: 'Co...',
  listening: 'List...',
  reading: 'Read...',
};

const LANGUAGES_LIST = [
  { key: 'Bengali', altKey: 'bn', label: 'Bengali (বাংলা)' },
  { key: 'English', altKey: 'en', label: 'English' },
  { key: 'Chinese', altKey: 'zh', label: 'Chinese (中文)' },
  { key: 'Indonesian', altKey: 'id', label: 'Indonesian (Bahasa)' },
  { key: 'Khmer', altKey: 'km', label: 'Khmer (ភាសាខ្មែរ)' },
  { key: 'Mongolian', altKey: 'mn', label: 'Mongolian (Монгол)' },
  { key: 'Myanmar', altKey: 'my', label: 'Myanmar (မြန်မာ)' },
  { key: 'Nepali', altKey: 'ne', label: 'Nepali (नेपाली)' },
  { key: 'Thai', altKey: 'th', label: 'Thai (ไทย)' },
  { key: 'Vietnamese', altKey: 'vi', label: 'Vietnamese (Tiếng Việt)' },
  { key: 'Tagalog', altKey: 'tl', label: 'Tagalog' },
  { key: 'Hindi', altKey: 'hi', label: 'Hindi (हिन्दी)' },
];

function formatHmsTimer(secs) {
  const s = Math.max(0, Math.floor(secs || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/**
 * Single Canonical Prometric JFT-Basic 4-Section CBT Interface
 * Used identically across Mock Tests and Daily Live Exams (JFT-Basic & JLPT).
 */
export default function JftCbtInterface({
  title = 'JFT-Basic Mock Test',
  user = null,
  steps = [],
  sections = null, // optional [{ key, name, short }]
  initialTimeSeconds = 3600,
  initialAnswers = {},
  isPreview = false,
  exitPreviewHref = '/live-exam',
  lateEntryBanner = null, // optional { lateLabel, startLabel, timezoneName }
  isSubmitting = false,
  onSubmitAnswers,
}) {
  const [currentStep, setCurrentStep] = useState(1); // 1-based step index (matches /test/[id])
  const [answers, setAnswers] = useState(() => {
    const normalized = {};
    Object.entries(initialAnswers || {}).forEach(([k, v]) => {
      const cleanKey = k.startsWith('q') ? k : `q${k}`;
      normalized[cleanKey] = v;
    });
    return normalized;
  });
  const [flagged, setFlagged] = useState({});
  const [completedSections, setCompletedSections] = useState([]);
  const [timeLeft, setTimeLeft] = useState(initialTimeSeconds);
  const [showUnansweredModal, setShowUnansweredModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [selectedLang, setSelectedLang] = useState('English');

  const submittedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const sectionKeys =
    Array.isArray(sections) && sections.length > 0
      ? sections.map((s) => s.key)
      : DEFAULT_SECTION_KEYS;

  const sectionNameByKey = {};
  const sectionShortByKey = {};
  sectionKeys.forEach((k) => {
    const found = Array.isArray(sections) ? sections.find((s) => s.key === k) : null;
    sectionNameByKey[k] = found?.name || DEFAULT_SECTION_LABELS[k] || k;
    sectionShortByKey[k] = found?.short || DEFAULT_SECTION_SHORT[k] || k.slice(0, 5);
  });

  const pauseAllAudio = () => {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('audio').forEach((a) => {
      try {
        a.pause();
      } catch {}
    });
  };

  const triggerFinalSubmit = () => {
    if (submittedRef.current || isPreview) return;
    submittedRef.current = true;
    pauseAllAudio();
    const rawMap = {};
    Object.entries(answersRef.current).forEach(([k, v]) => {
      const idKey = k.startsWith('q') ? k.slice(1) : k;
      rawMap[idKey] = v;
    });
    if (onSubmitAnswers) {
      onSubmitAnswers(rawMap);
    }
  };

  // Synchronized countdown clock (paused in preview mode, auto-submits at 00:00:00)
  useEffect(() => {
    if (isPreview || timeLeft === null || timeLeft === undefined) return;
    if (timeLeft <= 0) {
      triggerFinalSubmit();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreview, timeLeft <= 0]);

  const currentStepData = steps[currentStep - 1] || steps[0];
  const activeSectionKey = currentStepData?.section || sectionKeys[0];
  const activeSectionName = sectionNameByKey[activeSectionKey] || activeSectionKey;
  const activeSectionSteps = steps.filter((s) => s.section === activeSectionKey);
  const currentSectionStepNum = currentStepData
    ? activeSectionSteps.findIndex((s) => s === currentStepData) + 1
    : 1;
  const totalStepsInSection = activeSectionSteps.length;

  const isSectionCompleted = (secKey) => completedSections.includes(secKey);

  const getSectionFill = (secKey) => {
    const secSteps = steps.filter((s) => s.section === secKey);
    if (secSteps.length === 0) return 0;
    if (isSectionCompleted(secKey)) return 100;
    const answered = secSteps.filter((st) =>
      (st.questions || []).every((q) => answers[`q${q.id}`] !== undefined && answers[`q${q.id}`] !== null)
    ).length;
    return Math.round((answered / secSteps.length) * 100);
  };

  const getFirstStepForSection = (secKey) => {
    const idx = steps.findIndex((s) => s.section === secKey);
    return idx === -1 ? null : idx + 1;
  };

  const getLastStepForSection = (secKey) => {
    let last = -1;
    steps.forEach((s, i) => {
      if (s.section === secKey) last = i;
    });
    return last === -1 ? null : last + 1;
  };

  const goToStep = (stepNum) => {
    if (stepNum < 1 || stepNum > steps.length) return;
    const target = steps[stepNum - 1];
    if (target && isSectionCompleted(target.section)) return;
    pauseAllAudio();
    setCurrentStep(stepNum);
  };

  const handleSelectOption = (questionId, optionId) => {
    if (isSectionCompleted(activeSectionKey)) return;
    setAnswers((prev) => ({
      ...prev,
      [`q${questionId}`]: optionId,
    }));
  };

  const toggleFlag = (stepNum) => {
    setFlagged((prev) => ({
      ...prev,
      [`q${stepNum}`]: !prev[`q${stepNum}`],
    }));
  };

  const prevStep = () => {
    const firstInSec = getFirstStepForSection(activeSectionKey);
    if (firstInSec !== null && currentStep > firstInSec) {
      goToStep(currentStep - 1);
    }
  };

  const getNextAvailableSection = (curSecKey) => {
    const curIdx = sectionKeys.indexOf(curSecKey);
    for (let i = curIdx + 1; i < sectionKeys.length; i++) {
      const k = sectionKeys[i];
      if (!isSectionCompleted(k) && steps.some((s) => s.section === k)) {
        return k;
      }
    }
    return null;
  };

  const advanceOrSubmitAfterSection = () => {
    setShowUnansweredModal(false);
    const nextSec = getNextAvailableSection(activeSectionKey);
    if (nextSec) {
      if (!isPreview) {
        setCompletedSections((prev) => (prev.includes(activeSectionKey) ? prev : [...prev, activeSectionKey]));
      }
      const nextStepNum = getFirstStepForSection(nextSec);
      if (nextStepNum !== null) {
        pauseAllAudio();
        setCurrentStep(nextStepNum);
      }
    } else if (!isPreview) {
      triggerFinalSubmit();
    }
  };

  const finishCurrentSection = () => {
    const unansweredInSec = activeSectionSteps.filter((st) =>
      (st.questions || []).some((q) => answers[`q${q.id}`] === undefined || answers[`q${q.id}`] === null)
    );
    if (unansweredInSec.length > 0 || !getNextAvailableSection(activeSectionKey)) {
      setShowUnansweredModal(true);
    } else {
      advanceOrSubmitAfterSection();
    }
  };

  const nextStep = () => {
    const lastInSec = getLastStepForSection(activeSectionKey);
    if (lastInSec !== null && currentStep < lastInSec) {
      goToStep(currentStep + 1);
    } else {
      finishCurrentSection();
    }
  };

  const isLastStepInSection = currentStep === getLastStepForSection(activeSectionKey);
  const hasNextSection = Boolean(getNextAvailableSection(activeSectionKey));

  const unansweredCountInSection = activeSectionSteps.filter((st) =>
    (st.questions || []).some((q) => answers[`q${q.id}`] === undefined || answers[`q${q.id}`] === null)
  ).length;

  const firstQuestion = currentStepData?.questions?.[0];
  const groupImg = currentStepData?.group?.image_url || currentStepData?.group?.image;
  const qImg = firstQuestion?.image_url || firstQuestion?.image;
  const groupAudio = currentStepData?.group?.audio_url || currentStepData?.group?.audio;
  const qAudio = firstQuestion?.audio_url || firstQuestion?.audio;

  const getTranslationText = (q, langObj) => {
    if (!q?.translations || typeof q.translations !== 'object') return '';
    return (
      q.translations[langObj.key] ||
      q.translations[langObj.altKey] ||
      q.translations[langObj.key.toLowerCase()] ||
      (langObj.key === 'Bengali' ? q.translations.Bangla : '') ||
      ''
    );
  };

  return (
    <ExamSecurityGuard
      user={user}
      testTitle={title}
      enableWatermark={!isSubmitting && !isPreview}
      enableBlurOnBlur={!isSubmitting && !isPreview}
      strictMode={!isSubmitting && !isPreview}
    >
      <div className="fixed inset-0 z-50 h-[100dvh] w-screen max-h-[100dvh] m-0 p-0 overflow-hidden font-sans text-slate-900 bg-white flex flex-col select-none">
        {/* ==========================================
           TOP HEADER 1: BLACK BAR (Exact JFT Prometric Bar)
           ========================================== */}
        <header className="bg-black text-white min-h-[2.5rem] py-1.5 px-3 sm:px-4 flex items-center justify-between gap-2 border-b border-slate-800 text-xs font-sans flex-shrink-0 relative">
          <div className="flex items-center gap-1.5 sm:gap-3 truncate z-10 max-w-[35%] sm:max-w-[32%] md:max-w-none">
            <span className="font-bold whitespace-nowrap bg-slate-800 px-2 py-0.5 rounded text-[11px] sm:text-xs tabular-nums">
              Q {currentSectionStepNum}/{totalStepsInSection}
            </span>
            <span className="truncate text-slate-200 text-[11px] sm:text-xs">
              Sec: <span className="font-bold text-white">{activeSectionName}</span>
            </span>
          </div>

          {/* Center Branding: Official Logo + GAKKOU NO SHIKEN */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-1.5 sm:gap-2 pointer-events-none select-none z-0">
            <Image
              src="/img/logo.png"
              alt="Gakkou No Shiken"
              width={24}
              height={24}
              className="h-4 sm:h-5 w-auto object-contain filter drop-shadow-xs"
            />
            <span className="hidden sm:inline text-xs md:text-sm font-black tracking-wider uppercase text-white whitespace-nowrap drop-shadow-sm font-sans">
              Gakkou No Shiken
            </span>
          </div>

          {/* Right Timer & Finish Sec Button */}
          <div className="flex items-center gap-2 z-10 flex-shrink-0">
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs bg-slate-900 px-2.5 py-1 rounded border border-slate-700">
              <svg
                className="w-3.5 h-3.5 text-amber-400 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="font-mono font-bold text-white tabular-nums">
                {formatHmsTimer(timeLeft)}
              </span>
            </div>

            {isPreview ? (
              <Link
                href={exitPreviewHref}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-black font-extrabold px-2.5 py-1 sm:px-4 sm:py-1.5 rounded text-[10px] sm:text-xs whitespace-nowrap"
              >
                Exit Preview
              </Link>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={finishCurrentSection}
                className="bg-[#F59E0B] hover:bg-[#D97706] text-black font-extrabold px-2.5 py-1 sm:px-4 sm:py-1.5 rounded text-[10px] sm:text-xs transition-colors active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {hasNextSection ? 'Finish Sec' : isSubmitting ? 'Submitting...' : 'Finish Exam'}
              </button>
            )}
          </div>
        </header>

        {/* ==========================================
           TOP HEADER 2: OLIVE GREEN BAR (Test Title & Candidate)
           ========================================== */}
        <div className="bg-[#6B9E2B] text-white min-h-[1.75rem] py-1 px-3 sm:px-4 flex items-center justify-between text-[11px] sm:text-xs font-bold flex-shrink-0 truncate shadow-xs">
          <div className="truncate mr-2 flex items-center gap-2">
            <span className="truncate font-semibold">{title}</span>
            {isPreview && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-400 text-slate-950 text-[9px] sm:text-[10px] uppercase font-black rounded flex-shrink-0 shadow-xs border border-amber-500">
                <Eye className="w-2.5 h-2.5" />
                <span>Draft Preview (Staff Only)</span>
              </span>
            )}
          </div>
          <div className="whitespace-nowrap text-[10px] sm:text-xs text-white/95 flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 bg-black/20 text-white px-2 py-0.5 rounded text-[10px] font-mono">
              <ShieldCheck className="w-3 h-3" />
              <span>Anti-Capture Protected</span>
            </span>
            <span className="font-semibold">{user?.username || 'Candidate'}</span>
          </div>
        </div>

        {/* OPTIONAL LIVE EXAM LATE-ENTRY BANNER */}
        {lateEntryBanner && (
          <div className="bg-[#FEF3C7] border-b border-[#D97706] px-3 py-1.5 text-[11px] sm:text-xs font-bold text-[#78350F] flex items-center justify-center gap-2 text-center flex-shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
            <span>
              <strong>Late Entry:</strong> You joined <strong>{lateEntryBanner.lateLabel} late</strong>{' '}
              (started {lateEntryBanner.startLabel} {lateEntryBanner.timezoneName}). Your timer is synced to the live closing clock.
            </span>
          </div>
        )}

        {/* ==========================================
           MAIN CONTENT AREA: EXACT DUAL-COLUMN SIDEBAR + WHITE CANVAS
           ========================================== */}
        <div className="flex-1 min-h-0 flex flex-row overflow-hidden relative">
          {/* Left Navigation Sidebar (Exact /test/[id] Dual-Column Layout) */}
          <aside className="w-24 sm:w-36 bg-white border-r border-[#E2E8F0] h-full min-h-0 flex flex-row p-1 sm:p-1.5 gap-1 sm:gap-1.5 flex-shrink-0 select-none overflow-hidden">
            {/* Sub-Column 1: 4 Vertical Section Tabs with vertical progress fill */}
            <div className="w-8 sm:w-11 h-full flex flex-col justify-between gap-1 sm:gap-1.5 flex-shrink-0 font-sans py-0.5">
              {sectionKeys.map((secKey) => {
                const isActiveSec = activeSectionKey === secKey;
                const isDoneSec = isSectionCompleted(secKey);
                return (
                  <button
                    key={secKey}
                    type="button"
                    disabled={isDoneSec}
                    onClick={() => {
                      if (!isPreview && !isActiveSec) return;
                      const first = getFirstStepForSection(secKey);
                      if (first !== null) goToStep(first);
                    }}
                    title={sectionNameByKey[secKey]}
                    className={`flex-1 bg-white border p-0.5 sm:p-1 flex flex-col items-center justify-between text-[9px] sm:text-[11px] text-slate-800 transition-colors relative ${
                      isActiveSec ? 'border-2 border-[#6B9E2B] font-bold shadow-xs' : 'border-[#C5C5C5]'
                    } ${isPreview ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <span className="leading-none pt-0.5 text-center truncate w-full">
                      {sectionShortByKey[secKey]}
                    </span>
                    {isDoneSec && <Lock className="w-2.5 h-2.5 text-red-500" />}
                    <div className="w-2 sm:w-2.5 flex-1 my-1 bg-slate-100 rounded-full overflow-hidden flex flex-col justify-end">
                      <div
                        className="w-full bg-[#6B9E2B] transition-[height] duration-300"
                        style={{ height: `${getSectionFill(secKey)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Sub-Column 2: Numbered Question Tabs for Active Section */}
            <div className="flex-1 h-full overflow-y-auto custom-scrollbar flex flex-col gap-1 pr-0.5">
              {activeSectionSteps.map((st, sectionIdx) => {
                const globalStepNum = steps.indexOf(st) + 1;
                const sectionStepNum = sectionIdx + 1;
                const isAnswered = (st.questions || []).every(
                  (q) => answers[`q${q.id}`] !== undefined && answers[`q${q.id}`] !== null
                );
                const isActive = currentStep === globalStepNum;
                const isLocked = isSectionCompleted(st.section);
                const isFlag = Boolean(flagged[`q${globalStepNum}`]);

                return (
                  <button
                    key={globalStepNum}
                    type="button"
                    onClick={() => goToStep(globalStepNum)}
                    disabled={isLocked}
                    className={`w-full h-7 sm:h-8 text-xs font-black flex items-center justify-between px-1.5 transition-opacity shadow-2xs relative disabled:opacity-50 cursor-pointer ${
                      isActive ? 'cbt-chevron-tab' : 'cbt-tab-green opacity-90 hover:opacity-100'
                    }`}
                  >
                    <span className="flex items-center gap-0.5 tabular-nums">
                      <span>{sectionStepNum}</span>
                      {isFlag && <Flag className="w-2.5 h-2.5 fill-current text-amber-300" />}
                    </span>
                    {isAnswered && <span className="text-[10px] font-extrabold text-amber-300">✓</span>}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Main White Canvas Area */}
          <main className="flex-1 min-h-0 bg-white h-full overflow-y-auto p-3 sm:p-6 text-slate-900 font-sans">
            {currentStepData && (
              <div className="max-w-4xl mx-auto space-y-4 pb-12 sm:pb-4">
                {/* Official Light-Blue Prompt Box Container */}
                <div className="bg-[#EBF6FF] border border-[#C5E1F5] p-4 sm:p-6 rounded-xs space-y-3 shadow-2xs">
                  {currentStepData.group?.instruction && (
                    <div
                      className="text-sm sm:text-base text-slate-900 font-medium leading-relaxed whitespace-pre-line"
                      dangerouslySetInnerHTML={{
                        __html: renderUnderline(currentStepData.group.instruction),
                      }}
                    />
                  )}
                  {!currentStepData.group && (firstQuestion?.resolved_instruction || firstQuestion?.instruction) && (
                    <div
                      className="text-sm sm:text-base text-slate-900 font-medium leading-relaxed"
                      dangerouslySetInnerHTML={{
                        __html: renderUnderline(
                          firstQuestion.resolved_instruction || firstQuestion.instruction
                        ),
                      }}
                    />
                  )}
                  {!currentStepData.group && firstQuestion?.prompt && (
                    <div className="text-lg sm:text-2xl font-bold text-slate-950 leading-relaxed font-sans tracking-wide">
                      {firstQuestion.underline && firstQuestion.prompt.includes(firstQuestion.underline) ? (
                        firstQuestion.prompt.split(firstQuestion.underline).map((part, idx, arr) => (
                          <React.Fragment key={idx}>
                            {part}
                            {idx < arr.length - 1 && (
                              <u className="font-black">{firstQuestion.underline}</u>
                            )}
                          </React.Fragment>
                        ))
                      ) : (
                        <span
                          dangerouslySetInnerHTML={{ __html: formatPrompt(firstQuestion.prompt) }}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Official "Your Language" Translation Helper Button */}
                <div className="flex items-center gap-2.5 my-2">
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

                {/* Shared Group Image or Standalone Question Image */}
                {(groupImg || qImg) && (
                  <div className="my-3 sm:my-4 flex justify-start">
                    <ZoomableImage
                      src={groupImg || qImg}
                      alt="Question illustration"
                      className="max-h-56 sm:max-h-80 w-auto object-contain rounded border border-slate-200 shadow-xs"
                    />
                  </div>
                )}

                {/* Shared Group Audio or Standalone Question Audio */}
                {(groupAudio || qAudio) && (
                  <div className="my-3 sm:my-4 p-3 bg-slate-900 text-white rounded-xl max-w-md shadow-xs">
                    <audio
                      controls
                      controlsList="nodownload noplaybackrate"
                      onContextMenu={(e) => e.preventDefault()}
                      src={groupAudio || qAudio}
                      className="w-full h-9"
                    />
                  </div>
                )}

                {/* Sub-Questions List & Choice Boxes */}
                <div className="space-y-6 pt-2">
                  {(currentStepData.questions || []).map((question, qIdx) => (
                    <div
                      key={question.id}
                      className="space-y-3 bg-slate-50/70 p-4 rounded-xl border border-slate-200/80 shadow-2xs"
                    >
                      {currentStepData.group && question.prompt && (
                        <div className="text-base sm:text-lg font-bold text-slate-950 leading-relaxed font-sans border-b border-slate-200/60 pb-2">
                          {currentStepData.questions.length > 1 && (
                            <span className="inline-block bg-[#6B9E2B] text-white text-xs px-2 py-0.5 rounded font-extrabold mr-2">
                              Question {qIdx + 1}
                            </span>
                          )}
                          <span dangerouslySetInnerHTML={{ __html: formatPrompt(question.prompt) }} />
                        </div>
                      )}

                      <div className="space-y-3 pt-1">
                        {(question.options || []).map((option) => {
                          const isSelected = String(answers[`q${question.id}`]) === String(option.id);
                          const isLocked = isSectionCompleted(activeSectionKey);
                          const optImg = option.image_url || option.image;

                          return (
                            <label
                              key={option.id}
                              onClick={() => handleSelectOption(question.id, option.id)}
                              className={`cbt-choice-box block relative rounded-xl transition-colors ${
                                isLocked ? 'pointer-events-none opacity-80' : 'cursor-pointer'
                              }`}
                              style={
                                isSelected
                                  ? {
                                      backgroundColor: '#FFE6D5',
                                      borderColor: '#D97706',
                                      borderWidth: '2px',
                                    }
                                  : {}
                              }
                            >
                              <input
                                type="radio"
                                name={`question_${question.id}`}
                                value={option.id}
                                checked={isSelected}
                                onChange={() => handleSelectOption(question.id, option.id)}
                                className="sr-only"
                              />
                              <div className="w-full h-full font-bold flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                {optImg && (
                                  <ZoomableImage
                                    src={optImg}
                                    alt="Option illustration"
                                    className="max-h-28 sm:max-h-36 w-auto object-contain rounded border border-slate-300 bg-white p-1 flex-shrink-0"
                                    stopLabelPropagation={true}
                                  />
                                )}
                                {option.label && <span className="leading-snug">{option.label}</span>}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>

        {/* ==========================================
           BOTTOM CONTROL FOOTER: EXACT BLACK BAR
           ========================================== */}
        <footer className="bg-black text-white min-h-[3.25rem] py-2 px-3 sm:px-4 flex items-center justify-between border-t border-black text-xs font-bold flex-shrink-0 select-none z-30 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-[10px] sm:text-xs text-slate-400 font-mono hidden xs:inline">
              CBT Control
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFlag(currentStep)}
              className="bg-[#6B9E2B] hover:bg-[#5A8226] text-white px-3 py-2 sm:px-3.5 sm:py-1.5 rounded-lg flex items-center gap-1.5 shadow-xs text-xs font-extrabold active:scale-95 whitespace-nowrap cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 fill-current" />
              <span>{flagged[`q${currentStep}`] ? 'Flagged' : 'Flag'}</span>
            </button>

            <button
              type="button"
              onClick={prevStep}
              disabled={
                getFirstStepForSection(activeSectionKey) !== null &&
                currentStep === getFirstStepForSection(activeSectionKey)
              }
              className="bg-[#6B9E2B] hover:bg-[#5A8226] text-white px-3.5 py-2 sm:px-4 sm:py-1.5 rounded-lg flex items-center gap-1 disabled:opacity-40 shadow-xs text-xs font-extrabold active:scale-95 whitespace-nowrap cursor-pointer"
            >
              &lt; Back
            </button>

            <button
              type="button"
              onClick={nextStep}
              disabled={isSubmitting}
              className="bg-[#6B9E2B] hover:bg-[#5A8226] text-white px-4 py-2 sm:px-5 sm:py-1.5 rounded-lg flex items-center gap-1 shadow-xs text-xs font-extrabold active:scale-95 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <span>
                {isLastStepInSection
                  ? hasNextSection
                    ? 'Next Sec >'
                    : isPreview
                    ? 'End Preview'
                    : 'Finish Exam'
                  : 'Next >'}
              </span>
            </button>
          </div>
        </footer>

        {/* SECTION FINISH / SUBMIT CONFIRMATION MODAL */}
        {showUnansweredModal && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="max-w-md w-full rounded-xl bg-white border-2 border-slate-400 p-6 space-y-4 shadow-xl text-slate-900">
              <h2 className="text-base font-black">
                {hasNextSection ? `Finish ${activeSectionName}?` : 'Submit Live Exam?'}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {unansweredCountInSection > 0
                  ? `You have ${unansweredCountInSection} unanswered question(s) in this section.`
                  : 'All questions in this section are answered.'}{' '}
                {hasNextSection
                  ? 'Once you move to the next section, you cannot return to this section.'
                  : 'Your answers will be graded immediately and posted to the live standings.'}
              </p>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUnansweredModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={advanceOrSubmitAfterSection}
                  className="px-4 py-2 rounded-lg bg-[#6B9E2B] hover:bg-[#5A8226] text-white text-xs font-black cursor-pointer"
                >
                  {hasNextSection ? 'Confirm & Next Section' : 'Confirm & Submit'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* YOUR LANGUAGE TRANSLATION HELPER MODAL */}
        {showLanguageModal && firstQuestion && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <div className="max-w-lg w-full rounded-xl bg-white border-2 border-slate-400 overflow-hidden shadow-xl">
              <div className="bg-[#6B9E2B] text-white px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-black">
                  <Globe className="w-4 h-4" />
                  <span>Your Language — Instruction Translation</span>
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
                  {LANGUAGES_LIST.map((l) => (
                    <button
                      key={l.key}
                      type="button"
                      onClick={() => setSelectedLang(l.key)}
                      className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                        selectedLang === l.key
                          ? 'bg-[#6B9E2B] text-white border-[#6B9E2B]'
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
                      LANGUAGES_LIST.find((l) => l.key === selectedLang) || LANGUAGES_LIST[1];
                    const txt = getTranslationText(firstQuestion, activeLang);
                    return (
                      txt ||
                      'No translated instruction available for this question in the selected language.'
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </ExamSecurityGuard>
  );
}
