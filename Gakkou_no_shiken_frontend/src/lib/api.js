function getApiBase() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://127.0.0.1:8000';
    }
  }
  return process.env.NEXT_PUBLIC_API_URL || 'https://api.gakkounoshiken.site';
}

export function getAuthToken() {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('access_token');
  } catch {
    return null;
  }
}

export function setAuthTokens(access, refresh) {
  if (typeof window === 'undefined') return;
  if (access) localStorage.setItem('access_token', access);
  if (refresh) localStorage.setItem('refresh_token', refresh);
}

export function clearAuthTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user_info');
}

export function getStoredUser() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('user_info');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user) {
  if (typeof window === 'undefined') return;
  if (user) {
    localStorage.setItem('user_info', JSON.stringify(user));
  }
}

async function apiRequest(endpoint, options = {}) {
  const apiBase = getApiBase();
  const url = endpoint.startsWith('http') ? endpoint : `${apiBase}${endpoint}`;
  const token = getAuthToken();

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    'Accept': 'application/json, text/plain, */*',
    ...(options.headers || {}),
  };

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (token && !headers['X-Auth-Token']) {
    headers['X-Auth-Token'] = token;
  }

  const fetchOptions = {
    ...options,
    headers,
  };

  // On server, add a 6-second timeout safeguard to prevent serverless hanging
  if (typeof window === 'undefined' && !fetchOptions.signal) {
    fetchOptions.signal = AbortSignal.timeout(6000);
  }

  const response = await fetch(url, fetchOptions);

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    let errorMsg = 'API Request Failed';
    if (isJson && typeof data === 'object' && data !== null) {
      errorMsg = data.detail || data.message || data.error || (Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : null) || Object.values(data).flat().join(', ') || 'Request failed';
    } else if (response.status === 404) {
      errorMsg = 'Backend endpoint not found (404). Please verify that NEXT_PUBLIC_API_URL is set to your Railway backend URL.';
    } else if (response.status >= 500) {
      errorMsg = 'Backend server error (500). Please check your Railway backend deployment logs.';
    } else if (typeof data === 'string' && !data.includes('<html') && !data.includes('<!DOCTYPE')) {
      errorMsg = data;
    } else {
      errorMsg = `Connection failed (${response.status}). Please check your backend connection.`;
    }
    const err = new Error(errorMsg);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

// ─── Tests & Quiz APIs ───
export async function getTests(category = '') {
  const query = category ? `?category=${encodeURIComponent(category)}` : '';
  const fetchOpts = typeof window !== 'undefined' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
  return apiRequest(`/api/tests/${query}`, fetchOpts);
}

export async function getTestDetail(id) {
  const fetchOpts = typeof window !== 'undefined' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
  return apiRequest(`/api/tests/${id}/`, fetchOpts);
}

export async function getQuizData(id, preview = null) {
  const query = preview ? `?preview=${preview}` : '';
  return apiRequest(`/api/tests/${id}/quiz/${query}`, { cache: 'no-store' });
}

export async function submitQuiz(id, answers, preview = null) {
  const query = preview ? `?preview=${encodeURIComponent(preview)}` : '';
  const bodyPayload = typeof answers === 'object' && answers !== null && !Array.isArray(answers) && answers.answers
    ? { ...answers, preview }
    : { answers, preview };
  return apiRequest(`/api/tests/${id}/submit/${query}`, {
    method: 'POST',
    body: JSON.stringify(bodyPayload),
  });
}

export async function getAttemptResults(id, preview = null) {
  const query = preview ? `?preview=${encodeURIComponent(preview)}` : '';
  return apiRequest(`/api/attempts/${id}/${query}`, { cache: 'no-store' });
}

// ─── Static / Overview Data ───
export async function getJftInfo() {
  const fetchOpts = typeof window !== 'undefined' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
  return apiRequest('/api/info/jft/', fetchOpts);
}

export async function getSswInfo() {
  const fetchOpts = typeof window !== 'undefined' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
  return apiRequest('/api/info/ssw/', fetchOpts);
}

export async function loginUser(username, password, { role = '' } = {}) {
  const payload = role ? { username, password, role } : { username, password };
  const data = await apiRequest('/api/auth/login/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (data?.tokens?.access) {
    setAuthTokens(data.tokens.access, data.tokens.refresh);
    setStoredUser(data.user);
  }
  return data;
}

export async function googleAuthLogin(idToken) {
  const data = await apiRequest('/api/auth/google/', {
    method: 'POST',
    body: JSON.stringify({ id_token: idToken }),
  });
  if (data?.tokens?.access) {
    setAuthTokens(data.tokens.access, data.tokens.refresh);
    setStoredUser(data.user);
  }
  return data;
}


export async function sendRegistrationOTP(
  username,
  email,
  password,
  passwordConfirm,
  firstName = '',
  lastName = '',
  country = '',
  extraPayload = {}
) {
  return apiRequest('/api/auth/send-otp/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      first_name: firstName,
      last_name: lastName,
      country,
      email,
      password,
      password_confirm: passwordConfirm,
      ...extraPayload,
    }),
  });
}

export async function verifyRegistrationOTP(email, otpCode, extraPayload = {}) {
  const data = await apiRequest('/api/auth/verify-otp/', {
    method: 'POST',
    body: JSON.stringify({ email, otp_code: otpCode, ...extraPayload }),
  });
  if (data?.tokens?.access) {
    setAuthTokens(data.tokens.access, data.tokens.refresh);
    setStoredUser(data.user);
  }
  return data;
}

export async function resendRegistrationOTP(email) {
  return apiRequest('/api/auth/resend-otp/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function registerUser(username, email, password, passwordConfirm, firstName = '', lastName = '', country = '') {
  const data = await apiRequest('/api/auth/register/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      first_name: firstName,
      last_name: lastName,
      country,
      email,
      password,
      password_confirm: passwordConfirm,
    }),
  });
  if (data?.tokens?.access) {
    setAuthTokens(data.tokens.access, data.tokens.refresh);
    setStoredUser(data.user);
  }
  return data;
}

export async function forgotPassword(email) {
  return apiRequest('/api/auth/forgot-password/', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(token, password, passwordConfirm = '') {
  return apiRequest('/api/auth/reset-password/', {
    method: 'POST',
    body: JSON.stringify({
      token,
      password,
      password_confirm: passwordConfirm,
    }),
  });
}

export async function confirmCountry(country) {
  const data = await apiRequest('/api/auth/confirm-country/', {
    method: 'POST',
    body: JSON.stringify({ country }),
  });
  if (data?.user) {
    setStoredUser(data.user);
  }
  return data;
}

export async function detectVisitorCountry() {
  try {
    return await apiRequest('/api/auth/detect-country/', { cache: 'no-store' });
  } catch (err) {
    return { country: 'Bangladesh', is_detected: false };
  }
}



export async function getMe() {
  return apiRequest('/api/auth/me/');
}

export async function getUserProfile() {
  return apiRequest('/api/auth/profile/');
}

export async function updateUserProfile(profileData) {
  const data = await apiRequest('/api/auth/profile/', {
    method: 'PUT',
    body: JSON.stringify(profileData),
  });
  if (data?.user) {
    setStoredUser(data.user);
  }
  return data;
}

export async function getMyResults() {
  return apiRequest('/api/auth/my-results/');
}


// ─── Leaderboard & Rankings API ───
export async function getLeaderboard(period = null) {
  const query = period ? `?period=${encodeURIComponent(period)}` : '';
  const fetchOpts = typeof window !== 'undefined' ? { cache: 'no-store' } : { next: { revalidate: 60 } };
  return apiRequest(`/api/leaderboard/${query}`, fetchOpts);
}

export async function getCandidateProfile(username) {
  return apiRequest(`/api/candidates/${encodeURIComponent(username)}/`);
}

// ─── Platform Statistics API ───
export async function getPlatformStats() {
  try {
    const data = await apiRequest('/api/stats/');
    if (data && (data.registered_candidates !== undefined || data.total_candidates !== undefined)) {
      return data;
    }
  } catch {
    // fallback attempt via leaderboard if /api/stats/ is not yet available
  }
  try {
    const lb = await apiRequest('/api/leaderboard/');
    if (lb) {
      const reg = lb.total_registered_candidates ?? lb.total_candidates;
      return {
        registered_candidates: reg ?? 480,
        registered_candidates_display: reg ? `${reg}+` : '480+',
        total_tests: 4,
        total_books: 26,
        total_lessons: 80,
        total_guides: 12,
        supported_languages: 10,
        prometric_fidelity: '100%',
        official_scaled_scoring: 250,
      };
    }
  } catch {
    // fallback default
  }
  return {
    registered_candidates: 480,
    registered_candidates_display: '480+',
    total_tests: 4,
    total_books: 26,
    total_lessons: 80,
    total_guides: 12,
    supported_languages: 10,
    prometric_fidelity: '100%',
    official_scaled_scoring: 250,
  };
}

// ─── Notices, Notifications & PDF Study Materials API ───
export async function getNotices(params = {}) {
  const query = new URLSearchParams();
  if (params.type) query.set('type', params.type);
  if (params.audience) query.set('audience', params.audience);
  if (params.pinned !== undefined) query.set('pinned', String(params.pinned));
  if (params.popup !== undefined) query.set('popup', String(params.popup));
  if (params.search) query.set('search', params.search);
  if (params.limit) query.set('limit', String(params.limit));

  const qs = query.toString();
  return apiRequest(`/api/notices/${qs ? `?${qs}` : ''}`);
}

export async function getNoticeDetail(id) {
  return apiRequest(`/api/notices/${id}/`);
}

export async function downloadNoticePdf(id) {
  return apiRequest(`/api/notices/${id}/download/`, {
    method: 'POST',
  });
}

// ─── Curriculum & Study Hub API ───
export async function getCurriculumLessons(params = {}) {
  const query = new URLSearchParams();
  if (params.type) query.set('type', params.type);
  if (params.level) query.set('level', params.level);
  if (params.search) query.set('search', params.search);

  const qs = query.toString();
  return apiRequest(`/api/curriculum/lessons/${qs ? `?${qs}` : ''}`);
}

export async function getCurriculumLessonDetail(id) {
  return apiRequest(`/api/curriculum/lessons/${id}/`);
}

export async function searchCurriculum(q) {
  if (!q) return { vocabularies: [], kanjis: [] };
  return apiRequest(`/api/curriculum/search/?q=${encodeURIComponent(q)}`);
}
// ─── Exam Books & Interactive PDF Reader API ───
import { FALLBACK_BOOKS, FALLBACK_TOPICS, getTopicsForBook } from './booksData';

export async function getBooks(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'all') query.set('category', params.category);
    if (params.language && params.language !== 'all') query.set('language', params.language);
    if (params.book_type && params.book_type !== 'all') query.set('book_type', params.book_type);
    if (params.q) query.set('q', params.q);

    const qs = query.toString();
    const data = await apiRequest(`/api/books/${qs ? `?${qs}` : ''}`);
    if (data && data.books && data.books.length > 0) {
      return data;
    }
  } catch (err) {
    console.warn('API getBooks failed, utilizing fallback catalog:', err);
  }

  // Filter fallback books locally
  let filtered = [...FALLBACK_BOOKS];
  if (params.category && params.category !== 'all') {
    filtered = filtered.filter((b) => b.category === params.category);
  }
  if (params.language && params.language !== 'all') {
    filtered = filtered.filter((b) => b.language === params.language);
  }
  if (params.q) {
    const q = params.q.toLowerCase();
    filtered = filtered.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.title_ja && b.title_ja.toLowerCase().includes(q)) ||
        (b.description && b.description.toLowerCase().includes(q))
    );
  }

  return {
    books: filtered,
    total_count: filtered.length,
    languages: [],
    categories: [],
  };
}

export async function getBookDetail(id) {
  try {
    const data = await apiRequest(`/api/books/${id}/`);
    if (data && data.id) {
      const verified = FALLBACK_BOOKS.find((b) => String(b.id) === String(id)) || FALLBACK_BOOKS.find((b) => b.pdf_download_url === data.pdf_download_url);
      if (verified?.total_pages && (!data.total_pages || data.total_pages < verified.total_pages)) {
        data.total_pages = verified.total_pages;
      }
      if (!data.topics || !Array.isArray(data.topics) || data.topics.length === 0) {
        data.topics = getTopicsForBook(data);
      }
      return data;
    }
  } catch (err) {
    console.warn(`API getBookDetail(${id}) failed, utilizing fallback book:`, err);
  }

  const numId = parseInt(id, 10);
  const matched = FALLBACK_BOOKS.find((b) => b.id === numId) || FALLBACK_BOOKS[0];
  return {
    ...matched,
    topics: (matched.topics && matched.topics.length > 0) ? matched.topics : getTopicsForBook(matched),
  };
}

export async function getBookLanguages() {
  try {
    return await apiRequest('/api/books/languages/');
  } catch {
    return [];
  }
}

export async function getHeroBanners() {
  try {
    const data = await apiRequest('/api/banners/');
    if (Array.isArray(data) && data.length > 0) {
      return data;
    }
  } catch (err) {
    console.warn('API getHeroBanners failed:', err);
  }
  return null;
}

// ==========================================
// Candidate Support Chat System
// ==========================================

export async function getSupportChatThread({ summaryOnly = false, afterId = null, markRead = false } = {}) {
  try {
    const params = new URLSearchParams();
    if (summaryOnly) params.set('summary_only', '1');
    if (afterId) params.set('after_id', String(afterId));
    if (markRead) params.set('mark_read', '1');
    const query = params.toString() ? `?${params.toString()}` : '';
    return await apiRequest(`/api/chat/thread/${query}`);
  } catch {
    return {
      thread_id: null,
      status: 'none',
      unread_count: 0,
      last_message_at: null,
      messages: [],
    };
  }
}

export async function sendSupportChatMessage(message) {
  return apiRequest('/api/chat/send/', {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}

export async function markSupportChatRead() {
  try {
    return await apiRequest('/api/chat/read/', { method: 'POST' });
  } catch {
    return { unread_count: 0 };
  }
}

// --- Partner Schools & LPK Ecosystem ---

export async function getPublicPartners() {
  try {
    return await apiRequest('/api/partners/', { cache: 'no-store' });
  } catch (err) {
    console.warn('API getPublicPartners failed:', err);
    return { total_partners: 0, featured_partners: [] };
  }
}

export async function getPartnerSchoolInfo(slug) {
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/info/`, { cache: 'no-store' });
}

export async function joinPartnerSchool(payload) {
  return apiRequest('/api/partners/join/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function leavePartnerSchool() {
  return apiRequest('/api/partners/leave/', {
    method: 'POST',
  });
}

export async function submitPartnerApplication(payload) {
  return apiRequest('/api/partners/apply/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function setupPartnerSchoolForUser(payload) {
  const token = getAuthToken();
  const storedUser = getStoredUser();
  const data = await apiRequest('/api/partners/register-school/', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      auth_token: token || undefined,
      username: payload.username || storedUser?.username || undefined,
    }),
  });
  if (data?.user) {
    setStoredUser(data.user);
  }
  return data;
}

export async function getPartnerDashboard(slug, { key = '', batch = '', testId = '', days = '' } = {}) {
  const params = new URLSearchParams();
  if (key) params.set('key', key);
  if (batch) params.set('batch', batch);
  if (testId) params.set('test_id', testId);
  if (days) params.set('days', String(days));
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/dashboard/?${params.toString()}`, {
    cache: 'no-store',
    headers: key ? { 'X-Sensei-Key': key } : {},
  });
}

export function getPartnerDashboardCsvUrl(slug, { key = '', batch = '', testId = '', days = '' } = {}) {
  const params = new URLSearchParams();
  if (key) params.set('key', key);
  if (batch) params.set('batch', batch);
  if (testId) params.set('test_id', testId);
  if (days) params.set('days', String(days));
  params.set('export', 'csv');
  return `${getApiBase()}/api/partners/${encodeURIComponent(slug)}/dashboard/?${params.toString()}`;
}

export async function managePartnerSchool(slug, payload, { key = '' } = {}) {
  const bodyPayload = key ? { ...payload, key } : payload;
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/manage/`, {
    method: 'POST',
    headers: key ? { 'X-Sensei-Key': key } : {},
    body: JSON.stringify(bodyPayload),
  });
}

export async function getPartnerClassroom(slug, { key = '' } = {}) {
  const query = key ? `?key=${encodeURIComponent(key)}` : '';
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/classroom/${query}`, {
    cache: 'no-store',
    headers: key ? { 'X-Sensei-Key': key } : {},
  });
}

export async function postPartnerClassroomAction(slug, payload) {
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/classroom/`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// --- JLPT Mock Test Hub (N5–N1) & Placement Level Checker ---

export async function getJlptOverview() {
  return apiRequest('/api/jlpt/overview/', { cache: 'no-store' });
}

export async function getJlptSets({ level = '', category = '', readyOnly = false, search = '', page = 1, pageSize = 24 } = {}) {
  const params = new URLSearchParams();
  if (level) params.set('level', level);
  if (category && category !== 'all') params.set('category', category);
  if (readyOnly) params.set('ready_only', '1');
  if (search) params.set('search', search);
  if (page) params.set('page', String(page));
  if (pageSize) params.set('page_size', String(pageSize));
  return apiRequest(`/api/jlpt/sets/?${params.toString()}`, { cache: 'no-store' });
}

export async function getJlptSetDetail(id) {
  return apiRequest(`/api/jlpt/sets/${id}/`, { cache: 'no-store' });
}

export async function submitJlptSet(id, answers) {
  return apiRequest(`/api/jlpt/sets/${id}/submit/`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export async function getJlptPlacementTest() {
  return apiRequest('/api/jlpt/placement-test/', { cache: 'no-store' });
}

export async function submitJlptPlacementTest(answers) {
  return apiRequest('/api/jlpt/placement-test/submit/', {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

// --- Learn Japanese Topics (23 Topics -> Day/Part -> 7-Language Words) ---

export async function getLearnTopics({ category = 'all', search = '' } = {}) {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (search) params.set('search', search);
  const qs = params.toString();
  return apiRequest(`/api/learn/topics/${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
}

export async function getLearnTopicDetail(slug) {
  return apiRequest(`/api/learn/topics/${encodeURIComponent(slug)}/`, { cache: 'no-store' });
}

// --- JFT-Basic Section-Wise Randomized Mock Tests (Anti-Repeat) ---

export async function getJftSectionsSummary() {
  return apiRequest('/api/jft/sections/summary/', { cache: 'no-store' });
}

export async function startJftSectionMock(section, { excludeIds = [], count = 10 } = {}) {
  return apiRequest(`/api/jft/sections/${encodeURIComponent(section)}/start/`, {
    method: 'POST',
    body: JSON.stringify({ exclude_ids: excludeIds, count }),
  });
}

export async function submitJftSectionMock(section, { questionIds, answers }) {
  return apiRequest(`/api/jft/sections/${encodeURIComponent(section)}/submit/`, {
    method: 'POST',
    body: JSON.stringify({ question_ids: questionIds, answers }),
  });
}

// --- Student Portal & Sensei Course/Video Studio ---

export async function getStudentPortal() {
  return apiRequest('/api/student/portal/', { cache: 'no-store' });
}

export async function updateStudentLessonProgress(lessonId, { isCompleted = true, watchedSeconds = 0 } = {}) {
  return apiRequest(`/api/student/portal/lessons/${lessonId}/progress/`, {
    method: 'POST',
    body: JSON.stringify({ is_completed: isCompleted, watched_seconds: watchedSeconds }),
  });
}

export async function getCourseDiscussions(courseId) {
  return apiRequest(`/api/student/portal/courses/${courseId}/discussions/`, { cache: 'no-store' });
}

export async function postCourseDiscussion(courseId, { message, lessonId = null }) {
  return apiRequest(`/api/student/portal/courses/${courseId}/discussions/`, {
    method: 'POST',
    body: JSON.stringify({ message, lesson_id: lessonId }),
  });
}

export async function getSenseiStudio(slug, { key = '' } = {}) {
  const qs = key ? `?key=${encodeURIComponent(key)}` : '';
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/studio/${qs}`, {
    cache: 'no-store',
    headers: key ? { 'X-Sensei-Key': key } : {},
  });
}

export async function postSenseiStudioAction(slug, payloadOrFormData, { key = '' } = {}) {
  const qs = key ? `?key=${encodeURIComponent(key)}` : '';
  const isFormData = typeof FormData !== 'undefined' && payloadOrFormData instanceof FormData;
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/studio/action/${qs}`, {
    method: 'POST',
    body: isFormData ? payloadOrFormData : JSON.stringify(payloadOrFormData),
    headers: key ? { 'X-Sensei-Key': key } : {},
  });
}

export function uploadSenseiStudioWithProgress(slug, formData, { key = '', onProgress } = {}) {
  return new Promise((resolve, reject) => {
    const apiBase = getApiBase();
    const qs = key ? `?key=${encodeURIComponent(key)}` : '';
    const url = `${apiBase}/api/partners/${encodeURIComponent(slug)}/studio/action/${qs}`;
    const token = getAuthToken();

    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Accept', 'application/json, text/plain, */*');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.setRequestHeader('X-Auth-Token', token);
    }
    if (key) {
      xhr.setRequestHeader('X-Sensei-Key', key);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        const percent = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
        onProgress({
          percent,
          loadedMb: (evt.loaded / (1024 * 1024)).toFixed(1),
          totalMb: (evt.total / (1024 * 1024)).toFixed(1),
        });
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = { detail: xhr.responseText || 'Upload completed.' };
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        const err = new Error(data?.detail || `Upload failed (${xhr.status})`);
        err.status = xhr.status;
        err.data = data;
        reject(err);
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading video. Please check your connection.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));

    xhr.send(formData);
  });
}

// --- Profile Avatar (Auto-Compressed 256x256 WebP) & Smart Popup Notice ---

export async function uploadProfileAvatar(file) {
  const fd = new FormData();
  fd.append('avatar', file);
  return apiRequest('/api/auth/profile/avatar/', {
    method: 'POST',
    body: fd,
  });
}

export async function deleteProfileAvatar() {
  return apiRequest('/api/auth/profile/avatar/', {
    method: 'DELETE',
  });
}

export async function uploadPartnerSchoolLogo(slug, file, key = '') {
  const formData = new FormData();
  formData.append('action', 'upload_school_logo');
  formData.append('logo', file);
  const query = key ? `?key=${encodeURIComponent(key)}` : '';
  const headers = {};
  const token = getAuthToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (key) headers['X-Sensei-Key'] = key;
  const res = await fetch(`${API_BASE_URL}/api/partners/${encodeURIComponent(slug)}/manage/${query}`, {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.message || `Upload failed (${res.status})`);
  }
  return data;
}

export async function getActiveSitePopup() {
  return apiRequest('/api/popups/active/', { cache: 'no-store' });
}

// --- Unified Study Points, Quests, Achievements & Top-10 Rank Broadcasts ---

export async function getGamificationSummary() {
  return apiRequest('/api/gamification/summary/', { cache: 'no-store' });
}

export async function claimQuestReward(taskKey) {
  return apiRequest('/api/gamification/claim/', {
    method: 'POST',
    body: JSON.stringify({ task_key: taskKey }),
  });
}

export async function trackStudyActivity({ activityType = 'lesson', refKey = 'general', title = 'Japanese Study Unit' } = {}) {
  return apiRequest('/api/gamification/track-activity/', {
    method: 'POST',
    body: JSON.stringify({ activity_type: activityType, ref_key: refKey, title }),
  });
}

export async function ackCelebrations(ids = []) {
  return apiRequest('/api/gamification/celebrations/ack/', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
}

export async function getRankBroadcasts(limit = 15) {
  return apiRequest(`/api/gamification/broadcasts/?limit=${encodeURIComponent(limit)}`, { cache: 'no-store' });
}

export async function submitPostExamCheckin(payload) {
  return apiRequest('/api/gamification/post-exam/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getHallOfFame(limit = 60) {
  return apiRequest(`/api/gamification/hall-of-fame/?limit=${encodeURIComponent(limit)}`, { cache: 'no-store' });
}

// ─── Daily Scheduled Live Exams (JFT-Basic & JLPT) ───────────────────────
export async function getLiveExamsHub() {
  return apiRequest('/api/live-exams/', { cache: 'no-store' });
}

export async function registerLiveExam(sessionId) {
  return apiRequest(`/api/live-exams/${sessionId}/register/`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function startLiveExam(sessionId, preview = false, senseiKey = '') {
  const sp = new URLSearchParams();
  if (preview) sp.set('preview', '1');
  if (senseiKey) sp.set('key', senseiKey);
  const qs = sp.toString() ? `?${sp.toString()}` : '';
  return apiRequest(`/api/live-exams/${sessionId}/start/${qs}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function submitLiveExam(sessionId, answers) {
  return apiRequest(`/api/live-exams/${sessionId}/submit/`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export async function getLiveExamLeaderboard(sessionId) {
  return apiRequest(`/api/live-exams/${sessionId}/leaderboard/`, { cache: 'no-store' });
}

export async function getLiveExamResults(sessionId) {
  return apiRequest(`/api/live-exams/${sessionId}/results/`, { cache: 'no-store' });
}

export async function getLiveExamNotifications() {
  return apiRequest('/api/live-exams/notifications/', { cache: 'no-store' });
}

export async function markLiveExamNotificationsRead(id = null) {
  return apiRequest('/api/live-exams/notifications/read/', {
    method: 'POST',
    body: JSON.stringify(id ? { id } : {}),
  });
}

// ─── Partner Academy Exclusive Live Exams (Sensei & Enrolled Students) ───
export async function getPartnerLiveExams(slug, key = '') {
  const qs = key ? `?key=${encodeURIComponent(key)}` : '';
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/live-exams/${qs}`, {
    cache: 'no-store',
  });
}

export async function createPartnerLiveExam(slug, payload, key = '') {
  const qs = key ? `?key=${encodeURIComponent(key)}` : '';
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/live-exams/${qs}`, {
    method: 'POST',
    body: JSON.stringify({ ...payload, ...(key ? { key } : {}) }),
  });
}

export async function postPartnerLiveExamAction(slug, sessionId, action, key = '') {
  const qs = key ? `?key=${encodeURIComponent(key)}` : '';
  return apiRequest(`/api/partners/${encodeURIComponent(slug)}/live-exams/${sessionId}/action/${qs}`, {
    method: 'POST',
    body: JSON.stringify({ action, ...(key ? { key } : {}) }),
  });
}








