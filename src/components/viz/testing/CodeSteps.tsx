import { useState } from 'react';
import { Inline } from '../../Inline';
import { StepNav } from './StepNav';

export interface CodeStep {
  /** Подсвеченные строки кода (с 1). */
  lines?: number[];
  /** Весь вывод к этому шагу. Новые строки (по сравнению с прошлым шагом) подсвечиваются. */
  out?: string[];
  /** Короткая метка фазы: «сбор», «запуск теста a»… */
  phase?: string;
  note: string;
  tone?: 'ok' | 'fail' | 'warn';
}

/** Код слева, накопленный вывод справа, пояснение снизу — универсальная пошаговая схема выполнения. */
export function CodeSteps({ title, code, steps, outTitle = 'Вывод' }: { title: string; code: string; steps: CodeStep[]; outTitle?: string }) {
  const [i, setI] = useState(0);
  const s = steps[i];
  const prevLen = i > 0 ? (steps[i - 1].out?.length ?? 0) : 0;
  const lines = code.trim().split('\n');

  return (
    <figure className="viz code-steps">
      <figcaption className="viz-title">{title}</figcaption>
      <div className="el-grid">
        <pre className="el-code" aria-label="Код">
          {lines.map((line, n) => (
            <div key={n} className={s.lines?.includes(n + 1) ? 'el-line active' : 'el-line'}>
              <span className="el-ln">{n + 1}</span>
              {line || ' '}
            </div>
          ))}
        </pre>
        <div className="cs-out">
          <div className="cs-head">
            <span>{outTitle}</span>
            {s.phase && <span className={`cs-phase ${s.tone ?? ''}`}>{s.phase}</span>}
          </div>
          {(s.out ?? []).map((line, n) => (
            <div key={n} className={`cs-line ${n >= prevLen ? 'fresh' : ''} ${line.startsWith('✗') ? 'fail' : line.startsWith('✓') ? 'ok' : ''}`}>
              {line}
            </div>
          ))}
        </div>
      </div>
      <div className="viz-foot">
        <div className={`viz-note ${s.tone === 'fail' ? 'notice-fail' : s.tone === 'warn' ? 'notice-warn' : ''}`} aria-live="polite">
          <Inline text={s.note} />
        </div>
        <StepNav i={i} n={steps.length} onChange={setI} />
      </div>
    </figure>
  );
}
