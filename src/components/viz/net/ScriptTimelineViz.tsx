import { useState } from 'react';
import { scriptTimeline, type ScriptSpec, type ScriptType } from './scripts';

const MAX_T = 360;
const PARSE = 100;
const CSS_MS = 50;

const BASE: Omit<ScriptSpec, 'type'>[] = [
  { name: 'vendor.js', at: 4, load: 80, exec: 40 },
  { name: 'app.js', at: 4, load: 40, exec: 30 },
  { name: 'stats.js', at: 4, load: 30, exec: 10 },
];
const NOTE = ['библиотеки, 80 мс загрузки', 'код приложения, нужен vendor.js', 'аналитика, ни от кого не зависит'];

const TYPES: { t: ScriptType; label: string }[] = [
  { t: 'classic', label: 'обычный' },
  { t: 'async', label: 'async' },
  { t: 'defer', label: 'defer' },
  { t: 'module', label: 'module' },
];

const PRESETS: { label: string; types: ScriptType[] }[] = [
  { label: 'все обычные', types: ['classic', 'classic', 'classic'] },
  { label: 'все async', types: ['async', 'async', 'async'] },
  { label: 'все defer', types: ['defer', 'defer', 'defer'] },
  { label: 'defer + async для аналитики', types: ['defer', 'defer', 'async'] },
];

const tag = (t: ScriptType, name: string) =>
  t === 'classic' ? `<script src="${name}">` : t === 'module' ? `<script type="module" src="${name}">` : `<script ${t} src="${name}">`;

/** Временная шкала скриптов: загрузка в сети и выполнение в главном потоке рядом с разбором HTML. */
export function ScriptTimelineViz() {
  const [types, setTypes] = useState<ScriptType[]>(['classic', 'classic', 'classic']);
  const [scanner, setScanner] = useState(true);
  const [css, setCss] = useState(true);

  const r = scriptTimeline({
    parse: PARSE,
    css: css ? CSS_MS : null,
    scanner,
    scripts: BASE.map((s, i) => ({ ...s, type: types[i] })),
  });
  const x = (ms: number) => `${(Math.min(ms, MAX_T) / MAX_T) * 100}%`;
  const w = (a: number, b: number) => x(Math.max(0, Math.min(b, MAX_T) - a));
  const idx = (name?: string) => BASE.findIndex((s) => s.name === name);
  const appFirst = r.order.indexOf('app.js') < r.order.indexOf('vendor.js');
  const ticks = [0, 50, 100, 150, 200, 250, 300, 350];

  return (
    <figure className="viz st">
      <figcaption className="viz-title">Временная шкала скриптов: сеть, разбор HTML и выполнение</figcaption>
      <div className="viz-controls lt-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            className={`chip ${p.types.join() === types.join() ? 'active' : ''}`}
            onClick={() => setTypes(p.types)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="st-scripts">
        {BASE.map((s, i) => (
          <div key={s.name} className="st-row">
            <code className={`st-name st-c${i}`}>{s.name}</code>
            <span className="st-types">
              {TYPES.map(({ t, label }) => (
                <button
                  key={t}
                  className={`chip ${types[i] === t ? 'active' : ''}`}
                  onClick={() => setTypes(types.map((old, j) => (j === i ? t : old)))}
                >
                  {label}
                </button>
              ))}
            </span>
            <span className="st-note">{NOTE[i]}</span>
          </div>
        ))}
      </div>
      <div className="lt-sliders">
        <label className="cm-check">
          <input type="checkbox" checked={scanner} onChange={(e) => setScanner(e.target.checked)} /> preload-сканер
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={css} onChange={(e) => setCss(e.target.checked)} /> style.css в head ({CSS_MS} мс)
        </label>
      </div>

      <pre className="st-html">
        {[
          '<head>',
          ...(css ? ['  <link rel="stylesheet" href="style.css">'] : []),
          ...BASE.map((s, i) => '  ' + tag(types[i], s.name) + '</script>'),
          '</head>',
          `<body> … ещё ${PARSE - 4} мс разбора … </body>`,
        ].join('\n')}
      </pre>

      <div className="lt-chart">
        <div className="lt-lane-label">сеть</div>
        <div className="st-net">
          {css && (
            <div className="st-bar css" style={{ left: x(0), width: w(0, CSS_MS) }}>
              <span>style.css</span>
            </div>
          )}
          {r.runs.map((run, i) => (
            <div
              key={run.name}
              className={`st-bar st-c${i}`}
              style={{ left: x(run.loadStart), width: w(run.loadStart, run.loadEnd), top: `${(css ? i + 1 : i) * 22 + 2}px` }}
              title={`${run.name}: загрузка ${run.loadStart}–${run.loadEnd} мс`}
            >
              <span>{run.name}</span>
            </div>
          ))}
        </div>
        <div className="lt-lane-label">главный поток</div>
        <div className="lt-lane">
          {r.main.map((s, i) =>
            s.kind === 'parse' ? (
              <div key={i} className="lt-seg st-parse" style={{ left: x(s.start), width: w(s.start, s.end) }} title={`разбор HTML ${s.start}–${s.end} мс`}>
                <span>HTML</span>
              </div>
            ) : s.kind === 'exec' ? (
              <div
                key={i}
                className={`lt-seg st-exec st-c${idx(s.name)}`}
                style={{ left: x(s.start), width: w(s.start, s.end) }}
                title={`выполнение ${s.name} ${s.start}–${s.end} мс`}
              >
                <span>{s.name?.replace('.js', '')}</span>
              </div>
            ) : (
              <div
                key={i}
                className={`lt-seg st-wait ${s.start < r.parseEnd ? 'blocked' : ''}`}
                style={{ left: x(s.start), width: w(s.start, s.end) }}
                title={s.start < r.parseEnd ? `парсер стоит: ждёт ${s.name}` : `поток свободен, ждём ${s.name}`}
              >
                <span>{s.start < r.parseEnd ? `ждёт ${s.name}` : ''}</span>
              </div>
            ),
          )}
          <div className={`st-mark ${r.domContentLoaded > MAX_T * 0.7 ? 'flip' : ''}`} style={{ left: x(r.domContentLoaded) }}>
            <span>DOMContentLoaded</span>
          </div>
        </div>
        <div />
        <div className="lt-ticks">
          {ticks.map((ms) => (
            <span key={ms} style={{ left: x(ms) }}>
              {ms}
            </span>
          ))}
        </div>
      </div>

      <div className="lt-stats st-stats">
        <div className="lt-stat">
          <b>{r.parseEnd} мс</b>разбор HTML закончен
        </div>
        <div className={`lt-stat ${r.domContentLoaded > 200 ? 'bad' : 'ok'}`}>
          <b>{r.domContentLoaded} мс</b>DOMContentLoaded
        </div>
        <div className="lt-stat">
          <b>{r.allDone} мс</b>выполнен последний скрипт
        </div>
        <div className={`lt-stat ${appFirst ? 'bad' : 'ok'}`}>
          <b className="st-order">{r.order.map((n) => n.replace('.js', '')).join(' → ')}</b>порядок выполнения
        </div>
      </div>
      <div className="viz-note">
        {appFirst
          ? 'app.js выполнился раньше vendor.js — в настоящем проекте здесь упадёт ошибка вроде «React is not defined». async не гарантирует порядок: кто раньше скачался, тот и выполнился.'
          : r.main.some((s) => s.kind === 'wait' && s.start < r.parseEnd)
            ? 'Пунктир в главном потоке — парсер стоит и ждёт: обычный скрипт нельзя выполнить, пока он не скачан (и пока не скачан CSS — скрипт может спросить стили), а разбирать HTML дальше нельзя, пока скрипт не выполнится.'
            : 'Парсер ни разу не остановился: отложенные скрипты выполняются после разбора по порядку документа, async — когда скачались.'}
        {!scanner && ' Без preload-сканера каждый следующий скрипт начинает грузиться только тогда, когда парсер до него дошёл, — загрузки идут лесенкой.'}
      </div>
      <div className="viz-note">
        Схема, а не запись настоящего браузера: HTML пришёл целиком сразу, загрузки не делят канал, разбор занимает {PARSE} мс.
      </div>
    </figure>
  );
}
