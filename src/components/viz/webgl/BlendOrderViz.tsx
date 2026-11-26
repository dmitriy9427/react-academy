// Порядок прозрачных объектов (урок 39/13). Слева — белая стена и три стекла: цвет и α у каждого, порядок scene.add —
// перетаскиванием карточек (или кнопками ↑ ↓), sortObjects «по расстоянию / как добавили», флажок «стёкла пишут глубину».
// Справа — настоящий WebGL2 той же библиотекой MINI_THREE_13 (сцена ORDER_SCENE), щелчок выбирает пиксель; под ним —
// расчёт этого пикселя по шагам: что накрыло пиксель, прошла ли проверка глубины, src · α + dst · (1 − α) по каналам.
// Модель — blendorder.ts, сверена с WebGL2 в Chrome (blendorder.test.ts).

import { useEffect, useRef, useState } from 'react';
import { MINI_THREE_13 } from './minithree';
import {
  LAYOUT,
  ORDER_SCENE,
  PRESETS,
  SIZE,
  drawOrder,
  fromHex,
  hex,
  pixelSteps,
  type GlassId,
  type GlassState,
  type OrderConfig,
  type Step,
} from './blendorder';
import { toByte, type Rgba } from './blend';

const NAMES: Record<GlassId, string> = { g: 'стекло A', b: 'стекло B', r: 'стекло C' };
const rgb = (c: readonly number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const bytes3 = (c: readonly number[]) => `(${c[0]}, ${c[1]}, ${c[2]})`;
const num = (x: number) => String(Number(x.toFixed(2)));

interface OrderApi {
  renderer: { render(s: unknown, c: unknown): void };
  scene: unknown;
  camera: unknown;
  apply(c: OrderConfig): void;
}

// eslint-disable-next-line @typescript-eslint/no-implied-eval
const build = new Function('gl', `${MINI_THREE_13}\n${ORDER_SCENE}\nreturn buildOrderScene(gl);`) as (
  gl: WebGL2RenderingContext,
) => OrderApi;

/** Настоящий WebGL2: рисует сцену и читает выбранный пиксель. */
function useReal(canvas: React.RefObject<HTMLCanvasElement | null>, c: OrderConfig, pixel: [number, number]) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; api: OrderApi } | null>(null);
  const [real, setReal] = useState<Rgba | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    try {
      if (!ctx.current) {
        const gl = el.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
        if (!gl) {
          setError('WebGL2 недоступен в этом браузере');
          return;
        }
        ctx.current = { gl, api: build(gl) };
      }
      const { gl, api } = ctx.current;
      api.apply(c);
      api.renderer.render(api.scene, api.camera);
      const px = new Uint8Array(4);
      gl.readPixels(pixel[0], pixel[1], 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      setReal([...px] as Rgba);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [canvas, c, pixel]);
  return { real, error };
}

function GlassCard({
  g,
  index,
  count,
  onChange,
  onMove,
  dragging,
  setDragging,
}: {
  g: GlassState;
  index: number;
  count: number;
  onChange: (g: GlassState) => void;
  onMove: (from: number, to: number) => void;
  dragging: number | null;
  setDragging: (i: number | null) => void;
}) {
  const where = LAYOUT[g.id];
  return (
    <li
      className={`bo-card ${dragging === index ? 'bo-card-drag' : ''}`}
      // Перетаскивание на pointer-событиях: работает и мышью, и пальцем (HTML5 drag-and-drop на телефонах нет).
      // Пальцем — только за ⠿, чтобы карточка не мешала прокрутке страницы.
      onPointerDown={(e) => {
        const target = e.target as HTMLElement;
        if (target.closest('input, button')) return;
        if (e.pointerType !== 'mouse' && !target.closest('.bo-grip')) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(index);
      }}
      onPointerMove={(e) => {
        if (dragging !== index) return;
        const items = [...(e.currentTarget.parentElement?.children ?? [])];
        const over = items.findIndex((el) => {
          const r = el.getBoundingClientRect();
          return e.clientY >= r.top && e.clientY <= r.bottom;
        });
        if (over >= 0 && over !== index) {
          onMove(index, over);
          setDragging(over);
        }
      }}
      onPointerUp={() => setDragging(null)}
      onPointerCancel={() => setDragging(null)}
    >
      <span className="bo-grip" aria-hidden>
        ⠿
      </span>
      <span className="bo-num">{index + 1}</span>
      <div className="bo-card-body">
        <div className="bo-card-head">
          <input
            type="color"
            className="bo-color"
            value={hex(g.rgb)}
            aria-label={`Цвет: ${NAMES[g.id]}`}
            onChange={(e) => onChange({ ...g, rgb: fromHex(e.target.value) })}
          />
          <b>{NAMES[g.id]}</b>
          <span className="ts-dim">
            {where.where}, z = {where.z}
          </span>
        </div>
        <label className="bo-alpha">
          <span className="ts-dim">α</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={g.alpha}
            onChange={(e) => onChange({ ...g, alpha: Number(e.target.value) })}
          />
          <span className="bo-mono">{g.alpha.toFixed(2)}</span>
        </label>
      </div>
      <span className="bo-moves">
        <button
          className="btn btn-ghost btn-sm"
          disabled={index === 0}
          aria-label={`${NAMES[g.id]}: раньше`}
          onClick={() => onMove(index, index - 1)}
        >
          ↑
        </button>
        <button
          className="btn btn-ghost btn-sm"
          disabled={index === count - 1}
          aria-label={`${NAMES[g.id]}: позже`}
          onClick={() => onMove(index, index + 1)}
        >
          ↓
        </button>
      </span>
    </li>
  );
}

function StepRow({ s, n }: { s: Step; n: number }) {
  if (s.id === 'wall')
    return (
      <tr>
        <td>{n}</td>
        <td>стена (непрозрачная)</td>
        <td colSpan={2}>записана: цвет и глубина z = −1</td>
        <td>
          <span className="bl-sw" style={{ background: rgb(s.after) }} /> {bytes3(s.after)}
        </td>
      </tr>
    );
  const name = (
    <>
      <span className="bl-sw" style={{ background: rgb(s.src!.map(toByte)) }} /> {NAMES[s.id]}
    </>
  );
  const z = LAYOUT[s.id].z;
  if (s.result === 'miss')
    return (
      <tr className="bo-skip">
        <td>{n}</td>
        <td>{name}</td>
        <td colSpan={2}>пиксель не накрывает</td>
        <td>{bytes3(s.after)}</td>
      </tr>
    );
  if (s.result === 'depth')
    return (
      <tr className="bo-fail">
        <td>{n}</td>
        <td>{name}</td>
        <td colSpan={2}>
          проверка глубины: z = {z} не ближе записанного z = {String(s.depthBefore).replace('-', '−')} — отброшено
        </td>
        <td>{bytes3(s.after)}</td>
      </tr>
    );
  const a = s.alpha!;
  const src = s.src!.map(toByte);
  return (
    <tr>
      <td>{n}</td>
      <td>{name}</td>
      <td>ближе записанного (z {z} &gt; {String(s.depthBefore).replace('-', '−')})</td>
      <td className="bo-calc">
        {[0, 1, 2].map((k) => {
          const raw = src[k] * a + s.before[k] * (1 - a);
          return (
            <div key={k}>
              {'RGB'[k]}: {src[k]} · {num(a)} + {s.before[k]} · {num(1 - a)} = {num(raw)} → <b>{s.after[k]}</b>
            </div>
          );
        })}
      </td>
      <td>
        <span className="bl-sw" style={{ background: rgb(s.after) }} /> {bytes3(s.after)}
      </td>
    </tr>
  );
}

export function BlendOrderViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [c, setC] = useState<OrderConfig>(PRESETS[0].config);
  const [pixel, setPixel] = useState<[number, number]>(PRESETS[0].pixel);
  const [dragging, setDragging] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { real, error } = useReal(canvas, c, pixel);
  const update = (p: Partial<OrderConfig>) => {
    setPresetId('');
    setC((old) => ({ ...old, ...p }));
  };
  const move = (from: number, to: number) => {
    const glasses = c.glasses.slice();
    const [g] = glasses.splice(from, 1);
    glasses.splice(to, 0, g);
    update({ glasses });
  };
  const r = pixelSteps(c, ...pixel);
  const order = drawOrder(c);
  const diff = real ? Math.max(...[0, 1, 2, 3].map((k) => Math.abs(real[k] - r.bytes[k]))) : 0;
  const note = PRESETS.find((p) => p.id === presetId)?.note;
  const pick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * SIZE);
    const y = SIZE - 1 - Math.floor(((e.clientY - box.top) / box.height) * SIZE);
    setPixel([Math.min(SIZE - 1, Math.max(0, x)), Math.min(SIZE - 1, Math.max(0, y))]);
  };

  return (
    <figure className="viz bo-viz">
      <figcaption className="viz-title">{title ?? 'Порядок прозрачных: стена и три стекла'}</figcaption>
      <div className="mp-tabs bo-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === presetId}
            className={`btn btn-ghost btn-sm ${p.id === presetId ? 'active' : ''}`}
            onClick={() => {
              setPresetId(p.id);
              setC(p.config);
              setPixel(p.pixel);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="bo-body">
        <div className="bo-col">
          <div className="ts-dim">порядок scene.add — перетащи карточку или нажми ↑ ↓</div>
          <ol className="bo-cards">
            {c.glasses.map((g, i) => (
              <GlassCard
                key={g.id}
                g={g}
                index={i}
                count={c.glasses.length}
                dragging={dragging}
                setDragging={setDragging}
                onMove={move}
                onChange={(next) => update({ glasses: c.glasses.map((x) => (x.id === next.id ? next : x)) })}
              />
            ))}
          </ol>
          <div className="ts-toggle" role="radiogroup" aria-label="Порядок прозрачного списка">
            <span className="ts-toggle-l">прозрачные</span>
            {[true, false].map((v) => (
              <button
                key={String(v)}
                role="radio"
                aria-checked={c.sort === v}
                className={`btn btn-ghost btn-sm ${c.sort === v ? 'active' : ''}`}
                onClick={() => update({ sort: v })}
              >
                {v ? 'по расстоянию' : 'как добавили'}
              </button>
            ))}
          </div>
          <label className="bl-check">
            <input type="checkbox" checked={c.depthWrite} onChange={(e) => update({ depthWrite: e.target.checked })} /> стёкла
            пишут глубину (setTransparent без depthMask(false))
          </label>
          <pre className="bl-code">
            <code>
              {`scene.add(wall);\n${c.glasses.map((g) => `scene.add(${NAMES[g.id].replace('стекло ', 'glass')});`).join('\n')}\nrenderer.sortObjects = ${c.sort};\n`}
              {c.depthWrite ? '// в setTransparent(true) нет gl.depthMask(false)' : '// setTransparent(true): ... gl.depthMask(false)'}
            </code>
          </pre>
          <div className="bo-line">
            рисуется: стена → {order.map((g) => NAMES[g.id]).join(' → ')}
          </div>
        </div>

        <div className="bo-col">
          <div className="ts-dim">настоящий WebGL2, mini-three урока; щёлкни, чтобы выбрать пиксель</div>
          <div className="bo-stage">
            <canvas
              ref={canvas}
              width={SIZE}
              height={SIZE}
              className="bo-canvas"
              onClick={pick}
              aria-label="Настоящий WebGL2: стена и три стекла"
            />
            <span
              className="bo-cross"
              style={{ left: `${((pixel[0] + 0.5) / SIZE) * 100}%`, top: `${((SIZE - pixel[1] - 0.5) / SIZE) * 100}%` }}
            />
            {(['g', 'b', 'r'] as GlassId[]).map((id) => (
              <span key={id} className="bo-label" style={labelPos(id)}>
                {NAMES[id].replace('стекло ', '')}
              </span>
            ))}
          </div>
          <div className="bo-line">
            пиксель ({pixel[0]}, {pixel[1]}); модель: <span className="bl-sw" style={{ background: rgb(r.bytes) }} />{' '}
            <b>{bytes3(r.bytes)}</b>
          </div>
          {error ? (
            <div className="ts-bad">{error}</div>
          ) : (
            real && (
              <div className="bo-line">
                в этом браузере: <b>{bytes3(real)}</b>{' '}
                {r.edge ? (
                  <span className="ts-dim">— у края стекла: какой пиксель закрасить, решает растеризация, не сверяем</span>
                ) : diff === 0 ? (
                  <span className="ts-ok">— совпадает</span>
                ) : diff === 1 ? (
                  <span className="ts-ok">— на 1 отличается: видеокарта округляет .5 по-своему</span>
                ) : (
                  <span className="ts-bad">— расходится с моделью</span>
                )}
              </div>
            )
          )}
        </div>
      </div>

      <div className="bo-steps">
        <div className="ts-dim">
          расчёт выбранного пикселя по шагам: src · α + dst · (1 − α), байты; dst — то, что уже лежит на экране
        </div>
        <table className="ts-table bo-table">
          <thead>
            <tr>
              <th>№</th>
              <th>что рисуем</th>
              <th>глубина</th>
              <th>смешивание</th>
              <th>на экране</th>
            </tr>
          </thead>
          <tbody>
            {r.steps.map((s, i) => (
              <StepRow key={i} s={s} n={i + 1} />
            ))}
          </tbody>
        </table>
        <div className="ts-dim">
          Стена здесь без освещения — ровно белая, как в таблице урока; в задаче урока она освещена и даёт (201, 201, 201).
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {note ??
            'Поменяй порядок или α и посмотри, какой шаг изменился. Пиксель, накрытый одним стеклом, от порядка не зависит — порядок важен только там, где стёкла перекрываются.'}
        </div>
      </div>
    </figure>
  );
}

/** Подпись стекла — в его видимом углу (проценты от холста). */
function labelPos(id: GlassId): React.CSSProperties {
  const pos: Record<GlassId, [number, number]> = { g: [22, 24], b: [89, 20], r: [50, 86] };
  const [x, y] = pos[id];
  return { left: `${x}%`, top: `${y}%` };
}
