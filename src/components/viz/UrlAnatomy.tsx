import { useMemo, useState } from 'react';

const PARTS = [
  { key: 'protocol', label: 'схема', note: 'Протокол. https — HTTP поверх TLS, порт по умолчанию 443.' },
  { key: 'auth', label: 'учётка', note: 'user:pass@ — устаревший способ передать логин. Браузеры его почти не поддерживают, не используй.' },
  { key: 'hostname', label: 'хост', note: 'Имя, которое DNS превращает в IP-адрес.' },
  { key: 'port', label: 'порт', note: 'Пустой, если стандартный (80 для http, 443 для https). Часть origin!' },
  { key: 'pathname', label: 'путь', note: 'Какой ресурс на сервере нужен. В SPA путь разбирает роутер на клиенте.' },
  { key: 'search', label: 'query', note: 'Параметры. Читаются через url.searchParams. Удобное место для состояния фильтров.' },
  { key: 'hash', label: 'hash', note: 'Фрагмент. НЕ уходит на сервер — используется для якорей и hash-роутинга.' },
] as const;

type Key = (typeof PARTS)[number]['key'];

/** Живой разбор URL: вводишь адрес — видишь части, origin и параметры. */
export function UrlAnatomy({ initial = 'https://shop.example:8080/catalog/shoes?size=42&color=red#reviews' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [hover, setHover] = useState<Key | null>(null);

  const parsed = useMemo(() => {
    try {
      const u = new URL(value);
      const auth = u.username ? `${u.username}${u.password ? `:${u.password}` : ''}@` : '';
      const segments: Record<Key, string> = {
        protocol: `${u.protocol}//`,
        auth,
        hostname: u.hostname,
        port: u.port ? `:${u.port}` : '',
        pathname: u.pathname,
        search: u.search,
        hash: u.hash,
      };
      return { u, segments };
    } catch {
      return null;
    }
  }, [value]);

  const note = PARTS.find((p) => p.key === hover)?.note;

  return (
    <figure className="viz url-anatomy">
      <figcaption className="viz-title">Анатомия URL — введи свой адрес</figcaption>
      <input className="viz-input" value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} aria-label="URL для разбора" />
      {parsed ? (
        <>
          <div className="url-parts">
            {PARTS.filter((p) => parsed.segments[p.key]).map((p) => (
              <span
                key={p.key}
                className={`url-part part-${p.key} ${hover === p.key ? 'active' : ''}`}
                onMouseEnter={() => setHover(p.key)}
                onClick={() => setHover(p.key)}
              >
                <span className="url-text">{parsed.segments[p.key]}</span>
                <span className="url-label">{p.label}</span>
              </span>
            ))}
          </div>
          <div className="viz-note">{note ?? <span className="muted">Наведи на часть адреса</span>}</div>
          <dl className="url-facts">
            <dt>origin</dt>
            <dd>
              <code>{parsed.u.origin}</code>
            </dd>
            {[...parsed.u.searchParams].length > 0 && (
              <>
                <dt>searchParams</dt>
                <dd>
                  {[...parsed.u.searchParams].map(([k, v], i) => (
                    <code key={i} className="url-param">
                      {k} = {v}
                    </code>
                  ))}
                </dd>
              </>
            )}
            <dt>уйдёт на сервер</dt>
            <dd>
              <code>
                {parsed.u.pathname}
                {parsed.u.search}
              </code>
            </dd>
          </dl>
        </>
      ) : (
        <div className="viz-note notice-fail">Это не валидный абсолютный URL — new URL() бросит TypeError</div>
      )}
    </figure>
  );
}
