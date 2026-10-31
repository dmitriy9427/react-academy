import { useState } from 'react';

type Spec = [number, number, number];
type Token = { text: string; kind: 'id' | 'class' | 'type' | 'zero' };

const add = (a: Spec, b: Spec): Spec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cmp = (a: Spec, b: Spec) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** Разбивает аргументы :is()/:not()/:has() по верхнеуровневым запятым. */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Упрощённый расчёт специфичности селектора (без экзотики вроде :nth-child(of S)). */
export function computeSpecificity(selector: string): { spec: Spec; tokens: Token[] } {
  const tokens: Token[] = [];
  let spec: Spec = [0, 0, 0];
  const re = /(#[\w-]+)|(\.[\w-]+)|(\[[^\]]+\])|(::[\w-]+)|(:(?:is|not|has|where)\()|(:[\w-]+(?:\([^)]*\))?)|([a-zA-Z][\w-]*|\*)|([\s>+~]+)/g;
  let i = 0;
  while (i < selector.length) {
    re.lastIndex = i;
    const m = re.exec(selector);
    if (!m || m.index !== i) {
      i++;
      continue;
    }
    const [text, id, cls, attr, pseudoEl, fn, pseudoCls, type] = m;
    if (fn) {
      // найти закрывающую скобку
      let depth = 1;
      let j = i + text.length;
      while (j < selector.length && depth > 0) {
        if (selector[j] === '(') depth++;
        if (selector[j] === ')') depth--;
        j++;
      }
      const inner = selector.slice(i + text.length, j - 1);
      const full = selector.slice(i, j);
      if (fn.startsWith(':where')) {
        tokens.push({ text: full, kind: 'zero' });
      } else {
        const best = splitArgs(inner)
          .map((arg) => computeSpecificity(arg).spec)
          .sort(cmp)
          .at(-1) ?? [0, 0, 0];
        spec = add(spec, best);
        tokens.push({ text: full, kind: best[0] ? 'id' : best[1] ? 'class' : best[2] ? 'type' : 'zero' });
      }
      i = j;
      continue;
    }
    if (id) {
      spec = add(spec, [1, 0, 0]);
      tokens.push({ text, kind: 'id' });
    } else if (cls || attr || pseudoCls) {
      spec = add(spec, [0, 1, 0]);
      tokens.push({ text, kind: 'class' });
    } else if (pseudoEl || (type && type !== '*')) {
      spec = add(spec, [0, 0, 1]);
      tokens.push({ text, kind: 'type' });
    } else if (type === '*') {
      tokens.push({ text, kind: 'zero' });
    }
    i += text.length;
  }
  return { spec, tokens };
}

function SelectorRow({ value, onChange, winner }: { value: string; onChange: (v: string) => void; winner: boolean }) {
  const { spec, tokens } = computeSpecificity(value);
  return (
    <div className={`spec-row ${winner ? 'winner' : ''}`}>
      <input className="viz-input" value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false} aria-label="CSS-селектор" />
      <div className="spec-tokens">
        {tokens.map((t, i) => (
          <span key={i} className={`spec-token spec-${t.kind}`}>
            {t.text}
          </span>
        ))}
      </div>
      <div className="spec-score" aria-label={`Специфичность ${spec.join(', ')}`}>
        <span className="spec-id">{spec[0]}</span>
        <span className="spec-class">{spec[1]}</span>
        <span className="spec-type">{spec[2]}</span>
        {winner && <span className="spec-win">побеждает</span>}
      </div>
    </div>
  );
}

/** Калькулятор специфичности: два селектора, кто победит. */
export function Specificity({ a = '#nav .item:hover', b = 'header nav ul li.item.active' }: { a?: string; b?: string }) {
  const [first, setFirst] = useState(a);
  const [second, setSecond] = useState(b);
  const diff = cmp(computeSpecificity(first).spec, computeSpecificity(second).spec);

  return (
    <figure className="viz specificity">
      <figcaption className="viz-title">Специфичность: (id, класс, тип)</figcaption>
      <SelectorRow value={first} onChange={setFirst} winner={diff > 0} />
      <SelectorRow value={second} onChange={setSecond} winner={diff < 0} />
      <div className="viz-note">
        {diff === 0
          ? 'Специфичность равна — побеждает правило, которое объявлено позже.'
          : 'Сравнение идёт по разрядам слева направо: один id сильнее любого количества классов.'}
        <span className="spec-legend">
          <span className="spec-token spec-id">id</span>
          <span className="spec-token spec-class">.класс [атрибут] :псевдокласс</span>
          <span className="spec-token spec-type">тег ::псевдоэлемент</span>
          <span className="spec-token spec-zero">* :where()</span>
        </span>
      </div>
    </figure>
  );
}
