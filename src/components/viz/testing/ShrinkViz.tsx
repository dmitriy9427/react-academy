import { useState } from 'react';
import { StepNav } from './StepNav';

interface Step {
  phase: 'gen' | 'fail' | 'shrink' | 'done';
  input: string;
  pass: boolean;
  note: string;
}

const STEPS: Step[] = [
  { phase: 'gen', input: '[]', pass: true, note: 'fast-check начинает с маленьких и «пограничных» значений: пустой массив.' },
  { phase: 'gen', input: '[3]', pass: true, note: 'Случайные массивы случайной длины. Свойство: dedupeSort(xs) содержит каждое уникальное число из xs.' },
  { phase: 'gen', input: '[-12, 40, 7]', pass: true, note: 'Пока всё проходит.' },
  { phase: 'gen', input: '[2147483647, -0, 5, 5]', pass: true, note: 'Генераторы специально подмешивают крайние значения: 0, -0, MAX_SAFE_INTEGER, NaN, повторы.' },
  { phase: 'fail', input: '[17, -4, 93, -4, 0, 61, 8, -100]', pass: false, note: 'Падение на 41-м прогоне. Но из такого входа не понять, в чём баг.' },
  { phase: 'shrink', input: '[17, -4, 93, -4]', pass: false, note: 'Сжатие (shrinking): пробуем более простые входы. Отбросили хвост — всё ещё падает, идём дальше от этого.' },
  { phase: 'shrink', input: '[93, -4]', pass: true, note: 'Отбросили больше — прошло. Значит, этот кусок нужен для падения, возвращаемся к прошлому варианту.' },
  { phase: 'shrink', input: '[-4, -4]', pass: false, note: 'Упрощаем элементы по одному. Всё ещё падает.' },
  { phase: 'shrink', input: '[0, 0]', pass: false, note: 'Числа стремятся к нулю. Падает!' },
  { phase: 'shrink', input: '[0]', pass: true, note: 'Без повтора не падает.' },
  {
    phase: 'done',
    input: '[0, 0]',
    pass: false,
    note: 'Минимальный контрпример: [0, 0]. Сразу видно — баг на повторах (одинаковые элементы). Плюс seed и path, чтобы воспроизвести прогон: fc.assert(prop, { seed, path }).',
  },
];

const LABEL = { gen: 'генерация', fail: 'падение', shrink: 'сжатие', done: 'итог' };

/** Property-based testing: генерация случайных входов и сжатие контрпримера до минимального. */
export function ShrinkViz() {
  const [i, setI] = useState(0);
  const visible = STEPS.slice(0, i + 1);
  const s = STEPS[i];

  return (
    <figure className="viz shrink-viz">
      <figcaption className="viz-title">fast-check: найти контрпример и сжать его</figcaption>
      <ol className="sh-list">
        {visible.map((st, n) => (
          <li key={n} className={`sh-item ${st.pass ? 'ok' : 'fail'} ${n === i ? 'current' : ''} sh-${st.phase}`}>
            <span className="sh-phase">{LABEL[st.phase]}</span>
            <code>{st.input}</code>
            <span className="sh-res">{st.pass ? '✓' : '✗'}</span>
          </li>
        ))}
      </ol>
      <div className="viz-foot">
        <div className={`viz-note ${s.phase === 'done' ? 'notice-fail' : ''}`}>{s.note}</div>
        <StepNav i={i} n={STEPS.length} onChange={setI} />
      </div>
    </figure>
  );
}
