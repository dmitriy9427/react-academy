// Путь одной вершины (урок 39/07): угол куба → модельная → видовая → проекционная матрица → деление на w → viewport.
// На каждом шаге — матрица 4×4 (с номерами элементов Float32Array: хранится ПО СТОЛБЦАМ), расписанное умножение и
// получившийся вектор. Справа — тот же куб в настоящем WebGL2 страницы с теми же тремя uniform-матрицами; крестик —
// где пиксель должен быть по расчёту, а readPixels проверяет, что видеокарта нарисовала точку именно там.
// Модель (mvp.ts) сверена с Chrome в mvp.test.ts.

import { useEffect, useMemo, useRef, useState } from 'react';
import { CORNERS, LESSON_PARAMS, at, cubeMesh, fmt, rowTerms, stages, type Mat4, type MvpParams, type Vec4 } from './mvp';

const VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
uniform mat4 uModel, uView, uProjection;
uniform bool uPoint;
uniform vec3 uCorner;
out vec3 vColor;
void main() {
  vec3 p = uPoint ? uCorner : aPos;
  vColor = uPoint ? vec3(1.0) : aColor;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
  gl_PointSize = 7.0;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }`;

type Probe = { x: number; y: number; rgba: number[] } | null;

/** Куб и выбранный угол в настоящем WebGL2; возвращает, что лежит в предсказанном пикселе. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, p: MvpParams) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; u: Record<string, WebGLUniformLocation | null>; count: number } | null>(null);
  const [probe, setProbe] = useState<Probe>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current) {
      const gl = el.getContext('webgl2', { antialias: false });
      if (!gl) return;
      const sh = (t: number, s: string) => {
        const x = gl.createShader(t)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        return x;
      };
      const prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      gl.useProgram(prog);
      const { data, index } = cubeMesh();
      gl.bindVertexArray(gl.createVertexArray());
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.enableVertexAttribArray(0);
      gl.enableVertexAttribArray(1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      const u = Object.fromEntries(['uModel', 'uView', 'uProjection', 'uPoint', 'uCorner'].map((n) => [n, gl.getUniformLocation(prog, n)]));
      ctx.current = { gl, u, count: index.length };
    }
    const { gl, u, count } = ctx.current;
    const s = stages(p);
    gl.viewport(0, 0, p.width, p.height);
    gl.uniformMatrix4fv(u.uModel, false, new Float32Array(s.used[0]));
    gl.uniformMatrix4fv(u.uView, false, new Float32Array(s.used[1]));
    gl.uniformMatrix4fv(u.uProjection, false, new Float32Array(s.used[2]));
    gl.clearColor(0.06, 0.07, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform1i(u.uPoint, 0);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.uniform1i(u.uPoint, 1);
    gl.uniform3fv(u.uCorner, CORNERS[p.corner]);
    gl.drawArrays(gl.POINTS, 0, 1);
    if (s.visible && s.win) {
      const x = Math.min(p.width - 1, Math.floor(s.win[0]));
      const y = Math.min(p.height - 1, Math.floor(s.win[1]));
      const px = new Uint8Array(4);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      setProbe({ x, y, rgba: Array.from(px) });
    } else setProbe(null);
  }, [canvas, p]);
  return probe;
}

const AXES = ['x', 'y', 'z', 'w'];

/** Матрица 4×4 «как на бумаге» и мелко — номер элемента в Float32Array (по столбцам). */
function MatGrid({ m, hot }: { m: Mat4; hot?: (i: number) => boolean }) {
  return (
    <table className="mvp-mat" aria-label="матрица 4×4">
      <tbody>
        {[0, 1, 2, 3].map((r) => (
          <tr key={r}>
            {[0, 1, 2, 3].map((c) => {
              const i = c * 4 + r;
              return (
                <td key={c} className={hot?.(i) ? 'mvp-hot' : ''}>
                  <small>[{i}]</small>
                  {fmt(at(m, r, c))}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Vec({ v, label }: { v: (number | string)[]; label: string }) {
  return (
    <div className="mvp-vec">
      <span className="mvp-vlabel">{label}</span>
      <code>({v.map((n) => (typeof n === 'number' ? fmt(n) : n)).join(', ')})</code>
    </div>
  );
}

function Step({ name, what, m, input, hot }: { name: string; what: string; m: Mat4; input: Vec4; hot?: (i: number) => boolean }) {
  return (
    <div className="mvp-step">
      <div className="mvp-sname">
        × <b>{name}</b> <span className="mvp-muted">{what}</span>
      </div>
      <div className="mvp-sbody">
        <MatGrid m={m} hot={hot} />
        <div className="mvp-terms">
          {[0, 1, 2, 3].map((r) => (
            <div key={r}>
              <b>{AXES[r]}′</b> = {rowTerms(m, input, r)}
            </div>
          ))}
        </div>
      </div>
      <div className="mvp-f32">
        Float32Array: [{[0, 1, 2, 3].map((c) => m.slice(c * 4, c * 4 + 4).map((v) => fmt(v)).join(', ')).join(' │ ')}]
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, step, onChange, unit = '' }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="mvp-slider">
      <span>
        {label} <b>{fmt(value)}{unit}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

const SIZES: [number, number][] = [
  [200, 100],
  [100, 100],
  [100, 150],
];

export function MvpViz({ title }: { title?: string }) {
  const [p, setP] = useState<MvpParams>(LESSON_PARAMS);
  const set = <K extends keyof MvpParams>(k: K) => (v: MvpParams[K]) => setP((old) => ({ ...old, [k]: v }));
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = useMemo(() => stages(p), [p]);
  const probe = useRealGl(canvas, p);
  const [M, V, P] = s.used;
  const w = s.clip[3];
  const scale = 260 / Math.max(p.width, p.height * 1.3);
  const isWhite = probe ? probe.rgba[0] > 240 && probe.rgba[1] > 240 && probe.rgba[2] > 240 : false;
  const ok = (b: boolean) => <b className={b ? 'mvp-ok' : 'mvp-bad'}>{b ? '✓' : '✗'}</b>;

  return (
    <figure className="viz mvp-viz">
      <figcaption className="viz-title">{title ?? 'Путь одной вершины: модель → вид → проекция → ÷ w → пиксель'}</figcaption>

      <div className="mvp-controls">
        <div className="mvp-row">
          <label className="mvp-check">
            вершина куба
            <select value={p.corner} onChange={(e) => set('corner')(Number(e.target.value))}>
              {CORNERS.map((c, i) => (
                <option key={i} value={i}>
                  {i}: ({c.join(', ')})
                </option>
              ))}
            </select>
          </label>
          <label className="mvp-check">
            холст
            <select value={`${p.width}x${p.height}`} onChange={(e) => {
              const [wd, ht] = e.target.value.split('x').map(Number);
              setP((o) => ({ ...o, width: wd, height: ht }));
            }}>
              {SIZES.map(([wd, ht]) => (
                <option key={wd + 'x' + ht} value={`${wd}x${ht}`}>
                  {wd}×{ht} (aspect {fmt(wd / ht, 2)})
                </option>
              ))}
            </select>
          </label>
          <label className="mvp-check">
            <input type="checkbox" checked={p.rowMajorBug} onChange={(e) => set('rowMajorBug')(e.target.checked)} />
            🐞 матрицы записаны по строкам
          </label>
          <button type="button" className="mvp-btn" onClick={() => setP(LESSON_PARAMS)}>
            пример урока
          </button>
        </div>
        <div className="mvp-sliders">
          <Slider label="модель: поворот Y" value={p.rotY} min={-180} max={180} step={5} onChange={set('rotY')} unit="°" />
          <Slider label="модель: сдвиг x" value={p.tx} min={-2} max={2} step={0.1} onChange={set('tx')} />
          <Slider label="камера: eye.y" value={p.eyeY} min={-4} max={4} step={0.5} onChange={set('eyeY')} />
          <Slider label="камера: eye.z" value={p.eyeZ} min={0.5} max={12} step={0.5} onChange={set('eyeZ')} />
          <Slider label="fov" value={p.fov} min={20} max={120} step={5} onChange={set('fov')} unit="°" />
          <Slider label="near" value={p.near} min={0.1} max={4} step={0.1} onChange={set('near')} />
          <Slider label="far" value={p.far} min={2} max={30} step={1} onChange={set('far')} />
        </div>
      </div>

      <div className="mvp-body">
        <div className="mvp-chain">
          <Vec label="local — из буфера вершин" v={s.local} />
          <Step name="M (uModel)" what={`= T(${fmt(p.tx)}, 0, 0) · Ry(${fmt(p.rotY)}°): поставить куб в мир`} m={M} input={s.local} hot={(i) => !p.rowMajorBug && i >= 12 && i <= 14} />
          <Vec label="world — в мире" v={s.world} />
          <Step name="V (uView)" what={`= lookAt((0, ${fmt(p.eyeY)}, ${fmt(p.eyeZ)}) → (0, 0, 0)): мир в систему камеры`} m={V} input={s.world} hot={(i) => !p.rowMajorBug && i >= 12 && i <= 14} />
          <Vec label="view — от камеры (перед ней z < 0)" v={s.view} />
          <Step name="P (uProjection)" what={`= perspective(${fmt(p.fov)}°, ${fmt(p.width / p.height, 3)}, ${fmt(p.near)}, ${fmt(p.far)}): w′ = −z`} m={P} input={s.view} hot={(i) => !p.rowMajorBug && i === 11} />
          <Vec label="clip — это gl_Position" v={s.clip} />
          <div className="mvp-note">
            Видимость (до деления): −w ≤ x ≤ w {ok(s.inside.x)}, −w ≤ y ≤ w {ok(s.inside.y)}, −w ≤ z ≤ w {ok(s.inside.z)}, w &gt; 0 {ok(s.inside.w)}
          </div>
          <div className="mvp-step mvp-fixed">
            <div className="mvp-sname">
              ÷ w <span className="mvp-muted">— делает видеокарта сама, после вершинного шейдера</span>
            </div>
            {s.ndc ? (
              <div className="mvp-terms">
                <div>x = {fmt(s.clip[0])} / {fmt(w)} = {fmt(s.ndc[0])}</div>
                <div>y = {fmt(s.clip[1])} / {fmt(w)} = {fmt(s.ndc[1])}</div>
                <div>z = {fmt(s.clip[2])} / {fmt(w)} = {fmt(s.ndc[2])}</div>
              </div>
            ) : (
              <div className="mvp-bad mvp-small">w = {fmt(w)} ≤ 0: вершина за камерой. Видеокарта отсекает треугольник по плоскости near раньше, чем делит.</div>
            )}
          </div>
          {s.ndc && <Vec label="NDC — куб [−1, 1]³" v={s.ndc} />}
          {s.ndc && s.win && (
            <div className="mvp-step mvp-fixed">
              <div className="mvp-sname">
                viewport(0, 0, {p.width}, {p.height}) <span className="mvp-muted">+ depthRange(0, 1) — тоже видеокарта</span>
              </div>
              <div className="mvp-terms">
                <div>px x = ({fmt(s.ndc[0])} + 1) / 2 · {p.width} = {fmt(s.win[0], 2)}</div>
                <div>px y = ({fmt(s.ndc[1])} + 1) / 2 · {p.height} = {fmt(s.win[1], 2)} <span className="mvp-muted">(снизу)</span></div>
                <div>глубина = ({fmt(s.ndc[2])} + 1) / 2 = {fmt(s.win[2], 4)}</div>
              </div>
            </div>
          )}
          {s.win && <Vec label="окно — gl_FragCoord" v={[fmt(s.win[0], 2), fmt(s.win[1], 2), fmt(s.win[2], 4)]} />}
          {!s.visible && s.ndc && <div className="mvp-bad mvp-small">Точка вне куба NDC — отсечена, на холсте её нет.</div>}
        </div>

        <div className="mvp-right">
          <div className="mvp-sub">Настоящий WebGL2: те же три матрицы</div>
          <div className="mvp-stage" style={{ width: p.width * scale, height: p.height * scale }}>
            <canvas ref={canvas} width={p.width} height={p.height} className="mvp-canvas" aria-label="Куб в WebGL2" />
            {s.visible && s.win && (
              <svg viewBox={`0 0 ${p.width} ${p.height}`} className="mvp-over" aria-hidden>
                <circle cx={s.win[0]} cy={p.height - s.win[1]} r={6} />
                <line x1={s.win[0] - 10} x2={s.win[0] + 10} y1={p.height - s.win[1]} y2={p.height - s.win[1]} />
                <line x1={s.win[0]} x2={s.win[0]} y1={p.height - s.win[1] - 10} y2={p.height - s.win[1] + 10} />
              </svg>
            )}
          </div>
          <div className="mvp-real">
            {probe ? (
              <>
                readPixels({probe.x}, {probe.y}) → ({probe.rgba.slice(0, 3).join(', ')}) {isWhite ? <b className="mvp-ok">белая точка там, где посчитали ✓</b> : <b className="mvp-bad">не белая</b>}
              </>
            ) : (
              <span className="mvp-muted">точки на холсте нет — отсечена</span>
            )}
          </div>
          <div className="mvp-muted mvp-small">
            Кольцо — расчёт слева (y от низа холста, как в readPixels), белая точка — что нарисовала видеокарта. Тест глубины включён: дальние грани скрыты.
          </div>
        </div>
      </div>
    </figure>
  );
}
