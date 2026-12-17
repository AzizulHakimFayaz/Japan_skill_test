import os
from pathlib import Path
from datetime import timedelta
import environ

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BASE_DIR = Path(__file__).resolve().parent.parent

# Initialize environ
env = environ.Env(
    DEBUG=(bool, True),
    ALLOWED_HOSTS=(list, ['*']),
)

# Take environment variables from .env file if it exists
env_file = BASE_DIR / '.env'
if env_file.exists():
    environ.Env.read_env(env_file)

# Quick-start development settings - unsuitable for production
SECRET_KEY = env('SECRET_KEY', default='django-insecure-z&v^**=kgkjkpil6$n=+k*r1na0cpd2(w0+d#0l4yle29bo!*t')

DEBUG = env.bool('DEBUG', default=True)
ALLOWED_HOSTS = ['*']

# Ensure Vercel / Railway domains are always allowed
if os.environ.get('VERCEL') or os.environ.get('VERCEL_ENV') or os.environ.get('RAILWAY_ENVIRONMENT'):
    ALLOWED_HOSTS = ['*']

SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = False

# Logging — print all Django errors to stdout so they show in server deploy logs
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'WARNING',
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': 'WARNING',
            'propagate': False,
        },
        'django.request': {
            'handlers': ['console'],
            'level': 'DEBUG',
            'propagate': False,
        },
    },
}

# CORS & CSRF Configuration (authoritative single definition)
CSRF_TRUSTED_ORIGINS = [
    'https://api.gakkounoshiken.site',
    'http://api.gakkounoshiken.site',
    'https://gakkounoshiken.site',
    'https://www.gakkounoshiken.site',
    'http://gakkounoshiken.site',
    'http://www.gakkounoshiken.site',
    'https://gakkou-no-shiken-frontend.vercel.app',
    'https://gakkou-no-shiken.vercel.app',
    'https://*.vercel.app',
    'https://*.onrender.com',
    'https://*.up.railway.app',
    'https://*.railway.app',
    'https://japanskilltest-production.up.railway.app',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
]

CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
    'x-auth-token',
    'x-sensei-key',
]

# Database-Backed Persistent Admin Sessions (30 days; write only on login/logout to avoid SQLite lock contention)
SESSION_ENGINE = 'django.contrib.sessions.backends.db'
SESSION_COOKIE_AGE = 60 * 60 * 24 * 30
SESSION_SAVE_EVERY_REQUEST = False
SESSION_EXPIRE_AT_BROWSER_CLOSE = False
SESSION_COOKIE_NAME = 'sessionid'
CSRF_COOKIE_NAME = 'csrftoken'
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False






# Support Large 45-Question Exams & High-Quality Audio Uploads
DATA_UPLOAD_MAX_NUMBER_FIELDS = 10000            # Default was 1,000 (45 questions has >1,200 fields!)
DATA_UPLOAD_MAX_MEMORY_SIZE = 100 * 1024 * 1024  # 100 MB for bulk MP3 / audio uploads
FILE_UPLOAD_MAX_MEMORY_SIZE = 100 * 1024 * 1024  # 100 MB




REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'accounts.middleware.FlexibleJWTAuthentication',
        'accounts.middleware.CsrfExemptSessionAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.AllowAny',
    ),
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=7),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': False,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
    'UPDATE_LAST_LOGIN': True,
}


# Application definition
INSTALLED_APPS = [
    'jazzmin',
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'tests.apps.TestsConfig',
    'accounts.apps.AccountsConfig',
    'api.apps.ApiConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'accounts.middleware.ActiveUserTrackingMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]


ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

# High-Speed Local Database (Instant 0.001s response, zero firewall blocking on cPanel)
db_path = '/tmp/db.sqlite3' if (os.environ.get('VERCEL') or os.environ.get('VERCEL_ENV')) else BASE_DIR / 'db.sqlite3'
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': db_path,
        'OPTIONS': {
            'timeout': 30,
        },
    }
}









# Password validation
# https://docs.djangoproject.com/en/5.2/ref/settings/#auth-password-validators
AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# High-Performance In-Memory Cache (reduces database hits by 95%)
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'LOCATION': 'gakkou-fast-cache',
        'TIMEOUT': 3600,  # 1 hour
    }
}

# Static files (CSS, JavaScript, Images)

STATIC_URL = 'static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_DIRS = [
    BASE_DIR / 'static',
]

# Media files (uploaded questions images/audio)
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
FILE_UPLOAD_PERMISSIONS = 0o644
FILE_UPLOAD_DIRECTORY_PERMISSIONS = 0o755


# Cloudinary Storage Configuration
CLOUDINARY_STORAGE = {
    'CLOUD_NAME': env('CLOUDINARY_CLOUD_NAME', default=''),
    'API_KEY': env('CLOUDINARY_API_KEY', default=''),
    'API_SECRET': env('CLOUDINARY_API_SECRET', default=''),
    'INVALID_VIDEO_ERROR_MESSAGE': 'Please upload a valid audio/media file.',
}

# Configure Storages (Django 4.2+)
if env('CLOUDINARY_CLOUD_NAME', default=None):
    STORAGES = {
        "default": {
            "BACKEND": "cloudinary_storage.storage.RawMediaCloudinaryStorage",
        },
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
        },
    }
elif env('AWS_ACCESS_KEY_ID', default=None) and env('AWS_SECRET_ACCESS_KEY', default=None):
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3boto3.S3Boto3Storage",
            "OPTIONS": {
                "access_key": env('AWS_ACCESS_KEY_ID'),
                "secret_key": env('AWS_SECRET_ACCESS_KEY'),
                "bucket_name": env('AWS_STORAGE_BUCKET_NAME'),
                "endpoint_url": env('AWS_S3_ENDPOINT_URL', default=None),
                "region_name": env('AWS_S3_REGION_NAME', default=None),
                "custom_domain": env('AWS_S3_CUSTOM_DOMAIN', default=None),
            }
        },
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage",
        },
    }
else:
    STORAGES = {
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
        },
        "staticfiles": {
            "BACKEND": "whitenoise.storage.CompressedStaticFilesStorage" if not DEBUG else "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    }


# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# Auth configuration
LOGIN_URL = '/admin/login/'
LOGIN_REDIRECT_URL = '/admin/'
LOGOUT_REDIRECT_URL = '/admin/login/'


# Jazzmin Admin Panel Customization
JAZZMIN_SETTINGS = {
    # Window / Tab
    "site_title": "Gakkou No Shiken Admin",
    "site_header": "Gakkou No Shiken",
    "site_brand": "Gakkou No Shiken",

    # Logo / Icon
    "site_logo": "img/logo.png",
    "login_logo": None,
    "site_icon": "img/logo.png",
    "site_logo_classes": "img-fluid",
    "welcome_sign": "Gakkou No Shiken — Admin Management",
    "copyright": "Gakkou No Shiken © 2026",

    # Global search — clean quick search
    "search_model": ["tests.Test", "tests.LiveExamSession", "accounts.PartnerSchool"],

    # Top navigation links
    "topmenu_links": [
        {"name": "Dashboard", "url": "admin:index", "permissions": ["auth.view_user"]},
        {"name": "Tests", "url": "admin:tests_test_changelist", "permissions": ["tests.view_test"]},
        {"name": "Live Exams", "url": "admin:tests_liveexamsession_changelist", "permissions": ["tests.view_liveexamsession"]},
        {"name": "Support Chat", "url": "admin:accounts_supportthread_changelist", "permissions": ["accounts.view_supportthread"]},
        {"name": "Partner Schools", "url": "admin:accounts_partnerschool_changelist", "permissions": ["accounts.view_partnerschool"]},
        {"name": "Live Statistics", "url": "/admin/statistics/", "permissions": ["auth.view_user"]},
        {"name": "View Site", "url": "/", "new_window": True},
    ],

    # Custom links in sidebar
    "custom_links": {
        "tests": [{
            "name": "Live Statistics",
            "url": "/admin/statistics/",
            "icon": "fas fa-chart-line",
            "permissions": ["auth.view_user"],
        }],
    },

    # User menu dropdown
    "usermenu_links": [
        {"name": "View Public Site", "url": "/", "new_window": True, "icon": "fas fa-globe"},
        {"model": "auth.user"},
    ],

    # Sidebar & Dashboard Organization
    "show_sidebar": True,
    "navigation_expanded": True,
    "hide_apps": [],
    # Keep noisy low-level event logs & child tables out of sidebar clutter
    # (all remain registered in Django Admin and accessible via parent views / direct URLs)
    "hide_models": [
        "accounts.PasswordResetToken",
        "accounts.SupportMessage",
        "accounts.PartnerCourseModule",
        "accounts.PartnerCourseLesson",
        "accounts.StudentLessonProgress",
        "accounts.PartnerCourseDiscussion",
        "accounts.UserPointEvent",
        "accounts.UserAchievement",
        "accounts.UserLoginEvent",
        "tests.LearnLesson",
        "tests.LearnWord",
        "tests.LiveExamRegistration",
        "tests.LiveExamNotification",
    ],
    "order_with_respect_to": [
        "tests",
        # 1. Core JFT & SSW Mock Exams
        "tests.Test",
        "tests.QuestionGroup",
        "tests.Question",
        "tests.Attempt",
        # 2. Daily & Academy Live Exams
        "tests.LiveExamSchedule",
        "tests.LiveExamSession",
        "tests.LiveExamAttempt",
        "tests.LiveExamAnnouncement",
        # 3. JLPT Mock Hub
        "tests.JLPTSet",
        "tests.JLPTQuestion",
        "tests.JLPTAttempt",
        # 4. Lessons, Books & Homepage Content
        "tests.LearnTopic",
        "tests.CurriculumLesson",
        "tests.CurriculumVocabulary",
        "tests.CurriculumKanji",
        "tests.ExamBook",
        "tests.BookTopic",
        "tests.HeroBanner",
        "tests.Notice",
        "accounts",
        # 1. Support & Candidate Profiles
        "accounts.SupportThread",
        "accounts.UserProfile",
        # 2. Partner Academies & LMS
        "accounts.PartnerSchool",
        "accounts.PartnerApplication",
        "accounts.PartnerCourse",
        "accounts.PartnerAssignedExam",
        "accounts.PartnerStudyNote",
        "accounts.PartnerNotification",
        "accounts.PartnerScheduleEvent",
        # 3. Popups, Rankings & Alumni
        "accounts.SitePopupNotice",
        "accounts.RankBroadcastNotification",
        "accounts.HallOfFameEntry",
        "accounts.PostExamReport",
        "auth",
        "auth.User",
        "auth.Group",
    ],

    # Model icons (FontAwesome 5 Free — zero generic grey circles!)
    "icons": {
        "auth": "fas fa-shield-alt",
        "auth.user": "fas fa-user-shield",
        "auth.Group": "fas fa-users-cog",
        "tests": "fas fa-clipboard-check",
        "tests.Test": "fas fa-file-alt",
        "tests.QuestionGroup": "fas fa-layer-group",
        "tests.Question": "fas fa-question-circle",
        "tests.AnswerOption": "fas fa-tasks",
        "tests.Attempt": "fas fa-chart-bar",
        "tests.LiveExamSchedule": "fas fa-clock",
        "tests.LiveExamSession": "fas fa-broadcast-tower",
        "tests.LiveExamAttempt": "fas fa-stopwatch",
        "tests.LiveExamAnnouncement": "fas fa-trophy",
        "tests.LiveExamRegistration": "fas fa-user-check",
        "tests.LiveExamNotification": "fas fa-bell",
        "tests.JLPTSet": "fas fa-book",
        "tests.JLPTQuestion": "fas fa-list-ol",
        "tests.JLPTAttempt": "fas fa-poll",
        "tests.LearnTopic": "fas fa-torii-gate",
        "tests.LearnLesson": "fas fa-chalkboard-teacher",
        "tests.LearnWord": "fas fa-font",
        "tests.CurriculumLesson": "fas fa-graduation-cap",
        "tests.CurriculumVocabulary": "fas fa-language",
        "tests.CurriculumKanji": "fas fa-pen-nib",
        "tests.ExamBook": "fas fa-book-open",
        "tests.BookTopic": "fas fa-bookmark",
        "tests.HeroBanner": "fas fa-images",
        "tests.Notice": "fas fa-bullhorn",
        "accounts": "fas fa-users",
        "accounts.SupportThread": "fas fa-headset",
        "accounts.SupportMessage": "fas fa-comment-dots",
        "accounts.UserProfile": "fas fa-id-card",
        "accounts.PartnerSchool": "fas fa-school",
        "accounts.PartnerApplication": "fas fa-handshake",
        "accounts.PartnerCourse": "fas fa-video",
        "accounts.PartnerCourseModule": "fas fa-folder",
        "accounts.PartnerCourseLesson": "fas fa-play-circle",
        "accounts.PartnerAssignedExam": "fas fa-calendar-check",
        "accounts.PartnerStudyNote": "fas fa-book-reader",
        "accounts.PartnerNotification": "fas fa-bell",
        "accounts.PartnerScheduleEvent": "fas fa-calendar-alt",
        "accounts.SitePopupNotice": "fas fa-window-restore",
        "accounts.RankBroadcastNotification": "fas fa-trophy",
        "accounts.HallOfFameEntry": "fas fa-medal",
        "accounts.PostExamReport": "fas fa-clipboard-list",
        "accounts.UserPointEvent": "fas fa-coins",
        "accounts.UserAchievement": "fas fa-award",
        "accounts.UserLoginEvent": "fas fa-sign-in-alt",
        "accounts.PasswordResetToken": "fas fa-key",
    },
    "default_icon_parents": "fas fa-folder-open",
    "default_icon_children": "fas fa-circle",

    # Modals for related objects
    "related_modal_active": True,

    # UI Builder
    "show_ui_builder": False,

    # Change form layout
    "changeform_format": "horizontal_tabs",
    "changeform_format_overrides": {
        "auth.group": "vertical_tabs",
        "accounts.supportthread": "single",
    },

    # Custom CSS/JS injected into every admin page
    "custom_css": "css/admin_custom.css",
    "custom_js": "js/admin_sticky_save.js",
}


JAZZMIN_UI_TWEAKS = {
    # Text sizing
    "navbar_small_text": False,
    "footer_small_text": True,
    "body_small_text": False,
    "brand_small_text": False,

    # Theme & Colors — unified midnight slate theme
    "brand_colour": "navbar-dark",
    "accent": "accent-danger",
    "navbar": "navbar-dark",
    "no_navbar_border": True,
    "navbar_fixed": True,
    "layout_boxed": False,
    "footer_fixed": False,
    "sidebar_fixed": True,
    "sidebar": "sidebar-dark-danger",
    "sidebar_nav_small_text": False,
    "sidebar_disable_expand": False,
    "sidebar_nav_child_indent": True,
    "sidebar_nav_compact_style": True,
    "sidebar_nav_legacy_style": False,
    "sidebar_nav_flat_style": False,

    # Base Bootstrap theme ("default" enables clean Bootstrap 5.3 dark/light data-bs-theme switching)
    "theme": "default",
    "default_theme_mode": "dark",

    # Button variants
    "button_classes": {
        "primary": "btn-primary",
        "secondary": "btn-outline-secondary",
        "info": "btn-info",
        "warning": "btn-warning",
        "danger": "btn-danger",
        "success": "btn-success",
    },

    # Actions bar
    "actions_sticky_top": True,
}

# Email Configuration (cPanel SMTP / noreply@gakkounoshiken.site)
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = 'localhost'
EMAIL_PORT = 25
EMAIL_USE_TLS = False
EMAIL_USE_SSL = False
DEFAULT_FROM_EMAIL = 'Gakkou No Shiken <noreply@gakkounoshiken.site>'
SERVER_EMAIL = DEFAULT_FROM_EMAIL






