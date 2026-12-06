'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Flag,
  Gamepad2,
  GraduationCap,
  Layers,
  RotateCcw,
  Target,
  Volume2,
  Wrench,
} from 'lucide-react';
import {
  LEARNING_PATH_PHASES,
  STARTING_PROFILES,
  ALL_PATH_DAYS,
  CORE_GRAMMAR_BRIDGE,
} from '@/lib/learningPathData';

const STORAGE_KEY = 'gns_learning_path_v1';

const TASK_TYPE_META = {
  lesson: { label: 'Lesson', icon: BookOpen },
  test: { label: 'Mock Test', icon: GraduationCap },
  tool: { label: 'Practice Tool', icon: Wrench },
  game: { label: 'Skill Game', icon: Gamepad2 },
  guide: { label: 'Study Guide', icon: FileText },
};

export default function GuidedLearningPathPage() {
  const [completedDays, setCompletedDays] = useState([]);
  const [activePhaseId, setActivePhaseId] = useState('phase-1');
  const [selectedProfileId, setSelectedProfileId] = useState('beginner');
  const [showAllPhases, setShowAllPhases] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [speakingGrammarId, setSpeakingGrammarId] = useState(null);

  const speakGrammarExample = (text, id) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeakingGrammarId(id);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = 0.85;
    u.onend = () => setSpeakingGrammarId(null);
    u.onerror = () => setSpeakingGrammarId(null);
    window.speechSynthesis.speak(u);
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.completedDays)) {
          setCompletedDays(parsed.completedDays);
        }
        if (parsed.activePhaseId) {
          setActivePhaseId(parsed.activePhaseId);
        }
        if (parsed.selectedProfileId) {
          setSelectedProfileId(parsed.selectedProfileId);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  const persistState = (nextCompleted, nextPhase, nextProfile) => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          completedDays: nextCompleted,
          activePhaseId: nextPhase,
          selectedProfileId: nextProfile,
        })
      );
    } catch {
      // ignore storage errors
    }
  };

  const completedSet = useMemo(() => new Set(completedDays), [completedDays]);

  const toggleDayComplete = (dayNum) => {
    const exists = completedSet.has(dayNum);
    const next = exists
      ? completedDays.filter((d) => d !== dayNum)
      : [...completedDays, dayNum].sort((a, b) => a - b);
    setCompletedDays(next);
    persistState(next, activePhaseId, selectedProfileId);
  };

  const handleChooseProfile = (profile) => {
    // Keep any days already completed at or after skipBeforeDay, and mark prerequisite days complete
    const prereqDays = Array.from(
      { length: Math.max(0, profile.skipBeforeDay - 1) },
      (_, i) => i + 1
    );
    const merged = Array.from(new Set([...completedDays, ...prereqDays])).sort((a, b) => a - b);
    setCompletedDays(merged);
    setActivePhaseId(profile.phaseId);
    setSelectedProfileId(profile.id);
    setShowAllPhases(false);
    persistState(merged, profile.phaseId, profile.id);
  };

  const handleResetProgress = () => {
    setCompletedDays([]);
    setActivePhaseId('phase-1');
    setSelectedProfileId('beginner');
    persistState([], 'phase-1', 'beginner');
  };

  const totalDays = ALL_PATH_DAYS.length;
  const completedCount = completedDays.length;
  const progressPct = Math.round((completedCount / totalDays) * 100);

  const nextDayObj = useMemo(() => {
    return ALL_PATH_DAYS.find((d) => !completedSet.has(d.day)) || ALL_PATH_DAYS[ALL_PATH_DAYS.length - 1];
  }, [completedSet]);

  const visiblePhases = showAllPhases
    ? LEARNING_PATH_PHASES
    : LEARNING_PATH_PHASES.filter((p) => p.id === activePhaseId);

  const handleJumpToResume = () => {
    if (!nextDayObj) return;
    setActivePhaseId(nextDayObj.phaseId);
    setShowAllPhases(false);
    persistState(completedDays, nextDayObj.phaseId, selectedProfileId);
    setTimeout(() => {
      const el = document.getElementById(`path-day-${nextDayObj.day}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#060913] text-slate-900 dark:text-slate-100 pb-24">
      {/* =====================================================================
          1. EDITORIAL HERO & LIVE PROGRESS LEDGER
         ===================================================================== */}
      <section className="relative border-b border-theme-border dark:border-slate-800 bg-theme-wash/70 dark:bg-[#0a0f1d]">
        {/* Subtle 1px Japanese Print Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.16]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--gns-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--gns-grid-line) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-12 space-y-8">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/lessons"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:text-japan-red dark:hover:text-theme-coral transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Learning Center</span>
            </Link>

            <div className="flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span>Structured Roadmap</span>
              <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
              <span>30 Days · 5 Phases · 5 Milestone Tests</span>
            </div>
          </div>

          {/* Two-Column Hero: Title + Active Resume Card */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-theme-ink dark:text-theme-coral">
                <Compass className="w-4 h-4 text-japan-red shrink-0" />
                <span>Guided Japanese &amp; CBT Exam Curriculum</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-black tracking-[-0.03em] leading-[1.06] text-slate-950 dark:text-white">
                Follow Your 30-Day Path
                <br />
                From Zero to Exam Ready.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Every day tells you exactly which lesson to study, which drill to practice, and when
                to take your milestone mock test — progressing cleanly from Hiragana to JFT-Basic A2
                and SSW workplace skills.
              </p>

              {/* Hairline-Divided Stats Ledger */}
              <div className="pt-4 border-t border-theme-border/90 dark:border-slate-800 grid grid-cols-3 divide-x divide-theme-border/80 dark:divide-slate-800 max-w-lg tabular-nums">
                <div className="pr-4">
                  <div className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white leading-none">
                    {hydrated ? completedCount : 0}
                    <span className="text-sm font-bold text-slate-400">/{totalDays}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                    Days Completed
                  </div>
                </div>
                <div className="px-4">
                  <div className="text-xl sm:text-2xl font-black text-japan-red leading-none">
                    {hydrated ? `${progressPct}%` : '0%'}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                    Path Progress
                  </div>
                </div>
                <div className="pl-4">
                  <div className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white leading-none">
                    25–35m
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                    Daily Study Pace
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Crisp Solid "Today's Focus / Resume" Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-theme-ink dark:text-theme-coral">
                    {completedCount >= totalDays ? 'Path Completed' : 'Up Next on Your Path'}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                    Day {String(nextDayObj.day).padStart(2, '0')} / {totalDays}
                  </span>
                </div>

                {/* Overall Progress Bar */}
                <div className="h-2 rounded-full bg-theme-surface dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-japan-red rounded-full transition-[width] duration-300"
                    style={{ width: `${hydrated ? progressPct : 0}%` }}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <h2 className="text-lg sm:text-xl font-black text-slate-950 dark:text-white leading-snug">
                    Day {String(nextDayObj.day).padStart(2, '0')}: {nextDayObj.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {nextDayObj.objective}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-japan-red" />
                    <span>{nextDayObj.duration}</span>
                    <span>·</span>
                    <span>{nextDayObj.tasks.length} {nextDayObj.tasks.length === 1 ? 'task' : 'tasks'}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {completedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetProgress}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-theme-border dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-theme-surface dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Reset all 30 days"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleJumpToResume}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs sm:text-sm font-extrabold transition-colors cursor-pointer"
                    >
                      <span>Go to Day {String(nextDayObj.day).padStart(2, '0')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 space-y-10 sm:space-y-14">
        {/* =====================================================================
            2. CHOOSE YOUR STARTING POINT (New Learner vs Intermediate vs Exam Prep)
           ===================================================================== */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">01</span>
                <h2 className="text-lg sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                  Choose Your Starting Point
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Already know Hiragana or N5 basics? Pick your current level to jump straight to the right phase.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
            {STARTING_PROFILES.map((profile) => {
              const isSelected = selectedProfileId === profile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleChooseProfile(profile)}
                  className={`group text-left rounded-2xl p-5 border transition-[border-color,background-color,box-shadow] cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-theme-wash dark:bg-slate-900 border-japan-red shadow-xs'
                      : 'bg-white dark:bg-slate-900 border-theme-border dark:border-slate-800 hover:border-theme-coral'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold ${
                        isSelected
                          ? 'text-japan-red dark:text-theme-coral'
                          : 'text-theme-ink dark:text-slate-400'
                      }`}
                    >
                      {profile.badge}
                    </span>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-japan-red dark:text-theme-coral">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active Track</span>
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-950 dark:text-white leading-snug">
                      {profile.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {profile.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* =====================================================================
            3. 5-PHASE ARCHITECTURAL STEPPER
           ===================================================================== */}
        <section className="pt-8 sm:pt-10 border-t border-theme-border/80 dark:border-slate-800/80 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">02</span>
                <h2 className="text-lg sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                  Day-by-Day Study Schedule
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Select a phase below or view all 30 days at once. Check off each day as you finish.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllPhases((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-theme-border dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-theme-surface dark:hover:bg-slate-800 text-xs font-extrabold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Layers className="w-3.5 h-3.5 text-japan-red" />
              <span>{showAllPhases ? 'Focus Single Phase' : 'View All 30 Days'}</span>
            </button>
          </div>

          {/* 5-Phase Horizontal Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {LEARNING_PATH_PHASES.map((phase) => {
              const phaseDone = phase.days.filter((d) => completedSet.has(d.day)).length;
              const phaseTotal = phase.days.length;
              const isFull = phaseDone === phaseTotal;
              const isActive = !showAllPhases && activePhaseId === phase.id;

              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => {
                    setActivePhaseId(phase.id);
                    setShowAllPhases(false);
                    persistState(completedDays, phase.id, selectedProfileId);
                  }}
                  className={`text-left rounded-2xl p-3.5 sm:p-4 border transition-[border-color,background-color] cursor-pointer flex flex-col justify-between gap-2.5 ${
                    isActive
                      ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950 dark:border-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-theme-border dark:border-slate-800 hover:border-theme-coral'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold ${
                        isActive ? 'text-theme-coral dark:text-japan-red' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {phase.index} · {phase.dayRange}
                    </span>
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black ${
                        isActive
                          ? 'bg-white/15 dark:bg-slate-900/10 text-white dark:text-slate-950'
                          : isFull
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral'
                      }`}
                    >
                      {isFull ? <Check className="w-3.5 h-3.5" /> : phase.kanji}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-black leading-snug">{phase.shortTitle}</div>
                    <div
                      className={`text-[11px] font-semibold mt-0.5 tabular-nums ${
                        isActive ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {phaseDone}/{phaseTotal} days done
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* =====================================================================
              4. DAY-BY-DAY EDITORIAL TIMELINE
             ===================================================================== */}
          <div className="space-y-12 pt-2">
            {visiblePhases.map((phase) => {
              const phaseDone = phase.days.filter((d) => completedSet.has(d.day)).length;
              const phaseTotal = phase.days.length;

              return (
                <div key={phase.id} className="space-y-5">
                  {/* Phase Editorial Banner Header */}
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b border-theme-border dark:border-slate-800">
                    <div className="space-y-1 max-w-3xl">
                      <div className="flex items-center gap-2.5 text-xs font-bold text-theme-ink dark:text-theme-coral">
                        <span className="font-mono">Phase {phase.index}</span>
                        <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
                        <span>{phase.dayRange}</span>
                        <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
                        <span className="text-slate-500 dark:text-slate-400">{phase.level}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                        {phase.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {phase.summary}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                      <Target className="w-4 h-4 text-japan-red shrink-0" />
                      <span>
                        {phaseDone} of {phaseTotal} days completed
                      </span>
                    </div>
                  </div>

                  {/* Vertical Timeline of Days */}
                  <div className="relative space-y-4 sm:pl-10">
                    {/* Vertical Hairline Rail (Desktop/Tablet) */}
                    <div
                      aria-hidden="true"
                      className="hidden sm:block absolute left-[15px] top-4 bottom-4 w-px bg-theme-border dark:bg-slate-800"
                    />

                    {phase.days.map((item) => {
                      const isDone = completedSet.has(item.day);
                      const isNext = nextDayObj?.day === item.day && !isDone;

                      return (
                        <article
                          key={item.day}
                          id={`path-day-${item.day}`}
                          className="relative scroll-mt-24"
                        >
                          {/* Timeline Node Marker (sm+) */}
                          <button
                            type="button"
                            onClick={() => toggleDayComplete(item.day)}
                            aria-label={`Mark Day ${item.day} ${isDone ? 'incomplete' : 'complete'}`}
                            className={`hidden sm:flex absolute -left-10 top-5 w-8 h-8 rounded-full items-center justify-center font-mono text-xs font-black border-2 transition-colors cursor-pointer ${
                              isDone
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : isNext
                                ? 'bg-japan-red border-japan-red text-white shadow-xs'
                                : 'bg-white dark:bg-slate-900 border-theme-border dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-japan-red'
                            }`}
                          >
                            {isDone ? <Check className="w-4 h-4" /> : String(item.day).padStart(2, '0')}
                          </button>

                          {/* Day Content Card */}
                          <div
                            className={`rounded-2xl border bg-white dark:bg-slate-900 p-4 sm:p-6 transition-[border-color,box-shadow] ${
                              isNext
                                ? 'border-japan-red shadow-sm'
                                : item.isMilestone
                                ? 'border-theme-coral/80 dark:border-slate-700'
                                : 'border-theme-border dark:border-slate-800'
                            }`}
                          >
                            {/* Day Top Row */}
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-black text-japan-red dark:text-theme-coral tabular-nums">
                                    Day {String(item.day).padStart(2, '0')}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                                    <Clock className="w-3.5 h-3.5" />
                                    {item.duration}
                                  </span>
                                  {isNext && (
                                    <span className="px-2 py-0.5 rounded-md bg-theme-surface dark:bg-slate-800 text-japan-red dark:text-theme-coral text-[11px] font-bold">
                                      Today&apos;s Focus
                                    </span>
                                  )}
                                  {item.isMilestone && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold">
                                      <Flag className="w-3 h-3" />
                                      <span>Milestone Test</span>
                                    </span>
                                  )}
                                </div>

                                <h4
                                  className={`text-base sm:text-lg font-black leading-snug ${
                                    isDone
                                      ? 'text-slate-500 dark:text-slate-400 line-through decoration-slate-300 dark:decoration-slate-600'
                                      : 'text-slate-950 dark:text-white'
                                  }`}
                                >
                                  {item.title}
                                </h4>
                                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                                  {item.objective}
                                </p>
                              </div>

                              {/* Mark Complete Button */}
                              <button
                                type="button"
                                onClick={() => toggleDayComplete(item.day)}
                                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors cursor-pointer shrink-0 border ${
                                  isDone
                                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                    : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-theme-border dark:border-slate-700 hover:border-japan-red hover:text-japan-red'
                                }`}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isDone ? 'Completed' : 'Mark Complete'}</span>
                              </button>
                            </div>

                            {/* Actionable Tasks List */}
                            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {item.tasks.map((task, idx) => {
                                const meta = TASK_TYPE_META[task.type] || TASK_TYPE_META.lesson;
                                const Icon = meta.icon;
                                return (
                                  <Link
                                    key={idx}
                                    href={task.href}
                                    className="group flex items-center justify-between gap-3 rounded-xl border border-theme-border/80 dark:border-slate-800 bg-theme-wash/40 dark:bg-slate-950/50 hover:border-japan-red/60 hover:bg-white dark:hover:bg-slate-800/80 px-3.5 py-3 transition-[border-color,background-color]"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 border border-theme-border/80 dark:border-slate-700 text-theme-ink dark:text-theme-coral flex items-center justify-center shrink-0">
                                        <Icon className="w-4 h-4" />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white group-hover:text-japan-red dark:group-hover:text-theme-coral transition-colors truncate">
                                          {task.label}
                                        </div>
                                        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                          {meta.label} · {task.meta}
                                        </div>
                                      </div>
                                    </div>
                                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-japan-red group-hover:translate-x-0.5 transition-transform shrink-0" />
                                  </Link>
                                );
                              })}
                            </div>

                            {/* Milestone Checkpoint Callout (Shown on Test Days 5, 12, 19, 26, 30) */}
                            {item.milestoneTest && (
                              <div className="mt-4 rounded-xl bg-theme-wash dark:bg-slate-950 border border-theme-coral/50 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="space-y-0.5">
                                  <div className="text-xs font-black text-slate-950 dark:text-white">
                                    {item.milestoneTest.title}
                                  </div>
                                  <div className="text-xs text-slate-600 dark:text-slate-300">
                                    {item.milestoneTest.target}
                                  </div>
                                </div>
                                <Link
                                  href={item.milestoneTest.href}
                                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-extrabold transition-colors shrink-0"
                                >
                                  <span>{item.milestoneTest.cta}</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* =====================================================================
            5. CORE JFT / N4 GRAMMAR QUICK-REFERENCE BRIDGE (WITH NATIVE AUDIO)
           ===================================================================== */}
        <section className="pt-8 sm:pt-10 border-t border-theme-border/80 dark:border-slate-800/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">03</span>
                <h2 className="text-lg sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                  Core JFT-Basic &amp; N4 Grammar Patterns
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Six high-frequency grammar structures tested across Listening, Conversation, and Reading. Tap the speaker icon to hear pronunciation.
              </p>
            </div>
            <Link
              href="/tools/particle-quiz"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-japan-red dark:text-theme-coral hover:underline self-start sm:self-auto"
            >
              <span>Practice Particle Quiz</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            {CORE_GRAMMAR_BRIDGE.map((g) => {
              const isSpeaking = speakingGrammarId === g.id;
              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-theme-border dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base sm:text-lg font-black text-slate-950 dark:text-white">
                        {g.pattern}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-[11px] font-bold">
                        {g.level}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {g.meaning}
                    </p>
                  </div>

                  <div className="rounded-xl bg-theme-wash/60 dark:bg-slate-950 border border-theme-border/70 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-black text-slate-950 dark:text-white leading-snug">
                        {g.exampleJa}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {g.exampleRomaji}
                      </div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 pt-0.5">
                        {g.exampleEn}
                      </div>
                      <div className="text-[11px] font-medium text-theme-ink dark:text-theme-coral">
                        {g.exampleBn}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakGrammarExample(g.exampleJa, g.id)}
                      aria-label={`Listen to ${g.pattern}`}
                      className={`p-2 rounded-lg border shrink-0 transition-colors cursor-pointer ${
                        isSpeaking
                          ? 'bg-japan-red text-white border-japan-red'
                          : 'bg-white dark:bg-slate-900 text-theme-ink dark:text-theme-coral border-theme-border dark:border-slate-700 hover:border-japan-red hover:text-japan-red'
                      }`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom Cross-Link back to Full Library */}
        <section className="pt-8 border-t border-theme-border/80 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-slate-950 dark:text-white">
              Prefer browsing topics freely?
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              All 23 Japanese topics, Minna no Nihongo N5–N4 curriculum, and 26 JAC SSW books remain open in the Learning Center.
            </p>
          </div>
          <Link
            href="/lessons"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-950 dark:bg-white hover:bg-japan-red dark:hover:bg-theme-surface text-white dark:text-slate-950 text-xs sm:text-sm font-extrabold transition-colors shrink-0"
          >
            <span>Open Full Learning Library</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>
    </div>
  );
}
