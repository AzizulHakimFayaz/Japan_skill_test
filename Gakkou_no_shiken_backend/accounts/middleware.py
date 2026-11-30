from django.utils import timezone
from django.contrib.auth.models import User
from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError


class CsrfExemptSessionAuthentication(SessionAuthentication):
    """
    SessionAuthentication for /api/ endpoints without CSRF enforcement.
    Prevents 403 Forbidden (CSRF Failed) when an admin or user has an active
    Django session cookie in the browser while making cross-origin REST API POST calls.
    """
    def enforce_csrf(self, request):
        return


class FlexibleJWTAuthentication(JWTAuthentication):
    """
    Resilient JWT authentication for cPanel / Apache / LiteSpeed WSGI environments
    where standard `HTTP_AUTHORIZATION` headers are sometimes stripped by Apache.
    Accepts JWT access token from:
      1. Standard `Authorization: Bearer <token>` (`HTTP_AUTHORIZATION`)
      2. Apache rewrite `REDIRECT_HTTP_AUTHORIZATION`
      3. Custom `X-Auth-Token: <token>` (`HTTP_X_AUTH_TOKEN`)
      4. Query param `?auth_token=<token>` or JSON body `{"auth_token": "<token>"}`
    """
    def authenticate(self, request):
        raw_token = None
        header = self.get_header(request)
        if header is not None:
            raw_token = self.get_raw_token(header)

        if not raw_token:
            redirect_auth = request.META.get('REDIRECT_HTTP_AUTHORIZATION', '')
            if redirect_auth and redirect_auth.lower().startswith('bearer '):
                raw_token = redirect_auth.split(' ', 1)[1].strip()

        if not raw_token:
            x_token = request.META.get('HTTP_X_AUTH_TOKEN', '').strip()
            if x_token:
                raw_token = x_token.split(' ', 1)[1].strip() if x_token.lower().startswith('bearer ') else x_token

        if not raw_token and hasattr(request, 'query_params'):
            raw_token = (request.query_params.get('auth_token') or '').strip()

        if not raw_token and hasattr(request, 'GET'):
            raw_token = (request.GET.get('auth_token') or '').strip()

        if not raw_token and hasattr(request, 'data') and isinstance(request.data, dict):
            raw_token = str(request.data.get('auth_token') or '').strip()

        if not raw_token:
            return None

        try:
            validated_token = self.get_validated_token(raw_token)
            return self.get_user(validated_token), validated_token
        except (InvalidToken, TokenError, Exception):
            return None



class ActiveUserTrackingMiddleware:
    """
    Lightweight middleware that tracks real-time candidate and administrator activity:
    1. Updates User.last_login (throttled to every 5 minutes).
    2. Extends the user's open UserLoginEvent stay duration (throttled to every 60s),
       or logs a new `session_return` visit when a JWT/session user returns after 30+ minutes.
    """
    def __init__(self, get_response):
        self.get_response = get_response
        self._jwt_auth = FlexibleJWTAuthentication()

    def _resolve_user(self, request):
        user = getattr(request, 'user', None)
        if (not user or not getattr(user, 'is_authenticated', False)) and hasattr(request, '_request'):
            user = getattr(request._request, 'user', None)

        if user and getattr(user, 'is_authenticated', False) and getattr(user, 'pk', None):
            return user

        # For DRF JWT API calls, request.user on Django HttpRequest stays AnonymousUser;
        # resolve the JWT user lightly only when an auth header/token is present.
        meta = getattr(request, 'META', {}) or {}
        if (
            meta.get('HTTP_AUTHORIZATION')
            or meta.get('REDIRECT_HTTP_AUTHORIZATION')
            or meta.get('HTTP_X_AUTH_TOKEN')
            or request.GET.get('auth_token')
        ):
            auth_result = self._jwt_auth.authenticate(request)
            if auth_result and auth_result[0] and getattr(auth_result[0], 'pk', None):
                return auth_result[0]
        return None

    def __call__(self, request):
        response = self.get_response(request)
        try:
            # Skip auth login/register endpoints (they record explicit login events directly)
            path = getattr(request, 'path', '') or ''
            if path.startswith('/api/auth/login') or path.startswith('/api/auth/google') or path.startswith('/api/auth/register') or path.startswith('/api/auth/signup'):
                return response

            user = self._resolve_user(request)
            if user and getattr(user, 'is_authenticated', False) and getattr(user, 'pk', None):
                now = timezone.now()
                last_login = getattr(user, 'last_login', None)
                if not last_login or (now - last_login).total_seconds() > 300:
                    User.objects.filter(pk=user.pk).update(last_login=now)

                # Record returning visit (30m gap) or extend current session stay duration (60s throttle)
                from accounts.models import UserLoginEvent
                UserLoginEvent.touch_activity(user, request=request)
        except Exception:
            # Non-blocking: never interrupt request lifecycle for analytics tracking
            pass

        return response
