// Буфер — это байты, атрибут — описание «откуда их читать» (урок 39/03). Сверху байты буфера (фон — что туда
// записано, полоски снизу — какой атрибут какой вершины их читает), посередине — аргументы vertexAttribPointer
// (их можно менять), снизу — что получила каждая вершина в шейдере, справа — тот же буфер в настоящем WebGL2.
// Модель (attriblayout.ts) сверена с Chrome; ошибки справа — то, что вернул настоящий getError.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ATTRIB_TYPES,
  PRESETS,
  TYPE_ENUM,
  TYPE_SIZE,
  drawError,
  effectiveStride,
  pointerCode,
  pointerError,
  presetBuffer,
  readAttrib,
  readers,
  recordSize,
  type AttribType,
  type Pointer,
} from './attriblayout';

const POINTER_COLORS = ['#3d7eff', '#e0569b'];
const FIELD_CLASSES = ['al-f0', 'al-f1'];
const ERR_NAMES: Record<number, string> = { 0: 'NO_ERROR', 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION' };

const fmt = (n: number) => {
  if (Number.isNaN(n)) return '—';
  if (Number.isInteger(n)) return String(n);
  return (Math.round(n * 1000) / 1000).toString();
};

const VS = `#version 300 es
layout(location = 0) in vec4 aPosition;
layout(location = 1) in vec4 aColor;
out vec4 vColor;
void main() { vColor = aColor; gl_Position = aPosition; }`;
const FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() { outColor = vColor; }`;

interface RealResult {
  pointer: string[];
  draw: string;
}

/** Тот же буфер и те же вызовы в настоящем WebGL2 страницы. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, bytes: Uint8Array, pointers: Pointer[], count: number) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; buf: WebGLBuffer } | null>(null);
  const [res, setRes] = useState<RealResult | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current) {
      const gl = el.getContext('webgl2');
      if (!gl) return;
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
      const buf = gl.createBuffer()!;
      ctx.current = { gl, buf };
    }
    const { gl, buf } = ctx.current;
    while (gl.getError()) {
      /* сбросить старые ошибки */
    }
    // Свежий VAO на каждую перерисовку: атрибуты «с нуля», без буфера. Иначе неудачный vertexAttribPointer
    // оставил бы в силе ПРОШЛУЮ удачную настройку (вызов с ошибкой ничего не меняет) — и картинка бы врала.
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
    const pointer: string[] = [];
    for (const p of pointers) {
      gl.vertexAttribPointer(p.location, p.size, TYPE_ENUM[p.type], p.normalized, p.stride, p.offset);
      pointer.push(ERR_NAMES[gl.getError()] ?? 'ошибка');
      if (p.enabled) gl.enableVertexAttribArray(p.location);
      else gl.vertexAttrib4f(p.location, ...p.constant);
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.06, 0.07, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    const draw = ERR_NAMES[gl.getError()] ?? 'ошибка';
    gl.bindVertexArray(null);
    gl.deleteVertexArray(vao);
    setRes({ pointer, draw });
  }, [canvas, bytes, pointers, count]);
  return res;
}

function NumInput({ value, onChange, label, min = 0, max = 300, step = 1 }: { value: number; onChange: (n: number) => void; label: string; min?: number; max?: number; step?: number }) {
  return (
    <label className="al-field">
      <span>{label}</span>
      <input type="number" value={value} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </label>
  );
}

function PointerEditor({ p, index, onChange, real }: { p: Pointer; index: number; onChange: (p: Pointer) => void; real?: string }) {
  const err = pointerError(p);
  const set = (patch: Partial<Pointer>) => onChange({ ...p, ...patch });
  return (
    <div className="al-ptr" style={{ borderColor: POINTER_COLORS[index] }}>
      <div className="al-ptr-head">
        <span className="al-dot" style={{ background: POINTER_COLORS[index] }} />
        <code>in vec4 {p.name}</code>
        <span className="al-muted">location = {p.location}</span>
        <label className="al-check">
          <input type="checkbox" checked={p.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> enableVertexAttribArray
        </label>
      </div>
      {p.enabled ? (
        <>
          <div className="al-ptr-fields">
            <label className="al-field">
              <span>size</span>
              <select value={p.size} onChange={(e) => set({ size: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="al-field">
              <span>type</span>
              <select value={p.type} onChange={(e) => set({ type: e.target.value as AttribType })}>
                {ATTRIB_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="al-check al-field">
              <span>normalized</span>
              <input type="checkbox" checked={p.normalized} onChange={(e) => set({ normalized: e.target.checked })} />
            </label>
            <NumInput label="stride" value={p.stride} onChange={(n) => set({ stride: n })} min={-4} />
            <NumInput label="offset" value={p.offset} onChange={(n) => set({ offset: n })} />
          </div>
          <code className="al-code">{pointerCode(p)}</code>
          {err ? (
            <div className="al-err">
              {err.error}: {err.why} Атрибут не настроен.
            </div>
          ) : (
            <div className="al-muted al-small">
              шаг между вершинами {effectiveStride(p)} байт{p.stride === 0 ? ` (stride 0 → плотно: ${p.size} · ${TYPE_SIZE[p.type]})` : ''}, читает{' '}
              {p.size} · {TYPE_SIZE[p.type]} = {p.size * TYPE_SIZE[p.type]} байт
            </div>
          )}
        </>
      ) : (
        <code className="al-code">
          gl.vertexAttrib4f({p.location}, {p.constant.join(', ')}); // массив выключен — одно значение на все вершины
        </code>
      )}
      {real && (
        <div className="al-real">
          Chrome: <code>vertexAttribPointer</code> → <b className={real === 'NO_ERROR' ? 'al-ok' : 'al-bad'}>{real}</b>
        </div>
      )}
    </div>
  );
}

export function AttribLayoutViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState(PRESETS[1].id);
  const preset = PRESETS.find((p) => p.id === presetId)!;
  const [pointers, setPointers] = useState<Pointer[]>(preset.pointers);
  const [count, setCount] = useState(3);
  const [hover, setHover] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const { bytes, owners } = useMemo(() => presetBuffer(preset), [preset]);
  const record = recordSize(preset.fields);
  const who = useMemo(() => readers(bytes, pointers, count), [bytes, pointers, count]);
  const dErr = drawError(pointers, bytes.length, count);
  const real = useRealGl(canvas, bytes, pointers, count);

  const choose = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)!;
    setPresetId(id);
    setPointers(p.pointers);
    setCount(p.vertices.length);
    setHover(null);
  };
  const changed = JSON.stringify(pointers) !== JSON.stringify(preset.pointers) || count !== preset.vertices.length;

  const rows = Math.ceil(bytes.length / record);

  return (
    <figure className="viz al-viz">
      <figcaption className="viz-title">{title ?? 'Буфер — это байты, vertexAttribPointer — откуда и как их читать'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {PRESETS.map((p) => (
          <button key={p.id} role="tab" aria-selected={p.id === presetId} className={`btn btn-ghost ${p.id === presetId ? 'active' : ''}`} onClick={() => choose(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <p className="al-note">{preset.note}</p>

      <div className="al-sub">
        Буфер: {bytes.length} байт ({preset.vertices.length} вершины × {record} байт:{' '}
        {preset.fields.map((f) => `${f.count} × ${f.type} (${f.name})`).join(' + ')})
      </div>
      <div className="al-bytes" role="table" aria-label="Байты буфера">
        {Array.from({ length: rows }, (_, r) => (
          <div className="al-row" role="row" key={r}>
            <span className="al-rowlabel">
              {r * record}–{Math.min(bytes.length, (r + 1) * record) - 1}
            </span>
            {Array.from({ length: record }, (_, k) => {
              const b = r * record + k;
              if (b >= bytes.length) return null;
              const o = owners[b];
              const rd = who[b];
              const hot = hover !== null && rd.some((x) => x.vertex === hover);
              return (
                <div
                  key={b}
                  role="cell"
                  className={`al-byte ${FIELD_CLASSES[o.field] ?? ''} ${hot ? 'al-hot' : ''} ${rd.length === 0 ? 'al-unread' : ''}`}
                  title={`байт ${b}: ${bytes[b]} — записано: ${preset.fields[o.field].name}, вершина ${o.vertex}, компонента ${o.component}${
                    rd.length ? `; читает: ${rd.map((x) => `${pointers[x.pointer].name}[${x.vertex}]`).join(', ')}` : '; никто не читает'
                  }`}
                >
                  <span className="al-bnum">{b}</span>
                  <span className="al-bval">{bytes[b].toString(16).padStart(2, '0')}</span>
                  <span className="al-readers">
                    {rd.map((x, i) => (
                      <span key={i} className="al-reader" style={{ background: POINTER_COLORS[x.pointer] }}>
                        {x.vertex}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <div className="al-legend">
        <span>
          <i className="al-sw al-f0" /> записано: {preset.fields[0].name}
        </span>
        {preset.fields[1] && (
          <span>
            <i className="al-sw al-f1" /> записано: {preset.fields[1].name}
          </span>
        )}
        {pointers.map((p, i) => (
          <span key={p.name}>
            <i className="al-sw" style={{ background: POINTER_COLORS[i] }} /> читает {p.name} (цифра — номер вершины)
          </span>
        ))}
        <span>байты — в шестнадцатеричном виде; наведи на байт — подробности</span>
      </div>

      <div className="al-body">
        <div className="al-left">
          {pointers.map((p, i) => (
            <PointerEditor
              key={p.name}
              p={p}
              index={i}
              real={real?.pointer[i]}
              onChange={(np) => setPointers((ps) => ps.map((x, j) => (j === i ? np : x)))}
            />
          ))}
          <div className="al-draw">
            <code>gl.drawArrays(gl.TRIANGLES, 0, </code>
            <input type="number" min={0} max={6} value={count} onChange={(e) => setCount(Math.max(0, Math.min(6, Number(e.target.value) || 0)))} aria-label="Сколько вершин" />
            <code>);</code>
            {changed && (
              <button className="btn btn-ghost btn-sm" onClick={() => choose(preset.id)}>
                ↺ как было
              </button>
            )}
          </div>
          {dErr && <div className="al-err">drawArrays → {dErr.error}: {dErr.why} Ничего не нарисовано.</div>}

          <table className="al-table">
            <thead>
              <tr>
                <th>вершина</th>
                {pointers.map((p, i) => (
                  <th key={p.name} style={{ color: POINTER_COLORS[i] }}>
                    {p.name}: байты → в шейдере
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: count }, (_, v) => (
                <tr key={v} onMouseEnter={() => setHover(v)} onMouseLeave={() => setHover(null)} className={hover === v ? 'al-hot-row' : ''}>
                  <td>{v}</td>
                  {pointers.map((p) => {
                    if (p.enabled && pointerError(p)) return <td key={p.name} className="al-muted">не настроен</td>;
                    const r = readAttrib(bytes, p, v);
                    const out = r.raw.some(Number.isNaN);
                    const isColor = p.name === 'aColor';
                    const c = r.value.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255));
                    return (
                      <td key={p.name} className={out ? 'al-bad' : ''}>
                        {p.enabled ? (
                          <span className="al-muted">
                            [{r.start}…{r.end - 1}] {r.raw.map(fmt).join(', ')} →{' '}
                          </span>
                        ) : (
                          <span className="al-muted">константа → </span>
                        )}
                        <code>({r.value.map(fmt).join(', ')})</code>
                        {isColor && !out && <span className="gs-swatch al-swatch" style={{ background: `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3] / 255})` }} />}
                        {out && ' за концом буфера'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="al-muted al-small">
            Недостающие компоненты <code>vec4</code> шейдер получает как (0, 0, 0, 1): из <code>size = 2</code> выходит{' '}
            <code>(x, y, 0, 1)</code>, из <code>size = 3</code> — <code>(r, g, b, 1)</code>.
          </p>
        </div>

        <div className="al-right">
          <div className="al-sub">Настоящий WebGL2: тот же буфер, те же вызовы</div>
          <canvas ref={canvas} width={180} height={180} className="al-canvas" aria-label="Результат рисования" />
          {real && (
            <div className="al-real">
              Chrome: <code>drawArrays</code> → <b className={real.draw === 'NO_ERROR' ? 'al-ok' : 'al-bad'}>{real.draw}</b>
            </div>
          )}
        </div>
      </div>
    </figure>
  );
}
