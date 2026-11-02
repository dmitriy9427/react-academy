import { useRef, useState, type Dispatch, type KeyboardEvent, type ReactNode, type SetStateAction } from 'react';
import { fmt } from './math2d';
import {
  cameraBasis,
  depthStep,
  frustumView,
  fromView,
  insideNdc,
  ndcZAt,
  screenToRay,
  toClip,
  toDepth,
  toNdc,
  toScreenX,
  toView,
  type Basis2,
  type Camera2,
  type XZ,
} from './spaces';

type Mode = 'chain' | 'depth';

const SCREEN_W = 800;
/** Объект — «домик» в локальных координатах; вершина P (кончик крыши) отслеживается по всей цепочке. */
const SHAPE: XZ[] = [[-0.7, 0.6], [0.7, 0.6], [0.7, -0.3], [0, -0.9], [-0.7, -0.3]];
const P_INDEX = 3;

const modelToWorld = (pos: XZ, angleDeg: number, p: XZ): XZ => {
  const a = (angleDeg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [pos[0] + c * p[0] - s * p[1], pos[1] + s * p[0] + c * p[1]];
};

const pts = (list: XZ[], map: (p: XZ) => [number, number]) => list.map((p) => map(p).join(',')).join(' ');

/** Вид сверху на мир: x вправо, z вниз (на зрителя), как если смотреть с +y. */
const WORLD = { size: 300, range: 6 };
const wx = (x: number) => WORLD.size / 2 + (x * WORLD.size) / (2 * WORLD.range);
const wz = (z: number) => WORLD.size / 2 + (z * WORLD.size) / (2 * WORLD.range);
const toW = (p: XZ): [number, number] => [wx(p[0]), wz(p[1])];
const clampR = (v: number) => Math.min(WORLD.range, Math.max(-WORLD.range, Math.round(v * 10) / 10));

interface Handle {
  id: string;
  at: XZ;
  label: string;
  tone: string;
  set: (update: (old: XZ) => XZ) => void;
}

function WorldPanel({ handles, children }: { handles: Handle[]; children: ReactNode }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Handle | null>(null);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const h = drag.current;
    const ctm = svgRef.current?.getScreenCTM();
    if (!h || !ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const k = (2 * WORLD.range) / WORLD.size;
    const next: XZ = [clampR((p.x - WORLD.size / 2) * k), clampR((p.y - WORLD.size / 2) * k)];
    h.set(() => next);
  };
  const onKey = (h: Handle) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.5;
    // на экране z растёт вниз, поэтому «вверх» — это −z
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    h.set((old) => [clampR(old[0] + d[0]), clampR(old[1] + d[1])]);
  };
  const grid = [];
  for (let i = -WORLD.range; i <= WORLD.range; i++) {
    const cls = i === 0 ? 'mp-axis' : 'mp-grid';
    grid.push(
      <g key={i}>
        <line x1={wx(i)} y1={0} x2={wx(i)} y2={WORLD.size} className={cls} />
        <line x1={0} y1={wz(i)} x2={WORLD.size} y2={wz(i)} className={cls} />
      </g>,
    );
  }
  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WORLD.size} ${WORLD.size}`}
      className="mp-svg"
      role="group"
      aria-label="Мировое пространство, вид сверху"
      onPointerMove={onMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {grid}
      <text x={WORLD.size - 4} y={wz(0) - 5} textAnchor="end" className="mp-tick">x</text>
      <text x={wx(0) + 6} y={WORLD.size - 6} className="mp-tick">+z</text>
      <text x={6} y={14} className="mp-tick">world, вид сверху (с +y)</text>
      {children}
      {handles.map((h) => (
        <g key={h.id}>
          <circle
            cx={wx(h.at[0])}
            cy={wz(h.at[1])}
            r={8}
            className={`mp-handle ${h.tone}`}
            tabIndex={0}
            role="slider"
            aria-label={`${h.label}: x ${fmt(h.at[0], 1)}, z ${fmt(h.at[1], 1)}. Стрелки двигают на 0.5, Shift — на 1`}
            aria-valuenow={h.at[0]}
            onPointerDown={(e) => {
              drag.current = h;
              svgRef.current?.setPointerCapture(e.pointerId);
            }}
            onKeyDown={onKey(h)}
          />
          <text x={wx(h.at[0]) + 10} y={wz(h.at[1]) - 9} className="mp-hlabel">
            {h.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** View-пространство: камера внизу по центру, смотрит вверх (−z); масштаб подбирается так, чтобы влезла пирамида. */
function viewGeom(cam: Camera2, w: number, h: number) {
  const corners = frustumView(cam);
  const halfW = Math.max(...corners.map((c) => Math.abs(c[0])));
  const k = Math.min((h - 24) / cam.far, (w / 2 - 8) / halfW);
  return { k, map: (p: XZ): [number, number] => [w / 2 + p[0] * k, h - 12 + p[1] * k] };
}

/** NDC: квадрат [−1, 1]²; x вправо, z вверх (ближняя плоскость −1 внизу, дальняя +1 вверху). */
const NDC = { size: 200, pad: 30 };
const ndcMap = (p: XZ): [number, number] => {
  const half = (NDC.size - 2 * NDC.pad) / 2;
  return [NDC.size / 2 + p[0] * half, NDC.size / 2 - p[1] * half];
};

const DEPTH_LINES = 8;

function depthDistances(cam: Camera2) {
  return Array.from({ length: DEPTH_LINES + 1 }, (_, i) => cam.near + ((cam.far - cam.near) * i) / DEPTH_LINES);
}

function ViewPanel({ cam, w, h, children }: { cam: Camera2; w: number; h: number; children?: (map: (p: XZ) => [number, number]) => ReactNode }) {
  const { map } = viewGeom(cam, w, h);
  const corners = frustumView(cam);
  const t = Math.tan((cam.fovDeg * Math.PI) / 360);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mp-svg sp-panel" role="img" aria-label="View-пространство: камера в начале координат, смотрит вдоль −z">
      <polygon points={pts(corners, map)} className="sp-frustum" />
      {depthDistances(cam).map((d, i) => {
        const half = cam.ortho ? cam.halfWidth : t * d;
        const [x1, y] = map([-half, -d]);
        const [x2] = map([half, -d]);
        return <line key={i} x1={x1} y1={y} x2={x2} y2={y} className="sp-depthline" />;
      })}
      {[-1, -0.5, 0, 0.5, 1].map((x) => {
        const near = cam.ortho ? [x * cam.halfWidth, -cam.near] : [x * t * cam.near, -cam.near];
        const far = cam.ortho ? [x * cam.halfWidth, -cam.far] : [x * t * cam.far, -cam.far];
        const [x1, y1] = map(near as XZ);
        const [x2, y2] = map(far as XZ);
        return <line key={x} x1={x1} y1={y1} x2={x2} y2={y2} className="sp-ray-guide" />;
      })}
      {children?.(map)}
      <polygon points={`${w / 2 - 6},${h - 4} ${w / 2 + 6},${h - 4} ${w / 2},${h - 14}`} className="sp-cam" />
      <text x={6} y={14} className="mp-tick">view</text>
      <text x={w / 2 + 9} y={h - 4} className="mp-tick">камера, −z ↑</text>
    </svg>
  );
}

function NdcPanel({ cam, children }: { cam: Camera2; children?: ReactNode }) {
  const [x0, y0] = ndcMap([-1, 1]);
  const [x1, y1] = ndcMap([1, -1]);
  return (
    <svg viewBox={`0 0 ${NDC.size} ${NDC.size}`} className="mp-svg sp-panel" role="img" aria-label="NDC: куб от −1 до 1">
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} className="sp-frustum" />
      {depthDistances(cam).map((d, i) => {
        const [, y] = ndcMap([0, ndcZAt(cam, d)]);
        return <line key={i} x1={x0} y1={y} x2={x1} y2={y} className="sp-depthline" />;
      })}
      {[-1, -0.5, 0, 0.5, 1].map((x) => {
        const [lx] = ndcMap([x, 0]);
        return <line key={x} x1={lx} y1={y0} x2={lx} y2={y1} className="sp-ray-guide" />;
      })}
      {children}
      <text x={6} y={14} className="mp-tick">NDC (после ÷ w)</text>
      <text x={x1 + 4} y={y0 + 4} className="mp-tick">far +1</text>
      <text x={x1 + 4} y={y1} className="mp-tick">near −1</text>
    </svg>
  );
}

function Toggle({ cam, setCam }: { cam: Camera2; setCam: Dispatch<SetStateAction<Camera2>> }) {
  return (
    <div className="mp-tabs" role="radiogroup" aria-label="Тип проекции">
      {(
        [
          [false, 'перспектива'],
          [true, 'ортографическая'],
        ] as const
      ).map(([ortho, label]) => (
        <button key={label} role="radio" aria-checked={cam.ortho === ortho} className={`btn btn-ghost ${cam.ortho === ortho ? 'active' : ''}`} onClick={() => setCam({ ...cam, ortho })}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return (
    <label className="sp-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <span className="mx-val">{show}</span>
    </label>
  );
}

const v2 = (p: XZ | null) => (p ? `(${fmt(p[0])}, ${fmt(p[1])})` : '—');

function ChainMode({ cam, setCam }: { cam: Camera2; setCam: Dispatch<SetStateAction<Camera2>> }) {
  const [obj, setObj] = useState<XZ>([1, -1]);
  const [angle, setAngle] = useState(0);
  const [pickPx, setPickPx] = useState(SCREEN_W / 2);
  const basis = cameraBasis(cam.pos, cam.target) as Basis2 | null;

  const handles: Handle[] = [
    { id: 'obj', at: obj, label: 'объект', tone: 'mp-tone-a', set: (u) => setObj(u) },
    { id: 'cam', at: cam.pos, label: 'камера', tone: 'mp-tone-c', set: (u) => setCam((c) => ({ ...c, pos: u(c.pos) })) },
    { id: 'target', at: cam.target, label: 'target', tone: 'mp-tone-b', set: (u) => setCam((c) => ({ ...c, target: u(c.target) })) },
  ];

  const world = SHAPE.map((p) => modelToWorld(obj, angle, p));
  if (!basis) {
    return (
      <WorldPanel handles={handles}>
        <polygon points={pts(world, toW)} className="mp-shape" />
      </WorldPanel>
    );
  }
  const view = world.map((p) => toView(basis, cam.pos, p));
  const clip = view.map((p) => toClip(cam, p));
  const ndc = clip.map(toNdc);
  const allInFront = ndc.every(Boolean);
  const visible = ndc.map((p) => (p && insideNdc(p) ? p : null));
  const P = { local: SHAPE[P_INDEX], world: world[P_INDEX], view: view[P_INDEX], clip: clip[P_INDEX], ndc: ndc[P_INDEX] };
  const pScreen = P.ndc && insideNdc(P.ndc) ? toScreenX(P.ndc[0], SCREEN_W) : null;

  const frustumWorld = frustumView(cam).map((p) => fromView(basis, cam.pos, p));
  const ray = screenToRay(cam, basis, pickPx, SCREEN_W);
  const rayLen = cam.far - cam.near;
  const rayEnd: XZ = cam.ortho
    ? [ray.origin[0] + ray.dir[0] * rayLen, ray.origin[1] + ray.dir[1] * rayLen]
    : fromView(basis, cam.pos, [((pickPx / SCREEN_W) * 2 - 1) * Math.tan((cam.fovDeg * Math.PI) / 360) * cam.far, -cam.far]);
  const pickNdcX = (pickPx / SCREEN_W) * 2 - 1;

  const visXs = visible.flatMap((p) => (p ? [toScreenX(p[0], SCREEN_W)] : []));
  const sx = (px: number) => 10 + (px / SCREEN_W) * 280;

  return (
    <div className="sp-chain">
      <div className="sp-col">
        <WorldPanel handles={handles}>
          <polygon points={pts(frustumWorld, toW)} className="sp-frustum" />
          <line x1={wx(ray.origin[0])} y1={wz(ray.origin[1])} x2={wx(rayEnd[0])} y2={wz(rayEnd[1])} className="sp-pick" />
          <polygon points={pts(world, toW)} className="mp-shape" />
          <circle cx={wx(P.world[0])} cy={wz(P.world[1])} r={3.5} className="sp-p" />
        </WorldPanel>
        <Toggle cam={cam} setCam={setCam} />
        {cam.ortho ? (
          <Slider label="ширина" value={cam.halfWidth} min={1} max={6} step={0.5} onChange={(halfWidth) => setCam({ ...cam, halfWidth })} show={`±${cam.halfWidth}`} />
        ) : (
          <Slider label="fov" value={cam.fovDeg} min={20} max={120} step={5} onChange={(fovDeg) => setCam({ ...cam, fovDeg })} show={`${cam.fovDeg}°`} />
        )}
        <Slider label="поворот объекта" value={angle} min={-180} max={180} step={15} onChange={setAngle} show={`${angle}°`} />
      </div>
      <div className="sp-col">
        <div className="sp-pair">
          <ViewPanel cam={cam} w={200} h={200}>
            {(map) => (
              <>
                <polyline points={pts([toView(basis, cam.pos, ray.origin), toView(basis, cam.pos, rayEnd)], map)} className="sp-pick" />
                <polygon points={pts(view, map)} className="mp-shape" />
                <circle cx={map(P.view)[0]} cy={map(P.view)[1]} r={3.5} className="sp-p" />
              </>
            )}
          </ViewPanel>
          <NdcPanel cam={cam}>
            <line x1={ndcMap([pickNdcX, -1])[0]} y1={ndcMap([0, -1])[1]} x2={ndcMap([pickNdcX, 1])[0]} y2={ndcMap([0, 1])[1]} className="sp-pick" />
            {allInFront && <polygon points={pts(ndc as XZ[], ndcMap)} className="mp-shape" />}
            {P.ndc && <circle cx={ndcMap(P.ndc)[0]} cy={ndcMap(P.ndc)[1]} r={3.5} className="sp-p" />}
          </NdcPanel>
        </div>
        <svg viewBox="0 0 300 44" className="mp-svg sp-screen" role="img" aria-label={`Экран шириной ${SCREEN_W} пикселей`}>
          <rect x={10} y={14} width={280} height={14} className="sp-screenbar" />
          {visXs.length > 0 && <rect x={sx(Math.min(...visXs))} y={14} width={Math.max(2, sx(Math.max(...visXs)) - sx(Math.min(...visXs)))} height={14} className="mp-shape" />}
          {pScreen !== null && <circle cx={sx(pScreen)} cy={21} r={3.5} className="sp-p" />}
          <line x1={sx(pickPx)} y1={8} x2={sx(pickPx)} y2={34} className="sp-pick" />
          <text x={10} y={10} className="mp-tick">screen: 0 px</text>
          <text x={290} y={10} textAnchor="end" className="mp-tick">{SCREEN_W} px</text>
          <text x={150} y={42} textAnchor="middle" className="mp-tick">клик → луч (красный)</text>
        </svg>
        <Slider label="клик, px" value={pickPx} min={0} max={SCREEN_W} step={10} onChange={setPickPx} show={`${pickPx}`} />
        <dl className="mp-readout sp-readout">
          <div>
            <dt>local (вершина P)</dt>
            <dd>{v2(P.local)}</dd>
          </div>
          <div>
            <dt>world = model · local</dt>
            <dd>{v2(P.world)}</dd>
          </div>
          <div>
            <dt>view = view · world</dt>
            <dd>{v2(P.view)}</dd>
          </div>
          <div>
            <dt>clip (x, z, w)</dt>
            <dd>
              ({fmt(P.clip[0])}, {fmt(P.clip[1])}, {fmt(P.clip[2])})
            </dd>
          </div>
          <div>
            <dt>NDC = clip ÷ w</dt>
            <dd>{P.ndc ? v2(P.ndc) : 'w ≤ 0 — за камерой'}</dd>
          </div>
          <div>
            <dt>screen x, глубина</dt>
            <dd>{pScreen !== null && P.ndc ? `${fmt(pScreen, 0)} px, ${fmt(toDepth(P.ndc[1]), 3)}` : 'отсечена'}</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

function DepthMode({ cam, setCam }: { cam: Camera2; setCam: Dispatch<SetStateAction<Camera2>> }) {
  const [probe, setProbe] = useState(5);
  const d = Math.min(cam.far, Math.max(cam.near, probe));
  const z = ndcZAt(cam, d);
  const half = cam.ortho ? (cam.near + cam.far) / 2 : (2 * cam.far * cam.near) / (cam.far + cam.near);
  return (
    <div className="sp-chain">
      <div className="sp-col">
        <div className="sp-pair">
          <ViewPanel cam={cam} w={200} h={240}>
            {(map) => {
              const [x1, y] = map([-100, -d]);
              const [x2] = map([100, -d]);
              return <line x1={x1} y1={y} x2={x2} y2={y} className="sp-pick" />;
            }}
          </ViewPanel>
          <NdcPanel cam={cam}>
            <line x1={ndcMap([-1, z])[0]} y1={ndcMap([0, z])[1]} x2={ndcMap([1, z])[0]} y2={ndcMap([0, z])[1]} className="sp-pick" />
          </NdcPanel>
        </div>
        <p className="sp-hint">Слева — восемь плоскостей на равных расстояниях от near до far. Справа — где они оказались после проекции.</p>
      </div>
      <div className="sp-col">
        <Toggle cam={cam} setCam={setCam} />
        {!cam.ortho && <Slider label="fov" value={cam.fovDeg} min={20} max={120} step={5} onChange={(fovDeg) => setCam({ ...cam, fovDeg })} show={`${cam.fovDeg}°`} />}
        <Slider label="near" value={cam.near} min={0.1} max={3} step={0.1} onChange={(near) => setCam({ ...cam, near })} show={fmt(cam.near, 1)} />
        <Slider label="far" value={cam.far} min={5} max={100} step={5} onChange={(far) => setCam({ ...cam, far })} show={String(cam.far)} />
        <Slider label="точка на d" value={probe} min={0.1} max={100} step={0.1} onChange={setProbe} show={fmt(d, 1)} />
        <dl className="mp-readout sp-readout">
          <div>
            <dt>NDC z точки</dt>
            <dd>{fmt(z, 4)}</dd>
          </div>
          <div>
            <dt>глубина в буфере [0, 1]</dt>
            <dd>{fmt(toDepth(z), 4)}</dd>
          </div>
          <div>
            <dt>половина буфера (z &lt; 0) — до</dt>
            <dd>d = {fmt(half, 2)}</dd>
          </div>
          <div>
            <dt>шаг глубины (24 бита) на d</dt>
            <dd>{fmt(depthStep(cam, d) * 1000, 4)} мм</dd>
          </div>
          <div>
            <dt>шаг глубины на far</dt>
            <dd>{fmt(depthStep(cam, cam.far) * 1000, 4)} мм</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

/**
 * Цепочка пространств камеры в срезе «вид сверху» (плоскость x–z): world → view → clip → NDC → screen, луч обратно
 * (picking), и режим глубины: куда попадают равноотстоящие плоскости после перспективной и ортографической проекции.
 */
export function SpacesViz({ initial = 'chain', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [cam, setCam] = useState<Camera2>(
    initial === 'chain'
      ? { pos: [0, 5], target: [0, 0], fovDeg: 60, near: 1, far: 10, ortho: false, halfWidth: 4 }
      : { pos: [0, 5], target: [0, 0], fovDeg: 60, near: 0.5, far: 50, ortho: false, halfWidth: 4 },
  );
  const basisOk = cameraBasis(cam.pos, cam.target) !== null;
  return (
    <figure className="viz spaces-viz">
      <figcaption className="viz-title">{title ?? 'Пространства камеры: от мира до пикселя'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['chain', 'цепочка пространств'],
            ['depth', 'глубина и точность'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'chain' ? <ChainMode cam={cam} setCam={setCam} /> : <DepthMode cam={cam} setCam={setCam} />}
      <div className="viz-note">
        {mode === 'chain'
          ? !basisOk
            ? 'Камера и target в одной точке — направления взгляда нет, view-матрицу построить нельзя (как lookAt с нулевым вектором).'
            : cam.ortho
              ? 'Ортографическая проекция: w = 1, деления нет, лучи из пикселей параллельны. Размер объекта на экране не зависит от расстояния — так рисуют чертежи, изометрию и тени от солнца.'
              : 'Тяните камеру, target и объект. Пирамида видимости в view превращается в квадрат NDC: лучи из камеры становятся параллельными, дальнее сжимается — это и есть деление на w = −z. Зайдите объектом за камеру: w станет отрицательным, и треугольник отсекают до деления.'
          : cam.ortho
            ? 'В ортографической проекции глубина линейна: равные расстояния — равные шаги в буфере, точность одинакова везде.'
            : 'В перспективе NDC z ∝ −1/d: половина всего диапазона глубины уходит на отрезок от near до ≈ 2·near. Уменьшите near до 0.1 — дальние плоскости слипнутся у +1 (z-fighting). Увеличение far почти не мешает, уменьшение near — сильно.'}
      </div>
    </figure>
  );
}
