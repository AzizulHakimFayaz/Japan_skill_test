from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from tests.models import (
    AnswerOption,
    JLPTQuestion,
    JLPTSet,
    LiveExamNotification,
    LiveExamRegistration,
    LiveExamSession,
    Question,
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
