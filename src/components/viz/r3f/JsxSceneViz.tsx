import { useState } from 'react';
import { commit, INITIAL, jsxLines, mount, mutate, type Controls, type Obj, type Op, type World } from './jsxscene';

// Урок 41/01: JSX слева, справа — что R3F по сути выполнил с объектами three в этом коммите, и сами объекты.
// Модель — jsxscene.ts (сверена с настоящим R3F 9 в jsxscene.test.ts).

const KIND_LABEL: Record<Op['kind'], string> = {
  create: 'создать',
  set: 'пропс',
  attach: 'attach',
  add: 'в граф',
  remove: 'из графа',
  detach: 'detach',
  dispose: 'dispose',
  skip: 'пропуск',
  mutate: 'useFrame',
  lost: 'потеряно',
};

const HEX: Record<string, string> = { tomato: '#ff6347', royalblue: '#4169e1', gold: '#ffd700' };

interface Snapshot {
  controls: Controls;
  world: World;
  ops: Op[];
  /** Строки JSX, которые изменились в этом коммите. */
  changed: string[];
  title: string;
  n: number;
}

function start(): Snapshot {
  const { world, ops } = mount(INITIAL);
  return { controls: INITIAL, world, ops, changed: jsxLines(INITIAL).map((l) => l.id), title: 'Первый рендер: монтирование', n: 1 };
}

function ScenePicture({ world }: { world: World }) {
  // Вид сбоку: 1 единица = 24 px, пол — y = −0.5 (низ куба при y = 0).
  const W = 240;
  const H = 130;
  const U = 24;
  const X0 = 80;
  const Y0 = 96;
  const live = world.objects.filter((o) => o.live);
  const mesh = (label: string) => live.find((o) => o.label === label && o.cls === 'Mesh');
  const geo = (label: string) => live.find((o) => o.label === `${label}.geometry`);
  const mat = (label: string) => live.find((o) => o.label === `${label}.material`);
  const box = mesh('box');
  const ball = mesh('ball');
  return (
    <svg className="rf-js-pic" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Сцена сбоку">
      <line x1={8} x2={W - 8} y1={Y0 + U / 2} y2={Y0 + U / 2} className="rf-js-floor" />
      <text x={10} y={14} className="rf-js-axis">
        вид сбоку, клетка = 1
      </text>
      {Array.from({ length: 9 }, (_, i) => (
        <line key={i} x1={X0 + (i - 3) * U} x2={X0 + (i - 3) * U} y1={20} y2={Y0 + U / 2} className="rf-js-grid" />
      ))}
      {box && geo('box') && (
        <rect
          x={X0 + (box.position![0] - (geo('box')!.args[0] * box.scale!) / 2) * U}
          y={Y0 - (box.position![1] + box.scale! / 2) * U}
          width={geo('box')!.args[0] * box.scale! * U}
          height={box.scale! * U}
          fill={HEX[mat('box')?.color ?? 'tomato']}
          className="rf-js-obj"
        />
      )}
      {ball && <circle cx={X0 + ball.position![0] * U} cy={Y0 - ball.position![1] * U} r={0.5 * U} fill={HEX.gold} className="rf-js-obj" />}
      <circle cx={X0} cy={Y0} r={2} className="rf-js-origin" />
    </svg>
  );
}

function ObjRow({ o, world }: { o: Obj; world: World }) {
  const inScene = o.live;
  const parts: string[] = [];
  if (o.position) parts.push(`position (${o.position.join(', ')})`);
  if (o.scale !== undefined) parts.push(`scale ${o.scale}`);
  if (o.color) parts.push(`color ${o.color}`);
  const mutated = o.label === 'box' && world.mutatedX !== null && inScene;
  return (
    <li className={`rf-js-objrow ${inScene ? '' : 'gone'} ${o.disposed ? 'disposed' : ''}`}>
      <span className="rf-js-id">#{o.id}</span> <b>{o.cls}</b>
      {o.args.length > 0 && <span className="rf-js-args">({o.args.join(', ')})</span>} <span className="rf-js-label">{o.label}</span>
      {parts.length > 0 && <div className="rf-js-fields">{parts.join(' · ')}</div>}
      {mutated && <div className="rf-js-mut">x = 2 выставлен мутацией, в JSX его нет</div>}
      {!inScene && <div className="rf-js-fields">{o.disposed ? 'dispose() — видеопамять освобождена' : o.cls === 'Mesh' ? 'вне сцены (своей видеопамяти у Mesh нет)' : 'вне сцены, dispose() не вызван'}</div>}
    </li>
  );
}

export function JsxSceneViz({ title }: { title?: string }) {
  const [snap, setSnap] = useState<Snapshot>(start);
  const c = snap.controls;

  const change = (patch: Partial<Controls>, what: string) => {
    const next = { ...c, ...patch };
    const before = new Map(jsxLines(c).map((l) => [l.id, l.text]));
    const changed = jsxLines(next)
      .filter((l) => before.get(l.id) !== l.text)
      .map((l) => l.id);
    const { world, ops } = commit(snap.world, next);
    setSnap({ controls: next, world, ops, changed, title: what, n: snap.n + 1 });
  };
  const rerender = () => {
    const { world, ops } = commit(snap.world, c);
    setSnap({ ...snap, world, ops, changed: [], title: 'Родитель перерисовался, JSX тот же (новые массивы)', n: snap.n + 1 });
  };
  const doMutate = () => {
    const { world, ops } = mutate(snap.world);
    setSnap({ ...snap, world, ops, changed: [], title: 'Кадр: useFrame мутирует объект (коммита нет)' });
  };

  const seg = <K extends keyof Controls>(key: K, values: Controls[K][], label: string, show: (v: Controls[K]) => string = String) => (
    <div className="mp-tabs" role="group" aria-label={label}>
      <span className="gm-fs-label">{label}</span>
      {values.map((v) => (
        <button
          key={String(v)}
          className={`btn btn-ghost ${c[key] === v ? 'active' : ''}`}
          aria-pressed={c[key] === v}
          disabled={!c.box && key !== 'ball'}
          onClick={() => c[key] !== v && change({ [key]: v } as Partial<Controls>, `${label}: ${show(c[key])} → ${show(v)}`)}
        >
          {show(v)}
        </button>
      ))}
    </div>
  );

  const objects = [...snap.world.objects].sort((a, b) => Number(b.live) - Number(a.live) || a.id - b.id);

  return (
    <figure className="viz rf-js">
      <figcaption className="viz-title">{title ?? 'Что R3F делает с JSX: коммит за коммитом'}</figcaption>

      <div className="rf-js-controls">
        {seg('y', [0, 1, 2], 'position y')}
        {seg('scale', [1, 2], 'scale')}
        {seg('color', ['tomato', 'royalblue'], 'color')}
        {seg('width', [1, 2], 'args', (v) => `[${v}, 1, 1]`)}
        <div className="mp-tabs" role="group" aria-label="Состав">
          <label className="rf-js-check">
            <input type="checkbox" checked={c.box} onChange={() => change({ box: !c.box }, c.box ? 'Убрали куб из JSX' : 'Вернули куб в JSX')} /> куб
          </label>
          <label className="rf-js-check">
            <input type="checkbox" checked={c.ball} onChange={() => change({ ball: !c.ball }, c.ball ? 'Убрали шар' : 'Добавили шар')} /> шар
          </label>
          <label className="rf-js-check">
            <input
              type="checkbox"
              checked={c.keep}
              disabled={!c.box}
              onChange={() => change({ keep: !c.keep }, c.keep ? 'Убрали dispose={null}' : 'Добавили dispose={null}')}
            />{' '}
            <code>dispose={'{null}'}</code>
          </label>
        </div>
        <div className="mp-tabs" role="group" aria-label="Действия">
          <button className="btn btn-ghost" onClick={rerender}>
            ↻ ререндер без изменений
          </button>
          <button className="btn btn-ghost" onClick={doMutate} disabled={!c.box}>
            useFrame: x = 2
          </button>
          <button className="btn btn-ghost" onClick={() => setSnap(start())}>
            ⟲ заново
          </button>
        </div>
      </div>

      <div className="rf-js-cols">
        <div className="rf-js-col rf-js-jsx">
          <div className="rf-js-h">JSX компонента</div>
          <pre className="rf-js-code">
            {jsxLines(c).map((l) => (
              <div key={l.id} className={snap.changed.includes(l.id) ? 'chg' : ''}>
                {l.text}
              </div>
            ))}
          </pre>
          <ScenePicture world={snap.world} />
        </div>
        <div className="rf-js-col">
          <div className="rf-js-h">Объекты three</div>
          <ul className="rf-js-objs">
            {objects.map((o) => (
              <ObjRow key={o.id} o={o} world={snap.world} />
            ))}
          </ul>
        </div>
        <div className="rf-js-col rf-js-ops-col">
          <div className="rf-js-h">
            {snap.ops[0]?.kind === 'mutate' ? 'Без коммита' : `Коммит ${snap.n}`}: {snap.title}
          </div>
          <ol className="rf-js-ops">
            {snap.ops.map((op, i) => (
              <li key={i} className={`rf-js-op k-${op.kind}`}>
                <span className="rf-js-kind">{KIND_LABEL[op.kind]}</span>
                <code>{op.code}</code>
                <div className="rf-js-note">{op.note}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="viz-note">
        Номер <b>#id</b> — один и тот же объект в памяти. Пропсы меняют поля существующего объекта; новый номер появляется,
        только когда объект создан заново (первый рендер, смена <code>args</code>, элемент вернули в JSX).
      </p>
    </figure>
  );
}
