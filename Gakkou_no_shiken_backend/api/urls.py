from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views
from . import jlpt_views
from . import learn_views
from . import jft_section_views
from . import portal_views
from . import gamification_views
from . import live_exam_views

urlpatterns = [
    # Tests & Quiz
    path('tests/', views.TestListAPIView.as_view(), name='api_tests_list'),
    path('tests/sample-ssw-csv/', views.SampleSswCsvAPIView.as_view(), name='api_sample_ssw_csv'),
    path('tests/sample-jft-csv/', views.SampleJftCsvAPIView.as_view(), name='api_sample_jft_csv'),
    path('tests/<int:pk>/', views.TestDetailAPIView.as_view(), name='api_test_detail'),
    path('tests/<int:pk>/quiz/', views.QuizDataAPIView.as_view(), name='api_quiz_data'),
    path('tests/<int:pk>/submit/', views.SubmitQuizAPIView.as_view(), name='api_submit_quiz'),
    path('tests/<int:pk>/export-csv/', views.TestExportQuestionsCsvAPIView.as_view(), name='api_test_export_csv'),
    path('tests/<int:pk>/import-csv/', views.TestImportQuestionsCsvAPIView.as_view(), name='api_test_import_csv'),
    path('attempts/<int:pk>/', views.AttemptResultsAPIView.as_view(), name='api_attempt_results'),

    # Static / Overview Info & Platform Stats
    path('info/jft/', views.JftInfoAPIView.as_view(), name='api_jft_info'),
    path('info/ssw/', views.SswInfoAPIView.as_view(), name='api_ssw_info'),
    path('stats/', views.PlatformStatsAPIView.as_view(), name='api_platform_stats'),

    # Authentication & User Profile
    path('auth/send-otp/', views.SendRegistrationOTPAPIView.as_view(), name='api_send_otp'),
    path('auth/verify-otp/', views.VerifyRegistrationOTPAPIView.as_view(), name='api_verify_otp'),
    path('auth/resend-otp/', views.ResendRegistrationOTPAPIView.as_view(), name='api_resend_otp'),
    path('auth/register/', views.RegisterAPIView.as_view(), name='api_register'),
    path('auth/signup/', views.RegisterAPIView.as_view(), name='api_signup'),
    path('auth/login/', views.LoginAPIView.as_view(), name='api_login'),
    path('auth/google/', views.GoogleAuthAPIView.as_view(), name='api_google_auth'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='api_token_refresh'),
    path('auth/me/', views.MeAPIView.as_view(), name='api_me'),
    path('auth/profile/', views.ProfileAPIView.as_view(), name='api_profile'),
    path('auth/confirm-country/', views.ConfirmCountryAPIView.as_view(), name='api_confirm_country'),
    path('auth/detect-country/', views.DetectCountryAPIView.as_view(), name='api_detect_country'),
    path('auth/forgot-password/', views.ForgotPasswordAPIView.as_view(), name='api_forgot_password'),
    path('auth/reset-password/', views.ResetPasswordAPIView.as_view(), name='api_reset_password'),
    path('auth/my-results/', views.MyResultsAPIView.as_view(), name='api_my_results'),



    # Leaderboard & Rankings
    path('leaderboard/', views.LeaderboardAPIView.as_view(), name='api_leaderboard'),
    path('candidates/<str:username>/', views.CandidatePublicProfileAPIView.as_view(), name='api_candidate_public_profile'),
    path('profile/<str:username>/', views.CandidatePublicProfileAPIView.as_view(), name='api_candidate_public_profile_alias'),

    # Notices & Study Materials
    path('notices/', views.NoticeListAPIView.as_view(), name='api_notices_list'),
    path('notices/<int:pk>/', views.NoticeDetailAPIView.as_view(), name='api_notice_detail'),
    path('notices/<int:pk>/download/', views.NoticeDownloadAPIView.as_view(), name='api_notice_download'),

    # Game Zone & Arcade
    path('games/profile/', views.GameProfileAPIView.as_view(), name='api_game_profile'),
    path('games/sync/', views.GameProgressSyncAPIView.as_view(), name='api_game_sync'),
    path('games/leaderboard/', views.GameLeaderboardAPIView.as_view(), name='api_game_leaderboard'),

    # Curriculum & Study Hub (Lesson-wise Vocab & Kanji with EN/BN)
    path('curriculum/lessons/', views.CurriculumLessonListAPIView.as_view(), name='api_curriculum_lessons_list'),
    path('curriculum/lessons/<int:pk>/', views.CurriculumLessonDetailAPIView.as_view(), name='api_curriculum_lesson_detail'),
    path('curriculum/search/', views.CurriculumSearchAPIView.as_view(), name='api_curriculum_search'),

    # Books & Interactive PDF Study Reader
    path('books/', views.ExamBookListAPIView.as_view(), name='api_books_list'),
    path('books/languages/', views.ExamBookLanguagesAPIView.as_view(), name='api_books_languages'),
    path('books/<int:pk>/', views.ExamBookDetailAPIView.as_view(), name='api_book_detail'),

    # Hero Banner Moving Slides
    path('banners/', views.HeroBannerListAPIView.as_view(), name='api_banners_list'),

    # Candidate Support Chat System
    path('chat/thread/', views.SupportChatThreadAPIView.as_view(), name='api_support_chat_thread'),
    path('chat/send/', views.SupportChatSendAPIView.as_view(), name='api_support_chat_send'),
    path('chat/read/', views.SupportChatMarkReadAPIView.as_view(), name='api_support_chat_read'),

    # B2B2C Partner Schools & LPK Ecosystem
    path('partners/', views.PartnerPublicListAPIView.as_view(), name='api_partners_list'),
    path('partners/register-school/', views.PartnerSchoolSelfSetupAPIView.as_view(), name='api_partner_register_school'),
    path('partners/join/', views.PartnerSchoolJoinAPIView.as_view(), name='api_partner_join'),
    path('partners/leave/', views.PartnerSchoolLeaveAPIView.as_view(), name='api_partner_leave'),
    path('partners/apply/', views.PartnerApplicationCreateAPIView.as_view(), name='api_partner_apply'),
    path('partners/<slug:slug>/info/', views.PartnerSchoolPublicInfoAPIView.as_view(), name='api_partner_info'),
    path('partners/<slug:slug>/dashboard/', views.PartnerSchoolDashboardAPIView.as_view(), name='api_partner_dashboard'),
    path('partners/<slug:slug>/manage/', views.PartnerSchoolManageAPIView.as_view(), name='api_partner_manage'),
    path('partners/<slug:slug>/classroom/', views.PartnerStudentClassroomAPIView.as_view(), name='api_partner_classroom'),

    # One-Click Setup Trigger & Admin Helpers
    path('setup-database/', views.SetupDatabaseAPIView.as_view(), name='api_setup_database'),
    path('run-migration/', views.RunMigrationAPIView.as_view(), name='api_run_migration'),
    path('admin/auto-upload/', views.AdminAutoUploadAPIView.as_view(), name='api_admin_auto_upload'),
    path('admin/login-analytics/', views.AdminLoginAnalyticsAPIView.as_view(), name='api_admin_login_analytics'),

    # JLPT Mock Test Hub (N5–N1) & Short Placement Level Checker
    path('jlpt/overview/', jlpt_views.JLPTOverviewAPIView.as_view(), name='api_jlpt_overview'),
    path('jlpt/sets/', jlpt_views.JLPTSetListAPIView.as_view(), name='api_jlpt_sets'),
    path('jlpt/sets/<int:pk>/', jlpt_views.JLPTSetDetailAPIView.as_view(), name='api_jlpt_set_detail'),
    path('jlpt/sets/<int:pk>/submit/', jlpt_views.JLPTSetSubmitAPIView.as_view(), name='api_jlpt_set_submit'),
    path('jlpt/placement-test/', jlpt_views.JLPTPlacementTestAPIView.as_view(), name='api_jlpt_placement_test'),
    path('jlpt/placement-test/submit/', jlpt_views.JLPTPlacementTestAPIView.as_view(), name='api_jlpt_placement_submit'),

    # Learn Japanese Topics (23 Topics -> Day/Part Lessons -> 7-Language Words)
    path('learn/topics/', learn_views.LearnTopicListAPIView.as_view(), name='api_learn_topics'),
    path('learn/topics/<slug:slug>/', learn_views.LearnTopicDetailAPIView.as_view(), name='api_learn_topic_detail'),

    # JFT-Basic Section-Wise Randomized Mock Tests (Anti-Repeat)
    path('jft/sections/summary/', jft_section_views.JftSectionSummaryAPIView.as_view(), name='api_jft_sections_summary'),
    path('jft/sections/<str:section>/start/', jft_section_views.JftSectionStartAPIView.as_view(), name='api_jft_section_start'),
    path('jft/sections/<str:section>/submit/', jft_section_views.JftSectionSubmitAPIView.as_view(), name='api_jft_section_submit'),

    # Student Portal & Sensei Course/Video Studio
    path('student/portal/', portal_views.StudentPortalOverviewAPIView.as_view(), name='api_student_portal'),
    path('student/portal/lessons/<int:lesson_id>/progress/', portal_views.StudentLessonProgressAPIView.as_view(), name='api_student_lesson_progress'),
    path('student/portal/courses/<int:course_id>/discussions/', portal_views.StudentCourseDiscussionAPIView.as_view(), name='api_student_course_discussions'),
    path('partners/<slug:slug>/studio/', portal_views.SenseiStudioAPIView.as_view(), name='api_sensei_studio'),
    path('partners/<slug:slug>/studio/action/', portal_views.SenseiStudioActionAPIView.as_view(), name='api_sensei_studio_action'),

    # Auto-Compressed WebP Profile Avatar & Admin-Controlled Smart Popups
    path('auth/profile/avatar/', portal_views.ProfileAvatarAPIView.as_view(), name='api_profile_avatar'),
    path('popups/active/', portal_views.ActivePopupNoticeAPIView.as_view(), name='api_active_popup'),

    # Unified Study Points, Quests, Achievements & Top-10 Rank Broadcasts
    path('gamification/summary/', gamification_views.GamificationSummaryAPIView.as_view(), name='api_gamification_summary'),
    path('gamification/claim/', gamification_views.GamificationClaimQuestAPIView.as_view(), name='api_gamification_claim'),
    path('gamification/track-activity/', gamification_views.GamificationTrackActivityAPIView.as_view(), name='api_gamification_track_activity'),
    path('gamification/celebrations/ack/', gamification_views.GamificationAckCelebrationsAPIView.as_view(), name='api_gamification_ack_celebrations'),
    path('gamification/broadcasts/', gamification_views.RankBroadcastListAPIView.as_view(), name='api_gamification_broadcasts'),
    path('gamification/post-exam/', gamification_views.PostExamCheckinAPIView.as_view(), name='api_gamification_post_exam'),
    path('gamification/hall-of-fame/', gamification_views.HallOfFameAPIView.as_view(), name='api_gamification_hall_of_fame'),
    path('gamification/process-post-exam/', gamification_views.ProcessPostExamFollowupsAPIView.as_view(), name='api_gamification_process_post_exam'),

    # Daily Scheduled Live Exams (JFT-Basic & JLPT conducted in JFT CBT UI)
    path('live-exams/', live_exam_views.LiveExamHubAPIView.as_view(), name='api_live_exams_hub'),
    path('live-exams/notifications/', live_exam_views.LiveExamNotificationsAPIView.as_view(), name='api_live_exam_notifications'),
    path('live-exams/notifications/read/', live_exam_views.LiveExamNotificationsReadAPIView.as_view(), name='api_live_exam_notifications_read'),
    path('live-exams/send-reminders/', live_exam_views.LiveExamSendRemindersAPIView.as_view(), name='api_live_exam_send_reminders'),
    path('live-exams/<int:pk>/register/', live_exam_views.LiveExamRegisterAPIView.as_view(), name='api_live_exam_register'),
    path('live-exams/<int:pk>/start/', live_exam_views.LiveExamStartAPIView.as_view(), name='api_live_exam_start'),
    path('live-exams/<int:pk>/submit/', live_exam_views.LiveExamSubmitAPIView.as_view(), name='api_live_exam_submit'),
    path('live-exams/<int:pk>/leaderboard/', live_exam_views.LiveExamLeaderboardAPIView.as_view(), name='api_live_exam_leaderboard'),
    path('live-exams/<int:pk>/results/', live_exam_views.LiveExamResultsAPIView.as_view(), name='api_live_exam_results'),
    # Partner Academy Exclusive Live Exams (Sensei & Enrolled Students)
    path('partners/<slug:slug>/live-exams/', live_exam_views.PartnerLiveExamListCreateAPIView.as_view(), name='api_partner_live_exams'),
    path('partners/<slug:slug>/live-exams/<int:pk>/action/', live_exam_views.PartnerLiveExamActionAPIView.as_view(), name='api_partner_live_exam_action'),
]




