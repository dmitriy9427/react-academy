import { useState } from 'react';

interface Line {
  id: string;
  text: string;
  kind?: 'mock' | 'import' | 'var' | 'test' | 'hoisted';
}

interface Scenario {
  title: string;
  written: Line[];
  executed: Line[];
  result: string;
  ok: boolean;
}

const SCENARIOS: Scenario[] = [
  {
    title: 'Обычный vi.mock',
    written: [
      { id: 'i1', text: "import { getUser } from './api';", kind: 'import' },
      { id: 'i2', text: "import { profile } from './profile';", kind: 'import' },
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: vi.fn() }));", kind: 'mock' },
      { id: 't', text: "test('…', () => { getUser.mockResolvedValue(…) })", kind: 'test' },
    ],
    executed: [
      { id: 'vi', text: "import { vi } from 'vitest';", kind: 'import' },
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: vi.fn() }));", kind: 'mock' },
      { id: 'i1', text: "const { getUser } = await import('./api');", kind: 'import' },
      { id: 'i2', text: "const { profile } = await import('./profile');", kind: 'import' },
      { id: 't', text: "test('…', () => { getUser.mockResolvedValue(…) })", kind: 'test' },
    ],
    result: 'vi.mock поднят над импортами, а статические import превращены в динамические. Поэтому и тест, и сам profile.ts (который внутри импортирует ./api) получают мок.',
    ok: true,
  },
  {
    title: 'Переменная в фабрике',
    written: [
      { id: 'i1', text: "import { getUser } from './api';", kind: 'import' },
      { id: 'v', text: "const fakeUser = { name: 'Ann' };", kind: 'var' },
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: () => fakeUser }));", kind: 'mock' },
    ],
    executed: [
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: () => fakeUser }));", kind: 'mock' },
      { id: 'i1', text: "const { getUser } = await import('./api'); // фабрика вызвана здесь", kind: 'import' },
      { id: 'v', text: "const fakeUser = { name: 'Ann' };", kind: 'var' },
    ],
    result: 'Фабрика выполняется при первом импорте ./api — раньше строки с const fakeUser. Обращение к fakeUser в теле фабрики даёт ReferenceError (TDZ). В ошибке Vitest прямо подсказывает: в фабрике не должно быть переменных верхнего уровня — вызов поднят в начало файла.',
    ok: false,
  },
  {
    title: 'Исправление через vi.hoisted',
    written: [
      { id: 'i1', text: "import { getUser } from './api';", kind: 'import' },
      { id: 'h', text: "const { fakeUser } = vi.hoisted(() => ({ fakeUser: { name: 'Ann' } }));", kind: 'hoisted' },
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: () => fakeUser }));", kind: 'mock' },
    ],
    executed: [
      { id: 'h', text: "const { fakeUser } = vi.hoisted(() => ({ fakeUser: { name: 'Ann' } }));", kind: 'hoisted' },
      { id: 'm', text: "vi.mock('./api', () => ({ getUser: () => fakeUser }));", kind: 'mock' },
      { id: 'i1', text: "const { getUser } = await import('./api');", kind: 'import' },
    ],
    result: 'vi.hoisted тоже поднимается — и выше vi.mock. Значение готово к моменту, когда фабрика выполнится. Альтернатива — vi.fn() прямо в фабрике и vi.mocked(getUser) в тесте.',
    ok: true,
  },
];

const ROW = 34;

/** Как Vitest переставляет код: vi.mock и vi.hoisted поднимаются над импортами. */
export function HoistViz() {
  const [sc, setSc] = useState(0);
  const [after, setAfter] = useState(false);
  const s = SCENARIOS[sc];
  const lines = after ? s.executed : s.written;
  const all = [...new Map([...s.written, ...s.executed].map((l) => [l.id, l])).values()];

  return (
    <figure className="viz hoist-viz">
      <figcaption className="viz-title">Hoisting vi.mock: что ты написал и что выполняется</figcaption>
      <div className="viz-controls hv-tabs">
        {SCENARIOS.map((x, i) => (
          <button key={x.title} className={`chip ${i === sc ? 'active' : ''}`} onClick={() => (setSc(i), setAfter(false))}>
            {x.title}
          </button>
        ))}
      </div>
      <div className="hv-switch">
        <button className={`btn ${!after ? 'btn-primary' : ''}`} onClick={() => setAfter(false)}>
          Как написано
        </button>
        <span className="muted">→ трансформация Vitest →</span>
        <button className={`btn ${after ? 'btn-primary' : ''}`} onClick={() => setAfter(true)}>
          Как выполняется
        </button>
      </div>
      <div className="hv-code" style={{ height: all.length * ROW + 16 }}>
        {all.map((l) => {
          const index = lines.findIndex((x) => x.id === l.id);
          const line = lines[index];
          return (
            <div
              key={l.id}
              className={`hv-line hv-${l.kind} ${index < 0 ? 'hidden' : ''}`}
              style={{ transform: `translateY(${Math.max(index, 0) * ROW}px)` }}
            >
              <span className="hv-n">{index + 1}</span>
              <code>{(line ?? l).text}</code>
            </div>
          );
        })}
      </div>
      <div className={`viz-note ${after && !s.ok ? 'notice-fail' : ''}`}>
        {after ? s.result : 'Нажми «Как выполняется», чтобы увидеть порядок после трансформации.'}
      </div>
    </figure>
  );
}
