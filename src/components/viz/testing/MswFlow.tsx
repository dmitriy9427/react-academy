import { useState } from 'react';

interface Handler {
  id: string;
  route: string;
  result: string;
  runtime?: boolean;
  status: 'ok' | 'fail' | 'slow' | 'net';
}

interface Scenario {
  label: string;
  code: string;
  handlers: Handler[];
  request: string;
  /** id сработавшего обработчика или null — не нашёлся. */
  match: string | null;
  outcome: string;
  note: string;
}

const BASE: Handler[] = [
  { id: 'user', route: 'GET /api/user/:id', result: "HttpResponse.json({ id, name: 'Ann' })", status: 'ok' },
  { id: 'posts', route: 'GET /api/posts', result: 'HttpResponse.json([])', status: 'ok' },
];

const SCENARIOS: Scenario[] = [
  {
    label: 'Обычный запрос',
    code: "render(<Profile id=\"7\" />);\nexpect(await screen.findByText('Ann')).toBeInTheDocument();",
    handlers: BASE,
    request: 'GET /api/user/7',
    match: 'user',
    outcome: "200 { id: '7', name: 'Ann' }",
    note: 'Компонент вызывает настоящий fetch. MSW перехватывает запрос на уровне сети (в Node — патчит http/fetch через interceptors, в браузере — Service Worker) и ищет первый подходящий обработчик.',
  },
  {
    label: 'server.use: ошибка 500',
    code: "server.use(\n  http.get('/api/user/:id', () => new HttpResponse(null, { status: 500 })),\n);",
    handlers: [{ id: 'err', route: 'GET /api/user/:id', result: 'HttpResponse(null, { status: 500 })', runtime: true, status: 'fail' }, ...BASE],
    request: 'GET /api/user/7',
    match: 'err',
    outcome: '500 Internal Server Error',
    note: 'server.use добавляет обработчики В НАЧАЛО списка: они перекрывают базовые только в этом тесте. Так проверяют ветку ошибки без отдельного мок-слоя.',
  },
  {
    label: 'задержка',
    code: "server.use(\n  http.get('/api/user/:id', async () => {\n    await delay(300);\n    return HttpResponse.json({ name: 'Ann' });\n  }),\n);",
    handlers: [{ id: 'slow', route: 'GET /api/user/:id', result: 'await delay(300) → json', runtime: true, status: 'slow' }, ...BASE],
    request: 'GET /api/user/7',
    match: 'slow',
    outcome: '200 через 300 мс — сначала видно «Загрузка…»',
    note: 'Задержка позволяет проверить состояние загрузки: getByText(/загрузка/i) сразу после render, потом findByText(Ann).',
  },
  {
    label: 'сетевая ошибка',
    code: "server.use(\n  http.get('/api/user/:id', () => HttpResponse.error()),\n);",
    handlers: [{ id: 'net', route: 'GET /api/user/:id', result: 'HttpResponse.error()', runtime: true, status: 'net' }, ...BASE],
    request: 'GET /api/user/7',
    match: 'net',
    outcome: 'fetch отклонён: TypeError: Failed to fetch',
    note: 'Не путай: статус 500 — это успешный fetch с response.ok === false. Сетевая ошибка — отклонённый промис fetch. Это две разные ветки кода.',
  },
  {
    label: 'нет обработчика',
    code: "// setupServer(...handlers)\n// server.listen({ onUnhandledRequest: 'error' })\nfetch('/api/orders')",
    handlers: BASE,
    request: 'GET /api/orders',
    match: null,
    outcome: "Ошибка: [MSW] Cannot bypass a request when using the 'error' strategy",
    note: "onUnhandledRequest: 'error' в тестах — обязательно: забытый обработчик сразу виден, а не превращается в настоящий запрос в сеть или в зависший тест.",
  },
  {
    label: 'afterEach: resetHandlers',
    code: 'afterEach(() => server.resetHandlers());',
    handlers: BASE,
    request: 'GET /api/user/7',
    match: 'user',
    outcome: "200 { name: 'Ann' } — снова базовый",
    note: 'resetHandlers удаляет всё, что добавил server.use. Без него ошибка 500 из одного теста «протечёт» в следующий — классический источник тестов, которые падают только в определённом порядке.',
  },
];

/** Путь запроса через MSW: код → перехватчик → список обработчиков (runtime сверху) → ответ. */
export function MswFlow() {
  const [i, setI] = useState(0);
  const s = SCENARIOS[i];

  return (
    <figure className="viz msw-flow">
      <figcaption className="viz-title">Mock Service Worker: где перехватывается запрос</figcaption>
      <div className="viz-controls msw-tabs">
        {SCENARIOS.map((x, n) => (
          <button key={x.label} className={`chip ${n === i ? 'active' : ''}`} onClick={() => setI(n)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="msw-stage">
        <div className="msw-col">
          <div className="ma-h">тест / приложение</div>
          <pre className="msw-code">{s.code}</pre>
          <div className="msw-req">
            <code>fetch → {s.request}</code>
          </div>
        </div>
        <div className="msw-arrow">→</div>
        <div className="msw-col">
          <div className="ma-h">перехватчик → обработчики по порядку</div>
          <ol className="msw-handlers">
            {s.handlers.map((h) => (
              <li key={h.id} className={`msw-h ${h.runtime ? 'runtime' : ''} ${s.match === h.id ? `match ${h.status}` : ''}`}>
                <code>{h.route}</code>
                <span className="small muted">{h.result}</span>
                {h.runtime && <span className="msw-tag">server.use</span>}
              </li>
            ))}
            {s.match === null && <li className="msw-h nomatch">ни один не подошёл</li>}
          </ol>
        </div>
        <div className="msw-arrow">→</div>
        <div className="msw-col">
          <div className="ma-h">ответ</div>
          <div className={`msw-out ${s.match === null || s.match === 'err' || s.match === 'net' ? 'fail' : 'ok'}`}>{s.outcome}</div>
        </div>
      </div>
      <div className="viz-note">{s.note}</div>
    </figure>
  );
}
