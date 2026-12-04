'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ChevronRight,
  Crown,
  Flame,
  Loader2,
  Share2,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import GamificationIcon from './GamificationIcon';
import PostExamCheckinModal from './PostExamCheckinModal';
import {
  getGamificationSummary,
  claimQuestReward,
  ackCelebrations,
  getRankBroadcasts,
} from '@/lib/api';

const GamificationContext = createContext({
  summary: null,
  broadcasts: [],
  loading: false,
  claimingKey: null,
  drawerOpen: false,
  openQuestDrawer: () => {},
  closeQuestDrawer: () => {},
  refreshGamification: () => {},
  claimQuest: async () => null,
});

export function useGamification() {
  return useContext(GamificationContext);
}

function fireLightweightConfetti(isTopRank = false) {
  if (typeof window === 'undefined') return;
  try {
    const isMobile = window.innerWidth < 640;
    const count = isMobile ? (isTopRank ? 55 : 35) : (isTopRank ? 110 : 65);
    const colors = isTopRank
      ? ['#f59e0b', '#fbbf24', '#DB1A1A', '#2C687B', '#8CC7C4']
      : ['#DB1A1A', '#2C687B', '#8CC7C4', '#10b981'];
    confetti({
      particleCount: count,
      spread: isTopRank ? 85 : 65,
      origin: { y: isMobile ? 0.85 : 0.55 },
      colors,
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore confetti errors
  }
}

export function GamificationProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const pathname = usePathname();

  const [summary, setSummary] = useState(null);
  const [broadcasts, setBroadcasts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [claimingKey, setClaimingKey] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Single batched celebration modal/bottom-sheet payload
  const [celebration, setCelebration] = useState(null);
  const [shareCopied, setShareCopied] = useState(false);

  // Top-10 Global/Weekly live broadcast toast (shown to EVERY user)
  const [activeToast, setActiveToast] = useState(null);
  const [postExamModalOpen, setPostExamModalOpen] = useState(false);
  const seenCelebrationIdsRef = useRef(new Set());
  const postExamAutoOpenedRef = useRef(false);

  const fetchBroadcasts = useCallback(async () => {
    try {
      const data = await getRankBroadcasts(15);
      const list = data?.broadcasts || [];
      setBroadcasts(list);

      if (list.length > 0 && typeof window !== 'undefined') {
        const latest = list[0];
        const dismissedId = Number(localStorage.getItem('gns_dismissed_broadcast_id') || '0');
        // Show subtle toast if broadcast is fresh (< 48h) and not yet dismissed
        const ageHours = (Date.now() - new Date(latest.created_at).getTime()) / (1000 * 60 * 60);
        if (latest.id > dismissedId && ageHours <= 48) {
          setActiveToast(latest);
        }
      }
    } catch {
      // Non-blocking
    }
  }, []);

  const refreshGamification = useCallback(async () => {
    if (!user) {
      setSummary(null);
      return null;
    }
    setLoading(true);
    try {
      const data = await getGamificationSummary();
      setSummary(data);

      const unseen = (data?.pending_celebrations || []).filter(
        (item) => !seenCelebrationIdsRef.current.has(item.id)
      );
      if (unseen.length > 0) {
        unseen.forEach((item) => seenCelebrationIdsRef.current.add(item.id));
        const hasTopRank = unseen.some((u) => u.category === 'top50' || u.category === 'top10');
        const totalBonus = unseen.reduce((acc, u) => acc + (u.points_awarded || 0), 0);
        setCelebration({
          mode: hasTopRank ? 'top_rank' : 'milestone',
          pointsEarned: totalBonus,
          items: unseen,
          ackIds: unseen.map((u) => u.id),
          summarySnapshot: data,
        });
        fireLightweightConfetti(hasTopRank);
      } else if (data?.needs_post_exam_checkin && !postExamAutoOpenedRef.current) {
        postExamAutoOpenedRef.current = true;
        setPostExamModalOpen(true);
      } else if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('post_exam') === '1') {
        setPostExamModalOpen(true);
      }
      return data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchBroadcasts();
    const timer = setInterval(fetchBroadcasts, 120000);
    return () => clearInterval(timer);
  }, [fetchBroadcasts]);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      refreshGamification();
    } else {
      setSummary(null);
    }
  }, [user, authLoading, pathname, refreshGamification]);

  const claimQuest = useCallback(async (taskKey) => {
    if (!user || claimingKey) return null;
    setClaimingKey(taskKey);
    try {
      const res = await claimQuestReward(taskKey);
      if (res?.summary) {
        setSummary(res.summary);
      }
      const unlocked = res?.newly_unlocked || [];
      const ackIds = unlocked.map((u) => u.id);
      ackIds.forEach((id) => seenCelebrationIdsRef.current.add(id));
      const hasTopRank = unlocked.some((u) => u.category === 'top50' || u.category === 'top10');

      setCelebration({
        mode: hasTopRank ? 'top_rank' : 'quest',
        pointsEarned: res?.awarded_points || 0,
        questTitle: res?.claimed_quest?.title || 'Quest Completed',
        items: unlocked,
        ackIds,
        summarySnapshot: res?.summary || summary,
      });
      fireLightweightConfetti(hasTopRank);
      fetchBroadcasts();
      return res;
    } catch (err) {
      return { error: err?.message || 'Unable to claim quest right now.' };
    } finally {
      setClaimingKey(null);
    }
  }, [user, claimingKey, summary, fetchBroadcasts]);

  const closeCelebration = useCallback(() => {
    if (celebration?.ackIds?.length > 0) {
      ackCelebrations(celebration.ackIds).catch(() => {});
    }
    setCelebration(null);
    setShareCopied(false);
  }, [celebration]);

  const dismissBroadcastToast = useCallback(() => {
    if (activeToast?.id && typeof window !== 'undefined') {
      try {
        localStorage.setItem('gns_dismissed_broadcast_id', String(activeToast.id));
      } catch {
        // Ignore
      }
    }
    setActiveToast(null);
  }, [activeToast]);

  const handleShareCelebration = useCallback(async () => {
    const snap = celebration?.summarySnapshot || summary;
    const wRank = snap?.ranks?.weekly_rank;
    const gRank = snap?.ranks?.global_rank;
    const rankText = wRank && wRank <= 50
      ? `Rank #${wRank} on the Weekly Leaderboard`
      : gRank && gRank <= 50
        ? `Rank #${gRank} Globally`
        : `${snap?.points?.total_points || 0} Study Points`;
    const shareText = `I reached ${rankText} on Gakkou No Shiken Japanese Exam Practice!`;
    const shareUrl = 'https://www.gakkounoshiken.site/leaderboard';

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Gakkou No Shiken Rank Achievement', text: shareText, url: shareUrl });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      }
    } catch {
      // Ignore user cancel
    }
  }, [celebration, summary]);

  const value = {
    summary,
    broadcasts,
    loading,
    claimingKey,
    drawerOpen,
    openQuestDrawer: () => setDrawerOpen(true),
    closeQuestDrawer: () => setDrawerOpen(false),
    refreshGamification,
    claimQuest,
  };

  return (
    <GamificationContext.Provider value={value}>
      {children}

      {/* 1. Subtle Top-10 Global/Weekly Broadcast Toast (Visible to EVERY user on Mobile & Desktop) */}
      {activeToast && !celebration && (
        <div className="fixed left-3 right-3 bottom-20 sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-md z-40 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/95 dark:bg-[#0d1424]/95 backdrop-blur-xl border border-amber-300/80 dark:border-amber-500/40 shadow-xl shadow-slate-900/15">
            <div className="relative w-11 h-11 shrink-0">
              {activeToast.avatar_url ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={activeToast.avatar_url}
                  alt={activeToast.full_name || activeToast.username}
                  className="w-11 h-11 rounded-full object-cover border-2 border-amber-400 shadow-xs"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-slate-800 to-theme-ink text-white text-xs font-black flex items-center justify-center border-2 border-amber-400">
                  {(activeToast.full_name || activeToast.username || 'U').slice(0, 2).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-amber-500 text-white border-2 border-white dark:border-[#0d1424] flex items-center justify-center shadow-xs">
                {activeToast.rank_position === 1 ? <Crown className="w-3 h-3" /> : <Trophy className="w-3 h-3" />}
              </span>
            </div>
            <Link
              href={activeToast.board_type === 'weekly' ? '/leaderboard?tab=weekly' : '/leaderboard'}
              onClick={dismissBroadcastToast}
              className="min-w-0 flex-1 group"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300">
                  Top 10 {activeToast.board_type === 'weekly' ? 'Weekly' : 'Global'}
                </span>
                <span className="text-[11px] font-bold text-slate-400">Rank #{activeToast.rank_position}</span>
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate mt-0.5 group-hover:text-japan-red transition-colors">
                {activeToast.title}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeToast.points_snapshot?.toLocaleString()} Study Points — View Leaderboard
              </p>
            </Link>
            <button
              type="button"
              onClick={dismissBroadcastToast}
              aria-label="Dismiss announcement"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 2. Batched Celebration Modal (Desktop) / Bottom-Sheet (Mobile) */}
      {celebration && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={closeCelebration}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0c1222] border-t sm:border shadow-2xl overflow-hidden pb-6 sm:pb-0 animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200 ${
              celebration.mode === 'top_rank'
                ? 'border-amber-400/70 dark:border-amber-500/50'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {/* Header Banner */}
            <div
              className={`relative px-6 pt-5 pb-4 text-center ${
                celebration.mode === 'top_rank'
                  ? 'bg-gradient-to-b from-amber-50/90 to-transparent dark:from-amber-500/10'
                  : 'bg-gradient-to-b from-rose-50/80 to-transparent dark:from-japan-red/10'
              }`}
            >
              <button
                type="button"
                onClick={closeCelebration}
                aria-label="Close celebration"
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {(() => {
                const avatarSrc =
                  user?.profile?.avatar_url ||
                  celebration.summarySnapshot?.user_avatar_url ||
                  summary?.user_avatar_url;
                const displayName =
                  celebration.summarySnapshot?.user_full_name ||
                  user?.first_name ||
                  user?.username ||
                  'U';
                return (
                  <div className="relative w-18 h-18 mx-auto mb-3">
                    {avatarSrc ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={avatarSrc}
                        alt={displayName}
                        className={`w-18 h-18 rounded-full object-cover border-3 shadow-lg ${
                          celebration.mode === 'top_rank'
                            ? 'border-amber-400 shadow-amber-500/30'
                            : 'border-japan-red shadow-red-500/20'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-18 h-18 rounded-full flex items-center justify-center text-white text-xl font-black shadow-lg ${
                          celebration.mode === 'top_rank'
                            ? 'bg-gradient-to-br from-amber-400 to-amber-600 shadow-amber-500/30'
                            : 'bg-gradient-to-br from-japan-red to-japan-redhover shadow-red-500/25'
                        }`}
                      >
                        {displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <span
                      className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-2 border-white dark:border-[#0c1222] text-white flex items-center justify-center shadow-md ${
                        celebration.mode === 'top_rank'
                          ? 'bg-amber-500'
                          : 'bg-japan-red'
                      }`}
                    >
                      {celebration.mode === 'top_rank' ? (
                        <Trophy className="w-3.5 h-3.5" />
                      ) : (
                        <Award className="w-3.5 h-3.5" />
                      )}
                    </span>
                  </div>
                );
              })()}

              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 mb-1.5">
                <Sparkles className="w-3.5 h-3.5 text-japan-red" />
                {celebration.mode === 'top_rank' ? 'Leaderboard Milestone' : 'Study Reward Unlocked'}
              </div>

              <h3 className="text-xl font-black text-slate-900 dark:text-white leading-tight">
                {celebration.items?.[0]?.title || celebration.questTitle || 'Milestone Achieved'}
              </h3>

              {celebration.pointsEarned > 0 && (
                <div className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-black">
                  <TrendingUp className="w-4 h-4" />+{celebration.pointsEarned} Study Points
                </div>
              )}
            </div>

            {/* Body */}
            <div className="px-6 pb-6 space-y-4">
              {celebration.items?.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {celebration.items.map((item) => (
                    <div
                      key={item.id || item.code}
                      className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-japan-red flex items-center justify-center shrink-0">
                        <GamificationIcon name={item.icon_name} className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">{item.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Current Rank Tier Progress */}
              {celebration.summarySnapshot?.points && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                    <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                      <GamificationIcon
                        name={celebration.summarySnapshot.points.tier?.icon_name}
                        className="w-4 h-4 text-japan-red"
                      />
                      {celebration.summarySnapshot.points.tier?.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {celebration.summarySnapshot.points.total_points?.toLocaleString()} pts
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-japan-red to-theme-ink transition-all duration-500"
                      style={{ width: `${celebration.summarySnapshot.points.tier_progress_pct || 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    <span>
                      {celebration.summarySnapshot.ranks?.weekly_rank
                        ? `Weekly #${celebration.summarySnapshot.ranks.weekly_rank}`
                        : 'Weekly Unranked'}
                      {' / '}
                      {celebration.summarySnapshot.ranks?.global_rank
                        ? `Global #${celebration.summarySnapshot.ranks.global_rank}`
                        : 'Global Unranked'}
                    </span>
                    {celebration.summarySnapshot.points.next_tier && (
                      <span>
                        {celebration.summarySnapshot.points.points_to_next_tier} pts to{' '}
                        {celebration.summarySnapshot.points.next_tier.name}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-2">
                {celebration.mode === 'top_rank' && (
                  <button
                    type="button"
                    onClick={handleShareCelebration}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-white text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    {shareCopied ? 'Copied to Clipboard' : 'Share Rank'}
                  </button>
                )}

                {celebration.summarySnapshot?.next_recommended?.href ? (
                  <Link
                    href={celebration.summarySnapshot.next_recommended.href}
                    onClick={closeCelebration}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold shadow-md shadow-red-500/20 transition-colors"
                  >
                    <span>Next: {celebration.summarySnapshot.next_recommended.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={closeCelebration}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-japan-red hover:bg-red-700 text-white text-xs font-extrabold shadow-md shadow-red-500/20 transition-colors cursor-pointer"
                  >
                    <span>Keep Learning</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Full Study Quests & Achievements Drawer (Desktop Side Drawer / Mobile Bottom Sheet) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-slate-950/55 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[88vh] sm:max-h-full rounded-t-3xl sm:rounded-none sm:rounded-l-3xl bg-white dark:bg-[#0b1120] border-t sm:border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-6 sm:slide-in-from-right-6 duration-200"
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-japan-red/10 text-japan-red flex items-center justify-center">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">Study Quests &amp; Rewards</h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Complete tasks to earn points &amp; climb the leaderboard
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close quest drawer"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5 pb-10 sm:pb-6">
              {!user ? (
                <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
                  <Trophy className="w-10 h-10 mx-auto text-japan-red" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Sign In to Track Points &amp; Ranks
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Earn study points from guided tasks, lessons, and mock tests to unlock achievements and reach Top 50.
                  </p>
                  <Link
                    href="/accounts/login"
                    onClick={() => setDrawerOpen(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-japan-red text-white text-xs font-extrabold"
                  >
                    Sign In Now <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : !summary ? (
                <div className="py-12 flex items-center justify-center text-slate-400 gap-2 text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading your study progress...
                </div>
              ) : (
                <>
                  {/* Rank & Points Overview Card */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-[#152538] to-theme-ink text-white shadow-lg">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                          <GamificationIcon name={summary.points.tier?.icon_name} className="w-6 h-6 text-amber-300" />
                        </div>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-teal-200">
                            Current Study Tier
                          </div>
                          <div className="text-base font-black leading-tight">{summary.points.tier?.name}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-black tabular-nums">
                          {summary.points.total_points?.toLocaleString()}
                        </div>
                        <div className="text-[10px] font-semibold text-teal-200 uppercase">Total Pts</div>
                      </div>
                    </div>

                    <div className="mt-3 h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-300"
                        style={{ width: `${summary.points.tier_progress_pct || 0}%` }}
                      />
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-white/10">
                        <div className="text-[10px] text-teal-100 font-semibold">Weekly Rank</div>
                        <div className="text-sm font-black">
                          {summary.ranks?.weekly_rank ? `#${summary.ranks.weekly_rank}` : '—'}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white/10">
                        <div className="text-[10px] text-teal-100 font-semibold">Global Rank</div>
                        <div className="text-sm font-black">
                          {summary.ranks?.global_rank ? `#${summary.ranks.global_rank}` : '—'}
                        </div>
                      </div>
                      <div className="p-2 rounded-xl bg-white/10">
                        <div className="text-[10px] text-teal-100 font-semibold flex items-center justify-center gap-1">
                          <Flame className="w-3 h-3 text-amber-300" /> Streak
                        </div>
                        <div className="text-sm font-black">{summary.points.study_streak || 0}d</div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] text-teal-100">
                      <span className="flex items-center gap-1">
                        <Shield className="w-3.5 h-3.5 text-teal-200" />
                        {summary.points.streak_freezes || 0} Streak Freeze available
                      </span>
                      <Link
                        href="/leaderboard?tab=weekly"
                        onClick={() => setDrawerOpen(false)}
                        className="font-extrabold text-amber-300 hover:underline inline-flex items-center gap-0.5"
                      >
                        Leaderboard <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Rule of 3: Daily Quests */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-japan-red" /> Today&apos;s Quests
                      </h3>
                      <span className="text-[11px] font-bold text-slate-500">
                        {summary.daily_progress?.completed}/{summary.daily_progress?.total} Claimed
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(summary.daily_quests || []).map((q) => (
                        <div
                          key={q.key}
                          className={`p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                            q.claimed
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/50'
                              : q.can_claim
                                ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-600/50'
                                : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              q.claimed
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {q.claimed ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              <GamificationIcon name={q.icon_name} className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{q.title}</p>
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 shrink-0">
                                +{q.points} pts
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                              {q.description}
                            </p>
                          </div>
                          {q.claimed ? (
                            <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 shrink-0">
                              <Check className="w-3.5 h-3.5" /> Done
                            </span>
                          ) : q.can_claim ? (
                            <button
                              type="button"
                              disabled={claimingKey === q.key}
                              onClick={() => claimQuest(q.key)}
                              className="px-3 py-1.5 rounded-xl bg-japan-red hover:bg-red-700 text-white text-[11px] font-black shadow-xs cursor-pointer shrink-0 disabled:opacity-60"
                            >
                              {claimingKey === q.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Claim'}
                            </button>
                          ) : (
                            <Link
                              href={q.href || '/tests'}
                              onClick={() => setDrawerOpen(false)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:border-japan-red hover:text-japan-red transition-colors shrink-0"
                            >
                              Go
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 5-Step Guided Starter Journey */}
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-theme-ink" /> Starter Learning Path
                      </h3>
                      <span className="text-[11px] font-bold text-slate-500">
                        {summary.starter_progress?.completed}/{summary.starter_progress?.total} Steps
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(summary.starter_quests || []).map((q) => (
                        <div
                          key={q.key}
                          className={`p-3 rounded-2xl border flex items-center gap-3 ${
                            q.claimed
                              ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 opacity-85'
                              : q.can_claim
                                ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-600/50'
                                : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                              q.claimed
                                ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400'
                                : 'bg-theme-ink/10 text-theme-ink dark:text-theme-coral'
                            }`}
                          >
                            {q.claimed ? <Check className="w-4 h-4" /> : q.step}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{q.title}</p>
                              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-theme-ink dark:text-theme-coral shrink-0">
                                +{q.points}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                              {q.description}
                            </p>
                          </div>
                          {q.claimed ? (
                            <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                          ) : q.can_claim ? (
                            <button
                              type="button"
                              disabled={claimingKey === q.key}
                              onClick={() => claimQuest(q.key)}
                              className="px-3 py-1.5 rounded-xl bg-japan-red hover:bg-red-700 text-white text-[11px] font-black cursor-pointer shrink-0 disabled:opacity-60"
                            >
                              {claimingKey === q.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Claim'}
                            </button>
                          ) : (
                            <Link
                              href={q.href}
                              onClick={() => setDrawerOpen(false)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold hover:border-theme-ink hover:text-theme-ink transition-colors shrink-0"
                            >
                              Start
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Unlocked Achievements */}
                  {(summary.achievements || []).length > 0 && (
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2.5">
                        <Award className="w-4 h-4 text-amber-500" /> Unlocked Achievements ({summary.achievements.length})
                      </h3>
                      <div className="grid grid-cols-1 gap-2">
                        {summary.achievements.slice(0, 8).map((ach) => (
                          <div
                            key={ach.id}
                            className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5"
                          >
                            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                              <GamificationIcon name={ach.icon_name} className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{ach.title}</p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{ach.description}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 4. Post-Exam Return Check-In & Hall of Fame Graduation Modal */}
      {postExamModalOpen && user && summary && !celebration && (
        <PostExamCheckinModal
          user={user}
          summary={summary}
          onClose={() => setPostExamModalOpen(false)}
          onCompleted={(nextSummary) => {
            if (nextSummary) setSummary(nextSummary);
          }}
        />
      )}
    </GamificationContext.Provider>
  );
}
