import { useState } from 'react';

const SITUATIONS = ['0 элементов', '1 элемент', '2+ элемента', 'появится через 300 мс'];

type Cell = { text: string; tone: 'ok' | 'fail' | 'warn' };

const ROWS: { q: string; cells: Cell[]; note: string }[] = [
  {
    q: 'getBy…',
    cells: [
      { text: 'throw', tone: 'fail' },
      { text: 'элемент', tone: 'ok' },
      { text: 'throw (multiple)', tone: 'fail' },
      { text: 'throw — ещё нет', tone: 'fail' },
    ],
    note: 'Основной запрос: «элемент ДОЛЖЕН быть». Ошибка сразу печатает DOM — это лучшая диагностика.',
  },
  {
    q: 'queryBy…',
    cells: [
      { text: 'null', tone: 'ok' },
      { text: 'элемент', tone: 'ok' },
      { text: 'throw (multiple)', tone: 'fail' },
      { text: 'null — ещё нет', tone: 'warn' },
    ],
    note: 'Только для проверки ОТСУТСТВИЯ: expect(screen.queryByText(…)).not.toBeInTheDocument().',
  },
  {
    q: 'findBy…',
    cells: [
      { text: 'reject через 1000 мс', tone: 'fail' },
      { text: 'Promise<элемент>', tone: 'ok' },
      { text: 'reject (multiple)', tone: 'fail' },
      { text: 'Promise → элемент через ~300 мс', tone: 'ok' },
    ],
    note: 'getBy + waitFor: повторяет поиск (по таймеру и по MutationObserver) до таймаута 1000 мс. Для всего, что появляется асинхронно.',
  },
  {
    q: 'getAllBy…',
    cells: [
      { text: 'throw', tone: 'fail' },
      { text: '[элемент]', tone: 'ok' },
      { text: '[эл, эл, …]', tone: 'ok' },
      { text: 'throw — ещё нет', tone: 'fail' },
    ],
    note: 'Массив; бросает, если пусто. Есть и queryAllBy (→ []) и findAllBy (Promise<массив>).',
  },
];

/** getBy / queryBy / findBy / getAllBy в четырёх ситуациях. */
export function QueryMatrix() {
  const [cell, setCell] = useState<[number, number]>([0, 3]);
  const [r, c] = cell;

  return (
    <figure className="viz query-matrix">
      <figcaption className="viz-title">Варианты запросов: что вернут в каждой ситуации</figcaption>
      <div className="table-wrap">
        <table className="qm-table">
          <thead>
            <tr>
              <th />
              {SITUATIONS.map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, i) => (
              <tr key={row.q}>
                <th>
                  <code>{row.q}</code>
                </th>
                {row.cells.map((cl, j) => (
                  <td key={j}>
                    <button className={`qm-cell ${cl.tone} ${i === r && j === c ? 'active' : ''}`} onClick={() => setCell([i, j])}>
                      {cl.text}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="viz-note">
        <code>{ROWS[r].q}</code> при «{SITUATIONS[c]}»: <strong>{ROWS[r].cells[c].text}</strong>. {ROWS[r].note}
      </div>
    </figure>
  );
}
