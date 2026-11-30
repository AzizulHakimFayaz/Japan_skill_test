import datetime
from collections import Counter, defaultdict
from django.utils import timezone
from accounts.models import UserLoginEvent
from accounts.geolocation import get_country_flag

BDT_TZ = datetime.timezone(datetime.timedelta(hours=6))


def _fmt_hour_label(h: int) -> str:
    if h == 0:
        return '12 AM'
    if h < 12:
        return f'{h} AM'
    if h == 12:
        return '12 PM'
    return f'{h - 12} PM'


def _fmt_duration(minutes: float) -> str:
    if minutes >= 60:
        hrs = int(minutes // 60)
        rem = int(round(minutes % 60))
        return f"{hrs}h {rem}m" if rem else f"{hrs}h"
    if minutes >= 1:
        return f"{round(minutes, 1)}m"
    if minutes > 0:
        return "<1m"
    return "0m"


def _compute_max_streak(sorted_dates) -> int:
    if not sorted_dates:
        return 0
    best = 1
    current = 1
    for i in range(1, len(sorted_dates)):
        if (sorted_dates[i] - sorted_dates[i - 1]).days == 1:
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


def compute_login_analytics(
    days=30,
    username=None,
    user_id=None,
    event_type=None,
    limit=100,
):
    """
    Computes repetitive login frequency, stay duration, active days, max streak,
    retention span, peak login hours (BDT), and per-user timestamp history.
    """
    now = timezone.now()
    qs = UserLoginEvent.objects.select_related('user', 'user__profile').order_by('-logged_in_at')

    days_int = None
    if days is not None and str(days).strip().lower() != 'all':
        try:
            days_int = max(1, min(3650, int(days)))
            cutoff = now - datetime.timedelta(days=days_int)
            qs = qs.filter(logged_in_at__gte=cutoff)
        except (TypeError, ValueError):
            days_int = 30
            qs = qs.filter(logged_in_at__gte=now - datetime.timedelta(days=30))

    single_user_mode = False
    if user_id:
        try:
            qs = qs.filter(user_id=int(user_id))
            single_user_mode = True
        except (TypeError, ValueError):
            pass
    elif username:
        uname = str(username).strip()
        if uname:
            qs = qs.filter(user__username__icontains=uname)
            # If exact match exists for a single username, treat as single-user detailed timeline
            if qs.values('user_id').distinct().count() == 1:
                single_user_mode = True

    if event_type and event_type in {c[0] for c in UserLoginEvent.EventType.choices}:
        qs = qs.filter(event_type=event_type)

    events = list(qs[:50000])
    total_events = len(events)

    hour_counter: Counter = Counter()
    daily_sessions: Counter = Counter()
    daily_users: defaultdict = defaultdict(set)
    user_buckets: defaultdict = defaultdict(list)

    for ev in events:
        dt_bdt = ev.logged_in_at.astimezone(BDT_TZ)
        hour_counter[dt_bdt.hour] += 1
        d_key = dt_bdt.strftime('%Y-%m-%d')
        daily_sessions[d_key] += 1
        daily_users[d_key].add(ev.user_id)
        user_buckets[ev.user_id].append(ev)

    users_rows = []
    returning_users_count = 0
    total_active_days_sum = 0
    total_duration_minutes_all = 0.0
    global_max_session_min = 0.0
    global_max_session_user = None
    global_max_active_days = 0
    global_max_active_days_user = None
    global_max_retention_span = 0
    global_max_retention_user = None

    for uid, ev_list in user_buckets.items():
        u = ev_list[0].user
        prof = getattr(u, 'profile', None)
        country = (prof.country if prof and prof.country else 'Unknown')
        flag = get_country_flag(country) if country != 'Unknown' else '🌐'

        total_sessions = len(ev_list)
        explicit_logins = sum(
            1 for e in ev_list
            if e.event_type in (
                UserLoginEvent.EventType.PASSWORD_LOGIN,
                UserLoginEvent.EventType.GOOGLE_LOGIN,
                UserLoginEvent.EventType.SIGNUP,
            )
        )
        session_returns = total_sessions - explicit_logins

        bdt_dates = sorted({e.logged_in_at.astimezone(BDT_TZ).date() for e in ev_list})
        active_days = len(bdt_dates)
        max_streak_days = _compute_max_streak(bdt_dates)

        first_dt = min(e.logged_in_at for e in ev_list)
        last_dt = max(e.last_seen_at for e in ev_list)
        retention_span_days = max(1, (last_dt.astimezone(BDT_TZ).date() - first_dt.astimezone(BDT_TZ).date()).days + 1)

        joined_dt = u.date_joined or first_dt
        days_since_joined = max(1, (last_dt.astimezone(BDT_TZ).date() - joined_dt.astimezone(BDT_TZ).date()).days + 1)

        durations_min = [round(e.duration_seconds / 60.0, 1) for e in ev_list]
        max_session_min = max(durations_min) if durations_min else 0.0
        total_time_min = round(sum(durations_min), 1)
        avg_session_min = round(total_time_min / total_sessions, 1) if total_sessions else 0.0

        u_hours = Counter(e.logged_in_at.astimezone(BDT_TZ).hour for e in ev_list)
        peak_hr = u_hours.most_common(1)[0][0] if u_hours else None
        peak_hr_label = f"{_fmt_hour_label(peak_hr)}–{_fmt_hour_label((peak_hr + 1) % 24)}" if peak_hr is not None else '—'

        if total_sessions >= 2 or active_days >= 2:
            returning_users_count += 1
        total_active_days_sum += active_days
        total_duration_minutes_all += total_time_min

        if max_session_min > global_max_session_min:
            global_max_session_min = max_session_min
            global_max_session_user = u.username
        if active_days > global_max_active_days:
            global_max_active_days = active_days
            global_max_active_days_user = u.username
        if retention_span_days > global_max_retention_span:
            global_max_retention_span = retention_span_days
            global_max_retention_user = u.username

        session_slice = ev_list if single_user_mode else ev_list[:10]
        serialized_sessions = []
        for e in session_slice:
            start_bdt = e.logged_in_at.astimezone(BDT_TZ)
            end_bdt = e.last_seen_at.astimezone(BDT_TZ)
            dur_m = round(e.duration_seconds / 60.0, 1)
            serialized_sessions.append({
                'id': e.id,
                'event_type': e.event_type,
                'event_label': e.get_event_type_display(),
                'logged_in_at': e.logged_in_at.isoformat(),
                'logged_in_bdt': start_bdt.strftime('%Y-%m-%d %I:%M %p'),
                'last_seen_at': e.last_seen_at.isoformat(),
                'last_seen_bdt': end_bdt.strftime('%Y-%m-%d %I:%M %p'),
                'duration_seconds': e.duration_seconds,
                'duration_minutes': dur_m,
                'duration_display': _fmt_duration(dur_m),
                'device_type': e.device_type,
                'ip_address': e.ip_address or '',
            })

        users_rows.append({
            'user_id': u.id,
            'username': u.username,
            'full_name': f"{u.first_name} {u.last_name}".strip() or u.username,
            'email': u.email or '',
            'country': country,
            'flag': flag,
            'date_joined': joined_dt.isoformat() if joined_dt else None,
            'date_joined_bdt': joined_dt.astimezone(BDT_TZ).strftime('%Y-%m-%d') if joined_dt else '—',
            'total_sessions': total_sessions,
            'explicit_logins': explicit_logins,
            'session_returns': session_returns,
            'active_days': active_days,
            'max_streak_days': max_streak_days,
            'retention_span_days': retention_span_days,
            'days_since_joined': days_since_joined,
            'max_session_minutes': max_session_min,
            'max_session_display': _fmt_duration(max_session_min),
            'total_time_minutes': total_time_min,
            'total_time_display': _fmt_duration(total_time_min),
            'avg_session_minutes': avg_session_min,
            'avg_session_display': _fmt_duration(avg_session_min),
            'peak_hour': peak_hr,
            'peak_hour_label': peak_hr_label,
            'first_seen_at': first_dt.isoformat(),
            'first_seen_bdt': first_dt.astimezone(BDT_TZ).strftime('%Y-%m-%d %I:%M %p'),
            'last_seen_at': last_dt.isoformat(),
            'last_seen_bdt': last_dt.astimezone(BDT_TZ).strftime('%Y-%m-%d %I:%M %p'),
            'recent_sessions': serialized_sessions,
        })

    # Sort by most repetitive (active_days desc, total_sessions desc, total_time desc)
    users_rows.sort(
        key=lambda r: (r['active_days'], r['total_sessions'], r['total_time_minutes']),
        reverse=True,
    )

    unique_users = len(users_rows)
    repeat_rate_pct = round((returning_users_count / unique_users) * 100, 1) if unique_users else 0.0
    avg_active_days = round(total_active_days_sum / unique_users, 1) if unique_users else 0.0
    avg_sessions_per_user = round(total_events / unique_users, 1) if unique_users else 0.0
    avg_session_minutes = round(total_duration_minutes_all / total_events, 1) if total_events else 0.0

    # Hourly distribution (0..23 BDT)
    max_hr_cnt = max(hour_counter.values(), default=0)
    peak_hr_num = hour_counter.most_common(1)[0][0] if hour_counter else None
    hourly_distribution = []
    for hr in range(24):
        cnt = hour_counter.get(hr, 0)
        pct = round((cnt / total_events) * 100, 1) if total_events else 0.0
        bar_pct = round((cnt / max_hr_cnt) * 100, 1) if max_hr_cnt else 0.0
        hourly_distribution.append({
            'hour': hr,
            'label': _fmt_hour_label(hr),
            'count': cnt,
            'percentage': pct,
            'bar_pct': bar_pct,
            'is_peak': (peak_hr_num is not None and hr == peak_hr_num and cnt > 0),
        })

    # Daily trend (ordered ascending)
    seen_before = set()
    daily_trend = []
    for d_key in sorted(daily_sessions.keys()):
        day_uids = daily_users[d_key]
        returning_today = len(day_uids & seen_before)
        seen_before.update(day_uids)
        daily_trend.append({
            'date': d_key,
            'sessions': daily_sessions[d_key],
            'unique_users': len(day_uids),
            'returning_users': returning_today,
        })

    try:
        lim = max(1, min(500, int(limit)))
    except (TypeError, ValueError):
        lim = 100

    return {
        'window_days': days_int if days_int is not None else 'all',
        'single_user_mode': single_user_mode,
        'summary': {
            'total_events': total_events,
            'unique_users': unique_users,
            'returning_users': returning_users_count,
            'repeat_rate_pct': repeat_rate_pct,
            'avg_active_days': avg_active_days,
            'avg_sessions_per_user': avg_sessions_per_user,
            'avg_session_minutes': avg_session_minutes,
            'avg_session_display': _fmt_duration(avg_session_minutes),
            'max_active_days': global_max_active_days,
            'max_active_days_user': global_max_active_days_user or '—',
            'max_retention_span_days': global_max_retention_span,
            'max_retention_user': global_max_retention_user or '—',
            'max_session_minutes': global_max_session_min,
            'max_session_display': _fmt_duration(global_max_session_min),
            'max_session_user': global_max_session_user or '—',
            'peak_hour_label': (
                f"{_fmt_hour_label(peak_hr_num)} – {_fmt_hour_label((peak_hr_num + 1) % 24)}"
                if peak_hr_num is not None
                else 'No data yet'
            ),
            'peak_hour_count': hour_counter.get(peak_hr_num, 0) if peak_hr_num is not None else 0,
        },
        'hourly_distribution': hourly_distribution,
        'daily_trend': daily_trend[-30:],
        'users': users_rows[:lim],
    }
