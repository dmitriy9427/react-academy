import { useEffect, useRef, useState, type PointerEvent } from "react";
import { fmt } from "../math/math2d";
import {
  DEG,
  fit,
  len,
  lerpSpherical,
  lerpVec,
  shortestDelta,
  toCartesian,
  type Sph,
  type Vec3,
} from "./camorbit";

type Mode = "orbit" | "fit" | "flight";

/** Координаты указателя в системе viewBox у svg. */
function toSvg(
  e: PointerEvent<SVGSVGElement>,
  w: number,
  h: number,
): [number, number] {
  const b = e.currentTarget.getBoundingClientRect();
  return [
    ((e.clientX - b.left) / b.width) * w,
    ((e.clientY - b.top) / b.height) * h,
  ];
}

/** Дуга окружности радиуса rad вокруг (cx, cy) от угла a0 до a1 (углы экрана, рад; y вниз). */
function arcPath(
  cx: number,
  cy: number,
  rad: number,
  a0: number,
  a1: number,
): string {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.05));
  let d = "";
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    d += `${i ? "L" : "M"}${fmt(cx + rad * Math.cos(a), 2)} ${fmt(cy + rad * Math.sin(a), 2)}`;
  }
  return d;
}

const n4 = (v: number) => fmt(v, 4);

/* ============================== вкладка «орбита» ============================== */

const OW = 240; // сторона svg видов
const OC = OW / 2;
const OS = 20; // пикселей на единицу

const ORBIT_PRESETS: {
  label: string;
  r: number;
  phi: number;
  theta: number;
}[] = [
  { label: "(5, 90°, 0°)", r: 5, phi: 90, theta: 0 },
  { label: "(5, 90°, 90°)", r: 5, phi: 90, theta: 90 },
  { label: "(5, 0°, —) сверху", r: 5, phi: 0, theta: 0 },
  { label: "(2, 60°, 45°)", r: 2, phi: 60, theta: 45 },
];

function OrbitTab() {
  const [r, setR] = useState(2);
  const [phi, setPhi] = useState(60);
  const [theta, setTheta] = useState(45);
  const drag = useRef<"side" | "top" | null>(null);

  const p = phi * DEG;
  const t = theta * DEG;
  const [x, y, z] = toCartesian({ r, phi: p, theta: t });
  const rho = r * Math.sin(p); // длина «тени» на пол

  // вид сбоку: по горизонтали — тень (вдоль направления theta), по вертикали — y
  const sx = OC + rho * OS;
  const sy = OC - y * OS;
  // вид сверху: z вправо, x вверх
  const tx = OC + z * OS;
  const ty = OC - x * OS;

  const onSide = (e: PointerEvent<SVGSVGElement>) => {
    const [px, py] = toSvg(e, OW, OW);
    const h = Math.max(0, (px - OC) / OS);
    const v = (OC - py) / OS;
    setR(Math.min(5, Math.max(0.5, Math.round(Math.hypot(h, v) * 100) / 100)));
    setPhi(Math.round(Math.atan2(h, v) / DEG));
  };
  const onTop = (e: PointerEvent<SVGSVGElement>) => {
    const [px, py] = toSvg(e, OW, OW);
    const zz = (px - OC) / OS;
    const xx = (OC - py) / OS;
    if (Math.hypot(zz, xx) > 0.2)
      setTheta(Math.round(Math.atan2(xx, zz) / DEG));
  };
  const handlers = (
    kind: "side" | "top",
    fn: (e: PointerEvent<SVGSVGElement>) => void,
  ) => ({
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      drag.current = kind;
      e.currentTarget.setPointerCapture(e.pointerId);
      fn(e);
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) =>
      drag.current === kind && fn(e),
    onPointerUp: () => (drag.current = null),
  });

  const pole = phi <= 1 || phi >= 179;
  const sinP = Math.sin(p);
  const cosP = Math.cos(p);
  const sinT = Math.sin(t);
  const cosT = Math.cos(t);

  return (
    <>
      <div className="co-body">
        <div className="co-views">
          <div className="co-view">
            <svg
              className="mp-svg co-svg"
              viewBox={`0 0 ${OW} ${OW}`}
              role="img"
              aria-label="Вид сбоку: ось y и тень камеры"
              {...handlers("side", onSide)}
            >
              <line x1={OC} y1={8} x2={OC} y2={OW - 8} className="mp-axis" />
              <line x1={8} y1={OC} x2={OW - 8} y2={OC} className="mp-axis" />
              <text x={OC + 5} y={16} className="co-ax">
                y
              </text>
              <text x={OW - 10} y={OC - 6} className="co-ax" textAnchor="end">
                тень
              </text>
              <path
                d={arcPath(OC, OC, r * OS, -Math.PI / 2, Math.PI / 2)}
                className="co-orbit"
              />
              <line x1={sx} y1={sy} x2={sx} y2={OC} className="co-proj co-z" />
              <line x1={OC} y1={sy} x2={sx} y2={sy} className="co-proj co-y" />
              <path
                d={arcPath(OC, OC, 22, -Math.PI / 2, -Math.PI / 2 + p)}
                className="co-angle co-phi"
              />
              <text
                x={OC + 26 * Math.sin(p / 2) + 2}
                y={OC - 26 * Math.cos(p / 2) + 4}
                className="co-lab co-phi-t"
              >
                φ
              </text>
              <line x1={OC} y1={OC} x2={sx} y2={sy} className="co-radius" />
              <circle cx={OC} cy={OC} r={4} className="co-target" />
              <circle cx={sx} cy={sy} r={7} className="co-cam" />
              <text
                x={sx}
                y={sy + (y >= 0 ? -12 : 20)}
                className="co-lab"
                textAnchor="middle"
              >
                камера
              </text>
            </svg>
            <div className="co-cap">
              вид сбоку (θ зафиксирован): тянется радиус и φ
            </div>
          </div>
          <div className="co-view">
            <svg
              className="mp-svg co-svg"
              viewBox={`0 0 ${OW} ${OW}`}
              role="img"
              aria-label="Вид сверху: пол, оси z и x"
              {...handlers("top", onTop)}
            >
              <line x1={OC} y1={8} x2={OC} y2={OW - 8} className="mp-axis" />
              <line x1={8} y1={OC} x2={OW - 8} y2={OC} className="mp-axis" />
              <text x={OC + 5} y={16} className="co-ax">
                x
              </text>
              <text x={OW - 10} y={OC - 6} className="co-ax" textAnchor="end">
                z
              </text>
              <circle
                cx={OC}
                cy={OC}
                r={r * OS}
                className="co-orbit co-faint"
              />
              <circle
                cx={OC}
                cy={OC}
                r={Math.max(0.5, rho * OS)}
                className="co-orbit"
              />
              <line x1={tx} y1={ty} x2={tx} y2={OC} className="co-proj co-x" />
              <line x1={OC} y1={ty} x2={tx} y2={ty} className="co-proj co-z" />
              <path
                d={arcPath(OC, OC, 22, 0, -t)}
                className="co-angle co-theta"
              />
              <text
                x={OC + 30 * Math.cos(-t / 2)}
                y={OC + 30 * Math.sin(-t / 2) + 4}
                className="co-lab co-theta-t"
                textAnchor="middle"
              >
                θ
              </text>
              <line
                x1={OC}
                y1={OC}
                x2={tx}
                y2={ty}
                className="co-radius co-shadow"
              />
              <circle cx={OC} cy={OC} r={4} className="co-target" />
              <circle cx={tx} cy={ty} r={7} className="co-cam" />
            </svg>
            <div className="co-cap">
              вид сверху (с высоты): сплошной круг — тень r·sinφ, бледный — r;
              тянется θ
            </div>
          </div>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <label className="sg-slider">
              <span>radius</span>
              <input
                type="range"
                min={0.5}
                max={5}
                step={0.01}
                value={r}
                onChange={(e) => setR(Number(e.target.value))}
                aria-label="radius"
              />
              <span className="sg-val">{fmt(r, 2)}</span>
            </label>
            <label className="sg-slider">
              <span>phi (от оси y)</span>
              <input
                type="range"
                min={0}
                max={180}
                step={1}
                value={phi}
                onChange={(e) => setPhi(Number(e.target.value))}
                aria-label="phi"
              />
              <span className="sg-val">{phi}°</span>
            </label>
            <label className="sg-slider">
              <span>theta (вокруг y)</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={theta}
                onChange={(e) => setTheta(Number(e.target.value))}
                aria-label="theta"
              />
              <span className="sg-val">{theta}°</span>
            </label>
            <div className="mp-presets">
              {ORBIT_PRESETS.map((o) => (
                <button
                  key={o.label}
                  className="btn btn-ghost"
                  onClick={() => {
                    setR(o.r);
                    setPhi(o.phi);
                    setTheta(o.theta);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div
            className="co-formulas"
            aria-label="Формулы с подставленными числами"
          >
            <div>
              <b className="co-x-t">x</b> = r·sinφ·sinθ = {fmt(r, 2)} ·{" "}
              {n4(sinP)} · {n4(sinT)} = <b>{n4(x)}</b>
            </div>
            <div>
              <b className="co-y-t">y</b> = r·cosφ = {fmt(r, 2)} · {n4(cosP)} ={" "}
              <b>{n4(y)}</b>
            </div>
            <div>
              <b className="co-z-t">z</b> = r·sinφ·cosθ = {fmt(r, 2)} ·{" "}
              {n4(sinP)} · {n4(cosT)} = <b>{n4(z)}</b>
            </div>
            <div className="co-check">
              тень = r·sinφ = {n4(rho)}; проверка: √(x² + y² + z²) ={" "}
              {n4(len([x, y, z]))} = r
            </div>
          </div>
        </div>
      </div>
      <div className="viz-note">
        {pole
          ? "Камера на полюсе (φ = 0° или 180°): тень на пол — точка, и θ ничего не меняет — двигайте ползунок θ, позиция стоит. Здесь же lookAt с «вверх» = (0, 1, 0) не знает, как повернуть картинку, поэтому OrbitControls не пускает φ ровно на полюс (makeSafe)."
          : "Тащите камеру мышью: на виде сбоку меняются radius и φ, на виде сверху — только θ. Каждое движение мыши в OrbitControls так же меняет одно число, а x, y, z пересчитываются по формулам справа."}
      </div>
    </>
  );
}

/* ============================== вкладка «вписывание» ============================== */

const SW = 300; // ширина svg сечения
const SH = 150;
const CAM_X = 14;

/** Сечение пирамиды видимости плоскостью: камера слева, сфера R = 1 на оси, края кадра под углом ±alpha. */
function Section({
  alpha,
  d,
  decisive,
  label,
  name,
}: {
  alpha: number;
  d: number;
  decisive: boolean;
  label: string;
  name: string;
}) {
  const s = Math.min((SW - CAM_X - 16) / (d + 1), SH / 2 - 8);
  const cy = SH / 2;
  const cx = CAM_X + d * s;
  const far = SW - 4 - CAM_X;
  const ex = CAM_X + far;
  const ey = Math.tan(alpha) * far;
  // перпендикуляр из центра сферы на верхний край: основание (d·cos²α, d·cosα·sinα)
  const fx = CAM_X + d * Math.cos(alpha) ** 2 * s;
  const fy = cy - d * Math.cos(alpha) * Math.sin(alpha) * s;
  const dist = d * Math.sin(alpha);
  return (
    <div className="co-view">
      <svg
        className="mp-svg co-svg co-sec"
        viewBox={`0 0 ${SW} ${SH}`}
        role="img"
        aria-label={`Сечение: ${label}`}
      >
        <line x1={CAM_X} y1={cy} x2={SW - 4} y2={cy} className="co-axisline" />
        <polygon
          points={`${CAM_X},${cy} ${ex},${cy - ey} ${ex},${cy + ey}`}
          className={`co-frustum ${decisive ? "hot" : ""}`}
        />
        <circle cx={cx} cy={cy} r={s} className="co-sphere" />
        <line
          x1={cx}
          y1={cy}
          x2={fx}
          y2={fy}
          className={`co-perp ${decisive ? "hot" : ""}`}
        />
        <line x1={cx} y1={cy} x2={cx} y2={cy + s} className="co-rline" />
        <text x={cx + 4} y={cy + s / 2 + 4} className="co-lab">
          R = 1
        </text>
        <path
          d={arcPath(CAM_X, cy, 28, -alpha, 0)}
          className="co-angle co-phi"
        />
        <text x={CAM_X + 32} y={cy - 6} className="co-lab co-phi-t">
          {name} = {fmt(alpha / DEG, 1)}°
        </text>
        <circle cx={CAM_X} cy={cy} r={5} className="co-cam" />
        <circle cx={cx} cy={cy} r={3} className="co-target" />
        <text
          x={(fx + cx) / 2 + 6}
          y={(fy + cy) / 2}
          className={`co-lab ${decisive ? "co-hot-t" : ""}`}
        >
          {fmt(dist, 2)}
        </text>
      </svg>
      <div className="co-cap">
        {label}:{" "}
        {decisive ? (
          <b className="co-hot-t">касается — этот угол решает</b>
        ) : (
          `зазор ${fmt(dist - 1, 2)}`
        )}
      </div>
    </div>
  );
}

/** Сам кадр (то, что видно на экране): прямоугольник aspect × 1 и круг-силуэт сферы. */
function Frame({ fov, aspect }: { fov: number; aspect: number }) {
  const f = fit(fov, aspect);
  const halfH = Math.tan(f.alphaV);
  const halfW = halfH * aspect;
  const rad = Math.tan(Math.min(f.alphaV, f.alphaH)); // угловой радиус силуэта = меньший угол
  const k = Math.min(110 / halfW, 64 / halfH);
  const W = 240;
  const H = 140;
  return (
    <div className="co-view">
      <svg
        className="mp-svg co-svg co-frame"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Кадр камеры и сфера в нём"
      >
        <rect
          x={W / 2 - halfW * k}
          y={H / 2 - halfH * k}
          width={2 * halfW * k}
          height={2 * halfH * k}
          className="co-screen"
        />
        <line
          x1={W / 2 - halfW * k}
          y1={H / 2 - halfH * k}
          x2={W / 2 + halfW * k}
          y2={H / 2 - halfH * k}
          className={`co-edge ${f.vertical ? "hot" : ""}`}
        />
        <line
          x1={W / 2 - halfW * k}
          y1={H / 2 + halfH * k}
          x2={W / 2 + halfW * k}
          y2={H / 2 + halfH * k}
          className={`co-edge ${f.vertical ? "hot" : ""}`}
        />
        <line
          x1={W / 2 - halfW * k}
          y1={H / 2 - halfH * k}
          x2={W / 2 - halfW * k}
          y2={H / 2 + halfH * k}
          className={`co-edge ${f.vertical ? "" : "hot"}`}
        />
        <line
          x1={W / 2 + halfW * k}
          y1={H / 2 - halfH * k}
          x2={W / 2 + halfW * k}
          y2={H / 2 + halfH * k}
          className={`co-edge ${f.vertical ? "" : "hot"}`}
        />
        <circle
          cx={W / 2}
          cy={H / 2}
          r={rad * k}
          className="co-sphere co-filled"
        />
      </svg>
      <div className="co-cap">
        кадр aspect {fmt(aspect, 2)} : 1 — сфера упирается в{" "}
        {f.vertical ? "верх и низ" : "левый и правый край"}
      </div>
    </div>
  );
}

const FIT_PRESETS: { label: string; fov: number; aspect: number }[] = [
  { label: "ноутбук: aspect 2", fov: 60, aspect: 2 },
  { label: "квадрат: 1", fov: 60, aspect: 1 },
  { label: "телефон: 0.5", fov: 60, aspect: 0.5 },
];

function FitTab() {
  const [fov, setFov] = useState(60);
  const [aspect, setAspect] = useState(2);
  const f = fit(fov, aspect);
  const av = f.alphaV / DEG;
  const ah = f.alphaH / DEG;
  const min = Math.min(f.alphaV, f.alphaH);
  return (
    <>
      <div className="co-body">
        <div className="co-fit">
          <Frame fov={fov} aspect={aspect} />
          <div className="co-sections">
            <Section
              alpha={f.alphaV}
              d={f.d}
              decisive={f.vertical}
              label="по вертикали (вид сбоку)"
              name="α_v"
            />
            <Section
              alpha={f.alphaH}
              d={f.d}
              decisive={!f.vertical}
              label="по горизонтали (вид сверху)"
              name="α_h"
            />
          </div>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <label className="sg-slider">
              <span>fov (по вертикали)</span>
              <input
                type="range"
                min={20}
                max={100}
                step={1}
                value={fov}
                onChange={(e) => setFov(Number(e.target.value))}
                aria-label="fov"
              />
              <span className="sg-val">{fov}°</span>
            </label>
            <label className="sg-slider">
              <span>aspect (ширина / высота)</span>
              <input
                type="range"
                min={0.3}
                max={3}
                step={0.01}
                value={aspect}
                onChange={(e) => setAspect(Number(e.target.value))}
                aria-label="aspect"
              />
              <span className="sg-val">{fmt(aspect, 2)}</span>
            </label>
            <div className="mp-presets">
              {FIT_PRESETS.map((o) => (
                <button
                  key={o.label}
                  className="btn btn-ghost"
                  onClick={() => {
                    setFov(o.fov);
                    setAspect(o.aspect);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div className="co-formulas">
            <div>
              α_v = fov / 2 ={" "}
              <b className={f.vertical ? "co-hot-t" : ""}>{fmt(av, 1)}°</b>
            </div>
            <div>
              α_h = atan(tan {fmt(av, 1)}° · {fmt(aspect, 2)}) = atan(
              {n4(Math.tan(f.alphaV) * aspect)}) ={" "}
              <b className={f.vertical ? "" : "co-hot-t"}>{fmt(ah, 1)}°</b>
            </div>
            <div>
              d = R / sin(min) = 1 / sin {fmt(min / DEG, 1)}° = 1 /{" "}
              {n4(Math.sin(min))} = <b>{fmt(f.d, 2)}</b>
            </div>
            <div className="co-check">
              до плоскостей кадра: верх/низ {fmt(f.planeV, 2)}, лево/право{" "}
              {fmt(f.planeH, 2)} — касается пара, где расстояние = R = 1
            </div>
          </div>
        </div>
      </div>
      <div className="viz-note">
        {f.vertical
          ? `Кадр шире, чем высокий: горизонтальный угол (${fmt(ah, 1)}°) больше вертикального, и первой в сферу упираются верх и низ. Сделайте aspect меньше 1 — решать начнёт горизонталь, и d вырастет.`
          : `Узкий кадр: горизонтальный угол (${fmt(ah, 1)}°) меньше вертикального (${fmt(av, 1)}°), сферу «держат» левый и правый край. Если взять d по fov (1 / sin ${fmt(av, 1)}° = ${fmt(1 / Math.sin(f.alphaV), 2)}), сфера вылезет за бока — так объект и «обрезается» на телефоне.`}
      </div>
    </>
  );
}

/* ============================== вкладка «перелёт» ============================== */

const FW = 260;
const FC = FW / 2;
const FS = 22;
const FR = 5;
const SAMPLES = 96;

const FLIGHT_PRESETS: { label: string; from: number; to: number }[] = [
  { label: "170° → −170°", from: 170, to: -170 },
  { label: "90° → −90° (напротив)", from: 90, to: -90 },
  { label: "0° → 90°", from: 0, to: 90 },
];

type Way = "lerp" | "naive" | "short";
const WAYS: { id: Way; label: string }[] = [
  { id: "lerp", label: "lerp позиций" },
  { id: "naive", label: "сферические, θ в лоб" },
  { id: "short", label: "сферические, кратчайшая дуга" },
];

function FlightTab() {
  const [from, setFrom] = useState(170);
  const [to, setTo] = useState(-170);
  const [t, setT] = useState(0.5);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let done = false;
      setT((v) => {
        const nv = v + dt / 2.5;
        if (nv >= 1) done = true;
        return Math.min(1, nv);
      });
      if (done) setPlaying(false);
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const a: Sph = { r: FR, phi: 90 * DEG, theta: from * DEG };
  const b: Sph = { r: FR, phi: 90 * DEG, theta: to * DEG };
  const pa = toCartesian(a);
  const pb = toCartesian(b);
  const at = (way: Way, k: number): Vec3 =>
    way === "lerp"
      ? lerpVec(pa, pb, k)
      : toCartesian(lerpSpherical(a, b, k, way === "short"));
  const scr = ([x, , z]: Vec3): [number, number] => [FC + z * FS, FC - x * FS];
  const path = (way: Way) => {
    let d = "";
    for (let i = 0; i <= SAMPLES; i++) {
      const [px, py] = scr(at(way, i / SAMPLES));
      d += `${i ? "L" : "M"}${fmt(px, 2)} ${fmt(py, 2)}`;
    }
    return d;
  };
  const minDist = (way: Way) => {
    let m = Infinity;
    for (let i = 0; i <= SAMPLES; i++)
      m = Math.min(m, len(at(way, i / SAMPLES)));
    return m;
  };
  const turned: Record<Way, string> = {
    lerp: "— (хорда)",
    naive: `${fmt(Math.abs(to - from), 0)}°`,
    short: `${fmt(Math.abs(shortestDelta(from * DEG, to * DEG) / DEG), 0)}°`,
  };
  const [ax, ay] = scr(pa);
  const [bx, by] = scr(pb);

  return (
    <>
      <div className="co-body">
        <div className="co-views">
          <div className="co-view">
            <svg
              className="mp-svg co-svg"
              viewBox={`0 0 ${FW} ${FW}`}
              role="img"
              aria-label="Вид сверху: три пути камеры от одного вида к другому"
            >
              <line x1={FC} y1={8} x2={FC} y2={FW - 8} className="mp-axis" />
              <line x1={8} y1={FC} x2={FW - 8} y2={FC} className="mp-axis" />
              <text x={FC + 5} y={16} className="co-ax">
                x
              </text>
              <text x={FW - 10} y={FC - 6} className="co-ax" textAnchor="end">
                z
              </text>
              <circle
                cx={FC}
                cy={FC}
                r={FR * FS}
                className="co-orbit co-faint"
              />
              <circle cx={FC} cy={FC} r={0.6 * FS} className="co-model" />
              <text
                x={FC}
                y={FC + 0.6 * FS + 12}
                className="co-lab"
                textAnchor="middle"
              >
                модель
              </text>
              {WAYS.map(({ id }) => (
                <path key={id} d={path(id)} className={`co-path co-${id}`} />
              ))}
              {WAYS.map(({ id }) => {
                const [px, py] = scr(at(id, t));
                return (
                  <circle
                    key={id}
                    cx={px}
                    cy={py}
                    r={6}
                    className={`co-pt co-${id}`}
                  />
                );
              })}
              <circle cx={ax} cy={ay} r={4} className="co-end" />
              <circle cx={bx} cy={by} r={4} className="co-end" />
              <text
                x={ax + (ax - FC) * 0.12}
                y={ay + (ay - FC) * 0.12 + 4}
                className="co-lab"
                textAnchor="middle"
              >
                из
              </text>
              <text
                x={bx + (bx - FC) * 0.12}
                y={by + (by - FC) * 0.12 + 4}
                className="co-lab"
                textAnchor="middle"
              >
                в
              </text>
              <circle cx={FC} cy={FC} r={3} className="co-target" />
            </svg>
            <div className="co-cap">
              вид сверху, φ = 90°, radius = 5; кружок в центре — модель радиуса
              0.6
            </div>
          </div>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <label className="sg-slider">
              <span>θ из</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={from}
                onChange={(e) => setFrom(Number(e.target.value))}
                aria-label="theta начала"
              />
              <span className="sg-val">{from}°</span>
            </label>
            <label className="sg-slider">
              <span>θ в</span>
              <input
                type="range"
                min={-180}
                max={180}
                step={1}
                value={to}
                onChange={(e) => setTo(Number(e.target.value))}
                aria-label="theta конца"
              />
              <span className="sg-val">{to}°</span>
            </label>
            <label className="sg-slider">
              <span>t</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={t}
                onChange={(e) => setT(Number(e.target.value))}
                aria-label="t"
              />
              <button
                className="btn btn-ghost"
                onClick={() => {
                  if (!playing && t >= 1) setT(0);
                  setPlaying((v) => !v);
                }}
                aria-label={
                  playing ? "Остановить перелёт" : "Запустить перелёт"
                }
              >
                {playing ? "⏸" : "▶"}
              </button>
            </label>
            <div className="mp-presets">
              {FLIGHT_PRESETS.map((o) => (
                <button
                  key={o.label}
                  className="btn btn-ghost"
                  onClick={() => {
                    setFrom(o.from);
                    setTo(o.to);
                    setT(0.5);
                    setPlaying(false);
                  }}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <table className="sg-table co-table">
            <thead>
              <tr>
                <th>способ</th>
                <th>поворот</th>
                <th>до цели сейчас</th>
                <th>ближе всего</th>
              </tr>
            </thead>
            <tbody>
              {WAYS.map(({ id, label }) => {
                const m = minDist(id);
                return (
                  <tr key={id}>
                    <td>
                      <span className={`co-key co-${id}`} /> {label}
                    </td>
                    <td>{turned[id]}</td>
                    <td>{fmt(len(at(id, t)), 2)}</td>
                    <td className={m < 0.6 ? "sg-bad" : ""}>{fmt(m, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="viz-note">
        {Math.abs(Math.abs(to - from) - 180) < 1
          ? "Виды напротив друг друга: lerp идёт по диаметру и на t = 0.5 стоит в самой цели (расстояние 0) — камера внутри модели. Обе сферические дуги держат radius = 5."
          : Math.abs(to - from) > 180
            ? `Разность «в лоб» ${fmt(to - from, 0).replace("-", "−")}° длиннее полукруга: синяя дуга облетает модель почти целиком, хотя виды рядом. Кратчайшая дуга приводит разность в [−180°, 180°) и проходит ${turned.short}. Lerp здесь почти не страшен — хорда короткая, но при видах напротив он проходит сквозь модель.`
            : "Здесь разность меньше 180°, и обе сферические дуги совпадают. Lerp срезает угол: на середине камера ближе к цели, чем radius, — картинка «наезжает» на модель и отъезжает."}
      </div>
    </>
  );
}

/** Камера вокруг цели: сферические координаты, вписывание сферы в кадр, перелёт. Модель — camorbit.ts. */
export function CameraOrbitViz({
  initial = "orbit",
  title,
}: {
  initial?: Mode;
  title?: string;
}) {
  const [mode, setMode] = useState<Mode>(initial);
  return (
    <figure className="viz camera-orbit-viz">
      <figcaption className="viz-title">
        {title ?? "Камера вокруг цели (схема, не снимок экрана)"}
      </figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ["orbit", "три числа: radius, phi, theta"],
            ["fit", "вписать сферу в кадр"],
            ["flight", "перелёт: lerp против дуги"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mode === id}
            className={`btn btn-ghost ${mode === id ? "active" : ""}`}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "orbit" ? (
        <OrbitTab />
      ) : mode === "fit" ? (
        <FitTab />
      ) : (
        <FlightTab />
      )}
    </figure>
  );
}
