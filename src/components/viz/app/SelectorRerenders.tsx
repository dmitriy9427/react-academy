import { useState } from 'react';

interface State {
  user: string;
  count: number;
  theme: 'light' | 'dark';
}

interface Consumer {
  name: string;
  selector: string;
  select: (s: State) => unknown;
  object?: boolean;
}

const CONSUMERS: Consumer[] = [
  { name: '<Header>', selector: 's => s.user', select: (s) => s.user },
  { name: '<CartBadge>', selector: 's => s.count', select: (s) => s.count },
  { name: '<ThemeToggle>', selector: 's => s.theme', select: (s) => s.theme },
  { name: '<Summary>', selector: 's => ({ count: s.count, user: s.user })', select: (s) => ({ count: s.count, user: s.user }), object: true },
];

type Mode = 'context' | 'store';

const shallowEqual = (a: unknown, b: unknown) => {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.is((a as never)[k], (b as never)[k]));
};

/** Кто перерисуется: Context с одним объектом против стора с селекторами. */
export function SelectorRerenders() {
  const [mode, setMode] = useState<Mode>('store');
  const [shallow, setShallow] = useState(false);
  const [state, setState] = useState<State>({ user: 'Анна', count: 0, theme: 'light' });
  const [renders, setRenders] = useState<number[]>(CONSUMERS.map(() => 1));
  const [hit, setHit] = useState<boolean[]>(CONSUMERS.map(() => false));
  const [tick, setTick] = useState(0);
  const [last, setLast] = useState('');

  function dispatch(label: string, update: (s: State) => State) {
    const next = update(state);
    const flags = CONSUMERS.map((c) => {
      if (mode === 'context') return true;
      const eq = c.object && shallow ? shallowEqual : Object.is;
      return !eq(c.select(state), c.select(next));
    });
    setState(next);
    setHit(flags);
    setRenders((r) => r.map((n, i) => n + (flags[i] ? 1 : 0)));
    setTick((t) => t + 1);
    setLast(label);
  }

  function reset(m: Mode) {
    setMode(m);
    setRenders(CONSUMERS.map(() => 1));
    setHit(CONSUMERS.map(() => false));
    setLast('');
  }

  const wasted = hit.filter(Boolean).length;

  return (
    <figure className="viz selector-rerenders">
      <figcaption className="viz-title">Кто перерисуется при изменении</figcaption>
      <div className="viz-controls sr-tabs">
        <button className={`chip ${mode === 'context' ? 'active' : ''}`} onClick={() => reset('context')}>
          Context: value = весь state
        </button>
        <button className={`chip ${mode === 'store' ? 'active' : ''}`} onClick={() => reset('store')}>
          Стор + селекторы
        </button>
        {mode === 'store' && (
          <label className="cm-check">
            <input type="checkbox" checked={shallow} onChange={(e) => setShallow(e.target.checked)} /> useShallow для объектов
          </label>
        )}
      </div>
      <div className="sr-state">
        <code>
          state = {'{'} user: "{state.user}", count: {state.count}, theme: "{state.theme}" {'}'}
        </code>
        <div className="sr-actions">
          <button className="btn" onClick={() => dispatch('user', (s) => ({ ...s, user: s.user === 'Анна' ? 'Борис' : 'Анна' }))}>
            Сменить имя
          </button>
          <button className="btn" onClick={() => dispatch('count', (s) => ({ ...s, count: s.count + 1 }))}>
            +1 в корзину
          </button>
          <button className="btn" onClick={() => dispatch('theme', (s) => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))}>
            Сменить тему
          </button>
        </div>
      </div>
      <div className="sr-grid">
        {CONSUMERS.map((c, i) => (
          <div key={`${c.name}-${hit[i] ? tick : 'idle'}`} className={`sr-box ${hit[i] ? 'hit' : ''}`}>
            <div className="sr-name">{c.name}</div>
            <code className="sr-sel">{mode === 'context' ? 'useContext(Store)' : `useStore(${c.selector})`}</code>
            <div className="sr-count">рендеров: {renders[i]}</div>
          </div>
        ))}
      </div>
      <div className="viz-note">
        {!last
          ? 'Нажми кнопку действия и сравни режимы.'
          : mode === 'context'
            ? `Изменилось одно поле, а перерисовались все ${wasted}: у Context нет селекторов — новый value будит каждого потребителя.`
            : hit[3] && last === 'theme'
              ? 'Summary перерисовался, хотя его поля не менялись: селектор каждый раз возвращает новый объект, а Object.is сравнивает ссылки. В Zustand 5 всё ещё хуже — getSnapshot нестабилен, и React падает с «Maximum update depth exceeded». Включи useShallow.'
              : `Перерисовались только те, чей выбранный кусок изменился (${wasted} из ${CONSUMERS.length}). Стор сравнивает результат селектора со старым через Object.is.`}
      </div>
    </figure>
  );
}
