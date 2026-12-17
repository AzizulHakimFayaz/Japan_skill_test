/**
 * First-party browser cookie helpers for Gakkou No Shiken.
 * Uses Path=/, SameSite=Lax, and automatic Secure flag on HTTPS.
 */

export function setCookie(name, value, days = 365) {
  if (typeof document === 'undefined' || !name) return;
  try {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    const secure =
      typeof window !== 'undefined' && window.location?.protocol === 'https:'
        ? '; Secure'
        : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
      String(value ?? '')
    )}; expires=${expires}; path=/; SameSite=Lax${secure}`;
  } catch {
    // ignore storage/cookie restrictions
  }
}

export function getCookie(name) {
  if (typeof document === 'undefined' || !name) return null;
  try {
    const encoded = `${encodeURIComponent(name)}=`;
    const parts = document.cookie ? document.cookie.split('; ') : [];
    for (let i = 0; i < parts.length; i += 1) {
      if (parts[i].startsWith(encoded)) {
        return decodeURIComponent(parts[i].slice(encoded.length));
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function deleteCookie(name) {
  if (typeof document === 'undefined' || !name) return;
  try {
    const secure =
      typeof window !== 'undefined' && window.location?.protocol === 'https:'
        ? '; Secure'
        : '';
    document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax${secure}`;
  } catch {
    // ignore
  }
}

export function getCookieConsent() {
  const val = getCookie('gns_cookie_consent');
  if (val === 'all' || val === 'essential') return val;
  return null;
}

export function setCookieConsent(mode) {
  const safe = mode === 'essential' ? 'essential' : 'all';
  setCookie('gns_cookie_consent', safe, 365);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gns-cookie-consent-changed', { detail: { consent: safe } }));
  }
  return safe;
}
