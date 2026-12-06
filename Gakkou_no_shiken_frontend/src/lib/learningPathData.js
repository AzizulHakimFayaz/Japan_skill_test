export const STARTING_PROFILES = [
  {
    id: 'beginner',
    title: 'Brand New Learner',
    subtitle: 'I do not know Hiragana or Katakana yet',
    startDay: 1,
    phaseId: 'phase-1',
    badge: 'Start Day 01',
    skipBeforeDay: 1,
  },
  {
    id: 'kana_known',
    title: 'I Know Hiragana & Katakana',
    subtitle: 'Ready for daily vocabulary, kanji & N5 particles',
    startDay: 6,
    phaseId: 'phase-2',
    badge: 'Start Day 06',
    skipBeforeDay: 6,
  },
  {
    id: 'exam_prep',
    title: 'Preparing for JFT-Basic / SSW',
    subtitle: 'Focus directly on A2 mocks, listening & SSW skills',
    startDay: 20,
    phaseId: 'phase-4',
    badge: 'Start Day 20',
    skipBeforeDay: 20,
  },
];

export const LEARNING_PATH_PHASES = [
  {
    id: 'phase-1',
    index: '01',
    kanji: '初',
    title: 'Absolute Beginner — Scripts & First Words',
    shortTitle: 'Scripts & Basics',
    level: 'Zero → Pre-A1',
    dayRange: 'Days 01–05',
    summary:
      'Build rock-solid Hiragana and Katakana reading speed, greetings, numbers, and dates before touching full sentences.',
    milestoneLabel: 'Day 05 Checkpoint: Kana Speed Drill + First JLPT N5 Vocabulary Set',
    days: [
      {
        day: 1,
        title: 'Master Hiragana Script',
        duration: '30 min',
        objective: 'Recognize and pronounce all 46 basic Hiragana characters with audio.',
        tasks: [
          { type: 'lesson', label: 'Hiragana Interactive Course', href: '/lessons/learn/hiragana', meta: 'Audio + Writing' },
          { type: 'tool', label: 'Review with Flashcards', href: '/tools/flashcards', meta: '5 min drill' },
        ],
      },
      {
        day: 2,
        title: 'Master Katakana Script',
        duration: '30 min',
        objective: 'Read foreign loanwords used everywhere on menus, signs, and JFT-Basic exams.',
        tasks: [
          { type: 'lesson', label: 'Katakana Interactive Course', href: '/lessons/learn/katakana', meta: 'Audio + Words' },
          { type: 'game', label: 'Word Rush Speed Practice', href: '/game-zone/word-rush', meta: 'Game Drill' },
        ],
      },
      {
        day: 3,
        title: 'Essential Japanese Greetings & Politeness',
        duration: '20 min',
        objective: 'Use daily greetings, apologies, and polite workplace phrases naturally.',
        tasks: [
          { type: 'lesson', label: 'Greetings & Daily Expressions', href: '/lessons/learn/greetings', meta: '7-Lang Audio' },
        ],
      },
      {
        day: 4,
        title: 'Numbers, Counting, Time & Dates',
        duration: '25 min',
        objective: 'Tell time, dates, days of the week, and prices — heavily tested in JFT Listening.',
        tasks: [
          { type: 'lesson', label: 'Japanese Numbers & Counters', href: '/lessons/learn/numbers', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Time & Date Expressions', href: '/lessons/learn/time-and-date', meta: 'Core Lesson' },
        ],
      },
      {
        day: 5,
        title: 'Colours, Countries & Phase 1 Checkpoint Test',
        duration: '30 min',
        objective: 'Finish foundation vocabulary and take your very first graded N5 practice set.',
        isMilestone: true,
        milestoneTest: {
          title: 'Phase 1 Checkpoint — JLPT N5 Vocabulary Set 1',
          target: 'Aim for 70%+ to confirm Kana & basic word recognition',
          href: '/jlpt/n5',
          cta: 'Open JLPT N5 Checkpoint',
        },
        tasks: [
          { type: 'lesson', label: 'Colours Vocabulary', href: '/lessons/learn/colours', meta: '10 min' },
          { type: 'lesson', label: 'Countries & Nationalities', href: '/lessons/learn/countries', meta: '10 min' },
          { type: 'test', label: 'Take First JLPT N5 Mock Set', href: '/jlpt/n5', meta: 'Checkpoint Test' },
        ],
      },
    ],
  },
  {
    id: 'phase-2',
    index: '02',
    kanji: '生',
    title: 'Daily Life & Survival Japanese',
    shortTitle: 'Daily Life (A1)',
    level: 'CEFR A1 / JLPT N5',
    dayRange: 'Days 06–12',
    summary:
      'Learn practical vocabulary for eating, shopping, transit, clinics, and your first 100 essential Kanji.',
    milestoneLabel: 'Day 12 Checkpoint: Interactive Particle Quiz + JLPT N5 Grammar & Kanji',
    days: [
      {
        day: 6,
        title: 'Family & Body Parts',
        duration: '25 min',
        objective: 'Introduce your family politely and name body parts for clinic conversations.',
        tasks: [
          { type: 'lesson', label: 'Family Terms (Own vs. Others)', href: '/lessons/learn/family', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Body Parts Vocabulary', href: '/lessons/learn/body-parts', meta: 'Core Lesson' },
        ],
      },
      {
        day: 7,
        title: 'Eating Out & Restaurant Japanese',
        duration: '25 min',
        objective: 'Order food, understand menus, and follow common cafe/restaurant dialogues.',
        tasks: [
          { type: 'lesson', label: 'Eating Out & Ordering', href: '/lessons/learn/eating-out', meta: '7-Lang Audio' },
          { type: 'game', label: 'Word Match Review', href: '/game-zone/word-match', meta: '5 min recall' },
        ],
      },
      {
        day: 8,
        title: 'Shopping, Prices & Polite Requests',
        duration: '25 min',
        objective: 'Ask for sizes, prices, and locations inside Japanese shops and convenience stores.',
        tasks: [
          { type: 'lesson', label: 'Shopping Conversations', href: '/lessons/learn/shopping', meta: 'Core Lesson' },
        ],
      },
      {
        day: 9,
        title: 'Directions, Places & Transportation',
        duration: '30 min',
        objective: 'Navigate stations, trains, buses, and map directions — a staple of JFT Listening.',
        tasks: [
          { type: 'lesson', label: 'Directions & Places', href: '/lessons/learn/directions-places', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Transportation Vocabulary', href: '/lessons/learn/transportation', meta: 'Core Lesson' },
        ],
      },
      {
        day: 10,
        title: 'Accommodation, Health & Emergencies',
        duration: '30 min',
        objective: 'Handle apartments, doctor visits, symptoms, and urgent safety instructions.',
        tasks: [
          { type: 'lesson', label: 'Accommodation & Living', href: '/lessons/learn/accommodation', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Feeling Sick & Clinic Japanese', href: '/lessons/learn/feeling-sick', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Emergency Phrases', href: '/lessons/learn/emergency', meta: 'Safety Must-Know' },
        ],
      },
      {
        day: 11,
        title: 'Basic Kanji Foundation (First 100 Kanji)',
        duration: '35 min',
        objective: 'Recognize everyday kanji on street signs, station boards, and N5/JFT exams.',
        tasks: [
          { type: 'lesson', label: 'Basic Kanji Foundation Course', href: '/lessons/learn/basic-kanji-20-days-foundation-course', meta: 'Kanji Core' },
          { type: 'game', label: 'Kanji Hunter Practice', href: '/game-zone/kanji-hunter', meta: 'Kanji Drill' },
        ],
      },
      {
        day: 12,
        title: 'Phase 2 Checkpoint — Particles & JLPT N5 Mock',
        duration: '35 min',
        objective: 'Test your A1 grammar particles and complete two timed JLPT N5 mock sets.',
        isMilestone: true,
        milestoneTest: {
          title: 'Phase 2 Checkpoint — Particle Quiz + JLPT N5 Mock Sets',
          target: 'Target 75%+ on Particle Quiz and 15/20+ on JLPT N5 Grammar/Kanji',
          href: '/tools/particle-quiz',
          cta: 'Start Particle Checkpoint',
        },
        tasks: [
          { type: 'tool', label: 'Interactive Particle Quiz', href: '/tools/particle-quiz', meta: 'Grammar Check' },
          { type: 'test', label: 'JLPT N5 Grammar & Kanji Sets', href: '/jlpt/n5', meta: 'Checkpoint Test' },
        ],
      },
    ],
  },
  {
    id: 'phase-3',
    index: '03',
    kanji: '文',
    title: 'Core Grammar, Conversation & Minna no Nihongo',
    shortTitle: 'Grammar Bridge',
    level: 'N5 → N4 Bridge',
    dayRange: 'Days 13–19',
    summary:
      'Bridge from isolated words into natural sentences using particles, Minna no Nihongo lessons, and interactive sentence drills.',
    milestoneLabel: 'Day 19 Checkpoint: Official 3-Minute JLPT Diagnostic Level Check',
    days: [
      {
        day: 13,
        title: 'Essential Japanese Particles Deep-Dive',
        duration: '30 min',
        objective: 'Master は vs が, に vs で, を, へ, and から/まで with real exam sentences.',
        tasks: [
          { type: 'guide', label: 'Essential Japanese Particles (A2) Guide', href: '/guides/essential-japanese-particles-guide-a2', meta: 'Grammar Note' },
          { type: 'tool', label: 'Reinforce with Particle Quiz', href: '/tools/particle-quiz', meta: 'Practice Drill' },
        ],
      },
      {
        day: 14,
        title: 'Everyday General Conversation',
        duration: '25 min',
        objective: 'Build confidence in natural back-and-forth daily and workplace conversations.',
        tasks: [
          { type: 'lesson', label: 'General Conversation Course', href: '/lessons/learn/general-conversation', meta: '7-Lang Audio' },
        ],
      },
      {
        day: 15,
        title: 'Occasion Phrases & Social Etiquette',
        duration: '25 min',
        objective: 'Learn seasonal greetings, polite invitations, and natural Japanese social responses.',
        tasks: [
          { type: 'lesson', label: 'Occasion Phrases', href: '/lessons/learn/occasion-phrases', meta: 'Core Lesson' },
          { type: 'lesson', label: 'Social & Dating Phrases', href: '/lessons/learn/dating', meta: 'Conversation' },
        ],
      },
      {
        day: 16,
        title: 'Japanese Regions, Towns & Sightseeing',
        duration: '25 min',
        objective: 'Understand Japanese prefectures, travel flyers, and reading-section locations.',
        tasks: [
          { type: 'lesson', label: 'Regions & Towns', href: '/lessons/learn/regions-and-towns', meta: 'Reading Prep' },
          { type: 'lesson', label: 'Tourist Attractions', href: '/lessons/learn/tourist-attractions', meta: 'Reading Prep' },
        ],
      },
      {
        day: 17,
        title: 'Minna no Nihongo Vocabulary & Kanji Curriculum',
        duration: '35 min',
        objective: 'Study structured N5/N4 textbook vocabulary and kanji with built-in audio.',
        tasks: [
          { type: 'lesson', label: 'JFT / Minna no Nihongo Lessons', href: '/lessons?tab=jft', meta: 'Structured N5–N4' },
          { type: 'tool', label: 'Daily Flashcards Drill', href: '/tools/flashcards', meta: 'Spaced Review' },
        ],
      },
      {
        day: 18,
        title: 'Sentence Construction & Speaking Rhythm',
        duration: '25 min',
        objective: 'Practice building grammatically accurate Japanese sentences under light time pressure.',
        tasks: [
          { type: 'game', label: 'Sentence Builder Game', href: '/game-zone/sentence-builder', meta: 'Grammar Speed' },
          { type: 'lesson', label: 'Japanese Tongue Twisters', href: '/lessons/learn/tongue-twisters', meta: 'Pronunciation' },
        ],
      },
      {
        day: 19,
        title: 'Phase 3 Checkpoint — Official 3-Min JLPT Diagnostic',
        duration: '20 min',
        objective: 'Measure your exact N5–N1 level and review 7-language explanations for any mistakes.',
        isMilestone: true,
        milestoneTest: {
          title: 'Phase 3 Checkpoint — 3-Minute JLPT Placement Diagnostic',
          target: 'Confirm N5 mastery or N4 readiness before entering timed JFT-Basic mocks',
          href: '/jlpt',
          cta: 'Take 3-Min JLPT Diagnostic',
        },
        tasks: [
          { type: 'test', label: '3-Min JLPT Diagnostic Level Check', href: '/jlpt', meta: 'Placement Test' },
        ],
      },
    ],
  },
  {
    id: 'phase-4',
    index: '04',
    kanji: '試',
    title: 'JFT-Basic A2 & JLPT N4 Exam Mastery',
    shortTitle: 'JFT-Basic & N4',
    level: 'CEFR A2 / Pass 200+',
    dayRange: 'Days 20–26',
    summary:
      'Transition to timed Prometric CBT simulation, listening keyword strategy, and full 250-point scorecards.',
    milestoneLabel: 'Day 26 Checkpoint: Full 60-Min JFT-Basic CBT Exam (Target 200/250+)',
    days: [
      {
        day: 20,
        title: 'JFT-Basic Exam Format & Scoring Strategy',
        duration: '25 min',
        objective: 'Understand the 4 CBT sections (42 questions, 60 mins) and 200/250 passing benchmark.',
        tasks: [
          { type: 'guide', label: 'JFT-Basic Complete Exam Guide', href: '/guides/jft-basic-exam-guide', meta: 'Exam Blueprint' },
          { type: 'guide', label: '30-Day JFT-Basic Study Plan', href: '/guides/jft-basic-30-day-study-plan', meta: 'Pacing Plan' },
        ],
      },
      {
        day: 21,
        title: 'Listening Comprehension Strategy & Audio Catch',
        duration: '30 min',
        objective: 'Train your ear to catch time, place, and refusal keywords on the first audio playback.',
        tasks: [
          { type: 'guide', label: 'Listening Comprehension Strategy', href: '/guides/jft-basic-listening-comprehension-strategy', meta: 'Strategy Guide' },
          { type: 'game', label: 'Listen & Catch Audio Game', href: '/game-zone/listen-catch', meta: 'Audio Drill' },
        ],
      },
      {
        day: 22,
        title: 'JLPT N4 Grammar, Reading & Vocabulary Drill',
        duration: '35 min',
        objective: 'Build A2 reading speed on notices, emails, and workplace memos.',
        tasks: [
          { type: 'test', label: 'JLPT N4 Mock Test Library', href: '/jlpt/n4', meta: 'A2 Practice' },
        ],
      },
      {
        day: 23,
        title: 'First Full Timed JFT-Basic CBT Mock Test',
        duration: '60 min',
        objective: 'Complete a realistic 60-minute Prometric CBT mock test to get your baseline 250-pt score.',
        tasks: [
          { type: 'test', label: 'JFT-Basic Full CBT Mock Exam #1', href: '/jft-basic', meta: '60-Min Timed' },
        ],
      },
      {
        day: 24,
        title: 'Weak-Area Review & 7-Language Explanations',
        duration: '30 min',
        objective: 'Analyze every missed question from Mock #1 and drill your lowest-scoring section.',
        tasks: [
          { type: 'tool', label: 'Review My Exam Results', href: '/accounts/my-results', meta: 'Score Analysis' },
          { type: 'lesson', label: 'Minna no Nihongo N4 Review', href: '/lessons?tab=jft', meta: 'Targeted Fix' },
        ],
      },
      {
        day: 25,
        title: 'Second Full Timed JFT-Basic CBT Mock + N4 Reading',
        duration: '60 min',
        objective: 'Improve time management on Reading and Listening to push cleanly past 200/250.',
        tasks: [
          { type: 'test', label: 'JFT-Basic Full CBT Mock Exam #2', href: '/jft-basic', meta: '60-Min Timed' },
          { type: 'test', label: 'JLPT N4 Reading Set', href: '/jlpt/n4', meta: 'Reading Speed' },
        ],
      },
      {
        day: 26,
        title: 'Phase 4 Checkpoint — Full JFT-Basic Passing Simulation',
        duration: '60 min',
        objective: 'Simulate real Prometric test-day conditions and hit the official CEFR A2 pass mark.',
        isMilestone: true,
        milestoneTest: {
          title: 'Phase 4 Checkpoint — Timed JFT-Basic CBT Exam',
          target: 'Target 200 / 250 points (CEFR A2 Pass) before moving to SSW Skills',
          href: '/jft-basic',
          cta: 'Launch JFT-Basic CBT Exam',
        },
        tasks: [
          { type: 'test', label: 'Take Timed JFT-Basic Mock Exam', href: '/jft-basic', meta: 'Pass Benchmark' },
        ],
      },
    ],
  },
  {
    id: 'phase-5',
    index: '05',
    kanji: '技',
    title: 'SSW Workplace, JAC Textbooks & N3+ Career',
    shortTitle: 'SSW & Career',
    level: 'SSW Visa & N3–N1',
    dayRange: 'Days 27–30',
    summary:
      'Specialize in your Specified Skilled Worker (Tokutei Ginou) industry sector with official JAC textbooks and SSW CBT skill exams.',
    milestoneLabel: 'Day 30 Graduation: Pass Your Sector SSW Skill Mock Exam',
    days: [
      {
        day: 27,
        title: 'Choose Your SSW Sector & Exam Requirements',
        duration: '25 min',
        objective: 'Compare all 14 SSW sectors, Prometric booking steps, and your target industry syllabus.',
        tasks: [
          { type: 'guide', label: 'SSW Skill Test Complete Overview', href: '/guides/ssw-skill-test-guide', meta: 'All 14 Sectors' },
          { type: 'lesson', label: 'Open SSW Lessons & Books Hub', href: '/lessons?tab=ssw', meta: 'Sector Materials' },
        ],
      },
      {
        day: 28,
        title: 'Study Official JAC Textbooks & Sector Guides',
        duration: '40 min',
        objective: 'Read safety, hygiene, and technical workplace procedures for your SSW sector.',
        tasks: [
          { type: 'lesson', label: '26 Official JAC Training Textbooks', href: '/books', meta: 'Free PDF Library' },
          { type: 'guide', label: 'Nursing Care (Kaigo) Guide', href: '/guides/ssw-nursing-care-kaigo-exam-guide', meta: 'Kaigo • 介護' },
          { type: 'guide', label: 'Food Service & HACCP Guide', href: '/guides/ssw-food-service-restaurant-exam-guide', meta: 'Food • 外食' },
        ],
      },
      {
        day: 29,
        title: 'Workplace Japanese & JLPT N3 Career Bridge',
        duration: '35 min',
        objective: 'Level up beyond A2 into intermediate workplace Japanese and agriculture/industry terms.',
        tasks: [
          { type: 'guide', label: 'Agriculture & Farming Guide', href: '/guides/ssw-agriculture-farming-exam-guide', meta: 'Agri • 農業' },
          { type: 'test', label: 'Explore JLPT N3 Mock Library', href: '/jlpt/n3', meta: 'Career Bridge' },
        ],
      },
      {
        day: 30,
        title: 'Day 30 Graduation — Full SSW Skill CBT Mock Test',
        duration: '60 min',
        objective: 'Complete your sector SSW Skill Mock Exam and verify you are 100% ready for Prometric test day.',
        isMilestone: true,
        milestoneTest: {
          title: 'Day 30 Graduation — SSW Skill Assessment CBT Exam',
          target: 'Pass your target SSW sector mock test & review the Prometric Exam-Day Checklist',
          href: '/ssw-skill-test',
          cta: 'Start SSW Skill Mock Test',
        },
        tasks: [
          { type: 'test', label: 'Take Full SSW Skill CBT Exam', href: '/ssw-skill-test', meta: 'Final Exam' },
          { type: 'guide', label: 'Prometric CBT Exam-Day Checklist', href: '/guides/prometric-cbt-exam-day-checklist', meta: 'Test-Day Prep' },
        ],
      },
    ],
  },
];

export const ALL_PATH_DAYS = LEARNING_PATH_PHASES.flatMap((phase) =>
  phase.days.map((d) => ({ ...d, phaseId: phase.id, phaseIndex: phase.index, phaseTitle: phase.title }))
);

export const CORE_GRAMMAR_BRIDGE = [
  {
    id: 'desu_masu',
    pattern: '〜です / 〜ます',
    level: 'N5 · Core',
    meaning: 'Polite present & future statements (everyday & workplace standard)',
    exampleJa: '毎日日本語を勉強します。',
    exampleRomaji: 'Mainichi Nihongo o benkyou shimasu.',
    exampleEn: 'I study Japanese every day.',
    exampleBn: 'আমি প্রতিদিন জাপানি ভাষা পড়ি।',
  },
  {
    id: 'te_kudasai',
    pattern: '〜てください',
    level: 'N5 · Requests',
    meaning: 'Polite request ("Please do ...") — appears in almost every JFT Listening item',
    exampleJa: 'ここに名前を書いてください。',
    exampleRomaji: 'Koko ni namae o kaite kudasai.',
    exampleEn: 'Please write your name here.',
    exampleBn: 'অনুগ্রহ করে এখানে আপনার নাম লিখুন।',
  },
  {
    id: 'tai',
    pattern: '〜たいです',
    level: 'N5 · Desire',
    meaning: 'Expressing what you want to do (Verb stem + たいです)',
    exampleJa: '日本で働きたいです。',
    exampleRomaji: 'Nihon de hatarakitai desu.',
    exampleEn: 'I want to work in Japan.',
    exampleBn: 'আমি জাপানে কাজ করতে চাই।',
  },
  {
    id: 'temo_ii',
    pattern: '〜てもいいですか',
    level: 'N5–N4 · Permission',
    meaning: 'Asking permission politely ("May I ...?")',
    exampleJa: '写真を撮ってもいいですか。',
    exampleRomaji: 'Shashin o totte mo ii desu ka.',
    exampleEn: 'May I take a photo?',
    exampleBn: 'আমি কি ছবি তুলতে পারি?',
  },
  {
    id: 'tewa_ikemasen',
    pattern: '〜てはいけません',
    level: 'N5–N4 · Rules',
    meaning: 'Prohibition ("Must not ...") — critical for workplace safety & signs',
    exampleJa: 'ここでタバコを吸ってはいけません。',
    exampleRomaji: 'Koko de tabako o sutte wa ikemasen.',
    exampleEn: 'You must not smoke here.',
    exampleBn: 'এখানে ধূমপান করা নিষেধ।',
  },
  {
    id: 'nakereba',
    pattern: '〜なければなりません',
    level: 'N4 · Obligation',
    meaning: 'Necessity / duty ("Must / have to ...") — frequent in JFT-Basic A2 Reading',
    exampleJa: '明日八時に来なければなりません。',
    exampleRomaji: 'Ashita hachi-ji ni konakereba narimasen.',
    exampleEn: 'I must come at 8:00 tomorrow.',
    exampleBn: 'আমাকে আগামীকাল ৮টায় আসতে হবে।',
  },
];

