import { useEffect, useRef, useState } from 'react';

const EVENTS = [
  'pointerover', 'pointerenter', 'mouseover', 'pointermove', 'mousemove', 'pointerdown', 'mousedown', 'focus', 'focusin',
  'pointerup', 'mouseup', 'click', 'keydown', 'keypress', 'beforeinput', 'input', 'keyup', 'change', 'select', 'blur', 'focusout',
];

const GROUP: Record<string, string> = {
  pointerover: 'ptr', pointerenter: 'ptr', pointermove: 'ptr', pointerdown: 'ptr', pointerup: 'ptr',
  mouseover: 'mouse', mousemove: 'mouse', mousedown: 'mouse', mouseup: 'mouse', click: 'mouse',
  focus: 'focus', focusin: 'focus', blur: 'focus', focusout: 'focus',
  keydown: 'key', keypress: 'key', keyup: 'key', beforeinput: 'input', input: 'input', change: 'input', select: 'input',
};

type Lib = {
  fireEvent: typeof import('@testing-library/dom').fireEvent;
  userEvent: typeof import('@testing-library/user-event').default;
};

/**
 * Живое сравнение: настоящие fireEvent и userEvent над настоящими элементами.
 * Справа — все события, которые получил элемент.
 */
export function EventSequence() {
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [log, setLog] = useState<{ target: string; type: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState('');
  const lib = useRef<Lib | null>(null);

  useEffect(() => {
    const els = [
      ['input', inputRef.current],
      ['button', buttonRef.current],
    ] as const;
    const offs: (() => void)[] = [];
    for (const [name, el] of els) {
      if (!el) continue;
      for (const type of EVENTS) {
        const handler = () => setLog((l) => [...l, { target: name, type }].slice(-60));
        el.addEventListener(type, handler);
        offs.push(() => el.removeEventListener(type, handler));
      }
    }
    return () => offs.forEach((off) => off());
  }, []);

  const run = async (name: string, action: (l: Lib, input: HTMLInputElement, button: HTMLButtonElement) => unknown) => {
    if (busy) return;
    setBusy(true);
    setLabel(name);
    setLog([]);
    try {
      if (!lib.current) {
        const [dom, ue] = await Promise.all([import('@testing-library/dom'), import('@testing-library/user-event')]);
        lib.current = { fireEvent: dom.fireEvent, userEvent: ue.default };
      }
      const input = inputRef.current!;
      input.value = '';
      input.blur();
      await action(lib.current, input, buttonRef.current!);
    } finally {
      setBusy(false);
    }
  };

  return (
    <figure className="viz event-sequence">
      <figcaption className="viz-title">fireEvent против userEvent — настоящие события</figcaption>
      <div className="es-buttons">
        <button className="btn" disabled={busy} onClick={() => run('fireEvent.click(button)', ({ fireEvent }, _i, b) => fireEvent.click(b))}>
          fireEvent.click
        </button>
        <button className="btn btn-primary" disabled={busy} onClick={() => run('await user.click(button)', ({ userEvent }, _i, b) => userEvent.setup().click(b))}>
          userEvent.click
        </button>
        <button
          className="btn"
          disabled={busy}
          onClick={() => run("fireEvent.change(input, { target: { value: 'hi' } })", ({ fireEvent }, i) => fireEvent.change(i, { target: { value: 'hi' } }))}
        >
          fireEvent.change
        </button>
        <button className="btn btn-primary" disabled={busy} onClick={() => run("await user.type(input, 'hi')", ({ userEvent }, i) => userEvent.setup().type(i, 'hi'))}>
          userEvent.type
        </button>
      </div>
      <div className="es-grid">
        <div className="es-demo">
          <label className="small">
            Поле <input ref={inputRef} className="viz-input" />
          </label>
          <button ref={buttonRef} className="btn" type="button">
            Кнопка
          </button>
          {label && (
            <div className="small">
              Выполнено: <code>{label}</code> — событий: <strong>{log.length}</strong>
            </div>
          )}
        </div>
        <ol className="es-log" aria-live="polite">
          {log.length === 0 && <li className="muted">Нажми кнопку сверху</li>}
          {log.map((e, i) => (
            <li key={i} className={`es-ev es-${GROUP[e.type]}`}>
              <span className="muted">{e.target}</span> {e.type}
            </li>
          ))}
        </ol>
      </div>
      <div className="viz-note">
        <code>fireEvent.click</code> отправляет ровно одно событие. <code>user.click</code> проходит весь путь, как реальный
        пользователь: наведение, pointer/mouse down, фокус, up, click. <code>user.type</code> на каждый символ даёт keydown →
        beforeinput → input → keyup. Поэтому обработчики на onMouseDown или onFocus с fireEvent часто «не срабатывают».
      </div>
    </figure>
  );
}
