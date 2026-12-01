import { useMemo, useState } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import { PHASES, SCENARIOS, simulate, type Item, type LoopStep, type Where } from './nodeloop';

const WHERE_TEXT: Record<Where, string> = {
  main: 'главный скрипт',
  tick: 'очередь nextTick',
  micro: 'очередь микрозадач',
  timers: 'фаза timers',
  pending: 'фаза pending',
  poll: 'фаза poll',
  check: 'фаза check',
  close: 'фаза close',
  end: 'процесс завершается',
};

function Queue({ items, now, active, empty = 'пусто' }: { items: Item[]; now?: number; active?: string | null; empty?: string }) {
  if (!items.length) return <span className="nl-empty">{empty}</span>;
  return (
    <span className="nl-items">
      {items.map((it) => {
        const ripe = it.due !== undefined && now !== undefined && it.due <= now;
        const cls = ['nl-item', ripe ? 'nl-ripe' : '', it.later ? 'nl-later' : '', it.label === active ? 'nl-active' : ''].join(' ');
        return (
          <span key={it.id} className={cls} title={it.later ? 'выполнится на следующем витке' : undefined}>
            {it.label}
            {it.due !== undefined && <small> {it.due} мс</small>}
          </span>
        );
      })}
    </span>
  );
}

function Ring({ st }: { st: LoopStep }) {
  const queues: Record<string, Item[]> = { timers: st.timers, poll: st.poll, check: st.check };
  const active = st.where === 'timers' || st.where === 'poll' || st.where === 'check' ? st.running : null;
  return (
    <div className="nl-ring" aria-label="Фазы витка">
      {PHASES.map((p, i) => (
        <div key={p.id} className={`nl-phase nl-${p.id} ${st.where === p.id ? 'nl-here' : ''}`}>
          <div className="nl-phase-name">
            <span className="nl-num">{i + 1}</span>
            {p.id}
          </div>
          <div className="nl-phase-sub">{p.sub}</div>
          <Queue items={queues[p.id] ?? []} now={p.id === 'timers' ? st.now : undefined} active={active} empty={queues[p.id] ? 'пусто' : '—'} />
        </div>
      ))}
      <div className="nl-back" aria-hidden="true">
        ↻ после close — снова timers
      </div>
    </div>
  );
}

/** Цикл событий Node по шагам: фазы витка, nextTick и микрозадачи между колбэками, часы и вывод. */
export function NodeLoopViz({ scenario = 'basic' }: { scenario?: string }) {
  const [id, setId] = useState(scenario);
  const [ripe, setRipe] = useState<'ripe' | 'raw'>('ripe');
  const [pos, setPos] = useState(0);
  const sc = SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
  const steps = useMemo(() => simulate(sc, { ripe: ripe === 'ripe' }), [sc, ripe]);
  const k = Math.min(pos, steps.length - 1);
  const st = steps[k];
  const last = k === steps.length - 1;
  const urgentActive = st.where === 'tick' || st.where === 'micro' ? st.running : null;

  return (
    <figure className="viz mg-viz nl-viz">
      <figcaption className="viz-title">Цикл событий Node по шагам: фазы, nextTick и микрозадачи</figcaption>
      <Chips
        label="пример"
        value={sc.id}
        options={SCENARIOS.map((s) => [s.id, s.title])}
        onChange={(v) => {
          setId(v);
          setPos(0);
        }}
      />
      {sc.race && (
        <Chips
          label="к первому витку прошло"
          value={ripe}
          options={[
            ['ripe', '≥ 1 мс — таймер созрел'],
            ['raw', '< 1 мс — не созрел'],
          ]}
          onChange={(v) => {
            setRipe(v);
            setPos(0);
          }}
        />
      )}

      <div className="nl-top">
        <pre className="sp-code nl-code" aria-label="код">
          {sc.code.split('\n').map((text, i) => (
            <span key={i} className={`nl-line ${st.lines.includes(i + 1) ? 'nl-cur' : ''}`}>
              <i>{i + 1}</i>
              {text || ' '}
              {'\n'}
            </span>
          ))}
        </pre>
        <div className="nl-side">
          <div className="nl-clock">
            <span>
              виток <b>{st.tick || '—'}</b>
            </span>
            <span>
              now <b>{st.now} мс</b>
            </span>
          </div>
          <div className={`nl-run nl-run-${st.where}`}>
            <span className="cs-k">сейчас</span>
            <b>{WHERE_TEXT[st.where]}</b>
            {st.running && st.where !== 'main' && <code>{st.running}</code>}
          </div>
          <div className="nl-urgent">
            <div className="cs-k">срочные очереди — после каждого колбэка</div>
            <div className={`nl-uq ${st.where === 'tick' ? 'nl-here' : ''}`}>
              <span className="nl-uq-name">1. nextTick</span>
              <Queue items={st.ticks} active={urgentActive} />
            </div>
            <div className={`nl-uq ${st.where === 'micro' ? 'nl-here' : ''}`}>
              <span className="nl-uq-name">2. микрозадачи</span>
              <Queue items={st.micros} active={urgentActive} />
            </div>
          </div>
        </div>
      </div>

      <Ring st={st} />

      <div className="sp-out nl-out">
        <span className="cs-k">вывод</span>
        {st.out.length ? (
          st.out.map((o, i) => (
            <code key={i} className={i >= st.out.length - st.printed.length ? 'nl-new' : ''}>
              {o}
            </code>
          ))
        ) : (
          <span className="muted small">пока ничего</span>
        )}
      </div>

      <div className="sp-ctrl">
        <button type="button" className="chip" disabled={k === 0} onClick={() => setPos(k - 1)} aria-label="Шаг назад">
          ←
        </button>
        <input type="range" min={0} max={steps.length - 1} value={k} onChange={(e) => setPos(Number(e.target.value))} aria-label="Шаг" />
        <button type="button" className="chip" disabled={last} onClick={() => setPos(k + 1)} aria-label="Шаг вперёд">
          →
        </button>
        <span className="sp-phase">
          шаг {k + 1}/{steps.length}
        </span>
      </div>

      <div className="cs-verdict cs-ok" aria-live="polite">
        <div>
          <span className="cs-k">что происходит</span>
          <span>{st.note}</span>
        </div>
      </div>

      <Legend
        items={[
          ['nl-key nl-key-cur', 'выполняется сейчас'],
          ['nl-key nl-key-ripe', 'таймер созрел: срок ≤ now'],
          ['nl-key nl-key-later', 'добавлен во время своей фазы — на следующий виток'],
        ]}
      />
      <p className="mg-small">
        Схема, а не снимок: время виртуальное, как в задаче «Мини-event loop» (каждый виток +1 мс, без работы — прыжок к
        ближайшему таймеру). Порядок вывода во всех примерах сверен в тестах с настоящим Node; чтение файла на деле занимает
        несколько витков пула потоков — здесь оно заканчивается ко второму. Фазы pending и close в примерах пусты.
      </p>
    </figure>
  );
}
