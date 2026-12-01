import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Chips, GraphSvg, Legend, type NodeView, type Pos } from '../modgraph/ModuleGraphViz';
import { g } from '../modgraph/modgraph';
import {
  ACME,
  ACME_GLOBAL,
  CACHE_PACKAGES,
  DEBUG_REGISTRY,
  DIAMOND,
  INSTALL_REGISTRY,
  PEER_REGISTRY,
  affected,
  checkPeers,
  install,
  installSteps,
  maxSatisfying,
  parseRange,
  pnpmLayout,
  runTasks,
  satisfies,
  topoWaves,
  type Registry,
  type TaskResult,
  type Tree,
  type WordBounds,
} from './deptree';

/* ---------------- общее: папки на диске ---------------- */

type DiskLine = { text: string; path?: string; cls?: string; note?: string };

/** Дерево «путь → версия» в виде папок: project/ → node_modules/ → пакеты, вложенные — под родителем */
function diskLines(tree: Tree, hot?: string): DiskLine[] {
  const out: DiskLine[] = [{ text: 'project/' }];
  const walk = (dir: string, prefix: string) => {
    const base = (dir ? dir + '/' : '') + 'node_modules/';
    const kids = Object.keys(tree)
      .filter((p) => p.startsWith(base) && !p.slice(base.length).includes('/node_modules/'))
      .sort();
    if (!kids.length) return;
    out.push({ text: `${prefix}└─ node_modules/`, cls: 'dt-dir' });
    const inner = prefix + '   ';
    kids.forEach((p, i) => {
      const last = i === kids.length - 1;
      out.push({ text: `${inner}${last ? '└─' : '├─'} ${p.slice(base.length)}@${tree[p]}`, path: p, cls: p === hot ? 'dt-hot' : undefined });
      walk(p, inner + (last ? '   ' : '│  '));
    });
  };
  walk('', '');
  return out;
}

function Disk({ lines, label, empty }: { lines: DiskLine[]; label: string; empty?: string }) {
  return (
    <pre className="dt-disk" tabIndex={0} aria-label={label}>
      {lines.length <= 1 && empty ? (
        <span className="dt-dim">{empty}</span>
      ) : (
        lines.map((l, i) => (
          <span key={i} className={l.cls}>
            {l.text}
            {l.note && <span className="dt-note"> {l.note}</span>}
            {'\n'}
          </span>
        ))
      )}
    </pre>
  );
}

const pkgOf = (path: string) => (path === '' ? 'проект' : path.split('node_modules/').filter(Boolean).map((s) => s.replace(/\/$/, '')).join(' → '));

function StepButtons({ cur, last, setCur, nextLabel }: { cur: number; last: number; setCur: (n: number) => void; nextLabel: string }) {
  return (
    <div className="term-controls">
      <button className="btn" onClick={() => setCur(Math.max(0, cur - 1))} disabled={cur === 0} aria-label="Предыдущий шаг">
        ◀
      </button>
      {cur < last ? (
        <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
          ▶ {nextLabel}
        </button>
      ) : (
        <button className="btn btn-primary" onClick={() => setCur(0)}>
          ↺ Сначала
        </button>
      )}
      <span className="term-progress" aria-live="polite">
        шаг {cur} из {last}
      </span>
    </div>
  );
}

/* ---------------- semver: диапазон → границы → версия ---------------- */

const SEMVER_PRESETS = ['^2.4.7', '~2.4.7', '2.x', '>=2.0.0 <3.0.0', '^1.0.0 || ^2.0.0', '^0.2.3', '^0.0.3', '^18', '2.4.7'];
const SEMVER_VERSIONS = ['0.0.3', '0.0.4', '0.2.3', '0.2.5', '0.3.0', '1.5.0', '2.0.0', '2.4.6', '2.4.7', '2.4.9', '2.5.0', '2.9.0', '2.9.9', '3.0.0', '18.0.0', '18.3.1', '19.0.0'];

const boundsText = (b: WordBounds) => {
  const lo = b.lo ? `${b.loInc ? '≥' : '>'} ${b.lo}` : '';
  const hi = b.hi ? `${b.hiInc ? '≤' : '<'} ${b.hi}` : '';
  if (b.lo && b.hi && b.lo === b.hi) return `= ${b.lo}`;
  return [lo, hi].filter(Boolean).join(' и ') || 'любая';
};

function SemverMode() {
  const [range, setRange] = useState('^0.2.3');
  let parsed: WordBounds[][] | null = null;
  let error = '';
  try {
    parsed = parseRange(range);
  } catch (e) {
    error = (e as Error).message;
  }
  const best = parsed ? maxSatisfying(SEMVER_VERSIONS, range) : null;
  return (
    <>
      <div className="mg-chips" role="group" aria-label="Диапазоны из урока">
        <span className="mg-chips-label">из урока:</span>
        {SEMVER_PRESETS.map((r) => (
          <button key={r} type="button" className={`chip ${r === range ? 'active' : ''}`} aria-pressed={r === range} onClick={() => setRange(r)}>
            <code>{r}</code>
          </button>
        ))}
      </div>
      <label className="dt-range">
        <span>"lib":</span>
        <input value={range} onChange={(e) => setRange(e.target.value)} spellCheck={false} aria-label="Диапазон версий" />
      </label>
      {error ? (
        <p className="mg-verdict mg-bad">{error} — такую запись менеджер не примет.</p>
      ) : (
        <table className="mg-table dt-bounds">
          <thead>
            <tr>
              <th>часть</th>
              <th>подходит, если версия</th>
              <th>почему такая граница</th>
            </tr>
          </thead>
          <tbody>
            {parsed!.map((alt, i) =>
              alt.map((b, j) => (
                <tr key={`${i}-${j}`}>
                  <td>
                    {j === 0 && parsed!.length > 1 && <span className="dt-dim">{i === 0 ? '' : '|| '}</span>}
                    {j > 0 && <span className="dt-dim">и </span>}
                    <code>{b.word}</code>
                  </td>
                  <td>
                    <code>{boundsText(b)}</code>
                  </td>
                  <td>{b.how}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      )}
      <div className="dt-versions" aria-label="Версии в реестре">
        {SEMVER_VERSIONS.map((v) => {
          const ok = !error && satisfies(v, range);
          return (
            <span key={v} className={`dt-ver ${ok ? 'dt-ver-ok' : ''} ${v === best ? 'dt-ver-best' : ''}`} title={ok ? 'подходит' : 'не подходит'}>
              {v === best && '★ '}
              {v}
            </span>
          );
        })}
      </div>
      <p className="viz-note">
        {error
          ? 'Исправьте запись или выберите диапазон из урока.'
          : best
            ? `Из ${SEMVER_VERSIONS.length} версий реестра подходят зелёные; npm возьмёт наивысшую — ${best}.`
            : 'Ни одна версия реестра не подходит — npm остановится с ошибкой «No matching version».'}{' '}
        Впишите свой диапазон в поле: таблица и подсветка пересчитаются по правилам задачи satisfies.
      </p>
    </>
  );
}

/* ---------------- install: мини-npm по шагам ---------------- */

const INSTALL_PRESETS: [string, string, Record<string, string>][] = [
  ['shared', 'общий c: a + d', { a: '^1.0.0', d: '^1.0.0' }],
  ['conflict', 'конфликт: a + b', { a: '^1.0.0', b: '^1.0.0' }],
  ['root', 'корень у проекта: a + c@^2', { a: '^1.0.0', c: '^2.0.0' }],
];
const ACTION: Record<string, string> = { hoist: 'не нашли — поднимаем в корень', reuse: 'нашли подходящую — переиспользуем', nest: 'нашли, но не подходит — вкладываем свою копию' };

function RegistryTable({ registry }: { registry: Registry }) {
  return (
    <details className="mg-details">
      <summary>Реестр (как в тестах задачи)</summary>
      <table className="mg-table">
        <tbody>
          {Object.entries(registry).map(([name, vs]) => (
            <tr key={name}>
              <td>
                <b>{name}</b>
              </td>
              <td>
                {Object.entries(vs).map(([v, m]) => (
                  <span key={v} className="dt-reg">
                    <code>{v}</code>
                    {m.dependencies && Object.keys(m.dependencies).length > 0 && <span className="dt-dim"> → {Object.entries(m.dependencies).map(([d, r]) => `${d}@${r}`).join(', ')}</span>}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function InstallMode() {
  const [preset, setPreset] = useState('conflict');
  const deps = INSTALL_PRESETS.find((p) => p[0] === preset)![2];
  const steps = useMemo(() => installSteps(INSTALL_REGISTRY, deps), [deps]);
  const [cur, setCur] = useState(0);
  const last = steps.length;
  const s = cur > 0 ? steps[cur - 1] : undefined;
  const tree = s?.tree ?? {};
  const queue = s ? s.queue : Object.entries(deps).map(([name, range]) => ({ from: '', name, range }));

  return (
    <>
      <Chips
        label="package.json проекта"
        value={preset}
        options={INSTALL_PRESETS.map(([k, t]) => [k, t])}
        onChange={(v) => {
          setPreset(v);
          setCur(0);
        }}
      />
      <StepButtons cur={cur} last={last} setCur={setCur} nextLabel={cur < last ? `${steps[cur].name}@${steps[cur].range} для ${pkgOf(steps[cur].from)}` : ''} />
      <div className="dt-cols">
        <div>
          <div className="dt-col-title">Очередь запросов</div>
          {queue.length ? (
            <ol className="dt-queue">
              {queue.map((q, i) => (
                <li key={i}>
                  <code>
                    {q.name}@{q.range}
                  </code>{' '}
                  <span className="dt-dim">для {pkgOf(q.from)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="dt-queue dt-dim">пусто — установка закончена</p>
          )}
          {s && (
            <div className="dt-trace">
              <div className="dt-col-title">
                Шаг {cur}: {s.name}@{s.range} → версия {s.version}
              </div>
              {s.looked.map((p) => (
                <div key={p} className={p === s.found ? (s.action === 'reuse' ? 'dt-ok' : 'dt-bad') : 'dt-dim'}>
                  ищем <code>{p}</code> — {p === s.found ? `есть ${s.name}@${tree[p] ?? steps[cur - 2]?.tree[p]}` : 'нет'}
                </div>
              ))}
              <div className="dt-decision">
                {ACTION[s.action]}
                {s.path && (
                  <>
                    : <code>{s.path}</code>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
        <div>
          <div className="dt-col-title">Диск</div>
          <Disk lines={diskLines(tree, s?.path)} label="Папки node_modules после шага" empty="node_modules ещё нет" />
        </div>
      </div>
      <p className="viz-note">
        {cur === 0
          ? 'В очереди — прямые зависимости проекта. Каждый шаг: выбрать наивысшую подходящую версию, посмотреть, что увидит просящий (поиск вверх по папкам), и решить, куда класть.'
          : cur === last
            ? `Итог — ${Object.keys(tree).length} папки. ${steps.some((x) => x.action === 'nest') ? 'Вложенная копия появилась там, где поднятая версия не подошла.' : 'Вложенных копий нет: всем хватило поднятых.'}`
            : 'Пакет, который положили, добавляет свои зависимости в конец очереди: обход идёт вширь, поэтому прямые зависимости проекта занимают корень первыми.'}
      </p>
      <RegistryTable registry={INSTALL_REGISTRY} />
    </>
  );
}

/* ---------------- npm против pnpm ---------------- */

const PNPM_PRESETS: [string, string, Record<string, string>][] = [
  ['only', 'только debug', { debug: '^4.3.0' }],
  ['both', 'debug + ms@^2.0.0', { debug: '^4.3.0', ms: '^2.0.0' }],
  ['exact', 'debug + ms@2.0.0', { debug: '^4.3.0', ms: '2.0.0' }],
];

function pnpmLines(registry: Registry, deps: Record<string, string>): DiskLine[] {
  const { root, entries } = pnpmLayout(registry, deps);
  const lines: DiskLine[] = [{ text: 'project/' }, { text: '└─ node_modules/', cls: 'dt-dir' }];
  for (const [n, id] of Object.entries(root)) lines.push({ text: `   ├─ ${n} → .pnpm/${id}/node_modules/${n}`, cls: 'dt-link', note: '← объявлен в package.json' });
  lines.push({ text: '   └─ .pnpm/', cls: 'dt-dir' });
  entries.forEach((e, i) => {
    const last = i === entries.length - 1;
    const pre = `      ${last ? ' ' : '│'}  `;
    lines.push({ text: `      ${last ? '└─' : '├─'} ${e.id}/node_modules/`, cls: 'dt-dir' });
    const links = Object.entries(e.links);
    lines.push({ text: `${pre}${links.length ? '├─' : '└─'} ${e.name}/`, note: '← файлы (ссылки на хранилище)' });
    links.forEach(([d, id], j) => lines.push({ text: `${pre}${j === links.length - 1 ? '└─' : '├─'} ${d} → ../../${id}/node_modules/${d}`, cls: 'dt-link' }));
  });
  return lines;
}

function RequireRow({ who, ok, text }: { who: string; ok: boolean; text: string }) {
  return (
    <div className={`dt-req ${ok ? 'dt-ok' : 'dt-bad'}`}>
      <code>{who}</code> {ok ? '→' : '✗'} {text}
    </div>
  );
}

function PnpmMode() {
  const [preset, setPreset] = useState('only');
  const deps = PNPM_PRESETS.find((p) => p[0] === preset)![2];
  const tree = install(DEBUG_REGISTRY, deps);
  const { root, entries } = pnpmLayout(DEBUG_REGISTRY, deps);
  const debugMs = entries.find((e) => e.name === 'debug')!.links.ms;
  const npmDebugMs = tree['node_modules/debug/node_modules/ms'] ?? tree['node_modules/ms'];
  return (
    <>
      <Chips label="package.json проекта" value={preset} options={PNPM_PRESETS.map(([k, t]) => [k, t])} onChange={setPreset} />
      <div className="dt-cols dt-stack">
        <div>
          <div className="dt-col-title">npm: плоско, с поднятием</div>
          <Disk lines={diskLines(tree)} label="node_modules после npm install" />
          <RequireRow who="require('ms') в src/index.js" ok={'node_modules/ms' in tree} text={'node_modules/ms' in tree ? `ms@${tree['node_modules/ms']}${deps.ms ? '' : ' — phantom: не объявлен, но найден'}` : "Cannot find module 'ms'"} />
          <RequireRow who="require('ms') внутри debug" ok text={`ms@${npmDebugMs}`} />
        </div>
        <div>
          <div className="dt-col-title">pnpm: хранилище и ссылки</div>
          <Disk lines={pnpmLines(DEBUG_REGISTRY, deps)} label="node_modules после pnpm install" />
          <RequireRow who="require('ms') в src/index.js" ok={'ms' in root} text={'ms' in root ? root.ms : "Cannot find module 'ms' — не объявлен"} />
          <RequireRow who="require('ms') внутри debug" ok text={debugMs} />
        </div>
      </div>
      <p className="viz-note">
        {preset === 'only'
          ? 'Проект объявил только debug. npm поднял ms в корень, и ваш код его «видит» — это phantom-зависимость. pnpm кладёт в корень только объявленное: тот же require падает сразу, у вас на машине.'
          : preset === 'both'
            ? 'Обоим нужна ms 2.1.3: у npm — одна поднятая папка, у pnpm — одна запись в .pnpm и две ссылки на неё.'
            : 'Проект требует ровно ms 2.0.0, debug — ^2.1.3. npm отдал корень проекту и вложил 2.1.3 внутрь debug; у pnpm две записи в .pnpm, и каждая ссылка ведёт на свою версию.'}
      </p>
      <Legend items={[['dt-key-link', '→ символическая ссылка'], ['dt-key-dir', 'папка']]} />
    </>
  );
}

/* ---------------- peerDependencies ---------------- */

type Opt = 'none' | string;

function PeersMode() {
  const [react, setReact] = useState<Opt>('17.0.2');
  const [dom, setDom] = useState<Opt>('18.2.0');
  const [kit, setKit] = useState(false);
  const tree: Tree = {};
  if (react !== 'none') tree['node_modules/react'] = react;
  if (dom !== 'none') tree['node_modules/react-dom'] = dom;
  if (kit) tree['node_modules/ui-kit'] = '1.0.0';
  const problems = checkPeers(PEER_REGISTRY, tree);
  const conflict = problems.find((p) => p.includes('but found'));
  const missing = problems.filter((p) => p.includes('not installed'));

  const peerRows: ReactNode[] = [];
  for (const path of Object.keys(tree).sort()) {
    const name = path.slice('node_modules/'.length);
    const meta = PEER_REGISTRY[name][tree[path]];
    for (const [peer, range] of Object.entries(meta.peerDependencies ?? {})) {
      const have = tree[`node_modules/${peer}`];
      const optional = meta.peerDependenciesMeta?.[peer]?.optional;
      const ok = have ? satisfies(have, range) : !!optional;
      peerRows.push(
        <div key={path + peer} className={`dt-req ${ok ? 'dt-ok' : 'dt-bad'}`}>
          <code>
            {name}@{tree[path]}
          </code>{' '}
          ждёт <code>{peer}@{range}</code>
          {optional && <span className="dt-dim"> (optional)</span>} → {have ? `рядом ${peer}@${have} ${ok ? '✓' : '✗'}` : optional ? 'нет, можно' : 'нет ✗'}
        </div>,
      );
    }
  }

  let term: string;
  if (conflict) {
    const m = /^(\S+)@(\S+) requires peer (\S+)@(.+), but found (\S+)$/.exec(conflict)!;
    term = [
      'npm error code ERESOLVE',
      'npm error ERESOLVE unable to resolve dependency tree',
      `npm error Found: ${m[5]}`,
      'npm error Could not resolve dependency:',
      `npm error peer ${m[3]}@"${m[4]}" from ${m[1]}@${m[2]}`,
    ].join('\n');
  } else if (missing.length) {
    const want = /requires peer (\S+)@(.+), but/.exec(missing[0])!;
    const v = maxSatisfying(Object.keys(PEER_REGISTRY[want[1]]), want[2]);
    term = `# npm 7+ доставит peer сам: ${want[1]}@${v}\nadded ${Object.keys(tree).length + 1} packages`;
  } else term = `added ${Object.keys(tree).length} packages`;

  const verOpts = (vs: string[]): [Opt, string][] => [...vs.map((v): [Opt, string] => [v, v]), ['none', 'нет']];
  return (
    <>
      <Chips label="react" value={react} options={verOpts(Object.keys(PEER_REGISTRY.react))} onChange={setReact} />
      <Chips label="react-dom" value={dom} options={verOpts(Object.keys(PEER_REGISTRY['react-dom']))} onChange={setDom} />
      <Chips label="ui-kit (peer react, optional react-dom)" value={kit ? 'on' : 'off'} options={[['on', 'есть'], ['off', 'нет']]} onChange={(v) => setKit(v === 'on')} />
      <div className="dt-peers">{peerRows.length ? peerRows : <span className="dt-dim">ни у кого нет peerDependencies</span>}</div>
      <div className="dt-col-title">checkPeers(registry, tree)</div>
      <pre className="dt-disk dt-wrap">{problems.length ? problems.map((p) => `'${p}'`).join(',\n') : '[]'}</pre>
      <div className="term-window mg-term">
        <div className="term-body" tabIndex={0} aria-label="Вывод npm install">
          <div className="term-cmd">$ npm install</div>
          <div className={`term-out ${conflict ? 'dt-term-bad' : ''}`}>{term}</div>
        </div>
      </div>
      <p className="viz-note">
        {conflict
          ? 'Found — что уже лежит в дереве, Could not resolve — кто и чего требует. Лечится согласованием версий, а не --legacy-peer-deps.'
          : missing.length
            ? 'Peer не установлен: старый npm 6 только предупредил бы, npm 7+ ставит подходящую версию сам, если она ни с кем не конфликтует.'
            : 'Все peer-ы на месте и подходят. Переключите версии: react 17 с react-dom 18.2.0 — пример ERESOLVE из урока.'}
      </p>
    </>
  );
}

/* ---------------- монорепо: волны сборки ---------------- */

const DIAMOND_POS: Pos = { app: [1, 0], a: [0, 1], b: [2, 1], core: [1, 2], solo: [2, 0] };

function WavesMode() {
  const [cycle, setCycle] = useState(false);
  const pkgs = cycle ? DIAMOND.map((p) => (p.name === 'core' ? { ...p, deps: ['app'] } : p)) : DIAMOND;
  const r = topoWaves(pkgs);
  const [cur, setCur] = useState(0);
  const last = r.waves.length + (r.cycle ? 1 : 0);
  const shownWaves = r.waves.slice(0, Math.min(cur, r.waves.length));
  const done = new Set(shownWaves.flat());
  const curWave = cur > 0 && cur <= r.waves.length ? r.waves[cur - 1] : [];
  const showCycle = r.cycle && cur === last;
  const inCycle = new Set(showCycle ? r.cycle!.split(' -> ') : []);

  const views: Record<string, NodeView> = {};
  for (const p of pkgs) {
    const w = r.waves.findIndex((wv) => wv.includes(p.name));
    views[p.name] = {
      cls: inCycle.has(p.name) ? 'mg-dead' : curWave.includes(p.name) ? 'mg-cur' : done.has(p.name) ? 'mg-ok' : '',
      badge: done.has(p.name) ? `волна ${w + 1}` : undefined,
      lines: [{ text: p.deps.length ? `ждёт: ${p.deps.join(', ')}` : 'без зависимостей', cls: 'mg-dim' }],
    };
  }
  const graph = g(pkgs.map((p) => ({ id: p.name, deps: p.deps })));
  const edgeCls = (from: string, to: string) => (inCycle.has(from) && inCycle.has(to) ? 'mg-edge-hot' : done.has(to) ? 'mg-edge-on' : '');

  return (
    <>
      <Chips
        label="Граф"
        value={cycle ? 'cycle' : 'ok'}
        options={[
          ['ok', 'как в уроке'],
          ['cycle', 'добавить core → app (цикл)'],
        ]}
        onChange={(v) => {
          setCycle(v === 'cycle');
          setCur(0);
        }}
      />
      <StepButtons cur={cur} last={last} setCur={setCur} nextLabel={cur < r.waves.length ? `волна ${cur + 1}` : 'дальше некого'} />
      <GraphSvg graph={graph} pos={DIAMOND_POS} views={views} edgeCls={edgeCls} label="Граф пакетов монорепо: app, a, b, core, solo; стрелка — «зависит от»" />
      <div className="mg-out-row">
        <span className="mg-out-label">волны:</span>
        <code>{JSON.stringify(shownWaves)}</code>
      </div>
      {showCycle ? (
        <p className="mg-verdict mg-bad">Error: Cycle: {r.cycle} — готовых пакетов нет, а оставшиеся ждут друг друга.</p>
      ) : (
        cur === last && (
          <p className="mg-verdict mg-good">
            По одному: 5 × 30 с = 150 с. Волнами: {r.waves.length} × 30 с = {r.waves.length * 30} с.
          </p>
        )
      )}
      <p className="viz-note">
        {cur === 0
          ? 'Пакет готов к сборке, когда все его зависимости собраны. Нажмите ▶: каждая волна — все готовые пакеты сразу, их можно собирать параллельно.'
          : showCycle
            ? 'solo собрался, а остальные ждут друг друга по кругу. В сообщении — один найденный цикл; b стоит на втором: app → b → core → app. Разорвите стрелку core → app — и порядок снова есть.'
            : `Волна ${Math.min(cur, r.waves.length)}: ${curWave.join(', ') || '—'}. app ждёт a и b, поэтому попадает в третью волну, хотя зависит и от core напрямую.`}
      </p>
      <Legend items={[['mg-key-cur', 'собираем сейчас'], ['mg-key-ok', 'собран'], ['mg-key-dead', 'цикл']]} />
    </>
  );
}

/* ---------------- affected ---------------- */

const ACME_POS: Pos = { web: [0, 0], docs: [2, 0], '@acme/ui': [0, 1], '@acme/utils': [1, 2], tools: [2, 2] };
const AFFECTED_FILES = ['packages/utils/src/format.ts', 'packages/ui/src/Button.tsx', 'apps/web/src/main.tsx', 'README.md', 'packages/utils-extra/a.js', 'pnpm-lock.yaml'];

function AffectedMode() {
  const [file, setFile] = useState(AFFECTED_FILES[0]);
  const r = affected(ACME, [file], ACME_GLOBAL);
  const owner = r.owners[file];
  const views: Record<string, NodeView> = {};
  for (const p of ACME) {
    const hit = p.name in r.via;
    views[p.name] = {
      cls: !hit ? 'mg-out' : r.via[p.name] === null || r.global ? 'mg-cur' : 'mg-ok',
      badge: !hit ? 'не трогаем' : r.global ? 'глобальный файл' : r.via[p.name] === null ? 'изменён' : 'затронут',
      lines: [
        { text: p.dir + '/', cls: 'mg-dim' },
        ...(p.field ? [{ text: `${p.field.replace('Dependencies', '')}: utils`, cls: 'mg-flag' }] : []),
        ...(hit && r.via[p.name] && r.via[p.name] !== '*' ? [{ text: `использует ${r.via[p.name]!.replace('@acme/', '')}`, cls: 'mg-used' }] : []),
      ],
      title: p.name,
    };
  }
  const graph = g(ACME.map((p) => ({ id: p.name, deps: p.deps })));
  const edgeCls = (from: string, to: string) => (r.via[from] === to ? 'mg-edge-hot' : '');
  return (
    <>
      <div className="mg-chips" role="group" aria-label="Изменённый файл">
        <span className="mg-chips-label">git diff:</span>
        {AFFECTED_FILES.map((f) => (
          <button key={f} type="button" className={`chip ${f === file ? 'active' : ''}`} aria-pressed={f === file} onClick={() => setFile(f)}>
            <code>{f}</code>
          </button>
        ))}
      </div>
      <GraphSvg graph={graph} pos={ACME_POS} views={views} edgeCls={edgeCls} label="Граф пакетов @acme: что затронуто изменением" />
      <ol className="mg-steps">
        <li>
          Файл → пакет:{' '}
          {r.global ? (
            <>
              <code>{file}</code> — глобальный, от него зависит всё
            </>
          ) : owner ? (
            <>
              <code>{file}</code> лежит в <code>{ACME.find((p) => p.name === owner)!.dir}/</code> → <b>{owner}</b>
            </>
          ) : (
            <>
              <code>{file}</code> не лежит ни в одной папке пакета{file.includes('utils-extra') && ' (packages/utils-extra/ — не packages/utils/: сравниваем со слэшем)'}
            </>
          )}
        </li>
        {!r.global && owner && (
          <li>
            Вверх по графу:{' '}
            {Object.entries(r.via)
              .filter(([, v]) => v)
              .map(([n, v]) => `${n} (использует ${v})`)
              .join(', ') || 'от него никто не зависит'}
          </li>
        )}
      </ol>
      <div className="mg-out-row">
        <span className="mg-out-label">affected:</span>
        <code>{JSON.stringify(r.names)}</code>
      </div>
      <p className="viz-note">
        Стрелка — «зависит от»; затронутые находятся против стрелок: от изменённого пакета к тем, кто его использует. docs зависит от utils только в
        devDependencies, но и это считается. То же выбирает <code>pnpm --filter "...[origin/main]"</code>.
      </p>
      <Legend items={[['mg-key-cur', 'изменён'], ['mg-key-ok', 'затронут'], ['mg-key-out', 'не трогаем']]} />
    </>
  );
}

/* ---------------- кеш задач ---------------- */

const CACHE_POS: Pos = { web: [1, 0], ui: [0, 1], utils: [1, 2], docs: [2, 2] };
const STATUS_TEXT: Record<TaskResult['status'], string> = { hit: 'cache hit, replaying logs', miss: 'cache miss, executing', failed: 'ERROR, build failed', skipped: 'skipped: зависимость не собрана' };

function CacheMode() {
  const cache = useRef(new Map<string, string>());
  const [files, setFiles] = useState({ a: 'a1', b: 'b1', c: 'c1' });
  const [fail, setFail] = useState(false);
  const [runs, setRuns] = useState<{ files: typeof files; fail: boolean; order: string[][]; results: Record<string, TaskResult> }[]>([]);
  const [sel, setSel] = useState('ui');
  const lastRun = runs.at(-1);

  const go = () => {
    const r = runTasks(CACHE_PACKAGES(files), cache.current, (n, f) => {
      if (fail && n === 'ui') throw new Error('Type error in src/b.js');
      return `${n}: dist из ${Object.values(f).join(',')}`;
    });
    setRuns((rs) => [...rs.slice(-3), { files, fail, ...r }]);
  };
  const clear = () => {
    cache.current.clear();
    setRuns([]);
  };

  const pkgs = CACHE_PACKAGES(files);
  const views: Record<string, NodeView> = {};
  for (const p of pkgs) {
    const res = lastRun?.results[p.name];
    views[p.name] = {
      cls: !res ? '' : res.status === 'hit' ? 'mg-ok' : res.status === 'miss' ? 'mg-cur' : res.status === 'failed' ? 'mg-dead' : 'mg-out',
      badge: res?.status,
      lines: [
        ...Object.entries(p.files).map(([f, c]) => ({ text: `${f} = ${c}`, cls: 'mg-dim' })),
        { text: res?.hash ? `хеш ${res.hash}` : 'хеш —', cls: res?.status === 'miss' ? 'mg-flag' : 'mg-used' },
      ],
      title: 'Щёлкните, чтобы увидеть входы хеша',
    };
  }
  const graph = g(pkgs.map((p) => ({ id: p.name, deps: p.deps })));
  const selRes = lastRun?.results[sel];
  const cached = lastRun ? Object.values(lastRun.results).filter((r) => r.status === 'hit').length : 0;

  const fileChips = (key: 'a' | 'c', label: string, vals: [string, string]) => (
    <Chips label={label} value={files[key]} options={vals.map((v) => [v, v] as [string, string])} onChange={(v) => setFiles((f) => ({ ...f, [key]: v }))} />
  );

  return (
    <>
      {fileChips('a', 'utils/src/a.js', ['a1', 'a2'])}
      {fileChips('c', 'web/src/c.js', ['c1', 'c2'])}
      <Chips label="сборка ui" value={fail ? 'fail' : 'ok'} options={[['ok', 'проходит'], ['fail', 'падает']]} onChange={(v) => setFail(v === 'fail')} />
      <div className="term-controls">
        <button className="btn btn-primary" onClick={go}>
          ▶ turbo run build
        </button>
        <button className="btn" onClick={clear} disabled={!runs.length && cache.current.size === 0}>
          очистить кеш
        </button>
        <span className="term-progress">в кеше: {cache.current.size}</span>
      </div>
      <GraphSvg graph={graph} pos={CACHE_POS} views={views} onNode={setSel} label="Пакеты web, ui, utils, docs с хешами последнего запуска; щелчок — входы хеша" />
      <div className="term-window mg-term">
        <div className="term-body" tabIndex={0} aria-label="Вывод turbo run build">
          {runs.length === 0 && <div className="term-comment">// нажмите ▶ turbo run build</div>}
          {runs.map((run, i) => (
            <div key={i} className="dt-run">
              <div className="term-cmd">
                $ turbo run build <span className="dt-dim">  # a.js={run.files.a}, c.js={run.files.c}{run.fail ? ', ui падает' : ''}</span>
              </div>
              {run.order.flat().map((n) => {
                const r = run.results[n];
                return (
                  <div key={n} className={`term-out dt-st-${r.status}`}>
                    {`${n}:build: `.padEnd(13)}
                    {STATUS_TEXT[r.status]} {r.hash ?? ''}
                    {r.error ? ` — ${r.error}` : ''}
                  </div>
                );
              })}
              <div className="term-out">
                Cached: {Object.values(run.results).filter((r) => r.status === 'hit').length} cached, 4 total
                {Object.values(run.results).every((r) => r.status === 'hit') && ' >>> FULL TURBO'}
              </div>
            </div>
          ))}
        </div>
      </div>
      {selRes?.input && (
        <div className="mg-out-row dt-input">
          <span className="mg-out-label">входы {sel}:</span>
          <code>
            hashOf({selRes.input}) = {selRes.hash}
          </code>
        </div>
      )}
      <p className="viz-note">
        {!lastRun
          ? 'Первый запуск: кеш пуст, все четыре — miss. Затем запустите ещё раз, поменяйте a.js или c.js, уроните сборку ui.'
          : cached === 4
            ? 'Хеши те же — всё из кеша, run не вызывался.'
            : lastRun.results.ui.status === 'failed'
              ? 'ui упал и в кеш не попал; web пропущен, потому что его зависимость не собрана. utils и docs работают как обычно.'
              : `Из кеша: ${cached} из 4. Изменение в utils меняет его хеш, а хеш utils входит во входы ui и web — поэтому пересобираются и они. Щёлкните по пакету, чтобы увидеть, из чего считан хеш.`}
      </p>
      <Legend items={[['mg-key-cur', 'miss — выполнено'], ['mg-key-ok', 'hit — из кеша'], ['mg-key-dead', 'упала'], ['mg-key-out', 'пропущена']]} />
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type DepTreeMode = 'semver' | 'install' | 'pnpm' | 'peers' | 'waves' | 'affected' | 'cache';

const TITLES: Record<DepTreeMode, string> = {
  semver: 'Диапазон версий: какие подходят и какую возьмёт npm',
  install: 'Мини-npm: куда ляжет каждый пакет',
  pnpm: 'Один проект на диске: npm против pnpm',
  peers: 'peerDependencies: что проверяет менеджер',
  waves: 'Порядок сборки монорепо: волны',
  affected: 'affected: что пересобрать после правки',
  cache: 'Кеш задач: hit и miss по хешу входов',
};

export function DepTreeViz({ mode, title }: { mode: DepTreeMode; title?: string }) {
  return (
    <figure className="viz mg-viz dt-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'semver' && <SemverMode />}
      {mode === 'install' && <InstallMode />}
      {mode === 'pnpm' && <PnpmMode />}
      {mode === 'peers' && <PeersMode />}
      {mode === 'waves' && <WavesMode />}
      {mode === 'affected' && <AffectedMode />}
      {mode === 'cache' && <CacheMode />}
      <p className="mg-small">Схема на данных урока, а не снимок экрана: настоящие npm, pnpm и Turborepo считают по тем же правилам, но на тысячах пакетов.</p>
    </figure>
  );
}
