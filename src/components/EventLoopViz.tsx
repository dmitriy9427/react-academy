import { useEffect, useState } from 'react';
import type { EventLoopDef } from '../data/types';
import { Inline } from './Inline';

function Column({ title, items, kind }: { title: string; items: string[]; kind: string }) {
  return (
    <div className={`el-col el-${kind}`}>
      <div className="el-col-title">{title}</div>
      <div className="el-items">
        {items.length === 0 ? <span className="muted small">пусто</span> : items.map((it, i) => <div key={i} className="el-item">{it}</div>)}
      </div>
    </div>
  );
}

export function EventLoopViz({ data }: { data: EventLoopDef }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = data.steps.length - 1;
  const s = data.steps[step];
  const lines = data.code.trim().split('\n');

  useEffect(() => {
    if (!playing) return;
    if (step >= last) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((n) => n + 1), 1400);
    return () => clearTimeout(t);
  }, [playing, step, last]);

  return (
    <section className="block eventloop">
      <header className="block-head">
        <span className="block-tag tag-viz">Визуализация</span>
        <span className="block-title">Event loop по шагам</span>
        <span className="muted small">
          шаг {step + 1} / {data.steps.length}
        </span>
      </header>
      <div className="el-grid">
        <pre className="el-code" aria-label="Код">
          {lines.map((line, i) => (
            <div key={i} className={s.line === i + 1 ? 'el-line active' : 'el-line'}>
              <span className="el-ln">{i + 1}</span>
              {line || ' '}
            </div>
          ))}
        </pre>
        <div className="el-state">
          <Column title="Call stack" items={[...s.stack].reverse()} kind="stack" />
          <Column title="Microtasks" items={s.micro} kind="micro" />
          <Column title="Macrotasks" items={s.macro} kind="macro" />
          <Column title="Консоль" items={s.out} kind="out" />
        </div>
      </div>
      <div className="el-note" aria-live="polite">
        <Inline text={s.note} />
      </div>
      <div className="toolbar">
        <button className="btn" onClick={() => setStep(0)} disabled={step === 0}>
          ⏮
        </button>
        <button className="btn" onClick={() => setStep((n) => Math.max(0, n - 1))} disabled={step === 0}>
          ← Назад
        </button>
        <button className="btn btn-primary" onClick={() => setStep((n) => Math.min(last, n + 1))} disabled={step === last}>
          Дальше →
        </button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            if (step === last) setStep(0);
            setPlaying((p) => !p);
          }}
        >
          {playing ? 'Пауза' : 'Автовоспроизведение'}
        </button>
      </div>
    </section>
  );
}
