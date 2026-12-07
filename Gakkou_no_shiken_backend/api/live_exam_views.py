"""
Daily Scheduled Live Exam Arena APIs (JFT-Basic & JLPT conducted in the JFT 4-Section CBT UI).

Features:
  - Admin-configurable daily time, duration, questions per section, and JLPT level (LiveExamSchedule)
  - Deterministic daily randomized 4-section exam generation (LiveExamSession) so all candidates get the same fair paper
  - Candidate registration + immediate confirmation notification & email
  - Automatic 10-minute pre-exam reminder notification & email
  - Mid-exam late entry allowed with exact late_by_seconds notice + synced remaining live clock
  - Live exam grading (JFT 10-250 CEFR scale / JLPT 0-180 scale) + daily leaderboard

Endpoints:
  GET  /api/live-exams/                         -> Today's/Next JFT & JLPT live exams, status, registration & leaderboard
  POST /api/live-exams/<pk>/register/           -> Register for a live exam session (+ confirmation notification & email)
  POST /api/live-exams/<pk>/start/              -> Enter live exam (allows late entry, returns 4-section CBT quiz + live clock)
  POST /api/live-exams/<pk>/submit/             -> Submit answers, grade, compute rank & return detailed review
  GET  /api/live-exams/<pk>/leaderboard/        -> Live exam standings for a session
  GET  /api/live-exams/notifications/           -> User's live exam notifications (also triggers due T-10min reminders)
  POST /api/live-exams/notifications/read/      -> Mark live exam notifications as read
  POST /api/live-exams/send-reminders/          -> Cron-friendly endpoint to dispatch T-10min alerts
"""

import datetime
import random
from datetime import timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo

from django.conf import settings
from django.core.mail import send_mail
from django.db import IntegrityError
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.emails import get_frontend_base_url
from accounts.models import PartnerNotification, PartnerSchool, UserPointEvent, UserProfile
from tests.models import (
    JLPTQuestion,
    LiveExamAnnouncement,
    LiveExamAttempt,
    LiveExamNotification,
    LiveExamRegistration,
    LiveExamSchedule,
    LiveExamSession,
    Question,
    Test,
)
from .serializers import (
    QuestionGroupSerializer,
    QuestionQuizSerializer,
    get_absolute_media_url,
)

JFT_SECTION_DEFS = [
    {"key": "script_vocab", "name": "Script and Vocabulary", "short": "Scri..."},
    {"key": "conversation", "name": "Conversation and Expression", "short": "Co..."},
    {"key": "listening", "name": "Listening Comprehension", "short": "List..."},
    {"key": "reading", "name": "Reading Comprehension", "short": "Read..."},
]

JLPT_SECTION_DEFS = [
    {"key": "script_vocab", "name": "Vocabulary (語彙)", "short": "Vocab", "category_match": "Vocabulary"},
    {"key": "conversation", "name": "Kanji (漢字)", "short": "Kanji", "category_match": "Kanji"},
    {"key": "listening", "name": "Grammar (文法)", "short": "Gram...", "category_match": "Grammar"},
    {"key": "reading", "name": "Reading (読解)", "short": "Read...", "category_match": "Reading"},
]

JLPT_ROTATION_LEVELS = ["N5", "N4", "N3", "N2", "N1"]


def _resolve_tz(tz_name: str):
    """Safely resolves an IANA timezone even on Windows without tzdata installed."""
    try:
        return ZoneInfo(tz_name or "Asia/Dhaka")
    except Exception:
        offsets = {
            "Asia/Dhaka": 6,
            "Asia/Tokyo": 9,
            "Asia/Kolkata": 5.5,
            "Asia/Kathmandu": 5.75,
            "Asia/Jakarta": 7,
            "Asia/Ho_Chi_Minh": 7,
            "Asia/Manila": 8,
            "UTC": 0,
        }
        hrs = offsets.get(tz_name, 6)
        return dt_timezone(timedelta(hours=hrs))


def _ensure_default_schedules():
    """Guarantees both JFT-Basic and JLPT daily schedules exist so Live Exam works out of the box."""
    LiveExamSchedule.objects.get_or_create(
        exam_type=LiveExamSchedule.ExamType.JFT,
        defaults={
            "title": "Daily JFT-Basic Live Exam",
            "description": "Official 4-section randomized JFT-Basic CBT live exam conducted daily at a synchronized global clock.",
            "daily_start_time": datetime.time(21, 0, 0),
            "timezone_name": "Asia/Dhaka",
            "duration_minutes": 60,
            "questions_per_section": 10,
            "reminder_minutes_before": 10,
            "is_active": True,
        },
    )
    LiveExamSchedule.objects.get_or_create(
        exam_type=LiveExamSchedule.ExamType.JLPT,
        defaults={
            "title": "Daily JLPT Live Exam",
            "description": "Synchronized 4-section randomized JLPT live exam conducted inside the Prometric-style CBT interface.",
            "daily_start_time": datetime.time(20, 0, 0),
            "timezone_name": "Asia/Dhaka",
            "duration_minutes": 40,
            "questions_per_section": 10,
            "jlpt_level": LiveExamSchedule.JlptLevelMode.N4,
            "reminder_minutes_before": 10,
            "is_active": True,
        },
    )


def _pick_jlpt_level_for_date(schedule: LiveExamSchedule, exam_date: datetime.date) -> str:
    if schedule.jlpt_level == LiveExamSchedule.JlptLevelMode.ROTATE:
        idx = exam_date.toordinal() % len(JLPT_ROTATION_LEVELS)
        return JLPT_ROTATION_LEVELS[idx]
    return schedule.jlpt_level or "N4"


def _get_recent_used_question_ids(
    exam_type: str,
    before_date: datetime.date,
    lookback_sessions: int = 7,
    partner_school_id: int | None = None,
):
    """
    Returns (prev_day_ids, recent_week_ids) from previous LiveExamSessions of the same exam_type
    (scoped to global sessions or the same Partner Academy) so automated random draws never
    repeat exact questions from the immediately previous exam.
    """
    qs = LiveExamSession.objects.filter(exam_type=exam_type)
    if partner_school_id is not None:
        qs = qs.filter(partner_school_id=partner_school_id, exam_date__lte=before_date).order_by("-starts_at", "-id")
    else:
        qs = qs.filter(partner_school__isnull=True, exam_date__lt=before_date).order_by("-exam_date")
    past_sessions = list(qs[:lookback_sessions])
    prev_day_ids = set()
    recent_week_ids = set()
    for idx, ps in enumerate(past_sessions):
        sec_map = (ps.question_payload or {}).get("sections", {})
        ids = {qid for qlist in sec_map.values() for qid in qlist}
        recent_week_ids.update(ids)
        if idx == 0:
            prev_day_ids.update(ids)
    return prev_day_ids, recent_week_ids


def _build_question_units(rows) -> list[list[int]]:
    """
    Partitions ordered `(question_id, group_key)` rows into atomic units:
      - Grouped questions sharing a non-null `group_key` (`group_id` for JFT,
        `passage_id` for JLPT) become ONE multi-question unit `[q1, q2, ...]`
        in `(order_index, id)` order so a group is NEVER split across exams.
      - Standalone questions (`group_key is None`) become 1-item units `[qid]`.
    """
    units: list[list[int]] = []
    grouped_map: dict[int, list[int]] = {}
    for qid, group_key in rows:
        if group_key is not None:
            if group_key not in grouped_map:
                bucket: list[int] = []
                grouped_map[group_key] = bucket
                units.append(bucket)
            grouped_map[group_key].append(qid)
        else:
            units.append([qid])
    return units


def _draw_anti_repeat_units(
    units: list[list[int]],
    count: int,
    rng: random.Random,
    prev_day_ids: set,
    recent_week_ids: set,
    already_chosen: set,
) -> list[int]:
    """
    Draws randomized atomic question units (standalone questions or complete
    QuestionGroup / JLPTPassage blocks) totaling at least `count` questions
    (when available) while:
      1. NEVER splitting a grouped passage in half.
      2. Strictly avoiding `prev_day_ids` (exact previous day's live exam).
      3. Preferring units completely unused in the last 7 live exams (`recent_week_ids`).
    """
    available_units = [
        u for u in units if u and not any(qid in already_chosen for qid in u)
    ]

    # Tier 1: Completely fresh (zero overlap with last 7 sessions)
    tier1 = [u for u in available_units if not any(qid in recent_week_ids for qid in u)]
    # Tier 2: Strict anti-repeat vs yesterday (zero overlap with previous session)
    tier2 = [
        u for u in available_units
        if any(qid in recent_week_ids for qid in u)
        and not any(qid in prev_day_ids for qid in u)
    ]
    # Tier 3: Safety fallback only when the total DB pool itself is smaller than `count`
    tier3 = [u for u in available_units if any(qid in prev_day_ids for qid in u)]

    rng.shuffle(tier1)
    rng.shuffle(tier2)
    rng.shuffle(tier3)

    chosen: list[int] = []
    used_unit_ids: set[int] = set()

    def _take_fitting(tier: list[list[int]]):
        for idx, u in enumerate(tier):
            if len(chosen) >= count:
                break
            uid = id(u)
            if uid in used_unit_ids:
                continue
            if len(chosen) + len(u) <= count:
                chosen.extend(u)
                used_unit_ids.add(uid)

    def _take_smallest_remaining(tier: list[list[int]]):
        remaining_units = [u for u in tier if id(u) not in used_unit_ids]
        # Stable sort by unit size (keeps rng shuffle order among equal-sized groups)
        remaining_units.sort(key=len)
        for u in remaining_units:
            if len(chosen) >= count:
                break
            chosen.extend(u)
            used_unit_ids.add(id(u))

    # Pass 1: Fit cleanly within `count` using fresh tiers first (Tier 1 -> Tier 2)
    _take_fitting(tier1)
    if len(chosen) < count:
        _take_fitting(tier2)

    # Pass 2: If only multi-question groups remain (e.g., Reading has 3-Q passages and count=10),
    # take the smallest fresh whole group rather than splitting a group or repeating yesterday!
    if len(chosen) < count:
        _take_smallest_remaining(tier1)
    if len(chosen) < count:
        _take_smallest_remaining(tier2)

    # Pass 3: Safety fallback only when DB pool without yesterday's units is smaller than `count`
    if len(chosen) < count:
        _take_fitting(tier3)
    if len(chosen) < count:
        _take_smallest_remaining(tier3)

    return chosen


def _build_random_question_payload(
    schedule: LiveExamSchedule,
    exam_date: datetime.date,
    jlpt_level: str,
    salt: str = "",
    questions_per_section_override: int | None = None,
    partner_school_id: int | None = None,
) -> dict:
    """
    Draws fresh randomized question IDs from all 4 sections using group-aware
    atomic units (complete JFT QuestionGroups & JLPTPassages) with strict
    anti-repeat against previous Live Exam sessions.
    """
    per_sec = max(1, int(questions_per_section_override or schedule.questions_per_section or 10))
    seed_str = f"gns-live-{schedule.exam_type}-{exam_date.isoformat()}-{jlpt_level}-{partner_school_id or 'global'}-{salt}"
    rng = random.Random(seed_str)
    prev_day_ids, recent_week_ids = _get_recent_used_question_ids(
        schedule.exam_type, exam_date, partner_school_id=partner_school_id
    )
    sections_payload = {}
    used_ids = set()

    if schedule.exam_type == LiveExamSchedule.ExamType.JFT:
        for sec in JFT_SECTION_DEFS:
            pool_rows = list(
                Question.objects.filter(
                    test__category=Test.Category.BASIC,
                    test__is_published=True,
                    test__partner_school__isnull=True,
                    section=sec["key"],
                )
                .order_by("order_index", "id")
                .values_list("id", "group_id")
            )
            if not pool_rows:
                pool_rows = list(
                    Question.objects.filter(
                        test__category=Test.Category.BASIC,
                        test__is_published=True,
                    )
                    .order_by("order_index", "id")
                    .values_list("id", "group_id")
                )
            units = _build_question_units(pool_rows)
            chosen = _draw_anti_repeat_units(units, per_sec, rng, prev_day_ids, recent_week_ids, used_ids)
            used_ids.update(chosen)
            sections_payload[sec["key"]] = chosen
    else:
        # JLPT 4-section draw: Vocabulary, Kanji, Grammar, Reading
        fallback_rows = list(
            JLPTQuestion.objects.filter(
                jlpt_set__level=jlpt_level,
                jlpt_set__is_published=True,
                jlpt_set__is_ready=True,
            )
            .order_by("order_index", "id")
            .values_list("id", "passage_id")
        )
        if not fallback_rows:
            fallback_rows = list(
                JLPTQuestion.objects.filter(
                    jlpt_set__is_published=True,
                    jlpt_set__is_ready=True,
                )
                .order_by("order_index", "id")
                .values_list("id", "passage_id")
            )
        fallback_units = _build_question_units(fallback_rows)
        non_passage_fallback_units = _build_question_units(
            [row for row in fallback_rows if row[1] is None]
        )

        for sec in JLPT_SECTION_DEFS:
            cat_rows = list(
                JLPTQuestion.objects.filter(
                    jlpt_set__level=jlpt_level,
                    jlpt_set__is_published=True,
                    jlpt_set__is_ready=True,
                    jlpt_set__category__icontains=sec["category_match"],
                )
                .order_by("order_index", "id")
                .values_list("id", "passage_id")
            )
            cat_units = _build_question_units(cat_rows)
            chosen = _draw_anti_repeat_units(cat_units, per_sec, rng, prev_day_ids, recent_week_ids, used_ids)
            if len(chosen) < per_sec:
                # Non-reading sections prefer standalone questions first so they don't steal Reading passages
                primary_fallback = (
                    non_passage_fallback_units
                    if sec["key"] != "reading" and non_passage_fallback_units
                    else fallback_units
                )
                extra = _draw_anti_repeat_units(
                    primary_fallback,
                    per_sec - len(chosen),
                    rng,
                    prev_day_ids,
                    recent_week_ids,
                    used_ids | set(chosen),
                )
                chosen.extend(extra)
            used_ids.update(chosen)
            sections_payload[sec["key"]] = chosen

    return {"sections": sections_payload, "per_section": per_sec}


def _get_or_create_session_for_date(schedule: LiveExamSchedule, exam_date: datetime.date) -> LiveExamSession:
    tz = _resolve_tz(schedule.timezone_name)
    local_start = datetime.datetime.combine(exam_date, schedule.daily_start_time, tzinfo=tz)
    starts_at_utc = local_start.astimezone(dt_timezone.utc)
    duration_sec = max(300, int(schedule.duration_minutes or 60) * 60)
    ends_at_utc = starts_at_utc + timedelta(seconds=duration_sec)
    jlpt_level = (
        _pick_jlpt_level_for_date(schedule, exam_date)
        if schedule.exam_type == LiveExamSchedule.ExamType.JLPT
        else ""
    )
    date_label = exam_date.strftime("%b %d, %Y")
    title = (
        f"JLPT {jlpt_level} Daily Live Exam — {date_label}"
        if schedule.exam_type == LiveExamSchedule.ExamType.JLPT
        else f"JFT-Basic Daily Live Exam — {date_label}"
    )

    session = LiveExamSession.objects.filter(
        exam_type=schedule.exam_type,
        exam_date=exam_date,
        partner_school__isnull=True,
    ).first()

    if session:
        # Keep unstarted sessions synced if admin changed daily_start_time / duration / level
        # (unless admin manually checked custom_time_override on this specific session draft)
        if not session.attempts.exists() and not session.custom_time_override:
            changed = False
            if session.starts_at != starts_at_utc or session.ends_at != ends_at_utc:
                session.starts_at = starts_at_utc
                session.ends_at = ends_at_utc
                session.duration_seconds = duration_sec
                changed = True
            if session.jlpt_level != jlpt_level:
                session.jlpt_level = jlpt_level
                session.title = title
                session.question_payload = _build_random_question_payload(schedule, exam_date, jlpt_level)
                changed = True
            if changed:
                session.save()
        return session

    payload = _build_random_question_payload(schedule, exam_date, jlpt_level)
    try:
        return LiveExamSession.objects.create(
            schedule=schedule,
            exam_type=schedule.exam_type,
            exam_date=exam_date,
            jlpt_level=jlpt_level,
            title=title,
            starts_at=starts_at_utc,
            ends_at=ends_at_utc,
            duration_seconds=duration_sec,
            question_payload=payload,
        )
    except IntegrityError:
        return LiveExamSession.objects.get(
            exam_type=schedule.exam_type,
            exam_date=exam_date,
            partner_school__isnull=True,
        )


def _get_active_or_next_session(schedule: LiveExamSchedule):
    """Returns today's live/upcoming session, plus tomorrow's session if today's has already ended."""
    tz = _resolve_tz(schedule.timezone_name)
    now_utc = timezone.now()
    today_local = now_utc.astimezone(tz).date()

    today_session = _get_or_create_session_for_date(schedule, today_local)
    if now_utc < today_session.ends_at:
        return today_session, None

    # Today's exam already ended -> also ensure tomorrow's session is ready for registration!
    tomorrow_session = _get_or_create_session_for_date(schedule, today_local + timedelta(days=1))
    return tomorrow_session, today_session


def _safe_send_live_exam_email(user, subject: str, heading: str, body_lines: list[str], cta_label: str, action_path: str):
    if not user or not user.email:
        return False
    try:
        base_url = get_frontend_base_url()
        action_url = f"{base_url}{action_path}"
        display_name = user.first_name or user.username or "Candidate"
        paragraphs = "".join(
            f'<p style="color:#334155;font-size:14px;line-height:1.6;margin:0 0 14px;">{line}</p>'
            for line in body_lines
        )
        html_message = f"""<!DOCTYPE html>
<html><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
    <div style="background:#db1a1a;padding:22px 28px;color:#ffffff;">
      <div style="font-size:12px;font-weight:700;opacity:0.9;">Gakkou No Shiken · Live Exam Arena</div>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">{heading}</h1>
    </div>
    <div style="padding:28px;">
      <p style="color:#0f172a;font-size:14px;font-weight:700;margin:0 0 12px;">Hello {display_name},</p>
      {paragraphs}
      <div style="margin:24px 0 12px;">
        <a href="{action_url}" style="display:inline-block;background:#db1a1a;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">{cta_label}</a>
      </div>
      <p style="color:#94a3b8;font-size:12px;margin:16px 0 0;">Direct link: {action_url}</p>
    </div>
  </div>
</body></html>"""
        plain_text = f"Hello {display_name},\n\n" + "\n".join(body_lines) + f"\n\n{cta_label}: {action_url}"
        send_mail(
            subject=subject,
            message=plain_text,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", None),
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=True,
        )
        return True
    except Exception:
        return False


def dispatch_due_live_exam_reminders() -> int:
    """
    Sends 10-minute pre-exam notifications (+ emails) to registered candidates whose live exam
    starts within `reminder_minutes_before` minutes (default 10) and hasn't ended yet.
    """
    now_utc = timezone.now()
    pending_regs = (
        LiveExamRegistration.objects.filter(
            reminder_10min_sent=False,
            session__ends_at__gt=now_utc,
        )
        .select_related("session", "session__schedule", "user")
    )

    sent_count = 0
    for reg in pending_regs:
        sess = reg.session
        rem_mins = max(1, int(sess.schedule.reminder_minutes_before or 10))
        trigger_at = sess.starts_at - timedelta(minutes=rem_mins)
        if now_utc < trigger_at:
            continue

        mins_left = max(0, int((sess.starts_at - now_utc).total_seconds() // 60))
        if now_utc >= sess.starts_at:
            notif_title = f"LIVE NOW: {sess.title}"
            notif_msg = (
                f"{sess.title} has started! You can still join late — your timer will sync to the official live clock."
            )
            kind = LiveExamNotification.Kind.LIVE_NOW
        else:
            notif_title = f"Starting in {max(1, mins_left)} min: {sess.title}"
            notif_msg = (
                f"Get ready! {sess.title} starts in {max(1, mins_left)} minute(s). "
                "Enter the Live Exam Hall on time so you get the full exam duration."
            )
            kind = LiveExamNotification.Kind.REMINDER_10MIN

        action_url = f"/live-exam/{sess.id}"
        LiveExamNotification.objects.create(
            user=reg.user,
            session=sess,
            kind=kind,
            title=notif_title,
            message=notif_msg,
            action_url=action_url,
        )
        _safe_send_live_exam_email(
            reg.user,
            subject=f"{notif_title} — Gakkou No Shiken",
            heading=notif_title,
            body_lines=[notif_msg],
            cta_label="Enter Live Exam Hall",
            action_path=action_url,
        )
        reg.reminder_10min_sent = True
        reg.save(update_fields=["reminder_10min_sent"])
        sent_count += 1

    return sent_count


def _compute_session_status(session: LiveExamSession, now_utc):
    rem_mins = max(1, int(session.schedule.reminder_minutes_before or 10))
    if now_utc < session.starts_at:
        secs_until = int((session.starts_at - now_utc).total_seconds())
        state = "starting_soon" if secs_until <= rem_mins * 60 else "upcoming"
        return {
            "status": state,
            "seconds_until_start": secs_until,
            "remaining_seconds": session.duration_seconds,
            "late_by_seconds": 0,
        }
    if now_utc < session.ends_at:
        return {
            "status": "live",
            "seconds_until_start": 0,
            "remaining_seconds": max(1, int((session.ends_at - now_utc).total_seconds())),
            "late_by_seconds": max(0, int((now_utc - session.starts_at).total_seconds())),
        }
    return {
        "status": "ended",
        "seconds_until_start": 0,
        "remaining_seconds": 0,
        "late_by_seconds": session.duration_seconds,
    }


def _get_overall_global_rank_map() -> dict[int, int]:
    """Computes live Overall Global Rank (1-based) by study_points across active users."""
    ordered_user_ids = list(
        UserProfile.objects.order_by("-study_points", "user_id").values_list("user_id", flat=True)
    )
    return {uid: idx for idx, uid in enumerate(ordered_user_ids, start=1)}


def _serialize_leaderboard(session: LiveExamSession, limit: int = 20):
    attempts = (
        LiveExamAttempt.objects.filter(session=session, is_completed=True)
        .select_related("user", "user__profile")
        .order_by("-scaled_score", "-correct_count", "submitted_at")[:limit]
    )
    global_rank_map = _get_overall_global_rank_map() if attempts else {}
    rows = []
    for idx, att in enumerate(attempts, start=1):
        profile = getattr(att.user, "profile", None)
        full_name = (
            f"{att.user.first_name} {att.user.last_name}".strip()
            or att.user.username
        )
        overall_rank = global_rank_map.get(att.user_id) or getattr(profile, "best_global_rank", None)
        rows.append(
            {
                "rank": idx,
                "username": att.user.username,
                "full_name": full_name,
                "country": getattr(profile, "country", "") or "International",
                "scaled_score": att.scaled_score,
                "max_score": att.max_score,
                "correct_count": att.correct_count,
                "total_questions": att.total_questions,
                "overall_rank": overall_rank,
                "passed": att.passed,
                "is_late_entry": att.is_late_entry,
                "late_by_seconds": att.late_by_seconds,
                "submitted_at": att.submitted_at.isoformat() if att.submitted_at else None,
            }
        )
    return rows


def finalize_ended_live_exams() -> int:
    """
    Runs whenever live exams end:
      1. Announces the Top 10 / Top 3 rankings of that completed Live Exam site-wide (LiveExamAnnouncement)
      2. Notifies every participant of their Live Rank, Problems Solved, and Overall Global Rank
      3. Immediately prepares the NEXT randomized Live Exam session (visible as an editable draft in Admin)
         and broadcasts a site-wide notice so everyone knows the next live exam time & can register!
    """
    now_utc = timezone.now()
    ended_sessions = (
        LiveExamSession.objects.filter(ends_at__lte=now_utc, results_announced=False)
        .select_related("schedule")
        .order_by("ends_at")
    )

    processed = 0
    for sess in ended_sessions:
        standings = _serialize_leaderboard(sess, limit=50)
        top10 = standings[:10]
        top3 = standings[:3]

        if top3:
            podium_text = " · ".join(
                f"#{w['rank']} {w['full_name']} ({w['correct_count']}/{w['total_questions']} solved, {w['scaled_score']}/{w['max_score']})"
                for w in top3
            )
            # Only broadcast global (non-academy) live exam winners site-wide
            if sess.partner_school_id is None:
                winner_title = f"Live Exam Results: {sess.title}"
                winner_msg = (
                    f"{len(standings)} candidate(s) completed {sess.title}! Top finishers: {podium_text}. "
                    "Open full standings to see every participant's live rank & overall rank."
                )
                LiveExamAnnouncement.objects.create(
                    kind=LiveExamAnnouncement.Kind.LIVE_WINNERS,
                    session=sess,
                    title=winner_title,
                    message=winner_msg,
                    top_winners=top10,
                    action_url=f"/live-exam/{sess.id}",
                )

            # Notify each participant personally with their live rank, solved count & overall rank
            att_user_map = {
                a.user.username: a.user
                for a in LiveExamAttempt.objects.filter(session=sess, is_completed=True).select_related("user")
            }
            for row in standings:
                u = att_user_map.get(row["username"])
                if not u:
                    continue
                overall_txt = f" | Overall Rank: #{row['overall_rank']}" if row.get("overall_rank") else ""
                LiveExamNotification.objects.create(
                    user=u,
                    session=sess,
                    kind=LiveExamNotification.Kind.RESULTS_READY,
                    title=f"Final Rank #{row['rank']} in {sess.title}",
                    message=(
                        f"You solved {row['correct_count']}/{row['total_questions']} questions "
                        f"(Score: {row['scaled_score']}/{row['max_score']}) — Live Rank #{row['rank']}{overall_txt}."
                    ),
                    action_url=f"/live-exam/{sess.id}",
                )

        # Immediately prepare the NEXT randomized global Live Exam session & announce to everyone!
        if sess.partner_school_id is None and sess.schedule.is_active:
            next_date = sess.exam_date + timedelta(days=1)
            next_sess = _get_or_create_session_for_date(sess.schedule, next_date)
            tz = _resolve_tz(sess.schedule.timezone_name)
            local_next = next_sess.starts_at.astimezone(tz)
            already_open_announced = LiveExamAnnouncement.objects.filter(
                kind=LiveExamAnnouncement.Kind.NEXT_EXAM_OPEN,
                session=next_sess,
            ).exists()
            if not already_open_announced:
                LiveExamAnnouncement.objects.create(
                    kind=LiveExamAnnouncement.Kind.NEXT_EXAM_OPEN,
                    session=next_sess,
                    title=f"Next Live Exam Open: {next_sess.title}",
                    message=(
                        f"Registration is now open for {next_sess.title} at "
                        f"{local_next.strftime('%I:%M %p')} ({sess.schedule.timezone_name}) with fresh random 4-section questions!"
                    ),
                    top_winners=[],
                    action_url="/live-exam",
                )

        sess.results_announced = True
        sess.save(update_fields=["results_announced"])
        processed += 1

    return processed


def ensure_weekly_top10_announcement():
    """
    Ensures a Weekly Top-10 Champions roundup announcement is broadcast once every new week
    so every candidate sees the weekly top 10 announcement across the platform.
    """
    now_utc = timezone.now()
    iso = now_utc.isocalendar()
    week_key = f"{iso.year}-W{iso.week:02d}"
    if LiveExamAnnouncement.objects.filter(
        kind=LiveExamAnnouncement.Kind.WEEKLY_TOP10,
        week_key=week_key,
    ).exists():
        return None

    week_cutoff = now_utc - timedelta(days=7)
    weekly_agg = list(
        UserPointEvent.objects.filter(created_at__gte=week_cutoff)
        .values("user_id")
        .annotate(w_pts=Sum("points"))
        .filter(w_pts__gt=0)
        .order_by("-w_pts")[:10]
    )

    winners = []
    if weekly_agg:
        uid_order = [row["user_id"] for row in weekly_agg]
        w_map = {row["user_id"]: row["w_pts"] for row in weekly_agg}
        prof_map = {
            p.user_id: p
            for p in UserProfile.objects.filter(user_id__in=uid_order).select_related("user")
        }
        for idx, uid in enumerate(uid_order, start=1):
            prof = prof_map.get(uid)
            if not prof:
                continue
            full_name = f"{prof.user.first_name} {prof.user.last_name}".strip() or prof.user.username
            winners.append(
                {
                    "rank": idx,
                    "username": prof.user.username,
                    "full_name": full_name,
                    "weekly_points": int(w_map.get(uid, 0)),
                    "study_points": prof.study_points,
                }
            )
    else:
        top_profiles = list(
            UserProfile.objects.filter(study_points__gt=0)
            .select_related("user")
            .order_by("-study_points")[:10]
        )
        for idx, prof in enumerate(top_profiles, start=1):
            full_name = f"{prof.user.first_name} {prof.user.last_name}".strip() or prof.user.username
            winners.append(
                {
                    "rank": idx,
                    "username": prof.user.username,
                    "full_name": full_name,
                    "weekly_points": prof.study_points,
                    "study_points": prof.study_points,
                }
            )

    if not winners:
        return None

    top3_str = " · ".join(f"#{w['rank']} {w['full_name']} ({w['weekly_points']} pts)" for w in winners[:3])
    return LiveExamAnnouncement.objects.create(
        kind=LiveExamAnnouncement.Kind.WEEKLY_TOP10,
        week_key=week_key,
        title=f"Weekly Top 10 Champions ({week_key})",
        message=f"This week's Top 10 leaderboard leaders: {top3_str}. Take mock tests & daily live exams to enter Top 10!",
        top_winners=winners,
        action_url="/leaderboard?tab=weekly",
    )


def serialize_global_announcement(ann: LiveExamAnnouncement):
    return {
        "id": ann.id,
        "kind": ann.kind,
        "session_id": ann.session_id,
        "week_key": ann.week_key,
        "title": ann.title,
        "message": ann.message,
        "top_winners": ann.top_winners or [],
        "action_url": ann.action_url or "/live-exam",
        "created_at": ann.created_at.isoformat(),
    }


def _user_can_access_live_session(user, session: LiveExamSession, sensei_key: str = "") -> tuple[bool, bool]:
    """
    Returns `(can_access, is_staff_or_sensei)` for a LiveExamSession.
    - Global sessions (`partner_school_id is None`) are accessible to everyone.
    - Academy sessions (`partner_school_id is not None`) are exclusive to that
      academy's Sensei/owner, staff, or approved enrolled students.
    """
    is_staff = bool(user and user.is_authenticated and (user.is_staff or user.is_superuser))
    if session.partner_school_id is None:
        return True, is_staff

    school = session.partner_school
    if is_staff:
        return True, True
    if sensei_key and school and school.access_token and sensei_key.strip() == school.access_token:
        return True, True
    if user and user.is_authenticated:
        if school and school.owner_id and school.owner_id == user.id:
            return True, True
        profile = UserProfile.objects.filter(user_id=user.id).first()
        if (
            profile
            and profile.partner_school_id == session.partner_school_id
            and profile.partner_status == UserProfile.PartnerStatus.APPROVED
        ):
            return True, False
    return False, False


def _serialize_session_card(session: LiveExamSession, user, now_utc):
    timing = _compute_session_status(session, now_utc)
    payload_sections = (session.question_payload or {}).get("sections", {})
    total_q = sum(len(v) for v in payload_sections.values())

    is_registered = False
    my_attempt_data = None
    if user and user.is_authenticated:
        is_registered = LiveExamRegistration.objects.filter(session=session, user=user).exists()
        my_att = LiveExamAttempt.objects.filter(session=session, user=user).first()
        if my_att:
            my_attempt_data = {
                "id": my_att.id,
                "is_completed": my_att.is_completed,
                "scaled_score": my_att.scaled_score,
                "max_score": my_att.max_score,
                "correct_count": my_att.correct_count,
                "total_questions": my_att.total_questions,
                "passed": my_att.passed,
                "is_late_entry": my_att.is_late_entry,
                "late_by_seconds": my_att.late_by_seconds,
                "submitted_at": my_att.submitted_at.isoformat() if my_att.submitted_at else None,
            }

    tz = _resolve_tz(session.schedule.timezone_name)
    local_start = session.starts_at.astimezone(tz)
    local_end = session.ends_at.astimezone(tz)

    section_defs = (
        JFT_SECTION_DEFS
        if session.exam_type == LiveExamSchedule.ExamType.JFT
        else JLPT_SECTION_DEFS
    )
    school = session.partner_school

    return {
        "id": session.id,
        "exam_type": session.exam_type,
        "jlpt_level": session.jlpt_level,
        "title": session.title,
        "description": (
            f"Exclusive Academy Live Exam hosted by {school.name}."
            if school
            else session.schedule.description
        ),
        "is_academy_exam": bool(school),
        "partner_school_id": school.id if school else None,
        "partner_school_name": school.name if school else None,
        "partner_school_slug": school.slug if school else None,
        "target_batch": session.target_batch or "",
        "exam_date": session.exam_date.isoformat(),
        "starts_at": session.starts_at.isoformat(),
        "ends_at": session.ends_at.isoformat(),
        "local_start_label": local_start.strftime("%I:%M %p"),
        "local_end_label": local_end.strftime("%I:%M %p"),
        "timezone_name": session.schedule.timezone_name,
        "duration_minutes": max(1, int((session.duration_seconds or 3600) // 60)),
        "duration_seconds": session.duration_seconds,
        "reminder_minutes_before": session.schedule.reminder_minutes_before,
        "total_questions": total_q,
        "sections_summary": [
            {"key": s["key"], "name": s["name"], "count": len(payload_sections.get(s["key"], []))}
            for s in section_defs
        ],
        "registered_count": session.registrations.count(),
        "participants_count": session.attempts.filter(is_completed=True).count(),
        "is_registered": is_registered,
        "my_attempt": my_attempt_data,
        "leaderboard": _serialize_leaderboard(session, limit=10),
        **timing,
    }


def _serialize_jlpt_cbt_question(q: JLPTQuestion, sec: dict, jlpt_level: str) -> dict:
    opts = [
        {
            "id": idx + 1,
            "label": opt_text,
            "image_url": None,
            "order_index": idx + 1,
        }
        for idx, opt_text in enumerate(q.options or [])
    ]
    prompt_text = q.question or ""
    if q.underline and q.underline in prompt_text and "<u>" not in prompt_text:
        prompt_text = prompt_text.replace(q.underline, f"<u>{q.underline}</u>", 1)
    return {
        "id": q.id,
        "type": "text",
        "section": sec["key"],
        "instruction": q.instruction or f"JLPT {jlpt_level} — {sec['name']}",
        "resolved_instruction": q.instruction or f"JLPT {jlpt_level} — {sec['name']}",
        "prompt": prompt_text,
        "image_url": None,
        "audio_url": None,
        "translations": q.hints or {},
        "order_index": q.order_index,
        "group_id": q.passage_id,
        "options": opts,
    }


def _expand_session_section_ids(session: LiveExamSession) -> dict[str, list[int]]:
    """
    Returns `{sec_key: [qid, ...]}` for `session`, automatically self-healing
    any incomplete group (e.g., an older session saved before group-aware
    randomization that only stored Q(2) of a 2-question QuestionGroup or
    JLPTPassage) by pulling in all sibling questions of that group in exact
    `(order_index, id)` order.
    """
    raw_sections = (session.question_payload or {}).get("sections", {})
    expanded: dict[str, list[int]] = {}

    if session.exam_type == LiveExamSchedule.ExamType.JFT:
        all_ids = [qid for sec in JFT_SECTION_DEFS for qid in raw_sections.get(sec["key"], [])]
        if not all_ids:
            return {sec["key"]: [] for sec in JFT_SECTION_DEFS}
        id_to_group = dict(
            Question.objects.filter(id__in=all_ids).values_list("id", "group_id")
        )
        group_ids = {gid for gid in id_to_group.values() if gid is not None}
        group_siblings: dict[tuple[int, str], list[int]] = {}
        if group_ids:
            for qid, gid, qsec in (
                Question.objects.filter(group_id__in=group_ids)
                .order_by("order_index", "id")
                .values_list("id", "group_id", "section")
            ):
                group_siblings.setdefault((gid, qsec), []).append(qid)

        seen_global: set[int] = set()
        for sec in JFT_SECTION_DEFS:
            sec_key = sec["key"]
            out: list[int] = []
            visited_groups: set[int] = set()
            for qid in raw_sections.get(sec_key, []):
                if qid not in id_to_group:
                    continue
                gid = id_to_group[qid]
                if gid is not None:
                    if gid in visited_groups:
                        continue
                    visited_groups.add(gid)
                    sibs = group_siblings.get((gid, sec_key)) or [qid]
                    for sid in sibs:
                        if sid not in seen_global:
                            out.append(sid)
                            seen_global.add(sid)
                else:
                    if qid not in seen_global:
                        out.append(qid)
                        seen_global.add(qid)
            expanded[sec_key] = out
    else:
        all_ids = [qid for sec in JLPT_SECTION_DEFS for qid in raw_sections.get(sec["key"], [])]
        if not all_ids:
            return {sec["key"]: [] for sec in JLPT_SECTION_DEFS}
        id_to_passage = dict(
            JLPTQuestion.objects.filter(id__in=all_ids).values_list("id", "passage_id")
        )
        passage_ids = {pid for pid in id_to_passage.values() if pid is not None}
        passage_siblings: dict[int, list[int]] = {}
        if passage_ids:
            for qid, pid in (
                JLPTQuestion.objects.filter(passage_id__in=passage_ids)
                .order_by("order_index", "id")
                .values_list("id", "passage_id")
            ):
                passage_siblings.setdefault(pid, []).append(qid)

        seen_global: set[int] = set()
        for sec in JLPT_SECTION_DEFS:
            sec_key = sec["key"]
            out: list[int] = []
            visited_passages: set[int] = set()
            for qid in raw_sections.get(sec_key, []):
                if qid not in id_to_passage:
                    continue
                pid = id_to_passage[qid]
                if pid is not None:
                    if pid in visited_passages:
                        continue
                    visited_passages.add(pid)
                    sibs = passage_siblings.get(pid) or [qid]
                    for sid in sibs:
                        if sid not in seen_global:
                            out.append(sid)
                            seen_global.add(sid)
                else:
                    if qid not in seen_global:
                        out.append(qid)
                        seen_global.add(qid)
            expanded[sec_key] = out

    return expanded


def _build_cbt_steps_for_session(session: LiveExamSession, request):
    """
    Builds the EXACT same `steps` payload shape as `QuizDataAPIView` using
    `QuestionQuizSerializer` and `QuestionGroupSerializer` AND exact sibling
    grouping (`visited_group_ids` for JFT QuestionGroup, `visited_passage_ids`
    for JLPTPassage) so grouped questions always render together on ONE CBT screen!
    """
    sections_map = _expand_session_section_ids(session)
    steps = []

    if session.exam_type == LiveExamSchedule.ExamType.JFT:
        all_ids = [qid for sec in JFT_SECTION_DEFS for qid in sections_map.get(sec["key"], [])]
        q_lookup = {
            q.id: q
            for q in Question.objects.filter(id__in=all_ids)
            .select_related("group")
            .prefetch_related("options")
        }
        ctx = {"request": request}
        for sec in JFT_SECTION_DEFS:
            sec_questions = [
                q_lookup[qid]
                for qid in sections_map.get(sec["key"], [])
                if qid in q_lookup
            ]
            visited_group_ids = set()
            for q in sec_questions:
                if q.group_id:
                    if q.group_id in visited_group_ids:
                        continue
                    visited_group_ids.add(q.group_id)
                    group_questions = sorted(
                        [item for item in sec_questions if item.group_id == q.group_id],
                        key=lambda item: (item.order_index, item.id),
                    )
                    serialized_qs = QuestionQuizSerializer(group_questions, many=True, context=ctx).data
                    for q_item in serialized_qs:
                        q_item["section"] = sec["key"]
                    steps.append(
                        {
                            "step_number": len(steps) + 1,
                            "step_num": len(steps) + 1,
                            "section": sec["key"],
                            "section_label": sec["name"],
                            "group": QuestionGroupSerializer(q.group, context=ctx).data if q.group else None,
                            "questions": serialized_qs,
                        }
                    )
                else:
                    q_data = QuestionQuizSerializer(q, context=ctx).data
                    q_data["section"] = sec["key"]
                    steps.append(
                        {
                            "step_number": len(steps) + 1,
                            "step_num": len(steps) + 1,
                            "section": sec["key"],
                            "section_label": sec["name"],
                            "group": None,
                            "questions": [q_data],
                        }
                    )
    else:
        all_ids = [qid for sec in JLPT_SECTION_DEFS for qid in sections_map.get(sec["key"], [])]
        q_lookup = {
            q.id: q
            for q in JLPTQuestion.objects.filter(id__in=all_ids).select_related("passage", "jlpt_set")
        }
        for sec in JLPT_SECTION_DEFS:
            sec_questions = [
                q_lookup[qid]
                for qid in sections_map.get(sec["key"], [])
                if qid in q_lookup
            ]
            visited_passage_ids = set()
            for q in sec_questions:
                if q.passage_id:
                    if q.passage_id in visited_passage_ids:
                        continue
                    visited_passage_ids.add(q.passage_id)
                    passage_questions = sorted(
                        [item for item in sec_questions if item.passage_id == q.passage_id],
                        key=lambda item: (item.order_index, item.id),
                    )
                    group_data = (
                        {
                            "id": q.passage.id,
                            "title": f"Reading Passage ({session.jlpt_level})",
                            "instruction": q.passage.body_ja,
                            "image_url": None,
                            "audio_url": None,
                            "order_index": q.passage.order_index,
                        }
                        if q.passage
                        else None
                    )
                    steps.append(
                        {
                            "step_number": len(steps) + 1,
                            "step_num": len(steps) + 1,
                            "section": sec["key"],
                            "section_label": sec["name"],
                            "group": group_data,
                            "questions": [
                                _serialize_jlpt_cbt_question(pq, sec, session.jlpt_level)
                                for pq in passage_questions
                            ],
                        }
                    )
                else:
                    steps.append(
                        {
                            "step_number": len(steps) + 1,
                            "step_num": len(steps) + 1,
                            "section": sec["key"],
                            "section_label": sec["name"],
                            "group": None,
                            "questions": [_serialize_jlpt_cbt_question(q, sec, session.jlpt_level)],
                        }
                    )

    section_defs = (
        JFT_SECTION_DEFS
        if session.exam_type == LiveExamSchedule.ExamType.JFT
        else JLPT_SECTION_DEFS
    )
    return steps, section_defs


class LiveExamHubAPIView(APIView):
    """GET /api/live-exams/ — Returns active/upcoming JFT-Basic & JLPT Daily Live Exams + past results & announcements."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        _ensure_default_schedules()
        dispatch_due_live_exam_reminders()
        finalize_ended_live_exams()
        ensure_weekly_top10_announcement()

        now_utc = timezone.now()
        schedules = LiveExamSchedule.objects.filter(is_active=True).order_by("exam_type")
        active_sessions = []
        recent_completed = []

        for sched in schedules:
            primary_session, ended_today = _get_active_or_next_session(sched)
            active_sessions.append(_serialize_session_card(primary_session, request.user, now_utc))
            if ended_today:
                recent_completed.append(_serialize_session_card(ended_today, request.user, now_utc))

        # Also include up to 4 most recent completed global sessions for public post-exam standings browsing
        ended_ids = {s["id"] for s in recent_completed}
        past_qs = (
            LiveExamSession.objects.filter(ends_at__lte=now_utc, partner_school__isnull=True)
            .select_related("schedule")
            .order_by("-ends_at")[:6]
        )
        for ps in past_qs:
            if ps.id not in ended_ids:
                recent_completed.append(_serialize_session_card(ps, request.user, now_utc))
                ended_ids.add(ps.id)

        # Include exclusive Academy Live Exams if the user is enrolled in (or owns) a Partner Academy
        academy_sessions = []
        if request.user and request.user.is_authenticated:
            profile = UserProfile.objects.filter(user_id=request.user.id).first()
            school_ids = set()
            if (
                profile
                and profile.partner_school_id
                and profile.partner_status == UserProfile.PartnerStatus.APPROVED
            ):
                school_ids.add(profile.partner_school_id)
            owned_ids = list(
                PartnerSchool.objects.filter(owner=request.user).values_list("id", flat=True)
            )
            school_ids.update(owned_ids)
            if school_ids:
                acad_qs = (
                    LiveExamSession.objects.filter(partner_school_id__in=school_ids)
                    .select_related("schedule", "partner_school")
                    .order_by("-starts_at")[:12]
                )
                academy_sessions = [
                    _serialize_session_card(asess, request.user, now_utc)
                    for asess in acad_qs
                ]

        recent_announcements = [
            serialize_global_announcement(a)
            for a in LiveExamAnnouncement.objects.all()[:8]
        ]

        return Response(
            {
                "server_now": now_utc.isoformat(),
                "sessions": active_sessions,
                "academy_sessions": academy_sessions,
                "recent_ended": recent_completed[:6],
                "announcements": recent_announcements,
            }
        )


class LiveExamRegisterAPIView(APIView):
    """POST /api/live-exams/<pk>/register/ — Register candidate + send confirmation notification & email."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        session = get_object_or_404(
            LiveExamSession.objects.select_related("schedule", "partner_school"), pk=pk
        )
        can_access, _ = _user_can_access_live_session(request.user, session)
        if not can_access:
            school_name = session.partner_school.name if session.partner_school else "its Partner Academy"
            return Response(
                {"detail": f"This live exam is exclusive to approved students enrolled at {school_name}."},
                status=status.HTTP_403_FORBIDDEN,
            )
        now_utc = timezone.now()
        if now_utc >= session.ends_at:
            return Response(
                {"detail": "This live exam session has already ended. Please register for tomorrow's session."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reg, created = LiveExamRegistration.objects.get_or_create(
            session=session,
            user=request.user,
        )

        tz = _resolve_tz(session.schedule.timezone_name)
        local_start = session.starts_at.astimezone(tz)
        rem_mins = max(1, int(session.schedule.reminder_minutes_before or 10))

        if created or not reg.registration_notified:
            notif_title = f"Registered: {session.title}"
            notif_msg = (
                f"You are registered for {session.title} at {local_start.strftime('%I:%M %p')} "
                f"({session.schedule.timezone_name}). We will notify you {rem_mins} minutes before start!"
            )
            action_url = f"/live-exam/{session.id}"
            LiveExamNotification.objects.create(
                user=request.user,
                session=session,
                kind=LiveExamNotification.Kind.REGISTERED,
                title=notif_title,
                message=notif_msg,
                action_url=action_url,
            )
            _safe_send_live_exam_email(
                request.user,
                subject=f"Registration Confirmed: {session.title}",
                heading="Live Exam Registration Confirmed",
                body_lines=[
                    notif_msg,
                    "Note: If you enter after the official start time, you can still join, and your timer will automatically sync to the remaining live time.",
                ],
                cta_label="View Live Exam Hall",
                action_path=action_url,
            )
            reg.registration_notified = True
            reg.save(update_fields=["registration_notified"])

        # Also check if we're already inside the 10-minute window!
        dispatch_due_live_exam_reminders()

        return Response(
            {
                "registered": True,
                "created": created,
                "registered_count": session.registrations.count(),
                "message": f"Registered for {session.title}! A reminder will be sent {rem_mins} minutes before start.",
            }
        )


class LiveExamStartAPIView(APIView):
    """
    POST / GET /api/live-exams/<pk>/start/
    Allows candidates to enter once the live exam starts — including mid-exam late join!
    Computes exact `late_by_seconds` & synced `remaining_seconds` so late joiners see
    a clear Late Entry notice and share the same official exam end time.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        return self._enter_exam(request, pk)

    def post(self, request, pk):
        return self._enter_exam(request, pk)

    def _enter_exam(self, request, pk):
        session = get_object_or_404(
            LiveExamSession.objects.select_related("schedule", "partner_school"), pk=pk
        )
        sensei_key = (request.query_params.get("key") or request.headers.get("X-Sensei-Key") or "").strip()
        can_access, is_staff_or_sensei = _user_can_access_live_session(request.user, session, sensei_key=sensei_key)
        if not can_access:
            school_name = session.partner_school.name if session.partner_school else "its Partner Academy"
            return Response(
                {"detail": f"This live exam is exclusive to approved students enrolled at {school_name}."},
                status=status.HTTP_403_FORBIDDEN,
            )

        now_utc = timezone.now()
        timing = _compute_session_status(session, now_utc)
        is_preview = (
            str(request.query_params.get("preview", "")).lower() in ("1", "true", "yes")
            and is_staff_or_sensei
        )

        if is_preview:
            steps, section_defs = _build_cbt_steps_for_session(session, request)
            tz = _resolve_tz(session.schedule.timezone_name)
            local_start = session.starts_at.astimezone(tz)
            return Response(
                {
                    "already_submitted": False,
                    "is_admin_preview": True,
                    "server_now": now_utc.isoformat(),
                    "session": {
                        "id": session.id,
                        "exam_type": session.exam_type,
                        "jlpt_level": session.jlpt_level,
                        "title": session.title,
                        "starts_at": session.starts_at.isoformat(),
                        "ends_at": session.ends_at.isoformat(),
                        "local_start_label": local_start.strftime("%I:%M %p"),
                        "timezone_name": session.schedule.timezone_name,
                        "duration_seconds": session.duration_seconds,
                        "remaining_seconds": session.duration_seconds,
                        "is_late_entry": False,
                        "late_by_seconds": 0,
                    },
                    "sections": section_defs,
                    "steps": steps,
                    "saved_answers": {},
                }
            )

        if timing["status"] in ("upcoming", "starting_soon"):
            return Response(
                {
                    "detail": "This live exam has not started yet.",
                    "session": _serialize_session_card(session, request.user, now_utc),
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if timing["status"] == "ended":
            return Response(
                {
                    "detail": "This live exam window has ended.",
                    "session": _serialize_session_card(session, request.user, now_utc),
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        # Auto-register candidate if they jumped straight into a live session
        LiveExamRegistration.objects.get_or_create(session=session, user=request.user)

        late_by_seconds = max(0, int((now_utc - session.starts_at).total_seconds()))
        is_late_entry = late_by_seconds >= 60  # 1+ minute after official start time
        remaining_seconds = max(1, int((session.ends_at - now_utc).total_seconds()))

        attempt, created = LiveExamAttempt.objects.get_or_create(
            session=session,
            user=request.user,
            defaults={
                "is_late_entry": is_late_entry,
                "late_by_seconds": late_by_seconds,
                "max_score": 250 if session.exam_type == LiveExamSchedule.ExamType.JFT else 180,
            },
        )

        if attempt.is_completed:
            return Response(
                {
                    "already_submitted": True,
                    "session": _serialize_session_card(session, request.user, now_utc),
                    "attempt": {
                        "scaled_score": attempt.scaled_score,
                        "max_score": attempt.max_score,
                        "correct_count": attempt.correct_count,
                        "total_questions": attempt.total_questions,
                        "passed": attempt.passed,
                        "is_late_entry": attempt.is_late_entry,
                        "late_by_seconds": attempt.late_by_seconds,
                        "section_breakdown": attempt.section_breakdown,
                    },
                    "leaderboard": _serialize_leaderboard(session, limit=25),
                }
            )

        steps, section_defs = _build_cbt_steps_for_session(session, request)
        tz = _resolve_tz(session.schedule.timezone_name)
        local_start = session.starts_at.astimezone(tz)

        return Response(
            {
                "already_submitted": False,
                "server_now": now_utc.isoformat(),
                "session": {
                    "id": session.id,
                    "exam_type": session.exam_type,
                    "jlpt_level": session.jlpt_level,
                    "title": session.title,
                    "starts_at": session.starts_at.isoformat(),
                    "ends_at": session.ends_at.isoformat(),
                    "local_start_label": local_start.strftime("%I:%M %p"),
                    "timezone_name": session.schedule.timezone_name,
                    "duration_seconds": session.duration_seconds,
                    "remaining_seconds": remaining_seconds,
                    "is_late_entry": attempt.is_late_entry,
                    "late_by_seconds": attempt.late_by_seconds,
                },
                "sections": section_defs,
                "steps": steps,
                "saved_answers": attempt.answers or {},
            }
        )


class LiveExamSubmitAPIView(APIView):
    """POST /api/live-exams/<pk>/submit/ — Grades candidate answers and updates daily live leaderboard."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        session = get_object_or_404(
            LiveExamSession.objects.select_related("schedule", "partner_school"), pk=pk
        )
        can_access, _ = _user_can_access_live_session(request.user, session)
        if not can_access:
            return Response(
                {"detail": "You do not have permission to submit answers for this academy live exam."},
                status=status.HTTP_403_FORBIDDEN,
            )
        attempt = LiveExamAttempt.objects.filter(session=session, user=request.user).first()
        if not attempt:
            now_utc = timezone.now()
            late_by = max(0, int((now_utc - session.starts_at).total_seconds()))
            attempt = LiveExamAttempt.objects.create(
                session=session,
                user=request.user,
                is_late_entry=late_by >= 60,
                late_by_seconds=late_by,
                max_score=250 if session.exam_type == LiveExamSchedule.ExamType.JFT else 180,
            )

        raw_answers = request.data.get("answers") or {}
        sections_map = _expand_session_section_ids(session)

        total_correct = 0
        total_questions = 0
        section_breakdown = {}
        review_items = []

        if session.exam_type == LiveExamSchedule.ExamType.JFT:
            all_ids = [qid for sec in JFT_SECTION_DEFS for qid in sections_map.get(sec["key"], [])]
            q_lookup = {
                q.id: q
                for q in Question.objects.filter(id__in=all_ids).prefetch_related("options")
            }
            for sec in JFT_SECTION_DEFS:
                sec_correct = 0
                sec_total = 0
                for qid in sections_map.get(sec["key"], []):
                    q = q_lookup.get(qid)
                    if not q:
                        continue
                    sec_total += 1
                    total_questions += 1
                    submitted = raw_answers.get(str(qid)) or raw_answers.get(f"q{qid}")
                    correct_opt = next((o for o in q.options.all() if o.is_correct), None)
                    selected_opt = next((o for o in q.options.all() if str(o.id) == str(submitted)), None)
                    is_correct = Boolean_val = bool(correct_opt and str(correct_opt.id) == str(submitted))
                    if is_correct:
                        sec_correct += 1
                        total_correct += 1
                    review_items.append(
                        {
                            "id": q.id,
                            "section": sec["name"],
                            "prompt": q.prompt,
                            "is_correct": is_correct,
                            "selected_label": selected_opt.label if selected_opt else "Unanswered",
                            "correct_label": correct_opt.label if correct_opt else "",
                            "explanation": q.translations or {},
                        }
                    )
                section_breakdown[sec["key"]] = {
                    "name": sec["name"],
                    "correct": sec_correct,
                    "total": sec_total,
                }

            max_score = 250
            scaled_score = (
                max(10, round((total_correct / total_questions) * 250))
                if total_questions > 0
                else 10
            )
            passed = scaled_score >= 200
        else:
            all_ids = [qid for sec in JLPT_SECTION_DEFS for qid in sections_map.get(sec["key"], [])]
            q_lookup = {q.id: q for q in JLPTQuestion.objects.filter(id__in=all_ids)}
            for sec in JLPT_SECTION_DEFS:
                sec_correct = 0
                sec_total = 0
                for qid in sections_map.get(sec["key"], []):
                    q = q_lookup.get(qid)
                    if not q:
                        continue
                    sec_total += 1
                    total_questions += 1
                    submitted = raw_answers.get(str(qid)) or raw_answers.get(f"q{qid}")
                    is_correct = bool(q.answer_index and str(q.answer_index) == str(submitted))
                    if is_correct:
                        sec_correct += 1
                        total_correct += 1
                    opts = q.options or []
                    sel_idx = int(submitted) - 1 if str(submitted).isdigit() else -1
                    cor_idx = (q.answer_index - 1) if q.answer_index else -1
                    review_items.append(
                        {
                            "id": q.id,
                            "section": sec["name"],
                            "prompt": q.question,
                            "is_correct": is_correct,
                            "selected_label": opts[sel_idx] if 0 <= sel_idx < len(opts) else "Unanswered",
                            "correct_label": opts[cor_idx] if 0 <= cor_idx < len(opts) else q.answer_text,
                            "explanation": q.explanation or {},
                        }
                    )
                section_breakdown[sec["key"]] = {
                    "name": sec["name"],
                    "correct": sec_correct,
                    "total": sec_total,
                }

            max_score = 180
            scaled_score = round((total_correct / total_questions) * 180) if total_questions > 0 else 0
            passed = scaled_score >= 90

        attempt.answers = raw_answers
        attempt.correct_count = total_correct
        attempt.total_questions = total_questions
        attempt.scaled_score = scaled_score
        attempt.max_score = max_score
        attempt.passed = passed
        attempt.section_breakdown = section_breakdown
        attempt.is_completed = True
        attempt.submitted_at = timezone.now()
        attempt.save()

        leaderboard = _serialize_leaderboard(session, limit=25)
        my_rank = next(
            (r["rank"] for r in leaderboard if r["username"] == request.user.username),
            None,
        )

        return Response(
            {
                "submitted": True,
                "result": {
                    "scaled_score": scaled_score,
                    "max_score": max_score,
                    "correct_count": total_correct,
                    "total_questions": total_questions,
                    "passed": passed,
                    "pass_mark": 200 if session.exam_type == LiveExamSchedule.ExamType.JFT else 90,
                    "is_late_entry": attempt.is_late_entry,
                    "late_by_seconds": attempt.late_by_seconds,
                    "my_rank": my_rank,
                    "section_breakdown": section_breakdown,
                },
                "review": review_items,
                "leaderboard": leaderboard,
            }
        )


class LiveExamLeaderboardAPIView(APIView):
    """GET /api/live-exams/<pk>/leaderboard/"""

    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        session = get_object_or_404(LiveExamSession, pk=pk)
        return Response(
            {
                "session_id": session.id,
                "title": session.title,
                "leaderboard": _serialize_leaderboard(session, limit=50),
            }
        )


class LiveExamResultsAPIView(APIView):
    """
    GET /api/live-exams/<pk>/results/
    Public Post-Exam Results Hall: after an exam ends, candidates cannot enter the test
    anymore, and instead see everyone who took it, problems solved, live rank & overall rank,
    plus a direct card to register for the next scheduled live exam!
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        finalize_ended_live_exams()
        session = get_object_or_404(
            LiveExamSession.objects.select_related("schedule", "partner_school"), pk=pk
        )
        sensei_key = (request.query_params.get("key") or request.headers.get("X-Sensei-Key") or "").strip()
        can_access, _ = _user_can_access_live_session(request.user, session, sensei_key=sensei_key)
        if not can_access:
            school_name = session.partner_school.name if session.partner_school else "its Partner Academy"
            return Response(
                {"detail": f"Results for this live exam are exclusive to {school_name}."},
                status=status.HTTP_403_FORBIDDEN,
            )
        now_utc = timezone.now()
        session_card = _serialize_session_card(session, request.user, now_utc)
        standings = _serialize_leaderboard(session, limit=100)

        next_session_card = None
        if session.partner_school_id is None and session.schedule.is_active:
            next_sess, _ = _get_active_or_next_session(session.schedule)
            if next_sess and next_sess.id != session.id:
                next_session_card = _serialize_session_card(next_sess, request.user, now_utc)
        elif session.partner_school_id is not None:
            upcoming_acad = (
                LiveExamSession.objects.filter(
                    partner_school_id=session.partner_school_id,
                    ends_at__gt=now_utc,
                )
                .exclude(id=session.id)
                .select_related("schedule", "partner_school")
                .order_by("starts_at")
                .first()
            )
            if upcoming_acad:
                next_session_card = _serialize_session_card(upcoming_acad, request.user, now_utc)

        return Response(
            {
                "server_now": now_utc.isoformat(),
                "session": session_card,
                "leaderboard": standings,
                "participants_count": len(standings),
                "next_session": next_session_card,
            }
        )


class LiveExamNotificationsAPIView(APIView):
    """GET /api/live-exams/notifications/ — Fetches user's live exam notifications & dispatches T-10m reminders."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        _ensure_default_schedules()
        dispatch_due_live_exam_reminders()

        notifs = LiveExamNotification.objects.filter(user=request.user).order_by("-created_at")[:15]
        unread_count = LiveExamNotification.objects.filter(user=request.user, is_read=False).count()

        return Response(
            {
                "unread_count": unread_count,
                "notifications": [
                    {
                        "id": n.id,
                        "kind": n.kind,
                        "title": n.title,
                        "message": n.message,
                        "action_url": n.action_url,
                        "is_read": n.is_read,
                        "created_at": n.created_at.isoformat(),
                    }
                    for n in notifs
                ],
            }
        )


class LiveExamNotificationsReadAPIView(APIView):
    """POST /api/live-exams/notifications/read/ — Marks live exam notifications as read."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        notif_id = request.data.get("id")
        qs = LiveExamNotification.objects.filter(user=request.user, is_read=False)
        if notif_id:
            qs = qs.filter(id=notif_id)
        updated = qs.update(is_read=True)
        return Response({"marked_read": updated})


class LiveExamSendRemindersAPIView(APIView):
    """POST / GET /api/live-exams/send-reminders/ — Cron hook to dispatch T-10 min reminders & post-exam announcements."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        sent = dispatch_due_live_exam_reminders()
        finalized = finalize_ended_live_exams()
        ensure_weekly_top10_announcement()
        return Response({"reminders_sent": sent, "sessions_finalized": finalized})

    def post(self, request):
        sent = dispatch_due_live_exam_reminders()
        finalized = finalize_ended_live_exams()
        ensure_weekly_top10_announcement()
        return Response({"reminders_sent": sent, "sessions_finalized": finalized})


def _authorize_partner_sensei(request, school: PartnerSchool) -> bool:
    key = (
        request.query_params.get("key")
        or request.headers.get("X-Sensei-Key")
        or (request.data.get("key") if isinstance(request.data, dict) else "")
        or ""
    ).strip()
    if key and school.access_token and key == school.access_token:
        return True
    user = getattr(request, "user", None)
    if user and user.is_authenticated:
        if user.is_staff or user.is_superuser:
            return True
        if school.owner_id and school.owner_id == user.id:
            return True
    return False


class PartnerLiveExamListCreateAPIView(APIView):
    """
    GET  /api/partners/<slug:slug>/live-exams/ -> List academy-exclusive live exams (Sensei or approved student)
    POST /api/partners/<slug:slug>/live-exams/ -> Sensei schedules a new individual academy live exam
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        school = get_object_or_404(PartnerSchool, slug=slug, is_active=True)
        is_sensei = _authorize_partner_sensei(request, school)
        is_enrolled_student = False
        if not is_sensei and request.user and request.user.is_authenticated:
            profile = UserProfile.objects.filter(user_id=request.user.id).first()
            if (
                profile
                and profile.partner_school_id == school.id
                and profile.partner_status == UserProfile.PartnerStatus.APPROVED
            ):
                is_enrolled_student = True

        if not (is_sensei or is_enrolled_student):
            return Response(
                {"detail": "Only the academy Sensei or approved enrolled students can view this academy's live exams."},
                status=status.HTTP_403_FORBIDDEN,
            )

        finalize_ended_live_exams()
        now_utc = timezone.now()
        sessions = (
            LiveExamSession.objects.filter(partner_school=school)
            .select_related("schedule", "partner_school")
            .order_by("-starts_at")[:25]
        )
        return Response(
            {
                "server_now": now_utc.isoformat(),
                "is_sensei": is_sensei,
                "school": {"id": school.id, "name": school.name, "slug": school.slug},
                "sessions": [_serialize_session_card(s, request.user, now_utc) for s in sessions],
            }
        )

    def post(self, request, slug):
        school = get_object_or_404(PartnerSchool, slug=slug, is_active=True)
        if not _authorize_partner_sensei(request, school):
            return Response(
                {"detail": "Sensei authorization required to create an academy live exam."},
                status=status.HTTP_403_FORBIDDEN,
            )

        _ensure_default_schedules()
        exam_type = (request.data.get("exam_type") or LiveExamSchedule.ExamType.JFT).strip().lower()
        if exam_type not in (LiveExamSchedule.ExamType.JFT, LiveExamSchedule.ExamType.JLPT):
            exam_type = LiveExamSchedule.ExamType.JFT

        schedule = LiveExamSchedule.objects.filter(exam_type=exam_type).first()
        if not schedule:
            _ensure_default_schedules()
            schedule = LiveExamSchedule.objects.get(exam_type=exam_type)

        jlpt_level = (request.data.get("jlpt_level") or "N4").strip().upper()
        if exam_type != LiveExamSchedule.ExamType.JLPT:
            jlpt_level = ""
        elif jlpt_level not in JLPT_ROTATION_LEVELS:
            jlpt_level = "N4"

        tz_name = (request.data.get("timezone_name") or schedule.timezone_name or "Asia/Dhaka").strip()
        tz = _resolve_tz(tz_name)

        # Parse start datetime from either `starts_at` ISO or `exam_date` + `start_time`
        raw_starts = (request.data.get("starts_at") or "").strip()
        raw_date = (request.data.get("exam_date") or "").strip()
        raw_time = (request.data.get("start_time") or "").strip()
        starts_at_utc = None

        if raw_starts:
            try:
                parsed = datetime.datetime.fromisoformat(raw_starts.replace("Z", "+00:00"))
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=tz)
                starts_at_utc = parsed.astimezone(dt_timezone.utc)
            except ValueError:
                return Response({"detail": "Invalid starts_at datetime format."}, status=status.HTTP_400_BAD_REQUEST)
        elif raw_date and raw_time:
            try:
                d_obj = datetime.date.fromisoformat(raw_date)
                t_parts = [int(p) for p in raw_time.split(":")[:2]]
                t_obj = datetime.time(t_parts[0], t_parts[1] if len(t_parts) > 1 else 0)
                starts_at_utc = datetime.datetime.combine(d_obj, t_obj, tzinfo=tz).astimezone(dt_timezone.utc)
            except Exception:
                return Response({"detail": "Invalid exam_date or start_time."}, status=status.HTTP_400_BAD_REQUEST)
        else:
            return Response(
                {"detail": "Please provide exam_date and start_time (or starts_at)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            duration_mins = max(10, min(180, int(request.data.get("duration_minutes") or 60)))
        except (TypeError, ValueError):
            duration_mins = 60
        try:
            per_sec = max(2, min(20, int(request.data.get("questions_per_section") or 10)))
        except (TypeError, ValueError):
            per_sec = 10

        local_start = starts_at_utc.astimezone(tz)
        exam_date = local_start.date()
        ends_at_utc = starts_at_utc + timedelta(minutes=duration_mins)
        target_batch = (request.data.get("target_batch") or "").strip()[:120]

        default_title = (
            f"{school.name} — JLPT {jlpt_level} Live Exam ({exam_date.strftime('%b %d')})"
            if exam_type == LiveExamSchedule.ExamType.JLPT
            else f"{school.name} — JFT-Basic Live Exam ({exam_date.strftime('%b %d')})"
        )
        title = (request.data.get("title") or "").strip()[:255] or default_title

        import time as _t
        payload = _build_random_question_payload(
            schedule,
            exam_date,
            jlpt_level,
            salt=f"school-{school.id}-{int(_t.time())}",
            questions_per_section_override=per_sec,
            partner_school_id=school.id,
        )

        session = LiveExamSession.objects.create(
            schedule=schedule,
            partner_school=school,
            target_batch=target_batch,
            exam_type=exam_type,
            exam_date=exam_date,
            jlpt_level=jlpt_level,
            title=title,
            starts_at=starts_at_utc,
            ends_at=ends_at_utc,
            duration_seconds=duration_mins * 60,
            question_payload=payload,
            custom_time_override=True,
        )

        # Post an academy notification so enrolled students immediately see the scheduled Live Exam
        try:
            PartnerNotification.objects.create(
                school=school,
                title=f"New Live Exam Scheduled: {title}",
                message=(
                    f"Sensei scheduled an exclusive {exam_type.upper()} Live Exam on "
                    f"{local_start.strftime('%b %d, %Y at %I:%M %p')} ({tz_name}) — Duration: {duration_mins} min. "
                    "Open Mock & Live Exams to register!"
                ),
                priority=PartnerNotification.Priority.IMPORTANT,
                target_batch=target_batch,
            )
        except Exception:
            pass

        return Response(
            {
                "detail": "Academy Live Exam scheduled successfully!",
                "session": _serialize_session_card(session, request.user, timezone.now()),
            },
            status=status.HTTP_201_CREATED,
        )


class PartnerLiveExamActionAPIView(APIView):
    """POST /api/partners/<slug:slug>/live-exams/<int:pk>/action/ — Sensei regenerate or delete academy live exam."""

    permission_classes = [permissions.AllowAny]

    def post(self, request, slug, pk):
        school = get_object_or_404(PartnerSchool, slug=slug, is_active=True)
        if not _authorize_partner_sensei(request, school):
            return Response({"detail": "Sensei authorization required."}, status=status.HTTP_403_FORBIDDEN)

        session = get_object_or_404(LiveExamSession, pk=pk, partner_school=school)
        action = (request.data.get("action") or "").strip().lower()

        if action == "delete":
            session.delete()
            return Response({"detail": "Academy Live Exam deleted."})

        if action == "regenerate":
            if session.attempts.exists():
                return Response(
                    {"detail": "Cannot regenerate questions after students have already started this exam."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            import time as _t
            per_sec = int((session.question_payload or {}).get("per_section") or 10)
            session.question_payload = _build_random_question_payload(
                session.schedule,
                session.exam_date,
                session.jlpt_level,
                salt=f"regen-{school.id}-{int(_t.time())}",
                questions_per_section_override=per_sec,
                partner_school_id=school.id,
            )
            session.save(update_fields=["question_payload"])
            return Response(
                {
                    "detail": "Regenerated fresh 4-section grouped questions!",
                    "session": _serialize_session_card(session, request.user, timezone.now()),
                }
            )

        return Response({"detail": f"Unsupported action '{action}'."}, status=status.HTTP_400_BAD_REQUEST)
