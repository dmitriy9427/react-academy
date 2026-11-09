import { useState } from 'react';
import { corsCheck, type Credentials, type Headers } from './cors';

const PAGE = 'https://shop.example';

const TARGETS = [
  { value: 'https://shop.example/api/orders', label: 'https://shop.example/api/orders — тот же origin' },
  { value: 'https://api.shop.example/orders', label: 'https://api.shop.example/orders — поддомен' },
  { value: 'https://api.other.example/orders', label: 'https://api.other.example/orders — чужой сайт' },
];
const BODIES = [
  { value: '', label: 'без тела' },
  { value: 'application/x-www-form-urlencoded', label: 'форма (urlencoded)' },
  { value: 'text/plain', label: 'text/plain' },
  { value: 'application/json', label: 'JSON' },
];
const ALLOW_ORIGIN = [
  { value: '', label: 'нет заголовка' },
  { value: '*', label: '*' },
  { value: PAGE, label: PAGE },
  { value: 'https://admin.shop.example', label: 'https://admin.shop.example' },
];
const ALLOW_METHODS = ['', 'GET, POST', 'GET, POST, PUT, DELETE', '*'];
const ALLOW_HEADERS = ['', 'content-type', 'content-type, authorization', '*'];

type Step = { dir: 'out' | 'in'; title: string; lines: string[]; tone?: 'fail' | 'ok' | 'muted' };

export function CorsSim({ title }: { title?: string }) {
  const [target, setTarget] = useState(TARGETS[2].value);
  const [method, setMethod] = useState('POST');
  const [body, setBody] = useState('application/json');
  const [auth, setAuth] = useState(false);
  const [custom, setCustom] = useState(false);
  const [credentials, setCredentials] = useState<Credentials>('same-origin');

  const [optStatus, setOptStatus] = useState(204);
  const [allowOrigin, setAllowOrigin] = useState(PAGE);
  const [allowCreds, setAllowCreds] = useState(false);
  const [allowMethods, setAllowMethods] = useState('GET, POST');
  const [allowHeaders, setAllowHeaders] = useState('');
  const [maxAge, setMaxAge] = useState(true);

  const headers: Headers = {};
  if (body && method !== 'GET' && method !== 'HEAD') headers['Content-Type'] = body;
  if (auth) headers['Authorization'] = 'Bearer eyJhbGciOi…';
  if (custom) headers['X-Request-Id'] = '7f3a';

  const corsHeaders = (): Headers => {
    const h: Headers = {};
    if (allowOrigin) h['access-control-allow-origin'] = allowOrigin;
    if (allowCreds) h['access-control-allow-credentials'] = 'true';
    return h;
  };
  const server = ({ method: m }: { method: string }) => {
    if (m === 'OPTIONS') {
      const h = corsHeaders();
      if (allowMethods) h['access-control-allow-methods'] = allowMethods;
      if (allowHeaders) h['access-control-allow-headers'] = allowHeaders;
      if (maxAge) h['access-control-max-age'] = '600';
      return { status: optStatus, headers: h };
    }
    return { status: m === 'POST' ? 201 : 200, headers: { ...corsHeaders(), 'content-type': 'application/json' } };
  };
  const r = corsCheck(PAGE, { url: target, method, headers, credentials }, server);
  const path = new URL(target).pathname;
  const host = new URL(target).host;
  const sendCookie = credentials === 'include' || !r.crossOrigin;

  const steps: Step[] = [];
  if (r.preflight && r.preflightHeaders) {
    steps.push({
      dir: 'out',
      title: 'Preflight — браузер спрашивает разрешения',
      lines: [`OPTIONS ${path} HTTP/1.1`, `Host: ${host}`, ...Object.entries(r.preflightHeaders).map(([k, v]) => `${cap(k)}: ${v}`)],
    });
    const pf = server({ method: 'OPTIONS' });
    steps.push({
      dir: 'in',
      title: 'Ответ на preflight',
      lines: [`HTTP/1.1 ${pf.status} ${STATUS[pf.status]}`, ...Object.entries(pf.headers).map(([k, v]) => `${cap(k)}: ${v}`)],
      tone: r.failedAt === 'preflight' ? 'fail' : 'ok',
    });
  }
  if (r.sent) {
    steps.push({
      dir: 'out',
      title: r.preflight ? 'Настоящий запрос' : r.crossOrigin ? 'Запрос уходит сразу — он «простой»' : 'Запрос к своему origin',
      lines: [
        `${method} ${path} HTTP/1.1`,
        `Host: ${host}`,
        ...(r.crossOrigin ? [`Origin: ${PAGE}`] : []),
        ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`),
        ...(sendCookie ? ['Cookie: session=abc123'] : []),
      ],
    });
    const res = server({ method });
    steps.push({
      dir: 'in',
      title: 'Ответ сервера',
      lines: [`HTTP/1.1 ${res.status} ${STATUS[res.status]}`, ...Object.entries(res.headers).map(([k, v]) => `${cap(k)}: ${v}`)],
      tone: r.failedAt === 'response' ? 'fail' : 'ok',
    });
  } else {
    steps.push({ dir: 'out', title: 'Настоящий запрос не отправлен', lines: [`${method} ${path} — браузер остановился на preflight`], tone: 'muted' });
  }

  const effect = !r.sent
    ? 'Сервер получил только OPTIONS: действие не выполнено.'
    : ['POST', 'PUT', 'DELETE'].includes(method)
      ? `Сервер выполнил ${method}${r.ok ? '' : ', хотя JS ответа не увидит'}.`
      : 'Сервер обработал GET.';

  return (
    <figure className="viz cors-sim">
      <figcaption className="viz-title">{title ?? 'Симулятор CORS: страница https://shop.example делает fetch'}</figcaption>

      <div className="cs-panels">
        <fieldset className="cs-panel">
          <legend>Запрос из JS</legend>
          <label className="nw-field">
            <span>Куда</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {TARGETS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <div className="cs-row">
            <label className="nw-field">
              <span>Метод</span>
              <select value={method} onChange={(e) => setMethod(e.target.value)}>
                {['GET', 'POST', 'PUT', 'DELETE'].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label className="nw-field">
              <span>Тело (Content-Type)</span>
              <select value={body} disabled={method === 'GET'} onChange={(e) => setBody(e.target.value)}>
                {BODIES.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="nw-field">
            <span>credentials (отправлять ли куки)</span>
            <select value={credentials} onChange={(e) => setCredentials(e.target.value as Credentials)}>
              <option value="same-origin">same-origin — по умолчанию</option>
              <option value="include">include — и на чужой origin</option>
              <option value="omit">omit — никогда</option>
            </select>
          </label>
          <label className="nw-check">
            <input type="checkbox" checked={auth} onChange={(e) => setAuth(e.target.checked)} /> заголовок Authorization
          </label>
          <label className="nw-check">
            <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} /> свой заголовок X-Request-Id
          </label>
        </fieldset>

        <fieldset className="cs-panel" disabled={!r.crossOrigin}>
          <legend>Настройки сервера {r.crossOrigin ? '' : '(не важны: тот же origin)'}</legend>
          <label className="nw-field">
            <span>Access-Control-Allow-Origin</span>
            <select value={allowOrigin} onChange={(e) => setAllowOrigin(e.target.value)}>
              {ALLOW_ORIGIN.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <label className="nw-check">
            <input type="checkbox" checked={allowCreds} onChange={(e) => setAllowCreds(e.target.checked)} /> Access-Control-Allow-Credentials: true
          </label>
          <div className="cs-row">
            <label className="nw-field">
              <span>Allow-Methods</span>
              <select value={allowMethods} onChange={(e) => setAllowMethods(e.target.value)}>
                {ALLOW_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m || 'нет'}
                  </option>
                ))}
              </select>
            </label>
            <label className="nw-field">
              <span>Allow-Headers</span>
              <select value={allowHeaders} onChange={(e) => setAllowHeaders(e.target.value)}>
                {ALLOW_HEADERS.map((m) => (
                  <option key={m} value={m}>
                    {m || 'нет'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="nw-field">
            <span>Статус ответа на OPTIONS</span>
            <select value={optStatus} onChange={(e) => setOptStatus(Number(e.target.value))}>
              <option value={204}>204 — обработчик OPTIONS есть</option>
              <option value={405}>405 — роутер не знает OPTIONS</option>
              <option value={401}>401 — OPTIONS прошёл через проверку токена</option>
            </select>
          </label>
          <label className="nw-check">
            <input type="checkbox" checked={maxAge} onChange={(e) => setMaxAge(e.target.checked)} /> Access-Control-Max-Age: 600
          </label>
        </fieldset>
      </div>

      <ol className="cs-steps">
        {steps.map((s, i) => (
          <li key={i} className={`cs-step cs-${s.dir} ${s.tone ? 'cs-' + s.tone : ''}`}>
            <span className="cs-arrow" aria-hidden>
              {s.dir === 'out' ? 'браузер → сервер' : 'сервер → браузер'}
            </span>
            <b>{s.title}</b>
            <pre>{s.lines.join('\n')}</pre>
          </li>
        ))}
      </ol>

      <div className={`cs-verdict ${r.ok ? 'cs-ok' : 'cs-fail'}`}>
        <div>
          <span className="cs-k">JS получит</span>
          <b>{r.ok ? `Response, status ${server({ method }).status}` : 'TypeError: Failed to fetch'}</b>
        </div>
        <div>
          <span className="cs-k">Сервер</span>
          <span>{effect}</span>
        </div>
        <div>
          <span className="cs-k">Куки</span>
          <span>
            {!sendCookie
              ? 'не отправлены: для чужого origin нужен credentials: include'
              : r.sent
                ? r.preflight
                  ? 'ушли с настоящим запросом (в preflight кук нет никогда)'
                  : 'ушли с запросом'
                : 'не ушли: настоящий запрос не отправлен, а preflight идёт без кук'}
          </span>
        </div>
        {r.ok && r.crossOrigin && (
          <div>
            <span className="cs-k">JS видит заголовки</span>
            <code>{r.visibleHeaders.join(', ') || '—'}</code>
          </div>
        )}
        {r.preflight && maxAge && r.ok && (
          <div>
            <span className="cs-k">Кэш preflight</span>
            <span>10 минут такие же запросы пойдут без OPTIONS</span>
          </div>
        )}
      </div>
      {r.console && (
        <pre className="cs-console" role="status">
          <span aria-hidden>✖ </span>
          {r.console}
        </pre>
      )}
      <p className="viz-note">
        {r.crossOrigin
          ? 'Меняй запрос слева и заголовки сервера справа. Красная строка — то, что увидишь в консоли Chrome. Во вкладке Network ответ при этом виден целиком: браузер прячет его только от JS.'
          : 'Запрос к своему origin: CORS не участвует, заголовки сервера ни на что не влияют.'}
      </p>
    </figure>
  );
}

const STATUS: Record<number, string> = { 200: 'OK', 201: 'Created', 204: 'No Content', 401: 'Unauthorized', 405: 'Method Not Allowed' };
const cap = (k: string) => k.replace(/(^|-)([a-z])/g, (_, d, c) => d + c.toUpperCase());
