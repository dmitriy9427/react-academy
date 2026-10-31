import { useState } from 'react';

export interface ProtoLink {
  name: string;
  props: string[];
}

/** Цепочка прототипов: показывает, где движок найдёт свойство. */
export function PrototypeChain({ chain, lookup = '' }: { chain: ProtoLink[]; lookup?: string }) {
  const [prop, setProp] = useState(lookup);
  const q = prop.trim();
  const foundAt = q ? chain.findIndex((link) => link.props.includes(q)) : -1;

  return (
    <figure className="viz proto-chain">
      <figcaption className="viz-title">Цепочка прототипов</figcaption>
      <label className="scope-lookup">
        Обратиться к свойству:
        <input className="viz-input small-input" value={prop} onChange={(e) => setProp(e.target.value)} placeholder="toString" spellCheck={false} />
      </label>
      <div className="proto-row">
        {chain.map((link, i) => {
          const visited = q && (foundAt === -1 || i <= foundAt);
          return (
            <div key={link.name} className="proto-item">
              <div className={`proto-box ${visited ? 'visited' : ''} ${foundAt === i ? 'found' : ''}`}>
                <div className="proto-name">{link.name}</div>
                {link.props.map((p) => (
                  <code key={p} className={p === q && foundAt === i ? 'hit' : ''}>
                    {p}
                  </code>
                ))}
              </div>
              <span className="proto-arrow" aria-hidden>
                <small>[[Prototype]]</small>→
              </span>
            </div>
          );
        })}
        <div className={`proto-box proto-null ${q && foundAt === -1 ? 'visited' : ''}`}>null</div>
      </div>
      <div className="viz-note" aria-live="polite">
        {!q ? (
          <span className="muted">Введи имя свойства, например toString, greet или name</span>
        ) : foundAt === -1 ? (
          <>
            Дошли до <code>null</code> — результат <code>undefined</code>
          </>
        ) : (
          <>
            <code>{q}</code> найдено в <strong>{chain[foundAt].name}</strong> (шагов по цепочке: {foundAt})
          </>
        )}
      </div>
    </figure>
  );
}
