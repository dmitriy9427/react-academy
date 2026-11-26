// Точность буфера глубины (урок 39/08). Сверху ползунки near, far, расстояние d и зазор между двумя слоями.
// Слева график глубины(d) = f(d − n)/(d(f − n)) с отметкой «90% значений — до 10·near»; справа шаг буфера Δd в
// миллиметрах (таблица для 10 и 90 м). Внизу «линейка ступенек» буфера вокруг d — видно, попали ли два слоя в одну
// ступеньку, — и настоящий WebGL2: дальний синий слой, потом ближний оранжевый, depthFunc LESS, по желанию
// polygonOffset(−1, −1). Победителя видно по цвету (глубину readPixels не читает). Модель — depthprecision.ts.

import { useEffect, useRef, useState } from "react";
import {
  BACK_RGB,
  FOVY,
  FRONT_RGB,
  FS,
  PRESETS,
  SCALE,
  VS,
  depth,
  distanceOf,
  layers,
  perspective,
  stepApprox,
  stepExact,
  type Layers,
} from "./depthprecision";

const W = 240;
const H = 120;
const rgb = (c: readonly number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const sig = (x: number, p = 3) => {
  if (x === 0) return "0";
  const s = Number(x.toPrecision(p));
  return Math.abs(s) >= 1000 ? s.toLocaleString("ru-RU") : String(s);
};
/** Длина в удобных единицах: мм, см, м. */
const len = (m: number) =>
  !Number.isFinite(m)
    ? "∞"
    : m === 0
      ? "0"
      : m < 0.01
        ? `${sig(m * 1000)} мм`
        : m < 1
          ? `${sig(m * 100)} см`
          : `${sig(m)} м`;
const group = (q: number) => q.toLocaleString("ru-RU");

/** Ползунок в логарифмическом масштабе; allowZero — крайняя левая позиция означает 0. */
function LogSlider({
  label,
  value,
  min,
  max,
  onChange,
  text,
  allowZero,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  text: string;
  allowZero?: boolean;
}) {
  const N = 1000;
  const lo = allowZero ? 1 : 0;
  const pos =
    allowZero && value <= 0
      ? 0
      : Math.round(
          lo + ((N - lo) * Math.log(Math.max(min, Math.min(max, value)) / min)) / Math.log(max / min),
        );
  return (
    <label className="dp-slider">
      <span className="dp-slider-l">{label}</span>
      <input
        type="range"
        min={0}
        max={N}
        value={pos}
        onChange={(e) => {
          const t = Number(e.target.value);
          if (allowZero && t === 0) return onChange(0);
          const v = min * (max / min) ** ((t - lo) / (N - lo));
          onChange(Number(v.toPrecision(3)));
        }}
      />
      <span className="dp-slider-v">{text}</span>
    </label>
  );
}

function compile(gl: WebGL2RenderingContext) {
  const sh = (t: number, s: string) => {
    const x = gl.createShader(t)!;
    gl.shaderSource(x, s);
    gl.compileShader(x);
    return x;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(p);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return p;
}

/** Настоящий WebGL2: два слоя, как в depthprecision.test.ts. Возвращает, кто виден в центре. */
function useRealLayers(canvas: React.RefObject<HTMLCanvasElement | null>, c: Layers) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; p: WebGLProgram } | null>(null);
  const [real, setReal] = useState<"front" | "back" | "none" | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current) {
      const gl = el.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
      if (!gl) return;
      ctx.current = { gl, p: compile(gl) };
    }
    const { gl, p } = ctx.current;
    const u = (n: string) => gl.getUniformLocation(p, n);
    const half = Math.tan(FOVY / 2);
    gl.viewport(0, 0, W, H);
    gl.uniform2f(u("uHalf"), half * (W / H), half);
    gl.uniformMatrix4fv(u("uProj"), false, perspective(FOVY, W / H, c.near, c.far));
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clearColor(0.12, 0.12, 0.14, 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(u("uDist"), c.d);
    gl.uniform1f(u("uScale"), 1.2);
    gl.uniform3f(u("uColor"), ...(BACK_RGB.map((x) => x / 255) as [number, number, number]));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (c.offset) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-1, -1);
    }
    gl.uniform1f(u("uDist"), c.d - c.gap);
    gl.uniform1f(u("uScale"), 0.5);
    gl.uniform3f(u("uColor"), ...(FRONT_RGB.map((x) => x / 255) as [number, number, number]));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const px = new Uint8Array(4);
    gl.readPixels(W / 2, H / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    setReal(px[0] > 128 ? "front" : px[2] > 128 ? "back" : "none");
  }, [canvas, c]);
  return real;
}

/** График глубины(d): линейная или логарифмическая ось расстояния. */
function DepthChart({ c, logX }: { c: Layers; logX: boolean }) {
  const PW = 360;
  const PH = 200;
  const L = 40;
  const R = 10;
  const T = 10;
  const B = 30;
  const { near: n, far: f, d } = c;
  const x = (dd: number) =>
    L + (PW - L - R) * (logX ? Math.log(dd / n) / Math.log(f / n) : dd / f);
  const y = (z: number) => T + (PH - T - B) * (1 - z);
  const pts: string[] = [];
  for (let i = 0; i <= 240; i++) {
    const dd = logX ? n * (f / n) ** (i / 240) : n + ((f - n) * (i / 240) ** 3);
    pts.push(`${x(dd).toFixed(1)},${y(depth(dd, n, f)).toFixed(1)}`);
  }
  const ten = 10 * n;
  const zTen = depth(Math.min(ten, f), n, f);
  const z = depth(d, n, f);
  const xticks = logX
    ? [n, ...[0.001, 0.01, 0.1, 1, 10, 100, 1000, 10000].filter((v) => v > n * 1.5 && v < f / 1.5), f]
    : [0, f / 4, f / 2, (3 * f) / 4, f];
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} className="dp-chart" role="img" aria-label="График глубины от расстояния">
      {ten < f && (
        <rect x={x(logX ? n : 0)} y={T} width={x(ten) - x(logX ? n : 0)} height={PH - T - B} className="dp-band" />
      )}
      {[0, 0.5, 0.9, 1].map((v) => (
        <g key={v}>
          <line x1={L} x2={PW - R} y1={y(v)} y2={y(v)} className={v === 0.9 ? "dp-mark" : "dp-grid"} />
          <text x={L - 4} y={y(v) + 3} className="dp-ax" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {xticks.map((v, i) => (
        <text key={i} x={x(Math.max(v, logX ? n : 0))} y={PH - B + 14} className="dp-ax" textAnchor="middle">
          {sig(v, 2)}
        </text>
      ))}
      <text x={(L + PW - R) / 2} y={PH - 3} className="dp-ax" textAnchor="middle">
        расстояние d, м {logX ? "(логарифмическая шкала)" : ""}
      </text>
      {ten < f && (
        <>
          <line x1={x(ten)} x2={x(ten)} y1={T} y2={PH - B} className="dp-mark" />
          <text x={x(ten) + 4} y={y(0.62)} className="dp-label">
            10·near = {sig(ten)} м: глубина {sig(zTen, 4)}
          </text>
        </>
      )}
      <polyline points={pts.join(" ")} className="dp-curve" />
      <line x1={x(d)} x2={x(d)} y1={y(z)} y2={PH - B} className="dp-d" />
      <circle cx={x(d)} cy={y(z)} r={4.5} className="dp-dot" />
      <text x={Math.min(x(d), PW - 110)} y={Math.max(y(z) - 8, T + 10) + (z > 0.97 ? 22 : 0)} className="dp-label dp-label-d">
        d = {sig(d)}: {z.toFixed(6)}
      </text>
    </svg>
  );
}

/** Линейка ступенек буфера вокруг d: каждая полоса — одно значение 24-битного буфера. */
function StepRuler({ c }: { c: Layers }) {
  const RW = 520;
  const RH = 54;
  const { near: n, far: f, d, gap } = c;
  const step = stepApprox(d, n, f);
  const span = Math.max(gap * 1.7, step * 7);
  const lo = d - span * 0.75;
  const hi = d + span * 0.25;
  const x = (dd: number) => 10 + ((RW - 20) * (dd - lo)) / (hi - lo);
  const q0 = Math.round(depth(Math.max(lo, n), n, f) * SCALE);
  const q1 = Math.round(depth(Math.min(hi, f), n, f) * SCALE);
  const bands: { a: number; b: number; q: number }[] = [];
  if (q1 - q0 < 400)
    for (let q = q0 - 1; q <= q1 + 1; q++) {
      // Значение q получают точки, у которых round(глубина · SCALE) = q
      const a = distanceOf((q - 0.5) / SCALE, n, f);
      const b = distanceOf((q + 0.5) / SCALE, n, f);
      bands.push({ a: Math.max(a, lo), b: Math.min(b, hi), q });
    }
  const front = d - gap;
  return (
    <svg viewBox={`0 0 ${RW} ${RH}`} className="dp-ruler" role="img" aria-label="Ступеньки буфера глубины вокруг расстояния d">
      {bands.length ? (
        bands
          .filter((s) => s.b > s.a)
          .map((s) => (
            <rect
              key={s.q}
              x={x(s.a)}
              y={14}
              width={Math.max(0.5, x(s.b) - x(s.a))}
              height={30}
              className={s.q % 2 ? "dp-step dp-step-odd" : "dp-step"}
            />
          ))
      ) : (
        <rect x={10} y={14} width={RW - 20} height={30} className="dp-step-fine" />
      )}
      <text x={10} y={10} className="dp-ax">
        {len(d - lo)} ближе
      </text>
      <text x={RW - 10} y={10} className="dp-ax" textAnchor="end">
        {len(hi - d)} дальше
      </text>
      {[
        [d, BACK_RGB],
        [front, FRONT_RGB],
      ].map(([pos, col], k) => (
        <line key={k} x1={x(pos as number)} x2={x(pos as number)} y1={8} y2={50} stroke={rgb(col as readonly number[])} strokeWidth={3} />
      ))}
    </svg>
  );
}

export function DepthPrecisionViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [c, setC] = useState<Layers>(PRESETS[0].layers);
  const [logX, setLogX] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const update = (p: Partial<Layers>) => {
    setPresetId("");
    setC((old) => {
      const next = { ...old, ...p };
      next.far = Math.max(next.far, next.near * 2);
      next.d = Math.min(Math.max(next.d, next.near * 1.01), next.far);
      next.gap = Math.min(next.gap, next.d - next.near);
      return next;
    });
  };
  const real = useRealLayers(canvas, c);
  const r = layers(c);
  const { near: n, far: f, d } = c;
  const step = stepExact(d, n, f);
  const model = r.frontWins ? "front" : "back";
  const note = PRESETS.find((p) => p.id === presetId)?.note;

  return (
    <figure className="viz dp-viz">
      <figcaption className="viz-title">{title ?? "Точность глубины: near, far и миллиметры"}</figcaption>
      <div className="mp-tabs dp-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === presetId}
            className={`btn btn-ghost btn-sm ${p.id === presetId ? "active" : ""}`}
            onClick={() => {
              setPresetId(p.id);
              setC(p.layers);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="dp-controls">
        <LogSlider label="near" value={n} min={0.001} max={10} text={`${sig(n)} м`} onChange={(near) => update({ near })} />
        <LogSlider label="far" value={f} min={1} max={10000} text={`${sig(f)} м`} onChange={(far) => update({ far })} />
        <LogSlider label="d" value={d} min={n * 1.01} max={f} text={`${sig(d)} м`} onChange={(dd) => update({ d: dd })} />
        <LogSlider
          label="зазор"
          value={c.gap}
          min={0.00001}
          max={Math.max(0.00002, Math.min(1, d - n))}
          allowZero
          text={c.gap === 0 ? "0 (одна плоскость)" : len(c.gap)}
          onChange={(gap) => update({ gap })}
        />
      </div>

      <div className="dp-body">
        <div className="dp-col">
          <div className="ts-dim">
            глубина(d) = f · (d − n) / (d · (f − n)) — сколько из диапазона 0…1 занято к расстоянию d
          </div>
          <DepthChart c={c} logX={logX} />
          <div className="ts-toggle" role="radiogroup" aria-label="Шкала расстояния">
            <span className="ts-toggle-l">ось d</span>
            {[false, true].map((v) => (
              <button
                key={String(v)}
                role="radio"
                aria-checked={logX === v}
                className={`btn btn-ghost btn-sm ${logX === v ? "active" : ""}`}
                onClick={() => setLogX(v)}
              >
                {v ? "логарифмическая" : "обычная"}
              </button>
            ))}
          </div>
          <div className="dp-line">
            до 10·near ({sig(10 * n)} м) уходит <b>{sig(100 * depth(Math.min(10 * n, f), n, f), 3)}%</b> значений
            буфера; на оставшиеся {sig(Math.max(0, f - 10 * n))} м — {sig(100 * (1 - depth(Math.min(10 * n, f), n, f)), 3)}%.
          </div>
        </div>

        <div className="dp-col">
          <div className="ts-dim">шаг буфера: Δd ≈ 2⁻²⁴ · d² · (f − n) / (f · n)</div>
          <div className="dp-big">
            на {sig(d)} м: <b>{len(step)}</b>
          </div>
          <div className="dp-line dp-mono">
            2⁻²⁴ · {sig(d)}² · ({sig(f)} − {sig(n)}) / ({sig(f)} · {sig(n)}) = {len(stepApprox(d, n, f))}
          </div>
          <table className="ts-table dp-table">
            <thead>
              <tr>
                <th>near</th>
                <th>10 м</th>
                <th>90 м</th>
                <th>{sig(d)} м</th>
              </tr>
            </thead>
            <tbody>
              {[...new Set([1, 0.1, 0.01, n])]
                .sort((a, b) => b - a)
                .map((nn) => (
                  <tr key={nn} className={nn === n ? "dp-cur" : ""}>
                    <th>{sig(nn)}</th>
                    {[10, 90, d].map((dd, k) => (
                      <td key={k}>{dd > f || dd <= nn ? "—" : len(stepApprox(dd, nn, f))}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
          <div className="ts-dim">
            far = {sig(f)}; строка выбранного near подсвечена. Сравни far 100 и 1000 — шаг почти тот же.
          </div>
        </div>
      </div>

      <div className="dp-layers">
        <div className="dp-col">
          <div className="ts-dim">
            ступеньки буфера вокруг d: каждая полоса — одно значение (глубина · (2²⁴ − 1), округлённая); два слоя в одной
            полосе видеокарта не различает
          </div>
          <StepRuler c={c} />
          <div className="dp-line dp-mono">
            <span className="bl-sw" style={{ background: rgb(BACK_RGB) }} /> дальний ({sig(d)} м): {group(r.qBack)}
            <br />
            <span className="bl-sw" style={{ background: rgb(FRONT_RGB) }} /> ближний ({sig(d - c.gap, 7)} м):{" "}
            {c.offset ? `${group(r.qFront + 1)} − 1 (смещение) = ${group(r.qFront)}` : group(r.qFront)}
            <br />
            {r.qFront < r.qBack
              ? "у ближнего значение меньше — LESS его пропустит"
              : r.qFront === r.qBack
                ? "значения равны — LESS («строго меньше») ближний не пропустит"
                : "у ближнего значение больше — он проиграет"}
          </div>
          <div className="dp-line">
            глубины: дальний {r.zBack.toFixed(8)}, ближний {r.zFront.toFixed(8)} → разница{" "}
            <b>{sig(r.margin - (c.offset ? 1 : 0), 3)}</b> шага
            {c.offset && <> + 1 шаг polygonOffset = <b>{sig(r.margin, 3)}</b></>}
          </div>
          <label className="bl-check">
            <input type="checkbox" checked={c.offset} onChange={(e) => update({ offset: e.target.checked })} />{" "}
            polygonOffset(−1, −1) для ближнего слоя
          </label>
        </div>
        <div className="dp-col">
          <div className="ts-dim">
            настоящий WebGL2: сначала дальний (синий), потом ближний (оранжевый), depthFunc LESS
          </div>
          <canvas ref={canvas} width={W} height={H} className="dp-canvas" aria-label="Настоящий WebGL2: два слоя" />
          <div className="dp-line">
            модель:{" "}
            {r.clipped ? (
              <>ближний слой ближе near — обрезан</>
            ) : (
              <>
                {r.frontWins ? "ближний выигрывает" : "ближний проигрывает (значения равны или дальний меньше)"}
                {r.borderline && <span className="ts-dim"> — у самой границы, меньше 2.5 шага</span>}
              </>
            )}
          </div>
          {real && !r.clipped && (
            <div className="dp-line">
              в этом браузере: виден <b>{real === "front" ? "ближний" : real === "back" ? "дальний" : "фон"}</b>{" "}
              {real === model ? (
                <span className="ts-ok">— совпадает</span>
              ) : r.borderline ? (
                <span className="ts-ok">
                  — не совпало, но это граница: видеокарта считает вершину во float32 и ошибается на шаг-другой
                </span>
              ) : (
                <span className="ts-bad">— расходится с моделью</span>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {note ?? "Двигай ползунки: near меняет шаг во столько же раз, d — в квадрате, far почти не влияет."}
        </div>
      </div>
    </figure>
  );
}
