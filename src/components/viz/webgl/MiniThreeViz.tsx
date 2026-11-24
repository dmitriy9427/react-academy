// Что делает renderer.render(scene, camera) mini-three (урок 39/12). Слева — граф сцены (галочка = visible),
// настоящий WebGL2 с картинкой и таблица вызовов за кадр 1 и кадр 2; справа — журнал вызовов gl выбранного кадра,
// сгруппированный по объектам (метки ставит onBeforeRender, как в Three.js). Переключатели меняют готовую библиотеку
// одной строкой (показана рядом): сортировка, кэш программ, кэш привязок. Код — тот же MINI_THREE + DEMO_SCENE,
// числа сверены в Chrome (minithree.test.ts).

import { useEffect, useMemo, useRef, useState } from 'react';
import { createJournal, recordGl } from '../../../engine/webgl';
import {
  DEMO_PATCHES,
  DEMO_SCENE,
  DEMO_TREE,
  MINI_THREE,
  frameStats,
  groupCalls,
  type CallGroup,
  type DemoOptions,
  type FrameStats,
  type LoggedCall,
} from './minithree';

const SIZE = 192;

interface FrameResult {
  calls: LoggedCall[];
  groups: CallGroup[];
  stats: FrameStats;
}

interface RunResult {
  ctor: LoggedCall[];
  frames: [FrameResult, FrameResult];
  programOf: Record<string, number>;
  programs: number;
  errors: number;
}

interface DemoObject {
  name: string;
  isMesh?: boolean;
  material?: unknown;
  onBeforeRender?: () => void;
}
interface DemoApi {
  scene: { traverse(fn: (o: DemoObject) => void): void };
  camera: unknown;
  renderer: { render(s: unknown, c: unknown): void; programs: { byMaterial: Map<unknown, { id: number }>; byKey: Map<string, unknown> } };
}

// eslint-disable-next-line @typescript-eslint/no-implied-eval
const build = new Function('gl', 'opts', `${MINI_THREE}\n${DEMO_SCENE}\nreturn buildDemo(gl, opts);`) as (
  gl: WebGL2RenderingContext,
  opts: DemoOptions,
) => DemoApi;

function run(opts: DemoOptions, target: HTMLCanvasElement | null): RunResult | null {
  const raw = document.createElement('canvas');
  raw.width = SIZE;
  raw.height = SIZE;
  const real = raw.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
  if (!real) return null;
  const journal = createJournal(50000, true);
  const gl = recordGl(real, journal);
  try {
    const api = build(gl, opts);
    const ctor = journal.calls.slice();
    const marks: { at: number; name: string }[] = [];
    api.scene.traverse((o) => {
      if (o.isMesh) o.onBeforeRender = () => marks.push({ at: journal.calls.length, name: o.name });
    });
    const frame = (): FrameResult => {
      const from = journal.calls.length;
      marks.length = 0;
      api.renderer.render(api.scene, api.camera);
      const calls = journal.calls.slice(from).map(({ name, args, error }) => ({ name, args, error }));
      const local = marks.map((m) => ({ at: m.at - from, name: m.name }));
      return { calls, groups: groupCalls(calls, local), stats: frameStats(calls) };
    };
    const f1 = frame();
    const f2 = frame();
    const programOf: Record<string, number> = {};
    api.scene.traverse((o) => {
      const entry = o.isMesh ? api.renderer.programs.byMaterial.get(o.material) : undefined;   // скрытые меши программу не получали
      if (entry) programOf[o.name] = entry.id;
    });
    const ctx = target?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.drawImage(raw, 0, 0);
    }
    return { ctor, frames: [f1, f2], programOf, programs: api.renderer.programs.byKey.size, errors: journal.errors.length };
  } finally {
    real.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const STAT_ROWS: [keyof FrameStats, string][] = [
  ['total', 'всего вызовов gl'],
  ['prepare', 'подготовка: create*, компиляция, буферы'],
  ['useProgram', 'useProgram'],
  ['bindVertexArray', 'bindVertexArray'],
  ['uniform', 'uniform*'],
  ['draw', 'draw call'],
];

const ANGLE_STEPS = [0, 0.6, 1.6, 2.6, 3.6, 4.6];

function GroupBlock({ g, programOf }: { g: CallGroup; programOf: Record<string, number> }) {
  const isObject = g.id !== 'list' && g.id !== 'frame';
  const s = frameStats(g.calls);
  return (
    <details className={`mtv-group ${isObject ? '' : 'mtv-group-service'}`} open>
      <summary>
        {isObject ? (
          <>
            <code>{g.title}</code> <span className="mtv-muted">· программа {programOf[g.id]}</span>
          </>
        ) : (
          g.title
        )}
        <span className="mtv-count">
          {g.calls.length} {s.useProgram ? '· useProgram' : ''} {s.bindVertexArray ? '· VAO' : ''}
        </span>
      </summary>
      {g.calls.length === 0 ? (
        <div className="mtv-muted mtv-empty">нет вызовов</div>
      ) : (
        <ol className="mtv-calls">
          {g.calls.map((c, i) => (
            <li key={i} className={`mtv-k-${kind(c.name)} ${c.error ? 'mtv-err' : ''}`}>
              <code>
                gl.{c.name}({c.args}){c.error ? ` ✗ ${c.error}` : ''}
              </code>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

function kind(name: string) {
  if (/^draw/.test(name)) return 'draw';
  if (name === 'useProgram') return 'prog';
  if (name === 'bindVertexArray') return 'vao';
  if (/^uniform/.test(name)) return 'uni';
  if (/^(create|compile|link|bufferData)/.test(name)) return 'new';
  return 'other';
}

export function MiniThreeViz({ title }: { title?: string }) {
  const [frameNo, setFrameNo] = useState<0 | 1>(0);
  const [sort, setSort] = useState(true);
  const [programCache, setProgramCache] = useState(true);
  const [stateCache, setStateCache] = useState(true);
  const [hidden, setHidden] = useState<string[]>([]);
  const [angleIndex, setAngleIndex] = useState(1);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [result, setResult] = useState<RunResult | null | 'none'>(null);

  const opts = useMemo<DemoOptions>(
    () => ({ sort, programCache, stateCache, hidden, angle: ANGLE_STEPS[angleIndex] }),
    [sort, programCache, stateCache, hidden, angleIndex],
  );
  useEffect(() => {
    setResult(run(opts, canvas.current) ?? 'none');
  }, [opts]);

  const toggleHidden = (name: string) => setHidden((h) => (h.includes(name) ? h.filter((x) => x !== name) : [...h, name]));
  const hiddenUnder = (name: string) => {
    // узел скрыт сам или через предка (по порядку DEMO_TREE: предок — ближайший узел выше с меньшей глубиной)
    const i = DEMO_TREE.findIndex((n) => n.name === name);
    let depth = DEMO_TREE[i].depth;
    for (let j = i; j >= 0; j--) {
      if (DEMO_TREE[j].depth <= depth) {
        if (hidden.includes(DEMO_TREE[j].name)) return true;
        depth = DEMO_TREE[j].depth - 1;
      }
    }
    return false;
  };

  const r = result && result !== 'none' ? result : null;
  const fr = r ? r.frames[frameNo] : null;
  const patches = [!sort && DEMO_PATCHES.sort, !programCache && DEMO_PATCHES.programCache, !stateCache && DEMO_PATCHES.stateCache].filter(
    Boolean,
  ) as string[];

  const note = !r
    ? result === 'none'
      ? 'В этом браузере нет WebGL2.'
      : ''
    : frameNo === 0
      ? `Первый render: ${r.programs} ${r.programs === 1 ? 'программа компилируется' : 'программы компилируются'} при сборе списка, буферы и VAO создаются у первого объекта с новой геометрией. Дальше — то же, что в каждом кадре.`
      : `Второй render: ничего не создаётся — только ${fr!.stats.useProgram} useProgram, ${fr!.stats.bindVertexArray} bindVertexArray, ${fr!.stats.uniform} uniform* и ${fr!.stats.draw} draw call. Так выглядит каждый следующий кадр.`;

  return (
    <figure className="viz mtv-viz">
      <figcaption className="viz-title">{title ?? 'renderer.render(scene, camera): какие вызовы gl за ним стоят'}</figcaption>
      <div className="mtv-controls">
        <div className="mp-tabs" role="tablist">
          {(['кадр 1 (первый render)', 'кадр 2 (и все следующие)'] as const).map((label, i) => (
            <button
              key={label}
              role="tab"
              aria-selected={frameNo === i}
              className={`btn btn-ghost ${frameNo === i ? 'active' : ''}`}
              onClick={() => setFrameNo(i as 0 | 1)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="mtv-check">
          <input type="checkbox" checked={sort} onChange={(e) => setSort(e.target.checked)} /> сортировка (<code>sortObjects</code>)
        </label>
        <label className="mtv-check">
          <input type="checkbox" checked={programCache} onChange={(e) => setProgramCache(e.target.checked)} /> кэш программ по шейдерам
        </label>
        <label className="mtv-check">
          <input type="checkbox" checked={stateCache} onChange={(e) => setStateCache(e.target.checked)} /> кэш привязок (
          <code>state</code>)
        </label>
      </div>
      <div className="viz-note">{note}</div>
      {patches.length > 0 && (
        <pre className="mtv-patch">
          <code>{'// после new Renderer(gl):\n' + patches.join('\n')}</code>
        </pre>
      )}
      <div className="mtv-body">
        <div className="mtv-left">
          <div className="gs-sub">Граф сцены (галочка — visible)</div>
          <ul className="mtv-tree">
            {DEMO_TREE.map((n) => {
              const off = hiddenUnder(n.name);
              return (
                <li key={n.name} style={{ paddingLeft: n.depth * 14 }} className={off ? 'mtv-off' : undefined}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={n.name === 'scene'}
                      checked={!hidden.includes(n.name)}
                      onChange={() => toggleHidden(n.name)}
                    />{' '}
                    <code>{n.name}</code> <span className="mtv-muted">{n.kind}</span>
                    {n.kind === 'Mesh' && r && r.programOf[n.name] !== undefined && <span className="mtv-prog">P{r.programOf[n.name]}</span>}
                  </label>
                  {n.note && <div className="mtv-muted mtv-note">{n.note}</div>}
                </li>
              );
            })}
          </ul>
          <label className="mtv-angle">
            угол орбиты{' '}
            <input type="range" min={0} max={ANGLE_STEPS.length - 1} value={angleIndex} onChange={(e) => setAngleIndex(Number(e.target.value))} />{' '}
            <code>{ANGLE_STEPS[angleIndex].toFixed(1)}</code>
          </label>
          <div className="mtv-real">
            <canvas ref={canvas} width={SIZE} height={SIZE} className="mtv-canvas" aria-label="Сцена в настоящем WebGL2" />
            <div className={r && r.errors === 0 ? 'fbv-ok' : 'fbv-bad'}>
              {r ? (r.errors === 0 ? '✓ настоящий WebGL2, ошибок нет' : `✗ ошибок WebGL: ${r.errors}`) : ''}
            </div>
          </div>
          {r && (
            <table className="mtv-stats">
              <thead>
                <tr>
                  <th />
                  <th className={frameNo === 0 ? 'mtv-sel' : undefined}>кадр 1</th>
                  <th className={frameNo === 1 ? 'mtv-sel' : undefined}>кадр 2</th>
                </tr>
              </thead>
              <tbody>
                {STAT_ROWS.map(([k, label]) => (
                  <tr key={k}>
                    <th>{label}</th>
                    <td className={frameNo === 0 ? 'mtv-sel' : undefined}>{r.frames[0].stats[k]}</td>
                    <td className={frameNo === 1 ? 'mtv-sel' : undefined}>{r.frames[1].stats[k]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="mtv-right">
          <div className="gs-sub">Журнал вызовов gl за {frameNo === 0 ? 'первый' : 'второй'} render — по объектам</div>
          {r && frameNo === 0 && (
            <details className="mtv-group mtv-group-service">
              <summary>
                до render: <code>new Renderer(gl)</code>
                <span className="mtv-count">{r.ctor.length}</span>
              </summary>
              <ol className="mtv-calls">
                {r.ctor.map((c, i) => (
                  <li key={i} className={`mtv-k-${kind(c.name)}`}>
                    <code>
                      gl.{c.name}({c.args})
                    </code>
                  </li>
                ))}
              </ol>
            </details>
          )}
          {fr && fr.groups.map((g, i) => <GroupBlock key={`${frameNo}-${i}-${g.id}`} g={g} programOf={r!.programOf} />)}
        </div>
      </div>
    </figure>
  );
}
