// Живой холст вершинного шейдера (урок 42/12): сетка (плоскость или сфера) с атрибутами position/uv/normal,
// матрицы uModel/uView/uProjection от орбитальной камеры (тянуть мышью), время, каркас поверх заливки.
// «Лупа вершины»: под курсором — ближайшая вершина и вся её дорога: что пришло в атрибуты → что вернул шейдер
// (gl_Position) → NDC после деления на w → пиксель. Выходы читаются transform feedback — тем же способом, что в тестах.

import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ORBIT,
  WIRE_FRAGMENT,
  cameraUniforms,
  feedbackVaryings,
  gpuKit,
  meshFragment,
  parseInfoLog,
  vertexOutputs,
  type MeshOptions,
  type Orbit,
  type UniformValues,
} from '../../engine/glsl';
import type { ShaderStatus } from './ShaderCanvas';

interface Props {
  source: string;
  uniforms?: UniformValues;
  mesh?: MeshOptions;
  /** Свой фрагментный шейдер; по умолчанию подобран по выходам вершинного (vUv, vNormal, vColor). */
  fragment?: string;
  /** Каркас поверх заливки в начале; по умолчанию — если шейдер не передаёт vNormal (без света рельеф не виден). */
  wireframe?: boolean;
  aspect?: number;
  label?: string;
  onStatus?: (status: ShaderStatus) => void;
}

interface VertexProbe {
  index: number;
  input: { position: number[]; uv: number[] };
  position: number[];
  pointSize?: number;
  extra: [string, number[]][];
  /** Пиксель на холсте (0,0 — низ слева) и доли ширины/высоты для маркера. */
  px: number;
  py: number;
  fx: number;
  fy: number;
}

const kit = gpuKit();
const f = (n: number, d = 2) => (Math.abs(n) < 0.0005 ? 0 : n).toFixed(d);
const vec = (a: number[], d = 2) => `(${a.map((x) => f(x, d)).join(', ')})`;
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function MeshCanvas({ source, uniforms = {}, mesh = {}, fragment, wireframe, aspect = 1.6, label, onStatus }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [time, setTime] = useState(0);
  const [distance, setDistance] = useState(DEFAULT_ORBIT.distance);
  const hasNormal = vertexOutputs(source).some((v) => v.name === 'vNormal');
  const [wire, setWire] = useState(wireframe ?? !hasNormal);
  const [probe, setProbe] = useState<VertexProbe | null>(null);
  const [lost, setLost] = useState<string | null>(null);

  const kind = mesh.kind ?? 'plane';
  const segments = mesh.segments ?? 32;
  const points = mesh.primitive === 'points';
  const meshKey = `${kind}|${segments}|${points}`;
  const frag = fragment?.trim() || meshFragment(source, points);

  const live = useRef({
    source,
    frag,
    uniforms,
    playing,
    wire,
    time: 0,
    frame: 0,
    orbit: { ...DEFAULT_ORBIT } as Orbit,
    mouse: [0, 0] as [number, number],
    down: false,
    drag: null as null | { x: number; y: number },
    pointer: null as null | { x: number; y: number },
    dirty: true,
    onStatus,
  });
  const st = live.current;
  st.uniforms = uniforms;
  st.playing = playing;
  st.onStatus = onStatus;
  if (st.source !== source || st.frag !== frag) {
    st.source = source;
    st.frag = frag;
    st.dirty = true;
  }
  if (st.wire !== wire) {
    st.wire = wire;
    st.dirty = true;
  }

  useEffect(() => {
    live.current.dirty = true;
  }, [uniforms]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return setVisible(true);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!visible || !canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: true });
    if (!gl) {
      setLost('Браузер не дал WebGL2: шейдеры здесь не запустить. Попробуй свежий Chrome, Firefox или Safari.');
      return;
    }
    setLost(null);
    const s = live.current;
    s.dirty = true;
    const geo = kit.geometry(kind, segments);

    type Prog = { program: WebGLProgram; active: ReturnType<typeof kit.activeUniforms>; vao: WebGLVertexArrayObject };
    let main: Prog | null = null;
    let wireProg: Prog | null = null;
    let tf: (Prog & { components: number; varyings: ReturnType<typeof feedbackVaryings>; buf: WebGLBuffer; obj: WebGLTransformFeedback }) | null = null;
    let compiled = '';

    /** Программа + свой VAO: атрибуты и буфер индексов запоминаются в VAO, у каждой программы свои location. */
    const build = (program: WebGLProgram, indices?: number[]): Prog => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      kit.attribute(gl, program, 'position', geo.position, 3);
      kit.attribute(gl, program, 'uv', geo.uv, 2);
      kit.attribute(gl, program, 'normal', geo.normal, 3);
      if (indices) {
        const ib = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indices), gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null);
      return { program, active: kit.activeUniforms(gl, program), vao };
    };
    const drop = (p: Prog | null) => {
      if (!p) return;
      gl.deleteProgram(p.program);
      gl.deleteVertexArray(p.vao);
    };

    const compile = () => {
      const res = kit.createProgram(gl, s.source, s.frag);
      if (!(res instanceof WebGLProgram)) {
        s.onStatus?.({ errors: parseInfoLog(res.log), stage: res.stage });
        return;
      }
      drop(main);
      drop(wireProg);
      if (tf) {
        drop(tf);
        gl.deleteBuffer(tf.buf);
        gl.deleteTransformFeedback(tf.obj);
      }
      main = build(res, points ? undefined : geo.index);
      const w = points ? null : kit.createProgram(gl, s.source, WIRE_FRAGMENT);
      wireProg = w instanceof WebGLProgram ? build(w, geo.lines) : null;
      const varyings = feedbackVaryings(s.source);
      const t = kit.createProgram(gl, s.source, meshFragment(s.source, true), varyings.map((v) => v.name));
      tf = null;
      if (t instanceof WebGLProgram) {
        const components = varyings.reduce((n, v) => n + v.size, 0);
        const buf = gl.createBuffer()!;
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buf);
        gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, geo.count * components * 4, gl.STREAM_READ);
        gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
        tf = { ...build(t), components, varyings, buf, obj: gl.createTransformFeedback()! };
      }
      s.onStatus?.({ errors: [] });
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      setLost('GPU сбросил контекст (зависший шейдер или слишком много холстов). Обнови страницу.');
    };
    canvas.addEventListener('webglcontextlost', onLost);

    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
      const h = Math.max(1, Math.round(w / aspect));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        s.dirty = true;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    /** Ближайшая к курсору вершина: прогнать все вершины через шейдер (transform feedback) и найти по пикселям. */
    const pickVertex = (values: Record<string, unknown>) => {
      if (!tf || !s.pointer) return;
      gl.useProgram(tf.program);
      kit.setUniforms(gl, tf.active, values);
      gl.bindVertexArray(tf.vao);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf.obj);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, tf.buf);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, geo.count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      const data = new Float32Array(geo.count * tf.components);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tf.buf);
      gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, data);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      let best = -1;
      let bestD = (28 * canvas.width) / Math.max(1, canvas.clientWidth); // 28 css-пикселей
      for (let i = 0; i < geo.count; i++) {
        const k = i * tf.components;
        const w = data[k + 3];
        if (w <= 0) continue; // за камерой
        const px = (data[k] / w * 0.5 + 0.5) * canvas.width;
        const py = (data[k + 1] / w * 0.5 + 0.5) * canvas.height;
        const z = data[k + 2] / w;
        if (z < -1 || z > 1) continue;
        const d = Math.hypot(px - s.pointer.x, py - s.pointer.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best < 0) return setProbe(null);
      let k = best * tf.components;
      const out: VertexProbe = {
        index: best,
        input: { position: geo.position.slice(best * 3, best * 3 + 3), uv: geo.uv.slice(best * 2, best * 2 + 2) },
        position: [],
        extra: [],
        px: 0,
        py: 0,
        fx: 0,
        fy: 0,
      };
      for (const v of tf.varyings) {
        const val = Array.from(data.slice(k, k + v.size));
        k += v.size;
        if (v.name === 'gl_Position') out.position = val;
        else if (v.name === 'gl_PointSize') out.pointSize = val[0];
        else out.extra.push([v.name, val]);
      }
      const [x, y, , w] = out.position;
      out.fx = x / w * 0.5 + 0.5;
      out.fy = y / w * 0.5 + 0.5;
      out.px = out.fx * canvas.width;
      out.py = out.fy * canvas.height;
      setProbe(out);
    };

    let raf = 0;
    let last = performance.now();
    let shownTime = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const key = `${s.source}\n${s.frag}`;
      if (compiled !== key) {
        compiled = key;
        compile();
        s.dirty = true;
      }
      if (!main) return;
      if (s.playing) {
        s.time += dt;
        s.dirty = true;
      }
      if (!s.dirty) return;
      s.dirty = false;
      s.frame++;
      const values = {
        uTime: s.time,
        uFrame: s.frame,
        uResolution: [canvas.width, canvas.height],
        uMouse: s.mouse,
        uMouseDown: s.down ? 1 : 0,
        ...cameraUniforms(s.orbit, canvas.width / canvas.height),
        ...s.uniforms,
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.07, 0.08, 0.11, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(main.program);
      kit.setUniforms(gl, main.active, values);
      gl.bindVertexArray(main.vao);
      if (points) {
        gl.drawArrays(gl.POINTS, 0, geo.count);
      } else {
        // заливку чуть отодвигаем вглубь, чтобы линии каркаса на той же глубине не мерцали
        if (s.wire) {
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1, 1);
        }
        gl.drawElements(gl.TRIANGLES, geo.index.length, gl.UNSIGNED_INT, 0);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        if (s.wire && wireProg) {
          gl.useProgram(wireProg.program);
          kit.setUniforms(gl, wireProg.active, values);
          gl.bindVertexArray(wireProg.vao);
          gl.drawElements(gl.LINES, geo.lines.length, gl.UNSIGNED_INT, 0);
        }
      }
      gl.bindVertexArray(null);
      if (s.pointer && !s.drag) pickVertex(values);
      const rounded = Math.round(s.time * 10) / 10;
      if (rounded !== shownTime) {
        shownTime = rounded;
        setTime(rounded);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [visible, aspect, meshKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const toCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((r.bottom - e.clientY) / r.height) * c.height };
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toCanvas(e);
    st.mouse = [p.x, p.y];
    st.pointer = p;
    if (st.drag) {
      // тянем — камера вращается вокруг центра: по горизонтали вокруг оси Y, по вертикали — выше/ниже
      const dx = e.clientX - st.drag.x;
      const dy = e.clientY - st.drag.y;
      st.drag = { x: e.clientX, y: e.clientY };
      st.orbit = { ...st.orbit, yaw: st.orbit.yaw - dx * 0.01, pitch: Math.max(-1.45, Math.min(1.45, st.orbit.pitch + dy * 0.01)) };
      setProbe(null);
    }
    st.dirty = true;
  };
  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault(); // перетаскивание не выделяет текст страницы
    e.currentTarget.setPointerCapture(e.pointerId);
    st.drag = { x: e.clientX, y: e.clientY };
    st.down = true;
    st.dirty = true;
  };
  const onUp = () => {
    st.drag = null;
    st.down = false;
    st.dirty = true;
  };
  const onLeave = () => {
    st.pointer = null;
    setProbe(null);
  };
  const seek = (t: number) => {
    st.time = t;
    st.dirty = true;
    setTime(t);
  };
  const setDist = (d: number) => {
    st.orbit = { ...st.orbit, distance: d };
    st.dirty = true;
    setDistance(d);
  };
  const resetCamera = () => {
    st.orbit = { ...DEFAULT_ORBIT };
    st.dirty = true;
    setDistance(DEFAULT_ORBIT.distance);
  };

  return (
    <div className="shader-canvas" ref={wrapRef}>
      {label && <div className="shader-label">{label}</div>}
      <div className="shader-frame mesh-frame" style={{ aspectRatio: String(aspect) }}>
        {visible && (
          <canvas
            ref={canvasRef}
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={onLeave}
            aria-label={`${label ?? 'Вершинный шейдер'}: тяни мышью, чтобы вращать камеру`}
          />
        )}
        {probe && (
          <span className="mesh-marker" aria-hidden="true" style={{ left: `${probe.fx * 100}%`, bottom: `${probe.fy * 100}%` }} />
        )}
        {lost && <div className="shader-lost">{lost}</div>}
      </div>
      <div className="shader-time">
        <button className="btn btn-ghost btn-sm" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Пауза' : 'Запустить время'}>
          {playing ? '⏸' : '▶'}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => seek(0)} aria-label="Время в ноль">
          ⏮
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(10, Math.ceil(time))}
          step={0.05}
          value={time}
          aria-label="uTime, секунды"
          onChange={(e) => {
            setPlaying(false);
            seek(Number(e.target.value));
          }}
        />
        <code className="shader-time-value">uTime = {f(time, 1)}</code>
      </div>
      <div className="shader-time mesh-tools">
        {!points && (
          <label className="shader-control">
            <input type="checkbox" checked={wire} onChange={(e) => setWire(e.target.checked)} />
            каркас
          </label>
        )}
        <label className="shader-control mesh-dist">
          камера дальше
          <input type="range" min={1.6} max={8} step={0.1} value={distance} onChange={(e) => setDist(Number(e.target.value))} aria-label="Расстояние камеры" />
        </label>
        <button className="btn btn-ghost btn-sm" onClick={resetCamera}>
          камера ⟲
        </button>
      </div>
      <div className="shader-probe mesh-probe" aria-live="off">
        {probe ? (
          <code>
            вершина #{probe.index}: position = {vec(probe.input.position)}, uv = {vec(probe.input.uv)}
            {'\n'}→ gl_Position = {vec(probe.position)}
            {'\n'}→ NDC = xyz / w = {vec(probe.position.slice(0, 3).map((c) => c / probe.position[3]))}
            {'\n'}→ пиксель ({f(probe.px, 0)}, {f(probe.py, 0)}) из {canvasRef.current?.width ?? 0}×{canvasRef.current?.height ?? 0}
            {probe.pointSize !== undefined && `\ngl_PointSize = ${f(probe.pointSize, 1)}`}
            {probe.extra.map(([name, v]) => `\n${name} = ${v.length === 1 ? f(v[0], 3) : vec(v, 3)}`).join('')}
          </code>
        ) : (
          <span className="shader-probe-hint">Тяни мышью — камера вращается. Наведи на сетку — увидишь путь ближайшей вершины.</span>
        )}
      </div>
      <details className="mesh-fragment">
        <summary>Фрагментный шейдер — {fragment ? 'свой для этого примера' : 'подобран по выходам твоего вершинного'}</summary>
        <pre>
          <code>{frag}</code>
        </pre>
      </details>
    </div>
  );
}
