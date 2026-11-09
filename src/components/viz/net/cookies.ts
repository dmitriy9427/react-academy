/**
 * Модель банки кук браузера (урок 00/04) по RFC 6265 и черновику 6265bis, упрощённо:
 * без префиксов __Host-/__Secure-, без лимитов размера, SameSite по умолчанию — Lax (как в Chrome).
 */

export type SameSite = 'Strict' | 'Lax' | 'None';

export interface Cookie {
  name: string;
  value: string;
  domain: string;
  hostOnly: boolean;
  path: string;
  /** Момент истечения в секундах; null — сессионная кука. */
  expires: number | null;
  secure: boolean;
  httpOnly: boolean;
  /** null — атрибут не указан (Chrome считает как Lax). */
  sameSite: SameSite | null;
  created: number;
}

export type SetResult = { ok: true; cookie: Cookie; deleted?: boolean } | { ok: false; error: string };

/** Мини-список публичных суффиксов для примеров урока (настоящий — publicsuffix.org, ~10 000 строк). */
export const PUBLIC_SUFFIXES = ['com', 'org', 'net', 'ru', 'io', 'example', 'github.io', 'co.uk', 'vercel.app'];

/** Регистрируемый домен (eTLD+1): самый длинный публичный суффикс + одна метка слева. */
export function registrableDomain(host: string, suffixes = PUBLIC_SUFFIXES): string {
  const labels = host.toLowerCase().split('.');
  if (/^\d+(\.\d+){3}$/.test(host) || labels.length === 1) return host.toLowerCase();
  let suffixLen = 1; // неизвестная зона: суффиксом считается последняя метка
  for (const s of suffixes) {
    const n = s.split('.').length;
    if (n > suffixLen && (host === s || host.endsWith('.' + s))) suffixLen = n;
  }
  if (labels.length <= suffixLen) return host.toLowerCase();
  return labels.slice(-suffixLen - 1).join('.');
}

export function siteOf(url: string): string {
  const u = new URL(url);
  return `${u.protocol}//${registrableDomain(u.hostname)}`;
}

export function defaultPath(path: string): string {
  if (!path.startsWith('/')) return '/';
  const i = path.lastIndexOf('/');
  return i <= 0 ? '/' : path.slice(0, i);
}

export function domainMatch(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

export function pathMatch(reqPath: string, cookiePath: string): boolean {
  if (reqPath === cookiePath) return true;
  if (!reqPath.startsWith(cookiePath)) return false;
  return cookiePath.endsWith('/') || reqPath[cookiePath.length] === '/';
}

let seq = 0;

export function parseSetCookie(header: string, url: string, now: number): SetResult {
  const u = new URL(url);
  const host = u.hostname.toLowerCase();
  const [pair, ...attrs] = header.split(';');
  const eq = pair.indexOf('=');
  if (eq < 1) return { ok: false, error: 'нет имени: строка должна начинаться с имя=значение' };
  const c: Cookie = {
    name: pair.slice(0, eq).trim(),
    value: pair.slice(eq + 1).trim(),
    domain: host,
    hostOnly: true,
    path: defaultPath(u.pathname),
    expires: null,
    secure: false,
    httpOnly: false,
    sameSite: null,
    created: seq++,
  };
  let maxAge: number | null = null;
  let expires: number | null = null;
  for (const raw of attrs) {
    const i = raw.indexOf('=');
    const key = (i < 0 ? raw : raw.slice(0, i)).trim().toLowerCase();
    const val = i < 0 ? '' : raw.slice(i + 1).trim();
    if (key === 'domain' && val) {
      const d = val.replace(/^\./, '').toLowerCase();
      if (!domainMatch(host, d)) return { ok: false, error: `Domain=${d} не подходит к хосту ${host}: чужой домен ставить нельзя` };
      if (PUBLIC_SUFFIXES.includes(d)) return { ok: false, error: `Domain=${d} — публичный суффикс: куку на весь ${d} ставить нельзя` };
      c.domain = d;
      c.hostOnly = false;
    } else if (key === 'path') c.path = val.startsWith('/') ? val : defaultPath(u.pathname);
    else if (key === 'max-age' && /^-?\d+$/.test(val)) maxAge = Number(val);
    else if (key === 'expires') {
      const t = Date.parse(val);
      if (!Number.isNaN(t)) expires = Math.floor(t / 1000);
    } else if (key === 'secure') c.secure = true;
    else if (key === 'httponly') c.httpOnly = true;
    else if (key === 'samesite') {
      const v = val.toLowerCase();
      c.sameSite = v === 'strict' ? 'Strict' : v === 'none' ? 'None' : 'Lax';
    }
  }
  if (maxAge !== null) c.expires = maxAge <= 0 ? -Infinity : now + maxAge;
  else if (expires !== null) c.expires = expires;
  if (c.secure && u.protocol !== 'https:') return { ok: false, error: 'Secure-куку может поставить только страница по https' };
  if (c.sameSite === 'None' && !c.secure) return { ok: false, error: 'SameSite=None без Secure браузер отбрасывает' };
  return { ok: true, cookie: c, deleted: c.expires !== null && c.expires <= now };
}

export interface CookieRequest {
  url: string;
  /** Страница, с которой начат запрос (для SameSite). */
  from: string;
  /** navigation — переход верхнего уровня (ссылка, форма), иначе подресурс: fetch, img, iframe. */
  kind: 'navigation' | 'subresource';
  method?: string;
  now: number;
  /** document.cookie: HttpOnly не видны. */
  script?: boolean;
}

export type SkipReason = 'expired' | 'domain' | 'path' | 'secure' | 'strict' | 'lax' | 'httponly';

export const SKIP_TEXT: Record<SkipReason, string> = {
  expired: 'срок истёк',
  domain: 'домен не подходит',
  path: 'путь не подходит',
  secure: 'Secure, а запрос по http',
  strict: 'SameSite=Strict, а запрос межсайтовый',
  lax: 'Lax: межсайтовый запрос, и это не переход GET',
  httponly: 'HttpOnly — скрыта от JS',
};

export function why(c: Cookie, req: CookieRequest): SkipReason | null {
  const u = new URL(req.url);
  const host = u.hostname.toLowerCase();
  if (c.expires !== null && c.expires <= req.now) return 'expired';
  if (c.hostOnly ? host !== c.domain : !domainMatch(host, c.domain)) return 'domain';
  if (!pathMatch(u.pathname, c.path)) return 'path';
  if (c.secure && u.protocol !== 'https:') return 'secure';
  if (req.script && c.httpOnly) return 'httponly';
  const crossSite = siteOf(req.from) !== siteOf(req.url);
  if (crossSite) {
    const mode = c.sameSite ?? 'Lax';
    if (mode === 'Strict') return 'strict';
    const safe = ['GET', 'HEAD'].includes((req.method ?? 'GET').toUpperCase());
    if (mode === 'Lax' && !(req.kind === 'navigation' && safe)) return 'lax';
  }
  return null;
}

export function createJar() {
  let cookies: Cookie[] = [];
  const same = (a: Cookie, b: Cookie) => a.name === b.name && a.domain === b.domain && a.path === b.path;
  return {
    set(header: string, url: string, now: number): SetResult {
      const r = parseSetCookie(header, url, now);
      if (!r.ok) return r;
      const old = cookies.find((c) => same(c, r.cookie));
      cookies = cookies.filter((c) => !same(c, r.cookie));
      if (r.deleted) return r;
      if (old) r.cookie.created = old.created;
      cookies.push(r.cookie);
      return r;
    },
    all: () => [...cookies],
    sent(req: CookieRequest): Cookie[] {
      return cookies.filter((c) => why(c, req) === null).sort((a, b) => b.path.length - a.path.length || a.created - b.created);
    },
    header(req: CookieRequest): string {
      return this.sent(req)
        .map((c) => `${c.name}=${c.value}`)
        .join('; ');
    },
  };
}
