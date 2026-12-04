'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { getHeroBanners, getNotices } from '@/lib/api';
import { useAuth } from './AuthContext';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  Calendar,
  LayoutDashboard,
  Sparkles,
  UserPlus,
  Bell,
  BookMarked,
  Trophy,
  Building2,
  CheckCircle2,
} from 'lucide-react';

const DEFAULT_SLIDES = [
  {
    id: 'cbt-simulator',
    title: 'JFT-Basic & SSW CBT Mock Exams',
    subtitle:
      'Practice with authentic Prometric CBT timers, native Japanese listening audio, and instant 250-point CEFR score reports.',
    badge_text: 'CBT EXAM SIMULATOR',
    image_display: '/img/hero_professional_cbt.jpg',
    mobile_image_display: '/img/hero_professional_cbt.jpg',
    primary_btn_text: 'Start JFT-Basic',
    primary_btn_url: '/jft-basic',
  },
  {
    id: 'game-zone',
    title: 'Play & Master Japanese in Game Zone',
    subtitle:
      'Interactive arcade games with sound effects — Kanji Hunter, Word Match, Listen & Catch, and 3 Lives challenge.',
    badge_text: 'JAPANESE ARCADE',
    image_display: '/img/game_banner.jpg',
    mobile_image_display: '/img/game_banner.jpg',
    primary_btn_text: 'Play Games Now',
    primary_btn_url: '/game-zone',
  },
  {
    id: 'lessons-hub',
    title: 'Structured JLPT N5 & N4 Lessons',
    subtitle:
      'Master vocabulary, grammar, and Kanji with 7-language explanations and interactive flashcards.',
    badge_text: 'CURRICULUM & LESSONS',
    image_display: '/img/hero_anime_student.jpg',
    mobile_image_display: '/img/hero_anime_student.jpg',
    primary_btn_text: 'Start Lessons',
    primary_btn_url: '/lessons',
  },
  {
    id: 'jac-books',
    title: '26 Official JAC Textbooks & Audio',
    subtitle:
      'Read all 26 official JAC textbooks across 15 languages with synchronized cloud PDF and native audio player.',
    badge_text: 'PDF BOOKS & AUDIO',
    image_display: '/img/japanese_night_street.jpg',
    mobile_image_display: '/img/japanese_night_street.jpg',
    primary_btn_text: 'Read Textbooks',
    primary_btn_url: '/books',
  },
];

function stripLeadingEmoji(text) {
  if (!text) return '';
  return String(text)
    .replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+/gu, '')
    .trim();
}

function computeCountdown(isoDate) {
  if (!isoDate) return null;
  const parts = String(isoDate).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const formatted = target.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return { diffDays, formatted };
}

function formatShortDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export default function HeroBannerCarousel() {
  const { user, isAuthenticated } = useAuth();
  const [slides, setSlides] = useState(DEFAULT_SLIDES);
  const [notices, setNotices] = useState([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const slideIntervalRef = useRef(null);
  const heroSectionRef = useRef(null);
  const backdropRef = useRef(null);
  const cursorGlowRef = useRef(null);
  const glowTargetRef = useRef({ x: 0, y: 0, active: false });

  // Silky 60fps spring-eased cursor-following ambient glow (Desktop fine-pointer only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = null;
    let curX = 0;
    let curY = 0;
    let initialized = false;

    const tick = () => {
      const box = backdropRef.current || heroSectionRef.current;
      const glow = cursorGlowRef.current;
      if (box && glow) {
        const rect = box.getBoundingClientRect();
        if (!initialized && rect.width > 0) {
          curX = rect.width * 0.72;
          curY = rect.height * 0.35;
          glowTargetRef.current.x = curX;
          glowTargetRef.current.y = curY;
          initialized = true;
        }
        const tx = glowTargetRef.current.active ? glowTargetRef.current.x : rect.width * 0.72;
        const ty = glowTargetRef.current.active ? glowTargetRef.current.y : rect.height * 0.35;
        curX += (tx - curX) * 0.085;
        curY += (ty - curY) * 0.085;
        glow.style.transform = `translate3d(${curX - 280}px, ${curY - 280}px, 0)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleHeroMouseMove = (e) => {
    const box = backdropRef.current || heroSectionRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    glowTargetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    };
  };

  const handleHeroMouseLeave = () => {
    setIsHovered(false);
    glowTargetRef.current.active = false;
  };

  // Touch swipe support for mobile
  const touchStartXRef = useRef(0);
  const touchEndXRef = useRef(0);

  // Fetch dynamic banners & latest official notices
  useEffect(() => {
    let isMounted = true;
    getHeroBanners()
      .then((data) => {
        if (isMounted && Array.isArray(data) && data.length > 0) {
          const formatted = data.map((b, idx) => ({
            id: b.id || `banner-${idx}`,
            title: b.title || 'Practice Japanese CBT Exams',
            subtitle: b.subtitle || '',
            badge_text: stripLeadingEmoji(b.badge_text) || 'FEATURED',
            image_display: b.image_display || b.image_url || '/img/game_banner.jpg',
            mobile_image_display:
              b.mobile_image_display || b.mobile_image_url || b.image_display || '/img/game_banner.jpg',
            primary_btn_text: b.primary_btn_text || 'Explore Now',
            primary_btn_url: b.primary_btn_url || '/jft-basic',
          }));
          setSlides(formatted);
        }
      })
      .catch(() => {});

    getNotices()
      .then((data) => {
        if (!isMounted) return;
        const list = Array.isArray(data) ? data : data?.results || data?.notices || [];
        setNotices(list.slice(0, 3));
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const totalSlides = slides.length;
  const nextSlide = () => setCurrentSlide((prev) => (prev + 1) % totalSlides);
  const prevSlide = () => setCurrentSlide((prev) => (prev - 1 + totalSlides) % totalSlides);

  useEffect(() => {
    if (isHovered || totalSlides <= 1) {
      if (slideIntervalRef.current) clearInterval(slideIntervalRef.current);
      return;
    }
    slideIntervalRef.current = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 6000);
    return () => {
      if (slideIntervalRef.current) clearInterval(slideIntervalRef.current);
    };
  }, [isHovered, currentSlide, totalSlides]);

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchEndXRef.current = e.touches[0].clientX;
  };
  const handleTouchMove = (e) => {
    touchEndXRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = () => {
    const diff = touchStartXRef.current - touchEndXRef.current;
    if (Math.abs(diff) > 40) {
      if (diff > 0) nextSlide();
      else prevSlide();
    }
  };

  // Role & Personalized State
  const ownedSchool = user?.owned_partner_school;
  const isSensei = Boolean(isAuthenticated && ownedSchool?.slug);
  const displayName = user?.first_name?.trim() || user?.username || 'Candidate';
  const avatarUrl = (isSensei && ownedSchool?.logo_url) || user?.profile?.avatar_url || null;
  const targetExamDisplay = user?.profile?.target_exam_display || 'JFT-Basic (A2 Standard)';
  const countdown = useMemo(
    () => computeCountdown(user?.profile?.planned_exam_date),
    [user?.profile?.planned_exam_date]
  );

  const latestNotice = notices[0] || null;

  // Reusable circular avatar on the RIGHT side
  const renderRoundAvatar = (sizeClass = 'w-28 h-28 text-3xl') => (
    <Link
      href={isSensei ? `/partner/${encodeURIComponent(ownedSchool.slug)}?tab=profile` : '/student-portal?tab=profile'}
      title="View profile"
      className={`${sizeClass} rounded-full ring-2 ring-theme-border dark:ring-slate-700 bg-gradient-to-tr from-theme-ink to-theme-ink text-white font-black flex items-center justify-center overflow-hidden shrink-0 shadow-md hover:scale-105 transition-transform`}
    >
      {avatarUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={avatarUrl}
          alt={displayName}
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ) : (
        displayName.slice(0, 1).toUpperCase()
      )}
    </Link>
  );

  return (
    <section
      ref={heroSectionRef}
      aria-label="Hero Showcase and Live Updates"
      className="relative space-y-3 lg:space-y-0 lg:pt-10 xl:pt-12 lg:pb-10 xl:pb-12"
      onMouseEnter={() => setIsHovered(true)}
      onMouseMove={handleHeroMouseMove}
      onMouseLeave={handleHeroMouseLeave}
    >
      {/* =====================================================================
          DESKTOP-ONLY JAPANESE EDITORIAL ARCHITECTURAL CANVAS (Ma + Print Grid)
         ===================================================================== */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-screen overflow-hidden z-0 bg-gradient-to-b from-white via-theme-wash/80 to-white/40 dark:from-[#060a14] dark:via-[#0a1120] dark:to-[#060913] border-b border-theme-border/80 dark:border-slate-800/80 transition-colors duration-500"
      >
        {/* Fine 1px Japanese Print Grid Lines (Theme-Adaptive) */}
        <div
          className="absolute inset-0 opacity-[0.45] dark:opacity-[0.22]"
          style={{
            backgroundImage:
              'linear-gradient(to right, var(--gns-grid-line) 1px, transparent 1px), linear-gradient(to bottom, var(--gns-grid-line) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        {/* Theme-Adaptive Cursor-Following Ambient Spotlight */}
        <div
          ref={cursorGlowRef}
          className="absolute top-0 left-0 w-[560px] h-[560px] rounded-full blur-3xl will-change-transform transition-colors duration-500"
          style={{
            background:
              'radial-gradient(circle, var(--gns-glow-primary) 0%, var(--gns-glow-secondary) 42%, transparent 72%)',
          }}
        />

        {/* Authentic Japanese Tateyoko Vertical Kanji Editorial Rail (Right Margin) */}
        <div
          className="hidden 2xl:flex absolute right-6 top-1/2 -translate-y-1/2 items-center gap-2 text-[11px] font-bold tracking-[0.4em] text-slate-400/70 dark:text-slate-600/80 select-none"
          style={{ writingMode: 'vertical-rl' }}
        >
          <span>学校の試験</span>
          <span className="h-8 w-px bg-theme-border dark:bg-slate-800 my-1" />
          <span className="text-japan-red/60">実戦模擬試験</span>
        </div>
      </div>

      {/* =====================================================================
          TWO-COLUMN JAPANESE EDITORIAL + PRODUCT STAGE (Desktop • Mobile Unchanged)
         ===================================================================== */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 xl:gap-12 items-center">
        {/* -------------------------------------------------------------------
            LEFT COLUMN (Desktop-Only Editorial Typography & Dual CTA)
           ------------------------------------------------------------------- */}
        <div className="hidden lg:flex lg:col-span-6 flex-col justify-center space-y-6 pr-2 xl:pr-4">
          {/* Print-Editorial Index Metadata Line */}
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-theme-ink dark:text-theme-coral">
              <span className="w-2 h-2 rounded-full bg-japan-red animate-pulse" />
              <span>01 / PROMETRIC CBT SIMULATOR</span>
            </span>
            <span className="h-px w-8 bg-theme-border dark:bg-slate-700" />
            <span className="text-[11px] font-bold tracking-wider text-slate-500 dark:text-slate-400">
              実戦さながらの模擬試験
            </span>
          </div>

          {/* Outcome-Driven Sculpted Headline */}
          <div className="space-y-4">
            <h1 className="text-[40px] xl:text-[48px] 2xl:text-[54px] font-black tracking-[-0.03em] text-slate-950 dark:text-white leading-[1.06]">
              Pass Japan&apos;s CBT Exam
              <br />
              With Real Test-Day{' '}
              <span className="text-japan-red">Confidence.</span>
            </h1>
            <p className="text-[15px] xl:text-base text-slate-600 dark:text-slate-300 font-medium leading-[1.65] max-w-xl">
              Experience the exact Prometric CBT environment for JFT-Basic, JLPT (N5–N1), and SSW
              skill exams — with timed sections, native Japanese listening audio, and instant
              250-point CEFR scorecards.
            </p>
          </div>

          {/* Primary Action Zone (Single Solid CTA + Calm Secondary CTA + Micro-Trust) */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/jft-basic"
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-japan-red hover:bg-japan-redhover text-white font-extrabold text-sm shadow-lg shadow-japan-red/20 active:scale-[0.98] transition-all"
              >
                <span>Start Free CBT Mock Test</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </Link>
              <Link
                href="/jlpt"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white dark:bg-slate-900 hover:bg-theme-surface/70 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-theme-border dark:border-slate-700 font-extrabold text-sm transition-all"
              >
                <span>3-Min JLPT Level Check</span>
                <ArrowRight className="w-4 h-4 text-theme-ink dark:text-theme-coral shrink-0" />
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                <span>100% Free — no card needed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                <span>7-Language explanations</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                <span>Instant 250-pt CEFR report</span>
              </span>
            </div>
          </div>

          {/* Hairline-Divided Publication Stats Strip (Japanese Editorial Rhythm) */}
          <div className="pt-5 border-t border-theme-border/90 dark:border-slate-800 grid grid-cols-4 divide-x divide-theme-border/80 dark:divide-slate-800 max-w-xl">
            <div className="pr-3">
              <div className="text-xl xl:text-2xl font-black text-slate-950 dark:text-white tracking-tight leading-none">
                32,800+
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                Curated Questions
              </div>
            </div>
            <div className="px-3">
              <div className="text-xl xl:text-2xl font-black text-slate-950 dark:text-white tracking-tight leading-none">
                1,935
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                Mock Test Sets
              </div>
            </div>
            <div className="px-3">
              <div className="text-xl xl:text-2xl font-black text-japan-red tracking-tight leading-none">
                7 Langs
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                Study Guides
              </div>
            </div>
            <div className="pl-3">
              <div className="text-xl xl:text-2xl font-black text-theme-ink dark:text-theme-coral tracking-tight leading-none">
                A1 – N1
              </div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1.5">
                Full CEFR Scale
              </div>
            </div>
          </div>
        </div>

        {/* -------------------------------------------------------------------
            RIGHT COLUMN: ONE UNIFIED ARCHITECTURAL STAGE FRAME (Desktop)
            Contains: Clean Window Header + Banner Carousel + Docked Account/Notice Bar
           ------------------------------------------------------------------- */}
        <div className="lg:col-span-6">
          <div className="lg:rounded-[28px] lg:bg-white lg:dark:bg-[#0d1424] lg:border lg:border-theme-border lg:dark:border-slate-800 lg:p-3 lg:shadow-[0_20px_60px_-20px_rgba(15,23,42,0.12)] lg:dark:shadow-[0_20px_60px_-20px_rgba(0,0,0,0.65)] lg:space-y-3">
            {/* Desktop Unified Window Chrome Header */}
            <div className="hidden lg:flex items-center justify-between px-2 pt-0.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                </div>
                <span className="text-[11px] font-mono font-bold text-slate-400 dark:text-slate-500 ml-1">
                  gakkounoshiken.site · CBT 2026
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-theme-surface dark:bg-slate-800/90 border border-theme-border dark:border-slate-700 text-[10px] font-extrabold text-theme-ink dark:text-theme-coral">
                <span className="w-1.5 h-1.5 rounded-full bg-japan-red animate-pulse" />
                <span>Prometric Engine Live</span>
              </span>
            </div>

            {/* Top: Cleanly Framed Interactive Banner Carousel */}
            <div
              className="flex relative overflow-hidden rounded-2xl bg-[#090d16] text-white shadow-md border border-slate-800/80 group select-none flex-col justify-between"
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {/* Slide Canvas */}
              <div className="relative flex-1 min-h-[172px] sm:min-h-[250px] lg:min-h-[268px] xl:min-h-[285px] overflow-hidden">
            {slides.map((slide, idx) => {
              const isActive = idx === currentSlide;
              return (
                <div
                  key={slide.id || idx}
                  className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                  }`}
                >
                  {/* Artwork */}
                  <div
                    className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-1000 group-hover:scale-[1.02]"
                    style={{
                      backgroundImage: `url('${slide.image_display}')`,
                    }}
                  />
                  {/* Single clean directional scrim so artwork breathes on the right */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#070b14]/92 via-[#070b14]/65 to-[#070b14]/15" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#070b14]/90 via-transparent to-[#070b14]/25" />

                  {/* Single Clean Left Overlay (Headline + 1 Primary CTA) */}
                  <div className="relative z-10 h-full p-4 sm:p-6 lg:p-7 flex flex-col justify-between">
                    <div className="hidden sm:inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-wider text-theme-coral">
                      <Sparkles className="w-3 h-3" />
                      <span>{slide.badge_text}</span>
                    </div>

                    <div className="mt-auto space-y-2 sm:space-y-3 max-w-[88%] sm:max-w-[78%] pb-4 sm:pb-2">
                      <h2 className="text-lg sm:text-2xl lg:text-[26px] font-black tracking-tight leading-tight text-white drop-shadow-sm line-clamp-2">
                        {slide.title}
                      </h2>
                      {slide.subtitle && (
                        <p className="hidden sm:block text-xs lg:text-[13px] text-slate-200/90 font-medium leading-relaxed line-clamp-2">
                          {slide.subtitle}
                        </p>
                      )}
                      <div className="pt-0.5 flex items-center gap-2.5">
                        <Link
                          href={slide.primary_btn_url}
                          className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-japan-red/25 active:scale-95 transition-all"
                        >
                          <span>{slide.primary_btn_text}</span>
                          <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Desktop Prev/Next Arrows */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevSlide}
                  aria-label="Previous slide"
                  className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black/85 text-white border border-white/20 backdrop-blur-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextSlide}
                  aria-label="Next slide"
                  className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/50 hover:bg-black/85 text-white border border-white/20 backdrop-blur-md items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* Slide Indicator Dots */}
            {totalSlides > 1 && (
              <div className="absolute bottom-3 right-3.5 sm:right-5 z-20 flex items-center gap-1.5">
                {slides.map((_, dotIdx) => (
                  <button
                    key={dotIdx}
                    type="button"
                    onClick={() => setCurrentSlide(dotIdx)}
                    aria-label={`Slide ${dotIdx + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      currentSlide === dotIdx
                        ? 'w-6 bg-japan-red'
                        : 'w-1.5 bg-white/40 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Slim Community Strip along bottom of Left Carousel */}
          <div className="relative z-10 bg-slate-950/95 border-t border-slate-800/80 px-3.5 sm:px-5 py-2 flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
            <a
              href="https://whatsapp.com/channel/0029Vb8f5nVGOj9mKhSBbp3m"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-emerald-400 hover:underline font-bold truncate"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Official WhatsApp Channel</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0 hidden sm:inline" />
            </a>
            <div className="flex items-center gap-2 shrink-0 text-slate-300 font-bold">
              <a
                href="https://www.facebook.com/Gakkou.No.Shiken"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Facebook
              </a>
              <span className="text-slate-600">•</span>
              <a
                href="https://www.instagram.com/gakkou.no.shiken/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Instagram
              </a>
            </div>
          </div>
        </div>

          {/* Bottom (Desktop-Only): Integrated Profile / Quick Launch + Live Notice Footer inside the Same Frame */}
          <div className="hidden lg:flex flex-col gap-3 rounded-2xl bg-[#F8FCFC] dark:bg-[#090f1d] border border-theme-border/70 dark:border-slate-800/90 p-3.5">
            {/* Row 1: Account / Sensei Quick Launch + Quick Resource Pills */}
            <div className="flex items-center justify-between gap-3">
              {isSensei ? (
                <div className="flex items-center gap-3 min-w-0">
                  {renderRoundAvatar('w-12 h-12 text-base')}
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-theme-ink dark:text-theme-coral block leading-none">
                      Sensei LMS
                    </span>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
                      {ownedSchool.name || displayName}
                    </h2>
                  </div>
                </div>
              ) : isAuthenticated && user ? (
                <div className="flex items-center gap-3 min-w-0">
                  {renderRoundAvatar('w-12 h-12 text-base')}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {displayName}
                      </h2>
                      {countdown && countdown.diffDays >= 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red text-[10px] font-black border border-theme-border dark:border-theme-border shrink-0">
                          {countdown.diffDays === 0 ? 'Exam Today!' : `${countdown.diffDays}d left`}
                        </span>
                      ) : (
                        <Link
                          href="/student-portal?tab=profile"
                          className="px-2 py-0.5 rounded-full bg-theme-wash dark:bg-slate-800 text-theme-ink dark:text-theme-coral text-[10px] font-extrabold border border-theme-border dark:border-slate-700 hover:border-theme-ink inline-flex items-center gap-1 transition shrink-0"
                        >
                          <Calendar className="w-2.5 h-2.5" />
                          <span>Exam Date</span>
                        </Link>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      Continue your CBT study plan
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-theme-wash dark:bg-slate-800 border border-theme-border dark:border-slate-700 flex items-center justify-center shrink-0 p-1.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/img/logo.png" alt="Gakkou No Shiken" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-theme-ink dark:text-theme-coral block leading-none">
                      Free Candidate Portal
                    </span>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
                      Track Scores &amp; Join an Academy
                    </h2>
                  </div>
                </div>
              )}

              {/* Primary Portal / Auth Action */}
              <div className="flex items-center gap-2 shrink-0">
                {isSensei ? (
                  <Link
                    href={`/partner/${encodeURIComponent(ownedSchool.slug)}`}
                    className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 text-white font-extrabold text-xs transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                    <span>Sensei Dashboard</span>
                  </Link>
                ) : isAuthenticated && user ? (
                  <Link
                    href="/student-portal"
                    className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white font-extrabold text-xs transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                    <span>Student Portal</span>
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/accounts/signup"
                      className="inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl bg-japan-red hover:bg-japan-redhover text-white font-extrabold text-xs transition"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Register Free</span>
                    </Link>
                    <Link
                      href="/accounts/login"
                      className="py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-extrabold text-xs transition"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Row 2: Live Exam Notices + Quick Resource Links */}
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <Link
                href="/notices"
                className="group flex items-center gap-2 min-w-0 flex-1"
              >
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-theme-surface dark:bg-theme-surface text-japan-red text-[10px] font-black uppercase shrink-0">
                  <Bell className="w-3 h-3" />
                  <span>Notice</span>
                </span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 group-hover:text-japan-red truncate">
                  {notices.length > 0
                    ? notices[0].title
                    : 'JFT-Basic, JLPT & SSW Prometric schedules & study updates'}
                </span>
              </Link>

              <div className="flex items-center gap-1.5 shrink-0">
                <Link
                  href="/books"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-theme-wash dark:bg-slate-800 border border-theme-border dark:border-slate-700 hover:border-theme-ink text-[11px] font-extrabold text-slate-700 dark:text-slate-200 transition"
                >
                  <BookMarked className="w-3 h-3 text-theme-ink dark:text-theme-coral" />
                  <span>Books</span>
                </Link>
                <Link
                  href="/leaderboard"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 hover:border-amber-400 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 transition"
                >
                  <Trophy className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  <span>Ranks</span>
                </Link>
                <Link
                  href="/partners"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 transition"
                >
                  <Building2 className="w-3 h-3 text-slate-600 dark:text-slate-300" />
                  <span>Schools</span>
                </Link>
              </div>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE & TABLET COMPACT ROLE + LIVE NOTICE CARD (< lg)
          Zero duplicate JFT/JLPT/SSW tiles — keeps the Exam Suite higher up!
         ===================================================================== */}
      <div className="lg:hidden rounded-2xl bg-white dark:bg-[#0f1629] border border-theme-border dark:border-slate-800 p-3.5 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {isSensei ? (
              <>
                <p className="text-[10px] font-black uppercase tracking-wider text-theme-ink dark:text-theme-coral">
                  Sensei LMS Portal
                </p>
                <Link
                  href={`/partner/${encodeURIComponent(ownedSchool.slug)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white hover:text-japan-red truncate max-w-full"
                >
                  <span className="truncate">{ownedSchool.name || displayName}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-japan-red shrink-0" />
                </Link>
              </>
            ) : isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                    Hi, {displayName}
                  </p>
                  {countdown && countdown.diffDays >= 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-theme-surface dark:bg-theme-surface text-japan-red dark:text-japan-red text-[10px] font-black">
                      {countdown.diffDays === 0 ? 'Exam Today!' : `${countdown.diffDays}d left`}
                    </span>
                  )}
                </div>
                <Link
                  href="/student-portal"
                  className="inline-flex items-center gap-1 text-[11px] font-extrabold text-theme-ink dark:text-theme-coral mt-0.5"
                >
                  <span>Open Student Portal</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </>
            ) : (
              <>
                <p className="text-xs font-black text-slate-900 dark:text-white">
                  Free Japanese CBT Portal
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Link
                    href="/accounts/signup"
                    className="px-3 py-1 rounded-lg bg-japan-red text-white text-[11px] font-extrabold"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    href="/accounts/login"
                    className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300"
                  >
                    Sign In
                  </Link>
                </div>
              </>
            )}
          </div>

          {/* Circular Avatar on the RIGHT */}
          {isAuthenticated ? (
            renderRoundAvatar('w-14 h-14 text-lg')
          ) : (
            <div className="w-14 h-14 rounded-full bg-theme-wash dark:bg-slate-800 border border-theme-border dark:border-slate-700 flex items-center justify-center shrink-0 p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/logo.png" alt="Gakkou No Shiken" className="w-full h-full object-contain" />
            </div>
          )}
        </div>

        {/* 1-Line Live Exam Notice Ticker */}
        <Link
          href="/notices"
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-[11px]"
        >
          <span className="flex items-center gap-1.5 min-w-0 font-bold text-slate-700 dark:text-slate-200">
            <Bell className="w-3.5 h-3.5 text-japan-red shrink-0" />
            <span className="truncate">
              {latestNotice ? latestNotice.title : 'Check latest JFT-Basic, JLPT & SSW exam notices'}
            </span>
          </span>
          <span className="text-[10px] font-extrabold text-theme-ink dark:text-theme-coral shrink-0">
            Notices →
          </span>
        </Link>
      </div>
    </section>
  );
}
