/**
 * Модель решения браузера по CORS (урок 00/04). По спецификации Fetch, упрощённо: без кэша preflight,
 * без заголовка Range и лимита 128 байт на значение безопасного заголовка.
 */

export type Credentials = 'omit' | 'same-origin' | 'include';
export type Headers = Record<string, string>;

export interface CorsRequest {
  url: string;
  method: string;
  headers?: Headers;
  credentials?: Credentials;
}

export interface ServerReply {
  status: number;
  headers: Headers; // имена — в нижнем регистре
}

export type FailReason = 'preflight-status' | 'origin' | 'credentials' | 'method' | 'header';

export interface CorsResult {
  crossOrigin: boolean;
  preflight: boolean;
  /** Ушёл ли настоящий запрос на сервер (сервер мог выполнить действие). */
  sent: boolean;
  /** Получит ли JS ответ. */
  ok: boolean;
  reason: FailReason | null;
  /** Какой ответ упал проверку: preflight или основной. */
  failedAt: 'preflight' | 'response' | null;
  /** Заголовки ответа, которые JS прочитает через res.headers.get (нижний регистр, по алфавиту). */
  visibleHeaders: string[];
  /** Заголовки, которые браузер отправил в preflight (если он был). */
  preflightHeaders: Headers | null;
  /** Текст в консоли — как в Chrome. */
  console: string | null;
}

export const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
export const SAFE_REQUEST_HEADERS = ['accept', 'accept-language', 'content-language', 'content-type'];
export const SIMPLE_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
export const SAFE_RESPONSE_HEADERS = ['cache-control', 'content-language', 'content-length', 'content-type', 'expires', 'last-modified', 'pragma'];

const list = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

/** Имена заголовков запроса, которые не входят в безопасный список (нижний регистр, по алфавиту). */
export function unsafeHeaderNames(headers: Headers = {}): string[] {
  const out: string[] = [];
  for (const [raw, value] of Object.entries(headers)) {
    const name = raw.toLowerCase();
    if (!SAFE_REQUEST_HEADERS.includes(name)) out.push(name);
    else if (name === 'content-type' && !SIMPLE_CONTENT_TYPES.includes(value.split(';')[0].trim().toLowerCase())) out.push(name);
  }
  return out.sort();
}

export function needsPreflight(req: { method: string; headers?: Headers }): boolean {
  return !SIMPLE_METHODS.includes(req.method.toUpperCase()) || unsafeHeaderNames(req.headers).length > 0;
}

/** Проверка ответа: Allow-Origin и Allow-Credentials. */
function checkOrigin(origin: string, include: boolean, h: Headers): 'origin' | 'credentials' | null {
  const allow = h['access-control-allow-origin'];
  if (allow === undefined) return 'origin';
  if (allow === '*') return include ? 'credentials' : null;
  if (allow !== origin) return 'origin';
  if (include && h['access-control-allow-credentials'] !== 'true') return 'credentials';
  return null;
}

export function corsCheck(pageOrigin: string, req: CorsRequest, server: (r: { method: string; headers: Headers }) => ServerReply): CorsResult {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();
  const headers = req.headers ?? {};
  const credentials = req.credentials ?? 'same-origin';
  const crossOrigin = url.origin !== pageOrigin;
  const base = { crossOrigin, preflight: false, sent: false, ok: false, reason: null, failedAt: null, visibleHeaders: [], preflightHeaders: null, console: null } as CorsResult;

  if (!crossOrigin) {
    const res = server({ method, headers });
    return { ...base, sent: true, ok: true, visibleHeaders: Object.keys(res.headers).map((k) => k.toLowerCase()).sort() };
  }

  const include = credentials === 'include';
  const blocked = (reason: FailReason, failedAt: 'preflight' | 'response', detail: string, extra: Partial<CorsResult> = {}): CorsResult => ({
    ...base,
    ...extra,
    reason,
    failedAt,
    console: `Access to fetch at '${req.url}' from origin '${pageOrigin}' has been blocked by CORS policy: ${failedAt === 'preflight' ? "Response to preflight request doesn't pass access control check: " : ''}${detail}`,
  });

  if (needsPreflight({ method, headers })) {
    const unsafe = unsafeHeaderNames(headers);
    const pfHeaders: Headers = { origin: pageOrigin, 'access-control-request-method': method };
    if (unsafe.length) pfHeaders['access-control-request-headers'] = unsafe.join(',');
    const pf = server({ method: 'OPTIONS', headers: pfHeaders });
    const extra = { preflight: true, preflightHeaders: pfHeaders };

    if (pf.status < 200 || pf.status > 299) return blocked('preflight-status', 'preflight', 'It does not have HTTP ok status.', extra);
    const o = checkOrigin(pageOrigin, include, pf.headers);
    if (o) return blocked(o, 'preflight', originDetail(o, include, pf.headers), extra);

    const methods = list(pf.headers['access-control-allow-methods']).map((m) => m.toUpperCase());
    if (!SIMPLE_METHODS.includes(method) && !methods.includes(method) && (include || !methods.includes('*'))) {
      return { ...blocked('method', 'preflight', '', extra), console: `Access to fetch at '${req.url}' from origin '${pageOrigin}' has been blocked by CORS policy: Method ${method} is not allowed by Access-Control-Allow-Methods in preflight response.` };
    }
    const allowed = list(pf.headers['access-control-allow-headers']).map((h) => h.toLowerCase());
    for (const name of unsafe) {
      const wildcardOk = allowed.includes('*') && !include && name !== 'authorization';
      if (!allowed.includes(name) && !wildcardOk) {
        return { ...blocked('header', 'preflight', '', extra), console: `Access to fetch at '${req.url}' from origin '${pageOrigin}' has been blocked by CORS policy: Request header field ${name} is not allowed by Access-Control-Allow-Headers in preflight response.` };
      }
    }
    base.preflight = true;
    base.preflightHeaders = pfHeaders;
  }

  const res = server({ method, headers: { ...headers, origin: pageOrigin } });
  base.sent = true;
  const o = checkOrigin(pageOrigin, include, res.headers);
  if (o) return blocked(o, 'response', originDetail(o, include, res.headers), { preflight: base.preflight, preflightHeaders: base.preflightHeaders, sent: true });

  const names = Object.keys(res.headers).map((k) => k.toLowerCase());
  const expose = list(res.headers['access-control-expose-headers']).map((h) => h.toLowerCase());
  const visible = names.filter((n) => SAFE_RESPONSE_HEADERS.includes(n) || expose.includes(n) || (expose.includes('*') && !include));
  return { ...base, ok: true, visibleHeaders: visible.sort() };
}

function originDetail(reason: 'origin' | 'credentials', include: boolean, h: Headers): string {
  const allow = h['access-control-allow-origin'];
  if (reason === 'origin' && allow === undefined) return "No 'Access-Control-Allow-Origin' header is present on the requested resource.";
  if (reason === 'origin') return `The 'Access-Control-Allow-Origin' header has a value '${allow}' that is not equal to the supplied origin.`;
  if (allow === '*' && include) return "The value of the 'Access-Control-Allow-Origin' header in the response must not be the wildcard '*' when the request's credentials mode is 'include'.";
  return `The value of the 'Access-Control-Allow-Credentials' header in the response is '${h['access-control-allow-credentials'] ?? ''}' which must be 'true' when the request's credentials mode is 'include'.`;
}
