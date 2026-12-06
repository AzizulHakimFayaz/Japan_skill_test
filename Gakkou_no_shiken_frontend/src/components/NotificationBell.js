'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  getNotices,
  downloadNoticePdf,
  getLiveExamNotifications,
  markLiveExamNotificationsRead,
} from '@/lib/api';
import { useAuth } from './AuthContext';
import { useGamification } from './GamificationContext';
import {
  Bell,
  Crown,
  FileText,
  AlertTriangle,
  FileDown,
  Sparkles,
  ExternalLink,
  ChevronRight,
  CheckCheck,
  Pin,
  Trophy,
  X,
  Calendar,
  Layers,
  ArrowRight,
  Radio,
} from 'lucide-react';

export default function NotificationBell({ align = 'right', compact = false }) {
  const { isAuthenticated } = useAuth();
  const { broadcasts = [] } = useGamification();
  const [isOpen, setIsOpen] = useState(false);
  const [notices, setNotices] = useState([]);
  const [liveNotifs, setLiveNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [readIds, setReadIds] = useState([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const dropdownRef = useRef(null);
  const alertedBrowserIdsRef = useRef(new Set());

  // Load read IDs from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('gakkou_read_notices');
      if (stored) {
        setReadIds(JSON.parse(stored));
      }
      const storedB = localStorage.getItem('gakkou_read_rank_broadcasts');
      if (storedB) {
        setReadBroadcastIds(JSON.parse(storedB));
      }
    } catch {
      // Ignore
    }
  }, []);

  // Fetch recent notices
  const fetchNotices = () => {
    setLoading(true);
    getNotices({ limit: 10 })
      .then((data) => {
        if (data && data.notices) {
          setNotices(data.notices);
        }
      })
      .catch((err) => {
        console.error('Error loading notices in bell:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchNotices();
    // Auto-refresh every 2 minutes
    const interval = setInterval(fetchNotices, 120000);
    return () => clearInterval(interval);
  }, []);

  // Poll Daily Live Exam notifications (registration & 10-min pre-exam alerts) every 60s
  useEffect(() => {
    if (!isAuthenticated) {
      setLiveNotifs([]);
      return;
    }
    let active = true;
    const pollLiveNotifs = () => {
      getLiveExamNotifications()
        .then((data) => {
          if (!active || !data?.notifications) return;
          setLiveNotifs(data.notifications);
          // Trigger browser notification for fresh 10-min / live_now alerts when permitted
          if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
            data.notifications.forEach((n) => {
              if (!n.is_read && (n.kind === 'reminder_10min' || n.kind === 'live_now') && !alertedBrowserIdsRef.current.has(n.id)) {
                alertedBrowserIdsRef.current.add(n.id);
                try {
                  new window.Notification(n.title, { body: n.message });
                } catch {}
              }
            });
          }
        })
        .catch(() => {});
    };
    pollLiveNotifs();
    const timer = setInterval(pollLiveNotifs, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isAuthenticated]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const markAsRead = (id) => {
    if (!readIds.includes(id)) {
      const updated = [...readIds, id];
      setReadIds(updated);
      try {
        localStorage.setItem('gakkou_read_notices', JSON.stringify(updated));
      } catch {
        // Ignore
      }
    }
  };

  const markBroadcastAsRead = (id) => {
    if (!readBroadcastIds.includes(id)) {
      const updated = [...readBroadcastIds, id];
      setReadBroadcastIds(updated);
      try {
        localStorage.setItem('gakkou_read_rank_broadcasts', JSON.stringify(updated));
      } catch {
        // Ignore
      }
    }
  };

  const markLiveNotifRead = (id) => {
    setLiveNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    markLiveExamNotificationsRead(id).catch(() => {});
  };

  const markAllAsRead = () => {
    const allIds = notices.map((n) => n.id);
    const allBIds = broadcasts.map((b) => b.id);
    setReadIds(allIds);
    setReadBroadcastIds(allBIds);
    if (liveNotifs.some((n) => !n.is_read)) {
      setLiveNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
      markLiveExamNotificationsRead().catch(() => {});
    }
    try {
      localStorage.setItem('gakkou_read_notices', JSON.stringify(allIds));
      localStorage.setItem('gakkou_read_rank_broadcasts', JSON.stringify(allBIds));
    } catch {
      // Ignore
    }
  };

  const handleDownloadPdf = async (e, notice) => {
    e.preventDefault();
    e.stopPropagation();
    markAsRead(notice.id);
    try {
      if (notice.pdf_file_url) {
        window.open(notice.pdf_file_url, '_blank');
        downloadNoticePdf(notice.id).catch(() => {});
      }
    } catch (err) {
      console.error('Download error:', err);
    }
  };

  const unreadBroadcastCount = broadcasts.filter((b) => !readBroadcastIds.includes(b.id)).length;
  const unreadLiveCount = liveNotifs.filter((n) => !n.is_read).length;
  const unreadCount = notices.filter((n) => !readIds.includes(n.id)).length + unreadBroadcastCount + unreadLiveCount;

  const filteredNotices = notices.filter((n) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'material') return n.notice_type === 'material';
    if (activeTab === 'alerts') return n.notice_type === 'exam_alert';
    if (activeTab === 'ranks') return false;
    return true;
  });

  const getTypeIcon = (type) => {
    switch (type) {
      case 'material':
        return <FileDown className="w-3.5 h-3.5 text-blue-500" />;
      case 'exam_alert':
        return <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />;
      case 'update':
        return <Sparkles className="w-3.5 h-3.5 text-emerald-500" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-amber-500" />;
    }
  };

  const getTypeBadgeClass = (type) => {
    switch (type) {
      case 'material':
        return 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800';
      case 'exam_alert':
        return 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800';
      case 'update':
        return 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications and Notices"
        className={`relative ${
          compact ? 'p-1.5 rounded-xl' : 'p-2 rounded-xl'
        } border transition-all duration-200 flex items-center justify-center cursor-pointer ${
          isOpen
            ? 'bg-rose-50 dark:bg-rose-950/40 border-japan-red/40 text-japan-red shadow-xs'
            : 'bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200'
        }`}
      >
        <Bell className={`${compact ? 'w-4 h-4' : 'w-4 h-4 sm:w-4.5 sm:h-4.5'} transition-transform group-hover:rotate-12`} />

        {/* Unread Badge Counter */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[1.125rem] h-[1.125rem] px-1 bg-japan-red text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-md shadow-red-500/30 border-2 border-white dark:border-slate-900 animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown Drawer */}
      {isOpen && (
        <div className={`absolute ${align === 'left' ? 'left-0' : 'right-0'} mt-2 w-[calc(100vw-1.5rem)] sm:w-[26rem] max-w-[28rem] bg-white dark:bg-[#0c1222] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl z-50 overflow-hidden font-sans animate-in fade-in slide-in-from-top-2 duration-150`}>
          {/* Header Bar */}
          <div className="p-3.5 sm:p-4 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-japan-red">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tracking-tight">
                  Notices &amp; Materials
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                  {unreadCount > 0 ? `${unreadCount} unread update(s)` : 'All caught up!'}
                </p>
              </div>
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllAsRead}
                className="text-[11px] font-bold text-slate-600 dark:text-slate-400 hover:text-japan-red dark:hover:text-japan-red flex items-center gap-1 transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark read</span>
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="px-3 py-2 bg-white dark:bg-[#0c1222] border-b border-slate-100 dark:border-slate-800/60 flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              All ({notices.length + broadcasts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ranks')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                activeTab === 'ranks'
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50'
              }`}
            >
              <Trophy className="w-3 h-3" />
              <span>Top 10 ({broadcasts.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('material')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                activeTab === 'material'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50'
              }`}
            >
              <FileDown className="w-3 h-3" />
              <span>PDF Materials</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                activeTab === 'alerts'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/50'
              }`}
            >
              <AlertTriangle className="w-3 h-3" />
              <span>Exam Alerts</span>
            </button>
          </div>

          {/* Notices & Top-10 Rank Broadcasts Scrollable List */}
          <div className="max-h-[22rem] sm:max-h-[26rem] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 custom-scrollbar">
            {/* Daily Live Exam Notifications (Registration + 10-Min Pre-Exam Alerts) */}
            {(activeTab === 'all' || activeTab === 'alerts') && liveNotifs.length > 0 && (
              <>
                {liveNotifs.slice(0, 5).map((ln) => (
                  <Link
                    key={`live-n-${ln.id}`}
                    href={ln.action_url || '/live-exam'}
                    onClick={() => {
                      markLiveNotifRead(ln.id);
                      setIsOpen(false);
                    }}
                    className={`p-3.5 sm:p-4 hover:bg-theme-wash dark:hover:bg-slate-800/60 transition-colors flex items-start gap-3 relative ${
                      !ln.is_read ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''
                    }`}
                  >
                    {!ln.is_read && (
                      <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-japan-red" />
                    )}
                    <div className="w-9 h-9 rounded-xl bg-japan-red text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Radio className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1 pr-3">
                      <div className="text-xs font-black text-slate-900 dark:text-white leading-snug">
                        {ln.title}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                        {ln.message}
                      </p>
                    </div>
                  </Link>
                ))}
              </>
            )}

            {/* Top-10 Leaderboard Broadcasts (shown on 'ranks' tab and at top of 'all' tab) */}
            {(activeTab === 'ranks' || activeTab === 'all') && broadcasts.length > 0 && (
              <>
                {(activeTab === 'ranks' ? broadcasts : broadcasts.slice(0, 3)).map((b) => {
                  const isBUnread = !readBroadcastIds.includes(b.id);
                  return (
                    <Link
                      key={`rank-b-${b.id}`}
                      href={b.action_url || (b.board_type === 'weekly' ? '/leaderboard?tab=weekly' : '/leaderboard')}
                      onClick={() => {
                        markBroadcastAsRead(b.id);
                        setIsOpen(false);
                      }}
                      className={`p-3.5 sm:p-4 hover:bg-amber-50/50 dark:hover:bg-amber-950/20 transition-colors flex items-start gap-3 relative ${
                        isBUnread ? 'bg-amber-50/40 dark:bg-amber-950/15' : ''
                      }`}
                    >
                      {isBUnread && (
                        <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-amber-500"></span>
                      )}
                      <div className="relative w-10 h-10 shrink-0">
                        {b.avatar_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={b.avatar_url}
                            alt={b.full_name || b.username}
                            className="w-10 h-10 rounded-full object-cover border-2 border-amber-300 dark:border-amber-500/60 shadow-xs"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-800 to-theme-ink text-white text-xs font-black flex items-center justify-center border-2 border-amber-300 dark:border-amber-500/60">
                            {(b.full_name || b.username || 'U').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-amber-500 text-white border-2 border-white dark:border-[#0c1222] flex items-center justify-center shadow-xs">
                          {b.rank_position === 1 ? <Crown className="w-2.5 h-2.5" /> : <Trophy className="w-2.5 h-2.5" />}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1 pr-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-black text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                            Top 10 {b.board_type === 'weekly' ? 'Weekly' : 'Global'}
                          </span>
                          <span className="text-[10px] font-bold text-slate-500">
                            Rank #{b.rank_position} &middot; {b.points_snapshot?.toLocaleString()} pts
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-snug mt-1">
                          {b.title}
                        </h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {b.message}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </>
            )}

            {activeTab === 'ranks' ? (
              broadcasts.length === 0 ? (
                <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs">
                  <Trophy className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="font-bold text-slate-600 dark:text-slate-400">No Top 10 announcements yet</p>
                  <p className="text-[11px] mt-0.5">When any student enters Top 10 Weekly or Global, every user is notified here.</p>
                </div>
              ) : null
            ) : loading ? (
              <div className="p-8 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-japan-red border-t-transparent rounded-full animate-spin"></div>
                <span>Checking latest notices...</span>
              </div>
            ) : filteredNotices.length === 0 ? (
              <div className="p-8 text-center text-slate-400 dark:text-slate-500 text-xs">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="font-bold text-slate-600 dark:text-slate-400">No notices in this category</p>
                <p className="text-[11px] mt-0.5">Check back later for new study guides and exam updates.</p>
              </div>
            ) : (
              filteredNotices.map((notice) => {
                const isUnread = !readIds.includes(notice.id);

                return (
                  <div
                    key={notice.id}
                    onClick={() => markAsRead(notice.id)}
                    className={`p-3.5 sm:p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col gap-2 relative ${
                      isUnread ? 'bg-rose-50/30 dark:bg-rose-950/10' : ''
                    }`}
                  >
                    {/* Unread Indicator Dot */}
                    {isUnread && (
                      <span className="absolute top-4 right-4 w-2 h-2 rounded-full bg-japan-red"></span>
                    )}

                    {/* Top Meta Row */}
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px] sm:text-[11px]">
                      {notice.is_pinned && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold border border-amber-200 dark:border-amber-800/60">
                          <Pin className="w-2.5 h-2.5 fill-current" />
                          <span>Pinned</span>
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-bold border text-[10px] ${getTypeBadgeClass(
                          notice.notice_type
                        )}`}
                      >
                        {getTypeIcon(notice.notice_type)}
                        <span>{notice.notice_type_display}</span>
                      </span>

                      <span className="text-slate-400 dark:text-slate-500 font-mono">
                        {notice.time_ago || notice.created_at_formatted}
                      </span>
                    </div>

                    {/* Image Thumbnail Banner (Clean Framing) */}
                    {notice.image_url && (
                      <div className="rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 h-28 w-full bg-slate-50 dark:bg-slate-950 p-2 flex items-center justify-center">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={notice.image_url}
                          alt={notice.title}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                    )}

                    {/* Title & Summary */}
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white leading-snug">
                        {notice.title}
                      </h4>
                      {notice.summary && (
                        <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed line-clamp-2">
                          {notice.summary}
                        </p>
                      )}
                    </div>

                    {/* Actions Row */}
                    <div className="flex items-center justify-between gap-2 mt-1 pt-1.5 border-t border-slate-100 dark:border-slate-800/50">
                      {/* PDF Material Download Button */}
                      {notice.pdf_file_url ? (
                        <button
                          type="button"
                          onClick={(e) => handleDownloadPdf(e, notice)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/80 text-blue-600 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-black transition-all cursor-pointer active:scale-95 shadow-2xs"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          <span>Download {notice.file_size_text || 'PDF'}</span>
                        </button>
                      ) : (
                        <div />
                      )}


                      {/* View Link / Related Test Link */}
                      {notice.related_test ? (
                        <Link
                          href={`/test/${notice.related_test}`}
                          onClick={() => {
                            markAsRead(notice.id);
                            setIsOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-japan-red hover:text-japan-redhover transition-colors"
                        >
                          <span>Take Mock Test</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      ) : notice.action_url ? (
                        <Link
                          href={notice.action_url}
                          onClick={() => {
                            markAsRead(notice.id);
                            setIsOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-japan-red transition-colors"
                        >
                          <span>{notice.action_button_text || 'Open'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      ) : (
                        <Link
                          href={`/notices#notice-${notice.id}`}
                          onClick={() => {
                            markAsRead(notice.id);
                            setIsOpen(false);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          <span>Read full notice</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer View All Link */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200/80 dark:border-slate-800/80 text-center">
            <Link
              href="/notices"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-black dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold transition-all shadow-xs"
            >
              <span>View Notice Board &amp; Study Materials</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
