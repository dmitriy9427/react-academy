import { useId, useRef, useState, type KeyboardEvent } from 'react';

type Mode = 'tab' | 'roving' | 'active';

const ITEMS = ['Жирный', 'Курсив', 'Подчёркнутый', 'Зачёркнутый', 'Код'];

const MODES: { id: Mode; label: string }[] = [
  { id: 'tab', label: 'все в порядке Tab' },
  { id: 'roving', label: 'roving tabindex' },
  { id: 'active', label: 'aria-activedescendant' },
];

const NOTES: Record<Mode, string> = {
  tab: 'Каждая кнопка — отдельная остановка Tab. В тулбаре на 5 кнопок это терпимо, в сетке 7×5 (календарь) или списке из 200 писем — пытка: чтобы пройти мимо виджета, нужно нажать Tab 35 или 200 раз. Стрелки не работают.',
  roving:
    'У виджета ровно одна остановка Tab: tabindex="0" у активного элемента, -1 у остальных. Стрелки переносят и фокус, и этот «0». Уйди Tab и вернись Shift+Tab — фокус попадёт на последнюю активную кнопку: виджет её помнит.',
  active:
    'Фокус всё время на контейнере (tabindex="0"), а «текущий» элемент объявляется через aria-activedescendant="id". Стрелки меняют только этот id. Так устроены combobox и listbox с полем ввода: фокус должен остаться в поле, иначе туда не напечатать.',
};

/** Живой тулбар: обычный порядок Tab против roving tabindex и aria-activedescendant. */
export function RovingTabindex() {
  const [mode, setMode] = useState<Mode>('roving');
  const [active, setActive] = useState(0);
  const [pressed, setPressed] = useState<boolean[]>(() => ITEMS.map(() => false));
  const [focused, setFocused] = useState<string>('—');
  const [log, setLog] = useState<string[]>([]);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const base = useId();
  const itemId = (i: number) => `${base}-item-${i}`;

  const note = (s: string) => setLog((l) => [...l, s].slice(-4));

  const toggle = (i: number) => {
    setPressed((p) => p.map((x, j) => (j === i ? !x : x)));
    note(`${ITEMS[i]}: aria-pressed → ${!pressed[i]}`);
  };

  const move = (next: number, key: string) => {
    setActive(next);
    if (mode === 'roving') refs.current[next]?.focus();
    note(`${key} → ${ITEMS[next]}${mode === 'active' ? ' (фокус остался на контейнере)' : ''}`);
  };

  function onKeyDown(e: KeyboardEvent) {
    const n = ITEMS.length;
    if (mode === 'tab') {
      if (e.key.startsWith('Arrow')) note(`${e.key}: обработчика нет — ничего не происходит`);
      return;
    }
    const map: Record<string, number> = {
      ArrowRight: (active + 1) % n,
      ArrowDown: (active + 1) % n,
      ArrowLeft: (active - 1 + n) % n,
      ArrowUp: (active - 1 + n) % n,
      Home: 0,
      End: n - 1,
    };
    if (e.key in map) {
      e.preventDefault();
      move(map[e.key], e.key);
    } else if (mode === 'active' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      toggle(active);
    }
  }

  const tabStops = mode === 'tab' ? ITEMS.length : 1;

  const describe = (el: EventTarget | null) => {
    if (!(el instanceof HTMLElement)) return '—';
    return el.dataset.rtLabel ?? el.textContent ?? '—';
  };

  return (
    <figure
      className="viz rti"
      onFocus={(e) => setFocused(describe(e.target))}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused('— (вне примера)');
      }}
    >
      <figcaption className="viz-title">Клавиатура в составном виджете</figcaption>
      <div className="viz-controls rti-modes" role="group" aria-label="Способ навигации">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`chip ${m.id === mode ? 'active' : ''}`}
            aria-pressed={m.id === mode}
            onClick={() => {
              setMode(m.id);
              setLog([]);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      <p className="muted small rti-hint">
        Кликни «До тулбара», затем нажимай Tab, стрелки ← →, Home, End, Space. Следи за значениями tabindex.
      </p>

      <div className="rti-stage">
        <button type="button" className="btn" data-rt-label="кнопка «До тулбара»">
          До тулбара
        </button>

        {mode === 'active' ? (
          <div
            role="toolbar"
            aria-label="Форматирование"
            tabIndex={0}
            aria-activedescendant={itemId(active)}
            className="rti-bar rti-container"
            data-rt-label="контейнер toolbar"
            onKeyDown={onKeyDown}
          >
            {ITEMS.map((label, i) => (
              <span
                key={label}
                id={itemId(i)}
                role="button"
                aria-pressed={pressed[i]}
                className={`rti-item ${i === active ? 'current' : ''} ${pressed[i] ? 'pressed' : ''}`}
                onClick={() => {
                  setActive(i);
                  toggle(i);
                }}
              >
                <span className="rti-label">{label}</span>
                <code className="rti-ti">нет tabindex</code>
                {i === active && <span className="rti-mark">activedescendant</span>}
              </span>
            ))}
          </div>
        ) : (
          <div role="toolbar" aria-label="Форматирование" className="rti-bar" onKeyDown={onKeyDown}>
            {ITEMS.map((label, i) => {
              const ti = mode === 'tab' ? 0 : i === active ? 0 : -1;
              return (
                <button
                  key={label}
                  type="button"
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  tabIndex={ti}
                  aria-pressed={pressed[i]}
                  data-rt-label={`кнопка «${label}»`}
                  className={`rti-item ${pressed[i] ? 'pressed' : ''} ${mode === 'roving' && i === active ? 'current' : ''}`}
                  onFocus={() => mode === 'roving' && setActive(i)}
                  onClick={() => toggle(i)}
                >
                  <span className="rti-label">{label}</span>
                  <code className={`rti-ti ${ti === 0 ? 'zero' : ''}`}>tabindex={ti}</code>
                </button>
              );
            })}
          </div>
        )}

        <button type="button" className="btn" data-rt-label="кнопка «После тулбара»">
          После тулбара
        </button>
      </div>

      <div className="rti-status">
        <div>
          <span className="ma-h">document.activeElement</span>
          <code className="rti-focus">{focused}</code>
        </div>
        <div>
          <span className="ma-h">остановок Tab внутри</span>
          <code className={tabStops > 1 ? 'rti-bad' : 'rti-good'}>{tabStops}</code>
        </div>
      </div>
      <div className="cm-log" aria-live="off">
        {log.length === 0 ? <span className="muted">Здесь появятся нажатия клавиш.</span> : log.map((l, i) => <div key={i}>{l}</div>)}
      </div>
      <div className="viz-note">{NOTES[mode]}</div>
    </figure>
  );
}
