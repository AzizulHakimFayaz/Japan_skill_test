from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserAchievement, RankBroadcastNotification
from accounts.gamification import (
    get_gamification_summary,
    claim_quest_reward,
    record_lesson_reward,
    serialize_broadcast,
    handle_post_exam_checkin,
    get_hall_of_fame_list,
    process_due_post_exam_followups,
)


class GamificationSummaryAPIView(APIView):
    """
    GET /api/gamification/summary/
    Returns current user's study points, weekly points, rank tier, study streak,
    Global & Weekly ranks (with Near-Me rival), 5-step Starter Journey,
    Rule-of-3 Daily Quests, unlocked achievements, and unseen pending celebrations.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        data = get_gamification_summary(request.user, request=request)
        return Response(data, status=status.HTTP_200_OK)


class GamificationClaimQuestAPIView(APIView):
    """
    POST /api/gamification/claim/
    Body: { "task_key": "daily_checkin" | "starter_profile" | ... }
    Validates eligibility, awards points, updates streak & Top-50/Top-10 ranks,
    and returns instant celebration data.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        task_key = str(request.data.get('task_key') or '').strip()
        if not task_key:
            return Response({'detail': 'task_key is required.'}, status=status.HTTP_400_BAD_REQUEST)

        result, error = claim_quest_reward(request.user, task_key, request=request)
        if error:
            return Response({'detail': error}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_200_OK)


class GamificationTrackActivityAPIView(APIView):
    """
    POST /api/gamification/track-activity/
    Body: { "activity_type": "lesson", "ref_key": "lesson-1", "title": "Lesson 1 Vocabulary" }
    Records lesson/study progress and awards fair anti-farming points.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        activity_type = str(request.data.get('activity_type') or 'lesson').strip().lower()
        ref_key = str(request.data.get('ref_key') or 'general').strip()[:60]
        title = str(request.data.get('title') or 'Japanese Study Unit').strip()[:140]

        if activity_type == 'lesson':
            res = record_lesson_reward(request.user, lesson_key=ref_key, lesson_title=title)
            return Response(res, status=status.HTTP_200_OK)

        return Response({'awarded_points': 0, 'newly_unlocked': []}, status=status.HTTP_200_OK)


class GamificationAckCelebrationsAPIView(APIView):
    """
    POST /api/gamification/celebrations/ack/
    Body: { "ids": [1, 2, 3] } (or omit ids to acknowledge all unseen celebrations)
    Marks unseen achievement/Top-50 celebrations as seen after the user views the modal.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ids = request.data.get('ids')
        qs = UserAchievement.objects.filter(user=request.user, is_seen=False)
        if isinstance(ids, list) and ids:
            qs = qs.filter(id__in=ids)
        updated = qs.update(is_seen=True)
        return Response({'acknowledged': updated}, status=status.HTTP_200_OK)


class RankBroadcastListAPIView(APIView):
    """
    GET /api/gamification/broadcasts/?limit=15
    Public/Authenticated endpoint returning the latest Top-10 Global & Weekly
    Leaderboard rank broadcasts so every user sees them in NotificationBell & Toast.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        try:
            limit = max(1, min(30, int(request.query_params.get('limit', 15))))
        except (TypeError, ValueError):
            limit = 15

        # Auto-finalize any newly ended Daily Live Exams & weekly Top-10 announcements
        live_items = []
        try:
            from api.live_exam_views import (
                finalize_ended_live_exams,
                ensure_weekly_top10_announcement,
            )
            from tests.models import LiveExamAnnouncement

            finalize_ended_live_exams()
            ensure_weekly_top10_announcement()
            for ann in LiveExamAnnouncement.objects.all()[:6]:
                live_items.append({
                    'id': f'live-ann-{ann.id}',
                    'user_id': None,
                    'username': 'gakkounoshiken',
                    'full_name': ann.title,
                    'avatar_url': None,
                    'board_type': ann.kind,
                    'board_label': ann.get_kind_display(),
                    'rank_position': 1,
                    'points_snapshot': 0,
                    'tier_code': 'torii',
                    'title': ann.title,
                    'message': ann.message,
                    'action_url': ann.action_url or '/live-exam',
                    'created_at': ann.created_at.isoformat(),
                })
        except Exception:
            pass

        qs = RankBroadcastNotification.objects.select_related('user', 'user__profile').order_by('-created_at')[:limit]
        combined = live_items + [serialize_broadcast(b, request=request) for b in qs]
        combined.sort(key=lambda x: x.get('created_at') or '', reverse=True)
        return Response({
            'broadcasts': combined[:limit],
        }, status=status.HTTP_200_OK)


class PostExamCheckinAPIView(APIView):
    """
    POST /api/gamification/post-exam/
    Handles candidate post-exam check-in:
      - action='completed': save official score, rating, recalled questions, post to Support Chat & enter Hall of Fame
      - action='extend': archive past cycle to Hall of Fame, start fresh Active season (15% head-start) & update date
      - action='set_exam_date': set planned_exam_date for older accounts
      - action='dismiss': dismiss check-in for current exam date
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        action = str(request.data.get('action') or '').strip().lower()
        result, error = handle_post_exam_checkin(request.user, action, request.data, request=request)
        if error:
            return Response({'detail': error}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_200_OK)


class HallOfFameAPIView(APIView):
    """
    GET /api/gamification/hall-of-fame/?limit=60
    Public Hall of Fame showing graduated exam alumni, official scores, cohorts, and study tips.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        try:
            limit = max(1, min(100, int(request.query_params.get('limit', 60))))
        except (TypeError, ValueError):
            limit = 60
        items = get_hall_of_fame_list(request=request, limit=limit)
        return Response({
            'total_alumni': len(items),
            'alumni': items,
        }, status=status.HTTP_200_OK)


class ProcessPostExamFollowupsAPIView(APIView):
    """
    GET/POST /api/gamification/process-post-exam/
    Lightweight daily cron endpoint (staff or cPanel cron) to send post-exam Support Chat messages
    and emails to candidates whose planned_exam_date has passed.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        res = process_due_post_exam_followups(request=request, max_batch=50)
        return Response(res, status=status.HTTP_200_OK)

    def post(self, request):
        res = process_due_post_exam_followups(request=request, max_batch=50)
        return Response(res, status=status.HTTP_200_OK)
