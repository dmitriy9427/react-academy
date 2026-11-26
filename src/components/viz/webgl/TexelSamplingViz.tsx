// Как texture() берёт цвет в точке (урок 39/06). Сверху — картинка 2×2 крупно в области u, v от −1 до 2: фон рисует
// настоящий WebGL2 страницы с выбранными фильтром и wrap, поверх — сетка текселей, их центры и точка, которую тянут
// мышью. Справа — расчёт модели (texelsampling.ts, сверена с Chrome) и цвет, который вернул настоящий texture() в этой
// точке. Снизу — шахматка 16×16 в области 4×4 пикселя: уровни mip вручную или как выберет видеокарта, сдвиг картинки.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CHECKER,
  CHECKER_BYTES,
  FILTERS,
  FS_MIP,
  FS_VIEW,
  GL_ENUM,
  MIP_CHAIN,
  MIP_LEVELS,
  MIP_PIXELS,
  PRESETS,
  SHIFTS,
  TEXEL_NAMES,
  TEX_BYTES,
  TEX_N,
  VIEW_HI,
  VIEW_LO,
  VIEW_PX,
  VS,
  WRAPS,
  mipLevelOf,
  mipPoint,
  mipResult,
  mipSample,
  sample2x2,
  snap,
  type Filter,
  type MipMode,
  type Rgba,
  type Setup,
  type Wrap,
} from "./texelsampling";

const rgb = (c: Rgba | number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const f3 = (x: number) =>
  Math.abs(x) < 5e-5 ? "0" : x.toFixed(4).replace(/\.?0+$/, "");
const f2 = (x: number) => (Math.round(x * 100) / 100).toString();
const near = (a: number[], b: number[]) =>
  a.slice(0, 3).every((x, k) => Math.abs(x - b[k]) <= 1);

function compile(gl: WebGL2RenderingContext, fs: string) {
  const sh = (t: number, s: string) => {
    const x = gl.createShader(t)!;
    gl.shaderSource(x, s);
    gl.compileShader(x);
    return x;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  return p;
}

/** Часть 1 в настоящем WebGL2: фон — вся область, «зонд» — texture() в точке (u, v), прочитанный readPixels. */
function useViewGl(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  s: Setup,
) {
  const ctx = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    tex: WebGLTexture;
  } | null>(null);
  const [probe, setProbe] = useState<number[] | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current || ctx.current.gl.canvas !== el) {
      const gl = el.getContext("webgl2", {
        antialias: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) return;
      const program = compile(gl, FS_VIEW);
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        TEX_N,
        TEX_N,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(TEX_BYTES),
      );
      ctx.current = { gl, program, tex };
    }
    const { gl, program, tex } = ctx.current;
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, GL_ENUM[s.filter]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, GL_ENUM[s.filter]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, GL_ENUM[s.wrapS]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, GL_ENUM[s.wrapT]);
    const loc = (n: string) => gl.getUniformLocation(program, n);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    // Зонд: одна точка в пиксель (0, 0), прочитать, потом фон поверх
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    gl.uniform1i(loc("uProbe"), 1);
    gl.uniform2f(loc("uPoint"), s.u, s.v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.disable(gl.SCISSOR_TEST);
    gl.uniform1i(loc("uProbe"), 0);
    gl.uniform2f(loc("uLo"), VIEW_LO, VIEW_LO);
    gl.uniform2f(loc("uHi"), VIEW_HI, VIEW_HI);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    setProbe([...px]);
  }, [canvas, s.u, s.v, s.filter, s.wrapS, s.wrapT]);
  return probe;
}

/** Часть 2 в настоящем WebGL2: шахматка 16×16 с generateMipmap на холсте 4×4. */
function useMipGl(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  mode: MipMode,
  shift: number,
) {
  const ctx = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    tex: WebGLTexture;
  } | null>(null);
  const [pixels, setPixels] = useState<number[][] | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current || ctx.current.gl.canvas !== el) {
      const gl = el.getContext("webgl2", {
        antialias: false,
        preserveDrawingBuffer: true,
      });
      if (!gl) return;
      const program = compile(gl, FS_MIP);
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        CHECKER,
        CHECKER,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(CHECKER_BYTES),
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      ctx.current = { gl, program, tex };
    }
    const { gl, program, tex } = ctx.current;
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (mode.kind === "level") {
      // Читать только этот уровень: он становится «базовым» и последним
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, mode.level);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, mode.level);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        GL_ENUM[mode.filter],
      );
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MAG_FILTER,
        GL_ENUM[mode.filter],
      );
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, 0);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 1000);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, GL_ENUM[mode.min]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    gl.uniform1f(gl.getUniformLocation(program, "uShift"), shift / CHECKER);
    gl.viewport(0, 0, MIP_PIXELS, MIP_PIXELS);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(4 * MIP_PIXELS * MIP_PIXELS);
    gl.readPixels(0, 0, MIP_PIXELS, MIP_PIXELS, gl.RGBA, gl.UNSIGNED_BYTE, px);
    setPixels(
      Array.from({ length: MIP_PIXELS * MIP_PIXELS }, (_, i) => [
        ...px.slice(4 * i, 4 * i + 4),
      ]),
    );
  }, [canvas, mode, shift]);
  return pixels;
}

// ——— Часть 1: схема ———

const SCALE = VIEW_PX / (VIEW_HI - VIEW_LO); // 128 пикселей схемы на единицу u
const TEXEL = SCALE / TEX_N; // 64
const sx = (u: number) => (u - VIEW_LO) * SCALE;
const sy = (v: number) => VIEW_PX - (v - VIEW_LO) * SCALE;
const VIRT = Array.from(
  { length: (VIEW_HI - VIEW_LO) * TEX_N },
  (_, k) => k + VIEW_LO * TEX_N,
); // −2…3

function Toggle<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: T[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="ts-toggle" role="radiogroup" aria-label={label}>
      <span className="ts-toggle-l">{label}</span>
      {options.map((o) => (
        <button
          key={o}
          role="radio"
          aria-checked={o === value}
          disabled={disabled}
          className={`btn btn-ghost btn-sm ${o === value ? "active" : ""}`}
          onClick={() => onChange(o)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Stage({
  s,
  onMove,
}: {
  s: Setup;
  onMove: (u: number, v: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState(false);
  const probe = useViewGl(canvas, s);
  const smp = sample2x2(s.u, s.v, s.filter, s.wrapS, s.wrapT);

  const toUv = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const clamp = (x: number) =>
      Math.min(VIEW_HI - 1 / 512, Math.max(VIEW_LO + 1 / 512, x));
    return {
      u: snap(clamp(p.x / SCALE + VIEW_LO)),
      v: snap(clamp((VIEW_PX - p.y) / SCALE + VIEW_LO)),
    };
  };
  const move = (e: React.PointerEvent) => {
    const p = toUv(e);
    if (p) onMove(p.u, p.v);
  };
  const key = (e: React.KeyboardEvent) => {
    const d = e.shiftKey ? 1 / 16 : 1 / 256;
    const dirs: Record<string, [number, number]> = {
      ArrowLeft: [-d, 0],
      ArrowRight: [d, 0],
      ArrowUp: [0, d],
      ArrowDown: [0, -d],
    };
    const m = dirs[e.key];
    if (!m) return;
    e.preventDefault();
    onMove(
      snap(Math.min(VIEW_HI, Math.max(VIEW_LO, s.u + m[0]))),
      snap(Math.min(VIEW_HI, Math.max(VIEW_LO, s.v + m[1]))),
    );
  };

  const P = { x: sx(s.u), y: sy(s.v) };
  const center = (vi: number, vj: number) => ({
    x: sx((vi + 0.5) / TEX_N),
    y: sy((vj + 0.5) / TEX_N),
  });
  const c = smp.corners;

  return (
    <div className="ts-stage-wrap">
      <div className="ts-stage-col">
        <div className="ts-stage">
          <canvas
            ref={canvas}
            width={VIEW_PX}
            height={VIEW_PX}
            aria-hidden="true"
          />
          <svg
            ref={svg}
            viewBox={`0 0 ${VIEW_PX} ${VIEW_PX}`}
            className={`ts-svg ${dragging ? "ts-dragging" : ""}`}
            role="slider"
            tabIndex={0}
            aria-label="Точка выборки (u, v): тяни мышью или стрелками, Shift — шаг крупнее"
            aria-valuetext={`u = ${f3(s.u)}, v = ${f3(s.v)}`}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              setDragging(true);
              move(e);
            }}
            onPointerMove={(e) => dragging && move(e)}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onKeyDown={key}
          >
            {/* Затемнение «за краем» и рамка самой текстуры 0…1 */}
            <path
              d={`M0 0 H${VIEW_PX} V${VIEW_PX} H0 Z M${sx(0)} ${sy(1)} V${sy(0)} H${sx(1)} V${sy(1)} Z`}
              className="ts-outside"
              fillRule="evenodd"
            />
            {VIRT.map((k) => (
              <g key={k}>
                <line
                  x1={sx(k / TEX_N)}
                  x2={sx(k / TEX_N)}
                  y1={0}
                  y2={VIEW_PX}
                  className="ts-grid"
                />
                <line
                  y1={sy(k / TEX_N)}
                  y2={sy(k / TEX_N)}
                  x1={0}
                  x2={VIEW_PX}
                  className="ts-grid"
                />
              </g>
            ))}
            <rect
              x={sx(0)}
              y={sy(1)}
              width={SCALE}
              height={SCALE}
              className="ts-frame"
            />
            {[VIEW_LO, 0, 1, VIEW_HI].map((t) => (
              <g key={t}>
                <text
                  x={sx(t) + (t === VIEW_HI ? -3 : 3)}
                  y={VIEW_PX - 4}
                  className="ts-axis"
                  textAnchor={t === VIEW_HI ? "end" : "start"}
                >
                  u={t}
                </text>
                {t !== VIEW_LO && (
                  <text
                    x={4}
                    y={sy(t) + (t === VIEW_HI ? 12 : -4)}
                    className="ts-axis"
                  >
                    v={t}
                  </text>
                )}
              </g>
            ))}
            {/* Центры текселей: подпись — настоящий номер после wrap */}
            {VIRT.map((vj) =>
              VIRT.map((vi) => {
                const p = center(vi, vj);
                return (
                  <circle
                    key={`${vi},${vj}`}
                    cx={p.x}
                    cy={p.y}
                    r={2.5}
                    className="ts-center"
                  />
                );
              }),
            )}

            {smp.filter === "NEAREST" ? (
              <>
                <rect
                  x={sx(c[0].vi / TEX_N)}
                  y={sy((c[0].vj + 1) / TEX_N)}
                  width={TEXEL}
                  height={TEXEL}
                  className="ts-pick"
                />
                <line
                  x1={P.x}
                  y1={P.y}
                  x2={center(c[0].vi, c[0].vj).x}
                  y2={center(c[0].vi, c[0].vj).y}
                  className="ts-link"
                />
              </>
            ) : (
              <>
                {/* Ячейка «между четырьмя центрами» и доли α, β */}
                <rect
                  x={center(c[0].vi, c[0].vj).x}
                  y={center(c[2].vi, c[2].vj).y}
                  width={TEXEL}
                  height={TEXEL}
                  className="ts-cell"
                />
                {c.map((k, n) => {
                  const p = center(k.vi, k.vj);
                  return (
                    <g key={n}>
                      <line
                        x1={P.x}
                        y1={P.y}
                        x2={p.x}
                        y2={p.y}
                        className="ts-link"
                        style={{ strokeWidth: 0.6 + 5 * k.weight }}
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={5}
                        className="ts-corner"
                        style={{ fill: rgb(k.color) }}
                      />
                      <text
                        x={p.x + (n % 2 ? 8 : -8)}
                        y={p.y + (n < 2 ? 15 : -8)}
                        textAnchor={n % 2 ? "start" : "end"}
                        className="ts-weight"
                      >
                        {Math.round(k.weight * 100)}%
                      </text>
                    </g>
                  );
                })}
              </>
            )}
            <circle
              cx={P.x}
              cy={P.y}
              r={8}
              className="ts-point"
              style={{ fill: rgb(smp.color) }}
            />
            <circle cx={P.x} cy={P.y} r={12} className="ts-point-ring" />
          </svg>
        </div>
        <div className="ts-stage-cap">
          Фон рисует настоящий WebGL2 с выбранными фильтром и wrap. Рамка — сама
          текстура (u, v от 0 до 1), снаружи — то, что вернёт wrap. Точки —
          центры текселей.
        </div>
      </div>
      <Readout s={s} probe={probe} />
    </div>
  );
}

function Readout({ s, probe }: { s: Setup; probe: number[] | null }) {
  const smp = sample2x2(s.u, s.v, s.filter, s.wrapS, s.wrapT);
  const c = smp.corners;
  const name = (k: (typeof c)[number]) => TEXEL_NAMES[k.j][k.i];
  const idx = (k: (typeof c)[number]) =>
    k.vi === k.i && k.vj === k.j
      ? `(${k.i}, ${k.j})`
      : `(${k.vi}, ${k.vj}) → (${k.i}, ${k.j})`;
  const ok = probe ? near(probe, smp.color) : true;
  return (
    <div className="ts-readout">
      <div className="ts-row">
        <code>u = {f3(s.u)}</code> <code>v = {f3(s.v)}</code>
      </div>
      <div className="ts-row ts-dim">
        в текселях: <code>u′ = u · 2 = {f3(smp.us)}</code>,{" "}
        <code>v′ = {f3(smp.vs)}</code>
      </div>
      {smp.filter === "NEAREST" ? (
        <div className="ts-row">
          NEAREST: тексель <code>(floor u′, floor v′)</code> ={" "}
          <code>{idx(c[0])}</code> —{" "}
          <b style={{ color: rgb(c[0].color) }}>{name(c[0])}</b>
        </div>
      ) : (
        <>
          <div className="ts-row">
            LINEAR: <code>i0 = floor(u′ − 0.5) = {c[0].vi}</code>,{" "}
            <code>α = {f2(smp.alpha)}</code>; <code>j0 = {c[0].vj}</code>,{" "}
            <code>β = {f2(smp.beta)}</code>
          </div>
          <table className="ts-table">
            <thead>
              <tr>
                <th>тексель → после wrap</th>
                <th>цвет</th>
                <th>вес</th>
              </tr>
            </thead>
            <tbody>
              {c.map((k, n) => (
                <tr key={n}>
                  <td>
                    <code>{idx(k)}</code>
                  </td>
                  <td>
                    <span
                      className="ts-sw"
                      style={{ background: rgb(k.color) }}
                    />{" "}
                    {name(k)}
                  </td>
                  <td>
                    <code>
                      {["(1−α)(1−β)", "α(1−β)", "(1−α)β", "αβ"][n]} ={" "}
                      {f2(k.weight)}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <div className="ts-row ts-result">
        <span
          className="ts-sw ts-sw-big"
          style={{ background: rgb(smp.color) }}
        />
        <div>
          <div>
            модель: <code>({smp.exact.slice(0, 3).map(f2).join(", ")})</code> →{" "}
            <code>({smp.color.slice(0, 3).join(", ")})</code>
          </div>
          <div className={ok ? "ts-ok" : "ts-bad"}>
            texture() в этом браузере:{" "}
            <code>{probe ? `(${probe.slice(0, 3).join(", ")})` : "—"}</code>
            {probe && (ok ? " — совпадает" : " — расходится с моделью")}
          </div>
        </div>
      </div>
    </div>
  );
}

// ——— Часть 2: шахматка и mip ———

const MIP_VIEW = 224;
const PIX = MIP_VIEW / MIP_PIXELS;
type MipChoice =
  | "l0"
  | "l1"
  | "l2"
  | "l3"
  | "l4"
  | "NEAREST_MIPMAP_NEAREST"
  | "LINEAR_MIPMAP_LINEAR";

function MipPart() {
  const [choice, setChoice] = useState<MipChoice>("l0");
  const [filter, setFilter] = useState<Filter>("NEAREST");
  const [shift, setShift] = useState(0);
  const mode: MipMode = useMemo(
    () =>
      choice.startsWith("l")
        ? { kind: "level", level: Number(choice.slice(1)), filter }
        : { kind: "auto", min: choice as "NEAREST_MIPMAP_NEAREST" },
    [choice, filter],
  );
  const canvas = useRef<HTMLCanvasElement>(null);
  const real = useMipGl(canvas, mode, shift);
  const { level, filter: f } = mipLevelOf(mode);
  const n = CHECKER >> level;
  const tx = MIP_VIEW / n;
  const result = mipResult(mode, shift);
  const ok = real ? result.flat().every((c, i) => near(real[i], c)) : true;
  const flat = result.flat();
  const uniform = flat.every((c) => c[0] === flat[0][0]);

  // Точки выборки (по u с wrap в 0…1) и что взято
  const marks = Array.from({ length: MIP_PIXELS * MIP_PIXELS }, (_, k) => {
    const px = k % MIP_PIXELS;
    const py = Math.floor(k / MIP_PIXELS);
    const p = mipPoint(px, py, shift);
    const sm = mipSample(mode, px, py, shift);
    return {
      k,
      x: (p.u - Math.floor(p.u)) * MIP_VIEW,
      y: MIP_VIEW - p.v * MIP_VIEW,
      sm,
    };
  });

  let note: string;
  if (mode.kind === "auto")
    note = `Видеокарта сравнила координаты соседних пикселей: на пиксель приходится ${CHECKER / MIP_PIXELS} текселя уровня 0, λ = log2 4 = 2 — читает уровень 2 (4×4), где все тексели серые. Сдвигай — серый не меняется.`;
  else if (level === 0 && f === "NEAREST")
    note = `Уровень 0, NEAREST: в каждом пикселе один тексель из 16, остальные 15 не видны. Все точки попали в тексели одной чётности — ${uniform ? (flat[0][0] === 0 ? "всё чёрное" : "всё белое") : "смешанно"}. Сдвинь на 1 тексель — цвет поменяется целиком: это и есть мерцание.`;
  else if (level === 0)
    note =
      "Уровень 0, LINEAR: смесь 4 текселей из 16. При сдвиге 0 точка ровно между центрами — серый, при сдвиге 0.5 точка в центре текселя — снова чёрный и белый. Всё равно мерцает.";
  else
    note = `Уровень ${level} (${n}×${n}): каждый тексель — уже среднее ${(CHECKER / n) ** 2} текселей шахматки, поэтому серый при любом сдвиге и фильтре.`;

  return (
    <div className="ts-mip">
      <div className="gs-sub">
        Уменьшение: шахматка 16×16 в области 4×4 пикселя
      </div>
      <div className="ts-controls">
        <div
          className="ts-toggle"
          role="radiogroup"
          aria-label="Какой mip-уровень читать"
        >
          <span className="ts-toggle-l">уровень</span>
          {Array.from({ length: MIP_LEVELS }, (_, l) => (
            <button
              key={l}
              role="radio"
              aria-checked={choice === `l${l}`}
              className={`btn btn-ghost btn-sm ${choice === `l${l}` ? "active" : ""}`}
              onClick={() => setChoice(`l${l}` as MipChoice)}
            >
              {l}: {CHECKER >> l}×{CHECKER >> l}
            </button>
          ))}
        </div>
        <div
          className="ts-toggle"
          role="radiogroup"
          aria-label="Пусть выберет видеокарта"
        >
          <span className="ts-toggle-l">выбирает GPU</span>
          {(["NEAREST_MIPMAP_NEAREST", "LINEAR_MIPMAP_LINEAR"] as const).map(
            (m) => (
              <button
                key={m}
                role="radio"
                aria-checked={choice === m}
                className={`btn btn-ghost btn-sm ${choice === m ? "active" : ""}`}
                onClick={() => setChoice(m)}
              >
                {m}
              </button>
            ),
          )}
        </div>
        <Toggle
          label="фильтр в уровне"
          value={f}
          options={FILTERS}
          onChange={setFilter}
          disabled={mode.kind === "auto"}
        />
        <div
          className="ts-toggle"
          role="radiogroup"
          aria-label="Сдвиг картинки по u в текселях уровня 0"
        >
          <span className="ts-toggle-l">сдвиг, текселей</span>
          {SHIFTS.map((x) => (
            <button
              key={x}
              role="radio"
              aria-checked={x === shift}
              className={`btn btn-ghost btn-sm ${x === shift ? "active" : ""}`}
              onClick={() => setShift(x)}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="ts-mip-body">
        <svg
          viewBox={`-2 -2 ${MIP_VIEW + 4} ${MIP_VIEW + 4}`}
          className="ts-mip-svg"
          role="img"
          aria-label={`Уровень ${level}: ${n}×${n} текселей, сетка 4×4 пикселя и точки выборки`}
        >
          {MIP_CHAIN[level].map((row, j) =>
            row.map((col, i) => (
              <rect
                key={`${i},${j}`}
                x={i * tx}
                y={MIP_VIEW - (j + 1) * tx}
                width={tx}
                height={tx}
                fill={rgb(col)}
              />
            )),
          )}
          {f === "NEAREST" &&
            marks.map(({ k, sm }) => (
              <rect
                key={k}
                x={sm.corners[0].i * tx}
                y={MIP_VIEW - (sm.corners[0].j + 1) * tx}
                width={tx}
                height={tx}
                className="ts-mip-pick"
              />
            ))}
          {Array.from({ length: MIP_PIXELS + 1 }, (_, k) => (
            <g key={k}>
              <line
                x1={k * PIX}
                x2={k * PIX}
                y1={0}
                y2={MIP_VIEW}
                className="ts-mip-px"
              />
              <line
                y1={k * PIX}
                y2={k * PIX}
                x1={0}
                x2={MIP_VIEW}
                className="ts-mip-px"
              />
            </g>
          ))}
          {marks.map(({ k, x, y, sm }) => (
            <circle
              key={k}
              cx={x}
              cy={y}
              r={4.5}
              className="ts-mip-dot"
              style={{ fill: rgb(sm.color) }}
            />
          ))}
        </svg>
        <div className="ts-mip-res">
          <div className="ts-dim">
            результат, 4×4 пикселя: модель и настоящий WebGL2
          </div>
          <div className="ts-mip-pair">
            <svg
              viewBox={`0 0 ${MIP_PIXELS} ${MIP_PIXELS}`}
              className="ts-mip-out"
              role="img"
              aria-label="Результат модели"
            >
              {result.map((row, py) =>
                row.map((c, px) => (
                  <rect
                    key={`${px},${py}`}
                    x={px}
                    y={MIP_PIXELS - 1 - py}
                    width={1}
                    height={1}
                    fill={rgb(c)}
                  />
                )),
              )}
            </svg>
            <canvas
              ref={canvas}
              width={MIP_PIXELS}
              height={MIP_PIXELS}
              className="ts-mip-out"
              aria-label="Настоящий WebGL2"
            />
          </div>
          <div className={ok ? "ts-ok" : "ts-bad"}>
            {uniform
              ? `все пиксели (${flat[0].slice(0, 3).join(", ")})`
              : "пиксели разные"}
            {real &&
              (ok ? " — WebGL2 совпадает" : " — WebGL2 расходится с моделью")}
          </div>
          <div className="viz-note">{note}</div>
        </div>
      </div>
    </div>
  );
}

export function TexelSamplingViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState<string | null>("center");
  const [s, setS] = useState<Setup>(PRESETS[0].setup);
  const preset = PRESETS.find((p) => p.id === presetId);
  const update = (patch: Partial<Setup>) => {
    setPresetId(null);
    setS((prev) => ({ ...prev, ...patch }));
  };
  const note =
    preset?.note ??
    (s.filter === "NEAREST"
      ? "NEAREST берёт тексель, в чей квадрат попала точка. Тяни точку за рамку — номер текселя уходит за 0…1, и wrap решает, какой настоящий тексель взять."
      : "LINEAR берёт четыре центра вокруг точки. Чем ближе точка к центру, тем больше его вес (толщина линии). У края один из соседей — за рамкой: его выбирает wrap.");

  return (
    <figure className="viz ts-viz">
      <figcaption className="viz-title">
        {title ?? "Какой тексель берёт texture()"}
      </figcaption>
      <div className="mp-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === presetId}
            className={`btn btn-ghost ${p.id === presetId ? "active" : ""}`}
            onClick={() => {
              setPresetId(p.id);
              setS(p.setup);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="ts-controls">
        <Toggle
          label="фильтр"
          value={s.filter}
          options={FILTERS}
          onChange={(filter) => update({ filter })}
        />
        <Toggle<Wrap>
          label="WRAP_S (u)"
          value={s.wrapS}
          options={WRAPS}
          onChange={(wrapS) => update({ wrapS })}
        />
        <Toggle<Wrap>
          label="WRAP_T (v)"
          value={s.wrapT}
          options={WRAPS}
          onChange={(wrapT) => update({ wrapT })}
        />
      </div>
      <Stage s={s} onMove={(u, v) => update({ u, v })} />
      <div className="viz-foot">
        <div className="viz-note">{note}</div>
      </div>
      <MipPart />
    </figure>
  );
}
