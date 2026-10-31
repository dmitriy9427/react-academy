import { useState } from 'react';

const OPS = [
  {
    key: 'union',
    label: 'A | B',
    note: 'Объединение: значение принадлежит A **или** B. Чем шире тип, тем меньше ты о нём знаешь — до сужения доступны только общие свойства.',
  },
  {
    key: 'inter',
    label: 'A & B',
    note: 'Пересечение: значение должно быть и A, и B одновременно. Для объектов это значит «есть свойства обоих» — множество значений **меньше**, а свойств **больше**.',
  },
  { key: 'exclude', label: 'Exclude<A, B>', note: 'Из A убрали всё, что входит в B. Так работает Exclude для объединений литералов.' },
  { key: 'never', label: 'never', note: '`never` — пустое множество: значений нет вообще. Например, `string & number`. Полезно для проверки исчерпанности.' },
  { key: 'unknown', label: 'unknown', note: '`unknown` — всё множество значений. Присвоить в unknown можно что угодно, но использовать — только после сужения.' },
] as const;

type Op = (typeof OPS)[number]['key'];

/** Типы как множества значений: объединение, пересечение, never и unknown на диаграмме Венна. */
export function TypeSets({ a = '{ name: string }', b = '{ age: number }' }: { a?: string; b?: string }) {
  const [op, setOp] = useState<Op>('union');
  const current = OPS.find((o) => o.key === op)!;
  const fillA = op === 'union' || op === 'exclude';
  const fillB = op === 'union';

  return (
    <figure className="viz type-sets">
      <figcaption className="viz-title">Тип — это множество значений</figcaption>
      <div className="rp-props">
        {OPS.map((o) => (
          <button key={o.key} className={`chip ${o.key === op ? 'active' : ''}`} onClick={() => setOp(o.key)}>
            {o.label}
          </button>
        ))}
      </div>
      <svg viewBox="0 0 520 240" role="img" aria-label={`Диаграмма для ${current.label}`} className="ts-svg">
        <defs>
          <clipPath id="ts-clip-a">
            <circle cx="210" cy="125" r="85" />
          </clipPath>
          <mask id="ts-mask-not-b">
            <rect width="520" height="240" fill="white" />
            <circle cx="310" cy="125" r="85" fill="black" />
          </mask>
        </defs>
        <rect x="6" y="6" width="508" height="228" rx="14" className={`ts-universe ${op === 'unknown' ? 'on' : ''}`} />
        <text x="22" y="30" className="ts-label-muted">
          unknown — все значения
        </text>
        <circle cx="210" cy="125" r="85" className={`ts-set ${fillA ? 'on' : ''}`} mask={op === 'exclude' ? 'url(#ts-mask-not-b)' : undefined} />
        <circle cx="310" cy="125" r="85" className={`ts-set ts-b ${fillB ? 'on' : ''}`} />
        {op === 'inter' && <circle cx="310" cy="125" r="85" clipPath="url(#ts-clip-a)" className="ts-set ts-inter on" />}
        <circle cx="210" cy="125" r="85" className="ts-outline" />
        <circle cx="310" cy="125" r="85" className="ts-outline" />
        <text x="150" y="128" textAnchor="middle" className="ts-label">
          A
        </text>
        <text x="370" y="128" textAnchor="middle" className="ts-label">
          B
        </text>
        <text x="150" y="150" textAnchor="middle" className="ts-code">
          {a}
        </text>
        <text x="370" y="150" textAnchor="middle" className="ts-code">
          {b}
        </text>
        {op === 'never' && (
          <text x="260" y="215" textAnchor="middle" className="ts-label-muted">
            never: пусто — ни одного значения
          </text>
        )}
      </svg>
      <div className="viz-note">{current.note.replace(/\*\*/g, '')}</div>
    </figure>
  );
}
