import { useMemo, useState, type PointerEvent } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import {
  LAB_INCIDENT,
  MINUTES,
  RULE,
  budgetCounts,
  budgetSpent,
  daysToExhaust,
  eventLine,
  humanDays,
  incidentBurn,
  remainingAt,
  simulate,
  type Incident,
  type RuleKind,
} from './burnrate';

/* ---------------- общее ---------------- */

const W = 640;
const H = 250;
const PAD = { l: 40, r: 12, t: 26, b: 28 };
const PW = W - PAD.l - PAD.r;
const PH = H - PAD.t - PAD.b;
const ru = (x: number, digits = 1) => x.toFixed(digits).replace('.', ',');
const num = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');
const pctText = (x: number) => `${ru(x * 100, x * 100 < 10 ? 2 : 1)} %`;

/** Минута / день под курсором: из координаты мыши в единицы оси X */
function pointerToX(e: PointerEvent<SVGSVGElement>, max: number) {
  const r = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  return Math.max(0, Math.min(max, ((x - PAD.l) / PW) * max));
}

/* ---------------- режим «два окна» ---------------- */

type Scenario = 'lab' | 'spike' | 'leak' | 'custom';
const SCENARIOS: Record<Exclude<Scenario, 'custom'>, Incident> = {
  lab: LAB_INCIDENT,
  spike: { start: 100, minutes: 3, rate: 0.1 },
  leak: { start: 100, minutes: 300, rate: 0.005 },
};
const RULE_TEXT: Record<RuleKind, string> = {
  both: 'оба окна ≥ 14,4',
  long: 'только 1 ч ≥ 14,4',
  short: 'только 5 мин ≥ 14,4',
};

function windowsNote(inc: Incident, kind: RuleKind, events: { minute: number; kind: string }[]) {
  const end = inc.start + inc.minutes;
  const page = events.find((e) => e.kind === 'PAGE');
  const off = events.find((e) => e.kind === 'отбой');
  const burn = incidentBurn(inc);
  const spent = `За инцидент сгорело ${pctText(budgetSpent(inc))} месячного бюджета (скорость ${num(burn)} × ${inc.minutes} мин / 43 200 мин).`;
  if (!page) {
    if (burn < RULE.burn) return `Скорость ${num(burn)} ниже порога 14,4 — это правило молчит. ${spent} Медленные утечки ловят правила с длинными окнами (6 ч и 3 дня).`;
    return `Правило промолчало: часовое окно не дошло до 14,4 — всплеск ${inc.minutes} мин слишком короткий, чтобы будить человека. ${spent}`;
  }
  const delay = page.minute - inc.start;
  const parts = [`Страница — в минуту ${page.minute}, ${delay ? `через ${delay} мин после начала ошибок` : 'в первую же минуту ошибок'}.`];
  if (off && end < MINUTES) {
    const lag = off.minute - (end - 1);
    parts.push(`Отбой — в минуту ${off.minute}, через ${lag} мин после починки (последняя минута с ошибками — ${end - 1}-я).`);
    if (kind === 'long') parts.push('Всё это время сервис уже здоров, а дежурного продолжают дёргать: в часовом окне ещё лежат старые ошибки.');
    if (kind === 'both') parts.push('Отбой быстрый благодаря короткому окну: оно «забывает» ошибки за 5 минут.');
  }
  if (kind === 'short' && inc.minutes <= 5) parts.push('Звонок на всплеск, который прошёл сам через пару минут: дежурного разбудили зря.');
  parts.push(spent);
  return parts.join(' ');
}

function WindowsMode() {
  const [scenario, setScenario] = useState<Scenario>('lab');
  const [inc, setInc] = useState<Incident>(LAB_INCIDENT);
  const [kind, setKind] = useState<RuleKind>('both');
  const [cursor, setCursor] = useState(143);
  const { points, events } = useMemo(() => simulate(inc, kind), [inc, kind]);
  const peak = Math.max(...points.map((p) => Math.max(p.long, p.short)));
  const ymax = peak <= 27 ? 30 : peak <= 54 ? 60 : 120;
  const x = (m: number) => PAD.l + (m / MINUTES) * PW;
  const y = (v: number) => PAD.t + PH - (Math.min(v, ymax) / ymax) * PH;
  const path = (key: 'long' | 'short') => points.map((p, i) => `${i ? 'L' : 'M'}${x(p.minute + 0.5).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
  const firingRuns: [number, number][] = [];
  for (const p of points) {
    if (!p.firing) continue;
    const last = firingRuns[firingRuns.length - 1];
    if (last && last[1] === p.minute) last[1] = p.minute + 1;
    else firingRuns.push([p.minute, p.minute + 1]);
  }
  const cur = points[Math.min(cursor, MINUTES - 1)];
  const yticks = [0, ymax / 3, (2 * ymax) / 3, ymax];
  const pick = (s: Scenario) => {
    setScenario(s);
    if (s !== 'custom') setInc(SCENARIOS[s]);
  };
  const change = (patch: Partial<Incident>) => {
    setScenario('custom');
    setInc((v) => ({ ...v, ...patch, start: 100, minutes: Math.min(patch.minutes ?? v.minutes, MINUTES - 100) }));
  };
  const okL = cur.long >= RULE.burn;
  const okS = cur.short >= RULE.burn;

  return (
    <>
      <Chips
        label="Сценарий"
        value={scenario}
        onChange={pick}
        options={[
          ['lab', 'лаба: час 2 %'],
          ['spike', 'всплеск 3 мин 10 %'],
          ['leak', 'утечка 0,5 %'],
          ['custom', 'свой'],
        ]}
      />
      <Chips
        label="Правило"
        value={kind}
        onChange={setKind}
        options={[
          ['both', '1 ч И 5 мин'],
          ['long', 'только 1 ч'],
          ['short', 'только 5 мин'],
        ]}
      />
      <div className="lt-sliders">
        <label>
          ошибок <b>{ru(inc.rate * 100)} %</b>
          <input type="range" min={0.5} max={10} step={0.5} value={inc.rate * 100} onChange={(e) => change({ rate: Number(e.target.value) / 100 })} aria-label="Доля ошибок, %" />
        </label>
        <label>
          длится <b>{inc.minutes} мин</b>
          <input type="range" min={1} max={300} step={1} value={inc.minutes} onChange={(e) => change({ minutes: Number(e.target.value) })} aria-label="Длительность инцидента, минут" />
        </label>
      </div>
      <svg
        className="br-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`График скорости сжигания за 1 час и за 5 минут, порог 14,4, правило: ${RULE_TEXT[kind]}`}
        onPointerMove={(e) => setCursor(Math.floor(pointerToX(e, MINUTES - 1)))}
        onPointerDown={(e) => setCursor(Math.floor(pointerToX(e, MINUTES - 1)))}
      >
        <rect className="br-incident" x={x(inc.start)} y={PAD.t} width={x(Math.min(MINUTES, inc.start + inc.minutes)) - x(inc.start)} height={PH} />
        {yticks.map((t) => (
          <g key={t}>
            <line className="br-grid" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text className="br-tick" x={PAD.l - 6} y={y(t) + 4} textAnchor="end">
              {Math.round(t)}
            </text>
          </g>
        ))}
        {[0, 100, 200, 300, 400].map((m) => (
          <text key={m} className="br-tick" x={x(m)} y={H - 10} textAnchor={m === 0 ? 'start' : m === 400 ? 'end' : 'middle'}>
            {m}
          </text>
        ))}
        <text className="br-tick" x={W - PAD.r} y={H - 0} textAnchor="end">
          минута
        </text>
        {firingRuns.map(([a, b]) => (
          <g key={a}>
            <rect className="br-fire" x={x(a)} y={PAD.t - 18} width={Math.max(2, x(b) - x(a))} height={12} rx={3} />
          </g>
        ))}
        <line className="br-thr" x1={PAD.l} x2={W - PAD.r} y1={y(RULE.burn)} y2={y(RULE.burn)} />
        <text className="br-thr-label" x={W - PAD.r - 2} y={y(RULE.burn) - 4} textAnchor="end">
          порог 14,4
        </text>
        <path className={`br-line br-long ${kind === 'short' ? 'br-off' : ''}`} d={path('long')} />
        <path className={`br-line br-short ${kind === 'long' ? 'br-off' : ''}`} d={path('short')} />
        {peak > ymax && (
          <text className="br-tick" x={x(inc.start) + 4} y={PAD.t + 12}>
            ↑ до {Math.round(peak)}
          </text>
        )}
        {events.map((e) => (
          <g key={e.minute + e.kind} className={e.kind === 'PAGE' ? 'br-ev-page' : 'br-ev-off'}>
            <line x1={x(e.minute)} x2={x(e.minute)} y1={PAD.t - 6} y2={PAD.t + PH} />
            <text x={x(e.minute) + (e.kind === 'PAGE' ? -4 : 4)} y={PAD.t + PH - 6} textAnchor={e.kind === 'PAGE' ? 'end' : 'start'}>
              {e.kind === 'PAGE' ? 'страница' : 'отбой'} {e.minute}
            </text>
          </g>
        ))}
        <line className="br-cursor" x1={x(cur.minute + 0.5)} x2={x(cur.minute + 0.5)} y1={PAD.t} y2={PAD.t + PH} />
        {kind !== 'short' && <circle className="br-dot br-long" cx={x(cur.minute + 0.5)} cy={y(cur.long)} r={4} />}
        {kind !== 'long' && <circle className="br-dot br-short" cx={x(cur.minute + 0.5)} cy={y(cur.short)} r={4} />}
      </svg>
      <Legend
        items={[
          ['br-key br-key-long', 'скорость за 1 ч'],
          ['br-key br-key-short', 'скорость за 5 мин'],
          ['br-key br-key-thr', 'порог 14,4'],
          ['br-key br-key-inc', 'идут ошибки'],
          ['br-key br-key-fire', 'страница горит'],
        ]}
      />
      <label className="br-cursor-ctl">
        минута <b>{cur.minute}</b>
        <input type="range" min={0} max={MINUTES - 1} value={cur.minute} onChange={(e) => setCursor(Number(e.target.value))} aria-label="Минута под курсором" />
      </label>
      <p className="viz-note br-readout" aria-live="polite">
        Минута {cur.minute}: за 1 ч — <b className={okL ? 'br-hot' : ''}>{ru(cur.long)}</b>, за 5 мин — <b className={okS ? 'br-hot' : ''}>{ru(cur.short)}</b>.{' '}
        {kind === 'both' && (okL && okS ? 'Оба ≥ 14,4 — страница горит.' : okL || okS ? `Выше порога только ${okL ? 'часовое' : 'пятиминутное'} окно — правило молчит.` : 'Оба ниже порога — тихо.')}
        {kind === 'long' && (okL ? 'Часовое ≥ 14,4 — страница горит.' : 'Часовое ниже порога — тихо.')}
        {kind === 'short' && (okS ? 'Пятиминутное ≥ 14,4 — страница горит.' : 'Пятиминутное ниже порога — тихо.')}
      </p>
      <pre className="br-log" aria-label="Вывод симуляции, как у sim.mjs">
        <span className="br-prompt">$ node sim.mjs</span>
        {'\n'}
        {events.length ? events.map(eventLine).join('\n') : '(ничего: правило ни разу не сработало)'}
      </pre>
      <p className="viz-note">{windowsNote(inc, kind, events)}</p>
    </>
  );
}

/* ---------------- режим «бюджет за 30 дней» ---------------- */

const SPEEDS = ['1', '2', '5', '10', '14.4', '100'] as const;
type Speed = (typeof SPEEDS)[number];

function BudgetMode() {
  const [speedKey, setSpeedKey] = useState<Speed>('5');
  const speed = Number(speedKey);
  const [day, setDay] = useState(3);
  const end = daysToExhaust(speed);
  const x = (d: number) => PAD.l + (d / 30) * PW;
  const y = (v: number) => PAD.t + PH - Math.max(0, Math.min(1, v)) * PH;
  const rem = remainingAt(speed, day);
  const { bad } = budgetCounts(speed, day);
  const badClamped = Math.min(bad, 43200);
  return (
    <>
      <Chips label="Скорость сжигания" value={speedKey} onChange={setSpeedKey} options={SPEEDS.map((s) => [s, s.replace('.', ',')] as [Speed, string])} />
      <svg
        className="br-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Остаток бюджета ошибок за 30 дней при скорости ${speedKey}: кончится через ${humanDays(end)}`}
        onPointerMove={(e) => setDay(Math.round(pointerToX(e, 30) * 10) / 10)}
        onPointerDown={(e) => setDay(Math.round(pointerToX(e, 30) * 10) / 10)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line className="br-grid" x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} />
            <text className="br-tick" x={PAD.l - 6} y={y(t) + 4} textAnchor="end">
              {t * 100}%
            </text>
          </g>
        ))}
        {[0, 5, 10, 15, 20, 25, 30].map((d) => (
          <text key={d} className="br-tick" x={x(d)} y={H - 10} textAnchor={d === 0 ? 'start' : d === 30 ? 'end' : 'middle'}>
            {d}
          </text>
        ))}
        <text className="br-tick" x={W - PAD.r} y={H} textAnchor="end">
          день
        </text>
        <path className="br-line br-norm" d={`M${x(0)},${y(1)}L${x(30)},${y(0)}`} />
        <text className="br-thr-label" x={x(30) - 4} y={y(0) - 6} textAnchor="end">
          скорость 1: ровно к 30-му дню
        </text>
        <path className="br-line br-long" d={`M${x(0)},${y(1)}L${x(Math.min(30, end))},${y(remainingAt(speed, Math.min(30, end)))}${end < 30 ? `L${x(30)},${y(0)}` : ''}`} />
        {end < 30 && (
          <g className="br-ev-page">
            <line x1={x(end)} x2={x(end)} y1={PAD.t} y2={PAD.t + PH} />
            <text x={x(end) + 4} y={PAD.t + 14}>
              бюджет кончился: {humanDays(end)}
            </text>
          </g>
        )}
        <line className="br-cursor" x1={x(day)} x2={x(day)} y1={PAD.t} y2={PAD.t + PH} />
        <circle className="br-dot br-long" cx={x(day)} cy={y(rem)} r={4} />
      </svg>
      <Legend
        items={[
          ['br-key br-key-long', `остаток при скорости ${speedKey.replace('.', ',')}`],
          ['br-key br-key-norm', 'скорость 1 — по плану'],
        ]}
      />
      <label className="br-cursor-ctl">
        день <b>{ru(day)}</b>
        <input type="range" min={0} max={30} step={0.1} value={day} onChange={(e) => setDay(Number(e.target.value))} aria-label="День под курсором" />
      </label>
      <p className="viz-note br-readout" aria-live="polite">
        Цель 99,9 %, 1000 запросов в минуту: за 30 дней можно ошибиться 43 200 раз. При скорости {speedKey.replace('.', ',')} доля ошибок{' '}
        {String(Math.round(speed * 10) / 100).replace('.', ',')} %, к дню {ru(day)} плохих запросов — {badClamped.toLocaleString('ru-RU')}
        {bad > 43200 ? ' (и дальше сверх бюджета)' : ''}, осталось <b className={rem <= 0 ? 'br-hot' : ''}>{rem <= 0 ? '0 — цель нарушена' : `${ru(rem * 100)} %`}</b>.
        Бюджет закончится через <b>{humanDays(end)}</b> = 30 / {speedKey.replace('.', ',')}.
      </p>
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type BurnRateMode = 'windows' | 'budget';

const TITLES: Record<BurnRateMode, string> = {
  windows: 'Два окна на симуляции лабы: когда приходит страница и когда отбой',
  budget: 'Бюджет ошибок за 30 дней: как быстро он кончается при разной скорости',
};

export function BurnRateViz({ mode, title }: { mode: BurnRateMode; title?: string }) {
  return (
    <figure className="viz mg-viz br-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'windows' && <WindowsMode />}
      {mode === 'budget' && <BudgetMode />}
      <p className="mg-small">
        {mode === 'windows'
          ? 'Схема, а не снимок экрана: графики считает та же формула, что sim.mjs в лабе (цель 99,9 %, 1000 запросов в минуту). В Grafana такой график строят по правилам Prometheus с теми же окнами 1 ч и 5 мин.'
          : 'Схема на числах урока: остаток = 1 − скорость × дни / 30.'}
      </p>
    </figure>
  );
}
