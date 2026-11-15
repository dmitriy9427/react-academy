import { useMemo, useRef, useState, type PointerEvent } from "react";
import {
  forward,
  frameStats,
  KINDS,
  makeCity,
  MATERIAL_COLORS,
  type Cam2D,
  type Strategy,
} from "./drawcalls";

const W = 320;
const H = 340;
const S = 18; // пикселей на метр
const OX = W / 2;
const OY = 150; // где на картинке начало координат мира

const sx = (x: number) => OX + x * S;
const sy = (z: number) => OY + z * S;

const STRATEGIES: { id: Strategy; label: string; text: string }[] = [
  {
    id: "separate",
    label: "у каждого свой материал",
    text: "144 меша, у каждого свой экземпляр материала (так бывает после material.clone() «чтобы перекрасить»). Каждый видимый объект — отдельный вызов, и перед каждым three заново загружает uniform-ы материала. Шейдерная программа при этом одна: материалы одного типа с одинаковыми настройками делят программу.",
  },
  {
    id: "shared",
    label: "общие материалы",
    text: "Те же 144 меша, но материалов 4. Вызовов ровно столько же! Выигрыш другой: меньше объектов в памяти, а three сортирует непрозрачные по material.id, поэтому вызовы одного цвета идут подряд и uniform-ы материала меняются 3 раза, а не на каждом объекте.",
  },
  {
    id: "merged",
    label: "слить по материалу",
    text: "mergeGeometries склеил постройки одного цвета в одну геометрию: 4 меша — 4 вызова. Цена: слитый меш отсекается целиком по одной сфере на полгорода. Отверните камеру наполовину — треугольники всё равно рисуются все. И сдвинуть одну постройку уже нельзя без перезаписи буфера.",
  },
  {
    id: "instanced",
    label: "InstancedMesh",
    text: "Одна геометрия + массив матриц: «нарисуй это N раз». По мешу на каждый вид постройки — 3 вызова, цвет — instanceColor, материал один. Отсечение — по одной сфере на все экземпляры (пунктир), поэтому за кадром ничего не экономится. Двигать экземпляр дёшево: setMatrixAt + needsUpdate.",
  },
  {
    id: "batched",
    label: "BatchedMesh",
    text: "Разные геометрии в одном буфере, одна команда multiDrawArrays (расширение WEBGL_multi_draw): renderer.info считает её одним вызовом. И при этом отсечение — по каждому объекту: за кадром ничего не рисуется. Без расширения three откатывается на цикл обычных вызовов — снимите галочку и посмотрите.",
  },
];

function toSvg(e: PointerEvent<SVGSVGElement>): [number, number] {
  const b = e.currentTarget.getBoundingClientRect();
  return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
}

/** Многоугольник пирамиды видимости в плоскости xz. */
function wedge(cam: Cam2D): string {
  const [fx, fz] = forward(cam.yaw);
  const rx = Math.cos(cam.yaw);
  const rz = -Math.sin(cam.yaw);
  const t = Math.tan(cam.halfFov);
  const pt = (d: number, side: number) =>
    `${sx(cam.x + fx * d + rx * side * d * t).toFixed(1)},${sy(cam.z + fz * d + rz * side * d * t).toFixed(1)}`;
  return [pt(cam.near, -1), pt(cam.far, -1), pt(cam.far, 1), pt(cam.near, 1)].join(" ");
}

export function DrawCallViz({
  initial = "separate",
  title,
}: {
  initial?: Strategy;
  title?: string;
}) {
  const city = useMemo(() => makeCity(), []);
  const [strategy, setStrategy] = useState<Strategy>(initial);
  const [culling, setCulling] = useState(true);
  const [shadows, setShadows] = useState(false);
  const [multiDraw, setMultiDraw] = useState(true);
  const [cam, setCam] = useState<Cam2D>({ x: 2.5, z: 9.5, yaw: 0.25, halfFov: 0.5, near: 0.1, far: 9 });
  const [hover, setHover] = useState<number | null>(null);
  const drag = useRef<"move" | "aim" | null>(null);

  const st = frameStats(city, cam, { strategy, culling, shadows, multiDraw });
  const hoverIds = hover !== null && st.draws[hover] ? new Set(st.draws[hover].ids) : null;
  const info = STRATEGIES.find((s) => s.id === strategy)!;
  const mainCalls = st.draws.filter((d) => d.pass === "main").length;

  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    const [px, py] = toSvg(e);
    const near = Math.hypot(px - sx(cam.x), py - sy(cam.z)) < 14;
    drag.current = near ? "move" : "aim";
    e.currentTarget.setPointerCapture(e.pointerId);
    onMove(e);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const [px, py] = toSvg(e);
    const wx = (px - OX) / S;
    const wz = (py - OY) / S;
    if (drag.current === "move") {
      setCam((c) => ({ ...c, x: Math.max(-8.5, Math.min(8.5, wx)), z: Math.max(-8, Math.min(10.5, wz)) }));
    } else {
      setCam((c) => {
        const dx = wx - c.x;
        const dz = wz - c.z;
        if (Math.hypot(dx, dz) < 0.3) return c;
        // forward = (−sin yaw, −cos yaw) → yaw = atan2(−dx, −dz)
        return { ...c, yaw: Math.atan2(-dx, -dz) };
      });
    }
  };
  const onUp = () => {
    drag.current = null;
  };

  const [fx, fz] = forward(cam.yaw);
  const small = st.draws.length > 24;

  return (
    <figure className="viz drawcall-viz">
      <figcaption className="viz-title">
        {title ?? "Сколько вызовов отрисовки стоит один кадр (вид сверху, модель renderer.info)"}
      </figcaption>
      <div className="mp-tabs" role="tablist">
        {STRATEGIES.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={strategy === s.id}
            className={`btn btn-ghost ${strategy === s.id ? "active" : ""}`}
            onClick={() => {
              setStrategy(s.id);
              setHover(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="dc-body">
        <div className="dc-left">
          <svg
            className="mp-svg dc-svg"
            viewBox={`0 0 ${W} ${H}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            role="img"
            aria-label="Город из 144 построек сверху и клин видимости камеры"
          >
            <polygon points={wedge(cam)} className="dc-wedge" />
            {st.cullCircles.map((c, i) => (
              <g key={i}>
                <circle
                  cx={sx(c.circle.x)}
                  cy={sy(c.circle.z)}
                  r={c.circle.r * S}
                  className={`dc-bound ${c.inside ? "in" : "out"}`}
                />
              </g>
            ))}
            {city.map((h) => {
              const vis = st.visible.has(h.id);
              const hl = hoverIds?.has(h.id);
              const fill = MATERIAL_COLORS[h.mat];
              const cls = `dc-house ${vis ? "" : "culled"} ${hl ? "hl" : ""}`;
              const cx = sx(h.x);
              const cy = sy(h.z);
              if (h.kind === 0) {
                return <rect key={h.id} x={cx - 5.4} y={cy - 5.4} width={10.8} height={10.8} rx={1.5} fill={fill} className={cls} />;
              }
              if (h.kind === 1) return <circle key={h.id} cx={cx} cy={cy} r={5.4} fill={fill} className={cls} />;
              return (
                <g key={h.id} className={cls}>
                  <circle cx={cx} cy={cy} r={5.4} fill={fill} />
                  <circle cx={cx - 1.6} cy={cy - 1.6} r={1.8} className="dc-gloss" />
                </g>
              );
            })}
            <line
              x1={sx(cam.x)}
              y1={sy(cam.z)}
              x2={sx(cam.x + fx * 1.2)}
              y2={sy(cam.z + fz * 1.2)}
              className="dc-aim"
            />
            <circle cx={sx(cam.x)} cy={sy(cam.z)} r={7} className="dc-cam" />
            <text x={sx(cam.x) + 10} y={sy(cam.z) + 4} className="dc-lab">
              камера
            </text>
          </svg>
          <div className="dc-cap">
            Тяните камеру за кружок, щёлкните или тяните в стороне — повернуть взгляд. Квадрат — коробка (12 △),
            круг — цилиндр (64 △), круг с бликом — сфера (352 △). Бледные — отсечены. {strategy === "merged" || strategy === "instanced" ? "Пунктир — сферы, по которым three решает, рисовать ли меш целиком." : ""}
          </div>
          <div className="sg-controls">
            <label className="sg-slider">
              <span>угол обзора</span>
              <input
                type="range"
                min={10}
                max={70}
                step={1}
                value={Math.round((cam.halfFov * 180) / Math.PI)}
                onChange={(e) => setCam((c) => ({ ...c, halfFov: (Number(e.target.value) * Math.PI) / 180 }))}
                aria-label="половина угла обзора"
              />
              <span className="sg-val">±{Math.round((cam.halfFov * 180) / Math.PI)}°</span>
            </label>
            <label className="sg-slider">
              <span>far</span>
              <input
                type="range"
                min={2}
                max={25}
                step={0.5}
                value={cam.far}
                onChange={(e) => setCam((c) => ({ ...c, far: Number(e.target.value) }))}
                aria-label="far"
              />
              <span className="sg-val">{cam.far} м</span>
            </label>
          </div>
        </div>
        <div className="dc-right">
          <div className="dc-checks">
            <label>
              <input type="checkbox" checked={culling} onChange={(e) => setCulling(e.target.checked)} /> frustumCulled
            </label>
            <label>
              <input type="checkbox" checked={shadows} onChange={(e) => setShadows(e.target.checked)} /> тень от солнца
            </label>
            {strategy === "batched" && (
              <label>
                <input type="checkbox" checked={multiDraw} onChange={(e) => setMultiDraw(e.target.checked)} /> WEBGL_multi_draw
              </label>
            )}
          </div>
          <table className="dc-stats">
            <tbody>
              <tr className="dc-key">
                <th>render.calls</th>
                <td>
                  {st.calls}
                  {shadows && st.calls > 0 ? <span className="dc-sub"> ({st.calls - mainCalls} тень + {mainCalls})</span> : null}
                </td>
              </tr>
              <tr>
                <th>render.triangles</th>
                <td>{st.triangles.toLocaleString("ru-RU")}</td>
              </tr>
              <tr>
                <th>на экране построек</th>
                <td>
                  {st.visible.size} из {city.length}
                </td>
              </tr>
              <tr>
                <th>memory.geometries</th>
                <td>{st.geometries}</td>
              </tr>
              <tr>
                <th>материалов в JS</th>
                <td>{st.materials}</td>
              </tr>
              <tr>
                <th>смен материала</th>
                <td>{st.materialSwitches}</td>
              </tr>
            </tbody>
          </table>
          <div className="dc-tape-title">
            Очередь команд кадра{st.draws.length ? "" : ": пусто — ничего не попало в кадр"} (наведите на блок)
          </div>
          <div className={`dc-tape ${small ? "small" : ""}`} onPointerLeave={() => setHover(null)}>
            {st.draws.map((d, i) => (
              <span
                key={i}
                className={`dc-draw ${d.pass} ${hover === i ? "hl" : ""}`}
                style={d.mat >= 0 ? { background: MATERIAL_COLORS[d.mat] } : undefined}
                title={`${d.pass === "shadow" ? "тень: " : ""}${d.label} — ${d.tris} △`}
                onPointerEnter={() => setHover(i)}
              >
                {small ? "" : d.label}
              </span>
            ))}
          </div>
          {hover !== null && st.draws[hover] ? (
            <div className="dc-cap">
              {st.draws[hover].pass === "shadow" ? "Проход тени, " : ""}вызов {hover + 1}: {st.draws[hover].label},{" "}
              {st.draws[hover].ids.length} постр., {st.draws[hover].tris.toLocaleString("ru-RU")} △
            </div>
          ) : null}
          <p className="dc-text">{info.text}</p>
          <div className="dc-cap">
            Видов построек: {KINDS.map((k) => `${k.name} ${k.tris} △`).join(", ")}. Числа — модель того, что
            покажет <code>renderer.info.render</code> в three r187; живой счётчик — в песочнице в конце урока.
          </div>
        </div>
      </div>
    </figure>
  );
}
