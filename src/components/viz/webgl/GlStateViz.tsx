// Машина состояний WebGL по шагам (урок 39/01): слева — вызовы, посередине — состояние контекста, справа — буфер кадра.
// Видно главное: установщики (clearColor, scissor, viewport, enable) меняют только таблицу, действие (clear) — пиксели,
// и действие берёт то состояние, которое действует в момент вызова. Модель сверена с WebGL2 (glstate.test.ts).

import { useMemo, useState } from 'react';
import { SCENARIOS, VIZ_H, VIZ_W, callToCode, simulate, type GlStateSnapshot, type Rect } from './glstate';

const CELL = 18;
const PAD = 22;
const SW = VIZ_W * CELL + PAD + 6;
const SH = VIZ_H * CELL + PAD + 6;

const num = (n: number) => (Math.round(n * 100) / 100).toString().replace('.', ',');
const rgb = (p: Uint8Array, i: number) => `rgba(${p[i]}, ${p[i + 1]}, ${p[i + 2]}, ${p[i + 3] / 255})`;

/** Прямоугольник WebGL (x, y снизу, w, h) → координаты SVG (y сверху). */
function svgRect([x, y, w, h]: Rect) {
  return { x: PAD + x * CELL, y: 4 + (VIZ_H - y - h) * CELL, width: w * CELL, height: h * CELL };
}

function StateRow({ name, value, changed, swatch }: { name: string; value: string; changed: boolean; swatch?: string }) {
  return (
    <tr className={changed ? 'gs-changed' : undefined}>
      <th>
        <code>{name}</code>
      </th>
      <td>
        {swatch && <span className="gs-swatch" style={{ background: swatch }} />}
        <code>{value}</code>
      </td>
    </tr>
  );
}

export function GlStateViz({ title }: { title?: string }) {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [index, setIndex] = useState(0); // сколько вызовов выполнено
  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const states = useMemo(() => simulate(scenario.calls, VIZ_W, VIZ_H), [scenario]);
  const s: GlStateSnapshot = states[index];
  const total = scenario.calls.length;

  // Пояснение к шагу, если оно есть; иначе — что сделал последний вызов
  const lastCall = index > 0 ? scenario.calls[index - 1] : null;
  const fallback =
    lastCall?.op === 'clear'
      ? `clear перекрасил ${s.painted} пикс. текущим clearColor.`
      : lastCall?.op === 'frame'
        ? 'Кадр показан. Состояние контекста осталось как было.'
        : lastCall
          ? 'Вызов изменил только состояние — пиксели те же.'
          : 'Шагай вперёд: «шаг ▶» или щелчок по строке кода.';
  const note = scenario.notes[index] ?? fallback;

  const choose = (id: string) => {
    setScenarioId(id);
    setIndex(0);
  };
  const cc = s.clearColor;
  const ccBytes = cc.map((c) => Math.round(Math.fround(c) * 255));

  return (
    <figure className="viz gs-viz">
      <figcaption className="viz-title">{title ?? 'Машина состояний: установщики меняют таблицу, действие — пиксели'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            role="tab"
            aria-selected={sc.id === scenarioId}
            className={`btn btn-ghost ${sc.id === scenarioId ? 'active' : ''}`}
            onClick={() => choose(sc.id)}
          >
            {sc.label}
          </button>
        ))}
      </div>
      <div className="gs-body">
        <ol className="gs-calls" aria-label="Вызовы">
          {scenario.calls.map((c, i) => (
            <li
              key={i}
              className={[i < index ? 'gs-done' : '', i === index - 1 ? 'gs-current' : '', c.op === 'frame' ? 'gs-frame' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <button className="gs-call" onClick={() => setIndex(i + 1)} title="Выполнить до этой строки">
                <code>{callToCode(c)}</code>
              </button>
            </li>
          ))}
        </ol>
        <div className="gs-right">
          <div className="gs-fb">
            <div className="gs-sub">
              Буфер кадра {VIZ_W}×{VIZ_H}
              {s.changed === 'pixels' && <span className="gs-painted"> · перекрашено {s.painted}</span>}
            </div>
            <svg viewBox={`0 0 ${SW} ${SH}`} role="img" aria-label={`Буфер кадра ${VIZ_W} на ${VIZ_H} пикселей`}>
              <defs>
                <pattern id="gs-checker" width={CELL} height={CELL} patternUnits="userSpaceOnUse">
                  <rect width={CELL} height={CELL} className="gs-check-a" />
                  <rect width={CELL / 2} height={CELL / 2} className="gs-check-b" />
                  <rect x={CELL / 2} y={CELL / 2} width={CELL / 2} height={CELL / 2} className="gs-check-b" />
                </pattern>
              </defs>
              <rect x={PAD} y={4} width={VIZ_W * CELL} height={VIZ_H * CELL} fill="url(#gs-checker)" />
              {Array.from({ length: VIZ_H }, (_, y) =>
                Array.from({ length: VIZ_W }, (_, x) => {
                  const i = (y * VIZ_W + x) * 4;
                  if (s.pixels[i + 3] === 0) return null;
                  return <rect key={`${x}-${y}`} x={PAD + x * CELL} y={4 + (VIZ_H - 1 - y) * CELL} width={CELL} height={CELL} fill={rgb(s.pixels, i)} />;
                }),
              )}
              {Array.from({ length: VIZ_W + 1 }, (_, x) => (
                <line key={`vx${x}`} x1={PAD + x * CELL} y1={4} x2={PAD + x * CELL} y2={4 + VIZ_H * CELL} className="gs-grid" />
              ))}
              {Array.from({ length: VIZ_H + 1 }, (_, y) => (
                <line key={`hy${y}`} x1={PAD} y1={4 + y * CELL} x2={PAD + VIZ_W * CELL} y2={4 + y * CELL} className="gs-grid" />
              ))}
              {/* подписи осей: x слева направо, y снизу вверх */}
              {[0, 5, 10, 15].map((x) => (
                <text key={`lx${x}`} x={PAD + x * CELL + CELL / 2} y={SH - 4} className="gs-axis" textAnchor="middle">
                  {x}
                </text>
              ))}
              {[0, 5, 9].map((y) => (
                <text key={`ly${y}`} x={PAD - 6} y={4 + (VIZ_H - 1 - y) * CELL + CELL * 0.7} className="gs-axis" textAnchor="end">
                  {y}
                </text>
              ))}
              <rect {...svgRect(s.viewport)} className={`gs-viewport ${s.changed === 'viewport' ? 'gs-hot' : ''}`} />
              {(s.scissorTest || s.changed === 'scissor') && (
                <rect {...svgRect(s.scissor)} className={`gs-scissor ${s.scissorTest ? '' : 'gs-off'} ${s.changed === 'scissor' ? 'gs-hot' : ''}`} />
              )}
            </svg>
            <div className="gs-legend">
              <span className="gs-leg-scissor">- - ножницы{s.scissorTest ? '' : ' (тест выключен)'}</span>
              <span className="gs-leg-viewport">· · · viewport</span>
              <span>шашечки — прозрачный пиксель (0, 0, 0, 0)</span>
            </div>
          </div>
          <div className="gs-state">
            <div className="gs-sub">Состояние контекста</div>
            <table>
              <tbody>
                <StateRow
                  name="COLOR_CLEAR_VALUE"
                  value={`(${cc.map(num).join('; ')}) → байты ${ccBytes.join(', ')}`}
                  changed={s.changed === 'clearColor'}
                  swatch={`rgba(${ccBytes[0]}, ${ccBytes[1]}, ${ccBytes[2]}, ${cc[3]})`}
                />
                <StateRow name="SCISSOR_TEST" value={s.scissorTest ? 'true (включён)' : 'false'} changed={s.changed === 'scissorTest'} />
                <StateRow name="SCISSOR_BOX" value={`[${s.scissor.join(', ')}]`} changed={s.changed === 'scissor'} />
                <StateRow name="VIEWPORT" value={`[${s.viewport.join(', ')}]`} changed={s.changed === 'viewport'} />
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-controls">
          <button className="btn btn-ghost btn-sm" onClick={() => setIndex(0)} disabled={index === 0} aria-label="В начало">
            ⏮
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
            ◀ назад
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setIndex((i) => Math.min(total, i + 1))} disabled={index === total}>
            шаг ▶
          </button>
          <span className="gs-count">
            {index} / {total}
          </span>
        </div>
        <div className="viz-note">{note}</div>
      </div>
    </figure>
  );
}
