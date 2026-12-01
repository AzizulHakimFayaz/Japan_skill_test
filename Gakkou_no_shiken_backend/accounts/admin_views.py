import csv
import datetime
from collections import Counter, defaultdict
from django.shortcuts import render
from django.http import HttpResponse
from django.contrib.admin.views.decorators import staff_member_required
from django.contrib.auth.models import User
from django.utils import timezone
from django.db.models import Count, Sum, Avg
from accounts.models import UserProfile, UserLoginEvent
from accounts.login_analytics import compute_login_analytics
from tests.models import Test, Attempt
from accounts.geolocation import get_country_flag

BDT_TZ = datetime.timezone(datetime.timedelta(hours=6))
MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
VALID_TABS = {'overview', 'retention', 'exams', 'arcade'}


def _fmt_hour_label(h: int) -> str:
    if h == 0:
        return '12 AM'
    if h < 12:
        return f'{h} AM'
    if h == 12:
        return '12 PM'
    return f'{h - 12} PM'


def _calc_scaled_and_pass(score: int, total_q: int, is_skill_test: bool):
    """Pure-Python equivalent of Attempt.scaled_score & Attempt.is_passed with ZERO extra DB queries."""
    if total_q and total_q > 0:
        ratio = score / total_q
        scaled = int(round(10 + (ratio * 240)))
        passed = (ratio * 100.0 >= 60.0) if is_skill_test else (scaled >= 200)
        return scaled, passed
    return 10, False


def _compute_exam_mining_data(now_bdt, total_users, total_attempts):
    """
    Single-pass, zero-N+1 data-mining engine for the Exam Mining & Forecast tab (and CSV export).
    Replaces 39,000+ N+1 `Attempt.test` queries and full JSON `answers` loads with 2 fast queries.
    """
    test_rows = list(
        Test.objects.values('id', 'title', 'category', 'is_published')
    )
    category_display_map = dict(Test.Category.choices)
    skill_test_ids = {t['id'] for t in test_rows if t['category'] == Test.Category.SKILL}

    passed_count = 0
    scaled_sum = 0
    max_scaled_score = 0

    month_attempts_counter: Counter = Counter()
    month_passed_counter: Counter = Counter()
    hour_counter: Counter = Counter()
    weekday_counter: Counter = Counter()
    time_block_counter: Counter = Counter()

    # Per-test accumulators: [count, passed, scaled_sum, max_scaled]
    per_test = defaultdict(lambda: [0, 0, 0, 0])

    # Single lightweight tuple scan — no ORM model hydration, no JSON `answers` column loaded!
    qs = Attempt.objects.values_list('test_id', 'score', 'total_questions', 'completed_at').iterator(chunk_size=5000)
    for test_id, score, total_q, completed_at in qs:
        scaled, is_pass = _calc_scaled_and_pass(score or 0, total_q or 0, test_id in skill_test_ids)
        if is_pass:
            passed_count += 1
        scaled_sum += scaled
        if scaled > max_scaled_score:
            max_scaled_score = scaled

        st = per_test[test_id]
        st[0] += 1
        if is_pass:
            st[1] += 1
        st[2] += scaled
        if scaled > st[3]:
            st[3] = scaled

        if completed_at:
            dt_bdt = completed_at.astimezone(BDT_TZ)
            ym = f'{dt_bdt.year:04d}-{dt_bdt.month:02d}'
            month_attempts_counter[ym] += 1
            if is_pass:
                month_passed_counter[ym] += 1
            hr = dt_bdt.hour
            hour_counter[hr] += 1
            weekday_counter[dt_bdt.weekday()] += 1
            if 6 <= hr < 12:
                time_block_counter['Morning (6AM–12PM)'] += 1
            elif 12 <= hr < 18:
                time_block_counter['Afternoon (12PM–6PM)'] += 1
            elif 18 <= hr < 24:
                time_block_counter['Evening (6PM–12AM)'] += 1
            else:
                time_block_counter['Late Night (12AM–6AM)'] += 1

    overall_pass_rate = round((passed_count / total_attempts * 100), 1) if total_attempts > 0 else 0
    avg_scaled_score = round(scaled_sum / total_attempts, 1) if total_attempts > 0 else 0

    # Monthly Registration counts (last 12 months only)
    twelve_months_ago = now_bdt - datetime.timedelta(days=370)
    month_reg_counter: Counter = Counter()
    for dj in User.objects.filter(date_joined__gte=twelve_months_ago).values_list('date_joined', flat=True).iterator(chunk_size=2000):
        if dj:
            dj_bdt = dj.astimezone(BDT_TZ)
            month_reg_counter[f'{dj_bdt.year:04d}-{dj_bdt.month:02d}'] += 1

    last_12_months = []
    y, m = now_bdt.year, now_bdt.month
    for _ in range(12):
        last_12_months.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    last_12_months.reverse()

    max_month_attempts = max((month_attempts_counter.get(f'{yy:04d}-{mm:02d}', 0) for yy, mm in last_12_months), default=0)
    monthly_trends = []
    peak_month_row = None
    for yy, mm in last_12_months:
        ym = f'{yy:04d}-{mm:02d}'
        att_cnt = month_attempts_counter.get(ym, 0)
        reg_cnt = month_reg_counter.get(ym, 0)
        pass_cnt = month_passed_counter.get(ym, 0)
        p_rate = round((pass_cnt / att_cnt * 100), 1) if att_cnt > 0 else 0.0
        bar_pct = round((att_cnt / max_month_attempts * 100), 1) if max_month_attempts > 0 else 0
        row = {
            'ym': ym,
            'label': f'{MONTH_SHORT[mm - 1]} {str(yy)[2:]}',
            'full_label': f'{MONTH_SHORT[mm - 1]} {yy}',
            'attempts': att_cnt,
            'registrations': reg_cnt,
            'pass_rate': p_rate,
            'bar_pct': max(bar_pct, 4) if att_cnt > 0 else 0,
            'is_peak': att_cnt > 0 and att_cnt == max_month_attempts,
        }
        monthly_trends.append(row)
        if row['is_peak']:
            peak_month_row = row

    max_hour_attempts = max(hour_counter.values(), default=0)
    peak_hour_num = max(hour_counter, key=lambda k: hour_counter[k]) if hour_counter else None
    hourly_distribution = []
    for hr in range(24):
        cnt = hour_counter.get(hr, 0)
        pct = round((cnt / total_attempts * 100), 1) if total_attempts > 0 else 0.0
        bar_pct = round((cnt / max_hour_attempts * 100), 1) if max_hour_attempts > 0 else 0
        hourly_distribution.append({
            'hour': hr,
            'short_label': f'{hr:02d}h',
            'label': f'{_fmt_hour_label(hr)} – {_fmt_hour_label((hr + 1) % 24)}',
            'count': cnt,
            'percentage': pct,
            'bar_pct': max(bar_pct, 5) if cnt > 0 else 0,
            'is_peak': cnt > 0 and cnt == max_hour_attempts,
        })

    time_block_order = [
        ('Morning (6AM–12PM)', '#0ea5e9', 'fa-sun'),
        ('Afternoon (12PM–6PM)', '#f59e0b', 'fa-cloud-sun'),
        ('Evening (6PM–12AM)', '#ef4444', 'fa-moon'),
        ('Late Night (12AM–6AM)', '#6366f1', 'fa-star'),
    ]
    time_blocks = []
    for name, color, icon in time_block_order:
        cnt = time_block_counter.get(name, 0)
        pct = round((cnt / total_attempts * 100), 1) if total_attempts > 0 else 0.0
        time_blocks.append({'name': name, 'count': cnt, 'percentage': pct, 'color': color, 'icon': icon})

    max_weekday_attempts = max(weekday_counter.values(), default=0)
    peak_weekday_name = None
    peak_weekday_pct = 0.0
    weekday_distribution = []
    for idx, day_name in enumerate(WEEKDAY_NAMES):
        cnt = weekday_counter.get(idx, 0)
        pct = round((cnt / total_attempts * 100), 1) if total_attempts > 0 else 0.0
        bar_pct = round((cnt / max_weekday_attempts * 100), 1) if max_weekday_attempts > 0 else 0
        is_peak = cnt > 0 and cnt == max_weekday_attempts
        if is_peak:
            peak_weekday_name = day_name
            peak_weekday_pct = pct
        weekday_distribution.append({
            'day': day_name,
            'short': day_name[:3],
            'count': cnt,
            'percentage': pct,
            'bar_pct': bar_pct,
            'is_peak': is_peak,
        })

    # Upcoming Candidate Exam Demand Forecast
    today_date = now_bdt.date()
    exam_date_profiles = UserProfile.objects.filter(planned_exam_date__isnull=False).values_list(
        'planned_exam_date', 'target_exam'
    )
    planned_total_users = 0
    planned_month_counts: Counter = Counter()
    planned_month_tracks: dict = defaultdict(Counter)
    target_exam_labels = dict(UserProfile.TargetExam.choices)

    for p_date, t_exam in exam_date_profiles:
        planned_total_users += 1
        if p_date >= today_date.replace(day=1):
            ym = f'{p_date.year:04d}-{p_date.month:02d}'
            planned_month_counts[ym] += 1
            planned_month_tracks[ym][target_exam_labels.get(t_exam, t_exam or 'Other')] += 1

    upcoming_exam_months = []
    max_planned = max(planned_month_counts.values(), default=0)
    top_upcoming_month = None
    for ym in sorted(planned_month_counts.keys())[:12]:
        yy, mm = int(ym[:4]), int(ym[5:7])
        cnt = planned_month_counts[ym]
        top_track = planned_month_tracks[ym].most_common(1)[0][0] if planned_month_tracks[ym] else 'JFT-Basic'
        bar_pct = round((cnt / max_planned * 100), 1) if max_planned > 0 else 0
        row = {
            'ym': ym,
            'label': f'{MONTH_SHORT[mm - 1]} {yy}',
            'count': cnt,
            'top_track': top_track,
            'bar_pct': bar_pct,
            'is_peak': cnt > 0 and cnt == max_planned,
        }
        upcoming_exam_months.append(row)
        if row['is_peak'] and top_upcoming_month is None:
            top_upcoming_month = row

    target_exam_qs = (
        UserProfile.objects.values('target_exam')
        .annotate(total=Count('id'))
        .order_by('-total')
    )
    target_exam_breakdown = []
    for item in target_exam_qs:
        code = item['target_exam'] or 'other'
        cnt = item['total']
        pct = round((cnt / total_users * 100), 1) if total_users > 0 else 0.0
        target_exam_breakdown.append({
            'code': code,
            'label': target_exam_labels.get(code, code),
            'count': cnt,
            'percentage': pct,
        })

    avatar_uploaded_count = UserProfile.objects.exclude(avatar='').exclude(avatar__isnull=True).count()
    avatar_adoption_pct = round((avatar_uploaded_count / total_users * 100), 1) if total_users > 0 else 0.0
    planned_date_adoption_pct = round((planned_total_users / total_users * 100), 1) if total_users > 0 else 0.0

    # Per-Test Performance Breakdown (zero extra queries!)
    tests_performance = []
    for t in test_rows:
        t_cnt, t_passed, t_scaled_sum, t_max = per_test.get(t['id'], [0, 0, 0, 0])
        tests_performance.append({
            'id': t['id'],
            'title': t['title'],
            'category': category_display_map.get(t['category'], t['category']),
            'is_published': t['is_published'],
            'attempt_count': t_cnt,
            'pass_rate': round((t_passed / t_cnt * 100), 1) if t_cnt > 0 else 0,
            'avg_score': round(t_scaled_sum / t_cnt, 1) if t_cnt > 0 else 0,
            'max_score': t_max,
        })
    tests_performance.sort(key=lambda r: r['attempt_count'], reverse=True)

    return {
        'overall_pass_rate': overall_pass_rate,
        'avg_scaled_score': avg_scaled_score,
        'max_scaled_score': max_scaled_score,
        'monthly_trends': monthly_trends,
        'peak_month_row': peak_month_row,
        'hourly_distribution': hourly_distribution,
        'peak_hour_label': (
            f'{_fmt_hour_label(peak_hour_num)} – {_fmt_hour_label((peak_hour_num + 1) % 24)}'
            if peak_hour_num is not None
            else 'No data yet'
        ),
        'peak_hour_count': hour_counter.get(peak_hour_num, 0) if peak_hour_num is not None else 0,
        'time_blocks': time_blocks,
        'weekday_distribution': weekday_distribution,
        'peak_weekday_name': peak_weekday_name or 'No data yet',
        'peak_weekday_pct': peak_weekday_pct,
        'upcoming_exam_months': upcoming_exam_months,
        'top_upcoming_month': top_upcoming_month,
        'planned_total_users': planned_total_users,
        'planned_date_adoption_pct': planned_date_adoption_pct,
        'avatar_uploaded_count': avatar_uploaded_count,
        'avatar_adoption_pct': avatar_adoption_pct,
        'target_exam_breakdown': target_exam_breakdown,
        'tests_performance': tests_performance,
    }


@staff_member_required
def admin_statistics_view(request):
    """
    Fast, Tabbed Live Statistics & Data-Mining Analytics Dashboard for Gakkou No Shiken Admin.
    Organized into 4 lazy-loaded tabs so only the active tab's queries run:
      - overview  : Core KPIs, Country Demographics, Recent Signups & Latest Exam Submissions
      - retention : Repetitive Login, Retention Span, Active Days & Stay-Duration Analysis
      - exams     : Peak Months/Hours/Weekdays, Upcoming Exam Forecast & Per-Exam Performance
      - arcade    : Game Zone & Arcade KPIs + Top Players Leaderboard
    """
    now = timezone.now()
    now_bdt = now.astimezone(BDT_TZ)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - datetime.timedelta(days=now.weekday())
    month_start = today_start.replace(day=1)

    active_tab = (request.GET.get('tab') or 'overview').strip().lower()
    if active_tab not in VALID_TABS:
        active_tab = 'overview'

    # If user submitted login filter form without tab param, route to retention tab
    if ('login_days' in request.GET or 'login_user' in request.GET) and 'tab' not in request.GET:
        active_tab = 'retention'

    export_mode = (request.GET.get('export') or '').strip().lower()

    # Ultra-fast global counts for top header / tab badges (~5ms SQL COUNTs)
    total_users = User.objects.count()
    total_attempts = Attempt.objects.count()
    login_days = (request.GET.get('login_days') or '30').strip()
    login_user_query = (request.GET.get('login_user') or '').strip()

    # 1-Click CSV Export: Login Retention & Stay-Duration
    if export_mode == 'login_csv':
        login_analytics = compute_login_analytics(
            days=login_days,
            username=login_user_query or None,
            limit=500,
        )
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="gakkou_login_retention_{now_bdt.strftime("%Y%m%d")}.csv"'
        writer = csv.writer(response)
        writer.writerow([
            'Username', 'Full Name', 'Email', 'Country', 'Joined (BDT)',
            'Total Visits', 'Explicit Logins', 'Returning Visits',
            'Distinct Active Days', 'Max Streak (Days)', 'Retention Span (Days)',
            'Max Single Stay (Min)', 'Total Stay Time (Min)', 'Avg Stay (Min)',
            'Peak Login Hour (BDT)', 'First Seen (BDT)', 'Last Seen (BDT)',
        ])
        for row in login_analytics['users']:
            writer.writerow([
                row['username'], row['full_name'], row['email'], row['country'], row['date_joined_bdt'],
                row['total_sessions'], row['explicit_logins'], row['session_returns'],
                row['active_days'], row['max_streak_days'], row['retention_span_days'],
                row['max_session_minutes'], row['total_time_minutes'], row['avg_session_minutes'],
                row['peak_hour_label'], row['first_seen_bdt'], row['last_seen_bdt'],
            ])
        return response

    # 1-Click CSV Export: Exam Data Mining
    if export_mode == 'csv':
        mining = _compute_exam_mining_data(now_bdt, total_users, total_attempts)
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="gakkou_data_mining_{now_bdt.strftime("%Y%m%d")}.csv"'
        writer = csv.writer(response)
        writer.writerow(['SECTION', 'KEY', 'METRIC_1', 'METRIC_2', 'METRIC_3'])
        for r in mining['monthly_trends']:
            writer.writerow(['MONTHLY_TREND', r['full_label'], f"Attempts={r['attempts']}", f"Registrations={r['registrations']}", f"PassRate={r['pass_rate']}%"])
        for h in mining['hourly_distribution']:
            writer.writerow(['HOURLY_BDT', h['label'], f"Attempts={h['count']}", f"Share={h['percentage']}%", ''])
        for d in mining['weekday_distribution']:
            writer.writerow(['WEEKDAY_BDT', d['day'], f"Attempts={d['count']}", f"Share={d['percentage']}%", ''])
        for u_m in mining['upcoming_exam_months']:
            writer.writerow(['UPCOMING_EXAM_DEMAND', u_m['label'], f"Candidates={u_m['count']}", f"TopTrack={u_m['top_track']}", ''])
        for te in mining['target_exam_breakdown']:
            writer.writerow(['TARGET_EXAM_TRACK', te['label'], f"Candidates={te['count']}", f"Share={te['percentage']}%", ''])
        return response

    context = {
        'title': 'Live Statistics & Analytics',
        'active_tab': active_tab,
        'total_users': total_users,
        'total_attempts': total_attempts,
        'login_days': login_days,
        'login_user_query': login_user_query,
        'now': now,
    }

    # =========================================================================
    # TAB 1: OVERVIEW & LIVE FEEDS (Default — fast ~100ms)
    # =========================================================================
    if active_tab == 'overview':
        registered_today = User.objects.filter(date_joined__gte=today_start).count()
        registered_this_week = User.objects.filter(date_joined__gte=week_start).count()
        registered_this_month = User.objects.filter(date_joined__gte=month_start).count()

        attempts_today = Attempt.objects.filter(completed_at__gte=today_start).count()
        attempts_this_month = Attempt.objects.filter(completed_at__gte=month_start).count()
        unique_candidates_attempted = Attempt.objects.filter(user__isnull=False).values('user').distinct().count()

        # Fast overall pass rate & avg scaled score (single tuple scan, no JSON, no N+1!)
        skill_test_ids = set(Test.objects.filter(category=Test.Category.SKILL).values_list('id', flat=True))
        passed_count = 0
        scaled_sum = 0
        max_scaled_score = 0
        for test_id, score, total_q in Attempt.objects.values_list('test_id', 'score', 'total_questions').iterator(chunk_size=5000):
            scaled, is_pass = _calc_scaled_and_pass(score or 0, total_q or 0, test_id in skill_test_ids)
            if is_pass:
                passed_count += 1
            scaled_sum += scaled
            if scaled > max_scaled_score:
                max_scaled_score = scaled
        overall_pass_rate = round((passed_count / total_attempts * 100), 1) if total_attempts > 0 else 0
        avg_scaled_score = round(scaled_sum / total_attempts, 1) if total_attempts > 0 else 0

        # Quick 30-day Retention snapshot (pure SQL — ~5ms)
        cutoff_30d = now - datetime.timedelta(days=30)
        per_user_visits = (
            UserLoginEvent.objects.filter(logged_in_at__gte=cutoff_30d)
            .values('user_id')
            .annotate(visits=Count('id'))
        )
        active_30d_users = 0
        returning_30d_users = 0
        for row in per_user_visits:
            active_30d_users += 1
            if row['visits'] >= 2:
                returning_30d_users += 1
        repeat_30d_pct = round((returning_30d_users / active_30d_users * 100), 1) if active_30d_users else 0.0

        # Country Distribution
        country_query = (
            UserProfile.objects.values('country')
            .annotate(total=Count('id'))
            .order_by('-total')
        )
        countries_data = []
        unspecified_count = 0
        for item in country_query:
            c_name = (item['country'] or '').strip()
            cnt = item['total']
            if not c_name:
                unspecified_count += cnt
            else:
                pct = round((cnt / total_users * 100), 1) if total_users > 0 else 0
                countries_data.append({
                    'name': c_name,
                    'flag': get_country_flag(c_name),
                    'count': cnt,
                    'percentage': pct,
                })
        if unspecified_count > 0:
            countries_data.append({
                'name': 'Not Specified Yet',
                'flag': '🌐',
                'count': unspecified_count,
                'percentage': round((unspecified_count / total_users * 100), 1) if total_users > 0 else 0,
            })

        avatar_uploaded_count = UserProfile.objects.exclude(avatar='').exclude(avatar__isnull=True).count()
        planned_total_users = UserProfile.objects.filter(planned_exam_date__isnull=False).count()

        # Recent Candidate Signups (annotated attempts count in 1 query — no N+1!)
        recent_users = (
            User.objects.select_related('profile')
            .annotate(attempts_total=Count('attempt'))
            .order_by('-date_joined')[:10]
        )
        recent_users_list = []
        for u in recent_users:
            u_profile = getattr(u, 'profile', None)
            u_country = u_profile.country if u_profile and u_profile.country else 'Unknown'
            recent_users_list.append({
                'id': u.id,
                'username': u.username,
                'full_name': f"{u.first_name} {u.last_name}".strip() or u.username,
                'email': u.email or '—',
                'country': u_country,
                'flag': get_country_flag(u_country),
                'avatar_url': u_profile.avatar.url if (u_profile and u_profile.avatar) else None,
                'planned_exam_date': u_profile.planned_exam_date if u_profile else None,
                'date_joined': u.date_joined,
                'last_login': u.last_login,
                'attempts_count': u.attempts_total,
                'is_staff': u.is_staff,
            })

        # Latest Exam Submissions (only 10 rows, deferred JSON answers)
        recent_attempts_qs = (
            Attempt.objects.select_related('test', 'user', 'user__profile')
            .defer('answers')
            .order_by('-completed_at')[:10]
        )
        recent_attempts_list = []
        for att in recent_attempts_qs:
            candidate_name = "Anonymous"
            candidate_country = "—"
            candidate_flag = "🌐"
            if att.user:
                candidate_name = f"{att.user.first_name} {att.user.last_name}".strip() or att.user.username
                u_prof = getattr(att.user, 'profile', None)
                if u_prof and u_prof.country:
                    candidate_country = u_prof.country
                    candidate_flag = get_country_flag(u_prof.country)
            scaled, is_pass = _calc_scaled_and_pass(
                att.score, att.total_questions, att.test_id in skill_test_ids
            )
            recent_attempts_list.append({
                'id': att.id,
                'test_title': att.test.title,
                'candidate_name': candidate_name,
                'candidate_country': candidate_country,
                'candidate_flag': candidate_flag,
                'raw_score': f"{att.score}/{att.total_questions}",
                'scaled_score': scaled,
                'is_passed': is_pass,
                'completed_at': att.completed_at,
            })

        context.update({
            'registered_today': registered_today,
            'registered_this_week': registered_this_week,
            'registered_this_month': registered_this_month,
            'attempts_today': attempts_today,
            'attempts_this_month': attempts_this_month,
            'unique_candidates_attempted': unique_candidates_attempted,
            'overall_pass_rate': overall_pass_rate,
            'avg_scaled_score': avg_scaled_score,
            'max_scaled_score': max_scaled_score,
            'active_30d_users': active_30d_users,
            'returning_30d_users': returning_30d_users,
            'repeat_30d_pct': repeat_30d_pct,
            'countries_data': countries_data,
            'avatar_uploaded_count': avatar_uploaded_count,
            'avatar_adoption_pct': round((avatar_uploaded_count / total_users * 100), 1) if total_users else 0.0,
            'planned_total_users': planned_total_users,
            'planned_date_adoption_pct': round((planned_total_users / total_users * 100), 1) if total_users else 0.0,
            'recent_users': recent_users_list,
            'recent_attempts': recent_attempts_list,
        })

    # =========================================================================
    # TAB 2: REPETITIVE LOGIN, RETENTION & STAY-DURATION ANALYSIS
    # =========================================================================
    elif active_tab == 'retention':
        login_analytics = compute_login_analytics(
            days=login_days,
            username=login_user_query or None,
            limit=100,
        )
        context['login_analytics'] = login_analytics

    # =========================================================================
    # TAB 3: EXAM DATA MINING, PEAK WINDOWS & FORECAST
    # =========================================================================
    elif active_tab == 'exams':
        context.update(_compute_exam_mining_data(now_bdt, total_users, total_attempts))

    # =========================================================================
    # TAB 4: GAME ZONE & ARCADE
    # =========================================================================
    elif active_tab == 'arcade':
        agg = UserProfile.objects.filter(game_xp__gt=0).aggregate(
            total_gamers=Count('id'),
            total_game_xp=Sum('game_xp'),
            total_words_mastered=Sum('game_words_mastered'),
            avg_game_level=Avg('game_level'),
        )
        top_profiles = (
            UserProfile.objects.filter(game_xp__gt=0)
            .select_related('user')
            .order_by('-game_xp')[:15]
        )
        top_gamers_list = []
        for rank, p in enumerate(top_profiles, start=1):
            c_flag = get_country_flag(p.country) if p.country else '🇧🇩'
            top_gamers_list.append({
                'rank': rank,
                'username': p.user.username,
                'full_name': f"{p.user.first_name} {p.user.last_name}".strip() or p.user.username,
                'country': p.country or 'Bangladesh',
                'flag': c_flag,
                'xp': p.game_xp,
                'level': p.game_level,
                'streak': p.game_streak,
                'mastered': p.game_words_mastered,
                'last_played': p.game_last_played,
            })
        context.update({
            'total_gamers': agg['total_gamers'] or 0,
            'total_game_xp': agg['total_game_xp'] or 0,
            'total_words_mastered': agg['total_words_mastered'] or 0,
            'avg_game_level': round(agg['avg_game_level'] or 1.0, 1),
            'top_gamers': top_gamers_list,
        })

    return render(request, 'admin/statistics.html', context)
