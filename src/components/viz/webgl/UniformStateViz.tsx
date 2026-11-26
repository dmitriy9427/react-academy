// Куда попадает значение uniform (урок 39/05): две программы A и B со своими таблицами значений, контекст помнит только
// текущую программу. Кнопки — настоящие вызовы; журнал красит ошибки INVALID_OPERATION и молчаливый пропуск null.
// Модель на числах (uniformstate.ts) сверена с Chrome; справа те же вызовы выполняет настоящий WebGL2 страницы.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BUTTONS,
  FS,
  PRESETS,
  VS,
  callToCode,
  initialUniformState,
  runCalls,
  type LocVar,
  type ProgId,
  type UniformCall,
  type UniformState,
  type Vec3,
} from './uniformstate';

const num = (n: number) => (Math.round(n * 1000) / 1000).toString().replace('.', ',');
const swatch = (c: Vec3) => `rgb(${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255)).join(', ')})`;
const ERR_NAMES: Record<number, string> = { 0: 'NO_ERROR', 0x0501: 'INVALID_VALUE', 0x0502: 'INVALID_OPERATION' };

/** Те же вызовы в настоящем WebGL2: свежие программы, весь журнал по порядку, потом рисуем A слева и B справа. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, calls: UniformCall[]) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; vs: WebGLShader; fs: WebGLShader; buf: WebGLBuffer } | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    // Контекст от другого холста (элемент пересоздан) — завести заново
    if (!ctx.current || ctx.current.gl.canvas !== el) {
      const gl = el.getContext('webgl2', { preserveDrawingBuffer: true });
      if (!gl) return;
      const sh = (t: number, s: string) => {
        const x = gl.createShader(t)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        return x;
      };
      const buf = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      ctx.current = { gl, vs: sh(gl.VERTEX_SHADER, VS), fs: sh(gl.FRAGMENT_SHADER, FS), buf };
    }
    const { gl, vs, fs, buf } = ctx.current;
    while (gl.getError()) {
      /* сбросить старые ошибки */
    }
    const mk = () => {
      const p = gl.createProgram()!;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      return p;
    };
    const progs: Record<ProgId, WebGLProgram> = { A: mk(), B: mk() };
    const loc = (p: ProgId, name: string) => gl.getUniformLocation(progs[p], name);
    const locs: Record<LocVar, WebGLUniformLocation | null> = {
      aTime: loc('A', 'uTime'),
      aColor: loc('A', 'uColor'),
      bTime: loc('B', 'uTime'),
      bColor: loc('B', 'uColor'),
    };
    gl.useProgram(null);
    const errs: string[] = [];
    for (const c of calls) {
      switch (c.op) {
        case 'useProgram':
          gl.useProgram(c.prog ? progs[c.prog] : null);
          break;
        case 'linkProgram':
          gl.linkProgram(progs[c.prog]);
          break;
        case 'getLocations': {
          const p = c.prog === 'A' ? 'a' : 'b';
          locs[`${p}Time` as LocVar] = loc(c.prog, 'uTime');
          locs[`${p}Color` as LocVar] = loc(c.prog, 'uColor');
          break;
        }
        case 'uniform1f':
          gl.uniform1f(c.loc ? locs[c.loc] : null, c.x);
          break;
        case 'uniform3f':
          gl.uniform3f(locs[c.loc], ...c.v);
          break;
      }
      errs.push(ERR_NAMES[gl.getError()] ?? 'ошибка');
    }
    // Рисуем: значения берутся из программ, поэтому важна только программа, которую выбрали перед draw
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    for (const p of ['A', 'B'] as const) {
      gl.useProgram(progs[p]);
      const a = gl.getAttribLocation(progs[p], 'aPos');
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(p === 'A' ? 0 : w / 2 + 2, 0, w / 2 - 2, h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(null);
    gl.deleteProgram(progs.A);
    gl.deleteProgram(progs.B);
    setErrors(errs);
  }, [canvas, calls]);
  return errors;
}

function ProgramCard({ id, s, hot }: { id: ProgId; s: UniformState; hot: 'uTime' | 'uColor' | null }) {
  const p = s.programs[id];
  const current = s.current === id;
  const v = id === 'A' ? 'a' : 'b';
  const stale = s.locs[`${v}Time` as LocVar].link !== p.link;
  return (
    <div className={`us-prog ${current ? 'us-current' : ''}`}>
      <div className="us-prog-head">
        <b>Программа {id}</b>
        {current && <span className="us-badge">текущая</span>}
        <span className="us-link">линковка №{p.link}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>uniform</th>
            <th>тип</th>
            <th>значение</th>
          </tr>
        </thead>
        <tbody>
          <tr className={hot === 'uTime' ? 'us-hot' : undefined}>
            <td>
              <code>uTime</code>
            </td>
            <td>float</td>
            <td>
              <code>{num(p.uTime)}</code>
            </td>
          </tr>
          <tr className={hot === 'uColor' ? 'us-hot' : undefined}>
            <td>
              <code>uColor</code>
            </td>
            <td>vec3</td>
            <td>
              <span className="gs-swatch" style={{ background: swatch(p.uColor) }} />
              <code>({p.uColor.map(num).join('; ')})</code>
            </td>
          </tr>
        </tbody>
      </table>
      <div className={`us-locs ${stale ? 'us-stale' : ''}`}>
        адреса <code>{v}Time</code>, <code>{v}Color</code>: {stale ? `от линковки №${s.locs[`${v}Time` as LocVar].link} — устарели` : 'действуют'}
      </div>
    </div>
  );
}

export function UniformStateViz({ title }: { title?: string }) {
  const [calls, setCalls] = useState<UniformCall[]>([]);
  const steps = useMemo(() => runCalls(calls), [calls]);
  const last = steps.at(-1);
  const s = last?.state ?? initialUniformState();
  const canvas = useRef<HTMLCanvasElement>(null);
  const real = useRealGl(canvas, calls);
  const logRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [steps.length]);

  const hot = (id: ProgId) => (last?.result.changed?.prog === id ? last.result.changed.name : null);
  const note = last
    ? last.result.text
    : 'Обе программы слинкованы, адреса взяты, значения — нули. Текущей программы нет. Нажимай вызовы справа или выбери готовый пример.';

  return (
    <figure className="viz us-viz">
      <figcaption className="viz-title">{title ?? 'Куда пишет uniform: в текущую программу'}</figcaption>
      <div className="mp-tabs">
        {PRESETS.map((p) => (
          <button key={p.id} className="btn btn-ghost" onClick={() => setCalls(p.calls)}>
            {p.label}
          </button>
        ))}
        <button className="btn btn-ghost" onClick={() => setCalls([])} disabled={calls.length === 0}>
          Сбросить
        </button>
      </div>
      <div className="us-ctx">
        <span className="gs-sub">Контекст</span>
        <code>CURRENT_PROGRAM → {s.current ? `программа ${s.current}` : 'null'}</code>
      </div>
      <div className="us-top">
        <ProgramCard id="A" s={s} hot={hot('A')} />
        <ProgramCard id="B" s={s} hot={hot('B')} />
        <div className="us-real">
          <canvas ref={canvas} width={240} height={90} aria-label="Настоящий WebGL2: слева программа A, справа B" />
          <div className="us-real-cap">
            Настоящий WebGL2: слева рисует A, справа B — цвет <code>uColor</code>, столбик высотой <code>uTime / 3</code>.
            Чёрное — нули.
          </div>
        </div>
      </div>
      <div className="us-body">
        <div className="us-right">
          {BUTTONS.map((g) => (
            <div key={g.group} className="us-group">
              <div className="gs-sub">{g.group}</div>
              <div className="us-buttons">
                {g.calls.map((c, i) => (
                  <button key={i} className="btn btn-ghost btn-sm us-call" onClick={() => setCalls((cs) => [...cs, c])}>
                    <code>{callToCode(c)}</code>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="us-right">
          <div className="gs-sub">Журнал</div>
          <ol className="us-log" ref={logRef} aria-label="Журнал вызовов">
            {steps.length === 0 && <li className="us-empty">пока пусто</li>}
            {steps.map((st, i) => {
              const r = st.result;
              const chrome = real?.[i];
              const mismatch = chrome && chrome !== (r.error ?? 'NO_ERROR');
              return (
                <li key={i} className={`us-${r.kind}`}>
                  <code>{callToCode(st.call)}</code>
                  <span className="us-res">
                    {r.kind === 'error' ? r.error : r.kind === 'skip' ? 'молча пропущено' : 'ok'}
                    {mismatch && ` (в этом браузере: ${chrome})`}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="viz-foot">
        <div className={`viz-note ${last?.result.kind === 'error' ? 'us-note-err' : ''}`}>{note}</div>
      </div>
    </figure>
  );
}
