import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  HASH_PROJECT,
  HMR_PROJECT,
  LESSON_PROJECT,
  SHAKE_PROJECT,
  SHARED_PROJECT,
  UIKIT_PROJECT,
  changedFiles,
  dfsSteps,
  hashBuild,
  hmrBoundary,
  reachable,
  shakeSizes,
  splitChunks,
  treeShake,
  withPackageSideEffects,
  type Graph,
} from './modgraph';

/* ---------------- раскладка и рисование графа ---------------- */

export type Pos = Record<string, [col: number, row: number]>;
export type NodeView = {
  cls?: string;
  /** строки под именем: экспорты, пометки */
  lines?: { text: string; cls?: string }[];
  /** значок справа сверху */
  badge?: string;
  title?: string;
};
type EdgeKey = `${string}->${string}`;

const COL = 184;
const W = 164;
const HEAD = 30;
const LINE = 17;
const GAP = 46;
const short = (id: string) => id.split('/').pop() ?? id;
/** имя чанка без каталогов: common(src/a.js+src/b.js) → common(a.js+b.js) */
const chunkLabel = (c: string) => c.replace(/[\w-]+\//g, '');
/** подпись в узле: общий чанк не влезает целиком */
const chunkTag = (c: string) => (c.startsWith('common(') ? 'общий чанк' : `чанк ${short(c)}`);

function layout(graph: Graph, pos: Pos, views: Record<string, NodeView>) {
  const hOf = (id: string) => HEAD + (views[id]?.lines?.length ?? 0) * LINE + 8;
  const rows = Math.max(...Object.values(pos).map(([, r]) => r)) + 1;
  const rowH = Array.from({ length: rows }, (_, r) => Math.max(0, ...Object.keys(graph).filter((id) => pos[id]?.[1] === r).map(hOf)));
  const rowY = rowH.map((_, r) => rowH.slice(0, r).reduce((s, h) => s + h + GAP, 0));
  const box: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const id of Object.keys(graph)) {
    const [c, r] = pos[id];
    box[id] = { x: c * COL + (COL - W) / 2, y: rowY[r] + (rowH[r] - hOf(id)) / 2, w: W, h: hOf(id) };
  }
  const width = Math.max(...Object.values(pos).map(([c]) => c)) * COL + COL;
  const height = rowY[rows - 1] + rowH[rows - 1] + 2;
  return { box, width, height };
}

/** Точка на краю прямоугольника по направлению к (tx, ty) из его центра */
function clip(b: { x: number; y: number; w: number; h: number }, tx: number, ty: number, pad = 0) {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = tx - cx;
  const dy = ty - cy;
  const k = Math.min(dx ? (b.w / 2 + pad) / Math.abs(dx) : Infinity, dy ? (b.h / 2 + pad) / Math.abs(dy) : Infinity);
  return [cx + dx * k, cy + dy * k];
}

export function GraphSvg({
  graph,
  pos,
  views,
  edgeCls,
  onNode,
  onEdge,
  label,
}: {
  graph: Graph;
  pos: Pos;
  views: Record<string, NodeView>;
  edgeCls?: (from: string, to: string, lazy: boolean) => string;
  onNode?: (id: string) => void;
  onEdge?: (from: string, to: string) => void;
  label: string;
}) {
  const { box, width, height } = layout(graph, pos, views);
  const edges: { from: string; to: string; lazy: boolean }[] = [];
  for (const m of Object.values(graph)) {
    for (const d of m.deps) edges.push({ from: m.id, to: d, lazy: false });
    for (const d of m.lazy ?? []) edges.push({ from: m.id, to: d, lazy: true });
  }
  return (
    <div className="viz-scroll">
      <svg className="mg-svg" viewBox={`-4 -4 ${width + 8} ${height + 8}`} width={width + 8} height={height + 8} style={{ width: width + 8, maxWidth: 'none' }} role="img" aria-label={label}>
        <defs>
          <marker id="mg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="mg-arrowhead" />
          </marker>
        </defs>
        {edges.map(({ from, to, lazy }) => {
          const a = box[from];
          const b = box[to];
          const [x1, y1] = clip(a, b.x + b.w / 2, b.y + b.h / 2);
          const [x2, y2] = clip(b, a.x + a.w / 2, a.y + a.h / 2, 3);
          const cls = `mg-edge ${lazy ? 'mg-lazy' : ''} ${edgeCls?.(from, to, lazy) ?? ''}`;
          const key: EdgeKey = `${from}->${to}`;
          return (
            <g key={key} className={cls}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd="url(#mg-arrow)" />
              {onEdge && (
                <line
                  className="mg-hit"
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  role="button"
                  tabIndex={0}
                  aria-label={`${short(from)} → ${short(to)}: ${lazy ? 'import()' : 'import'}. Переключить`}
                  onClick={() => onEdge(from, to)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onEdge(from, to))}
                >
                  <title>{lazy ? 'import() — сделать обычным import' : 'import — сделать динамическим import()'}</title>
                </line>
              )}
            </g>
          );
        })}
        {Object.keys(graph).map((id) => {
          const b = box[id];
          const v = views[id] ?? {};
          const m = graph[id];
          return (
            <g
              key={id}
              className={`mg-node ${v.cls ?? ''} ${onNode ? 'mg-click' : ''}`}
              transform={`translate(${b.x} ${b.y})`}
              {...(onNode
                ? {
                    role: 'button',
                    tabIndex: 0,
                    onClick: () => onNode(id),
                    onKeyDown: (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onNode(id)),
                  }
                : {})}
            >
              <title>{v.title ?? id}</title>
              <rect width={b.w} height={b.h} rx="7" />
              <text className="mg-name" x={10} y={20}>
                {short(id)}
              </text>
              {m.pkg && !v.badge && m.pkg !== short(id).replace(/\.js$/, '') && (
                <text className="mg-pkg" x={b.w - 8} y={20}>
                  {m.pkg}
                </text>
              )}
              {v.badge && (
                <text className="mg-badge" x={b.w - 8} y={20}>
                  {v.badge}
                </text>
              )}
              {v.lines?.map((l, i) => (
                <text key={i} className={`mg-line ${l.cls ?? ''}`} x={10} y={HEAD + 10 + i * LINE}>
                  {l.text}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="mg-chips" role="group" aria-label={label}>
      <span className="mg-chips-label">{label}:</span>
      {options.map(([v, text]) => (
        <button key={v} type="button" className={`chip ${v === value ? 'active' : ''}`} aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export const Legend = ({ items }: { items: [cls: string, text: string][] }) => (
  <div className="mg-legend">
    {items.map(([cls, text]) => (
      <span key={text}>
        <i className={cls} />
        {text}
      </span>
    ))}
  </div>
);

/* ---------------- режим «граф»: обход в глубину ---------------- */

const LESSON_POS: Pos = { 'src/main.js': [1, 0], 'src/ui.js': [0, 1], 'src/admin.js': [2, 1], 'src/math.js': [0, 2], 'src/charts.js': [2, 2], 'src/old.js': [0, 0] };

function GraphMode() {
  const steps = useMemo(() => dfsSteps(LESSON_PROJECT, 'src/main.js'), []);
  const [cur, setCur] = useState(0);
  const last = steps.length + 1; // последний шаг — итог
  const done = cur === last;
  const shown = cur > 0 && !done ? steps[cur - 1] : undefined;
  const visited = cur === 0 ? [] : steps[Math.min(cur, steps.length) - 1].visited;
  const reach = reachable(LESSON_PROJECT, 'src/main.js', true);

  const views: Record<string, NodeView> = {};
  for (const id of Object.keys(LESSON_PROJECT)) {
    const i = visited.indexOf(id);
    const cls = !reach.has(id) && done ? 'mg-out' : shown?.path === id ? (shown.skip ? 'mg-skip' : 'mg-cur') : i >= 0 ? 'mg-ok' : '';
    views[id] = {
      cls,
      badge: i >= 0 ? `№${i + 1}` : undefined,
      lines: id === 'src/old.js' ? [{ text: 'никто не импортирует', cls: 'mg-dim' }] : undefined,
    };
  }
  const edgeCls = (from: string, to: string) => (shown?.from === from && shown.path === to ? 'mg-edge-hot' : visited.includes(from) && visited.includes(to) ? 'mg-edge-on' : '');

  let note: ReactNode;
  if (cur === 0) note = 'Обход начинается с точки входа src/main.js. Нажмите ▶ — каждый шаг это один вызов visit(path).';
  else if (done) note = 'Обход закончен: в modules пять файлов. До old.js не ведёт ни одна стрелка — он не попадёт в бандл, сколько бы ни весил.';
  else if (shown!.skip) note = `visit(${short(shown!.path)}) из ${short(shown!.from!)}: ${short(shown!.path)} уже записан — сразу выходим. Так обход не ходит по кругу и не посещает файл дважды.`;
  else if (!shown!.from) note = 'visit(main.js): записываем точку входа и только потом идём по её импортам.';
  else note = `visit(${short(shown!.path)}) из ${short(shown!.from)}${shown!.lazy ? ' по пунктиру — динамический import() тоже ведёт к нужному файлу' : ''}: записываем №${visited.length}, затем идём по его импортам.`;

  return (
    <>
      <div className="term-controls">
        <button className="btn" onClick={() => setCur((c) => Math.max(0, c - 1))} disabled={cur === 0} aria-label="Предыдущий шаг">
          ◀
        </button>
        {cur < last ? (
          <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
            ▶ {cur < steps.length ? `visit(${short(steps[cur].path)})` : 'итог'}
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
      <GraphSvg graph={LESSON_PROJECT} pos={LESSON_POS} views={views} edgeCls={edgeCls} label="Граф модулей проекта урока: main, math, ui, admin, charts, old" />
      <div className="mg-out-row">
        <span className="mg-out-label">modules:</span>
        <code>[{visited.map((v) => `'${short(v)}'`).join(', ')}]</code>
      </div>
      <p className="viz-note">{note}</p>
      <Legend items={[['mg-key-cur', 'сейчас записываем'], ['mg-key-skip', 'уже был — выходим'], ['mg-key-ok', 'записан'], ['mg-key-lazy', 'пунктир — import()']]} />
    </>
  );
}

/* ---------------- режимы tree shaking и sideEffects ---------------- */

const SHAKE_POS: Pos = { 'main.js': [1, 0], 'lib.js': [0, 1], 'a.js': [1, 1], 'polyfill.js': [2, 1], 'b.js': [1, 2] };
const UIKIT_POS: Pos = { 'src/app.js': [1, 0], 'ui-kit/index.js': [1, 1], 'ui-kit/Button.js': [0, 2], 'ui-kit/Modal.js': [2, 2], 'ui-kit/button.css': [0, 3], 'ui-kit/modal.css': [2, 3] };
const kb = (n: number) => `${n} КБ`;

function shakeViews(graph: Graph, entry: string) {
  const r = treeShake(graph, entry);
  const views: Record<string, NodeView> = {};
  for (const [id, m] of Object.entries(graph)) {
    const inB = r.modules.includes(id);
    const exps = Object.keys(m.exports ?? {});
    const lines: NodeView['lines'] = exps.map((name) => {
      const used = inB && r.used[id].includes(name);
      const size = m.sizes?.[name];
      return { text: `${used ? '✓' : '✗'} ${name}${size != null ? ` · ${kb(size)}` : ''}`, cls: used ? 'mg-used' : 'mg-unused' };
    });
    if (!exps.length && m.note) lines.push({ text: m.note, cls: 'mg-dim' });
    if (id !== entry) lines.push({ text: m.sideEffects === false ? 'sideEffects: false' : 'эффекты возможны', cls: m.sideEffects === false ? 'mg-flag' : 'mg-dim' });
    views[id] = { cls: inB ? 'mg-ok' : 'mg-out', lines, badge: inB ? 'в бандле' : 'выброшен', title: inB ? r.whyMod[id] : 'до модуля не дошли' };
  }
  return { r, views };
}

function WhyList({ graph, entry }: { graph: Graph; entry: string }) {
  const r = treeShake(graph, entry);
  const dropped = Object.keys(graph).filter((p) => !r.modules.includes(p));
  return (
    <ul className="mg-why">
      {r.modules.map((p) => (
        <li key={p}>
          <b>{short(p)}</b> — {r.whyMod[p].replace(/[\w-]+\//g, '')}
          {r.used[p].length > 0 && <> · {r.used[p].map((n) => `${n} ← ${r.whyExp[`${p}#${n}`].replace(/[\w-]+\//g, '')}`).join('; ')}</>}
        </li>
      ))}
      {dropped.map((p) => (
        <li key={p} className="mg-why-out">
          <b>{short(p)}</b> — выброшен: из него ничего не использовано, а {graph[p].sideEffects === false ? 'sideEffects: false разрешает не выполнять его' : 'импортировать его некому'}
        </li>
      ))}
    </ul>
  );
}

function ShakeMode() {
  const [graph, setGraph] = useState(SHAKE_PROJECT);
  const { views } = shakeViews(graph, 'main.js');
  const sizes = shakeSizes(graph, 'main.js');
  const toggle = (id: string) => {
    if (id === 'main.js') return;
    setGraph((gr) => ({ ...gr, [id]: { ...gr[id], sideEffects: gr[id].sideEffects === false ? undefined : false } }));
  };
  const changed = Object.keys(graph).some((id) => graph[id].sideEffects !== SHAKE_PROJECT[id].sideEffects);
  return (
    <>
      <GraphSvg graph={graph} pos={SHAKE_POS} views={views} onNode={toggle} label="Модули с экспортами: что остаётся после tree shaking" />
      <div className="mg-out-row">
        <span className="mg-out-label">в бандле:</span>
        <b>
          {kb(sizes.kept)} из {kb(sizes.total)}
        </b>
        {changed && (
          <button className="btn mg-reset" onClick={() => setGraph(SHAKE_PROJECT)}>
            ↺ как в уроке
          </button>
        )}
      </div>
      <WhyList graph={graph} entry="main.js" />
      <p className="viz-note">
        Щёлкните по модулю, чтобы переключить обещание <code>sideEffects: false</code>. Уберите его у <code>lib.js</code> — модуль всё равно в бандле (из него берут <code>a</code>), но лишние экспорты по-прежнему выброшены. Поставьте его <code>polyfill.js</code> — он исчезнет, и в старом браузере
        сломается <code>.at()</code>.
      </p>
      <Legend items={[['mg-key-ok', 'модуль в бандле'], ['mg-key-out', 'выброшен'], ['mg-key-unused', '✗ экспорт не нужен']]} />
    </>
  );
}

type SeField = 'none' | 'false' | 'css';
const SE_FIELD: Record<SeField, false | string[] | undefined> = { none: undefined, false: false, css: ['*.css'] };
const SE_NOTE: Record<SeField, string> = {
  none: 'Поля нет — сборщик осторожен: каждый импорт мог что-то сделать при запуске. Сама функция Modal выброшена (её никто не взял), но модуль Modal.js остался — значит, выполняется и тянет за собой modal.css. Окно приложению не нужно, а его стили в бандле.',
  false: 'Автор пообещал «ничего не делаю при запуске» про все файлы. Modal выброшен — хорошо. Но button.css тоже: из него ничего не импортируют по имени, значит, «не нужен». Кнопка без стилей — та самая поломка «в разработке стили есть, в проде пропали».',
  css: 'Честный список: CSS — с эффектом, остальное можно выбрасывать. Modal и его стили ушли, button.css остался, потому что его импортирует нужный Button.js.',
};

function SideEffectsMode() {
  const [field, setField] = useState<SeField>('false');
  const graph = withPackageSideEffects(UIKIT_PROJECT, 'ui-kit', SE_FIELD[field]);
  const { views, r } = shakeViews(graph, 'src/app.js');
  const styled = r.modules.includes('ui-kit/button.css');
  const sizes = shakeSizes(graph, 'src/app.js');
  return (
    <>
      <Chips
        label="ui-kit/package.json"
        value={field}
        onChange={setField}
        options={[
          ['none', 'поля нет'],
          ['false', <code key="f">"sideEffects": false</code>],
          ['css', <code key="c">"sideEffects": ["*.css"]</code>],
        ]}
      />
      <pre className="mg-code">
        {`// src/app.js
import { Button } from 'ui-kit';
// ui-kit/Button.js
import './button.css';   // импорт ради эффекта: стили`}
      </pre>
      <GraphSvg graph={graph} pos={UIKIT_POS} views={views} label="Приложение и библиотека ui-kit: что попадает в бандл" />
      <div className="mg-out-row">
        <span className="mg-out-label">в бандле:</span>
        <b>
          {kb(sizes.kept)} из {kb(sizes.total)}
        </b>
        <span className={`mg-verdict ${styled ? 'mg-good' : 'mg-bad'}`}>{styled ? 'кнопка со стилями' : 'кнопка без стилей!'}</span>
      </div>
      <p className="viz-note">{SE_NOTE[field]}</p>
      <Legend items={[['mg-key-ok', 'модуль в бандле'], ['mg-key-out', 'выброшен'], ['mg-key-unused', '✗ экспорт не нужен']]} />
    </>
  );
}

/* ---------------- режим «чанки» ---------------- */

type ChunkScenario = 'lesson' | 'shared';
const CHUNK_SCEN: Record<ChunkScenario, { graph: Graph; entry: string; pos: Pos; title: string }> = {
  lesson: { graph: LESSON_PROJECT, entry: 'src/main.js', pos: LESSON_POS, title: 'проект урока' },
  shared: { graph: SHARED_PROJECT, entry: 'main.js', pos: { 'main.js': [1, 0], 'a.js': [0, 1], 'b.js': [2, 1], 'shared.js': [1, 2] }, title: 'a и b делят shared' },
};
const chunkColor = (names: string[], c: string) => `mg-c${names.indexOf(c) % 5}`;

function ChunksMode() {
  const [scen, setScen] = useState<ChunkScenario>('lesson');
  const base = CHUNK_SCEN[scen];
  const [graph, setGraph] = useState<Graph>(base.graph);
  const pick = (s: ChunkScenario) => {
    setScen(s);
    setGraph(CHUNK_SCEN[s].graph);
  };
  const { chunks, loads, owner } = splitChunks(graph, base.entry);
  const names = Object.keys(chunks);
  const views: Record<string, NodeView> = {};
  for (const id of Object.keys(graph)) views[id] = owner[id] ? { cls: `mg-chunk ${chunkColor(names, owner[id])}`, lines: [{ text: chunkTag(owner[id]), cls: 'mg-dim' }] } : { cls: 'mg-out', lines: [{ text: 'не достижим', cls: 'mg-dim' }] };
  const toggle = (from: string, to: string) =>
    setGraph((gr) => {
      const m = gr[from];
      const lazy = m.lazy ?? [];
      const isLazy = lazy.includes(to);
      return { ...gr, [from]: { ...m, deps: isLazy ? [...m.deps, to] : m.deps.filter((d) => d !== to), lazy: isLazy ? lazy.filter((d) => d !== to) : [...lazy, to] } };
    });
  const changed = graph !== base.graph;
  return (
    <>
      <Chips label="Проект" value={scen} onChange={pick} options={Object.entries(CHUNK_SCEN).map(([k, v]) => [k as ChunkScenario, v.title])} />
      <GraphSvg graph={graph} pos={base.pos} views={views} onEdge={toggle} label="Граф модулей, раскрашенный по чанкам" />
      <table className="mg-table">
        <thead>
          <tr>
            <th>Чанк</th>
            <th>Модули</th>
          </tr>
        </thead>
        <tbody>
          {names.map((c) => (
            <tr key={c}>
              <td>
                <i className={`mg-swatch ${chunkColor(names, c)}`} />
                <code>{chunkLabel(c)}</code>
              </td>
              <td>{chunks[c].map(short).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mg-out-row">
        <span className="mg-out-label">loads:</span>
        {Object.keys(loads).length ? (
          <code>
            {Object.entries(loads)
              .map(([root, cs]) => `${short(root)} → [${cs.map(chunkLabel).join(', ')}]`)
              .join('; ')}
          </code>
        ) : (
          <span>ленивых чанков нет — всё в main</span>
        )}
        {changed && (
          <button className="btn mg-reset" onClick={() => setGraph(base.graph)}>
            ↺ как в уроке
          </button>
        )}
      </div>
      <p className="viz-note">
        Щёлкните по стрелке, чтобы превратить обычный <code>import</code> в <code>import()</code> и обратно. Попробуйте в проекте урока сделать пунктиром <code>main → ui</code>: ui уйдёт из main, и его станут делить два ленивых корня.
      </p>
      <Legend items={[['mg-key-lazy', 'пунктир — import(), граница чанка'], ['mg-key-out', 'не достижим']]} />
    </>
  );
}

/* ---------------- режим «хеши» ---------------- */

const HASH_POS: Pos = { 'src/main.js': [1, 0], react: [0, 1], 'src/ui.js': [1, 1], 'src/admin.js': [2, 1], 'src/math.js': [1, 2], 'src/charts.js': [2, 2] };

function HashMode() {
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [prev, setPrev] = useState<Record<string, number>>({});
  const [runtime, setRuntime] = useState(false);
  const [lastEdit, setLastEdit] = useState<string>();
  const opts = { vendor: true, runtime };
  const before = hashBuild(HASH_PROJECT, 'src/main.js', prev, opts);
  const after = hashBuild(HASH_PROJECT, 'src/main.js', versions, opts);
  const changed = changedFiles(before, after);
  const { owner } = splitChunks(HASH_PROJECT, 'src/main.js', { vendor: true });
  const names = after.files.map((f) => f.chunk);

  const edit = (id: string) => {
    setPrev(versions);
    setVersions((v) => ({ ...v, [id]: (v[id] ?? 1) + 1 }));
    setLastEdit(id);
  };
  const reset = () => {
    setVersions({});
    setPrev({});
    setLastEdit(undefined);
  };

  const views: Record<string, NodeView> = {};
  for (const id of Object.keys(HASH_PROJECT)) {
    const n = versions[id] ?? 1;
    views[id] = {
      cls: `mg-chunk ${chunkColor(names, owner[id])} ${id === lastEdit ? 'mg-edited' : ''}`,
      lines: [{ text: chunkTag(owner[id]), cls: 'mg-dim' }],
      badge: n > 1 ? `правка ${n - 1}` : undefined,
      title: `${id}: щёлкните, чтобы «поправить» файл`,
    };
  }

  const chainNote = () => {
    if (!lastEdit) return 'Щёлкните по модулю — это «правка одной строки». Таблица покажет, какие файлы получили новое имя и почему.';
    if (!changed.length) return 'Ничего не изменилось.';
    const own = owner[lastEdit];
    const parts = changed.filter((c) => c !== own).map((c) => (c === 'runtime' ? 'runtime (в нём таблица имён чанков)' : `${short(c)} (внутри записано новое имя ${short(own)})`));
    return `Изменился код ${short(lastEdit)} → новый хеш чанка ${short(own)}${parts.length ? ` → ${parts.join(' → ')}` : ''}. ${changed.length} из ${after.files.length} файлов браузер скачает заново, остальные возьмёт из кеша.`;
  };

  return (
    <>
      <div className="term-controls">
        <label className="mg-check">
          <input type="checkbox" checked={runtime} onChange={(e) => setRuntime(e.target.checked)} /> имена чанков — в отдельном файле runtime
        </label>
        <button className="btn" onClick={reset} disabled={!lastEdit}>
          ↺ сначала
        </button>
      </div>
      <GraphSvg graph={HASH_PROJECT} pos={HASH_POS} views={views} onNode={edit} label="Граф модулей, раскрашенный по чанкам; щелчок — правка файла" />
      <table className="mg-table">
        <thead>
          <tr>
            <th>Чанк</th>
            <th>До правки</th>
            <th>После</th>
            <th>Изменился?</th>
          </tr>
        </thead>
        <tbody>
          {after.files.map((f) => {
            const was = before.manifest[f.chunk];
            const ch = changed.includes(f.chunk);
            return (
              <tr key={f.chunk} className={ch ? 'mg-row-changed' : ''}>
                <td>
                  {f.chunk !== 'runtime' && <i className={`mg-swatch ${chunkColor(names, f.chunk)}`} />}
                  {short(f.chunk)}
                </td>
                <td>
                  <code>{was}</code>
                </td>
                <td>
                  <code>{f.file}</code>
                </td>
                <td>{ch ? 'да' : 'нет'}</td>
              </tr>
            );
          })}
          <tr className="mg-row-html">
            <td>index.html</td>
            <td colSpan={3}>
              без хеша, <code>Cache-Control: no-cache</code>: {after.html.map((h) => <code key={h}>&lt;script src="/{h}"&gt;</code>)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="viz-note">{chainNote()}</p>
      <details className="mg-details">
        <summary>Манифест и текст, от которого считается хеш</summary>
        <pre className="mg-code">{JSON.stringify(after.manifest, null, 2)}</pre>
        {after.files.map((f) => (
          <pre key={f.chunk} className="mg-code">
            {`// ${f.file} — FNV-1a от текста:\n${f.content}`}
          </pre>
        ))}
        <p className="mg-small">Текст упрощён: вместо кода — «модуль@номер правки», а ссылки на другие чанки записаны их именами с хешем (или коротким id, если имена в runtime). Хеш — та же FNV-1a, что в задаче урока 22/01.</p>
      </details>
    </>
  );
}

/* ---------------- режим HMR ---------------- */

const HMR_POS: Pos = { 'main.jsx': [1, 0], 'App.jsx': [0, 1], 'store.js': [2, 1], 'Button.jsx': [0, 2], 'format.js': [1, 3] };
const VERDICT = { boundary: 'граница: принимает обновление', up: 'не принимает → передаём импортёрам', 'dead-end': 'не принимает, импортёров нет → тупик' };

function HmrMode() {
  const [graph, setGraph] = useState(HMR_PROJECT);
  const [changed, setChanged] = useState<string>('format.js');
  const r = hmrBoundary(graph, changed);
  const byPath = new Map(r.steps.map((s) => [s.path, s]));
  const views: Record<string, NodeView> = {};
  for (const id of Object.keys(graph)) {
    const s = byPath.get(id);
    const cls = id === changed && s?.verdict !== 'boundary' ? 'mg-cur' : s?.verdict === 'boundary' ? 'mg-ok' : s?.verdict === 'dead-end' ? 'mg-dead' : s ? 'mg-skip' : '';
    views[id] = {
      cls,
      lines: [{ text: graph[id].accepts ? 'hot.accept() ✓' : 'не принимает', cls: graph[id].accepts ? 'mg-flag' : 'mg-dim' }],
      badge: id === changed ? 'сохранён' : undefined,
      title: `${id}: щёлкните — «сохранить файл»`,
    };
  }
  // стрелка importer → imported подсвечена, если обновление прошло по ней вверх
  const edgeCls = (from: string, to: string) => (r.steps.some((s) => s.path === from && s.from === to) ? 'mg-edge-hot' : '');
  const toggle = (id: string) => setGraph((gr) => ({ ...gr, [id]: { ...gr[id], accepts: !gr[id].accepts } }));
  const term = r.reload ? `[vite] page reload src/${changed}` : r.boundaries.map((b) => `[vite] hmr update /src/${b}`).join('\n');
  const msg = r.reload ? `{ type: 'full-reload' }` : `{ type: 'update', updates: [${r.boundaries.map((b) => `{ path: '/src/${b}' }`).join(', ')}] }`;
  return (
    <>
      <div className="mg-chips" role="group" aria-label="Кто принимает обновление">
        <span className="mg-chips-label">import.meta.hot.accept() в файле:</span>
        {Object.keys(graph).map((id) => (
          <button key={id} type="button" className={`chip ${graph[id].accepts ? 'active' : ''}`} aria-pressed={!!graph[id].accepts} onClick={() => toggle(id)}>
            {id}
          </button>
        ))}
      </div>
      <GraphSvg graph={graph} pos={HMR_POS} views={views} edgeCls={edgeCls} onNode={setChanged} label="Граф модулей dev-сервера; щелчок по модулю — сохранить файл" />
      <ol className="mg-steps">
        {r.steps.map((s) => (
          <li key={s.path} className={`mg-step-${s.verdict}`}>
            <b>{s.path}</b>
            {s.from && <> (от {s.from})</>}: {VERDICT[s.verdict]}
          </li>
        ))}
      </ol>
      <div className="term-window mg-term">
        <div className="term-body" tabIndex={0} aria-label="Терминал Vite и сообщение по WebSocket">
          <div className="term-out">{term}</div>
          <div className="term-comment">// по WebSocket в браузер: {msg}</div>
        </div>
      </div>
      <p className="viz-note">
        {r.reload
          ? `Ветка, которая дошла до ${r.steps.at(-1)!.path} без границы, ломает всё: остальные границы не спасают, страница перезагрузится и состояние пропадёт.`
          : `Обновятся только ${r.boundaries.join(' и ')} — остальное приложение и его состояние на месте.`}{' '}
        Щёлкните по модулю, чтобы «сохранить» его, или переключите accept() кнопками сверху.
      </p>
      <Legend items={[['mg-key-cur', 'сохранённый файл'], ['mg-key-skip', 'передал вверх'], ['mg-key-ok', 'граница'], ['mg-key-dead', 'тупик → перезагрузка']]} />
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type ModuleGraphMode = 'graph' | 'shake' | 'sideeffects' | 'chunks' | 'hash' | 'hmr';

const TITLES: Record<ModuleGraphMode, string> = {
  graph: 'Граф модулей: обход в глубину от точки входа',
  shake: 'Tree shaking: что остаётся в бандле',
  sideeffects: 'sideEffects в package.json библиотеки: что выбросит сборщик',
  chunks: 'Code splitting: какие модули в каких чанках',
  hash: 'Хеши в именах: какие файлы меняют имя после правки',
  hmr: 'HMR: где остановится обновление',
};

export function ModuleGraphViz({ mode, title }: { mode: ModuleGraphMode; title?: string }) {
  return (
    <figure className="viz mg-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'graph' && <GraphMode />}
      {mode === 'shake' && <ShakeMode />}
      {mode === 'sideeffects' && <SideEffectsMode />}
      {mode === 'chunks' && <ChunksMode />}
      {mode === 'hash' && <HashMode />}
      {mode === 'hmr' && <HmrMode />}
      <p className="mg-small">Схема на данных урока, а не снимок экрана: настоящий сборщик считает так же, но на тысячах модулей.</p>
    </figure>
  );
}
