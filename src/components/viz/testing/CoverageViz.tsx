import { useState } from 'react';

const CODE = [
  'function shippingCost(total, isVip) {',
  '  let cost = 300;',
  '  if (total >= 5000) {',
  '    cost = 0;',
  '  }',
  '  if (isVip && cost > 0) {',
  '    cost = cost / 2;',
  '  }',
  '  return cost;',
  '}',
];

/** Исполняемые строки (с 1) и ветки: [строка условия, true/false]. */
const STATEMENTS = [2, 3, 4, 6, 7, 9];
const BRANCHES = ['3:T', '3:F', '6:T', '6:F'];

interface Case {
  call: string;
  expect: string;
  lines: number[];
  branches: string[];
  /** Какие мутанты убивает этот тест (индексы MUTANTS). */
  kills: number[];
}

const CASES: Case[] = [
  { call: 'shippingCost(100, false)', expect: '300', lines: [2, 3, 6, 9], branches: ['3:F', '6:F'], kills: [3, 4] },
  { call: 'shippingCost(9000, false)', expect: '0', lines: [2, 3, 4, 6, 9], branches: ['3:T', '6:F'], kills: [1] },
  { call: 'shippingCost(100, true)', expect: '150', lines: [2, 3, 6, 7, 9], branches: ['3:F', '6:T'], kills: [2, 3] },
  { call: 'shippingCost(5000, false)', expect: '0', lines: [2, 3, 4, 6, 9], branches: ['3:T', '6:F'], kills: [0, 1] },
  { call: 'shippingCost(9000, true)', expect: '0', lines: [2, 3, 4, 6, 9], branches: ['3:T', '6:F'], kills: [1] },
];

const MUTANTS = [
  { line: 3, from: '>=', to: '>', text: 'total > 5000' },
  { line: 4, from: '0', to: '1', text: 'cost = 1' },
  { line: 7, from: '/ 2', to: '* 2', text: 'cost * 2' },
  { line: 2, from: '300', to: '0', text: 'let cost = 0' },
  { line: 6, from: '&&', to: '||', text: 'isVip || cost > 0' },
];

const pct = (a: number, b: number) => Math.round((a / b) * 100);

/** Покрытие строк, веток и мутаций для одного набора тестов: 100% строк ≠ надёжные тесты. */
export function CoverageViz() {
  const [on, setOn] = useState<boolean[]>([true, false, true, false, false]);
  const active = CASES.filter((_, i) => on[i]);
  const hitLines = new Set(active.flatMap((c) => c.lines));
  const hitBranches = new Set(active.flatMap((c) => c.branches));
  const killed = new Set(active.flatMap((c) => c.kills));
  const lineCov = pct(STATEMENTS.filter((l) => hitLines.has(l)).length, STATEMENTS.length);
  const branchCov = pct(BRANCHES.filter((b) => hitBranches.has(b)).length, BRANCHES.length);
  const mutationScore = pct(killed.size, MUTANTS.length);

  return (
    <figure className="viz coverage-viz">
      <figcaption className="viz-title">Покрытие строк, веток и мутаций</figcaption>
      <div className="cov-grid">
        <pre className="el-code cov-code" aria-label="Код">
          {CODE.map((line, n) => {
            const ln = n + 1;
            const exec = STATEMENTS.includes(ln);
            const cls = !exec ? '' : hitLines.has(ln) ? 'cov-hit' : 'cov-miss';
            const branchMarks = BRANCHES.filter((b) => b.startsWith(`${ln}:`));
            return (
              <div key={n} className={`el-line ${cls}`}>
                <span className="el-ln">{ln}</span>
                {line}
                {branchMarks.map((b) => (
                  <span key={b} className={`cov-branch ${hitBranches.has(b) ? 'hit' : 'miss'}`} title={`ветка ${b.endsWith('T') ? 'true' : 'false'}`}>
                    {b.endsWith('T') ? 'T' : 'F'}
                  </span>
                ))}
              </div>
            );
          })}
        </pre>
        <div className="cov-side">
          <div className="cov-title">Тесты (включай и выключай)</div>
          {CASES.map((c, i) => (
            <label key={c.call} className="cov-case">
              <input type="checkbox" checked={on[i]} onChange={() => setOn((o) => o.map((v, j) => (j === i ? !v : v)))} />
              <code>
                {c.call} → {c.expect}
              </code>
            </label>
          ))}
          <div className="cov-meters">
            {[
              ['Строки', lineCov],
              ['Ветки', branchCov],
              ['Мутации', mutationScore],
            ].map(([name, value]) => (
              <div key={name} className="cov-meter">
                <span>{name}</span>
                <span className="cov-bar">
                  <span style={{ width: `${value}%` }} className={Number(value) === 100 ? 'full' : ''} />
                </span>
                <strong>{value}%</strong>
              </div>
            ))}
          </div>
          <div className="cov-title">Мутанты</div>
          <ul className="cov-mutants">
            {MUTANTS.map((m, i) => (
              <li key={m.text} className={killed.has(i) ? 'killed' : 'survived'}>
                {killed.has(i) ? '☠ убит' : '⚠ выжил'} — стр. {m.line}: <code>{m.text}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="viz-note">
        Включи первые три теста: строки и ветки — 100%, а мутант <code>total &gt; 5000</code> выжил — граница 5000 не проверена ни
        разу. Покрытие
        говорит, какой код <strong>выполнился</strong>, а не какой <strong>проверен</strong>. Мутационное тестирование меняет код
        и смотрит, упадёт ли хоть один тест.
      </div>
    </figure>
  );
}
