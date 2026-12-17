'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { getCookie, setCookie } from '@/lib/cookies';

const TRANSLATIONS = {
  en: {
    // Navigation
    home: 'Home',
    jft_basic: 'JFT-Basic',
    ssw_skills: 'SSW Skills',
    leaderboard: 'Leaderboard',
    sign_in: 'Sign In',
    register: 'Register',
    my_results: 'My Results',
    sign_out: 'Sign Out',
    game_zone: 'Game Zone',
    admin_panel: 'Admin',
    cbt_portal: 'CBT Portal',

    // Ticker & Notices
    latest_notices: 'Latest Notices',
    live_stream: 'Live Activity',

    // Hero & Headers
    hero_title: "Asia's #1 JFT-Basic & SSW Skills CBT Exam Platform",
    hero_subtitle: "Asia's authentic Prometric CBT examination simulator with native listening audio, 10 language aids, and immediate CEFR scoring.",
    start_mock_exam: 'Start Mock Exam',
    explore_test_centers: 'Test Venues (BDJ01 & BDJ02)',

    // Test Cards
    practice_tests: 'Practice Mock Exams',
    available_tests: 'Tests Available',
    start_exam: 'Start Exam',
    practice_section: 'Practice by Section',
    requires_login: 'Requires Login',
    free_open: 'Free & Open',
    time_limit: 'Time Limit',
    questions: 'Questions',
    sections: 'Sections',
    difficulty: 'Difficulty',
    diff_introductory: 'Introductory',
    diff_standard: 'Standard A2',
    diff_diagnostic: 'Full Prometric Sim',
    not_attempted: 'Not Attempted',
    best_score: 'Best Score',
    passed_badge: 'Passed (CEFR A2)',

    // Coming Soon
    coming_soon: 'Coming Soon',
    coming_soon_title: 'SSW Sector Practice Exams Under Preparation',
    coming_soon_desc: 'New exam-style CBT practice sets for Nursing Care, Food Service, and Agriculture are being published.',
    get_notified: 'Get Notified (Email/WhatsApp)',

    // Test Centers & Checklist
    test_centers_title: 'Prometric Bangladesh Exam Centers (BDJ01 & BDJ02)',
    test_centers_desc: 'Official test venues in Bangladesh for JFT-Basic and SSW Skills Evaluation Exams.',
    checklist_title: 'Exam Day Venue Checklist',
    checklist_passport: 'Original Machine-Readable Passport required at venue.',
    checklist_voucher: 'Printed Prometric confirmation voucher with Registration ID.',
    checklist_arrive: 'Arrive 30 minutes prior for biometric registration and locker check.',
    search_centers: 'Search BDJ01, BDJ02, address...',

    // Voucher & Payment
    voucher_guide_title: 'How to Buy Prometric Vouchers in Bangladesh',
    voucher_guide_desc: 'For candidates without international credit cards: purchase official vouchers in BDT via authorized bank partners or local test agencies.',

    // Pre-Exam Audio Check
    audio_check_title: 'Pre-Exam Audio & Headphone Check',
    audio_check_subtitle: 'Ensure your audio output is clearly audible before the 60-minute countdown starts.',
    audio_check_prompt: 'Click "Play Sample" to listen to a native Japanese listening dialogue test clip.',
    play_sample: 'Play Audio Sample',
    pause_sample: 'Pause Audio',
    audio_confirmed: 'I Can Hear Clearly • Start Exam',
    audio_trouble: 'Having Trouble? Check system volume or plug in headphones.',

    // Section Practice
    select_section_title: 'Select Section to Practice',
    select_section_subtitle: 'Drill individual sections with focused timing instead of a full 60-minute mock exam.',
    sec_script_vocab: 'Script & Vocabulary (文字・語彙)',
    sec_conversation: 'Conversation & Expression (会話・表現)',
    sec_listening: 'Listening Comprehension (聴解)',
    sec_reading: 'Reading Comprehension (読解)',
    start_section_drill: 'Start Section Drill',

    // Scheduled Exam Releases & Countdown
    scheduled_badge: 'Scheduled Release',
    unlocks_in: 'Unlocks In',
    released_now: 'Now Live',
    remind_me_btn: 'Notify Me on WhatsApp',
    exam_waiting_room: 'Exam Waiting Room',
    waiting_room_desc: 'This scheduled CBT practice mock exam is set to open at the time shown below. When the timer hits zero, the practice room will unlock automatically.',
    back_to_tests: 'Back to Practice Tests',
  },
  bn: {
    // Navigation
    home: 'হোম',
    jft_basic: 'জেএফটি-বেসিক',
    ssw_skills: 'এসএসডব্লিউ স্কিলস',
    leaderboard: 'লিডারবোর্ড',
    sign_in: 'লগ ইন',
    register: 'রেজিস্ট্রেশন',
    my_results: 'আমার ফলাফল',
    sign_out: 'সাইন আউট',
    game_zone: 'গেম জোন',
    admin_panel: 'অ্যাডমিন',
    cbt_portal: 'সিবিটি পোর্টাল',

    // Ticker & Notices
    latest_notices: 'জরুরি নোটিশ',
    live_stream: 'লাইভ আপডেট',

    // Hero & Headers
    hero_title: 'বাংলাদেশের ১ম ও শীর্ষ জেএফটি-বেসিক ও এসএসডব্লিউ সিবিটি মক টেস্ট পোর্টাল',
    hero_subtitle: 'জাপান ভিসা পরীক্ষার সিস্টেম ও ইন্টারফেসের সাথে পরিচিত হওয়ার জন্য নির্ভরযোগ্য CBT প্র্যাকটিস মক টেস্ট, অডিও লিসেনিং ও তাৎক্ষণিক স্কোরিং প্ল্যাটফর্ম।',
    start_mock_exam: 'মক টেস্ট শুরু করুন',
    explore_test_centers: 'পরীক্ষা কেন্দ্রসমূহ (BDJ01 ও BDJ02)',

    // Test Cards
    practice_tests: 'অনলাইন প্র্যাকটিস মক টেস্ট',
    available_tests: 'উপলব্ধ পরীক্ষা',
    start_exam: 'পরীক্ষা শুরু করুন',
    practice_section: 'সেকশন ভিত্তিক প্র্যাকটিস',
    requires_login: 'লগইন প্রয়োজন',
    free_open: 'উন্মুক্ত ও ফ্রি',
    time_limit: 'সময়সীমা',
    questions: 'প্রশ্নসংখ্যা',
    sections: 'সেকশন',
    difficulty: 'কঠিনতার স্তর',
    diff_introductory: 'প্রাথমিক লেভেল',
    diff_standard: 'স্ট্যান্ডার্ড A2',
    diff_diagnostic: 'প্রমেট্রিক সিমুলেশন',
    not_attempted: 'শুরু করা হয়নি',
    best_score: 'সেরা স্কোর',
    passed_badge: 'উত্তীর্ণ (CEFR A2)',

    // Coming Soon
    coming_soon: 'শীঘ্রই আসছে',
    coming_soon_title: 'এসএসডব্লিউ স্কিল পরীক্ষার নতুন সেট প্রস্তুত হচ্ছে',
    coming_soon_desc: 'নার্সিং কেয়ার, ফুড সার্ভিস এবং এগ্রিকালচার সেক্টরের নতুন প্রশ্ন সেট শীঘ্রই আপলোড করা হবে।',
    get_notified: 'আপডেট নোটিফিকেশন পান (Email/WhatsApp)',

    // Test Centers & Checklist
    test_centers_title: 'প্রমেট্রিক বাংলাদেশ পরীক্ষা কেন্দ্র (BDJ01 ও BDJ02)',
    test_centers_desc: 'বাংলাদেশে জেএফটি-বেসিক এবং এসএসডব্লিউ পরীক্ষার অনুমোদিত ভেন্যুসমূহ।',
    checklist_title: 'পরীক্ষার দিনের প্রয়োজনীয় চেকলিস্ট',
    checklist_passport: 'ভেন্যুতে প্রবেশের জন্য মূল পাসপোর্ট (Original Passport) বাধ্যতামূলক।',
    checklist_voucher: 'রেজিস্ট্রেশন আইডি সহ প্রিন্ট করা প্রমেট্রিক কনফার্মেশন ভাউচার।',
    checklist_arrive: 'বায়োমেট্রিক ও লকার ভেরিফিকেশনের জন্য ৩০ মিনিট আগে উপস্থিত হন।',
    search_centers: 'BDJ01, BDJ02, ঠিকানা দিয়ে খুঁজুন...',

    // Voucher & Payment
    voucher_guide_title: 'বাংলাদেশে প্রমেট্রিক ভাউচার ক্রয়ের নিয়ম',
    voucher_guide_desc: 'যাদের আন্তর্জাতিক ক্রেডিট কার্ড নেই: অনুমোদিত ব্যাংক পার্টনার বা লোকাল এজেন্সির মাধ্যমে টাকায় (BDT) ভাউচার সংগ্রহ করতে পারবেন।',

    // Pre-Exam Audio Check
    audio_check_title: 'পরীক্ষার পূর্বে অডিও ও হেডফোন চেক',
    audio_check_subtitle: 'পরীক্ষার ৬০ মিনিটের কাউন্টডাউন শুরু হওয়ার আগে নিশ্চিত করুন সাউন্ড স্পষ্টভাবে শোনা যাচ্ছে।',
    audio_check_prompt: 'টেস্ট জাপানিজ ডায়ালগ শুনতে "নমুনা অডিও শুনুন" বাটনে ক্লিক করুন।',
    play_sample: 'নমুনা অডিও শুনুন',
    pause_sample: 'অডিও থামান',
    audio_confirmed: 'সাউন্ড স্পষ্ট শোনা যাচ্ছে • পরীক্ষা শুরু করুন',
    audio_trouble: 'শব্দ শুনতে সমস্যা হলে হেডফোন চেক করুন বা ভলিউম বাড়ান।',

    // Section Practice
    select_section_title: 'অনুশীলনের জন্য সেকশন নির্বাচন করুন',
    select_section_subtitle: 'সম্পূর্ণ ৬০ মিনিটের পরিবর্তে নির্দিষ্ট সেকশনে ১০-২০ মিনিটের শর্ট ড্রিল প্র্যাকটিস করুন।',
    sec_script_vocab: 'বর্ণমালা ও শব্দভাণ্ডার (Script & Vocab)',
    sec_conversation: 'কথোপকথন ও অভিব্যক্তি (Conversation)',
    sec_listening: 'লিসেনিং কম্প্রিহেনশন (Listening)',
    sec_reading: 'রিডিং কম্প্রিহেনশন (Reading)',
    start_section_drill: 'সেকশন ড্রিল শুরু করুন',

    // Scheduled Exam Releases & Countdown
    scheduled_badge: 'নির্ধারিত রিলিজ',
    unlocks_in: 'উন্মুক্ত হতে বাকি',
    released_now: 'এখন উন্মুক্ত',
    remind_me_btn: 'হোয়াটসঅ্যাপে নোটিফিকেশন পান',
    exam_waiting_room: 'পরীক্ষা অপেক্ষার কক্ষ',
    waiting_room_desc: 'এই নির্ধারিত CBT প্র্যাকটিস মক টেস্টটি নিচের নির্দিষ্ট সময়ে উন্মুক্ত হবে। কাউন্টডাউন শেষ হওয়া মাত্র পরীক্ষার কক্ষ স্বয়ংক্রিয়ভাবে খুলে যাবে।',
    back_to_tests: 'মক টেস্ট তালিকায় ফিরে যান',
  },
  id: {
    // Navigation
    home: 'Beranda',
    jft_basic: 'JFT-Basic',
    ssw_skills: 'Ujian SSW (Tokutei Ginou)',
    leaderboard: 'Peringkat',
    sign_in: 'Masuk',
    register: 'Daftar Gratis',
    my_results: 'Hasil Saya',
    sign_out: 'Keluar',
    game_zone: 'Zona Game',
    admin_panel: 'Admin',
    cbt_portal: 'Portal CBT',

    // Ticker & Notices
    latest_notices: 'Pengumuman Terbaru',
    live_stream: 'Aktivitas Langsung',

    // Hero & Headers
    hero_title: 'Platform Simulasi CBT JFT-Basic & SSW #1 di Asia',
    hero_subtitle: 'Simulator latihan CBT bergaya ujian asli agar Anda terbiasa dengan sistem & antarmuka ujian, lengkap dengan audio Jepang dan skor latihan CEFR instan.',
    start_mock_exam: 'Mulai Try Out CBT',
    explore_test_centers: 'Lokasi Tes Prometric',

    // Test Cards
    practice_tests: 'Latihan Try Out CBT',
    available_tests: 'Tes Tersedia',
    start_exam: 'Mulai Ujian',
    practice_section: 'Latihan Per Bagian',
    requires_login: 'Perlu Login',
    free_open: 'Gratis & Terbuka',
    time_limit: 'Batas Waktu',
    questions: 'Soal',
    sections: 'Bagian',
    difficulty: 'Tingkat',
    diff_introductory: 'Dasar',
    diff_standard: 'Standar A2',
    diff_diagnostic: 'Simulasi Penuh Prometric',
    not_attempted: 'Belum Dikerjakan',
    best_score: 'Skor Terbaik',
    passed_badge: 'LULUS (CEFR A2)',

    // Coming Soon
    coming_soon: 'Segera Hadir',
    coming_soon_title: 'Paket Soal SSW Sektor Baru Sedang Disiapkan',
    coming_soon_desc: 'Set latihan terbaru untuk Kaigo (Perawat Lansia), Pengolahan Makanan, dan Pertanian segera diterbitkan.',
    get_notified: 'Dapatkan Notifikasi (Email/WhatsApp)',

    // Test Centers & Checklist
    test_centers_title: 'Pusat Ujian Prometric Resmi',
    test_centers_desc: 'Informasi lokasi ujian resmi JFT-Basic dan SSW (Specified Skilled Worker).',
    checklist_title: 'Checklist Hari Ujian',
    checklist_passport: 'Paspor asli yang masih berlaku wajib dibawa ke lokasi tes.',
    checklist_voucher: 'Bukti konfirmasi Prometric tercetak dengan Registration ID.',
    checklist_arrive: 'Hadir 30 menit lebih awal untuk registrasi biometrik & loker.',
    search_centers: 'Cari kode lokasi atau alamat...',

    // Voucher & Payment
    voucher_guide_title: 'Panduan Pembayaran & Voucher Prometric',
    voucher_guide_desc: 'Panduan praktis memesan jadwal ujian JFT-Basic dan SSW melalui mitra resmi atau agen terdaftar.',

    // Pre-Exam Audio Check
    audio_check_title: 'Cek Audio & Headphone Sebelum Ujian',
    audio_check_subtitle: 'Pastikan audio terdengar jelas sebelum timer ujian 60 menit dimulai.',
    audio_check_prompt: 'Klik "Putar Contoh Audio" untuk mendengarkan tes percakapan bahasa Jepang.',
    play_sample: 'Putar Contoh Audio',
    pause_sample: 'Jeda Audio',
    audio_confirmed: 'Suara Jelas • Mulai Ujian',
    audio_trouble: 'Ada masalah audio? Periksa volume perangkat atau colokkan headset.',

    // Section Practice
    select_section_title: 'Pilih Bagian Latihan',
    select_section_subtitle: 'Latih bagian tertentu selama 10-20 menit tanpa harus mengerjakan ujian penuh 60 menit.',
    sec_script_vocab: 'Huruf & Kosakata (Script & Vocab)',
    sec_conversation: 'Percakapan & Ekspresi (Conversation)',
    sec_listening: 'Pemahaman Mendengar (Listening)',
    sec_reading: 'Pemahaman Membaca (Reading)',
    start_section_drill: 'Mulai Latihan Bagian',

    // Scheduled Exam Releases & Countdown
    scheduled_badge: 'Rilis Terjadwal',
    unlocks_in: 'Dibuka Dalam',
    released_now: 'Sedang Berlangsung',
    remind_me_btn: 'Ingatkan via WhatsApp',
    exam_waiting_room: 'Ruang Tunggu Ujian',
    waiting_room_desc: 'Ujian CBT ini dijadwalkan dibuka sesuai waktu berikut. Ruang ujian terbuka otomatis saat hitung mundur selesai.',
    back_to_tests: 'Kembali ke Daftar Tes',
  },
  tl: {
    // Navigation
    home: 'Home',
    jft_basic: 'JFT-Basic',
    ssw_skills: 'SSW Skills Exam',
    leaderboard: 'Leaderboard',
    sign_in: 'Mag-sign In',
    register: 'Mag-register Libre',
    my_results: 'Mga Resulta Ko',
    sign_out: 'Mag-sign Out',
    game_zone: 'Game Zone',
    admin_panel: 'Admin',
    cbt_portal: 'CBT Portal',

    // Ticker & Notices
    latest_notices: 'Mga Abiso',
    live_stream: 'Live Activity',

    // Hero & Headers
    hero_title: '#1 JFT-Basic & SSW Skills CBT Exam Platform sa Asya',
    hero_subtitle: 'Totoong format ng Prometric CBT exam simulator na may native Japanese listening audio at agarang CEFR 250-point scoring.',
    start_mock_exam: 'Simulan ang Mock Exam',
    explore_test_centers: 'Mga Testing Center',

    // Test Cards
    practice_tests: 'Practice Mock Exams',
    available_tests: 'Mga Available na Exam',
    start_exam: 'Simulan ang Exam',
    practice_section: 'Mag-practice per Section',
    requires_login: 'Kailangan Mag-login',
    free_open: 'Libre at Bukas',
    time_limit: 'Oras',
    questions: 'Mga Tanong',
    sections: 'Bahagi',
    difficulty: 'Antas',
    diff_introductory: 'Panimula',
    diff_standard: 'Standard A2',
    diff_diagnostic: 'Buong Prometric Sim',
    not_attempted: 'Hindi Pa Nasusubukan',
    best_score: 'Pinakamataas na Score',
    passed_badge: 'PASADO (CEFR A2)',

    // Coming Soon
    coming_soon: 'Malapit Na',
    coming_soon_title: 'Mga Bagong SSW Sector Practice Exam',
    coming_soon_desc: 'Bagong exam-style na practice mock test sets para sa Caregiving, Food Service, at Agriculture ang inihahanda.',
    get_notified: 'Ma-notify sa Email/WhatsApp',

    // Test Centers & Checklist
    test_centers_title: 'Opisyal na Prometric Exam Centers',
    test_centers_desc: 'Gabay sa testing venues para sa JFT-Basic at SSW Skills Evaluation Exams.',
    checklist_title: 'Exam Day Checklist',
    checklist_passport: 'Dalhin ang orihinal na Machine-Readable Passport sa test venue.',
    checklist_voucher: 'Naka-print na Prometric confirmation voucher na may Registration ID.',
    checklist_arrive: 'Dumating 30 minuto bago ang schedule para sa biometric check at locker.',
    search_centers: 'Maghanap ng center o address...',

    // Voucher & Payment
    voucher_guide_title: 'Paano Bumili ng Prometric Vouchers',
    voucher_guide_desc: 'Gabay sa pag-book ng JFT-Basic at SSW CBT exam slots gamit ang opisyal na voucher partners.',

    // Pre-Exam Audio Check
    audio_check_title: 'Audio & Headphone Check Bago Magsimula',
    audio_check_subtitle: 'Siguraduhing malinaw ang audio bago magsimula ang 60-minute exam timer.',
    audio_check_prompt: 'I-click ang "Play Sample" para marinig ang halimbawa ng Japanese listening audio.',
    play_sample: 'I-play ang Sample Audio',
    pause_sample: 'I-pause ang Audio',
    audio_confirmed: 'Malinaw ang Audio • Simulan',
    audio_trouble: 'May problema sa tunog? I-check ang volume o ikabit ang headphones.',

    // Section Practice
    select_section_title: 'Pumili ng Section na I-practice',
    select_section_subtitle: 'Mag-drill ng piling bahagi sa loob ng 10-20 minuto imbes na buong 60-minute exam.',
    sec_script_vocab: 'Script & Vocabulary (文字・語彙)',
    sec_conversation: 'Conversation & Expression (会話・表現)',
    sec_listening: 'Listening Comprehension (聴解)',
    sec_reading: 'Reading Comprehension (読解)',
    start_section_drill: 'Simulan ang Section Drill',

    // Scheduled Exam Releases & Countdown
    scheduled_badge: 'Naka-schedule na Exam',
    unlocks_in: 'Magbubukas sa',
    released_now: 'Live Ngayon',
    remind_me_btn: 'Paalalahanan sa WhatsApp',
    exam_waiting_room: 'Exam Waiting Room',
    waiting_room_desc: 'Magbubukas ang CBT exam na ito sa itinakdang oras sa ibaba. Kusang mag-u-unlock kapag zero na ang timer.',
    back_to_tests: 'Bumalik sa Mock Tests',
  },
  ja: {
    // Navigation
    home: 'ホーム',
    jft_basic: 'JFT-Basic',
    ssw_skills: '特定技能評価試験',
    leaderboard: 'ランキング',
    sign_in: 'ログイン',
    register: '新規登録',
    my_results: '受験履歴・成績',
    sign_out: 'ログアウト',
    admin_panel: '管理画面',
    cbt_portal: 'CBTポータル',

    // Ticker & Notices
    latest_notices: '最新のお知らせ',
    live_stream: 'ライブ活動',

    // Hero & Headers
    hero_title: 'JFT-Basic & 特定技能（SSW）本番形式CBT模擬試験・練習ポータル',
    hero_subtitle: 'バングラデシュ初の本格的プロメトリックCBT試験シミュレーター。ネイティブ聴解音声と即時CEFR採点システム。',
    start_mock_exam: '模擬試験を開始',
    explore_test_centers: '試験会場案内 (BDJ01 & BDJ02)',

    // Test Cards
    practice_tests: '本番形式 模擬試験一覧',
    available_tests: '利用可能テスト',
    start_exam: '試験を開始する',
    practice_section: 'セクション別練習',
    requires_login: '要ログイン',
    free_open: '無料公開中',
    time_limit: '制限時間',
    questions: '問題数',
    sections: 'セクション',
    difficulty: '難易度',
    diff_introductory: '初級レベル',
    diff_standard: '標準 A2レベル',
    diff_diagnostic: '本番模試 (プロメトリック)',
    not_attempted: '未受験',
    best_score: '最高得点',
    passed_badge: '合格基準達成 (CEFR A2)',

    // Coming Soon
    coming_soon: '準備中',
    coming_soon_title: '特定技能分野別模擬試験は準備中です',
    coming_soon_desc: '介護、外食業、農業分野の最新CBT模擬テストを順次公開予定です。',
    get_notified: '公開通知を受け取る (Email/WhatsApp)',

    // Test Centers & Checklist
    test_centers_title: 'プロメトリック バングラデシュ試験会場 (BDJ01 & BDJ02)',
    test_centers_desc: 'バングラデシュにおけるJFT-Basicおよび特定技能評価試験の公式テストセンター。',
    checklist_title: '受験当日の持ち物・確認事項',
    checklist_passport: '有効なパスポート原本（コピー不可）の提示が必須です。',
    checklist_voucher: '予約確認書（Prometric Admission Ticket）の印刷物。',
    checklist_arrive: '生体認証およびロッカー手続きのため、開始30分前までに集合。',
    search_centers: '会場番号 (BDJ01, BDJ02) や住所で検索...',

    // Voucher & Payment
    voucher_guide_title: 'バングラデシュにおける受験バウチャー購入案内',
    voucher_guide_desc: '国際クレジットカードをお持ちでない場合、公認銀行または現地指定代理店より現地通貨（BDT）にてご購入可能です。',

    // Pre-Exam Audio Check
    audio_check_title: '受験前 音声・ヘッドホン動作確認',
    audio_check_subtitle: '60分の試験タイマーが始まる前に、音声が正常に聞こえることをご確認ください。',
    audio_check_prompt: '「サンプル音声を再生」をクリックして日本語の会話音声テストをお聞きください。',
    play_sample: 'サンプル音声を再生',
    pause_sample: '音声を停止',
    audio_confirmed: '音声が正常に聞こえます • 試験開始',
    audio_trouble: '音声が聞こえない場合は、音量設定またはヘッドホンの接続をご確認ください。',

    // Section Practice
    select_section_title: '練習するセクションを選択',
    select_section_subtitle: '60分の通し試験だけでなく、10〜20分のセクション別ドリルで効率的に対策できます。',
    sec_script_vocab: '文字・語彙 (Script & Vocabulary)',
    sec_conversation: '会話・表現 (Conversation & Expression)',
    sec_listening: '聴解 (Listening Comprehension)',
    sec_reading: '読解 (Reading Comprehension)',
    start_section_drill: 'セクション別ドリルを開始',

    // Scheduled Exam Releases & Countdown
    scheduled_badge: '公開予定',
    unlocks_in: '公開まであと',
    released_now: '公開中',
    remind_me_btn: '公開通知を受け取る (WhatsApp)',
    exam_waiting_room: '試験待合室',
    waiting_room_desc: 'このCBT模擬練習試験は下記の日時に公開されます。タイマーがゼロになると自動的に試験が開始可能になります。',
    back_to_tests: '模擬試験一覧に戻る',
  },
};

const LanguageContext = createContext({
  language: 'en',
  setLanguage: () => { },
  t: (key) => key,
});

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const savedLang = getCookie('gns_language') || localStorage.getItem('gns_language');
      if (savedLang && ['en', 'bn', 'ja', 'id', 'tl'].includes(savedLang)) {
        setLanguageState(savedLang);
        setCookie('gns_language', savedLang, 365);
      } else {
        setCookie('gns_language', 'en', 365);
      }
    } catch {
      // ignore
    }
    setMounted(true);
  }, []);

  const setLanguage = (lang) => {
    if (['en', 'bn', 'ja', 'id', 'tl'].includes(lang)) {
      setLanguageState(lang);
      try {
        localStorage.setItem('gns_language', lang);
        setCookie('gns_language', lang, 365);
      } catch {
        // ignore
      }
    }
  };

  const t = (key) => {
    const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
    return dict[key] || TRANSLATIONS.en[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, mounted }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
