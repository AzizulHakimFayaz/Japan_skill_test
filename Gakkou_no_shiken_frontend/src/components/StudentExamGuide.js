'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ScrollReveal from './ScrollReveal';
import {
  BookOpen,
  MessageSquare,
  Headphones,
  FileCheck2,
  ChevronDown,
  HelpCircle,
  Clock,
  Target,
  Languages,
} from 'lucide-react';

const SECTIONS = [
  {
    id: 'script_vocab',
    num: '01',
    title_en: 'Script & Vocabulary',
    title_ja: '文字と語彙',
    icon: BookOpen,
    questions: '12 Qs',
    timeEst: '~12m',
    desc: 'Everyday kanji reading, contextual vocabulary, and daily signage.',
  },
  {
    id: 'conversation',
    num: '02',
    title_en: 'Conversation & Expression',
    title_ja: '会話と表現',
    icon: MessageSquare,
    questions: '12 Qs',
    timeEst: '~15m',
    desc: 'Practical grammar, polite expressions, and workplace dialogue.',
  },
  {
    id: 'listening',
    num: '03',
    title_en: 'Listening Comprehension',
    title_ja: '聴解',
    icon: Headphones,
    questions: '12 Qs',
    timeEst: '~20m',
    desc: 'Spoken Japanese in stores, stations, clinics, and announcements.',
  },
  {
    id: 'reading',
    num: '04',
    title_en: 'Reading Comprehension',
    title_ja: '読解',
    icon: FileCheck2,
    questions: '6 Qs',
    timeEst: '~13m',
    desc: 'Flyers, schedules, emails, notices, and workplace instructions.',
  },
];

const FAQS = [
  {
    q: 'What is JFT-Basic vs JLPT N4?',
    a: "JFT-Basic is a 60-minute Computer-Based Test (CBT) with fast results and multilingual instructions, designed specifically for Japan's Specified Skilled Worker (SSW-1) visa.",
  },
  {
    q: 'How is the 10–250 scaled score calculated?',
    a: 'JFT-Basic uses a 10 to 250 scaled score system. The passing benchmark is 200 points (equivalent to CEFR A2 level).',
  },
  {
    q: 'Can I retake mock tests on Gakkou No Shiken?',
    a: 'Yes! You can practice unlimited times and review detailed explanations and performance stats on your dashboard.',
  },
  {
    q: 'Are the practice tests timed like the actual exam?',
    a: 'Yes. Each mock test simulates the 60-minute CBT timer, listening audio playback, and instant scaled practice score reports so you can get familiar with the test interface.',
  },
];

export default function StudentExamGuide() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="space-y-10 sm:space-y-14">
      {/* 1. Editorial JFT-Basic 4-Section Blueprint */}
      <ScrollReveal variant="up" duration={600}>
        <section className="pt-6 sm:pt-10 border-t border-theme-border/80 dark:border-slate-800/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="hidden sm:inline-block font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                  05
                </span>
                <h2 className="text-lg sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
                  JFT-Basic Exam Blueprint
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                42 questions across 4 CBT sections — target 200/250 (CEFR A2) to pass.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-japan-red" />
                60 Mins
              </span>
              <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
              <span className="inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                200/250 Pass
              </span>
              <span className="h-3 w-px bg-theme-border dark:bg-slate-700" />
              <span className="inline-flex items-center gap-1.5">
                <Languages className="w-3.5 h-3.5 text-theme-ink dark:text-theme-coral" />
                10 Languages
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              return (
                <Link
                  key={sec.id}
                  href="/tests?category=basic"
                  className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-theme-border dark:border-slate-800 hover:border-japan-red/60 dark:hover:border-theme-coral/60 hover:shadow-md transition-[border-color,box-shadow] duration-200 flex flex-col gap-3 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-9 h-9 rounded-xl bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-theme-coral border border-theme-border/80 dark:border-slate-700 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
                      {sec.num}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-black text-slate-950 dark:text-white group-hover:text-japan-red dark:group-hover:text-theme-coral transition-colors leading-snug">
                      {sec.title_en}
                    </h3>
                    <div className="flex items-center justify-between mt-1 tabular-nums">
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{sec.title_ja}</span>
                      <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400">
                        {sec.questions} · {sec.timeEst}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {sec.desc}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      </ScrollReveal>

      {/* 2. Open Hairline-Divided Two-Column FAQ */}
      <ScrollReveal variant="up" duration={600} delay={60}>
        <section className="pt-6 sm:pt-10 border-t border-theme-border/80 dark:border-slate-800/80 space-y-5">
          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-block font-mono text-xs font-bold text-slate-400 dark:text-slate-500">
              06
            </span>
            <h2 className="text-lg sm:text-2xl font-black text-slate-950 dark:text-white tracking-tight">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {FAQS.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={index}
                  className={`rounded-2xl border transition-[border-color,background-color] duration-200 overflow-hidden h-fit ${
                    isOpen
                      ? 'border-theme-coral/60 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs'
                      : 'border-theme-border/80 dark:border-slate-800 bg-white dark:bg-slate-900/80'
                  }`}
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? -1 : index)}
                    className="w-full p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <span className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white leading-snug">
                      {faq.q}
                    </span>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-transform ${
                        isOpen
                          ? 'bg-japan-red text-white rotate-180'
                          : 'bg-theme-surface dark:bg-slate-800 text-theme-ink dark:text-slate-400'
                      }`}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}
