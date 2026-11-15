import { useState } from 'react';
import { RULES, show, traceLooseEqual, traceStrictEqual } from './coercion';

const VALUES: unknown[] = [[], {}, '', '0', 0, false, null, undefined, NaN];

/** Матрица == / === на значениях из урока: клик по клетке показывает цепочку правил IsLooselyEqual. */
export function CoercionGrid() {
  const [op, setOp] = useState<'==' | '==='>('==');
  const [sel, setSel] = useState<[number, number]>([0, 5]); // [] == false
  const trace = (i: number, j: number) => (op === '==' ? traceLooseEqual(VALUES[i], VALUES[j]) : traceStrictEqual(VALUES[i], VALUES[j]));
  const t = trace(sel[0], sel[1]);
  const used = new Set(t.steps.map((s) => s.rule));

  return (
    <figure className="viz cg">
      <figcaption className="viz-title">Таблица сравнений: {op}</figcaption>
      <div className="cj-buttons" role="group" aria-label="Оператор">
        {(['==', '==='] as const).map((o) => (
          <button key={o} type="button" className={`chip ${op === o ? 'active' : ''}`} onClick={() => setOp(o)}>
            {o}
          </button>
        ))}
      </div>
      <div className="viz-scroll">
        <table className="cg-grid">
          <thead>
            <tr>
              <th aria-label="строки — левый операнд, столбцы — правый" />
              {VALUES.map((v, j) => (
                <th key={j} scope="col" className={sel[1] === j ? 'cg-hl' : ''}>
                  <span>{show(v)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VALUES.map((x, i) => (
              <tr key={i}>
                <th scope="row" className={sel[0] === i ? 'cg-hl' : ''}>
                  {show(x)}
                </th>
                {VALUES.map((y, j) => {
                  const r = trace(i, j).result;
                  const on = sel[0] === i && sel[1] === j;
                  return (
                    <td key={j}>
                      <button
                        type="button"
                        className={`cg-cell ${r ? 'cg-true' : ''} ${on ? 'cg-on' : ''}`}
                        onClick={() => setSel([i, j])}
                        aria-label={`${show(x)} ${op} ${show(y)}: ${r}`}
                        aria-pressed={on}
                      >
                        {r ? 'true' : '·'}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={`cs-verdict ${t.result ? 'cs-ok' : 'cs-fail'}`} aria-live="polite">
        <div>
          <span className="cs-k">выражение</span>
          <code>
            {show(VALUES[sel[0]])} {op} {show(VALUES[sel[1]])} → {String(t.result)}
          </code>
        </div>
        {t.steps.map((s, k) => (
          <div key={k}>
            <span className="cs-k">{s.rule ? `шаг ${k + 1}, правило ${s.rule}` : 'как считается'}</span>
            <span>
              {s.rule > 0 && (
                <code>
                  {show(s.x)} == {show(s.y)}
                </code>
              )}{' '}
              {s.text}
            </span>
          </div>
        ))}
      </div>

      {op === '==' && (
        <ol className="cg-rules">
          {RULES.map((r) => (
            <li key={r.n} className={used.has(r.n) ? 'cg-used' : ''}>
              <b>{r.n}.</b> {r.when} → {r.what}
            </li>
          ))}
        </ol>
      )}
      <p className="viz-note">
        Строка — левый операнд, столбец — правый. Нажми на клетку: внизу появится цепочка, по которой движок пришёл к ответу,
        а применённые правила подсветятся. Ответы посчитаны пошаговой моделью и сверены в тестах с настоящим ==.
      </p>
    </figure>
  );
}
