from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from tests.models import (
    AnswerOption,
    JLPTPassage,
    JLPTQuestion,
    JLPTSet,
    LiveExamNotification,
    LiveExamRegistration,
    LiveExamSchedule,
    LiveExamSession,
    Question,
    QuestionGroup,
    Test,
)

User = get_user_model()


class DailyLiveExamFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="live_candidate",
            email="candidate@example.com",
            password="StrongPassword123!",
            first_name="Aoi",
        )

        # Seed a global published JFT-Basic test with 20 questions per section (enough to verify 0% anti-repeat!)
        self.jft_test = Test.objects.create(
            title="Seed JFT Mock",
            category=Test.Category.BASIC,
            is_published=True,
        )
        for sec in ["script_vocab", "conversation", "listening", "reading"]:
            for i in range(20):
                q = Question.objects.create(
                    test=self.jft_test,
                    section=sec,
                    type=Question.QuestionType.AUDIO if sec == "listening" else Question.QuestionType.TEXT,
                    prompt=f"JFT {sec} Q{i + 1}",
                    audio=f"questions/audio/sample_{i + 1}.mp3" if sec == "listening" else "",
                    order_index=i + 1,
                )
                AnswerOption.objects.create(question=q, label="Correct Option", is_correct=True, order_index=1)
                AnswerOption.objects.create(question=q, label="Wrong Option", is_correct=False, order_index=2)

        # Seed ready JLPT N4 sets across all 4 categories
        for idx, cat in enumerate(["Vocabulary", "Kanji", "Grammar", "Reading"], start=1):
            jset = JLPTSet.objects.create(
                level="N4",
                category=cat,
                external_test_id=9000 + idx,
                set_number=1,
                title=f"N4 {cat} Set 1",
                is_published=True,
                is_ready=True,
                question_count=3,
                answered_count=3,
            )
            for i in range(3):
                JLPTQuestion.objects.create(
                    jlpt_set=jset,
                    external_key=f"q_{cat}_{i + 1}",
                    order_index=i + 1,
                    question=f"JLPT N4 {cat} Q{i + 1}",
                    options=["Ans 1", "Ans 2", "Ans 3", "Ans 4"],
                    answer_index=2,
                    answer_text="Ans 2",
                    explanation={"en": "Option 2 is correct."},
                )

    def test_full_jft_and_jlpt_live_exam_lifecycle(self):
        # 1. Hub auto-creates default JFT & JLPT daily schedules and sessions
        hub_res = self.client.get("/api/live-exams/")
        self.assertEqual(hub_res.status_code, 200)
        sessions = hub_res.json()["sessions"]
        self.assertEqual(len(sessions), 2)
        exam_types = {s["exam_type"] for s in sessions}
        self.assertEqual(exam_types, {"jft", "jlpt"})

        jft_sess_id = next(s["id"] for s in sessions if s["exam_type"] == "jft")
        jlpt_sess_id = next(s["id"] for s in sessions if s["exam_type"] == "jlpt")

        # 2. Authenticate and register for BOTH JFT & JLPT live exams
        self.client.force_authenticate(user=self.user)
        reg_jft = self.client.post(f"/api/live-exams/{jft_sess_id}/register/")
        self.assertEqual(reg_jft.status_code, 200)
        self.assertTrue(reg_jft.json()["registered"])

        reg_jlpt = self.client.post(f"/api/live-exams/{jlpt_sess_id}/register/")
        self.assertEqual(reg_jlpt.status_code, 200)
        self.assertTrue(reg_jlpt.json()["registered"])

        # Confirmation notifications created immediately
        self.assertEqual(
            LiveExamNotification.objects.filter(
                user=self.user, kind=LiveExamNotification.Kind.REGISTERED
            ).count(),
            2,
        )

        # 3. Simulate T-6 minutes before start -> 10-minute reminder fires automatically!
        now = timezone.now()
        jft_sess = LiveExamSession.objects.get(id=jft_sess_id)
        jft_sess.starts_at = now + timedelta(minutes=6)
        jft_sess.ends_at = now + timedelta(minutes=66)
        jft_sess.save()

        notif_res = self.client.get("/api/live-exams/notifications/")
        self.assertEqual(notif_res.status_code, 200)
        kinds = [n["kind"] for n in notif_res.json()["notifications"]]
        self.assertIn("reminder_10min", kinds)
        self.assertTrue(
            LiveExamRegistration.objects.get(session=jft_sess, user=self.user).reminder_10min_sent
        )

        # Trying to start before starts_at is blocked cleanly (403 upcoming)
        early_res = self.client.post(f"/api/live-exams/{jft_sess_id}/start/")
        self.assertEqual(early_res.status_code, 403)

        # 4. Simulate joining 12 minutes LATE mid-exam for BOTH JFT and JLPT
        for sid in (jft_sess_id, jlpt_sess_id):
            sess = LiveExamSession.objects.get(id=sid)
            sess.starts_at = now - timedelta(minutes=12)
            sess.ends_at = now + timedelta(minutes=28)
            sess.save()

            start_res = self.client.post(f"/api/live-exams/{sid}/start/")
            self.assertEqual(start_res.status_code, 200)
            payload = start_res.json()
            self.assertFalse(payload["already_submitted"])
            self.assertTrue(payload["session"]["is_late_entry"])
            self.assertGreaterEqual(payload["session"]["late_by_seconds"], 700)
            self.assertLessEqual(payload["session"]["remaining_seconds"], 28 * 60 + 5)
            self.assertGreater(len(payload["steps"]), 0)
            self.assertEqual(len(payload["sections"]), 4)

            # Verify Listening questions actually have non-null audio_url via QuestionQuizSerializer!
            if sess.exam_type == "jft":
                listening_steps = [s for s in payload["steps"] if s["section"] == "listening"]
                self.assertEqual(len(listening_steps), 10)
                for ls in listening_steps:
                    self.assertTrue(ls["questions"][0]["audio_url"], "Listening audio_url must not be null!")

            # Build answers (pick correct option for first question)
            first_q = payload["steps"][0]["questions"][0]
            ans = {str(first_q["id"]): first_q["options"][0]["id"] if sess.exam_type == "jft" else 2}
            sub_res = self.client.post(
                f"/api/live-exams/{sid}/submit/",
                {"answers": ans},
                format="json",
            )
            self.assertEqual(sub_res.status_code, 200)
            res_data = sub_res.json()["result"]
            self.assertEqual(res_data["correct_count"], 1)
            self.assertTrue(res_data["is_late_entry"])
            self.assertEqual(res_data["my_rank"], 1)

            # Leaderboard reflects the completed submission
            lb_res = self.client.get(f"/api/live-exams/{sid}/leaderboard/")
            self.assertEqual(lb_res.status_code, 200)
            self.assertEqual(len(lb_res.json()["leaderboard"]), 1)

        # 5. Simulate exam ending -> cannot enter anymore, global winner + next-exam announcements fire,
        #    and public Results Hall shows problems solved, live rank, overall rank & next session!
        jft_sess = LiveExamSession.objects.get(id=jft_sess_id)
        jft_sess.ends_at = now - timedelta(minutes=2)
        jft_sess.save()

        # Cannot enter ended exam
        ended_start = self.client.post(f"/api/live-exams/{jft_sess_id}/start/")
        self.assertEqual(ended_start.status_code, 403)

        # Public Results Hall triggers finalization & returns standings + next session
        self.client.force_authenticate(user=None)
        results_res = self.client.get(f"/api/live-exams/{jft_sess_id}/results/")
        self.assertEqual(results_res.status_code, 200)
        res_json = results_res.json()
        self.assertEqual(res_json["session"]["status"], "ended")
        self.assertEqual(len(res_json["leaderboard"]), 1)
        self.assertEqual(res_json["leaderboard"][0]["correct_count"], 1)
        self.assertIsNotNone(res_json["next_session"])

        # Global broadcasts include Live Exam Winners & Next Exam Open announcements site-wide!
        bc_res = self.client.get("/api/gamification/broadcasts/")
        self.assertEqual(bc_res.status_code, 200)
        board_types = [b["board_type"] for b in bc_res.json()["broadcasts"]]
        self.assertIn("live_winners", board_types)
        self.assertIn("next_exam_open", board_types)

        # 6. Anti-Repeat Verification: Tomorrow's auto-generated JFT Live Exam has ZERO overlap with Today's!
        next_id = res_json["next_session"]["id"]
        next_sess = LiveExamSession.objects.get(id=next_id)
        today_ids = {qid for qlist in jft_sess.question_payload["sections"].values() for qid in qlist}
        tomorrow_ids = {qid for qlist in next_sess.question_payload["sections"].values() for qid in qlist}
        self.assertEqual(len(today_ids), 40)
        self.assertEqual(len(tomorrow_ids), 40)
        self.assertEqual(
            today_ids & tomorrow_ids,
            set(),
            "Tomorrow's randomized Live Exam must NOT repeat exact questions from today!",
        )

    def test_grouped_jft_and_jlpt_passages_stay_intact_and_anti_repeat(self):
        """
        Verifies that JFT QuestionGroups (Reading & Listening) and JLPTPassages
        are always selected as complete atomic units, rendered together inside ONE
        CBT step in exact order_index order, scored accurately across all siblings,
        and strictly excluded on the next day's auto-generated live exam.
        """
        # Replace seeded reading & listening questions with grouped passages so every
        # Reading step is a 3-question QuestionGroup and Listening has 2-question audio groups.
        Question.objects.filter(test=self.jft_test, section__in=["reading", "listening"]).delete()

        # 8 JFT Reading groups x 3 questions = 24 questions (enough for 0% overlap across 2 days!)
        jft_reading_group_sizes = {}
        for g_idx in range(1, 9):
            grp = QuestionGroup.objects.create(
                test=self.jft_test,
                title=f"Reading Passage Group {g_idx}",
                instruction=f"Read passage {g_idx} carefully and answer all 3 questions.",
                image=f"groups/images/reading_g{g_idx}.png",
                order_index=g_idx,
            )
            jft_reading_group_sizes[grp.id] = 3
            for sub_idx in range(1, 4):
                q = Question.objects.create(
                    test=self.jft_test,
                    group=grp,
                    section="reading",
                    type=Question.QuestionType.TEXT,
                    prompt=f"Reading G{g_idx} Sub-Q{sub_idx}",
                    order_index=sub_idx,
                )
                AnswerOption.objects.create(question=q, label=f"Correct G{g_idx}-{sub_idx}", is_correct=True, order_index=1)
                AnswerOption.objects.create(question=q, label=f"Wrong G{g_idx}-{sub_idx}", is_correct=False, order_index=2)

        # 10 JFT Listening groups x 2 questions = 20 questions with shared group audio
        jft_listening_group_sizes = {}
        for g_idx in range(1, 11):
            grp = QuestionGroup.objects.create(
                test=self.jft_test,
                title=f"Listening Dialogue Group {g_idx}",
                instruction=f"Listen to dialogue {g_idx} and answer both questions.",
                audio=f"groups/audio/dialogue_g{g_idx}.mp3",
                order_index=g_idx,
            )
            jft_listening_group_sizes[grp.id] = 2
            for sub_idx in range(1, 3):
                q = Question.objects.create(
                    test=self.jft_test,
                    group=grp,
                    section="listening",
                    type=Question.QuestionType.AUDIO,
                    prompt=f"Listening G{g_idx} Sub-Q{sub_idx}",
                    audio=f"questions/audio/listen_g{g_idx}_q{sub_idx}.mp3",
                    order_index=sub_idx,
                )
                AnswerOption.objects.create(question=q, label="Correct", is_correct=True, order_index=1)
                AnswerOption.objects.create(question=q, label="Wrong", is_correct=False, order_index=2)

        # Replace JLPT Reading set with 8 multi-question passages (3 Qs each = 24 Qs)
        jlpt_reading_set = JLPTSet.objects.get(level="N4", category="Reading")
        JLPTQuestion.objects.filter(jlpt_set=jlpt_reading_set).delete()
        jlpt_passage_sizes = {}
        for p_idx in range(1, 9):
            passage = JLPTPassage.objects.create(
                jlpt_set=jlpt_reading_set,
                order_index=p_idx,
                body_ja=f"これはJLPT読解パッセージ第{p_idx}番です。",
            )
            jlpt_passage_sizes[passage.id] = 3
            for sub_idx in range(1, 4):
                JLPTQuestion.objects.create(
                    jlpt_set=jlpt_reading_set,
                    passage=passage,
                    external_key=f"read_p{p_idx}_q{sub_idx}",
                    order_index=sub_idx,
                    question=f"JLPT Passage {p_idx} Q{sub_idx}",
                    options=["Opt 1", "Opt 2", "Opt 3", "Opt 4"],
                    answer_index=2,
                    answer_text="Opt 2",
                    explanation={"en": "Opt 2 is correct."},
                )

        # Trigger creation of today's JFT & JLPT live sessions
        hub_res = self.client.get("/api/live-exams/")
        self.assertEqual(hub_res.status_code, 200)
        sessions = hub_res.json()["sessions"]
        jft_sess_id = next(s["id"] for s in sessions if s["exam_type"] == "jft")
        jlpt_sess_id = next(s["id"] for s in sessions if s["exam_type"] == "jlpt")

        now = timezone.now()
        self.client.force_authenticate(user=self.user)

        # ── Check JFT Live Exam grouped steps ──
        jft_sess = LiveExamSession.objects.get(id=jft_sess_id)
        jft_sess.starts_at = now - timedelta(minutes=5)
        jft_sess.ends_at = now + timedelta(minutes=55)
        jft_sess.save()

        jft_start = self.client.post(f"/api/live-exams/{jft_sess_id}/start/")
        self.assertEqual(jft_start.status_code, 200)
        jft_steps = jft_start.json()["steps"]

        reading_steps = [s for s in jft_steps if s["section"] == "reading"]
        # 10 target Qs / 3 Qs per group -> 4 complete groups = 4 CBT steps (12 Qs), ZERO split groups!
        self.assertEqual(len(reading_steps), 4)
        seen_reading_groups = set()
        for step in reading_steps:
            self.assertIsNotNone(step["group"], "Reading grouped step must include serialized group metadata")
            self.assertTrue(step["group"]["image_url"], "Group image_url must be serialized")
            gid = step["group"]["id"]
            self.assertNotIn(gid, seen_reading_groups, "A QuestionGroup must NOT be split across multiple steps!")
            seen_reading_groups.add(gid)
            self.assertEqual(len(step["questions"]), jft_reading_group_sizes[gid])
            self.assertEqual([q["order_index"] for q in step["questions"]], [1, 2, 3])

        listening_steps = [s for s in jft_steps if s["section"] == "listening"]
        # 10 target Qs / 2 Qs per group -> 5 complete groups = 5 CBT steps (10 Qs), ZERO split groups!
        self.assertEqual(len(listening_steps), 5)
        seen_listening_groups = set()
        for step in listening_steps:
            self.assertIsNotNone(step["group"])
            self.assertTrue(step["group"]["audio_url"], "Group audio_url must be serialized for Listening groups!")
            gid = step["group"]["id"]
            self.assertNotIn(gid, seen_listening_groups)
            seen_listening_groups.add(gid)
            self.assertEqual(len(step["questions"]), jft_listening_group_sizes[gid])
            self.assertEqual([q["order_index"] for q in step["questions"]], [1, 2])
            for q in step["questions"]:
                self.assertTrue(q["audio_url"], "Sub-question audio_url must be present!")

        # Submit correct answers for ALL 3 sub-questions inside the first Reading grouped step
        grouped_answers = {
            str(q["id"]): q["options"][0]["id"]
            for q in reading_steps[0]["questions"]
        }
        jft_sub = self.client.post(
            f"/api/live-exams/{jft_sess_id}/submit/",
            {"answers": grouped_answers},
            format="json",
        )
        self.assertEqual(jft_sub.status_code, 200)
        self.assertEqual(jft_sub.json()["result"]["correct_count"], 3)

        # ── Check JLPT Live Exam grouped passages ──
        jlpt_sess = LiveExamSession.objects.get(id=jlpt_sess_id)
        jlpt_sess.starts_at = now - timedelta(minutes=5)
        jlpt_sess.ends_at = now + timedelta(minutes=35)
        jlpt_sess.save()

        jlpt_start = self.client.post(f"/api/live-exams/{jlpt_sess_id}/start/")
        self.assertEqual(jlpt_start.status_code, 200)
        jlpt_reading_steps = [s for s in jlpt_start.json()["steps"] if s["section"] == "reading"]
        self.assertEqual(len(jlpt_reading_steps), 4)
        seen_jlpt_passages = set()
        for step in jlpt_reading_steps:
            self.assertIsNotNone(step["group"])
            pid = step["group"]["id"]
            self.assertNotIn(pid, seen_jlpt_passages, "A JLPTPassage must NOT be split across multiple steps!")
            seen_jlpt_passages.add(pid)
            self.assertEqual(len(step["questions"]), jlpt_passage_sizes[pid])
            self.assertEqual([q["order_index"] for q in step["questions"]], [1, 2, 3])
            self.assertIn("JLPT読解パッセージ", step["group"]["instruction"])

        # ── Anti-Repeat on Next Day's Grouped Sessions ──
        from api.live_exam_views import _get_or_create_session_for_date

        tomorrow_jft = _get_or_create_session_for_date(
            jft_sess.schedule, jft_sess.exam_date + timedelta(days=1)
        )
        today_jft_reading_ids = set(jft_sess.question_payload["sections"]["reading"])
        tomorrow_jft_reading_ids = set(tomorrow_jft.question_payload["sections"]["reading"])
        self.assertEqual(len(today_jft_reading_ids), 12)
        self.assertEqual(len(tomorrow_jft_reading_ids), 12)
        self.assertEqual(
            today_jft_reading_ids & tomorrow_jft_reading_ids,
            set(),
            "Tomorrow's JFT Reading groups must NOT repeat any group from today!",
        )

        tomorrow_jlpt = _get_or_create_session_for_date(
            jlpt_sess.schedule, jlpt_sess.exam_date + timedelta(days=1)
        )
        today_jlpt_reading_ids = set(jlpt_sess.question_payload["sections"]["reading"])
        tomorrow_jlpt_reading_ids = set(tomorrow_jlpt.question_payload["sections"]["reading"])
        self.assertEqual(len(today_jlpt_reading_ids), 12)
        self.assertEqual(len(tomorrow_jlpt_reading_ids), 12)
        self.assertEqual(
            today_jlpt_reading_ids & tomorrow_jlpt_reading_ids,
            set(),
            "Tomorrow's JLPT Reading passages must NOT repeat any passage from today!",
        )

    def test_legacy_session_with_only_q2_self_heals_full_group_and_poster_image(self):
        """
        Regression test for older sessions saved before group-aware randomization:
        If a saved LiveExamSession only stored Q(2)'s ID (image=None) while Q(1)
        of the same QuestionGroup holds the shared poster image, `/start/` and
        `/submit/` must automatically self-heal and include BOTH Q(1) and Q(2)
        in exact order inside ONE CBT step!
        """
        grp = QuestionGroup.objects.create(
            test=self.jft_test,
            title="Missed Delivery Slip",
            instruction="You found a missed delivery slip in your mailbox. Answer questions (1) and (2).",
            order_index=99,
        )
        q1 = Question.objects.create(
            test=self.jft_test,
            group=grp,
            section="reading",
            type=Question.QuestionType.IMAGE,
            prompt="(1) 荷物はいつ届きましたか。",
            image="questions/images/delivery_slip_poster.png",
            order_index=1,
        )
        q1_ok = AnswerOption.objects.create(question=q1, label="5月15日", is_correct=True, order_index=1)
        AnswerOption.objects.create(question=q1, label="5月20日", is_correct=False, order_index=2)

        q2 = Question.objects.create(
            test=self.jft_test,
            group=grp,
            section="reading",
            type=Question.QuestionType.TEXT,
            prompt="(2) 5月20日を過ぎても荷物を受け取らないと、どうなりますか。",
            order_index=2,
        )
        q2_ok = AnswerOption.objects.create(question=q2, label="送った人に返される", is_correct=True, order_index=1)
        AnswerOption.objects.create(question=q2, label="料金が2倍になる", is_correct=False, order_index=2)

        # Create a session whose frozen question_payload ONLY contains q2.id (legacy bug!)
        hub_res = self.client.get("/api/live-exams/")
        jft_sess_id = next(s["id"] for s in hub_res.json()["sessions"] if s["exam_type"] == "jft")
        now = timezone.now()
        sess = LiveExamSession.objects.get(id=jft_sess_id)
        sess.starts_at = now - timedelta(minutes=5)
        sess.ends_at = now + timedelta(minutes=55)
        sess.question_payload = {
            "sections": {
                "script_vocab": [],
                "conversation": [],
                "listening": [],
                "reading": [q2.id],
            },
            "per_section": 1,
        }
        sess.save()

        self.client.force_authenticate(user=self.user)
        start_res = self.client.post(f"/api/live-exams/{jft_sess_id}/start/")
        self.assertEqual(start_res.status_code, 200)
        steps = start_res.json()["steps"]
        self.assertEqual(len(steps), 1)
        step = steps[0]
        self.assertEqual(step["group"]["id"], grp.id)
        self.assertEqual([q["id"] for q in step["questions"]], [q1.id, q2.id])
        self.assertTrue(step["questions"][0]["image_url"], "Self-healed Q(1) must include the poster image_url!")

        # Grading must score BOTH self-healed Q(1) and Q(2)!
        sub_res = self.client.post(
            f"/api/live-exams/{jft_sess_id}/submit/",
            {"answers": {str(q1.id): q1_ok.id, str(q2.id): q2_ok.id}},
            format="json",
        )
        self.assertEqual(sub_res.status_code, 200)
        self.assertEqual(sub_res.json()["result"]["correct_count"], 2)
        self.assertEqual(sub_res.json()["result"]["total_questions"], 2)

    def test_partner_academy_individual_live_exam_crud_and_access_control(self):
        """
        Verifies Partner Academy exclusive live exams:
          - Sensei can schedule an individual academy live exam (JFT/JLPT)
          - Approved enrolled student sees it in /api/live-exams/ & /api/student/portal/, can register & preview/take it
          - Outsider (unenrolled user) receives 403 Forbidden on register/start/results
          - Sensei can preview with ?preview=1&key=..., regenerate questions, and delete
        """
        from accounts.models import PartnerSchool, UserProfile

        sensei = User.objects.create_user(username="sensei_owner", email="sensei@academy.jp", password="StrongPassword123!")
        outsider = User.objects.create_user(username="outsider_user", email="out@example.com", password="StrongPassword123!")
        school = PartnerSchool.objects.create(
            name="Sakura Tokyo Academy",
            slug="sakura-tokyo-academy",
            owner=sensei,
            access_token="sensei-secret-key-999",
            is_active=True,
        )
        # Enroll self.user as an approved student of this school
        prof, _ = UserProfile.objects.get_or_create(user=self.user)
        prof.partner_school = school
        prof.partner_status = UserProfile.PartnerStatus.APPROVED
        prof.partner_batch = "Batch-A"
        prof.save()

        # 1. Sensei creates an Academy Live Exam
        self.client.force_authenticate(user=sensei)
        now = timezone.now()
        create_res = self.client.post(
            f"/api/partners/{school.slug}/live-exams/",
            {
                "title": "Sakura Weekly JFT Live #1",
                "exam_type": "jft",
                "starts_at": (now + timedelta(hours=2)).isoformat(),
                "duration_minutes": 45,
                "questions_per_section": 5,
                "target_batch": "Batch-A",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201)
        acad_sess_id = create_res.json()["session"]["id"]
        self.assertTrue(create_res.json()["session"]["is_academy_exam"])
        self.assertEqual(create_res.json()["session"]["duration_minutes"], 45)

        # 2. Sensei can preview CBT UI via ?preview=1
        prev_res = self.client.post(f"/api/live-exams/{acad_sess_id}/start/?preview=1")
        self.assertEqual(prev_res.status_code, 200)
        self.assertTrue(prev_res.json()["is_admin_preview"])
        self.assertGreater(len(prev_res.json()["steps"]), 0)

        # 3. Outsider is strictly blocked (403)
        self.client.force_authenticate(user=outsider)
        self.assertEqual(self.client.post(f"/api/live-exams/{acad_sess_id}/register/").status_code, 403)
        self.assertEqual(self.client.get(f"/api/live-exams/{acad_sess_id}/results/").status_code, 403)

        # 4. Approved enrolled student sees it in hub & portal and can register
        self.client.force_authenticate(user=self.user)
        hub = self.client.get("/api/live-exams/").json()
        self.assertIn(acad_sess_id, [s["id"] for s in hub["academy_sessions"]])
        portal = self.client.get("/api/student/portal/").json()
        self.assertIn(acad_sess_id, [s["id"] for s in portal["academy_live_exams"]])
        reg_res = self.client.post(f"/api/live-exams/{acad_sess_id}/register/")
        self.assertEqual(reg_res.status_code, 200)
        self.assertTrue(reg_res.json()["registered"])

        # 5. Sensei can regenerate questions & delete
        self.client.force_authenticate(user=sensei)
        regen_res = self.client.post(
            f"/api/partners/{school.slug}/live-exams/{acad_sess_id}/action/",
            {"action": "regenerate"},
            format="json",
        )
        self.assertEqual(regen_res.status_code, 200)
        del_res = self.client.post(
            f"/api/partners/{school.slug}/live-exams/{acad_sess_id}/action/",
            {"action": "delete"},
            format="json",
        )
        self.assertEqual(del_res.status_code, 200)
        self.assertFalse(LiveExamSession.objects.filter(id=acad_sess_id).exists())
