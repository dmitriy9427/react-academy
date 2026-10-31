import { useState, type ReactNode } from 'react';

export interface ScopeBox {
  name: string;
  vars: Record<string, string>;
}

/**
 * Вложенные лексические окружения (scope chain). Вводишь имя переменной —
 * видишь, как движок ищет её от внутреннего окружения к внешнему.
 */
export function ScopeChain({ title, scopes, lookup }: { title?: string; scopes: ScopeBox[]; lookup?: string }) {
  const [name, setName] = useState(lookup ?? '');
  const query = name.trim();

  // индекс окружения (от внешнего = 0), где найдено имя при поиске изнутри наружу
  let foundAt = -1;
  for (let i = scopes.length - 1; i >= 0 && query; i--) {
    if (query in scopes[i].vars) {
      foundAt = i;
      break;
    }
  }

  const render = (i: number): ReactNode => {
    if (i >= scopes.length) return null;
    const s = scopes[i];
    const searched = query && i >= foundAt;
    return (
      <div className={`scope-box depth-${i % 4} ${searched ? 'searched' : ''} ${foundAt === i ? 'found' : ''}`}>
        <div className="scope-name">{s.name}</div>
        <div className="scope-vars">
          {Object.entries(s.vars).map(([k, v]) => (
            <span key={k} className={`scope-var ${k === query && foundAt === i ? 'hit' : ''}`}>
              <code>{k}</code>
              <span className="scope-val">{v}</span>
            </span>
          ))}
          {Object.keys(s.vars).length === 0 && <span className="muted small">нет переменных</span>}
        </div>
        {render(i + 1)}
      </div>
    );
  };

  return (
    <figure className="viz scope-chain">
      <figcaption className="viz-title">{title ?? 'Цепочка окружений'}</figcaption>
      <label className="scope-lookup">
        Найти переменную:
        <input className="viz-input small-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="имя" spellCheck={false} />
      </label>
      {render(0)}
      <div className="viz-note" aria-live="polite">
        {!query ? (
          <span className="muted">Поиск идёт изнутри наружу: от самого вложенного окружения к глобальному</span>
        ) : foundAt === -1 ? (
          <>
            <code>{query}</code> не найдена ни в одном окружении → <strong>ReferenceError</strong>
          </>
        ) : (
          <>
            <code>{query}</code> найдена в «{scopes[foundAt].name}» — проверено окружений: {scopes.length - foundAt}
          </>
        )}
      </div>
    </figure>
  );
}
