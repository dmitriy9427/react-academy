import { useEffect, useMemo, useRef, useState } from 'react';
import { Plane, planeGeom, type PlaneGeom } from '../math/Plane';
import { fmt, type M3, type V2 } from '../math/math2d';
import { addTo, attachTo, refreshAncestors, snapshot, worldMatrix, worldPos, worldToLocal, type Sg, type SgNode } from './scenegraph';

type Mode = 'hierarchy' | 'reparent' | 'stale';
type Op = { kind: 'add' | 'attach'; moon: SgNode; from: V2 } | null;

/** Какие узлы — меши (рисуются кругом), какие — пустые Object3D (крестик). */
const MESH: Record<string, { r: number; cls: string; name: string }> = {
  sun: { r: 0.6, cls: 'sg-sun', name: 'sunMesh' },
  earth: { r: 0.6, cls: 'sg-earth', name: 'earthMesh' },
  moon: { r: 0.6, cls: 'sg-moon', name: 'moonMesh' },
};
const NAME: Record<string, string> = { solar: 'solarSystem', sun: 'sunMesh', orbit: 'earthOrbit', earth: 'earthMesh', moon: 'moonMesh' };
const ORDER = ['solar', 'sun', 'orbit', 'earth', 'moon'];

function build(t: number, sunScale: number, wrong: boolean, earthPos: V2, op: Op): Sg {
  const sg: Sg = {
    solar: { id: 'solar', parent: null, pos: [0, 0], rot: t, scale: 1 },
    sun: { id: 'sun', parent: 'solar', pos: [0, 0], rot: 0, scale: sunScale },
    orbit: { id: 'orbit', parent: wrong ? 'sun' : 'solar', pos: earthPos, rot: t * 3, scale: 1 },
    earth: { id: 'earth', parent: 'orbit', pos: [0, 0], rot: 0, scale: 0.75 },
    moon: { id: 'moon', parent: wrong ? 'earth' : 'orbit', pos: [1.3, 0], rot: 0, scale: 0.35 },
  };
  if (op) sg.moon = op.moon;
  return sg;
}

/** (x, y) плоскости → (x, z) three: z = −y. */
const xz = ([x, y]: V2) => `(${fmt(x, 1)}, ${fmt(-y || 0, 1)})`;

function Body({ geom, id, m, ghost }: { geom: PlaneGeom; id: string; m: M3; ghost?: boolean }) {
  const p: V2 = [m[2], m[5]];
  const s = Math.hypot(m[0], m[3]);
  const ax: V2 = [p[0] + 0.7 * m[0], p[1] + 0.7 * m[3]];
  const mesh = MESH[id];
  const cls = ghost ? 'sg-ghost' : '';
  if (mesh) {
    const r = Math.max(2, mesh.r * s * (geom.size / (2 * geom.range)));
    return (
      <g className={cls}>
        <circle cx={geom.x(p[0])} cy={geom.y(p[1])} r={r} className={`sg-mesh ${mesh.cls}`} />
        <line x1={geom.x(p[0])} y1={geom.y(p[1])} x2={geom.x(ax[0])} y2={geom.y(ax[1])} className="sg-axis" />
      </g>
    );
  }
  const k = 5;
  return (
    <g className={`sg-pivot ${cls}`}>
      <line x1={geom.x(p[0]) - k} y1={geom.y(p[1])} x2={geom.x(p[0]) + k} y2={geom.y(p[1])} />
      <line x1={geom.x(p[0])} y1={geom.y(p[1]) - k} x2={geom.x(p[0])} y2={geom.y(p[1]) + k} />
      <line x1={geom.x(p[0])} y1={geom.y(p[1])} x2={geom.x(ax[0])} y2={geom.y(ax[1])} className="sg-axis" />
    </g>
  );
}

/**
 * Граф сцены three.js, вид сверху: шарниры и масштаб (hierarchy), add против attach (reparent),
 * устаревший matrixWorld до рендера (stale). Модель — scenegraph.ts, сверена с настоящим three в тесте.
 */
export function SceneGraphViz({ initial = 'hierarchy', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [t, setT] = useState(0.6);
  const [playing, setPlaying] = useState(false);
  const [sunScale, setSunScale] = useState(1.5);
  const [wrong, setWrong] = useState(false);
  const [earthPos, setEarthPos] = useState<V2>([3, 0]);
  const [op, setOp] = useState<Op>(null);
  const [cache, setCache] = useState<Record<string, M3> | null>(null);
  const [lastCall, setLastCall] = useState('');
  const geom = planeGeom(5);

  const sg = useMemo(() => build(t, sunScale, wrong, earthPos, mode === 'reparent' ? op : null), [t, sunScale, wrong, earthPos, op, mode]);

  // ▶: время идёт от настоящих кадров, шаг не зависит от частоты экрана
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = (now: number) => {
      const dt = last.current === null ? 0 : Math.min(0.1, (now - last.current) / 1000);
      last.current = now;
      setT((v) => (v + dt * 0.5) % (Math.PI * 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      last.current = null;
    };
  }, [playing]);

  const switchMode = (m: Mode) => {
    setMode(m);
    setOp(null);
    setLastCall('');
    if (m === 'stale') {
      setPlaying(false);
      setWrong(false);
      setCache(snapshot(build(t, sunScale, false, earthPos, null)));
    } else setCache(null);
  };

  const orbitParent = sg.orbit.parent;
  const handles =
    mode === 'reparent'
      ? []
      : [
          {
            id: 'orbit',
            at: worldPos(sg, 'orbit'),
            label: 'earthOrbit',
            className: 'mp-tone-c',
            onChange: (update: (old: V2) => V2) => {
              // ручка в мировых координатах; position — в пространстве родителя
              const world = update(worldPos(sg, 'orbit'));
              setEarthPos(worldToLocal(sg, orbitParent, world));
            },
          },
        ];

  const doOp = (kind: 'add' | 'attach') => {
    const base = build(t, sunScale, wrong, earthPos, null);
    const next = kind === 'add' ? addTo(base, 'moon', 'solar') : attachTo(base, 'moon', 'solar');
    setOp({ kind, moon: next.moon, from: worldPos(base, 'moon') });
  };

  const stale = (id: string) => cache !== null && cache[id].some((v, i) => Math.abs(v - worldMatrix(sg, id)[i]) > 1e-9);
  const shown = (id: string): M3 => (cache ? cache[id] : worldMatrix(sg, id));

  const noteText = {
    hierarchy: wrong
      ? `Ошибка: earthOrbit — ребёнок sunMesh. Масштаб Солнца ×${fmt(sunScale, 1)} умножил и расстояние до Земли, и её размер: мир ребёнка = мир родителя · local. Подвигайте «масштаб Солнца» — Земля уезжает.`
      : 'Каждый узел хранит только свои числа относительно родителя (local). Мировая матрица — произведение по цепочке: solarSystem · earthOrbit · earthMesh. Поворот шарнира earthOrbit крутит Луну вокруг Земли, поворот solarSystem несёт всю систему вокруг Солнца. Масштаб Солнца не трогает никого: он у меша-листа.',
    reparent: op
      ? op.kind === 'add'
        ? 'add: local Луны остались прежними (1.3, 0) — но теперь это «1.3 от центра solarSystem», и Луна прыгнула к Солнцу. Пунктир — где она была.'
        : 'attach: three посчитал новые local = (мир родителя)⁻¹ · мир Луны. В мире Луна осталась на месте, но теперь вращается вместе с solarSystem, а не вокруг Земли — запустите ▶.'
      : 'Пересадим Луну из earthOrbit в solarSystem. add оставляет local-числа (объект прыгает), attach пересчитывает их так, чтобы мировое положение сохранилось.',
    stale: 'Сплошные фигуры — то, что лежит в matrixWorld (и что нарисовал последний кадр). Пунктир — где объект окажется по его position сейчас. Сдвиньте earthOrbit: position меняется сразу, matrixWorld — только после updateMatrixWorld (его вызывает renderer.render) или для одной цепочки предков — getWorldPosition.',
  }[mode];

  return (
    <figure className="viz scene-graph-viz">
      <figcaption className="viz-title">{title ?? 'Граф сцены three.js: вид сверху'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['hierarchy', 'шарниры и масштаб'],
            ['reparent', 'add против attach'],
            ['stale', 'matrixWorld до рендера'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => switchMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="mp-body">
        <Plane geom={geom} label="Сцена, вид сверху" handles={handles} axes={['x', '−z']}>
          {ORDER.filter((id) => sg[id].parent).map((id) => {
            const a = cache ? [shown(id)[2], shown(id)[5]] : worldPos(sg, id);
            const pm = shown(sg[id].parent!);
            return <line key={`l-${id}`} x1={geom.x(pm[2])} y1={geom.y(pm[5])} x2={geom.x(a[0])} y2={geom.y(a[1])} className="sg-link" />;
          })}
          {mode === 'stale' && ORDER.filter(stale).map((id) => <Body key={`g-${id}`} geom={geom} id={id} m={worldMatrix(sg, id)} ghost />)}
          {mode === 'reparent' && op && (
            <>
              <circle cx={geom.x(op.from[0])} cy={geom.y(op.from[1])} r={6} className="sg-was" />
              <line x1={geom.x(op.from[0])} y1={geom.y(op.from[1])} x2={geom.x(worldPos(sg, 'moon')[0])} y2={geom.y(worldPos(sg, 'moon')[1])} className="sg-jump" />
            </>
          )}
          {ORDER.map((id) => (
            <Body key={id} geom={geom} id={id} m={shown(id)} />
          ))}
        </Plane>
        <div className="mp-side">
          {mode !== 'stale' && (
            <div className="sg-controls">
              <label className="sg-slider">
                <span>время t</span>
                <input type="range" min={0} max={6.28} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label="Время" />
                <button className="btn btn-ghost" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Пауза' : 'Запустить время'}>
                  {playing ? '⏸' : '▶'}
                </button>
              </label>
              {mode === 'hierarchy' && (
                <>
                  <label className="sg-slider">
                    <span>масштаб Солнца</span>
                    <input type="range" min={0.5} max={3} step={0.1} value={sunScale} onChange={(e) => setSunScale(Number(e.target.value))} aria-label="Масштаб Солнца" />
                    <span className="sg-val">×{fmt(sunScale, 1)}</span>
                  </label>
                  <label className="sg-check">
                    <input type="checkbox" checked={wrong} onChange={(e) => setWrong(e.target.checked)} />
                    вешать детей на меши (sunMesh.add(earthOrbit), earthMesh.add(moonMesh))
                  </label>
                </>
              )}
              {mode === 'reparent' && (
                <div className="mp-presets">
                  <button className="btn btn-ghost" onClick={() => doOp('add')}>
                    solarSystem.add(moonMesh)
                  </button>
                  <button className="btn btn-ghost" onClick={() => doOp('attach')}>
                    solarSystem.attach(moonMesh)
                  </button>
                  <button className="btn btn-ghost" onClick={() => setOp(null)} disabled={!op}>
                    вернуть
                  </button>
                </div>
              )}
            </div>
          )}
          {mode === 'stale' && (
            <div className="mp-presets">
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setEarthPos(([x, y]) => [x - 1 < -3.5 ? 3 : x - 1, y]);
                  setLastCall('earthOrbit.position.x -= 1');
                }}
              >
                earthOrbit.position.x -= 1
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setCache((c) => refreshAncestors(sg, c ?? snapshot(sg), 'orbit'));
                  setLastCall('earthOrbit.getWorldPosition(v)');
                }}
              >
                earthOrbit.getWorldPosition(v)
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  setCache(snapshot(sg));
                  setLastCall('renderer.render(scene, camera)');
                }}
              >
                renderer.render(scene, camera)
              </button>
            </div>
          )}
          <table className="sg-table">
            <thead>
              <tr>
                <th>узел</th>
                <th>родитель</th>
                <th>position</th>
                <th>rot.y</th>
                <th>scale</th>
                <th>{mode === 'stale' ? 'matrixWorld' : 'мир (x, z)'}</th>
              </tr>
            </thead>
            <tbody>
              {ORDER.map((id) => {
                const n = sg[id];
                const isStale = mode === 'stale' && stale(id);
                return (
                  <tr key={id} className={(op && id === 'moon') || isStale ? 'sg-hot' : ''}>
                    <td>
                      <code>{NAME[id]}</code>
                    </td>
                    <td>{n.parent ? NAME[n.parent] : 'scene'}</td>
                    <td>{xz(n.pos)}</td>
                    <td>{fmt(n.rot, 2)}</td>
                    <td>{fmt(n.scale, 2)}</td>
                    <td>
                      {mode === 'stale' ? (
                        <>
                          {xz([shown(id)[2], shown(id)[5]])} {isStale ? <span className="sg-bad">устарел</span> : <span className="sg-ok">✓</span>}
                        </>
                      ) : (
                        xz(worldPos(sg, id))
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {mode === 'stale' && lastCall && (
            <div className="sg-call">
              последний вызов: <code>{lastCall}</code>
            </div>
          )}
        </div>
      </div>
      <div className="viz-note">{noteText}</div>
    </figure>
  );
}
