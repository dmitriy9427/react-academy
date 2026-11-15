// Живой холст шейдера: WebGL2, кадр за кадром, uTime / uResolution / uMouse / uFrame и свои uniforms.
// Под курсором — «пиксельная лупа»: какие gl_FragCoord и uv получил этот пиксель и какой цвет шейдер вернул.
// WebGL-контекстов на странице не больше ~16, поэтому холст создаётся, только пока он виден (IntersectionObserver),
// и контекст явно отдаётся при уходе с экрана.
//
// Режим «состояние между кадрами» (урок 42/18) включается, если шейдер объявил `uniform sampler2D uState;`:
// две float-текстуры размера `state` (ping-pong) — шаг симуляции читает одну и пишет в другую, потом они меняются
// местами; затем отдельный проход показа (`display`: свой фрагментный шейдер, 'points' — частицы, или копия как есть)
// рисует текущее состояние на экран. Первый шаг идёт с uFrame = 0 — шейдер задаёт начальное состояние сам.
//
// Режим «постпроцессинг» (урок 42/17) — шейдер объявил `uniform sampler2D uScene;` (или uPrevious): каждый кадр шейдер
// сцены (`scene`, по умолчанию DEFAULT_SCENE) рисует в текстуру размером с холст, затем шейдер ученика проходит по ней
// `passes` раз (uPass, uPrevious — выход прошлого прохода), последний проход — на экран. Переключатель над временем
// показывает сцену до обработки или любой промежуточный проход.
//
// Текстуры (урок 42/14): `textures` — какие картинки и с какими фильтром/wrap лежат в uTexture (блок 3), uTexture2
// (блок 4) и uTexture3 (блок 5). Смена настроек не пересоздаёт контекст: текстуры перезаливаются в следующем кадре.

import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SCENE,
  FULLSCREEN_VERTEX,
  POINTS_FRAGMENT,
  POINTS_VERTEX,
  STATE_COPY_FRAGMENT,
  gpuKit,
  parseInfoLog,
  textureData,
  usesPost,
  usesState,
  type GlslError,
  type GpuResult,
  type TextureSettings,
  type TextureUniform,
  type UniformValues,
} from '../../engine/glsl';

export interface ShaderStatus {
  errors: GlslError[];
  stage?: GpuResult['stage'];
}

interface Props {
  source: string;
  uniforms?: UniformValues;
  /** Фиксированное разрешение [w, h]: крупные пиксели с сеткой. */
  pixels?: [number, number];
  aspect?: number;
  /** Подпись над холстом («Твой шейдер», «Цель»). */
  label?: string;
  /** Без панели времени — для статичных картинок. */
  still?: boolean;
  /** Ping-pong: размер текстур состояния (по умолчанию pixels или 128×64). */
  state?: [number, number];
  /** Ping-pong: как показать состояние — фрагментный шейдер (читает uState и vUv), 'points' — частицы. */
  display?: string;
  /** Ping-pong: шагов симуляции за кадр (по умолчанию 1; 0.25 — шаг раз в 4 кадра). */
  steps?: number;
  /** Постпроцессинг: шейдер сцены (рисуется в uScene), по умолчанию DEFAULT_SCENE. */
  scene?: string;
  /** Постпроцессинг: сколько проходов шейдера за кадр (uPass = 0..passes−1). */
  passes?: number;
  /** Текстуры uTexture/uTexture2: картинка, фильтрация, wrap. */
  textures?: Partial<Record<TextureUniform, TextureSettings>>;
  onStatus?: (status: ShaderStatus) => void;
}

interface Probe {
  x: number;
  y: number;
  w: number;
  h: number;
  rgba: [number, number, number, number];
  /** true — это значение из текстуры состояния (клетка x, y), а не цвет на экране. */
  state?: boolean;
}

const kit = gpuKit();
const fmt = (n: number, d = 2) => n.toFixed(d);
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULT_STATE: [number, number] = [128, 64];

export function ShaderCanvas({
  source,
  uniforms = {},
  pixels,
  aspect = 2,
  label,
  still = false,
  state,
  display,
  steps = 1,
  scene,
  passes = 1,
  textures,
  onStatus,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(() => !still && !reducedMotion());
  const [time, setTime] = useState(0);
  const [frame, setFrame] = useState(0);
  const [probe, setProbe] = useState<Probe | null>(null);
  const [lost, setLost] = useState<string | null>(null);

  const feedback = usesState(source);
  const stateSize = state ?? pixels ?? DEFAULT_STATE;
  // без своего показа состояние и есть картинка: холст размером с состояние, крупные пиксели
  const canvasPixels = feedback && !display ? stateSize : pixels;
  const pxKey = canvasPixels ? canvasPixels.join('x') : '';
  const stateKey = feedback ? `${stateSize.join('x')}|${display ?? ''}` : '';
  const post = usesPost(source);
  const sceneKey = post ? (scene ?? DEFAULT_SCENE).trim() : '';
  const passCount = Math.max(1, Math.round(passes));
  // что показать: −1 — сцену до обработки, k — выход прохода k; по умолчанию — итог (последний проход)
  const [view, setView] = useState(Infinity);

  // Всё, что читает цикл отрисовки, — в ref: без перезапуска эффекта на каждый кадр
  const live = useRef({
    source,
    uniforms,
    playing,
    steps,
    time: 0,
    frame: 0,
    mouse: [0, 0] as [number, number],
    down: false,
    // нажатие держится, пока его не «увидел» хотя бы один шаг: короткий клик между шагами не теряется
    pressed: false,
    pointer: null as null | { x: number; y: number },
    dirty: true,
    compiled: '',
    reset: false,
    acc: 0,
    stepOnce: 0,
    view: Infinity,
    passes: passCount,
    textures: '',
    onStatus,
  });
  const texKey = textures ? JSON.stringify(textures) : '';
  if (live.current.textures !== texKey) {
    live.current.textures = texKey;
    live.current.dirty = true;
  }
  if (live.current.view !== view || live.current.passes !== passCount) live.current.dirty = true;
  live.current.view = view;
  live.current.passes = passCount;
  live.current.uniforms = uniforms;
  live.current.playing = playing;
  live.current.steps = steps;
  live.current.onStatus = onStatus;
  if (live.current.source !== source) {
    live.current.source = source;
    live.current.dirty = true;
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
    const gl = canvas.getContext('webgl2', { antialias: false });
    if (!gl) {
      setLost('Браузер не дал WebGL2: шейдеры здесь не запустить. Попробуй свежий Chrome, Firefox или Safari.');
      return;
    }
    setLost(null);
    const st = live.current;
    st.compiled = '';
    st.dirty = true;
    let program: WebGLProgram | null = null;
    let active: ReturnType<typeof kit.activeUniforms> = {};
    const fixed = pxKey ? (pxKey.split('x').map(Number) as [number, number]) : null;
    gl.bindVertexArray(gl.createVertexArray());
    let texMade: WebGLTexture[] = [];
    let texUploaded: string | null = null;
    const syncTextures = () => {
      if (texUploaded === st.textures) return;
      texUploaded = st.textures;
      for (const t of texMade) gl.deleteTexture(t);
      const parsed = st.textures ? (JSON.parse(st.textures) as Record<string, TextureSettings>) : {};
      texMade = kit.bindTextures(gl, Object.fromEntries(Object.entries(parsed).map(([k, t]) => [k, textureData(t)])));
    };

    // ── ping-pong: две текстуры состояния и программа показа ──
    const [sw, sh] = stateSize;
    const float = feedback && !!gl.getExtension('EXT_color_buffer_float');
    const targets: { tex: WebGLTexture; fb: WebGLFramebuffer }[] = [];
    let cur = 0;
    let view: { program: WebGLProgram; active: ReturnType<typeof kit.activeUniforms>; points: boolean } | null = null;
    if (feedback) {
      for (let i = 0; i < 2; i++) {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, sw, sh, 0, gl.RGBA, gl.FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        const fb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        targets.push({ tex, fb });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const points = display === 'points';
      const res = points
        ? kit.createProgram(gl, POINTS_VERTEX, POINTS_FRAGMENT)
        : kit.createProgram(gl, FULLSCREEN_VERTEX, display?.trim() || STATE_COPY_FRAGMENT);
      if (res instanceof WebGLProgram) view = { program: res, active: kit.activeUniforms(gl, res), points };
      else setLost(`Шейдер показа не компилируется: ${(res as { log: string }).log}`);
      if (!float) setLost('Нет float-текстур (EXT_color_buffer_float): состояние хранится в байтах 0..1, симуляция может вести себя иначе.');
    }
    // ── постпроцессинг: программа сцены и три текстуры размером с холст (сцена, A, B) ──
    let sceneProg: { program: WebGLProgram; active: ReturnType<typeof kit.activeUniforms> } | null = null;
    const postFloat = post && !!gl.getExtension('EXT_color_buffer_float');
    const postLinear32 = postFloat && !!gl.getExtension('OES_texture_float_linear');
    let postTargets: { tex: WebGLTexture; fb: WebGLFramebuffer }[] = [];
    let postSize = '';
    if (post) {
      const res = kit.createProgram(gl, FULLSCREEN_VERTEX, sceneKey);
      if (res instanceof WebGLProgram) sceneProg = { program: res, active: kit.activeUniforms(gl, res) };
      else setLost(`Шейдер сцены не компилируется: ${(res as { log: string }).log}`);
      if (!postFloat) setLost('Нет float-текстур (EXT_color_buffer_float): промежуточные картинки хранятся в 8 битах, яркость выше 1 обрежется.');
    }
    const ensurePost = () => {
      const key = `${canvas.width}x${canvas.height}`;
      if (key === postSize) return;
      postSize = key;
      for (const t of postTargets) {
        gl.deleteTexture(t.tex);
        gl.deleteFramebuffer(t.fb);
      }
      postTargets = [0, 1, 2].map(() => {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        if (postFloat) gl.texImage2D(gl.TEXTURE_2D, 0, postLinear32 ? gl.RGBA32F : gl.RGBA16F, canvas.width, canvas.height, 0, gl.RGBA, gl.FLOAT, null);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindTexture(gl.TEXTURE_2D, null);
        const fb = gl.createFramebuffer()!;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        return { tex, fb };
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };

    /** Кадр постпроцессинга: сцена → S, проходы 0..last по очереди в A/B, последний — на экран. */
    const renderPost = () => {
      if (!sceneProg || !program) return;
      ensurePost();
      const [S, A, B] = postTargets;
      const common = { ...builtins(), uFrame: st.frame, uResolution: [canvas.width, canvas.height], uMouse: st.mouse, ...st.uniforms };
      const last = st.view < 0 ? -1 : Math.min(st.passes - 1, st.view);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, last < 0 ? null : S.fb);
      gl.useProgram(sceneProg.program);
      kit.setUniforms(gl, sceneProg.active, common);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (last < 0) return;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, S.tex);
      for (let i = 0; i <= last; i++) {
        const dst = i % 2 === 0 ? A : B;
        const prev = i === 0 ? S : i % 2 === 0 ? B : A;
        gl.bindFramebuffer(gl.FRAMEBUFFER, i === last ? null : dst.fb);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, prev.tex);
        kit.setUniforms(gl, active, { ...common, uScene: 1, uPrevious: 2, uPass: i });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.activeTexture(gl.TEXTURE0);
    };

    const clearState = () => {
      for (const t of targets) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      cur = 0;
      st.frame = 0;
    };

    const onLost = (e: Event) => {
      e.preventDefault();
      setLost('GPU сбросил контекст (зависший шейдер или слишком много холстов). Обнови страницу.');
    };
    canvas.addEventListener('webglcontextlost', onLost);

    const resize = () => {
      const w = fixed ? fixed[0] : Math.max(1, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
      const h = fixed ? fixed[1] : Math.max(1, Math.round(w / aspect));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        st.dirty = true;
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const builtins = () => ({ uTime: st.time, uMouseDown: st.down || st.pressed ? 1 : 0, uState: 0, uTexture: 3, uTexture2: 4, uTexture3: 5 });

    /** Один шаг симуляции: читаем targets[cur], пишем в другую, меняемся. */
    const simStep = () => {
      if (!program) return;
      const dst = targets[1 - cur];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, sw, sh);
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets[cur].tex);
      kit.setUniforms(gl, active, {
        ...builtins(),
        uFrame: st.frame,
        uResolution: [sw, sh],
        // курсор — в клетках состояния, чтобы сравнивать прямо с gl_FragCoord шага
        uMouse: [(st.mouse[0] / canvas.width) * sw, (st.mouse[1] / canvas.height) * sh],
        ...st.uniforms,
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cur = 1 - cur;
      st.frame++;
      st.pressed = false;
    };

    const showState = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (!view) return;
      gl.useProgram(view.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, targets[cur].tex);
      kit.setUniforms(gl, view.active, {
        ...builtins(),
        uFrame: st.frame,
        uResolution: [canvas.width, canvas.height],
        uMouse: st.mouse,
        ...st.uniforms,
      });
      if (view.points) {
        gl.clearColor(0.02, 0.03, 0.06, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE); // сложение: где частиц много, ярче
        gl.drawArrays(gl.POINTS, 0, sw * sh);
        gl.disable(gl.BLEND);
      } else {
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };

    let raf = 0;
    let last = performance.now();
    let shownTime = -1;
    let shownFrame = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (st.compiled !== st.source) {
        st.compiled = st.source;
        const res = kit.createProgram(gl, FULLSCREEN_VERTEX, st.source);
        if (res instanceof WebGLProgram) {
          if (program) gl.deleteProgram(program);
          program = res;
          active = kit.activeUniforms(gl, program);
          st.onStatus?.({ errors: [] });
          // новое правило — с чистого листа: шаг с uFrame = 0 задаст начальное состояние
          if (feedback) st.reset = true;
        } else {
          st.onStatus?.({ errors: parseInfoLog(res.log), stage: res.stage });
        }
        st.dirty = true;
      }
      if (!program) return;
      syncTextures();

      if (feedback) {
        if (st.reset) {
          st.reset = false;
          clearState();
          simStep(); // uFrame = 0: начальное состояние видно сразу, даже на паузе
          st.dirty = true;
        }
        if (st.playing) {
          st.time += dt;
          st.acc += st.steps;
          for (; st.acc >= 1; st.acc--) simStep();
          st.dirty = true;
        } else if (st.stepOnce > 0) {
          for (; st.stepOnce > 0; st.stepOnce--) simStep();
          st.dirty = true;
        }
        if (!st.dirty) return;
        st.dirty = false;
        showState();
        if (st.pointer) {
          const sx = Math.min(sw - 1, Math.floor(((st.pointer.x + 0.5) / canvas.width) * sw));
          const sy = Math.min(sh - 1, Math.floor(((st.pointer.y + 0.5) / canvas.height) * sh));
          gl.bindFramebuffer(gl.FRAMEBUFFER, targets[cur].fb);
          let rgba: Probe['rgba'];
          if (float) {
            const px = new Float32Array(4);
            gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.FLOAT, px);
            rgba = Array.from(px) as Probe['rgba'];
          } else {
            const px = new Uint8Array(4);
            gl.readPixels(sx, sy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            rgba = Array.from(px, (b) => b / 255) as Probe['rgba'];
          }
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          setProbe({ x: sx, y: sy, w: sw, h: sh, rgba, state: true });
        }
        if (st.frame !== shownFrame && (!st.playing || st.frame % 5 === 0)) {
          shownFrame = st.frame;
          setFrame(st.frame);
        }
        return;
      }

      if (st.playing) {
        st.time += dt;
        st.dirty = true;
      }
      if (!st.dirty) return;
      st.dirty = false;
      st.frame++;
      if (post) {
        renderPost();
      } else {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(program);
        kit.setUniforms(gl, active, {
          ...builtins(),
          uFrame: st.frame,
          uResolution: [canvas.width, canvas.height],
          uMouse: st.mouse,
          ...st.uniforms,
        });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      // чтение пикселя — сразу после отрисовки, пока кадр ещё в буфере
      if (st.pointer) {
        const px = new Uint8Array(4);
        gl.readPixels(st.pointer.x, st.pointer.y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const rgba = Array.from(px, (b) => b / 255) as Probe['rgba'];
        setProbe({ x: st.pointer.x, y: st.pointer.y, w: canvas.width, h: canvas.height, rgba });
      }
      const rounded = Math.round(st.time * 10) / 10;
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
      if (program) gl.deleteProgram(program);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    // stateSize и display входят в stateKey, feedback — тоже; сцена — в sceneKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, pxKey, aspect, stateKey, feedback, post, sceneKey]);

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget;
    const r = c.getBoundingClientRect();
    const fx = ((e.clientX - r.left) / r.width) * c.width;
    const fy = ((r.bottom - e.clientY) / r.height) * c.height;
    const st = live.current;
    st.mouse = [fx, fy];
    st.down = e.buttons > 0;
    if (st.down) st.pressed = true;
    st.pointer = { x: Math.min(c.width - 1, Math.max(0, Math.floor(fx))), y: Math.min(c.height - 1, Math.max(0, Math.floor(fy))) };
    st.dirty = true;
  };
  const onLeave = () => {
    live.current.pointer = null;
    live.current.down = false;
    setProbe(null);
  };
  const onUp = () => {
    live.current.down = false;
  };

  const seek = (t: number) => {
    live.current.time = t;
    live.current.dirty = true;
    setTime(t);
  };
  const restart = () => {
    live.current.reset = true;
    live.current.time = 0;
    setTime(0);
  };
  const stepOnce = () => {
    setPlaying(false);
    live.current.stepOnce++;
  };

  const ratio = canvasPixels ? canvasPixels[0] / canvasPixels[1] : aspect;
  const grid = canvasPixels && canvasPixels[0] <= 64;

  return (
    <div className="shader-canvas" ref={wrapRef}>
      {label && <div className="shader-label">{label}</div>}
      <div className="shader-frame" style={{ aspectRatio: String(ratio) }}>
        {visible && (
          <canvas
            ref={canvasRef}
            className={canvasPixels ? 'shader-pixelated' : undefined}
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerUp={onUp}
            onPointerLeave={onLeave}
            aria-label={label ?? 'Результат шейдера'}
          />
        )}
        {grid && (
          <div
            className="shader-grid"
            aria-hidden="true"
            style={{ backgroundSize: `${100 / canvasPixels[0]}% ${100 / canvasPixels[1]}%` }}
          />
        )}
        {lost && <div className="shader-lost">{lost}</div>}
      </div>
      {post && (
        <div className="shader-views" role="group" aria-label="Что показать на холсте">
          <span className="shader-views-label">Показать:</span>
          {[-1, ...Array.from({ length: passCount }, (_, i) => i)].map((k) => {
            const isFinal = k === passCount - 1;
            const pressed = isFinal ? view >= passCount - 1 : view === k;
            return (
              <button
                key={k}
                className={`btn btn-sm ${pressed ? 'btn-primary' : 'btn-ghost'}`}
                aria-pressed={pressed}
                onClick={() => setView(isFinal ? Infinity : k)}
              >
                {k < 0 ? 'сцену' : isFinal ? (passCount > 1 ? `итог (проход ${k})` : 'итог') : `проход ${k}`}
              </button>
            );
          })}
        </div>
      )}
      {!still && feedback && (
        <div className="shader-time">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Пауза' : 'Запустить симуляцию'}
          >
            {playing ? '⏸' : '▶'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={restart} aria-label="Сначала: uFrame = 0">
            ⏮
          </button>
          <button className="btn btn-ghost btn-sm" onClick={stepOnce}>
            +1 шаг
          </button>
          <code className="shader-time-value">
            uFrame = {frame}
            {steps > 1 && playing ? ` · ${steps} шаг. за кадр` : steps < 1 && playing ? ` · шаг раз в ${Math.round(1 / steps)} ${Math.round(1 / steps) < 5 ? 'кадра' : 'кадров'}` : ''}
          </code>
        </div>
      )}
      {!still && !feedback && (
        <div className="shader-time">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Пауза' : 'Запустить время'}
          >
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
          <code className="shader-time-value">uTime = {fmt(time, 1)}</code>
        </div>
      )}
      <div className="shader-probe" aria-live="off">
        {probe ? (
          <>
            {!probe.state && (
              <span className="shader-swatch" style={{ background: `rgb(${probe.rgba.slice(0, 3).map((c) => Math.round(c * 255)).join(' ')})` }} />
            )}
            {probe.state ? (
              <code>
                uState, клетка ({probe.x}, {probe.y}) из {probe.w}×{probe.h} → ({probe.rgba.map((c) => fmt(c, 3)).join(', ')})
              </code>
            ) : (
              <code>
                gl_FragCoord.xy = ({fmt(probe.x + 0.5, 1)}, {fmt(probe.y + 0.5, 1)}) · uv = ({fmt((probe.x + 0.5) / probe.w, 3)},{' '}
                {fmt((probe.y + 0.5) / probe.h, 3)}) → fragColor ≈ ({probe.rgba.map((c) => fmt(c)).join(', ')})
              </code>
            )}
          </>
        ) : (
          <span className="shader-probe-hint">
            {feedback
              ? 'Наведи курсор: увидишь числа, которые хранит эта клетка состояния (uState)'
              : 'Наведи курсор на картинку: увидишь, что получил и что вернул этот пиксель'}
          </span>
        )}
      </div>
    </div>
  );
}
