'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Radio,
  Plus,
  Clock,
  Calendar,
  Users,
  Trophy,
  Eye,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Bell,
  Layers,
  Loader2,
  ChevronDown,
  ChevronUp,
  Building2,
} from 'lucide-react';
import {
  getPartnerLiveExams,
  createPartnerLiveExam,
  postPartnerLiveExamAction,
  registerLiveExam,
} from '@/lib/api';

function formatCountdown(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getTodayIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AcademyLiveExamManager({
  schoolSlug,
  schoolName = '',
  accessKey = '',
  batches = [],
  mode = 'sensei', // 'sensei' | 'student'
  initialSessions = null,
}) {
  const [sessions, setSessions] = useState(initialSessions || []);
  const [loading, setLoading] = useState(!initialSessions);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [expandedLbId, setExpandedLbId] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Sensei creation form state
  const [title, setTitle] = useState('');
  const [examType, setExamType] = useState('jft');
  const [jlptLevel, setJlptLevel] = useState('N4');
  const [examDate, setExamDate] = useState(getTodayIsoDate);
  const [startTime, setStartTime] = useState('21:00');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [questionsPerSection, setQuestionsPerSection] = useState(10);
  const [targetBatch, setTargetBatch] = useState('');

  const flashToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadSessions = useCallback(async () => {
    if (!schoolSlug) return;
    try {
      const data = await getPartnerLiveExams(schoolSlug, accessKey);
      setSessions(data?.sessions || []);
      setErrorMsg('');
    } catch (err) {
      if (!initialSessions) {
        setErrorMsg(err?.message || 'Could not load academy live exams.');
      }
    } finally {
      setLoading(false);
    }
  }, [schoolSlug, accessKey, initialSessions]);

  useEffect(() => {
    if (schoolSlug) {
      loadSessions();
    } else if (initialSessions) {
      setSessions(initialSessions);
      setLoading(false);
    }
  }, [schoolSlug, loadSessions, initialSessions]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const res = await createPartnerLiveExam(
        schoolSlug,
        {
          title: title.trim(),
          exam_type: examType,
          jlpt_level: examType === 'jlpt' ? jlptLevel : '',
          exam_date: examDate,
          start_time: startTime,
          duration_minutes: Number(durationMinutes) || 60,
          questions_per_section: Number(questionsPerSection) || 10,
          target_batch: targetBatch.trim(),
        },
        accessKey
      );
      setTitle('');
      flashToast(res?.detail || 'Academy Live Exam scheduled & students notified!');
      await loadSessions();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to schedule academy live exam.');
    } finally {
      setBusy(false);
    }
  };

  const handleSenseiAction = async (sessionId, action) => {
    if (action === 'delete' && !window.confirm('Delete this Academy Live Exam?')) return;
    setBusyId(sessionId);
    setErrorMsg('');
    try {
      const res = await postPartnerLiveExamAction(schoolSlug, sessionId, action, accessKey);
      flashToast(res?.detail || 'Updated!');
      await loadSessions();
    } catch (err) {
      setErrorMsg(err?.message || 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleStudentRegister = async (session) => {
    setBusyId(session.id);
    setErrorMsg('');
    try {
      const res = await registerLiveExam(session.id);
      flashToast(res?.message || `Registered for ${session.title}!`);
      if (schoolSlug) {
        await loadSessions();
      } else {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === session.id
              ? { ...s, is_registered: true, registered_count: (s.registered_count || 0) + 1 }
              : s
          )
        );
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not register right now.');
    } finally {
      setBusyId(null);
    }
  };

  const computeStatus = (s) => {
    const startMs = new Date(s.starts_at).getTime();
    const endMs = new Date(s.ends_at).getTime();
    if (nowMs < startMs) {
      const status =
        startMs - nowMs <= (s.reminder_minutes_before || 10) * 60 * 1000
          ? 'starting_soon'
          : 'upcoming';
      return { status, secsLeft: Math.max(0, Math.floor((startMs - nowMs) / 1000)) };
    }
    if (nowMs < endMs) {
      return { status: 'live', secsLeft: Math.max(0, Math.floor((endMs - nowMs) / 1000)) };
    }
    return { status: 'ended', secsLeft: 0 };
  };

  // ── STUDENT MODE (Student Portal & Partner Classroom) ──────────────────
  if (mode === 'student') {
    if (loading) {
      return (
        <div className="rounded-3xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-5 animate-pulse h-36" />
      );
    }
    if (!sessions || sessions.length === 0) return null;

    return (
      <div className="rounded-3xl bg-white dark:bg-[#0f1629] border border-indigo-200/80 dark:border-indigo-900/70 p-5 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <Radio className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>Academy Live Exams ({sessions.length})</span>
              </h3>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Exclusive synchronized live CBT exams conducted by {schoolName || 'your Sensei'}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <Building2 className="w-3 h-3" /> Academy Exclusive
          </span>
        </div>

        {toast && (
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
          </div>
        )}
        {errorMsg && (
          <div className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {sessions.map((s) => {
            const { status: liveStatus, secsLeft } = computeStatus(s);
            return (
              <div
                key={s.id}
                className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                  liveStatus === 'live'
                    ? 'bg-rose-50/40 dark:bg-rose-950/20 border-japan-red/60'
                    : 'bg-slate-50/70 dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {s.exam_type === 'jlpt' ? `JLPT ${s.jlpt_level || 'N4'}` : 'JFT-Basic'}
                      </span>
                      {s.target_batch && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                          Batch: {s.target_batch}
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        liveStatus === 'live'
                          ? 'bg-japan-red text-white animate-pulse'
                          : liveStatus === 'starting_soon'
                          ? 'bg-amber-500 text-slate-950'
                          : liveStatus === 'ended'
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {liveStatus === 'live'
                        ? 'LIVE NOW'
                        : liveStatus === 'starting_soon'
                        ? 'STARTING SOON'
                        : liveStatus === 'ended'
                        ? 'ENDED'
                        : 'UPCOMING'}
                    </span>
                  </div>

                  <div className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                    {s.title}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-japan-red" />
                      {s.exam_date} · {s.local_start_label}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {s.duration_minutes}m
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3 text-emerald-600" /> {s.registered_count || 0} reg
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 font-mono">
                    {liveStatus === 'live'
                      ? `Ends in ${formatCountdown(secsLeft)}`
                      : liveStatus === 'ended'
                      ? `${s.participants_count || 0} completed`
                      : `In ${formatCountdown(secsLeft)}`}
                  </div>

                  {liveStatus === 'live' ? (
                    <Link
                      href={`/live-exam/${s.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white text-xs font-black inline-flex items-center gap-1"
                    >
                      <Radio className="w-3.5 h-3.5" /> Enter Live Exam →
                    </Link>
                  ) : liveStatus === 'ended' ? (
                    <Link
                      href={`/live-exam/${s.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-japan-red text-white text-xs font-black inline-flex items-center gap-1"
                    >
                      <Trophy className="w-3.5 h-3.5" /> View Results
                    </Link>
                  ) : s.is_registered ? (
                    <Link
                      href={`/live-exam/${s.id}`}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Registered ✓
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStudentRegister(s)}
                      disabled={busyId === s.id}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      {busyId === s.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Bell className="w-3.5 h-3.5" />
                      )}
                      Register →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── SENSEI MODE (Partner Dashboard -> Exam & Routine / Mock Tests Tab) ──
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-japan-red flex items-center justify-center border border-rose-200 dark:border-rose-900">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Individual Academy Live Exams ({sessions.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Schedule synchronized JFT-Basic or JLPT CBT live exams exclusive to your enrolled students with automatic anti-repeat grouped questions and instant academy rankings.
            </p>
          </div>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {toast}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Schedule New Academy Live Exam Form */}
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#0f1629] border border-slate-200 dark:border-slate-800 p-5 space-y-3.5 shadow-2xs"
        >
          <div className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
            <Plus className="w-4 h-4 text-japan-red" />
            <span>Schedule Academy Live Exam</span>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
              Exam Title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Weekly JFT-Basic Live Mock #4"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Exam Type
              </label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
              >
                <option value="jft">JFT-Basic (4 Sections)</option>
                <option value="jlpt">JLPT (4 Sections)</option>
              </select>
            </div>

            {examType === 'jlpt' ? (
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                  JLPT Level
                </label>
                <select
                  value={jlptLevel}
                  onChange={(e) => setJlptLevel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                >
                  {['N5', 'N4', 'N3', 'N2', 'N1'].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      JLPT {lvl}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                  Target Batch
                </label>
                <input
                  type="text"
                  list="academy-live-batch-list"
                  value={targetBatch}
                  onChange={(e) => setTargetBatch(e.target.value)}
                  placeholder="All students (blank)"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
                />
                <datalist id="academy-live-batch-list">
                  {batches.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
            )}
          </div>

          {examType === 'jlpt' && (
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Target Batch (optional)
              </label>
              <input
                type="text"
                list="academy-live-batch-list-jlpt"
                value={targetBatch}
                onChange={(e) => setTargetBatch(e.target.value)}
                placeholder="All enrolled students (leave blank)"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white"
              />
              <datalist id="academy-live-batch-list-jlpt">
                {batches.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Exam Date
              </label>
              <input
                type="date"
                required
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Duration (min)
              </label>
              <input
                type="number"
                min={10}
                max={180}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 uppercase">
                Questions / Section
              </label>
              <input
                type="number"
                min={2}
                max={20}
                value={questionsPerSection}
                onChange={(e) => setQuestionsPerSection(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover disabled:opacity-60 text-white text-xs font-black shadow-sm transition inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radio className="w-4 h-4" />}
            <span>Schedule Academy Live Exam &amp; Notify Students</span>
          </button>
        </form>

        {/* Right: Scheduled & Completed Academy Live Exams List */}
        <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-[#0f1629] border border-slate-200 dark:border-slate-800 p-5 space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Scheduled Academy Live Exams
            </h3>
            <button
              type="button"
              onClick={loadSessions}
              className="text-xs font-bold text-slate-500 hover:text-japan-red inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-400">Loading academy live exams...</div>
          ) : sessions.length === 0 ? (
            <div className="py-10 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              No academy live exams scheduled yet. Use the form on the left to conduct your first individual live exam!
            </div>
          ) : (
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {sessions.map((s) => {
                const { status: liveStatus, secsLeft } = computeStatus(s);
                const lb = s.leaderboard || [];
                const isExpanded = expandedLbId === s.id;
                const previewHref = accessKey
                  ? `/live-exam/${s.id}?preview=1&key=${encodeURIComponent(accessKey)}`
                  : `/live-exam/${s.id}?preview=1`;

                return (
                  <div
                    key={s.id}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            {s.exam_type === 'jlpt' ? `JLPT ${s.jlpt_level || 'N4'}` : 'JFT-Basic'}
                          </span>
                          {s.target_batch && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                              Batch: {s.target_batch}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              liveStatus === 'live'
                                ? 'bg-japan-red text-white animate-pulse'
                                : liveStatus === 'ended'
                                ? 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {liveStatus === 'live'
                              ? `LIVE · ${formatCountdown(secsLeft)} left`
                              : liveStatus === 'ended'
                              ? 'ENDED'
                              : `UPCOMING · ${formatCountdown(secsLeft)}`}
                          </span>
                        </div>
                        <div className="text-sm font-black text-slate-900 dark:text-white">
                          {s.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {s.exam_date} · {s.local_start_label}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {s.duration_minutes}m
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3 h-3" /> {s.total_questions} Qs
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3 h-3" /> {s.registered_count || 0} reg · {s.participants_count || 0} submitted
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Link
                          href={previewHref}
                          target="_blank"
                          className="px-2.5 py-1.5 rounded-lg bg-[#2F5E1E] hover:bg-[#244917] text-white text-[11px] font-black inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" /> Preview CBT
                        </Link>
                        {liveStatus !== 'ended' && (s.participants_count || 0) === 0 && (
                          <button
                            type="button"
                            onClick={() => handleSenseiAction(s.id, 'regenerate')}
                            disabled={busyId === s.id}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-japan-red text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Draw fresh random grouped questions"
                          >
                            <RefreshCw className="w-3 h-3" /> Shuffle Qs
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedLbId(isExpanded ? null : s.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trophy className="w-3 h-3" />
                          <span>Standings ({lb.length})</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSenseiAction(s.id, 'delete')}
                          disabled={busyId === s.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          title="Delete exam"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                        {lb.length === 0 ? (
                          <p className="text-[11px] text-slate-500">No students have submitted yet.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-[11px]">
                              <thead>
                                <tr className="text-slate-400 uppercase border-b border-slate-200 dark:border-slate-800">
                                  <th className="py-1.5 pr-2">Rank</th>
                                  <th className="py-1.5 pr-2">Student</th>
                                  <th className="py-1.5 pr-2">Solved</th>
                                  <th className="py-1.5 pr-2">Score</th>
                                  <th className="py-1.5">Overall</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                {lb.map((row) => (
                                  <tr key={row.username}>
                                    <td className="py-1.5 pr-2 font-black text-japan-red">#{row.rank}</td>
                                    <td className="py-1.5 pr-2 font-bold text-slate-900 dark:text-white">
                                      {row.full_name}
                                    </td>
                                    <td className="py-1.5 pr-2 font-semibold text-slate-600 dark:text-slate-300">
                                      {row.correct_count}/{row.total_questions}
                                    </td>
                                    <td className="py-1.5 pr-2 font-black text-slate-900 dark:text-white">
                                      {row.scaled_score}/{row.max_score}
                                    </td>
                                    <td className="py-1.5 font-semibold text-slate-500">
                                      {row.overall_rank ? `#${row.overall_rank}` : '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
