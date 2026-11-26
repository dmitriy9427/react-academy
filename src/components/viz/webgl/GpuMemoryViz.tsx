// Память видеокарты и dispose (урок 39/13). Настоящий WebGL2 с библиотекой MINI_THREE_13 (сцена MEMORY_SCENE): куб
// и плоскость с текстурой 1024². Кнопки меняют кубу геометрию, плоскости — текстуру, по желанию с dispose() старой;
// режим «автоматически» делает это сам. Справа — счётчики: записи складов рендерера и живые объекты WebGL по журналу
// recordGl (create* − delete*), байты на GPU; внизу — столбики «байт на GPU» по шагам: без dispose растут, с dispose
// лежат ровно. Рядом — модель gpumemory.ts (сверена в Chrome, gpumemory.test.ts).

import { useEffect, useRef, useState } from 'react';
import { createJournal, recordGl, type Journal } from '../../../engine/webgl';
import { MINI_THREE_13 } from './minithree';
import { MEMORY_SCENE, bytesText, liveFromCalls, mib, simulate, type Action, type Counts } from './gpumemory';

const SIZE = 200;
/** Больше шагов не делаем: без dispose каждая текстура — 4 МиБ настоящей видеопамяти. */
const MAX_STEPS = 24;

interface MemoryApi {
  renderer: { render(s: unknown, c: unknown): void };
  scene: unknown;
  camera: unknown;
  swap(kind: Action['kind'], dispose: boolean): void;
  stores(): { geometries: number; textures: number; programs: number; bytes: number };
}

// eslint-disable-next-line @typescript-eslint/no-implied-eval
const build = new Function('gl', `${MINI_THREE_13}\n${MEMORY_SCENE}\nreturn buildMemoryScene(gl);`) as (
  gl: WebGL2RenderingContext,
) => MemoryApi;

interface Live {
  gl: WebGL2RenderingContext;
  api: MemoryApi;
  journal: Journal;
  names: string[];
}

function snapshot(l: Live): Counts {
  for (const c of l.journal.calls) l.names.push(c.name);
  l.journal.calls.length = 0;                            // журнал прочитан — дальше копим только имена
  return { ...liveFromCalls(l.names), ...l.api.stores() };
}

const ROWS: { label: string; store: keyof Counts | null; gl: keyof Counts | null }[] = [
  { label: 'геометрии', store: 'geometries', gl: null },
  { label: 'буферы', store: null, gl: 'buffers' },
  { label: 'VAO', store: null, gl: 'vaos' },
  { label: 'программы', store: 'programs', gl: 'glPrograms' },
  { label: 'текстуры', store: 'textures', gl: 'glTextures' },
];

function Bars({ history, actions }: { history: Counts[]; actions: Action[] }) {
  const W = 520;
  const H = 130;
  const L = 34;
  const B = 18;
  const top = Math.max(16, ...history.map((h) => mib(h.bytes)));
  const bw = (W - L - 6) / MAX_STEPS;
  const y = (m: number) => H - B - ((H - B - 8) * m) / top;
  const ticks = [0, top / 2, top].map((t) => Math.round(t));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="gm-bars" role="img" aria-label="Байт на GPU по шагам">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W} y1={y(t)} y2={y(t)} className="gm-grid" />
          <text x={L - 4} y={y(t) + 3} className="gm-ax" textAnchor="end">
            {t}
          </text>
        </g>
      ))}
      <text x={2} y={10} className="gm-ax">
        МиБ
      </text>
      {history.map((h, i) => {
        const a = actions[i - 1];
        const cls = !a ? 'gm-bar-start' : a.dispose ? 'gm-bar-ok' : 'gm-bar-leak';
        return (
          <g key={i}>
            <rect x={L + 3 + i * bw} y={y(mib(h.bytes))} width={bw - 3} height={H - B - y(mib(h.bytes))} className={cls} />
            <text x={L + 3 + i * bw + (bw - 3) / 2} y={H - 5} className="gm-ax" textAnchor="middle">
              {!a ? '0' : a.kind === 'geometry' ? 'г' : 'т'}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function GpuMemoryViz({ title }: { title?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live | null>(null);
  const [gen, setGen] = useState(0);
  const [dispose, setDispose] = useState(false);
  const [auto, setAuto] = useState(false);
  const [actions, setActions] = useState<Action[]>([]);
  const [history, setHistory] = useState<Counts[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const raw = el.getContext('webgl2', { antialias: true });
    if (!raw) {
      setError('WebGL2 недоступен в этом браузере');
      return;
    }
    try {
      const journal = createJournal(1e6, false);
      const gl = recordGl(raw, journal);
      const l: Live = { gl, api: build(gl), journal, names: [] };
      l.api.renderer.render(l.api.scene, l.api.camera);
      live.current = l;
      setHistory([snapshot(l)]);
      setActions([]);
    } catch (e) {
      setError((e as Error).message);
    }
    return () => {
      live.current = null;
    };
  }, [gen]);

  const full = history.length > MAX_STEPS - 1;
  const step = (kind: Action['kind']) => {
    const l = live.current;
    if (!l || full) return;
    l.api.swap(kind, dispose);
    l.api.renderer.render(l.api.scene, l.api.camera);
    const counts = snapshot(l);
    setActions((a) => [...a, { kind, dispose }]);
    setHistory((h) => [...h, counts]);
  };
  const stepRef = useRef(step);
  stepRef.current = step;

  useEffect(() => {
    if (!auto) return;
    let n = 0;
    const id = setInterval(() => stepRef.current(n++ % 2 ? 'texture' : 'geometry'), 450);
    return () => clearInterval(id);
  }, [auto]);
  useEffect(() => {
    if (full) setAuto(false);
  }, [full]);

  const now = history.at(-1);
  const model = simulate(actions);
  const same = history.length === model.length && history.every((h, i) => (Object.keys(h) as (keyof Counts)[]).every((k) => h[k] === model[i][k]));
  const start = history[0];
  const leaking = now && start && now.bytes > start.bytes;

  return (
    <figure className="viz gm-viz">
      <figcaption className="viz-title">{title ?? 'Видеопамять: замена объектов с dispose и без'}</figcaption>
      <div className="gm-controls">
        <button className="btn btn-sm" disabled={full || auto} onClick={() => step('geometry')}>
          сменить геометрию куба
        </button>
        <button className="btn btn-sm" disabled={full || auto} onClick={() => step('texture')}>
          сменить текстуру 1024²
        </button>
        <label className="bl-check">
          <input type="checkbox" checked={dispose} onChange={(e) => setDispose(e.target.checked)} /> вызывать dispose() у
          старой
        </label>
        <label className="bl-check">
          <input type="checkbox" checked={auto} disabled={full} onChange={(e) => setAuto(e.target.checked)} /> автоматически
        </label>
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setAuto(false);
            // всё, что было в видеопамяти, отдаём сразу; новый холст — новый контекст
            canvas.current?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
            setGen((g) => g + 1);
          }}
        >
          сначала
        </button>
      </div>
      <pre className="bl-code">
        <code>
          {`const old = plane.material.uniforms.uMap.value;\nplane.material.uniforms.uMap.value = new Texture(pixels, 1024, 1024);\n`}
          {dispose ? 'old.dispose();                       // склад удаляет копию на GPU' : '// dispose() нет — старая текстура остаётся в renderer.textures.map'}
        </code>
      </pre>

      <div className="gm-body">
        <div className="gm-col">
          <canvas key={gen} ref={canvas} width={SIZE} height={SIZE} className="gm-canvas" aria-label="Настоящий WebGL2: куб и плоскость с текстурой" />
          <div className="ts-dim">на экране всегда два объекта, сколько бы шагов ни прошло</div>
        </div>
        <div className="gm-col">
          {error && <div className="ts-bad">{error}</div>}
          {now && (
            <>
              <table className="ts-table gm-table">
                <thead>
                  <tr>
                    <th></th>
                    <th>склад</th>
                    <th>журнал gl</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((r) => (
                    <tr key={r.label} className={start && (r.store ?? r.gl) && now[(r.store ?? r.gl)!] > start[(r.store ?? r.gl)!] ? 'gm-up' : ''}>
                      <th>{r.label}</th>
                      <td>{r.store ? now[r.store] : '—'}</td>
                      <td>{r.gl ? now[r.gl] : '—'}</td>
                    </tr>
                  ))}
                  <tr className={leaking ? 'gm-up' : ''}>
                    <th>байт на GPU</th>
                    <td colSpan={2}>
                      <b>{bytesText(now.bytes)}</b>
                      {start && now.bytes !== start.bytes && <> (+{bytesText(now.bytes - start.bytes)})</>}
                    </td>
                  </tr>
                </tbody>
              </table>
              <div className="ts-dim">
                склад — записи Map в renderer.geometries / programs / textures; журнал gl — сколько раз вызван
                create…, минус сколько раз delete…
              </div>
              <div className="ts-dim">
                куб — {bytesText(648)} (24 вершины × 6 чисел × 4 Б + 36 индексов × 2 Б), текстура 1024 × 1024 × 4 Б = 4 МиБ
              </div>
              <div className="gm-line">
                шагов: {actions.length} из {MAX_STEPS - 1}; модель gpumemory.ts:{' '}
                {same ? <span className="ts-ok">совпадает со всеми шагами</span> : <span className="ts-bad">расходится</span>}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="gm-history">
        <div className="ts-dim">
          байт на GPU после каждого шага: <span className="gm-key gm-bar-leak" /> без dispose,{' '}
          <span className="gm-key gm-bar-ok" /> с dispose; г — геометрия, т — текстура
        </div>
        <Bars history={history} actions={actions} />
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {full
            ? 'Хватит: дальше без dispose это уже настоящая утечка видеопамяти этой вкладки. Нажми «сначала» — контекст будет потерян (loseContext), и браузер освободит всё разом.'
            : leaking
              ? 'Старые объекты JavaScript уже не нужны, но Map склада держит ссылку на них, а видеокарта — их копии. Сборщик мусора сюда не дотянется: освобождает только dispose().'
              : 'Нажми «сменить текстуру» несколько раз без dispose, потом включи dispose — столбики перестанут расти.'}
        </div>
      </div>
    </figure>
  );
}
