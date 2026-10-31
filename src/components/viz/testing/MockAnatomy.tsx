import { useState } from 'react';

interface State {
  base: string;
  impl: string;
  once: string[];
  calls: string[];
  results: string[];
  restored: boolean;
  log: string[];
}

const ORIGINAL = "(x) => 'real:' + x";
const INITIAL: State = { base: ORIGINAL, impl: ORIGINAL, once: [], calls: [], results: [], restored: false, log: ["const spy = vi.spyOn(api, 'load')"] };

const run = (impl: string, arg: string) => {
  if (impl === ORIGINAL) return `'real:${arg}'`;
  if (impl === 'throw') throw new Error('boom');
  return impl;
};

/** Живая модель мок-функции: очередь Once, история вызовов, clear / reset / restore. */
export function MockAnatomy() {
  const [s, setS] = useState<State>(INITIAL);
  const [n, setN] = useState(1);

  const act = (label: string, change: (s: State) => Partial<State>) =>
    setS((prev) => ({ ...prev, ...change(prev), log: [...prev.log, label].slice(-7) }));

  const call = () => {
    const arg = `a${n}`;
    setN(n + 1);
    if (s.restored) {
      act(`api.load('${arg}') → 'real:${arg}' (уже не шпион, не записано)`, () => ({}));
      return;
    }
    act(`api.load('${arg}')`, (p) => {
      const [first, ...rest] = p.once;
      const impl = first ?? p.impl;
      let result: string;
      try {
        result = `→ ${run(impl, arg)}`;
      } catch {
        result = 'throw Error(boom)';
      }
      return { once: first ? rest : p.once, calls: [...p.calls, `['${arg}']`], results: [...p.results, result] };
    });
  };

  return (
    <figure className="viz mock-anatomy">
      <figcaption className="viz-title">Что внутри vi.spyOn / vi.fn</figcaption>
      <div className="ma-buttons">
        <button className="btn btn-primary" onClick={call}>
          вызвать api.load()
        </button>
        <button className="btn" disabled={s.restored} onClick={() => act(".mockReturnValueOnce('once!')", (p) => ({ once: [...p.once, "'once!'"] }))}>
          mockReturnValueOnce
        </button>
        <button className="btn" disabled={s.restored} onClick={() => act(".mockReturnValue('mock')", () => ({ impl: "'mock'" }))}>
          mockReturnValue
        </button>
        <button className="btn" disabled={s.restored} onClick={() => act('.mockImplementation(() => { throw … })', () => ({ impl: 'throw' }))}>
          mockImplementation(throw)
        </button>
        <span className="ma-sep" />
        <button className="btn" disabled={s.restored} onClick={() => act('.mockClear()', () => ({ calls: [], results: [] }))}>
          mockClear
        </button>
        <button className="btn" disabled={s.restored} onClick={() => act('.mockReset()', (p) => ({ calls: [], results: [], once: [], impl: p.base }))}>
          mockReset
        </button>
        <button className="btn" disabled={s.restored} onClick={() => act('.mockRestore()', (p) => ({ calls: [], results: [], once: [], impl: p.base, restored: true }))}>
          mockRestore
        </button>
        <button className="btn btn-ghost" onClick={() => (setS(INITIAL), setN(1))}>
          заново
        </button>
      </div>
      <div className="ma-grid">
        <div className="ma-cell">
          <div className="ma-h">api.load сейчас</div>
          <code>{s.restored ? 'оригинальный метод' : 'шпион (MockFn)'}</code>
        </div>
        <div className="ma-cell">
          <div className="ma-h">реализация</div>
          <code>{s.impl === ORIGINAL ? `${ORIGINAL}  (оригинал)` : s.impl === 'throw' ? '() => { throw … }' : `() => ${s.impl}`}</code>
        </div>
        <div className="ma-cell">
          <div className="ma-h">очередь Once</div>
          <code>[{s.once.join(', ')}]</code>
        </div>
        <div className="ma-cell ma-wide">
          <div className="ma-h">mock.calls</div>
          <code>[{s.calls.join(', ')}]</code>
        </div>
        <div className="ma-cell ma-wide">
          <div className="ma-h">mock.results</div>
          <code>[{s.results.join(', ')}]</code>
        </div>
      </div>
      <ol className="ma-log">
        {s.log.map((l, i) => (
          <li key={i}>
            <code>{l}</code>
          </li>
        ))}
      </ol>
      <div className="viz-note">
        <strong>clear</strong> стирает историю, <strong>reset</strong> — историю и подменённую реализацию (с Vitest 3 —
        возвращает исходную, а не пустую <code>() =&gt; undefined</code>), <strong>restore</strong> — ещё и снимает шпиона с
        объекта. Once-значения расходуются по очереди, потом снова работает основная реализация.
      </div>
    </figure>
  );
}
