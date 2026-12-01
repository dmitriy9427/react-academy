import { useMemo, useState } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import {
  PARALLEL_SPEC,
  PAY_SPEC,
  SERVICE_NAMES,
  TRACE_ID,
  criticalWalk,
  layoutTrace,
  propagate,
  type CriticalEvent,
  type PropScenario,
  type Service,
  type Span,
} from './trace';

/* ---------------- общее ---------------- */

const short = (id: string) => (id.length > 12 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id);
const pct = (v: number, scale: number) => `${(v / scale) * 100}%`;

function StepButtons({ cur, last, setCur, nextLabel }: { cur: number; last: number; setCur: (n: number) => void; nextLabel: string }) {
  return (
    <div className="term-controls">
      <button className="btn" onClick={() => setCur(Math.max(0, cur - 1))} disabled={cur === 0} aria-label="Предыдущий шаг">
        ◀
      </button>
      {cur < last ? (
        <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
          ▶ {nextLabel}
        </button>
      ) : (
        <button className="btn btn-primary" onClick={() => setCur(0)}>
          ↺ Сначала
        </button>
      )}
      <span className="term-progress" aria-live="polite">
        шаг {cur + 1} из {last + 1}
      </span>
    </div>
  );
}

/** `traceparent` по частям: версия, trace-id, parent-id, флаги */
function Header({ value, bad }: { value: string; bad?: boolean }) {
  const [v, t, p, f] = value.split('-');
  const upper = /[A-F]/.test(t);
  return (
    <code className="tw-header" aria-label={`traceparent ${value}`}>
      <span className="tw-h-ver" title="версия">{v}</span>-
      <span className={`tw-h-trace ${bad && upper ? 'tw-h-bad' : ''}`} title="trace-id: traceId всей трассы">
        {t}
      </span>
      -<span className="tw-h-parent" title="parent-id: spanId отправителя">{p}</span>-
      <span className="tw-h-flags" title="флаги: младший бит — sampled">{f}</span>
    </code>
  );
}

const HeaderLegend = () => (
  <div className="tw-hlegend">
    <span className="tw-h-ver">версия</span> · <span className="tw-h-trace">trace-id</span> · <span className="tw-h-parent">parent-id</span> ·{' '}
    <span className="tw-h-flags">флаги</span>
  </div>
);

type Mark = { from: number; to: number; current?: boolean };

/** Водопад как в Jaeger / Tempo: слева дерево span-ов, справа полосы на шкале времени */
function Waterfall({
  spans,
  scale = 100,
  selected,
  onSelect,
  marks,
  cursor,
  label,
}: {
  spans: Span[];
  scale?: number;
  selected?: string;
  onSelect?: (key: string) => void;
  marks?: Map<string, Mark[]>;
  cursor?: number;
  label: string;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const hasKids = (s: Span) => spans.some((c) => c.parentId === s.spanId);
  const hidden = (s: Span): boolean => {
    let p = spans.find((x) => x.spanId === s.parentId);
    while (p) {
      if (collapsed.has(p.key)) return true;
      p = spans.find((x) => x.spanId === p!.parentId);
    }
    return false;
  };
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((scale * i) / 4));
  return (
    <div className="tw-wf" role="table" aria-label={label}>
      <div className="tw-row tw-head" role="row">
        <span className="tw-name" role="columnheader">
          span · время, мс
        </span>
        <span className="tw-track" role="columnheader">
          {ticks.map((t, i) => (
            <span key={t} className="tw-tick" style={{ left: pct(t, scale) }} data-edge={i === 0 ? 'start' : i === 4 ? 'end' : undefined}>
              {t}
            </span>
          ))}
        </span>
      </div>
      {spans.map((s) => {
        if (hidden(s)) return null;
        const kids = hasKids(s);
        const dur = s.endTime - s.startTime;
        return (
          <div
            key={s.key + s.traceId}
            role="row"
            className={`tw-row ${selected === s.key ? 'tw-sel' : ''} ${onSelect ? 'tw-click' : ''}`}
            onClick={onSelect ? () => onSelect(s.key) : undefined}
          >
            <span className="tw-name" role="cell" style={{ paddingLeft: 4 + s.depth * 12 }}>
              {kids ? (
                <button
                  type="button"
                  className="tw-fold"
                  aria-label={collapsed.has(s.key) ? `Развернуть ${s.name}` : `Свернуть ${s.name}`}
                  aria-expanded={!collapsed.has(s.key)}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCollapsed((c) => {
                      const n = new Set(c);
                      if (n.has(s.key)) n.delete(s.key);
                      else n.add(s.key);
                      return n;
                    });
                  }}
                >
                  {collapsed.has(s.key) ? '▸' : '▾'}
                </button>
              ) : (
                <span className="tw-fold-pad" />
              )}
              <i className={`tw-dot tw-svc-${s.service}`} aria-hidden />
              {onSelect ? (
                <button type="button" className="tw-name-btn" aria-pressed={selected === s.key}>
                  {s.name}
                </button>
              ) : (
                <span>{s.name}</span>
              )}
            </span>
            <span className="tw-track" role="cell">
              {ticks.slice(1, 4).map((t) => (
                <i key={t} className="tw-grid" style={{ left: pct(t, scale) }} />
              ))}
              <span
                className={`tw-bar tw-svc-${s.service} ${marks ? 'tw-bar-dim' : ''}`}
                style={{ left: pct(s.startTime, scale), width: pct(Math.max(dur, 0.5), scale) }}
              />
              {marks?.get(s.key)?.map((m, i) =>
                m.to > m.from ? <span key={i} className={`tw-crit ${m.current ? 'tw-crit-cur' : ''}`} style={{ left: pct(m.from, scale), width: pct(m.to - m.from, scale) }} /> : null,
              )}
              {s.endTime / scale <= 0.8 ? (
                <span className="tw-dur" style={{ left: `calc(${pct(s.endTime, scale)} + 4px)` }}>
                  {dur} мс
                </span>
              ) : s.startTime / scale >= 0.15 ? (
                <span className="tw-dur tw-dur-before" style={{ right: `calc(${pct(scale - s.startTime, scale)} + 4px)` }}>
                  {dur} мс
                </span>
              ) : marks ? null : (
                <span className="tw-dur tw-dur-onbar" style={{ right: `calc(${pct(scale - s.endTime, scale)} + 4px)` }}>
                  {dur} мс
                </span>
              )}
              {cursor !== undefined && <i className="tw-cursor" style={{ left: pct(cursor, scale) }} />}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- режим «водопад»: одна трасса ---------------- */

const SVC_LEGEND: [string, string][] = (['browser', 'api', 'stock'] as Service[]).map((s) => [`tw-key tw-svc-${s}`, SERVICE_NAMES[s]]);

function SpanDetails({ span, spans }: { span: Span; spans: Span[] }) {
  const parent = spans.find((s) => s.spanId === span.parentId);
  return (
    <dl className="tw-details" aria-live="polite">
      <dt>сервис</dt>
      <dd>{SERVICE_NAMES[span.service]}</dd>
      <dt>traceId</dt>
      <dd>
        <code>{span.traceId}</code>
      </dd>
      <dt>spanId</dt>
      <dd>
        <code>{span.spanId}</code>
      </dd>
      <dt>parentId</dt>
      <dd>
        {parent ? (
          <>
            <code>{span.parentId}</code> — это <b>{parent.name}</b>
          </>
        ) : (
          <span className="tw-dim">пусто: это корень трассы</span>
        )}
      </dd>
      <dt>время</dt>
      <dd>
        {span.startTime} → {span.endTime} мс, длительность <b>{span.endTime - span.startTime} мс</b>
      </dd>
      <dt>пришёл с</dt>
      <dd>
        {span.traceparent ? (
          <>
            <Header value={span.traceparent} />
            <HeaderLegend />
          </>
        ) : span.parentId ? (
          <span className="tw-dim">без заголовка: это вызов внутри процесса api (клиент базы). База traceparent не читает — span записывает сам api.</span>
        ) : (
          <span className="tw-dim">без заголовка: трассу начал браузер, он и придумал traceId</span>
        )}
      </dd>
    </dl>
  );
}

function WaterfallMode() {
  const spans = useMemo(() => layoutTrace(PAY_SPEC, TRACE_ID), []);
  const [view, setView] = useState<'tree' | 'flat'>('tree');
  const [sel, setSel] = useState('B');
  const span = spans.find((s) => s.key === sel)!;
  const parentKey = spans.find((s) => s.spanId === span.parentId)?.key;
  return (
    <>
      <Chips
        label="Вид"
        value={view}
        onChange={setView}
        options={[
          ['tree', 'Водопад'],
          ['flat', 'Записи в хранилище'],
        ]}
      />
      {view === 'tree' ? (
        <>
          <Waterfall spans={spans} selected={sel} onSelect={setSel} label="Трасса клика «Оплатить»" />
          <Legend items={SVC_LEGEND} />
          <SpanDetails span={span} spans={spans} />
        </>
      ) : (
        <div className="viz-scroll">
          <table className="tw-records">
            <thead>
              <tr>
                <th>traceId</th>
                <th>spanId</th>
                <th>parentId</th>
                <th>name</th>
                <th>начало</th>
                <th>конец</th>
              </tr>
            </thead>
            <tbody>
              {spans.map((s) => (
                <tr key={s.key} className={s.key === sel ? 'tw-sel' : s.key === parentKey ? 'tw-parent' : ''} onClick={() => setSel(s.key)}>
                  <td>
                    <code>{short(s.traceId)}</code>
                  </td>
                  <td>
                    <code className={s.key === parentKey ? 'tw-link' : ''}>{short(s.spanId)}</code>
                  </td>
                  <td>{s.parentId ? <code className={s.key === sel ? 'tw-link' : ''}>{short(s.parentId)}</code> : <span className="tw-dim">—</span>}</td>
                  <td>
                    {s.name}
                    {s.key === parentKey && <span className="tw-dim"> ← родитель</span>}
                  </td>
                  <td>{s.startTime}</td>
                  <td>{s.endTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="viz-note">
        {view === 'tree'
          ? `Щёлкните по span-у: справа от имени — его полоса на шкале, ниже — идентификаторы. Треугольник ▾ сворачивает детей, как в Jaeger. ${
              span.key === 'C'
                ? 'stock.reserve — самая длинная полоса внутри POST /pay: 50 мс из 80.'
                : span.key === 'R'
                  ? 'Корень длится 100 мс: это всё время от клика до экрана.'
                  : ''
            }`
          : `Так трасса лежит в хранилище: плоский список записей с общим traceId, без вложенности. Выбрана строка ${span.name}${
              parentKey ? `, её parentId совпадает со spanId строки ${spans.find((s) => s.key === parentKey)!.name} (подсвечена)` : ': parentId пуст, это корень'
            }. Дерево водопада инструмент собирает по этим ссылкам.`}
      </p>
    </>
  );
}

/* ---------------- режим «распространение»: traceparent через три машины ---------------- */

const PROP_STEPS = ['Клик: браузер начинает трассу', 'Браузер → api: запрос с traceparent', 'api: extract и свой span', 'api → stock: свой spanId в заголовке', 'stock: extract и свой span', 'Хранилище: что записано'];

function propNote(scenario: PropScenario, cur: number): string {
  switch (cur) {
    case 0:
      return scenario === 'unsampled'
        ? 'Браузер придумал traceId и spanId корня и бросил «монетку» выборки: в этот раз трассу не записываем, флаг 00. Идентификаторы всё равно есть.'
        : 'Браузер придумал traceId (16 случайных байт) и spanId корня (8 байт) и решил записывать трассу: флаг 01. Решение принимается один раз, здесь.';
    case 1:
      return scenario === 'broken'
        ? 'Браузер с ошибкой: trace-id записан заглавными буквами. Формат запрещает A–F — заголовок невалиден.'
        : 'В заголовок легли traceId трассы и spanId браузера в роли parent-id: «тебя вызвал вот этот span».';
    case 2:
      return scenario === 'broken'
        ? 'parseTraceparent вернул null. api не чинит заголовок и не отвечает ошибкой, а начинает новую трассу: свой traceId, parentId пуст.'
        : 'api достал заголовок: traceId взял как есть, parentId = spanId браузера, свой spanId придумал сам.';
    case 3:
      return 'api вкладывает заголовок заново: traceId тот же, а parent-id теперь — СВОЙ spanId. Флаги передаются как пришли.';
    case 4:
      return 'stock знает только про api: его parentId — spanId api. Про браузер склад ничего не знает, и это не нужно.';
    default:
      return scenario === 'ok'
        ? 'В хранилище три записи с одним traceId — поиск по нему собирает всё дерево.'
        : scenario === 'unsampled'
          ? 'Ничего не записано: все три машины видели флаг 00. Но заголовки шли до конца — поэтому api и stock не начали свои трассы.'
          : 'Трасса порвалась на две: корень браузера один в своей, api и stock — в новой. Искать по traceId из браузера бесполезно: найдётся только клик.';
  }
}

function PropagationMode() {
  const [scenario, setScenario] = useState<PropScenario>('ok');
  const [cur, setCur] = useState(0);
  const r = useMemo(() => propagate(scenario), [scenario]);
  const last = PROP_STEPS.length - 1;
  const machines: { svc: Service; span: Span; step: number }[] = [
    { svc: 'browser', span: r.spans[0], step: 0 },
    { svc: 'api', span: r.spans[1], step: 2 },
    { svc: 'stock', span: r.spans[2], step: 4 },
  ];
  return (
    <>
      <Chips
        label="Сценарий"
        value={scenario}
        onChange={(v) => {
          setScenario(v);
          setCur(0);
        }}
        options={[
          ['ok', 'флаг 01'],
          ['unsampled', 'флаг 00'],
          ['broken', 'trace-id заглавными'],
        ]}
      />
      <StepButtons cur={cur} last={last} setCur={setCur} nextLabel={PROP_STEPS[Math.min(cur + 1, last)]} />
      <div className="tw-machines">
        {machines.map((m, i) => {
          const shown = cur >= m.step;
          const hop = i > 0 ? r.hops[i - 1] : null;
          const newTrace = shown && m.span.parentId === null && m.svc !== 'browser';
          return (
            <div key={m.svc} className={`tw-machine ${cur === m.step ? 'tw-machine-cur' : ''}`}>
              <div className="tw-machine-title">
                <i className={`tw-dot tw-svc-${m.svc}`} aria-hidden /> {SERVICE_NAMES[m.svc]}
              </div>
              {hop && cur >= m.step - 1 && (
                <div className="tw-in">
                  пришло: <Header value={hop.header} bad />
                  {cur >= m.step && (
                    <div className={hop.parsed ? 'tw-ok' : 'tw-bad'}>
                      {hop.parsed ? `разобран, sampled: ${hop.parsed.sampled}` : 'невалиден → null'}
                    </div>
                  )}
                </div>
              )}
              {shown ? (
                <dl className="tw-mini">
                  <dt>traceId</dt>
                  <dd>
                    <code className={m.span.traceId !== TRACE_ID ? 'tw-h-bad' : ''}>{short(m.span.traceId)}</code>
                    {newTrace && <span className="tw-bad"> новая!</span>}
                  </dd>
                  <dt>spanId</dt>
                  <dd>
                    <code>{short(m.span.spanId)}</code>
                  </dd>
                  <dt>parentId</dt>
                  <dd>{m.span.parentId ? <code>{short(m.span.parentId)}</code> : <span className="tw-dim">пусто</span>}</dd>
                </dl>
              ) : (
                <div className="tw-dim tw-wait">ждёт запроса</div>
              )}
            </div>
          );
        })}
      </div>
      {cur === last && (
        <div className="tw-store">
          <div className="dt-col-title">Хранилище трасс</div>
          {r.stored.length === 0 ? (
            <p className="tw-dim">пусто: трасса не записана (sampled = false)</p>
          ) : (
            r.stored.map((t) => (
              <div key={t.traceId}>
                <div className="tw-store-id">
                  traceId <code>{short(t.traceId)}</code> · {t.spans.length} {t.spans.length === 1 ? 'span' : 'span-а'}
                </div>
                <Waterfall spans={t.spans.map((s) => ({ ...s, depth: s.depth - Math.min(...t.spans.map((x) => x.depth)) }))} label={`Трасса ${t.traceId}`} />
              </div>
            ))
          )}
        </div>
      )}
      <p className="viz-note">{propNote(scenario, cur)}</p>
    </>
  );
}

/* ---------------- режим «критический путь» ---------------- */

type TraceChoice = 'pay' | 'parallel';
const LEAVES: Record<TraceChoice, string[]> = { pay: ['C', 'D'], parallel: ['A', 'B'] };
const LETTER: Record<TraceChoice, Record<string, string>> = {
  pay: { R: 'R · click Pay', B: 'B · POST /pay', C: 'C · stock.reserve', D: 'D · db.write' },
  parallel: { R: 'R', A: 'A', B: 'B' },
};

function eventText(e: CriticalEvent, spans: Span[]): string {
  const at = (k: string) => spans.find((s) => s.key === k)!;
  const span = at(e.spanKey);
  const amount = e.to - e.from;
  if (e.child) {
    const c = at(e.child);
    return `Отметка в ${span.key} = ${e.cursor}. Позже всех из детей закончился ${c.key} (${Math.min(c.endTime, e.cursor)}): ${span.key} ждал его и получает ${e.cursor} − ${e.from} = ${amount} мс. Заходим в ${c.key}.`;
  }
  const hasKids = spans.some((s) => s.parentId === span.spanId);
  return hasKids
    ? `Отметка в ${span.key} = ${e.cursor}, детей больше нет: остаток до начала ${span.key}: ${e.cursor} − ${e.from} = ${amount} мс.`
    : `У ${span.key} детей нет: он целиком на пути, ${e.cursor} − ${e.from} = ${amount} мс.`;
}

function CriticalMode() {
  const [trace, setTrace] = useState<TraceChoice>('pay');
  const [target, setTarget] = useState('C');
  const [speed, setSpeed] = useState(0);
  const spec = trace === 'pay' ? PAY_SPEC : PARALLEL_SPEC;
  const spans = useMemo(() => layoutTrace(spec, TRACE_ID, { [target]: speed }), [spec, target, speed]);
  const { events } = useMemo(() => criticalWalk(spans), [spans]);
  const [cur, setCur] = useState(events.length - 1);
  const step = Math.min(cur, events.length - 1);
  const marks = new Map<string, Mark[]>();
  const sums = new Map<string, number>();
  events.slice(0, step + 1).forEach((e, i) => {
    if (!marks.has(e.spanKey)) marks.set(e.spanKey, []);
    marks.get(e.spanKey)!.push({ from: e.from, to: e.to, current: i === step });
    sums.set(e.spanKey, (sums.get(e.spanKey) ?? 0) + e.to - e.from);
  });
  const root = spans[0];
  const leaf = spec.children!.flatMap(function all(n): typeof spec[] {
    return [n, ...(n.children ?? []).flatMap(all)];
  }).find((n) => n.key === target)!;
  const maxSpeed = (leaf.dur ?? 0) - 10;
  const total = [...sums.values()].reduce((a, b) => a + b, 0);
  const done = step === events.length - 1;
  const reset = (t: TraceChoice, tg: string) => {
    setTrace(t);
    setTarget(tg);
    setSpeed(0);
    setCur(99);
  };
  const saturated = speed > 0 && layoutTrace(spec, TRACE_ID, { [target]: speed - 5 })[0].endTime === root.endTime;
  return (
    <>
      <Chips
        label="Трасса"
        value={trace}
        onChange={(v) => reset(v, LEAVES[v][0])}
        options={[
          ['pay', 'клик «Оплатить»'],
          ['parallel', 'параллельные A и B'],
        ]}
      />
      <div className="lt-sliders">
        <Chips label="Ускорить" value={target} onChange={(v) => reset(trace, v)} options={LEAVES[trace].map((k) => [k, LETTER[trace][k]] as [string, string])} />
        <label>
          на <b>{speed} мс</b>
          <input
            type="range"
            min={0}
            max={maxSpeed}
            step={5}
            value={speed}
            onChange={(e) => {
              setSpeed(Number(e.target.value));
              setCur(99);
            }}
          />
        </label>
      </div>
      <StepButtons cur={step} last={events.length - 1} setCur={setCur} nextLabel="Следующий шаг обхода" />
      <Waterfall spans={spans.map((s) => ({ ...s, name: LETTER[trace][s.key] }))} marks={marks} cursor={events[step].cursor} label="Критический путь трассы" />
      <Legend
        items={[
          ['tw-key tw-key-bar', 'span'],
          ['tw-key tw-key-crit', 'время на критическом пути'],
          ['tw-key tw-key-cur', 'записано этим шагом'],
          ['tw-key tw-key-cursor', 'отметка'],
        ]}
      />
      <p className="viz-note">{eventText(events[step], spans)}</p>
      <table className="tw-sum">
        <tbody>
          {spans.map((s) => (
            <tr key={s.key} className={(sums.get(s.key) ?? 0) > 0 ? '' : 'tw-dim'}>
              <td>{LETTER[trace][s.key]}</td>
              <td>{sums.get(s.key) ?? 0} мс</td>
            </tr>
          ))}
          <tr className="tw-total">
            <td>сумма {done ? '= длительность корня' : 'пока'}</td>
            <td>
              {total} мс{done && ` = ${root.endTime - root.startTime} мс`}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="viz-note">
        {speed === 0
          ? `Корень длится ${root.endTime} мс. Двигайте ползунок «Ускорить» и смотрите, меняется ли длительность корня.`
          : root.endTime < 100
            ? `${target} ускорен на ${speed} мс — корень теперь ${root.endTime} мс вместо 100: ${target} лежит на критическом пути.${
                saturated ? ` Но дальше ускорять ${target} бесполезно: корень упёрся в ${trace === 'parallel' ? 'B' : 'другой span'}, путь теперь держит он.` : ''
              }`
            : `${target} ускорен на ${speed} мс, а корень по-прежнему ${root.endTime} мс: ${target} не на критическом пути, родитель всё равно ждёт ${
                trace === 'parallel' ? 'A' : 'другого'
              }.`}
      </p>
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type TraceWaterfallMode = 'waterfall' | 'propagation' | 'critical';

const TITLES: Record<TraceWaterfallMode, string> = {
  waterfall: 'Трасса в инструменте трассировки: водопад span-ов',
  propagation: 'traceparent по трём машинам: как трасса остаётся одной',
  critical: 'Критический путь: обход с конца и что даёт ускорение',
};

export function TraceWaterfallViz({ mode, title }: { mode: TraceWaterfallMode; title?: string }) {
  return (
    <figure className="viz mg-viz tw-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'waterfall' && <WaterfallMode />}
      {mode === 'propagation' && <PropagationMode />}
      {mode === 'critical' && <CriticalMode />}
      <p className="mg-small">Схема на данных урока, а не снимок экрана: Jaeger, Grafana Tempo и другие показывают трассу так же — полосы на шкале времени, дерево по parentId.</p>
    </figure>
  );
}
