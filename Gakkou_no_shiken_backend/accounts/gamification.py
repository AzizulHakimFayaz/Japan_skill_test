"""
Unified Study Points, Starter Journey, Daily Quests, Study Streaks,
Japanese Rank Tiers, Top-50 Personal Celebrations, and Top-10 Global Broadcasts.
Zero emojis — uses crisp Lucide icon names throughout.
"""
import datetime
from django.db import transaction
from django.db.models import F, Sum, Count
from django.utils import timezone
from accounts.models import (
    UserProfile,
    UserPointEvent,
    UserAchievement,
    RankBroadcastNotification,
    HallOfFameEntry,
    PostExamReport,
    SupportThread,
    SupportMessage,
)
from tests.models import Attempt

BDT_TZ = datetime.timezone(datetime.timedelta(hours=6))

# Japanese Rank Tiers (Lucide icon keys — zero emojis)
RANK_TIERS = [
    {
        'code': 'sakura',
        'name': 'Sakura Learner',
        'min_points': 0,
        'icon_name': 'sparkles',
        'accent': '#ec4899',
    },
    {
        'code': 'torii',
        'name': 'Torii Challenger',
        'min_points': 300,
        'icon_name': 'landmark',
        'accent': '#DB1A1A',
    },
    {
        'code': 'samurai',
        'name': 'Samurai Scholar',
        'min_points': 1000,
        'icon_name': 'swords',
        'accent': '#2C687B',
    },
    {
        'code': 'shogun',
        'name': 'Shogun Elite',
        'min_points': 2500,
        'icon_name': 'shield',
        'accent': '#d97706',
    },
    {
        'code': 'sensei_master',
        'name': 'Sensei Master',
        'min_points': 6000,
        'icon_name': 'crown',
        'accent': '#7c3aed',
    },
]

# 5-Step Guided Starter Journey for fresh students
STARTER_QUESTS = [
    {
        'key': 'starter_profile',
        'step': 1,
        'title': 'Complete Your Study Profile',
        'description': 'Add your country, planned exam date, or profile photo to personalize your study plan.',
        'points': 50,
        'href': '/student-portal?tab=profile',
        'cta': 'Update Profile',
        'icon_name': 'user-check',
    },
    {
        'key': 'starter_lesson',
        'step': 2,
        'title': 'Study Your First Japanese Lesson',
        'description': 'Open any Vocabulary, Kanji, or Learn Japanese topic unit to build your foundation.',
        'points': 40,
        'href': '/lessons',
        'cta': 'Start Lesson',
        'icon_name': 'book-open',
    },
    {
        'key': 'starter_game',
        'step': 3,
        'title': 'Play 1 Game Zone Round',
        'description': 'Practice Japanese vocabulary or kanji in Game Zone and earn your first Game XP.',
        'points': 30,
        'href': '/game-zone',
        'cta': 'Open Game Zone',
        'icon_name': 'gamepad-2',
    },
    {
        'key': 'starter_section',
        'step': 4,
        'title': 'Complete 1 Focused Section Drill',
        'description': 'Finish a quick JFT-Basic section practice or JLPT mini-set to sharpen accuracy.',
        'points': 60,
        'href': '/jft-basic',
        'cta': 'Practice Section',
        'icon_name': 'layers',
    },
    {
        'key': 'starter_mock',
        'step': 5,
        'title': 'Complete Your First Full Mock Test',
        'description': 'Take a timed JFT-Basic or SSW CBT mock test and receive your CEFR score report.',
        'points': 100,
        'href': '/tests',
        'cta': 'Start Mock Test',
        'icon_name': 'file-check-2',
    },
]


def get_bdt_now():
    return timezone.now().astimezone(BDT_TZ)


def get_bdt_today():
    return get_bdt_now().date()


def get_bdt_week_start_utc():
    """Returns Monday 00:00:00 BDT (converted to UTC) for the current weekly leaderboard cycle."""
    now_bdt = get_bdt_now()
    monday_bdt = (now_bdt - datetime.timedelta(days=now_bdt.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    return monday_bdt.astimezone(datetime.timezone.utc)


def get_current_iso_week_key():
    d = get_bdt_today()
    iso = d.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


def get_tier_info(points: int):
    pts = max(0, int(points or 0))
    current = RANK_TIERS[0]
    next_tier = None
    for idx, tier in enumerate(RANK_TIERS):
        if pts >= tier['min_points']:
            current = tier
            next_tier = RANK_TIERS[idx + 1] if idx + 1 < len(RANK_TIERS) else None
        else:
            break

    if next_tier:
        span = max(1, next_tier['min_points'] - current['min_points'])
        pct = min(100, int(round(((pts - current['min_points']) / span) * 100)))
        points_to_next = max(0, next_tier['min_points'] - pts)
    else:
        pct = 100
        points_to_next = 0

    return {
        'current': current,
        'next': next_tier,
        'progress_pct': pct,
        'points_to_next': points_to_next,
    }


def _update_study_streak(profile: UserProfile):
    """Updates BDT daily study streak (with automatic 1-day Streak Freeze protection)."""
    today = get_bdt_today()
    last = profile.study_last_active_date
    if last == today:
        return False

    if last is None:
        profile.study_streak = 1
    else:
        gap = (today - last).days
        if gap == 1:
            profile.study_streak = (profile.study_streak or 0) + 1
        elif gap == 2 and (profile.streak_freezes or 0) > 0:
            # Consume 1 Streak Freeze automatically to protect the student's habit!
            profile.streak_freezes -= 1
            profile.study_streak = (profile.study_streak or 0) + 1
        else:
            profile.study_streak = 1

    profile.study_last_active_date = today
    # Earn a Streak Freeze every 7 consecutive days (capped at 3)
    if profile.study_streak > 0 and profile.study_streak % 7 == 0 and (profile.streak_freezes or 0) < 3:
        profile.streak_freezes += 1
    profile.save(update_fields=['study_streak', 'study_last_active_date', 'streak_freezes'])
    return True


def _unlock_achievement(
    user,
    code: str,
    title: str,
    description: str,
    icon_name: str = 'award',
    category: str = 'milestone',
    points_awarded: int = 0,
    rank_snapshot=None,
    board_type: str = '',
):
    """Idempotently unlocks an achievement (returns (obj, created))."""
    obj, created = UserAchievement.objects.get_or_create(
        user=user,
        code=code,
        defaults={
            'category': category,
            'title': title,
            'description': description,
            'icon_name': icon_name,
            'points_awarded': points_awarded,
            'rank_snapshot': rank_snapshot,
            'board_type': board_type,
            'is_seen': False,
        },
    )
    if created and points_awarded > 0:
        UserPointEvent.objects.create(
            user=user,
            source=UserPointEvent.Source.ACHIEVEMENT,
            task_key=f'ach_{code}',
            points=points_awarded,
            title=f'Achievement: {title}',
        )
        UserProfile.objects.filter(user=user).update(study_points=F('study_points') + points_awarded)
    return obj, created


def _get_avatar_url(profile, request=None):
    if not profile or not getattr(profile, 'avatar', None):
        return None
    try:
        from api.serializers import get_absolute_media_url
        return get_absolute_media_url(profile.avatar, request)
    except Exception:
        try:
            return profile.avatar.url
        except Exception:
            return None


def _get_passed_user_ids(since=None):
    """Returns set of user_ids who have passed at least 1 published mock exam (optionally since `since`)."""
    from tests.models import Test
    skill_ids = set(Test.objects.filter(category=Test.Category.SKILL).values_list('id', flat=True))
    qs = Attempt.objects.filter(user__isnull=False, test__is_published=True)
    if since is not None:
        qs = qs.filter(completed_at__gte=since)
    passed_uids = set()
    for uid, tid, score, total_q in qs.values_list('user_id', 'test_id', 'score', 'total_questions').iterator(chunk_size=5000):
        if not score or not total_q or uid in passed_uids:
            continue
        ratio = score / total_q
        scaled = int(round(10 + ratio * 240))
        if (ratio * 100.0 >= 60.0) if tid in skill_ids else (scaled >= 200):
            passed_uids.add(uid)
    return passed_uids


def compute_user_ranks(user):
    """
    Fast Global Rank & Weekly Rank calculation with 'Near Me' rival info.
    FAIRNESS RULE: Only candidates who have passed at least 1 mock exam (all-time for Global,
    or this week for Weekly) can enter the ranked Champions pool (Top 50 / Top 10).
    """
    profile, _ = UserProfile.objects.get_or_create(user=user)
    my_global_pts = profile.study_points or 0

    passed_all_time = _get_passed_user_ids(since=None)
    has_passed_global = user.id in passed_all_time

    # 1. Global Rank (among candidates who have passed at least 1 exam)
    global_rank = None
    points_to_next_global = 0
    next_global_rival = None
    if has_passed_global and my_global_pts > 0:
        ahead_qs = UserProfile.objects.filter(
            user_id__in=passed_all_time,
            study_points__gt=my_global_pts,
        )
        global_rank = ahead_qs.count() + 1
        rival = (
            ahead_qs.select_related('user')
            .order_by('study_points', 'user_id')
            .first()
        )
        if rival:
            points_to_next_global = max(1, rival.study_points - my_global_pts)
            next_global_rival = {
                'username': rival.user.username,
                'full_name': f"{rival.user.first_name} {rival.user.last_name}".strip() or rival.user.username,
                'points': rival.study_points,
                'rank': global_rank - 1,
            }

    # 2. Weekly Rank (Monday 00:00 BDT -> now; must pass >= 1 exam this week for Top 50 / Top 10!)
    week_start_utc = get_bdt_week_start_utc()
    passed_weekly = _get_passed_user_ids(since=week_start_utc)
    has_passed_weekly = user.id in passed_weekly

    weekly_agg_all = list(
        UserPointEvent.objects.filter(created_at__gte=week_start_utc)
        .values('user_id', 'user__username', 'user__first_name', 'user__last_name')
        .annotate(w_pts=Sum('points'))
        .order_by('-w_pts', 'user_id')
    )
    # Sort qualified passers first, then non-passers
    weekly_qualified = [r for r in weekly_agg_all if r['user_id'] in passed_weekly]
    my_weekly_pts = next((r['w_pts'] or 0 for r in weekly_agg_all if r['user_id'] == user.id), 0)

    weekly_rank = None
    points_to_next_weekly = 0
    next_weekly_rival = None
    if has_passed_weekly and my_weekly_pts > 0:
        for idx, row in enumerate(weekly_qualified):
            if row['user_id'] == user.id:
                weekly_rank = idx + 1
                if idx > 0:
                    prev = weekly_qualified[idx - 1]
                    points_to_next_weekly = max(1, (prev['w_pts'] or 0) - my_weekly_pts)
                    prev_name = f"{prev['user__first_name']} {prev['user__last_name']}".strip() or prev['user__username']
                    next_weekly_rival = {
                        'username': prev['user__username'],
                        'full_name': prev_name,
                        'points': prev['w_pts'] or 0,
                        'rank': idx,
                    }
                break

    return {
        'total_points': my_global_pts,
        'weekly_points': my_weekly_pts,
        'has_passed_global': has_passed_global,
        'has_passed_weekly': has_passed_weekly,
        'global_rank': global_rank,
        'weekly_rank': weekly_rank,
        'global_in_top_50': bool(has_passed_global and global_rank and global_rank <= 50),
        'weekly_in_top_50': bool(has_passed_weekly and weekly_rank and weekly_rank <= 50),
        'global_in_top_10': bool(has_passed_global and global_rank and global_rank <= 10),
        'weekly_in_top_10': bool(has_passed_weekly and weekly_rank and weekly_rank <= 10),
        'points_to_next_global': points_to_next_global,
        'points_to_next_weekly': points_to_next_weekly,
        'next_global_rival': next_global_rival,
        'next_weekly_rival': next_weekly_rival,
        'total_ranked_weekly': len(weekly_qualified),
    }


def _maybe_create_top10_broadcast(user, board_type: str, rank_pos: int, points_val: int, tier_code: str):
    """
    Creates a platform-wide Top-10 Broadcast Notification visible to EVERY user.
    24-hour anti-spam cooldown per (user, board_type), bypassed only if user claims Rank #1!
    """
    if not rank_pos or rank_pos > 10:
        return None
    cutoff = timezone.now() - datetime.timedelta(hours=24)
    recent = RankBroadcastNotification.objects.filter(
        user=user,
        board_type=board_type,
        created_at__gte=cutoff,
    ).order_by('-created_at').first()

    if recent:
        # Allow immediate broadcast only if they jumped to #1 and previous wasn't #1
        if not (rank_pos == 1 and recent.rank_position > 1):
            return None

    full_name = f"{user.first_name} {user.last_name}".strip() or user.username
    board_label = 'Weekly Leaderboard' if board_type == 'weekly' else 'Global Leaderboard'
    if rank_pos == 1:
        title = f"New #1 on {board_label}: {full_name}"
        message = f"@{user.username} climbed to Rank #1 on the {board_label} with {points_val:,} Study Points."
    else:
        title = f"Top 10 {board_label}: {full_name} reached #{rank_pos}"
        message = f"@{user.username} broke into Top 10 at Rank #{rank_pos} ({points_val:,} pts). Keep studying to challenge them!"

    return RankBroadcastNotification.objects.create(
        user=user,
        board_type=board_type,
        rank_position=rank_pos,
        points_snapshot=points_val,
        tier_code=tier_code,
        title=title,
        message=message,
    )


def evaluate_user_milestones(user):
    """
    Checks tier promotions, streak badges, Top-50 personal celebrations,
    and Top-10 global/weekly broadcasts. Returns list of newly unlocked achievements.
    """
    profile, _ = UserProfile.objects.get_or_create(user=user)
    profile.refresh_from_db()
    newly_unlocked = []

    # 1. Rank Tier Promotion Achievements
    tier_info = get_tier_info(profile.study_points)
    cur_tier = tier_info['current']
    for t in RANK_TIERS[1:]:  # Skip starter tier 'sakura'
        if profile.study_points >= t['min_points']:
            ach, created = _unlock_achievement(
                user,
                code=f"tier_{t['code']}",
                title=f"Rank Up: {t['name']}",
                description=f"Reached {t['min_points']:,} Study Points and promoted to {t['name']} tier.",
                icon_name=t['icon_name'],
                category='tier',
                points_awarded=0,
            )
            if created:
                newly_unlocked.append(ach)

    # 2. Study Streak Milestones
    streak_milestones = [
        (3, 'streak_3', '3-Day Study Streak', 'Studied consistently for 3 days in a row.', 30),
        (7, 'streak_7', '7-Day Samurai Streak', 'Maintained a 7-day study streak and earned a Streak Freeze.', 100),
        (30, 'streak_30', '30-Day Unstoppable Scholar', 'Studied for 30 consecutive days.', 300),
    ]
    for req_days, code, title, desc, bonus in streak_milestones:
        if (profile.study_streak or 0) >= req_days:
            ach, created = _unlock_achievement(
                user,
                code=code,
                title=title,
                description=desc,
                icon_name='flame',
                category='milestone',
                points_awarded=bonus,
            )
            if created:
                newly_unlocked.append(ach)

    # 3. Top 50 & Top 10 Leaderboard Evaluation (Weekly & Global)
    ranks = compute_user_ranks(user)
    iso_week = get_current_iso_week_key()
    profile.refresh_from_db()
    updated_profile_fields = []

    # Weekly Top 50 / Top 10
    w_rank = ranks['weekly_rank']
    if profile.best_weekly_rank_week != iso_week:
        profile.best_weekly_rank_week = iso_week
        profile.best_weekly_rank = None
        updated_profile_fields.extend(['best_weekly_rank_week', 'best_weekly_rank'])

    if w_rank and w_rank <= 50:
        prev_best_w = profile.best_weekly_rank
        improved_to_top50 = prev_best_w is None or prev_best_w > 50 or w_rank < prev_best_w
        if improved_to_top50:
            profile.best_weekly_rank = w_rank
            if 'best_weekly_rank' not in updated_profile_fields:
                updated_profile_fields.append('best_weekly_rank')
            if w_rank <= 10:
                code = f"top10_weekly_{iso_week}"
                ach, created = _unlock_achievement(
                    user,
                    code=code,
                    title=f"Top 10 Weekly — Rank #{w_rank}",
                    description=f"You broke into the Weekly Top 10 at Rank #{w_rank}! Every student has been notified.",
                    icon_name='crown' if w_rank == 1 else 'trophy',
                    category='top10',
                    points_awarded=75 if w_rank == 1 else 40,
                    rank_snapshot=w_rank,
                    board_type='weekly',
                )
                if created:
                    newly_unlocked.append(ach)
                _maybe_create_top10_broadcast(user, 'weekly', w_rank, ranks['weekly_points'], cur_tier['code'])
            else:
                code = f"top50_weekly_{iso_week}"
                ach, created = _unlock_achievement(
                    user,
                    code=code,
                    title=f"Top 50 Weekly — Rank #{w_rank}",
                    description=f"Outstanding work! You climbed into the Weekly Top 50 at Rank #{w_rank}.",
                    icon_name='trophy',
                    category='top50',
                    points_awarded=25,
                    rank_snapshot=w_rank,
                    board_type='weekly',
                )
                if created:
                    newly_unlocked.append(ach)

    # Global Top 50 / Top 10
    g_rank = ranks['global_rank']
    if g_rank and g_rank <= 50:
        prev_best_g = profile.best_global_rank
        improved_to_top50_g = prev_best_g is None or prev_best_g > 50 or g_rank < prev_best_g
        if improved_to_top50_g:
            profile.best_global_rank = g_rank
            updated_profile_fields.append('best_global_rank')
            if g_rank <= 10:
                code = "top10_global_champion" if g_rank == 1 else "top10_global"
                ach, created = _unlock_achievement(
                    user,
                    code=code,
                    title=f"Global Top 10 — Rank #{g_rank}",
                    description=f"Elite achievement! You reached Global Rank #{g_rank} across all candidates.",
                    icon_name='crown' if g_rank == 1 else 'trophy',
                    category='top10',
                    points_awarded=150 if g_rank == 1 else 80,
                    rank_snapshot=g_rank,
                    board_type='global',
                )
                if created:
                    newly_unlocked.append(ach)
                _maybe_create_top10_broadcast(user, 'global', g_rank, ranks['total_points'], cur_tier['code'])
            else:
                ach, created = _unlock_achievement(
                    user,
                    code="top50_global",
                    title=f"Global Top 50 — Rank #{g_rank}",
                    description=f"You are officially among the Top 50 Japanese exam candidates globally (Rank #{g_rank})!",
                    icon_name='trophy',
                    category='top50',
                    points_awarded=50,
                    rank_snapshot=g_rank,
                    board_type='global',
                )
                if created:
                    newly_unlocked.append(ach)

    if updated_profile_fields:
        profile.save(update_fields=list(dict.fromkeys(updated_profile_fields)))

    return newly_unlocked


def award_points(user, points: int, source: str, title: str, task_key: str = '', unique_task_key: bool = False):
    """
    Safely awards points to a user, updates streak, and evaluates milestones.
    Returns dict {awarded_points, newly_unlocked_count, total_points}.
    """
    if not user or not getattr(user, 'is_authenticated', False) or points <= 0:
        return {'awarded_points': 0, 'newly_unlocked': []}

    if unique_task_key and task_key:
        if UserPointEvent.objects.filter(user=user, task_key=task_key).exists():
            return {'awarded_points': 0, 'newly_unlocked': []}

    with transaction.atomic():
        profile, _ = UserProfile.objects.select_for_update().get_or_create(user=user)
        UserPointEvent.objects.create(
            user=user,
            source=source,
            task_key=task_key,
            points=points,
            title=title[:180],
        )
        profile.study_points = (profile.study_points or 0) + points
        profile.save(update_fields=['study_points'])
        _update_study_streak(profile)

    newly_unlocked = evaluate_user_milestones(user)
    return {
        'awarded_points': points,
        'newly_unlocked': [serialize_achievement(a) for a in newly_unlocked],
    }


def _today_bdt_start_utc():
    now_bdt = get_bdt_now()
    return now_bdt.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(datetime.timezone.utc)


def record_mock_test_reward(user, attempt: Attempt):
    """
    Fair, anti-farming reward hook called right after submitting a JFT/SSW CBT Mock Test.
    - Requires score > 0 (blocks blank 0% spam submissions).
    - 60-minute cooldown on the exact same test_id.
    - Max 5 exam point awards per BDT day.
    """
    if not user or not getattr(user, 'is_authenticated', False):
        return {'awarded_points': 0, 'newly_unlocked': []}
    if not attempt or (attempt.score or 0) <= 0 or (attempt.total_questions or 0) <= 0:
        return {'awarded_points': 0, 'newly_unlocked': []}

    today_utc = _today_bdt_start_utc()
    today_exam_awards = UserPointEvent.objects.filter(
        user=user,
        source=UserPointEvent.Source.MOCK_TEST,
        created_at__gte=today_utc,
    ).count()
    if today_exam_awards >= 5:
        return {'awarded_points': 0, 'newly_unlocked': []}

    # Cooldown: same test within 60 min
    one_hour_ago = timezone.now() - datetime.timedelta(minutes=60)
    if UserPointEvent.objects.filter(
        user=user,
        task_key=f"mock_test_{attempt.test_id}",
        created_at__gte=one_hour_ago,
    ).exists():
        return {'awarded_points': 0, 'newly_unlocked': []}

    pct = (attempt.score / attempt.total_questions)
    base_pts = 40 + int(round(pct * 40))  # 40 to 80 pts based on accuracy
    is_passed = attempt.is_passed
    total_award = base_pts + (70 if is_passed else 0)
    label = f"Passed {attempt.test.title}" if is_passed else f"Completed {attempt.test.title}"

    res = award_points(
        user,
        points=total_award,
        source=UserPointEvent.Source.MOCK_TEST,
        title=label,
        task_key=f"mock_test_{attempt.test_id}",
    )

    # Unlock First Mock & First Pass achievements
    if is_passed:
        ach, created = _unlock_achievement(
            user,
            code='first_pass',
            title='First Exam Pass',
            description='Passed your first official-style CBT mock exam with a passing score.',
            icon_name='medal',
            category='milestone',
            points_awarded=150,
        )
        if created:
            res['awarded_points'] += 150
            res['newly_unlocked'].append(serialize_achievement(ach))

    return res


def record_section_or_jlpt_reward(user, title: str, score: int, total: int, source_type: str = 'section_practice', ref_key: str = ''):
    """Fair anti-farming reward hook for JFT Section Drills & JLPT Sets."""
    if not user or not getattr(user, 'is_authenticated', False) or score <= 0 or total <= 0:
        return {'awarded_points': 0, 'newly_unlocked': []}

    today_utc = _today_bdt_start_utc()
    today_count = UserPointEvent.objects.filter(
        user=user,
        source__in=[UserPointEvent.Source.SECTION_PRACTICE, UserPointEvent.Source.JLPT_TEST],
        created_at__gte=today_utc,
    ).count()
    if today_count >= 8:
        return {'awarded_points': 0, 'newly_unlocked': []}

    pct = score / total
    pts = 25 + int(round(pct * 30)) + (25 if pct >= 0.8 else 0)
    return award_points(
        user,
        points=pts,
        source=source_type,
        title=title,
        task_key=ref_key or f"{source_type}_{get_bdt_today().isoformat()}_{today_count}",
    )


def record_game_zone_reward(user, xp_delta: int):
    """Awards study points when user earns real XP in Game Zone (capped at 5 awards/day)."""
    if not user or not getattr(user, 'is_authenticated', False) or (xp_delta or 0) < 10:
        return {'awarded_points': 0, 'newly_unlocked': []}

    today_utc = _today_bdt_start_utc()
    today_count = UserPointEvent.objects.filter(
        user=user,
        source=UserPointEvent.Source.GAME_ZONE,
        created_at__gte=today_utc,
    ).count()
    if today_count >= 5:
        return {'awarded_points': 0, 'newly_unlocked': []}

    pts = min(35, max(15, int(xp_delta // 3)))
    return award_points(
        user,
        points=pts,
        source=UserPointEvent.Source.GAME_ZONE,
        title='Game Zone Practice Round',
        task_key=f"game_{get_bdt_today().isoformat()}_{today_count}",
    )


def record_lesson_reward(user, lesson_key: str, lesson_title: str = 'Japanese Lesson'):
    """Awards study points for studying a lesson (unique per lesson per day, max 10/day)."""
    if not user or not getattr(user, 'is_authenticated', False):
        return {'awarded_points': 0, 'newly_unlocked': []}

    today_str = get_bdt_today().isoformat()
    unique_key = f"lesson_{lesson_key}_{today_str}"
    today_utc = _today_bdt_start_utc()
    today_count = UserPointEvent.objects.filter(
        user=user,
        source=UserPointEvent.Source.LESSON,
        created_at__gte=today_utc,
    ).count()
    if today_count >= 10:
        return {'awarded_points': 0, 'newly_unlocked': []}

    return award_points(
        user,
        points=25,
        source=UserPointEvent.Source.LESSON,
        title=f"Studied: {lesson_title}",
        task_key=unique_key,
        unique_task_key=True,
    )


def serialize_achievement(ach: UserAchievement):
    return {
        'id': ach.id,
        'code': ach.code,
        'category': ach.category,
        'title': ach.title,
        'description': ach.description,
        'icon_name': ach.icon_name,
        'points_awarded': ach.points_awarded,
        'rank_snapshot': ach.rank_snapshot,
        'board_type': ach.board_type,
        'is_seen': ach.is_seen,
        'unlocked_at': ach.unlocked_at.isoformat(),
    }


def serialize_broadcast(b: RankBroadcastNotification, request=None):
    prof = getattr(b.user, 'profile', None)
    return {
        'id': b.id,
        'user_id': b.user_id,
        'username': b.user.username,
        'full_name': f"{b.user.first_name} {b.user.last_name}".strip() or b.user.username,
        'avatar_url': _get_avatar_url(prof, request),
        'board_type': b.board_type,
        'board_label': b.get_board_type_display(),
        'rank_position': b.rank_position,
        'points_snapshot': b.points_snapshot,
        'tier_code': b.tier_code,
        'title': b.title,
        'message': b.message,
        'created_at': b.created_at.isoformat(),
    }


def _evaluate_starter_and_daily_quests(user):
    """Builds the 5-step Starter Journey + Rule-of-3 Daily Quests with real DB completion states."""
    profile, _ = UserProfile.objects.get_or_create(user=user)
    today_str = get_bdt_today().isoformat()
    today_utc = _today_bdt_start_utc()

    claimed_keys = set(
        UserPointEvent.objects.filter(
            user=user,
            source__in=[UserPointEvent.Source.STARTER_TASK, UserPointEvent.Source.DAILY_QUEST],
        ).values_list('task_key', flat=True)
    )

    # Real activity checks for Starter Journey
    has_profile_done = bool(
        (profile.country and profile.country.strip())
        and (profile.planned_exam_date or profile.avatar)
    )
    has_lesson_done = UserPointEvent.objects.filter(
        user=user, source=UserPointEvent.Source.LESSON
    ).exists()
    has_game_done = (profile.game_xp or 0) > 0 or UserPointEvent.objects.filter(
        user=user, source=UserPointEvent.Source.GAME_ZONE
    ).exists()
    has_section_done = UserPointEvent.objects.filter(
        user=user,
        source__in=[UserPointEvent.Source.SECTION_PRACTICE, UserPointEvent.Source.JLPT_TEST],
    ).exists()
    has_mock_done = Attempt.objects.filter(user=user).exists()

    starter_eligibility = {
        'starter_profile': has_profile_done,
        'starter_lesson': has_lesson_done,
        'starter_game': has_game_done,
        'starter_section': has_section_done,
        'starter_mock': has_mock_done,
    }

    starter_list = []
    next_recommended = None
    for q in STARTER_QUESTS:
        key = q['key']
        claimed = key in claimed_keys
        eligible = bool(starter_eligibility.get(key, False)) or claimed
        item = {
            **q,
            'eligible': eligible,
            'claimed': claimed,
            'can_claim': eligible and not claimed,
        }
        starter_list.append(item)
        if next_recommended is None and not claimed:
            next_recommended = item

    # Real activity checks for Rule-of-3 Daily Quests (today BDT)
    today_events = set(
        UserPointEvent.objects.filter(user=user, created_at__gte=today_utc).values_list('source', flat=True)
    )
    today_has_attempt = Attempt.objects.filter(user=user, completed_at__gte=today_utc).exists()
    today_has_practice = bool(
        UserPointEvent.Source.LESSON in today_events
        or UserPointEvent.Source.GAME_ZONE in today_events
        or profile.game_last_played == get_bdt_today()
    )
    today_has_exam = bool(
        today_has_attempt
        or UserPointEvent.Source.MOCK_TEST in today_events
        or UserPointEvent.Source.SECTION_PRACTICE in today_events
        or UserPointEvent.Source.JLPT_TEST in today_events
    )

    daily_defs = [
        {
            'key': f'daily_checkin_{today_str}',
            'base_key': 'daily_checkin',
            'title': 'Daily Study Check-In',
            'description': 'Claim your daily check-in reward and keep your study streak alive.',
            'points': 20,
            'href': '',
            'cta': 'Claim +20 pts',
            'icon_name': 'calendar-check',
            'eligible': True,
        },
        {
            'key': f'daily_practice_{today_str}',
            'base_key': 'daily_practice',
            'title': 'Study 1 Lesson or Play Game Zone',
            'description': 'Learn new Japanese vocabulary in Lessons or complete a round in Game Zone today.',
            'points': 35,
            'href': '/lessons',
            'cta': 'Start Studying',
            'icon_name': 'book-open',
            'eligible': today_has_practice,
        },
        {
            'key': f'daily_exam_{today_str}',
            'base_key': 'daily_exam',
            'title': 'Complete 1 Mock Test or Section Drill',
            'description': 'Practice any JFT-Basic, JLPT, or SSW mock test or section quiz today.',
            'points': 75,
            'href': '/tests',
            'cta': 'Practice Test',
            'icon_name': 'target',
            'eligible': today_has_exam,
        },
    ]

    daily_list = []
    for d in daily_defs:
        claimed = d['key'] in claimed_keys
        eligible = d['eligible'] or claimed
        item = {
            **d,
            'eligible': eligible,
            'claimed': claimed,
            'can_claim': eligible and not claimed,
        }
        daily_list.append(item)
        if next_recommended is None and not claimed:
            next_recommended = item

    return starter_list, daily_list, next_recommended


def get_gamification_summary(user, request=None):
    """Full dashboard payload for /api/gamification/summary/."""
    profile, _ = UserProfile.objects.get_or_create(user=user)
    ranks = compute_user_ranks(user)
    tier_info = get_tier_info(profile.study_points)
    starter_quests, daily_quests, next_recommended = _evaluate_starter_and_daily_quests(user)

    all_achievements = list(UserAchievement.objects.filter(user=user).order_by('-unlocked_at')[:30])
    unseen = [serialize_achievement(a) for a in all_achievements if not a.is_seen]

    starter_done = sum(1 for q in starter_quests if q['claimed'])
    daily_done = sum(1 for q in daily_quests if q['claimed'])

    # Post-Exam Check-In Detection (triggers only for recent exam dates within the last 14 days)
    today_bdt = get_bdt_today()
    recent_cutoff = today_bdt - datetime.timedelta(days=14)
    needs_post_exam_checkin = bool(
        profile.planned_exam_date
        and recent_cutoff <= profile.planned_exam_date < today_bdt
        and profile.post_exam_checked_date != profile.planned_exam_date
    )
    if needs_post_exam_checkin and profile.post_exam_email_sent_date != profile.planned_exam_date:
        # Automatically drop direct Support Chat check-in message + send post-exam email once!
        send_post_exam_support_and_email(user, request=request, send_email=True)

    return {
        'user_avatar_url': _get_avatar_url(profile, request),
        'user_full_name': f"{user.first_name} {user.last_name}".strip() or user.username,
        'planned_exam_date': profile.planned_exam_date.isoformat() if profile.planned_exam_date else None,
        'target_exam': profile.target_exam or 'jft_basic',
        'target_exam_display': profile.get_target_exam_display() if profile else 'JFT-Basic (A2 Standard)',
        'needs_post_exam_checkin': needs_post_exam_checkin,
        'needs_exam_date_reminder': not bool(profile.planned_exam_date),
        'points': {
            'total_points': profile.study_points or 0,
            'weekly_points': ranks['weekly_points'],
            'tier': tier_info['current'],
            'next_tier': tier_info['next'],
            'tier_progress_pct': tier_info['progress_pct'],
            'points_to_next_tier': tier_info['points_to_next'],
            'study_streak': profile.study_streak or 0,
            'streak_freezes': profile.streak_freezes or 0,
        },
        'ranks': ranks,
        'starter_quests': starter_quests,
        'starter_progress': {'completed': starter_done, 'total': len(starter_quests)},
        'daily_quests': daily_quests,
        'daily_progress': {'completed': daily_done, 'total': len(daily_quests)},
        'next_recommended': next_recommended,
        'achievements': [serialize_achievement(a) for a in all_achievements],
        'pending_celebrations': unseen,
        'all_tiers': RANK_TIERS,
    }


def claim_quest_reward(user, task_key: str, request=None):
    """Validates eligibility and claims a Starter or Daily quest reward."""
    starter_quests, daily_quests, _ = _evaluate_starter_and_daily_quests(user)
    all_quests = starter_quests + daily_quests
    target = next((q for q in all_quests if q['key'] == task_key or q.get('base_key') == task_key), None)
    if not target:
        return None, 'Unknown quest key.'
    if target['claimed']:
        return None, 'Quest reward already claimed.'
    if not target['eligible']:
        return None, 'Complete the required learning activity first to unlock this reward.'

    source = (
        UserPointEvent.Source.STARTER_TASK
        if target['key'].startswith('starter_')
        else UserPointEvent.Source.DAILY_QUEST
    )
    res = award_points(
        user,
        points=target['points'],
        source=source,
        title=target['title'],
        task_key=target['key'],
        unique_task_key=True,
    )
    summary = get_gamification_summary(user, request=request)
    return {
        'claimed_quest': target,
        'awarded_points': res['awarded_points'],
        'newly_unlocked': res['newly_unlocked'],
        'summary': summary,
    }, None


def backfill_existing_users_study_points():
    """
    Fast bulk credit for existing users so current active students immediately have
    accurate study_points derived from their existing mock attempts & game_xp.
    Uses bulk_update (single transaction, <0.3s for 5,000+ users on SQLite).
    Also cleans up any premature pre-backfill Global Top-10 broadcasts (<500 pts).
    """
    from tests.models import Test

    skill_ids = set(Test.objects.filter(category=Test.Category.SKILL).values_list('id', flat=True))
    week_start_utc = get_bdt_week_start_utc()

    attempt_points = {}
    weekly_attempt_points = {}
    for uid, tid, score, total_q, completed_at in Attempt.objects.filter(user__isnull=False).values_list(
        'user_id', 'test_id', 'score', 'total_questions', 'completed_at'
    ).iterator(chunk_size=5000):
        if not score or not total_q:
            continue
        ratio = score / total_q
        scaled = int(round(10 + ratio * 240))
        passed = (ratio * 100.0 >= 60.0) if tid in skill_ids else (scaled >= 200)
        pts = 30 + int(round(ratio * 30)) + (60 if passed else 0)
        attempt_points[uid] = min(15000, attempt_points.get(uid, 0) + pts)
        if completed_at and completed_at >= week_start_utc:
            weekly_attempt_points[uid] = min(3000, weekly_attempt_points.get(uid, 0) + pts)

    to_update = []
    for prof in UserProfile.objects.filter(study_points=0).only('id', 'user_id', 'game_xp', 'study_points'):
        pts = attempt_points.get(prof.user_id, 0) + min(2000, (prof.game_xp or 0) // 5)
        if pts > 0:
            prof.study_points = pts
            to_update.append(prof)

    if to_update:
        UserProfile.objects.bulk_update(to_update, ['study_points'], batch_size=500)

    # Also backfill this week's existing mock attempts into UserPointEvent (idempotent)
    if weekly_attempt_points:
        iso_week = get_current_iso_week_key()
        existing_keys = set(
            UserPointEvent.objects.filter(
                source=UserPointEvent.Source.BACKFILL,
                task_key__startswith=f"bf_week_{iso_week}_",
            ).values_list('task_key', flat=True)
        )
        new_events = []
        for uid, w_pts in weekly_attempt_points.items():
            key = f"bf_week_{iso_week}_{uid}"
            if key not in existing_keys and w_pts > 0:
                new_events.append(
                    UserPointEvent(
                        user_id=uid,
                        source=UserPointEvent.Source.BACKFILL,
                        task_key=key,
                        points=w_pts,
                        title="Weekly Mock Exam History Credit",
                    )
                )
        if new_events:
            UserPointEvent.objects.bulk_create(new_events, batch_size=500)

    # Clean up any premature broadcasts from non-passers or pre-backfill low-point Global #1s
    passed_all_time = _get_passed_user_ids(since=None)
    passed_weekly = _get_passed_user_ids(since=week_start_utc)
    RankBroadcastNotification.objects.filter(
        board_type=RankBroadcastNotification.BoardType.GLOBAL,
    ).exclude(user_id__in=passed_all_time).delete()
    RankBroadcastNotification.objects.filter(
        board_type=RankBroadcastNotification.BoardType.WEEKLY,
    ).exclude(user_id__in=passed_weekly).delete()
    RankBroadcastNotification.objects.filter(
        board_type=RankBroadcastNotification.BoardType.GLOBAL,
        points_snapshot__lt=500,
    ).delete()
    UserProfile.objects.filter(best_global_rank__lte=50).exclude(user_id__in=passed_all_time).update(best_global_rank=None)

    return len(to_update)


# ==============================================================================
# ACTIVE EXAM-DATE LIFECYCLE, HALL OF FAME ALUMNI & POST-EXAM CHECK-IN ENGINE
# ==============================================================================

def is_profile_active_for_leaderboard(profile, last_activity_dt=None) -> bool:
    """
    Determines whether a candidate belongs on the Active Exam Leaderboard or
    has graduated into the Hall of Fame (Alumni):
      1. If planned_exam_date is set: Active until planned_exam_date + 3 days grace period.
      2. If planned_exam_date is NOT set (older account): Active if they had exam/point
         activity in the last 45 days; otherwise moved to Hall of Fame Alumni.
    """
    today_bdt = get_bdt_today()
    if profile and profile.planned_exam_date:
        return today_bdt <= (profile.planned_exam_date + datetime.timedelta(days=3))

    # No exam date set: keep active only if recently studying (within 45 days)
    cutoff_45d = timezone.now() - datetime.timedelta(days=45)
    if profile and profile.study_last_active_date:
        if profile.study_last_active_date >= (today_bdt - datetime.timedelta(days=45)):
            return True
    if last_activity_dt and last_activity_dt >= cutoff_45d:
        return True
    return False


def _format_cohort_label(date_obj=None, fallback_dt=None) -> str:
    """Formats cohort label cleanly; ignores accidental birth-year dates (< 2024)."""
    d = date_obj
    if d and getattr(d, 'year', 9999) < 2024:
        d = None
    if d is None and fallback_dt is not None:
        d = fallback_dt.astimezone(BDT_TZ).date() if hasattr(fallback_dt, 'astimezone') else fallback_dt
    if d is None or getattr(d, 'year', 9999) < 2024:
        d = get_bdt_today()
    return d.strftime('%b %Y') + ' Cohort'


def send_post_exam_support_and_email(user, request=None, send_email: bool = True):
    """
    Idempotently sends:
      1. A direct check-in message in the candidate's Support Chat thread.
      2. An automatic post-exam email via cPanel SMTP (if user has email & send_email=True).
    Guaranteed to fire at most ONCE per planned_exam_date.
    """
    profile, _ = UserProfile.objects.get_or_create(user=user)
    exam_date = profile.planned_exam_date
    if not exam_date or profile.post_exam_email_sent_date == exam_date:
        return {'support_sent': False, 'email_sent': False}

    # Mark sent first so concurrent calls never double-send
    UserProfile.objects.filter(pk=profile.pk).update(post_exam_email_sent_date=exam_date)

    date_str = exam_date.strftime('%B %d, %Y')
    display_name = user.first_name or user.username
    support_sent = False
    email_sent = False

    # 1. Direct message in Support Chat (SupportThread + SupportMessage)
    try:
        thread, _ = SupportThread.objects.get_or_create(
            user=user,
            defaults={'subject': f'Post-Exam Check-In ({date_str})'},
        )
        msg_body = (
            f"Hello {display_name}! We noticed your planned exam date ({date_str}) has just passed. "
            f"Did you complete your exam? Please reply here with your official score and any memorable "
            f"questions or topics you encountered — or let us know if you would like to extend your exam "
            f"date for your next attempt. We would love to celebrate your achievement in our Hall of Fame!"
        )
        SupportMessage.objects.create(
            thread=thread,
            sender_type=SupportMessage.SenderType.ADMIN,
            sender_name='Gakkou No Shiken Support',
            body=msg_body,
            is_read=False,
        )
        SupportThread.objects.filter(pk=thread.pk).update(
            status=SupportThread.Status.REPLIED,
            unread_by_user=F('unread_by_user') + 1,
            last_message_preview=msg_body[:250],
            last_message_at=timezone.now(),
        )
        support_sent = True
    except Exception:
        pass

    # 2. Automatic Email via cPanel SMTP
    if send_email and user.email:
        try:
            from accounts.emails import send_post_exam_followup_email
            email_sent = send_post_exam_followup_email(user, exam_date, request=request)
        except Exception:
            email_sent = False

    return {'support_sent': support_sent, 'email_sent': email_sent}


def _get_user_exam_snapshot(user):
    from tests.models import Test
    skill_ids = set(Test.objects.filter(category=Test.Category.SKILL).values_list('id', flat=True))
    passed_cnt = 0
    highest_scaled = 0
    for tid, score, total_q in Attempt.objects.filter(user=user, test__is_published=True).values_list(
        'test_id', 'score', 'total_questions'
    ):
        if not total_q:
            continue
        ratio = (score or 0) / total_q
        scaled = int(round(10 + ratio * 240))
        if scaled > highest_scaled:
            highest_scaled = scaled
        if (ratio * 100.0 >= 60.0) if tid in skill_ids else (scaled >= 200):
            passed_cnt += 1
    return passed_cnt, highest_scaled


def archive_user_to_hall_of_fame(
    user,
    reason: str = HallOfFameEntry.GraduationReason.EXAM_COMPLETED,
    official_score: str = '',
    official_passed=None,
    student_tip: str = '',
    cohort_date=None,
):
    """Archives the user's current exam-cycle achievement permanently in HallOfFameEntry."""
    profile, _ = UserProfile.objects.get_or_create(user=user)
    passed_cnt, highest_scaled = _get_user_exam_snapshot(user)
    pts = profile.study_points or 0
    tier_code = get_tier_info(pts)['current']['code']
    cohort_label = _format_cohort_label(cohort_date or profile.planned_exam_date)
    exam_track = profile.get_target_exam_display() if profile else 'JFT-Basic (A2 Standard)'

    # Update existing entry for same user + same cohort if present, otherwise create
    existing = HallOfFameEntry.objects.filter(user=user, exam_cohort_label=cohort_label).first()
    if existing:
        existing.final_points = max(existing.final_points, pts)
        existing.passed_exams = max(existing.passed_exams, passed_cnt)
        existing.highest_mock_score = max(existing.highest_mock_score, highest_scaled)
        existing.tier_code = tier_code
        existing.graduation_reason = reason
        if official_score:
            existing.official_score = official_score[:40]
        if official_passed is not None:
            existing.official_passed = official_passed
        if student_tip:
            existing.student_tip = student_tip[:280]
        existing.save()
        return existing

    return HallOfFameEntry.objects.create(
        user=user,
        exam_cohort_label=cohort_label,
        exam_track=exam_track,
        graduation_reason=reason,
        final_points=pts,
        passed_exams=passed_cnt,
        highest_mock_score=highest_scaled,
        tier_code=tier_code,
        official_score=(official_score or '')[:40],
        official_passed=official_passed,
        student_tip=(student_tip or '')[:280],
    )


def serialize_hall_of_fame_entry(entry: HallOfFameEntry, request=None):
    from accounts.geolocation import resolve_user_country_and_flag
    u = entry.user
    prof = getattr(u, 'profile', None)
    country, flag = resolve_user_country_and_flag(prof)
    tier_obj = next((t for t in RANK_TIERS if t['code'] == entry.tier_code), RANK_TIERS[0])
    return {
        'id': f"hof_{entry.id}",
        'user_id': u.id,
        'username': u.username,
        'full_name': f"{u.first_name} {u.last_name}".strip() or u.username,
        'avatar_url': _get_avatar_url(prof, request),
        'country': country,
        'country_flag': flag,
        'exam_cohort_label': entry.exam_cohort_label,
        'exam_track': entry.exam_track,
        'graduation_reason': entry.graduation_reason,
        'graduation_reason_label': entry.get_graduation_reason_display(),
        'final_points': entry.final_points,
        'passed_exams': entry.passed_exams,
        'highest_mock_score': entry.highest_mock_score,
        'tier': tier_obj,
        'official_score': entry.official_score,
        'official_passed': entry.official_passed,
        'student_tip': entry.student_tip,
        'graduated_at': entry.graduated_at.isoformat(),
    }


def get_hall_of_fame_list(request=None, limit: int = 60):
    """
    Returns the public Hall of Fame combining:
      1. Explicit HallOfFameEntry alumni (graduated, reported official scores, or archived cycles)
      2. Auto-graduated past veterans (exam date >3d past or >45d inactive without exam date)
    """
    from accounts.geolocation import resolve_user_country_and_flag

    entries = list(
        HallOfFameEntry.objects.select_related('user', 'user__profile')
        .filter(final_points__gt=0)
        .order_by('-official_passed', '-final_points', '-graduated_at')[:limit]
    )
    items = [serialize_hall_of_fame_entry(e, request=request) for e in entries]
    seen_uids = {e.user_id for e in entries}

    # Include auto-graduated inactive veterans (so Hall of Fame is populated on Day 1!)
    if len(items) < limit:
        from tests.models import Test
        skill_ids = set(Test.objects.filter(category=Test.Category.SKILL).values_list('id', flat=True))
        user_last_dt = {}
        user_passed = {}
        user_hi = {}
        for uid, tid, score, total_q, completed_at in Attempt.objects.filter(
            user__isnull=False, test__is_published=True
        ).values_list('user_id', 'test_id', 'score', 'total_questions', 'completed_at').iterator(chunk_size=5000):
            if uid in seen_uids or not total_q:
                continue
            if completed_at and (uid not in user_last_dt or completed_at > user_last_dt[uid]):
                user_last_dt[uid] = completed_at
            ratio = (score or 0) / total_q
            scaled = int(round(10 + ratio * 240))
            if scaled > user_hi.get(uid, 0):
                user_hi[uid] = scaled
            if (ratio * 100.0 >= 60.0) if tid in skill_ids else (scaled >= 200):
                user_passed[uid] = user_passed.get(uid, 0) + 1

        candidate_uids = [uid for uid, p in user_passed.items() if p >= 1]
        if candidate_uids:
            alumni_profiles = (
                UserProfile.objects.filter(user_id__in=candidate_uids)
                .select_related('user')
                .order_by('-study_points')
            )
            auto_rows = []
            for prof in alumni_profiles:
                last_dt = user_last_dt.get(prof.user_id)
                if is_profile_active_for_leaderboard(prof, last_activity_dt=last_dt):
                    continue  # Still active on live leaderboard!
                u = prof.user
                pts = prof.study_points or min(15000, user_passed.get(u.id, 0) * 110)
                if pts <= 0:
                    continue
                country, flag = resolve_user_country_and_flag(prof)
                cohort_label = _format_cohort_label(prof.planned_exam_date, fallback_dt=last_dt)
                auto_rows.append({
                    'id': f"alumni_{u.id}",
                    'user_id': u.id,
                    'username': u.username,
                    'full_name': f"{u.first_name} {u.last_name}".strip() or u.username,
                    'avatar_url': _get_avatar_url(prof, request),
                    'country': country,
                    'country_flag': flag,
                    'exam_cohort_label': cohort_label,
                    'exam_track': prof.get_target_exam_display(),
                    'graduation_reason': 'auto_graduated' if prof.planned_exam_date else 'inactive_alumni',
                    'graduation_reason_label': 'Exam Cohort Alumni',
                    'final_points': pts,
                    'passed_exams': user_passed.get(u.id, 0),
                    'highest_mock_score': user_hi.get(u.id, 0),
                    'tier': get_tier_info(pts)['current'],
                    'official_score': '',
                    'official_passed': None,
                    'student_tip': '',
                    'graduated_at': last_dt.isoformat() if last_dt else timezone.now().isoformat(),
                })
            auto_rows.sort(key=lambda r: (r['final_points'], r['passed_exams']), reverse=True)
            items.extend(auto_rows[: max(0, limit - len(items))])

    for idx, row in enumerate(items):
        row['hall_rank'] = idx + 1
    return items


def handle_post_exam_checkin(user, action: str, data: dict, request=None):
    """
    Processes candidate's post-exam check-in choice:
      - 'completed': saves PostExamReport, forwards score & recalled questions to Support Chat,
                     archives candidate to Hall of Fame, and returns shareable alumni card.
      - 'extend':    archives old cycle to Hall of Fame, starts fresh Active Leaderboard season
                     with 15% veteran head-start (max 300 pts), and saves new planned_exam_date.
      - 'set_exam_date': sets planned_exam_date for older accounts that had none.
      - 'dismiss':   acknowledges check-in for current exam date.
    """
    profile, _ = UserProfile.objects.get_or_create(user=user)
    today_bdt = get_bdt_today()
    prev_exam_date = profile.planned_exam_date

    if action == 'completed':
        outcome = str(data.get('outcome') or 'passed').strip().lower()
        if outcome not in ('passed', 'retaking'):
            outcome = 'passed'
        official_score = str(data.get('official_score') or '').strip()[:40]
        questions_recalled = str(data.get('questions_recalled') or '').strip()[:2000]
        advice_for_juniors = str(data.get('advice_for_juniors') or '').strip()[:280]
        match_rating = data.get('match_rating')
        try:
            match_rating = max(1, min(5, int(match_rating))) if match_rating not in (None, '') else None
        except (TypeError, ValueError):
            match_rating = None

        report = PostExamReport.objects.create(
            user=user,
            exam_date=prev_exam_date,
            exam_track=profile.get_target_exam_display(),
            outcome=outcome,
            official_score=official_score,
            match_rating=match_rating,
            questions_recalled=questions_recalled,
            advice_for_juniors=advice_for_juniors,
        )

        # Forward score & recalled exam questions directly into Support Chat so admin sees it!
        try:
            thread, _ = SupportThread.objects.get_or_create(
                user=user,
                defaults={'subject': 'Post-Exam Score & Questions Feedback'},
            )
            parts = [
                f"Post-Exam Report ({profile.get_target_exam_display()}):",
                f"Result: {'Passed' if outcome == 'passed' else 'Completed / Planning Retake'}",
            ]
            if official_score:
                parts.append(f"Official Score: {official_score}")
            if match_rating:
                parts.append(f"Mock Accuracy Rating: {match_rating}/5")
            if questions_recalled:
                parts.append(f"Recalled Questions / Topics: {questions_recalled}")
            if advice_for_juniors:
                parts.append(f"Tip for Juniors: {advice_for_juniors}")
            summary_msg = "\n".join(parts)[:1500]
            SupportMessage.objects.create(
                thread=thread,
                sender_type=SupportMessage.SenderType.USER,
                sender_name=f"{user.first_name} {user.last_name}".strip() or user.username,
                body=summary_msg,
                is_read=False,
            )
            SupportThread.objects.filter(pk=thread.pk).update(
                status=SupportThread.Status.NEEDS_REPLY,
                unread_by_admin=F('unread_by_admin') + 1,
                last_message_preview=summary_msg[:250],
                last_message_at=timezone.now(),
            )
        except Exception:
            pass

        # Archive permanently in Hall of Fame
        hof_entry = archive_user_to_hall_of_fame(
            user,
            reason=HallOfFameEntry.GraduationReason.EXAM_COMPLETED,
            official_score=official_score,
            official_passed=(outcome == 'passed'),
            student_tip=advice_for_juniors,
            cohort_date=prev_exam_date,
        )

        # Mark post-exam checked & award Alumni Contributor badge (+100 pts)
        if prev_exam_date:
            UserProfile.objects.filter(pk=profile.pk).update(post_exam_checked_date=prev_exam_date)
        _unlock_achievement(
            user,
            code=f"exam_alumni_{prev_exam_date.isoformat() if prev_exam_date else today_bdt.isoformat()}",
            title='Hall of Fame Alumni',
            description='Shared your real exam experience and graduated into the Gakkou No Shiken Hall of Fame.',
            icon_name='award',
            category='milestone',
            points_awarded=100,
        )

        return {
            'status': 'graduated',
            'report_id': report.id,
            'hall_of_fame_entry': serialize_hall_of_fame_entry(hof_entry, request=request),
            'summary': get_gamification_summary(user, request=request),
        }, None

    if action in ('extend', 'set_exam_date'):
        raw_date = str(data.get('new_exam_date') or '').strip()
        if not raw_date:
            return None, 'Please select your upcoming exam date.'
        try:
            new_date = datetime.date.fromisoformat(raw_date)
        except ValueError:
            return None, 'Invalid date format. Please use YYYY-MM-DD.'
        if new_date < today_bdt:
            return None, 'Please select today or a future exam date.'

        new_track = str(data.get('target_exam') or '').strip()
        valid_tracks = {c[0] for c in UserProfile.TargetExam.choices}

        archived_entry = None
        head_start_pts = None

        # Only archive & reset active season when EXTENDING a passed exam date
        if action == 'extend' and prev_exam_date and today_bdt > prev_exam_date:
            old_pts = profile.study_points or 0
            if old_pts >= 100:
                archived_entry = archive_user_to_hall_of_fame(
                    user,
                    reason=HallOfFameEntry.GraduationReason.DATE_EXTENDED,
                    cohort_date=prev_exam_date,
                )
            # Fair New Season Reset: 15% Veteran Head-Start (capped at 300 pts) so nobody hogs #1 forever!
            head_start_pts = min(300, int(round(old_pts * 0.15))) if old_pts > 300 else old_pts
            profile.study_points = head_start_pts
            profile.best_global_rank = None

            PostExamReport.objects.create(
                user=user,
                exam_date=prev_exam_date,
                exam_track=profile.get_target_exam_display(),
                outcome=PostExamReport.Outcome.EXTENDED,
                extended_to_date=new_date,
            )

        profile.planned_exam_date = new_date
        profile.post_exam_checked_date = None
        profile.post_exam_email_sent_date = None
        if new_track and new_track in valid_tracks:
            profile.target_exam = new_track
        profile.save()

        return {
            'status': 'extended' if action == 'extend' else 'date_set',
            'planned_exam_date': new_date.isoformat(),
            'head_start_points': head_start_pts,
            'hall_of_fame_entry': serialize_hall_of_fame_entry(archived_entry, request=request) if archived_entry else None,
            'summary': get_gamification_summary(user, request=request),
        }, None

    if action == 'dismiss':
        if prev_exam_date:
            UserProfile.objects.filter(pk=profile.pk).update(post_exam_checked_date=prev_exam_date)
        return {'status': 'dismissed'}, None

    return None, 'Invalid post-exam action.'


def process_due_post_exam_followups(request=None, max_batch: int = 50):
    """
    Batch processor (callable by daily cPanel cron) that:
      1. Sends post-exam Support Chat message + Email to candidates whose exam date passed
         within the last 14 days (ignores accidental birth-year dates like 1993/2005).
      2. Auto-graduates candidates who are > 3 days past planned_exam_date into HallOfFameEntry.
    """
    today_bdt = get_bdt_today()
    recent_cutoff = today_bdt - datetime.timedelta(days=14)
    due_profiles = list(
        UserProfile.objects.filter(
            planned_exam_date__gte=recent_cutoff,
            planned_exam_date__lt=today_bdt,
        )
        .exclude(post_exam_email_sent_date=F('planned_exam_date'))
        .select_related('user')[:max_batch]
    )

    emailed = 0
    messaged = 0
    graduated = 0
    for prof in due_profiles:
        res = send_post_exam_support_and_email(prof.user, request=request, send_email=True)
        if res.get('support_sent'):
            messaged += 1
        if res.get('email_sent'):
            emailed += 1
        if today_bdt > (prof.planned_exam_date + datetime.timedelta(days=3)) and (prof.study_points or 0) >= 100:
            archive_user_to_hall_of_fame(
                prof.user,
                reason=HallOfFameEntry.GraduationReason.AUTO_GRADUATED,
                cohort_date=prof.planned_exam_date,
            )
            graduated += 1

    return {
        'processed': len(due_profiles),
        'support_messages_sent': messaged,
        'emails_sent': emailed,
        'auto_graduated': graduated,
    }
