import { useState } from 'react';

interface Route {
  path?: string;
  index?: boolean;
  element: string;
  children?: Route[];
}

const ROUTES: Route[] = [
  {
    path: '/',
    element: 'Root',
    children: [
      { index: true, element: 'Home' },
      {
        path: 'users',
        element: 'UsersLayout',
        children: [
          { index: true, element: 'UsersList' },
          { path: 'new', element: 'NewUser' },
          { path: ':id', element: 'UserPage', children: [{ path: 'edit', element: 'EditUser' }] },
        ],
      },
      { path: 'docs/*', element: 'Docs' },
      { path: '*', element: 'NotFound' },
    ],
  },
];

interface Match {
  route: Route;
  params: Record<string, string>;
}

const split = (p: string) => p.split('/').filter(Boolean);

/** Совпадение ветки: сегменты маршрута «съедают» начало адреса, остаток уходит детям. */
function matchBranch(routes: Route[], segments: string[], params: Record<string, string>): Match[] | null {
  // Ранжирование как в React Router: статика > :param > *
  const score = (r: Route) => (r.path ?? '').split('/').filter(Boolean).reduce((s, seg) => s + (seg === '*' ? 1 : seg.startsWith(':') ? 3 : 10), r.index ? 5 : 0);
  for (const route of [...routes].sort((a, b) => score(b) - score(a))) {
    if (route.index) {
      if (segments.length === 0) return [{ route, params }];
      continue;
    }
    const own = split(route.path ?? '');
    const next = { ...params };
    let i = 0;
    let ok = true;
    for (const seg of own) {
      if (seg === '*') {
        next['*'] = segments.slice(i).join('/');
        i = segments.length;
        break;
      }
      if (i >= segments.length) {
        ok = false;
        break;
      }
      if (seg.startsWith(':')) next[seg.slice(1)] = decodeURIComponent(segments[i]);
      else if (seg !== segments[i]) {
        ok = false;
        break;
      }
      i++;
    }
    if (!ok) continue;
    const rest = segments.slice(i);
    if (route.children) {
      const child = matchBranch(route.children, rest, next);
      if (child) return [{ route, params: next }, ...child];
    }
    if (rest.length === 0) return [{ route, params: next }];
  }
  return null;
}

const PRESETS = ['/', '/users', '/users/new', '/users/42/edit', '/docs/hooks/use-state', '/admin'];

/** Введи адрес — увидишь совпавшую ветку маршрутов, params и вложенные Outlet. */
export function RouteMatcher() {
  const [url, setUrl] = useState('/users/42/edit');
  const pathname = url.split(/[?#]/)[0] || '/';
  const branch = matchBranch(ROUTES, split(pathname), {}) ?? [];
  const inBranch = new Set(branch.map((m) => m.route));
  const params = branch.at(-1)?.params ?? {};

  const renderTree = (routes: Route[], depth: number): React.ReactNode =>
    routes.map((r, n) => (
      <div key={`${depth}-${n}`}>
        <div className={`rm-node ${inBranch.has(r) ? 'hit' : ''}`} style={{ marginLeft: depth * 18 }}>
          <code>{r.index ? '(index)' : r.path}</code> → &lt;{r.element}&gt;
        </div>
        {r.children && renderTree(r.children, depth + 1)}
      </div>
    ));

  // Вложенный вывод: каждый уровень рендерит <Outlet/> = следующий элемент ветки
  const nested = branch.reduceRight<string>(
    (inner, m, i) => {
      const pad = '  '.repeat(i);
      return inner ? `${pad}<${m.route.element}>\n${pad}  <Outlet/> =\n${inner}\n${pad}</${m.route.element}>` : `${pad}<${m.route.element} />`;
    },
    '',
  );

  return (
    <figure className="viz route-matcher">
      <figcaption className="viz-title">Как роутер сопоставляет адрес с маршрутами</figcaption>
      <input className="viz-input" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Адрес" spellCheck={false} />
      <div className="viz-controls rm-presets">
        {PRESETS.map((p) => (
          <button key={p} className={`chip ${p === url ? 'active' : ''}`} onClick={() => setUrl(p)}>
            {p}
          </button>
        ))}
      </div>
      <div className="rm-grid">
        <div>
          <div className="ma-h">конфигурация маршрутов</div>
          {renderTree(ROUTES, 0)}
        </div>
        <div>
          <div className="ma-h">params</div>
          <code className="rm-params">{JSON.stringify(params)}</code>
          <div className="ma-h">что рендерится</div>
          <pre className="sm-pre ok">{nested || 'нет совпадения'}</pre>
        </div>
      </div>
      <div className="viz-note">
        Совпадает не один маршрут, а <strong>ветка</strong> от корня до листа. Каждый родитель рендерит свою разметку и{' '}
        <code>&lt;Outlet/&gt;</code> — место для следующего уровня. При выборе среди соседей побеждает самый конкретный:
        <code> new</code> раньше <code>:id</code>, а <code>*</code> — последним. Порядок в конфиге не важен.
      </div>
    </figure>
  );
}
