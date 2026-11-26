// Смешивание одного пикселя (урок 39/08). Слева — цвета dst (фон в буфере) и src (выход шейдера), множители S и D,
// уравнение, blendFuncSeparate, предумноженный цвет, blendColor. В центре — расчёт модели (blend.ts, сверена с Chrome)
// по каналам R, G, B, A. Справа — настоящий WebGL2 с теми же вызовами: холст очищен цветом dst, в середине нарисован
// src; readPixels читает байты буфера, а браузер складывает холст со страницей (белой или тёмной) по атрибуту
// premultipliedAlpha — это видно глазом, числа — по формуле композитинга.

import { useEffect, useRef, useState } from "react";
import {
  EQUATIONS,
  FACTORS,
  FS,
  GL_ENUM,
  PAGES,
  PRESETS,
  VS,
  blendPixel,
  composite,
  factorText,
  premultInvalid,
  type Equation,
  type Factor,
  type Page,
  type Rgba,
  type Setup,
} from "./blend";

const CH = ["R", "G", "B", "A"];
const f2 = (x: number) => {
  const r = Math.round(x * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
};
const rgb = (c: readonly number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const W = 240;
const H = 120;
/** Где нарисован src: прямоугольник справа, слева — только фон dst. */
const BOX = { x: 110, y: 20, w: 110, h: 80 };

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
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return p;
}

/** Настоящий WebGL2: те же вызовы, что в строке кода. Возвращает байты буфера в середине src и код ошибки. */
function useRealBlend(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  s: Setup,
  pma: boolean,
) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; p: WebGLProgram } | null>(
    null,
  );
  const [real, setReal] = useState<{ px: number[]; err: number } | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current || ctx.current.gl.canvas !== el) {
      const gl = el.getContext("webgl2", {
        antialias: false,
        premultipliedAlpha: pma,
        preserveDrawingBuffer: true,
      });
      if (!gl) return;
      ctx.current = { gl, p: compile(gl) };
    }
    const { gl, p } = ctx.current;
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(...s.dst);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.ONE, gl.ZERO);
    gl.blendEquation(gl.FUNC_ADD);
    gl.getError();
    if (s.blend) gl.enable(gl.BLEND);
    gl.blendColor(...s.constant);
    gl.blendEquation(GL_ENUM[s.equation]);
    if (s.separate)
      gl.blendFuncSeparate(
        GL_ENUM[s.srcRGB],
        GL_ENUM[s.dstRGB],
        GL_ENUM[s.srcA],
        GL_ENUM[s.dstA],
      );
    else gl.blendFunc(GL_ENUM[s.srcRGB], GL_ENUM[s.dstRGB]);
    const err = gl.getError();
    gl.uniform4f(gl.getUniformLocation(p, "uColor"), ...s.src);
    gl.uniform1i(
      gl.getUniformLocation(p, "uPremultiply"),
      s.premultiply ? 1 : 0,
    );
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(BOX.x, H - BOX.y - BOX.h, BOX.w, BOX.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    const px = new Uint8Array(4);
    gl.readPixels(
      BOX.x + BOX.w / 2,
      H - BOX.y - BOX.h / 2,
      1,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      px,
    );
    setReal({ px: [...px], err });
  }, [canvas, s, pma]);
  return real;
}

function Slider({
  label,
  value,
  onChange,
  extra,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  extra?: string;
}) {
  return (
    <label className="bl-slider">
      <span className="bl-slider-l">{label}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="bl-slider-v">
        {f2(value)}
        {extra && <span className="ts-dim"> {extra}</span>}
      </span>
    </label>
  );
}

function ColorBox({
  title,
  color,
  onChange,
  bytes,
}: {
  title: string;
  color: Rgba;
  onChange: (c: Rgba) => void;
  bytes?: boolean;
}) {
  return (
    <div className="bl-color">
      <div className="bl-color-head">
        <span
          className="bl-sw"
          style={{ background: rgb(color.map((x) => x * 255)) }}
        />
        {title}
      </div>
      {color.map((v, k) => (
        <Slider
          key={k}
          label={CH[k]}
          value={v}
          extra={bytes ? `→ ${Math.round(v * 255)}` : undefined}
          onChange={(x) => {
            const next = [...color] as Rgba;
            next[k] = x;
            onChange(next);
          }}
        />
      ))}
    </div>
  );
}

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <label className="bl-select">
      <span className="ts-toggle-l">{label}</span>
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function code(s: Setup): string[] {
  const g = (x: string) => `gl.${x}`;
  const c = (x: Rgba) => x.map(f2).join(", ");
  const lines = [`gl.clearColor(${c(s.dst)});  gl.clear(gl.COLOR_BUFFER_BIT);`];
  if (!s.blend) lines.push("gl.disable(gl.BLEND);");
  else {
    lines.push("gl.enable(gl.BLEND);");
    const used = [s.srcRGB, s.dstRGB, ...(s.separate ? [s.srcA, s.dstA] : [])];
    if (used.some((f) => f.includes("CONSTANT")))
      lines.push(`gl.blendColor(${c(s.constant)});`);
    if (s.equation !== "FUNC_ADD")
      lines.push(`gl.blendEquation(${g(s.equation)});`);
    lines.push(
      s.separate
        ? `gl.blendFuncSeparate(${[s.srcRGB, s.dstRGB, s.srcA, s.dstA].map(g).join(", ")});`
        : `gl.blendFunc(${g(s.srcRGB)}, ${g(s.dstRGB)});`,
    );
  }
  lines.push(
    s.premultiply
      ? `// шейдер: outColor = vec4(c.rgb * c.a, c.a), c = (${c(s.src)})`
      : `// шейдер: outColor = vec4(${c(s.src)})`,
  );
  return lines;
}

export function BlendViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState<string | null>("normal");
  const [s, setS] = useState<Setup>(PRESETS[0].setup);
  const [page, setPage] = useState<Page>("white");
  const [pma, setPma] = useState(true);
  const update = (patch: Partial<Setup>) => {
    setPresetId(null);
    setS((prev) => ({ ...prev, ...patch }));
  };
  const preset = PRESETS.find((p) => p.id === presetId);
  const r = blendPixel(s);
  const canvas = useRef<HTMLCanvasElement>(null);
  const real = useRealBlend(canvas, s, pma);
  const diff = real
    ? Math.max(...r.bytes.map((b, k) => Math.abs(b - real.px[k])))
    : 0;
  const errOk = real ? (real.err !== 0) === (r.error !== null) : true;
  const minmax = s.blend && (s.equation === "MIN" || s.equation === "MAX");
  /** Есть множители: смешивание включено и уравнение не MIN / MAX. */
  const mix = s.blend && !minmax;
  const usesConst =
    s.blend &&
    [s.srcRGB, s.dstRGB, ...(s.separate ? [s.srcA, s.dstA] : [])].some((f) =>
      f.includes("CONSTANT"),
    );
  const onPage = composite(r.bytes, PAGES[page], pma);
  const badPremult = pma && premultInvalid(r.bytes);

  let note = preset?.note;
  if (!note) {
    if (r.error)
      note =
        "Пара CONSTANT_COLOR и CONSTANT_ALPHA в одном blendFunc запрещена: INVALID_OPERATION, вызов не выполнен, действуют прежние множители (здесь — ONE, ZERO по умолчанию).";
    else if (!s.blend)
      note =
        "BLEND выключен: цвет шейдера записывается как есть, вместе с альфой. Четвёртое число шейдера ничего не смешивает.";
    else if (minmax)
      note = `${s.equation} сравнивает src и dst по каналам и не использует множители — поменяй S и D, итог тот же.`;
    else if (s.dst[3] < 1)
      note =
        "Фон в буфере прозрачный (dst.A < 1): итоговую альфу браузер использует, чтобы сложить холст со страницей. Смотри строку A и цвет на странице справа.";
    else
      note =
        "Двигай ползунки и меняй множители: строка каждого канала считается отдельно, итог обрезается до 0…1 и пишется байтом round(x · 255).";
  }

  const eqSign = s.equation === "FUNC_SUBTRACT" ? "−" : "+";

  return (
    <figure className="viz bl-viz">
      <figcaption className="viz-title">
        {title ?? "Смешивание одного пикселя: src, dst и множители"}
      </figcaption>
      <div className="mp-tabs bl-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === presetId}
            className={`btn btn-ghost btn-sm ${p.id === presetId ? "active" : ""}`}
            onClick={() => {
              setPresetId(p.id);
              setS(p.setup);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="bl-top">
        <ColorBox
          title="dst — фон в буфере (clearColor)"
          color={s.dst}
          bytes
          onChange={(dst) => update({ dst })}
        />
        <ColorBox
          title="src — цвет из шейдера"
          color={s.src}
          onChange={(src) => update({ src })}
        />
        <div className="bl-opts">
          <label className="bl-check">
            <input
              type="checkbox"
              checked={s.blend}
              onChange={(e) => update({ blend: e.target.checked })}
            />{" "}
            gl.enable(gl.BLEND)
          </label>
          <Select<Factor>
            label="S (src)"
            value={s.srcRGB}
            options={FACTORS}
            disabled={!s.blend}
            onChange={(srcRGB) => update({ srcRGB })}
          />
          <Select<Factor>
            label="D (dst)"
            value={s.dstRGB}
            options={FACTORS}
            disabled={!s.blend}
            onChange={(dstRGB) => update({ dstRGB })}
          />
          <Select<Equation>
            label="уравнение"
            value={s.equation}
            options={EQUATIONS}
            disabled={!s.blend}
            onChange={(equation) => update({ equation })}
          />
          <label className="bl-check">
            <input
              type="checkbox"
              checked={s.separate}
              disabled={!s.blend}
              onChange={(e) => update({ separate: e.target.checked })}
            />{" "}
            blendFuncSeparate: свои множители для альфы
          </label>
          {s.separate && (
            <>
              <Select<Factor>
                label="S альфы"
                value={s.srcA}
                options={FACTORS}
                disabled={!s.blend}
                onChange={(srcA) => update({ srcA })}
              />
              <Select<Factor>
                label="D альфы"
                value={s.dstA}
                options={FACTORS}
                disabled={!s.blend}
                onChange={(dstA) => update({ dstA })}
              />
            </>
          )}
          <label className="bl-check">
            <input
              type="checkbox"
              checked={s.premultiply}
              onChange={(e) => update({ premultiply: e.target.checked })}
            />{" "}
            шейдер умножает цвет на α (предумноженный)
          </label>
        </div>
        {usesConst && (
          <ColorBox
            title="blendColor — константа"
            color={s.constant}
            onChange={(constant) => update({ constant })}
          />
        )}
      </div>

      <pre className="bl-code">{code(s).join("\n")}</pre>

      <div className="bl-body">
        <div className="bl-calc">
          <div className="ts-dim">
            {!s.blend
              ? "смешивание выключено — итог = src"
              : minmax
                ? `итог = ${s.equation === "MIN" ? "min" : "max"}(src, dst) по каналам`
                : `итог = ${
                    s.equation === "FUNC_REVERSE_SUBTRACT"
                      ? "dst · D − src · S"
                      : `src · S ${eqSign} dst · D`
                  }, потом обрезка до 0…1`}
          </div>
          {r.error && (
            <div className="ts-bad">
              gl.getError() = INVALID_OPERATION: CONSTANT_COLOR и CONSTANT_ALPHA
              в одной паре. Вызов не выполнен — считаются ONE, ZERO.
            </div>
          )}
          <table className="ts-table bl-table">
            <thead>
              <tr>
                <th></th>
                {mix ? (
                  <>
                    <th>src · S</th>
                    <th>dst · D</th>
                  </>
                ) : (
                  <>
                    <th>src</th>
                    <th>dst</th>
                  </>
                )}
                <th>{s.blend ? "итог" : ""}</th>
                <th>байт</th>
              </tr>
            </thead>
            <tbody>
              {r.channels.map((c, k) => (
                <tr key={k}>
                  <th>{CH[k]}</th>
                  {mix ? (
                    <>
                      <td title={`S = ${factorText(c.sFactor, k)}`}>
                        {f2(c.src)} · {f2(c.S)} = {f2(c.srcS)}
                      </td>
                      <td title={`D = ${factorText(c.dFactor, k)}`}>
                        {f2(c.dst)} · {f2(c.D)} = {f2(c.dstD)}
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{f2(c.src)}</td>
                      <td>{f2(c.dst)}</td>
                    </>
                  )}
                  <td>
                    {c.raw !== c.out ? (
                      <>
                        <span className="bl-clip">{f2(c.raw)}</span> → {f2(c.out)}
                      </>
                    ) : (
                      f2(c.out)
                    )}
                  </td>
                  <td>
                    <b>{c.byte}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {mix && (
            <div className="bl-factors">
              {[
                ["S", r.used.srcRGB, r.used.srcA],
                ["D", r.used.dstRGB, r.used.dstA],
              ].map(([n, rgbF, aF]) => (
                <div key={n}>
                  <b>{n}</b> = <code>{rgbF}</code>: RGB — {factorText(rgbF as Factor, 0).replace(".R", ".канал")}
                  {", "}A — {factorText(aF as Factor, 3)}
                  {aF !== rgbF && (
                    <>
                      {" "}
                      (<code>{aF}</code>)
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
          {!s.separate && mix && (
            <div className="ts-dim">
              blendFunc задаёт одну пару для всех четырёх каналов — строка A
              считается теми же множителями.
            </div>
          )}
        </div>

        <div className="bl-real">
          <div className="ts-dim">настоящий WebGL2: слева только dst, справа src поверх</div>
          <div
            className="bl-page"
            style={{ background: rgb(PAGES[page]) }}
          >
            <canvas
              key={String(pma)}
              ref={canvas}
              width={W}
              height={H}
              className="bl-canvas"
              aria-label="Настоящий WebGL2: фон dst и прямоугольник src"
            />
          </div>
          <div className="ts-controls">
            <div className="ts-toggle" role="radiogroup" aria-label="Страница">
              <span className="ts-toggle-l">страница</span>
              {(["white", "dark"] as const).map((p) => (
                <button
                  key={p}
                  role="radio"
                  aria-checked={page === p}
                  className={`btn btn-ghost btn-sm ${page === p ? "active" : ""}`}
                  onClick={() => setPage(p)}
                >
                  {p === "white" ? "белая" : "тёмная"}
                </button>
              ))}
            </div>
            <div
              className="ts-toggle"
              role="radiogroup"
              aria-label="Атрибут premultipliedAlpha"
            >
              <span className="ts-toggle-l">premultipliedAlpha</span>
              {[true, false].map((v) => (
                <button
                  key={String(v)}
                  role="radio"
                  aria-checked={pma === v}
                  className={`btn btn-ghost btn-sm ${pma === v ? "active" : ""}`}
                  onClick={() => setPma(v)}
                >
                  {String(v)}
                </button>
              ))}
            </div>
          </div>
          <div className="bl-line">
            буфер, модель: <code>({r.bytes.join(", ")})</code>
          </div>
          {real && (
            <div className="bl-line">
              буфер в этом браузере (readPixels):{" "}
              <code>({real.px.join(", ")})</code>{" "}
              {diff === 0 && errOk ? (
                <span className="ts-ok">— совпадает</span>
              ) : diff <= 1 && errOk ? (
                <span className="ts-ok">
                  — на 1 отличается: видеокарта округлила x · 255 на границе .5
                  иначе
                </span>
              ) : (
                <span className="ts-bad">— расходится с моделью</span>
              )}
            </div>
          )}
          <div className="bl-line">
            на странице:{" "}
            {pma
              ? "цвет + фон · (1 − α)"
              : "цвет · α + фон · (1 − α)"}{" "}
            ={" "}
            <span className="bl-sw" style={{ background: rgb(onPage) }} />{" "}
            <code>({onPage.join(", ")})</code>
          </div>
          {badPremult && (
            <div className="ts-bad">
              Цвет больше альфы — для premultipliedAlpha: true такой пиксель
              некорректен: спецификация не обещает, что получится на странице
              (формула выше — то, что показывает Chrome).
            </div>
          )}
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">{note}</div>
      </div>
    </figure>
  );
}
