import { useMemo, useState } from 'react';
import { createJar, siteOf, SKIP_TEXT, why, type Cookie, type CookieRequest } from './cookies';

const ORIGIN = 'https://bank.example/';
const PRESET = [
  'session=a1; Path=/; HttpOnly; Secure; SameSite=Lax',
  'csrf_guard=s9; Path=/; Secure; SameSite=Strict',
  'theme=dark; Path=/',
  'chat_widget=w7; Path=/; Secure; SameSite=None',
  'admin_tab=3; Path=/admin; Secure; SameSite=Lax',
  'promo=spring; Domain=bank.example; Path=/; Max-Age=86400',
];

const FROM = [
  { value: 'https://bank.example/', label: 'https://bank.example — сам банк' },
  { value: 'https://app.bank.example/', label: 'https://app.bank.example — поддомен, тот же сайт' },
  { value: 'https://evil.example/', label: 'https://evil.example — чужой сайт' },
];
const ACTIONS = [
  { value: 'link', label: 'переход по ссылке (GET, вкладка)', kind: 'navigation', method: 'GET' },
  { value: 'form', label: 'отправка формы методом POST', kind: 'navigation', method: 'POST' },
  { value: 'fetch', label: 'fetch(…, { credentials: "include" })', kind: 'subresource', method: 'GET' },
  { value: 'img', label: '<img> или <iframe> с адресом банка', kind: 'subresource', method: 'GET' },
  { value: 'script', label: 'document.cookie на странице банка', kind: 'subresource', method: 'GET' },
] as const;
const TO = ['https://bank.example/', 'https://bank.example/admin/users', 'http://bank.example/', 'https://api.bank.example/'];
const TIMES = [
  { value: 0, label: 'сразу' },
  { value: 2 * 3600, label: 'через 2 часа' },
  { value: 2 * 86400, label: 'через 2 дня' },
];

function attrs(c: Cookie) {
  const out: string[] = [];
  out.push(c.hostOnly ? `хост ${c.domain}` : `Domain=${c.domain}`);
  out.push(`Path=${c.path}`);
  out.push(c.expires === null ? 'сессионная' : `живёт ${Math.round(c.expires / 3600)} ч`);
  if (c.secure) out.push('Secure');
  if (c.httpOnly) out.push('HttpOnly');
  out.push(c.sameSite ? `SameSite=${c.sameSite}` : 'SameSite не указан → Lax');
  return out;
}

export function CookieJar({ title }: { title?: string }) {
  const [extra, setExtra] = useState<string[]>([]);
  const [draft, setDraft] = useState('lang=ru; Path=/; SameSite=Strict');
  const [from, setFrom] = useState(FROM[2].value);
  const [action, setAction] = useState<(typeof ACTIONS)[number]['value']>('link');
  const [to, setTo] = useState(TO[0]);
  const [now, setNow] = useState(0);

  const { jar, errors } = useMemo(() => {
    const j = createJar();
    const errs: string[] = [];
    for (const h of [...PRESET, ...extra]) {
      const r = j.set(h, ORIGIN, 0);
      if (!r.ok) errs.push(`${h.split(';')[0]}: ${r.error}`);
    }
    return { jar: j, errors: errs };
  }, [extra]);

  const a = ACTIONS.find((x) => x.value === action)!;
  const script = action === 'script';
  const req: CookieRequest = { url: to, from: script ? to : from, kind: a.kind, method: a.method, now, script };
  const sent = jar.sent(req);
  const crossSite = siteOf(req.from) !== siteOf(req.url);

  return (
    <figure className="viz cookie-jar">
      <figcaption className="viz-title">{title ?? 'Банка кук: какие куки bank.example уйдут с запросом'}</figcaption>

      <div className="cs-panels">
        <fieldset className="cs-panel">
          <legend>Запрос</legend>
          <label className="nw-field">
            <span>Где пользователь сейчас</span>
            <select value={from} disabled={script} onChange={(e) => setFrom(e.target.value)}>
              {FROM.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="nw-field">
            <span>Что происходит</span>
            <select value={action} onChange={(e) => setAction(e.target.value as typeof action)}>
              {ACTIONS.map((x) => (
                <option key={x.value} value={x.value}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="nw-field">
            <span>Адрес запроса</span>
            <select value={to} onChange={(e) => setTo(e.target.value)}>
              {TO.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="nw-presets" role="group" aria-label="Сколько прошло времени">
            {TIMES.map((t) => (
              <button key={t.value} type="button" className={`chip ${t.value === now ? 'active' : ''}`} onClick={() => setNow(t.value)}>
                {t.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="cs-panel">
          <legend>Добавить куку от https://bank.example/</legend>
          <label className="nw-field">
            <span>Set-Cookie:</span>
            <input className="cj-input" value={draft} spellCheck={false} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <div className="cj-buttons">
            <button type="button" className="chip" onClick={() => draft.trim() && setExtra([...extra, draft.trim()])}>
              Добавить
            </button>
            {extra.length > 0 && (
              <button type="button" className="chip" onClick={() => setExtra([])}>
                Убрать добавленные
              </button>
            )}
          </div>
          {errors.map((e) => (
            <p key={e} className="cj-error">
              Отброшена: {e}
            </p>
          ))}
          <p className="cj-hint">
            Попробуй: <code>x=1; SameSite=None</code>, <code>x=1; Domain=evil.example</code>, <code>theme=light; Max-Age=0</code>.
          </p>
        </fieldset>
      </div>

      <p className="cj-context">
        {script ? 'Скрипт на странице банка читает document.cookie: запрос не уходит, SameSite не важен.' : crossSite ? 'Запрос межсайтовый: сайт страницы и сайт адреса разные — решает SameSite.' : 'Запрос с того же сайта (схема + eTLD+1 совпадают) — SameSite не мешает.'}
      </p>

      <ul className="cj-list">
        {jar.all().map((c) => {
          const reason = why(c, req);
          return (
            <li key={c.name + c.path + c.domain} className={reason ? 'cj-skip' : 'cj-sent'}>
              <span className="cj-mark" aria-hidden>
                {reason ? '✗' : '✓'}
              </span>
              <code className="cj-name">
                {c.name}={c.value}
              </code>
              <span className="cj-attrs">{attrs(c).join(' · ')}</span>
              <span className="cj-why">{reason ? SKIP_TEXT[reason] : script ? 'видна в document.cookie' : 'уйдёт'}</span>
            </li>
          );
        })}
      </ul>
      <pre className="cs-console cj-header">{script ? `document.cookie → "${sent.map((c) => `${c.name}=${c.value}`).join('; ')}"` : `Cookie: ${sent.map((c) => `${c.name}=${c.value}`).join('; ') || '(заголовка нет)'}`}</pre>
      <p className="viz-note">
        Все куки поставил https://bank.example/ в момент «сразу». Срок жизни promo — сутки (Max-Age=86400). Кука без SameSite считается Lax, как в Chrome; Firefox и Safari по умолчанию так не делают.
      </p>
    </figure>
  );
}
