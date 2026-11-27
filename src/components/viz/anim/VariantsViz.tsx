import { useEffect, useRef, useState } from 'react';
import {
  DELAY_CHILDREN,
  DURATION,
  KEYS,
  MODE_PROP,
  MODES,
  STAGGER,
  delayOf,
  follows,
  itemsAt,
  slot,
  type ChildMode,
  type ItemState,
  type MenuEvent,
} from './variants';

// Варианты: меню → пункты A, B, C. У B переключается проп — видно, где путь метки обрывается и как сдвигается очередь.
// Модель variants.ts сверена с настоящим Motion 14.10.1 (variants.test.ts).
const SPAN = 1; // ширина шкалы задержек, с
const TICKS = Array.from({ length: 11 }, (_, i) => i / 10);
const NAMES: Record<string, string> = { A: 'Каталог', B: 'Доставка', C: 'Оплата' };

const MODE_LABEL: Record<ChildMode, string> = {
  variants: 'только variants',
  animateLabel: 'animate="open"',
  initialLabel: 'initial="closed"',
  animateObject: 'animate={{…}}',
  inheritFalse: 'inherit={false}',
};

const MODE_NOTE: Record<ChildMode, string> = {
  variants:
    'Только variants: B записан к меню и получает номер 1. Метку «open» родитель раздаёт всем трём: A, B, C стартуют на 0.2 / 0.3 / 0.4 с.',
  animateLabel:
    'Строка в animate — B управляет собой сам: проехал сразу при монтировании, меню его не ведёт (при «Закрыть» он остаётся) и номера не занимает: C стартует на 0.3 с, а не на 0.4.',
  initialLabel:
    'Только initial="closed" — самая коварная строка: B самостоятельный, а своего animate у него нет. Он навсегда прозрачный, меню до него не достаёт. C стартует на 0.3 с.',
  animateObject:
    'Объект в animate — не метка: B по-прежнему в очереди (0.3 с), а rotate: 5 из объекта применился сам по себе. Свойства, которые есть и в объекте, и в варианте, метка меню перебьёт.',
  inheritFalse:
    'inherit={false} — явный отказ: B не записан. Своих меток нет, поэтому у него нет ни одного значения из вариантов — виден с первого кадра и не двигается. Обычно inherit={false} пишут вместе со своими initial и animate. C — 0.3 с.',
};

function status(i: ItemState, mode: ChildMode, sinceEvent: number, lastOpen: boolean | null): string {
  if (i.phase === 'bare') return 'не записан · значений вариантов нет';
  if (i.phase === 'alone') return mode === 'initialLabel' ? 'не записан · застыл в closed' : 'не записан · сам в open';
  const op = `opacity ${i.opacity.toFixed(2)}`;
  if (i.phase === 'wait') {
    const d = delayOf(i.key, mode, lastOpen ?? true) ?? 0;
    return `ждёт · старт через ${Math.max(0, d - sinceEvent).toFixed(2)} с`;
  }
  if (i.phase === 'run') return `едет · ${op}`;
  return `${i.phase} · ${op}`;
}

export function VariantsViz() {
  const [mode, setMode] = useState<ChildMode>('variants');
  const [slow, setSlow] = useState(false);
  const [events, setEvents] = useState<MenuEvent[]>([]);
  const [now, setNow] = useState(0);
  const clock = useRef(0);
  const mount = useRef(0); // момент монтирования пунктов (смена режима = новый key у B)
  const raf = useRef(0);
  const last = useRef(0);
  const until = useRef(0);
  const speed = useRef(1);
  speed.current = slow ? 0.25 : 1;

  useEffect(() => {
    wake();
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Часы идут, пока что-то движется, потом замирают.
  const wake = () => {
    until.current = clock.current + SPAN + 0.3;
    if (raf.current) return;
    last.current = performance.now();
    const loop = (ts: number) => {
      clock.current += (Math.max(0, ts - last.current) / 1000) * speed.current;
      last.current = ts;
      setNow(clock.current);
      raf.current = clock.current < until.current ? requestAnimationFrame(loop) : 0;
    };
    raf.current = requestAnimationFrame(loop);
  };

  const t = now - mount.current;
  const lastEvent = events.at(-1) ?? null;
  const open = lastEvent?.open ?? false;
  const items = itemsAt(mode, events, t);
  const since = lastEvent ? t - lastEvent.t : 0;

  const toggle = () => {
    setEvents((ev) => [...ev, { t: clock.current - mount.current, open: !open }]);
    wake();
  };
  const pickMode = (m: ChildMode) => {
    setMode(m);
    mount.current = clock.current;
    setEvents([]);
    setNow(clock.current);
    wake();
  };

  // Шкала: расписание последней метки (до первого нажатия — план для «open»).
  const planOpen = lastEvent ? lastEvent.open : true;
  const pulse = lastEvent !== null && since < 0.6; // метка только что прошла по дереву
  const pct = (s: number) => `${(s / SPAN) * 100}%`;

  return (
    <figure className="viz vv">
      <figcaption className="viz-title">
        Путь метки по дереву вариантов и очередь детей
      </figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Что написано у пункта B">
          {MODES.map((m) => (
            <button key={m} className={`btn btn-ghost ${mode === m ? 'active' : ''}`} onClick={() => pickMode(m)}>
              <code>{MODE_LABEL[m]}</code>
            </button>
          ))}
        </div>
      </div>
      <div className="fv-top">
        <button className="btn btn-primary" onClick={toggle}>
          {open ? 'Закрыть меню' : 'Открыть меню'}
        </button>
        <label className="fv-check">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> замедлить в 4 раза
        </label>
      </div>

      <pre className="vv-code">
        <span>{`const list = { open: { transition: { delayChildren: ${DELAY_CHILDREN}, staggerChildren: ${STAGGER} } } };`}</span>
        {'\n'}
        <span className={pulse ? 'vv-hot' : ''}>{`<motion.ul variants={list} initial="closed" animate="${open ? 'open' : 'closed'}">`}</span>
        {KEYS.map((k) => (
          <span key={k}>
            {'\n  '}
            <span className={k === 'B' && mode !== 'variants' ? 'vv-prop' : ''}>
              {`<motion.li variants={item}${k === 'B' ? MODE_PROP[mode] : ''} />`}
            </span>
            <span className="vv-com">{`  // ${k}`}</span>
          </span>
        ))}
        {'\n</motion.ul>'}
      </pre>

      <div className="vv-tree">
        <div className={`vv-parent ${pulse ? 'vv-hot' : ''}`}>
          <b>motion.ul</b> · метка <code>{lastEvent ? (open ? 'open' : 'closed') : 'closed'}</code>
        </div>
        <div className="vv-kids" role="list">
          {items.map((i) => {
            const on = follows(i.key, mode);
            const n = slot(i.key, mode);
            return (
              <div role="listitem" key={i.key} className={`vv-row ${on ? 'vv-on' : 'vv-off'} ${on && pulse ? 'vv-hot' : ''}`}>
                <span className="vv-edge" aria-hidden="true">
                  {!on && <span className="vv-cut">✕</span>}
                </span>
                <span className="vv-slot">
                  <span
                    className={`vv-item ${i.phase === 'bare' ? 'vv-bare' : ''}`}
                    style={{ opacity: i.opacity, transform: `translateX(${i.x}px) rotate(${i.rotate}deg)` }}
                  >
                    {i.key} · {NAMES[i.key]}
                  </span>
                </span>
                <span className="vv-status">
                  <small>{n === null ? 'без номера' : `№${n}`}</small> {status(i, mode, since, lastEvent?.open ?? null)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="vv-timeline" aria-label={`Расписание метки ${planOpen ? 'open' : 'closed'}`}>
        <div className="vv-thead">
          Расписание метки <code>{planOpen ? 'open' : 'closed'}</code>
          {lastEvent ? ' — от нажатия' : ' (план до первого нажатия)'}
        </div>
        {KEYS.map((k) => {
          const d = delayOf(k, mode, planOpen);
          return (
            <div key={k} className="vv-lane">
              <span className="vv-lk">{k}</span>
              <span className="vv-track">
                {d === null ? (
                  <span className="vv-none">метка не приходит</span>
                ) : (
                  <>
                    {d > 0 && <span className="vv-wait" style={{ left: 0, width: pct(d) }} />}
                    <span className="vv-run" style={{ left: pct(d), width: pct(DURATION) }} />
                    <span className="vv-d" style={{ left: pct(d + DURATION) }}>
                      {d.toFixed(1)} с
                    </span>
                  </>
                )}
                {lastEvent && since <= SPAN && <span className="vv-now" style={{ left: pct(since) }} />}
              </span>
            </div>
          );
        })}
        <div className="vv-lane vv-axis">
          <span className="vv-lk" />
          <span className="vv-track">
            {TICKS.map((s, i) => (
              <span key={s} className="vv-tick" style={{ left: pct(s) }}>
                {i % 2 === 0 ? s.toFixed(1) : ''}
              </span>
            ))}
          </span>
        </div>
        <div className="pv-legend">
          <span>
            <i className="pv-sw vv-sw-wait" /> ждёт: delayChildren + №·{STAGGER}
          </span>
          <span>
            <i className="pv-sw vv-sw-run" /> едет {DURATION} с
          </span>
          <span>у closed расписания нет — все сразу</span>
        </div>
      </div>
      <div className="viz-note">{MODE_NOTE[mode]}</div>
    </figure>
  );
}
