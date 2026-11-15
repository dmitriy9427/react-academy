import { useMemo, useState } from 'react';
import { SCENARIOS, mount, update, type Inst } from './reconcile';

const STATUS_LABEL = { create: 'создан', keep: 'сохранён', update: 'обновлён', move: 'перемещён' } as const;

function name(n: Inst) {
  return n.key !== undefined ? `${n.type} key=${n.key}` : n.type;
}

function Node({ n, old }: { n: Inst; old: boolean }) {
  return (
    <li>
      <div className={`rcv-node ${old ? 'rcv-old' : `rcv-${n.status}`}`}>
        <span className="rcv-id" title="Номер экземпляра: одинаковый номер = тот же экземпляр">
          #{n.id}
        </span>
        <span className="rcv-name">{name(n)}</span>
        {n.text && <span className="rcv-text">«{n.text}»</span>}
        {n.state !== '' && (
          <span className="rcv-state" title="state, который хранится в этом экземпляре">
            state: {n.state}
          </span>
        )}
        {!old && <span className="rcv-badge">{STATUS_LABEL[n.status]}</span>}
      </div>
      {n.children.length > 0 && (
        <ul>
          {n.children.map((c) => (
            <Node key={c.id} n={c} old={old} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** «Было → стало»: какие экземпляры React сохранил, обновил, переместил, создал и удалил. */
export function ReconcileViz() {
  const [id, setId] = useState(SCENARIOS[0].id);
  const sc = SCENARIOS.find((s) => s.id === id)!;
  const { before, after, deleted } = useMemo(() => {
    const ids = { n: 0 };
    const before = mount(sc.before, ids);
    const deleted: Inst[] = [];
    const after = update(before, sc.after, ids, deleted);
    return { before, after, deleted };
  }, [sc]);

  return (
    <figure className="viz rcv">
      <figcaption className="viz-title">Что React делает с деревом: было → стало</figcaption>
      {(['position', 'list'] as const).map((g) => (
        <div key={g} className="rcv-group">
          <span className="rcv-group-title">{g === 'position' ? 'Позиция и тип:' : 'Списки:'}</span>
          <div className="cj-buttons" role="group" aria-label={g === 'position' ? 'Сценарии про позицию' : 'Сценарии про списки'}>
            {SCENARIOS.filter((s) => s.group === g).map((s) => (
              <button key={s.id} type="button" className={`chip ${s.id === id ? 'active' : ''}`} onClick={() => setId(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="rcv-cols">
        <div>
          <div className="rcv-col-title">Было (прошлый рендер)</div>
          <ul className="rcv-tree">
            <Node n={before} old />
          </ul>
        </div>
        <div>
          <div className="rcv-col-title">Стало (новый рендер)</div>
          <ul className="rcv-tree">
            <Node n={after} old={false} />
          </ul>
        </div>
      </div>
      <div className="rcv-deleted">
        {deleted.length === 0 ? (
          'Размонтировано: ничего.'
        ) : (
          <>
            Размонтировано (state потерян):{' '}
            {deleted.map((d) => (
              <span key={d.id} className="rcv-gone">
                #{d.id} {d.text ?? d.type}
              </span>
            ))}
          </>
        )}
      </div>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {sc.note.split('`').map((p, i) => (i % 2 ? <code key={i}>{p}</code> : p))}
        </div>
      </div>
      <p className="rcv-caption">Это модель алгоритма из исходников React (тип + key/индекс, «последний поставленный индекс»), а не снимок DevTools. Номер #N — один и тот же у одного экземпляра.</p>
    </figure>
  );
}
