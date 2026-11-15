import { useState } from 'react';
import { RUNGS, THIS_CASES, THIS_LABEL, caseCode, resolveThis, type ThisMode } from './thisres';

const MODES: { id: ThisMode; label: string }[] = [
  { id: 'strict', label: 'строгий (модуль, класс)' },
  { id: 'sloppy', label: 'нестрогий (старый скрипт)' },
];

/** Как движок выбирает this: запись вызова → ссылка или значение → ступень лестницы → итог с учётом режима. */
export function ThisResolver({ start = 'member' }: { start?: string }) {
  const [id, setId] = useState(start);
  const [mode, setMode] = useState<ThisMode>('strict');
  const c = THIS_CASES.find((x) => x.id === id) ?? THIS_CASES[0];
  const r = resolveThis(c, mode);
  const lost = r.final === 'undefined' || r.final === 'globalThis';

  return (
    <figure className="viz tr">
      <figcaption className="viz-title">Как движок выбирает this</figcaption>

      <div className="cj-buttons" role="group" aria-label="Запись вызова">
        {THIS_CASES.map((x) => (
          <button key={x.id} type="button" className={`chip tr-expr ${x.id === c.id ? 'active' : ''}`} onClick={() => setId(x.id)}>
            {x.pre ? 'f()' : x.expr}
          </button>
        ))}
      </div>
      <div className="cj-buttons" role="group" aria-label="Режим">
        <span className="muted small">режим:</span>
        {MODES.map((m) => (
          <button key={m.id} type="button" className={`chip ${mode === m.id ? 'active' : ''}`} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>

      <pre className="sp-code tr-code" aria-label="код">
        {caseCode(c)}
      </pre>

      <ol className="tr-steps">
        <li className="tr-step">
          <span className="cs-k">1. Что слева от скобок</span>
          {c.ref ? (
            <div className="tr-ref">
              <span className="tr-ref-tag">ссылка</span>
              <span>
                база <code>{c.ref.base}</code>
              </span>
              <span>
                имя <code>{c.ref.name}</code>
              </span>
            </div>
          ) : (
            <div className="tr-ref tr-val">
              <span className="tr-ref-tag">значение</span>
              <span>базы-объекта нет</span>
            </div>
          )}
          <p className="tr-text">{c.left}</p>
        </li>

        <li className="tr-step">
          <span className="cs-k">2. Лестница правил — сверху вниз</span>
          <ul className="tr-ladder">
            {RUNGS.map((g, i) => {
              const state = i < r.rungIndex ? 'no' : i === r.rungIndex ? 'yes' : 'skip';
              return (
                <li key={g.id} className={`tr-rung tr-${state}`}>
                  <span className="tr-mark" aria-hidden="true">
                    {state === 'no' ? '✗' : state === 'yes' ? '✓' : '·'}
                  </span>
                  <b>{g.label}</b>
                  <span className="tr-rung-test">{g.test}</span>
                  <span className="tr-sr">{state === 'no' ? ' — нет' : state === 'yes' ? ' — да, сработало' : ' — не проверяется'}</span>
                </li>
              );
            })}
          </ul>
          <p className="tr-text">{c.why}</p>
        </li>

        <li className="tr-step">
          <span className="cs-k">3. Что получит функция</span>
          <div className="tr-final">
            {r.raw !== r.final && (
              <>
                <code>{THIS_LABEL[r.raw]}</code>
                <span aria-hidden="true">→</span>
              </>
            )}
            <code className={lost ? 'tr-lost' : 'tr-ok'} aria-live="polite">
              this = {THIS_LABEL[r.final]}
            </code>
          </div>
          <p className="tr-text">{r.note}</p>
        </li>
      </ol>

      <p className="viz-note">
        Схема по правилам спецификации, а не снимок движка. Для каждой записи и обоих режимов итог сверен в тестах с настоящим
        запуском. «Строгий» здесь — файл-модуль (верхний this = undefined), «нестрогий» — обычный скрипт (верхний this = globalThis).
      </p>
    </figure>
  );
}
