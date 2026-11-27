import { useState } from 'react';
import { AT_A, AT_B, AT_C, AT_MID, AT_SCALE, HABIT, SAME_IDEA, SAME_STRING, gsapLayout, motionLayout, showAt, type AtCase, type Bar } from './at';

const MODES = [
  { id: 'habit', title: 'Привычная запись', cases: HABIT },
  { id: 'idea', title: 'Одна мысль — одно место', cases: SAME_IDEA },
  { id: 'string', title: 'Одна строка — разный смысл', cases: SAME_STRING },
] as const;
const SECONDS = Array.from({ length: AT_SCALE + 1 }, (_, i) => i);

// Отступ 8 px по краям, чтобы подписи 0 и 5 не обрезались
const atTime = (seconds: number) => `calc(8px + (100% - 16px) * ${seconds / AT_SCALE})`;
const widthOf = (seconds: number) => `calc((100% - 16px) * ${seconds / AT_SCALE})`;
const fmt = (n: number) => String(Math.round(n * 1000) / 1000);

function Scale({ lib, bars, code }: { lib: string; bars: Bar[]; code: string }) {
  const c = bars[2];
  return (
    <div className="at-lib">
      <div className="at-lib-head">
        <b>{lib}</b>
        <span className="at-result">
          c стартует: <b>{Number.isNaN(c.start) ? 'NaN' : `${fmt(c.start)} с`}</b>
        </span>
      </div>
      <div className="at-ruler" aria-hidden="true">
        {SECONDS.map((s) => (
          <span key={s} style={{ left: atTime(s) }}>
            {s}
          </span>
        ))}
        <b style={{ left: atTime(AT_MID) }}>mid</b>
      </div>
      {bars.map((bar) => {
        const off = Number.isNaN(bar.start) || bar.start > AT_SCALE;
        return (
          <div className="at-row" key={bar.name}>
            <span className="at-name">{bar.name}</span>
            <div className="at-track">
              {SECONDS.map((s) => (
                <i key={s} className="tl-grid" style={{ left: atTime(s) }} aria-hidden="true" />
              ))}
              <i className="tl-mark" style={{ left: atTime(AT_MID) }} aria-hidden="true" />
              {off ? (
                <span className={`at-off ${Number.isNaN(bar.start) ? 'at-off-nan' : ''}`}>
                  {Number.isNaN(bar.start) ? 'NaN — c нет на шкале' : `за краем шкалы: ${fmt(bar.start)} с →`}
                </span>
              ) : (
                <div className={`at-bar ${bar.name === 'c' ? 'at-bar-c' : ''}`} style={{ left: atTime(bar.start), width: widthOf(bar.duration) }}>
                  {fmt(bar.start)}
                </div>
              )}
            </div>
          </div>
        );
      })}
      <pre className="at-code">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Позиция `at` в Motion против позиционного параметра GSAP на одной сцене: a 0–3 с, b с 1 до 2 с, метка mid = 1.2.
 * Выбираешь, куда хочешь поставить третий отрезок c, — видно, куда его поставит каждая библиотека.
 */
export function AtViz({ title }: { title?: string }) {
  const [modeId, setModeId] = useState<(typeof MODES)[number]['id']>('habit');
  const [index, setIndex] = useState(0);
  const mode = MODES.find((m) => m.id === modeId)!;
  const current: AtCase = mode.cases[index];

  const motionCode = [
    'animate([',
    `  [a, { x: 100 }, { duration: ${AT_A} }],`,
    `  { name: 'mid', at: ${AT_MID} },`,
    `  [b, { x: 100 }, { duration: ${AT_B.duration}, at: ${AT_B.at} }],`,
    current.motion === undefined ? `  [c, { x: 100 }, { duration: ${AT_C} }],` : `  [c, { x: 100 }, { duration: ${AT_C}, at: ${showAt(current.motion)} }],`,
    ']);',
  ].join('\n');
  const gsapCode = [
    'gsap.timeline()',
    `  .addLabel('mid', ${AT_MID})`,
    `  .to(a, { x: 100, duration: ${AT_A} })`,
    `  .to(b, { x: 100, duration: ${AT_B.duration} }, ${AT_B.at})`,
    `  .to(c, { x: 100, duration: ${AT_C} }${current.gsap === undefined ? '' : `, ${showAt(current.gsap)}`});`,
  ].join('\n');

  return (
    <figure className="viz at-viz">
      <figcaption className="viz-title">{title ?? 'Куда встанет третий отрезок: Motion и GSAP'}</figcaption>

      <div className="at-modes" role="group" aria-label="Что сравниваем">
        {MODES.map((m) => (
          <button
            key={m.id}
            className={`btn btn-ghost ${m.id === modeId ? 'active' : ''}`}
            aria-pressed={m.id === modeId}
            onClick={() => {
              setModeId(m.id);
              setIndex(0);
            }}
          >
            {m.title}
          </button>
        ))}
      </div>

      <div className="at-cases" role="group" aria-label={modeId === 'string' ? 'Какую строку записать' : 'Куда поставить c'}>
        {mode.cases.map((c, i) => (
          <button key={c.intent} className={`btn btn-ghost ${i === index ? 'active' : ''}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
            {modeId === 'string' ? <code>{c.intent}</code> : c.intent}
          </button>
        ))}
      </div>

      <div className="at-libs">
        <Scale lib="Motion" bars={motionLayout(current.motion)} code={motionCode} />
        <Scale lib="GSAP" bars={gsapLayout(current.gsap)} code={gsapCode} />
      </div>

      <div className="viz-note" aria-live="polite">
        {current.note}
      </div>
      <div className="viz-note">
        Число на полосе — время старта в секундах, пунктир — метка <code>mid</code>, отрезок c выделен. «Привычная
        запись» — как обычно пишут в каждой библиотеке, и места расходятся. «Одна мысль — одно место» — как записать,
        чтобы совпало. «Одна строка» — одинаковая строка, а результат разный.
      </div>
    </figure>
  );
}
