// Текстура → юнит → сэмплер (урок 39/06). Слева три текстуры (объекты со своими параметрами), в середине юниты 0…7
// («гнёзда» контекста, одно из них текущее), справа сэмплеры шейдера — номера юнитов. Щелчок по юниту —
// activeTexture, щелчок по текстуре — bindTexture в текущий юнит, перетаскивание текстуры на юнит — оба вызова.
// Модель (textureunits.ts) сверена с Chrome; справа те же вызовы выполняет настоящий WebGL2 страницы: base × mask.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ERROR_BUTTONS,
  FS,
  MAX_UNITS,
  PRESETS,
  SHOWN_UNITS,
  TEXTURES,
  TEX_IDS,
  VS,
  callToCode,
  initialTexState,
  runCalls,
  samplerSource,
  type Rgba,
  type SamplerName,
  type TexCall,
  type TexId,
  type TexState,
} from './textureunits';

const ERR_NAMES: Record<number, string> = { 0: 'NO_ERROR', 0x0500: 'INVALID_ENUM', 0x0501: 'INVALID_VALUE', 0x0502: 'INVALID_OPERATION' };
const rgb = (c: Rgba) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const COLOR: Record<TexId, string> = { base: 'var(--accent)', mask: 'var(--info)', noise: 'var(--warn)' };

/** Те же вызовы в настоящем WebGL2: текстуры создаются один раз, перед каждым прогоном юниты и сэмплеры сбрасываются. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, calls: TexCall[]) {
  const ctx = useRef<{
    gl: WebGL2RenderingContext;
    program: WebGLProgram;
    loc: Record<SamplerName, WebGLUniformLocation | null>;
    tex: Record<TexId, WebGLTexture>;
  } | null>(null);
  const [errors, setErrors] = useState<string[] | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    // Контекст от другого холста (элемент пересоздан, HMR) — завести заново
    if (!ctx.current || ctx.current.gl.canvas !== el) {
      const gl = el.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
      if (!gl) return;
      const sh = (t: number, s: string) => {
        const x = gl.createShader(t)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        return x;
      };
      const program = gl.createProgram()!;
      gl.attachShader(program, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(program, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(program);
      gl.activeTexture(gl.TEXTURE0 + MAX_UNITS - 1);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      const tex = {} as Record<TexId, WebGLTexture>;
      for (const id of TEX_IDS) {
        const t = TEXTURES[id];
        const r8 = t.format === 'R8';
        tex[id] = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex[id]);
        gl.texImage2D(gl.TEXTURE_2D, 0, r8 ? gl.R8 : gl.RGBA8, t.width, t.height, 0, r8 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(t.bytes));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      ctx.current = {
        gl,
        program,
        loc: { uBase: gl.getUniformLocation(program, 'uBase'), uMask: gl.getUniformLocation(program, 'uMask') },
        tex,
      };
    }
    const { gl, program, loc, tex } = ctx.current;
    // Начальное состояние: все юниты пусты, текущий — 0, оба сэмплера — 0
    for (let i = 0; i < MAX_UNITS; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(program);
    gl.uniform1i(loc.uBase, 0);
    gl.uniform1i(loc.uMask, 0);
    while (gl.getError()) {
      /* сбросить старые ошибки */
    }
    const errs: string[] = [];
    for (const c of calls) {
      switch (c.op) {
        case 'activeTexture':
          gl.activeTexture(c.raw ? c.unit : gl.TEXTURE0 + c.unit);
          break;
        case 'bindTexture':
          gl.bindTexture(gl.TEXTURE_2D, c.tex ? tex[c.tex] : null);
          break;
        case 'uniform1i':
          gl.uniform1i(loc[c.sampler], c.asEnum ? gl.TEXTURE0 + c.value : c.value);
          break;
      }
      errs.push(ERR_NAMES[gl.getError()] ?? 'ошибка');
    }
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    setErrors(errs);
  }, [canvas, calls]);
  return errors;
}

// Схема в координатах SVG
const VW = 660;
const CARD = { x: 8, w: 212, h: 86, gap: 12, y0: 22 };
const UNIT = { x: 282, w: 170, h: 30, gap: 5, y0: 22 };
const SAMP = { x: 506, w: 148, h: 62 };
const unitY = (i: number) => UNIT.y0 + i * (UNIT.h + UNIT.gap);
const cardY = (i: number) => CARD.y0 + i * (CARD.h + CARD.gap);
const REST_Y = unitY(SHOWN_UNITS); // строка «юниты 8…31»
const VH = REST_Y + UNIT.h + 8;
const SAMP_Y: Record<SamplerName, number> = { uBase: 70, uMask: 190 };
const unitRowY = (u: number) => (u < SHOWN_UNITS ? unitY(u) : REST_Y) + UNIT.h / 2;

function Thumb({ id, x, y, size }: { id: TexId; x: number; y: number; size: number }) {
  const t = TEXTURES[id];
  const cw = size / Math.max(t.width, t.height);
  const w = cw * t.width;
  const h = cw * t.height;
  // Строка 0 текселей — низ картинки (ось v вверх)
  return (
    <g transform={`translate(${x + (size - w)}, ${y + (size - h) / 2})`}>
      {t.texels.map((row, ry) =>
        row.map((c, rx) => (
          <rect key={`${rx}-${ry}`} x={rx * cw} y={(t.height - 1 - ry) * cw} width={cw} height={cw} fill={rgb(c)} />
        )),
      )}
      <rect width={w} height={h} fill="none" className="tu-thumb-frame" />
    </g>
  );
}

function arrow(x1: number, y1: number, x2: number, y2: number) {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

interface Drag {
  tex: TexId;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
}

function Scheme({ s, hot, onCalls }: { s: TexState; hot: { unit?: number; sampler?: SamplerName }; onCalls: (c: TexCall[]) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const toSvg = (e: React.PointerEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const unitAt = (x: number, y: number) => {
    if (x < UNIT.x - 30 || x > UNIT.x + UNIT.w + 10) return null;
    for (let i = 0; i < SHOWN_UNITS; i++) if (y >= unitY(i) - UNIT.gap / 2 && y < unitY(i) + UNIT.h + UNIT.gap / 2) return i;
    return null;
  };
  const target = drag?.moved ? unitAt(drag.x, drag.y) : null;

  const bindTo = (unit: number, tex: TexId | null): TexCall[] =>
    unit === s.active ? [{ op: 'bindTexture', tex }] : [{ op: 'activeTexture', unit }, { op: 'bindTexture', tex }];

  const onDown = (tex: TexId) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toSvg(e);
    setDrag({ tex, startX: p.x, startY: p.y, x: p.x, y: p.y, moved: false });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const p = toSvg(e);
    const moved = drag.moved || Math.hypot(p.x - drag.startX, p.y - drag.startY) > 5;
    setDrag({ ...drag, x: p.x, y: p.y, moved });
  };
  const onUp = () => {
    if (!drag) return;
    if (!drag.moved) onCalls([{ op: 'bindTexture', tex: drag.tex }]);
    else if (target !== null) onCalls(bindTo(target, drag.tex));
    setDrag(null);
  };

  return (
    <svg
      ref={svg}
      className="tu-scheme"
      viewBox={`0 0 ${VW} ${VH}`}
      role="group"
      aria-label="Схема: текстуры, текстурные юниты и сэмплеры"
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => setDrag(null)}
    >
      <text x={CARD.x} y={13} className="tu-col">ТЕКСТУРЫ (объекты)</text>
      <text x={UNIT.x} y={13} className="tu-col">ТЕКСТУРНЫЕ ЮНИТЫ</text>
      <text x={SAMP.x} y={13} className="tu-col">СЭМПЛЕРЫ ПРОГРАММЫ</text>

      {/* Стрелки текстура → юнит */}
      {s.units.slice(0, SHOWN_UNITS).map((t, i) =>
        t ? (
          <path
            key={`b${i}`}
            d={arrow(CARD.x + CARD.w, cardY(TEX_IDS.indexOf(t)) + CARD.h / 2, UNIT.x - 4, unitY(i) + UNIT.h / 2)}
            className="tu-arrow"
            style={{ stroke: COLOR[t] }}
            markerEnd="url(#tu-head)"
          />
        ) : null,
      )}
      {/* Стрелки сэмплер → юнит */}
      {(['uBase', 'uMask'] as const).map((n) => {
        const src = samplerSource(s, n);
        return (
          <path
            key={n}
            d={arrow(SAMP.x, SAMP_Y[n] + SAMP.h / 2, UNIT.x + UNIT.w + 4, unitRowY(src.unit))}
            className={`tu-arrow tu-arrow-s ${src.tex ? '' : 'tu-arrow-empty'}`}
            style={src.tex ? { stroke: COLOR[src.tex] } : undefined}
            markerEnd="url(#tu-head)"
          />
        );
      })}
      <defs>
        <marker id="tu-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="context-stroke" />
        </marker>
      </defs>

      {/* Текстуры */}
      {TEX_IDS.map((id, i) => {
        const t = TEXTURES[id];
        const y = cardY(i);
        const where = s.units.map((u, k) => (u === id ? k : -1)).filter((k) => k >= 0);
        return (
          <g
            key={id}
            className={`tu-card ${drag?.tex === id ? 'tu-dragging' : ''}`}
            transform={`translate(${CARD.x}, ${y})`}
            onPointerDown={onDown(id)}
            role="button"
            tabIndex={0}
            aria-label={`Текстура ${id}: положить в текущий юнит ${s.active}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onCalls([{ op: 'bindTexture', tex: id }]);
              }
            }}
          >
            <rect width={CARD.w} height={CARD.h} rx={6} className="tu-box" style={{ stroke: COLOR[id] }} />
            <text x={8} y={18} className="tu-name" style={{ fill: COLOR[id] }}>{id}</text>
            <text x={8} y={34} className="tu-small">{t.width}×{t.height} · {t.format}</text>
            <text x={8} y={50} className="tu-small">MIN/MAG: NEAREST</text>
            <text x={8} y={64} className="tu-small">WRAP: CLAMP_TO_EDGE</text>
            <text x={8} y={79} className="tu-small tu-dim">{where.length ? `в юнитах: ${where.join(', ')}` : 'ни в одном юните'}</text>
            <Thumb id={id} x={CARD.w - 58} y={12} size={48} />
          </g>
        );
      })}

      {/* Юниты */}
      {Array.from({ length: SHOWN_UNITS }, (_, i) => {
        const t = s.units[i];
        const active = s.active === i;
        const y = unitY(i);
        return (
          <g
            key={i}
            className={`tu-unit ${active ? 'tu-active' : ''} ${hot.unit === i ? 'tu-hot' : ''} ${target === i ? 'tu-target' : ''}`}
            transform={`translate(${UNIT.x}, ${y})`}
          >
            <rect
              width={UNIT.w}
              height={UNIT.h}
              rx={5}
              className="tu-box tu-unit-box"
              role="button"
              tabIndex={0}
              aria-label={`Юнит ${i}: сделать текущим`}
              onClick={() => onCalls([{ op: 'activeTexture', unit: i }])}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onCalls([{ op: 'activeTexture', unit: i }]);
                }
              }}
            />
            <text x={8} y={19} className="tu-unit-n">{i}</text>
            <text x={26} y={19} className="tu-small" style={t ? { fill: COLOR[t], fontWeight: 600 } : undefined}>
              {t ? `TEXTURE_2D: ${t}` : 'пусто'}
            </text>
            {t && (
              <g
                className="tu-x"
                role="button"
                aria-label={`Освободить юнит ${i}`}
                onClick={() => onCalls(bindTo(i, null))}
                transform={`translate(${UNIT.w - 22}, 7)`}
              >
                <rect width={16} height={16} rx={3} />
                <path d="M 4 4 L 12 12 M 12 4 L 4 12" />
              </g>
            )}
            {active && (
              <text x={-6} y={19} className="tu-active-mark" textAnchor="end">ACTIVE ▸</text>
            )}
          </g>
        );
      })}
      <g transform={`translate(${UNIT.x}, ${REST_Y})`} className={`tu-unit tu-rest ${s.active >= SHOWN_UNITS ? 'tu-active' : ''}`}>
        <rect width={UNIT.w} height={UNIT.h} rx={5} className="tu-box" />
        <text x={8} y={19} className="tu-small tu-dim">
          {s.active >= SHOWN_UNITS ? `текущий — ${s.active} (не на схеме)` : `юниты ${SHOWN_UNITS}…${MAX_UNITS - 1}`}
        </text>
      </g>

      {/* Сэмплеры */}
      {(['uBase', 'uMask'] as const).map((n) => {
        const src = samplerSource(s, n);
        return (
          <g key={n} transform={`translate(${SAMP.x}, ${SAMP_Y[n]})`} className={`tu-samp ${hot.sampler === n ? 'tu-hot' : ''}`}>
            <rect width={SAMP.w} height={SAMP.h} rx={6} className="tu-box" />
            <text x={8} y={19} className="tu-name">{n} = {src.unit}</text>
            <text x={8} y={36} className="tu-small tu-dim">sampler2D: номер юнита</text>
            <text x={8} y={53} className="tu-small" style={src.tex ? { fill: COLOR[src.tex], fontWeight: 600 } : { fill: 'var(--fail)' }}>
              {src.tex ? `читает ${src.tex}` : 'пусто → (0, 0, 0, 1)'}
            </text>
          </g>
        );
      })}

      {/* Призрак перетаскиваемой текстуры */}
      {drag?.moved && (
        <g transform={`translate(${drag.x - 30}, ${drag.y - 14})`} className="tu-ghost" pointerEvents="none">
          <rect width={60} height={28} rx={5} style={{ stroke: COLOR[drag.tex] }} />
          <text x={30} y={18} textAnchor="middle" style={{ fill: COLOR[drag.tex] }}>{drag.tex}</text>
        </g>
      )}
    </svg>
  );
}

function SamplerInput({ name, value, onCall }: { name: SamplerName; value: number; onCall: (c: TexCall) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const n = Number(text);
  const ok = text.trim() !== '' && Number.isInteger(n);
  return (
    <form
      className="tu-sin"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onCall({ op: 'uniform1i', sampler: name, value: n });
      }}
    >
      <code>gl.uniform1i({name},</code>
      <input type="number" step={1} value={text} onChange={(e) => setText(e.target.value)} aria-label={`Номер юнита для ${name}`} />
      <code>);</code>
      <button type="submit" className="btn btn-ghost btn-sm" disabled={!ok}>
        вызвать
      </button>
    </form>
  );
}

export function TextureUnitsViz({ title }: { title?: string }) {
  const [calls, setCalls] = useState<TexCall[]>([]);
  const steps = useMemo(() => runCalls(calls), [calls]);
  const last = steps.at(-1);
  const s = last?.state ?? initialTexState();
  const canvas = useRef<HTMLCanvasElement>(null);
  const real = useRealGl(canvas, calls);
  const logRef = useRef<HTMLOListElement>(null);
  const add = (cs: TexCall[]) => setCalls((prev) => [...prev, ...cs]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [steps.length]);

  const note = last
    ? last.result.text
    : 'Три текстуры загружены, все юниты пусты, текущий юнит — 0, оба сэмплера — 0. Щёлкни юнит (activeTexture), потом текстуру (bindTexture) — или перетащи текстуру на юнит. Номера сэмплеров — внизу.';

  return (
    <figure className="viz tu-viz">
      <figcaption className="viz-title">{title ?? 'Текстура → юнит → сэмплер'}</figcaption>
      <div className="mp-tabs">
        {PRESETS.map((p) => (
          <button key={p.id} className="btn btn-ghost" onClick={() => setCalls(p.calls)}>
            {p.label}
          </button>
        ))}
        <button className="btn btn-ghost" onClick={() => setCalls((cs) => cs.slice(0, -1))} disabled={calls.length === 0}>
          Шаг назад
        </button>
        <button className="btn btn-ghost" onClick={() => setCalls([])} disabled={calls.length === 0}>
          Сбросить
        </button>
      </div>
      <Scheme s={s} hot={last?.result.changed ?? {}} onCalls={add} />
      <div className="tu-body">
        <div className="tu-col-l">
          <div className="gs-sub">Сэмплеры: записать номер юнита</div>
          <SamplerInput name="uBase" value={s.samplers.uBase} onCall={(c) => add([c])} />
          <SamplerInput name="uMask" value={s.samplers.uMask} onCall={(c) => add([c])} />
          <div className="gs-sub">Частые ошибки</div>
          <div className="us-buttons">
            {ERROR_BUTTONS.map((c, i) => (
              <button key={i} className="btn btn-ghost btn-sm us-call" onClick={() => add([c])}>
                <code>{callToCode(c)}</code>
              </button>
            ))}
          </div>
          <div className="tu-real">
            <canvas ref={canvas} width={160} height={80} aria-label="Настоящий WebGL2: base.rgb × mask.r" />
            <div className="us-real-cap">
              Настоящий WebGL2, шейдер <code>texture(uBase, vUv).rgb * texture(uMask, vUv).r</code>. Правильно: цветные
              полосы 1 и 3, чёрные 2 и 4.
            </div>
          </div>
        </div>
        <div className="tu-col-r">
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
                    {r.kind === 'error' ? r.error : 'ok'}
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
