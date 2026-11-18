import { useEffect, useState } from 'react';
import {
  FRAMES,
  frameCost,
  hasClock,
  HOSTS,
  MODES,
  rendersTotal,
  SCORE_EVERY,
  scoreChanges,
  staticOf,
  totalCost,
  codeOf,
  type Comp,
  type Config,
  type Mode,
} from './rendercost';

// Урок 41/07: что перерисовывается, когда N кораблей качаются каждый кадр. Слева — дерево компонентов (подсвечены
// те, что React вызвал на текущем кадре), справа — счёт работы за кадр и за секунду (60 кадров), снизу — как это
// написано. Модель — rendercost.ts (сверена с настоящим R3F 9 + React 19 + zustand 5 в rendercost.test.ts).

const NS = [10, 100, 1000];
const SHOWN_SHIPS = 2;

function num(n: number) {
  return n.toLocaleString('ru-RU');
}

function Node({
  name,
  depth,
  hot,
  total,
  tags,
  note,
}: {
  name: string;
  depth: number;
  hot: boolean;
  total?: number;
  tags?: string[];
  note?: string;
}) {
  return (
    <div className={`rf-rc-node ${hot ? 'hot' : ''}`} style={{ paddingLeft: depth * 16 }}>
      <span className="rf-rc-name">{name}</span>
      {tags?.map((t) => (
        <span key={t} className="rf-rc-tag">
          {t}
        </span>
      ))}
      {total !== undefined && <span className="rf-rc-count">{total > 0 ? `${num(total)} за 60 кадров` : 'не перерисован'}</span>}
      {note && <div className="rf-rc-note">{note}</div>}
    </div>
  );
}

export function RenderCostViz({ title }: { title?: string }) {
  const [mode, setMode] = useState<Mode>('rootState');
  const [n, setN] = useState(100);
  const [memo, setMemo] = useState(false);
  const [frame, setFrame] = useState(1);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setFrame((f) => (f % FRAMES) + 1), 250);
    return () => clearInterval(id);
  }, [playing]);

  const cfg: Config = { mode, n, memo };
  const now = frameCost(cfg, frame);
  const sum = totalCost(cfg);
  const st = staticOf(cfg);
  const hot = (c: Comp) => now.renders[c] > 0;
  const per = (c: Comp) => sum.renders[c];
  const ships = mode !== 'instanced';
  const shipTags: string[] = [];
  if (mode === 'shipState') shipTags.push('useState', 'useFrame');
  if (mode === 'storeSelector') shipTags.push('useStore(селектор)');
  if (mode === 'storeTransient') shipTags.push('useFrame', 'getState', 'ref');
  if (mode === 'refs') shipTags.push('useFrame', 'ref');
  const fleetTags: string[] = [];
  if (mode === 'manager') fleetTags.push('useFrame', 'рефы кораблей');
  if (mode === 'instanced') fleetTags.push('useFrame', 'setMatrixAt');
  const memoTag = memo ? ['memo'] : [];

  const rows: { label: string; now: number; sum: number; note: string }[] = [
    { label: 'вызовов компонентов', now: rendersTotal(now), sum: rendersTotal(sum), note: 'функции компонентов, которые React вызвал' },
    {
      label: 'commitUpdate',
      now: now.commitUpdates,
      sum: sum.commitUpdates,
      note: 'host-элементы перерисованных компонентов: R3F сравнивает их пропсы (41/06)',
    },
    { label: '…из них с изменением', now: now.applied, sum: sum.applied, note: 'applyProps записал position или scale' },
    { label: 'колбэков useFrame', now: now.frameCallbacks, sum: sum.frameCallbacks, note: `${st.subscribers} подписчиков × кадр` },
    { label: 'записей в three из кадра', now: now.mutations, sum: sum.mutations, note: 'мутации position.y, setMatrixAt, needsUpdate' },
  ];

  return (
    <figure className="viz rf-rc">
      <figcaption className="viz-title">{title ?? 'Цена кадра: кто перерисовывается, когда N кораблей качаются'}</figcaption>
      <div className="rf-rc-modes" role="radiogroup" aria-label="Способ движения">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="radio"
            aria-checked={mode === m.id}
            className={`btn ${mode === m.id ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setMode(m.id)}
            title={m.short}
          >
            {m.label}
          </button>
        ))}
      </div>
      <div className="rf-rc-controls">
        <label>
          N кораблей{' '}
          <select value={n} onChange={(e) => setN(Number(e.target.value))}>
            {NS.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="rf-js-check">
          <input type="checkbox" checked={memo} onChange={(e) => setMemo(e.target.checked)} /> <code>memo</code> у Hud и Engine
        </label>
        <span className="rf-rc-frame">
          кадр <b>{frame}</b> из {FRAMES}
          {scoreChanges(frame) && <span className="rf-rc-score"> · счёт изменился</span>}
        </span>
        <button className="btn btn-ghost" onClick={() => setFrame((f) => (f % FRAMES) + 1)}>
          кадр +1
        </button>
        <button className="btn btn-ghost" onClick={() => setFrame((f) => (f % FRAMES < SCORE_EVERY ? SCORE_EVERY : FRAMES))}>
          к кадру со счётом
        </button>
        <button className="btn btn-ghost" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'пауза' : 'играть'}
        </button>
      </div>

      <div className="rf-rc-cols">
        <div className="rf-js-col">
          <div className="rf-js-h">Дерево компонентов (подсвечены вызванные на этом кадре)</div>
          <div className="rf-rc-tree">
            <Node
              name="Scene"
              depth={0}
              hot={hot('Scene')}
              total={per('Scene')}
              tags={mode === 'rootState' ? ['useState', 'useFrame'] : []}
            />
            <Node
              name="Hud"
              depth={1}
              hot={hot('Hud')}
              total={per('Hud')}
              tags={[...(mode === 'rootState' ? memoTag : []), ...(mode === 'rootState' ? ['score — пропс'] : ['useStore(s ⇒ s.score)'])]}
            />
            {hasClock(mode) && (
              <Node
                name="Clock"
                depth={1}
                hot={false}
                total={per('Clock')}
                tags={['useFrame']}
                note={
                  mode === 'storeSelector' || mode === 'storeTransient'
                    ? 'каждый кадр useStore.setState({ t }); на 30-м и 60-м — score'
                    : 'на 30-м и 60-м кадре useStore.setState({ score })'
                }
              />
            )}
            <Node name="Fleet" depth={1} hot={hot('Fleet')} total={per('Fleet')} tags={fleetTags} />
            {ships ? (
              <>
                {Array.from({ length: SHOWN_SHIPS }, (_, i) => (
                  <div key={i}>
                    <Node name={`Ship i=${i}`} depth={2} hot={hot('Ship')} tags={shipTags} />
                    <Node name="Engine" depth={3} hot={hot('Engine')} tags={memoTag} />
                  </div>
                ))}
                <Node
                  name={`… ещё ${num(n - SHOWN_SHIPS)} Ship + Engine`}
                  depth={2}
                  hot={hot('Ship')}
                  note={`всего за 60 кадров: Ship ${num(per('Ship'))}, Engine ${num(per('Engine'))}`}
                />
              </>
            ) : (
              <Node name={`<instancedMesh count=${n}>`} depth={2} hot={false} note="компонентов кораблей нет: N матриц в одном атрибуте" />
            )}
          </div>
        </div>

        <div className="rf-js-col">
          <div className="rf-js-h">Работа React и R3F</div>
          <table className="rf-rc-table">
            <thead>
              <tr>
                <th />
                <th>этот кадр</th>
                <th>за 60 кадров</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} title={r.note}>
                  <td>
                    {r.label}
                    <div className="rf-rc-note">{r.note}</div>
                  </td>
                  <td className={r.now > 0 ? 'hot' : ''}>{num(r.now)}</td>
                  <td>{num(r.sum)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rf-rc-static">
            <span>
              объектов three в сцене: <b>{num(st.objects)}</b>
            </span>
            <span>
              вызовов отрисовки: <b>{num(st.drawCalls)}</b>
            </span>
          </div>
          <p className="viz-note">
            host-элементов: Scene {HOSTS.Scene} (свет), Hud {HOSTS.Hud}, Fleet {HOSTS.Fleet}, Ship {HOSTS.Ship}, Engine {HOSTS.Engine}.
          </p>
        </div>
      </div>

      <div className="rf-js-col rf-rc-code-col">
        <div className="rf-js-h">Как написано</div>
        <pre className="rf-rc-code">{codeOf(cfg)}</pre>
      </div>
      <p className="viz-note">
        Числа сверены с настоящим R3F 9, React 19 и zustand 5: та же сцена, 60 кадров по 1/60 с — счётчики рендеров, записи
        <code> applyProps</code>, подписчики <code>useFrame</code>, объекты и меши совпадают во всех режимах.
      </p>
    </figure>
  );
}
