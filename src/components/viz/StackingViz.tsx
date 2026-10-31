import { useState } from 'react';

const TRIGGERS = ['нет', 'transform: translateZ(0)', 'opacity: 0.99', 'position: relative; z-index: 1', 'isolation: isolate'];

/** Почему z-index: 9999 не помогает: дочерний элемент заперт в stacking context родителя. */
export function StackingViz() {
  const [trigger, setTrigger] = useState(TRIGGERS[1]);
  const [childZ, setChildZ] = useState(9999);
  const [siblingZ, setSiblingZ] = useState(2);

  const parentStyle: Record<string, string | number> = { position: 'relative' };
  if (trigger.startsWith('transform')) parentStyle.transform = 'translateZ(0)';
  if (trigger.startsWith('opacity')) parentStyle.opacity = 0.99;
  if (trigger.startsWith('position')) parentStyle.zIndex = 1;
  if (trigger.startsWith('isolation')) parentStyle.isolation = 'isolate';
  const trapped = trigger !== 'нет';
  // при равенстве выше тот, кто позже в DOM, — а карточка идёт после шапки
  const childOnTop = trapped ? ((parentStyle.zIndex as number | undefined) ?? 0) >= siblingZ : childZ >= siblingZ;

  return (
    <figure className="viz stacking">
      <figcaption className="viz-title">Stacking context: модалка внутри карточки</figcaption>
      <div className="lp-controls">
        <label className="lp-control">
          <code>.card создаёт контекст через</code>
          <select value={trigger} onChange={(e) => setTrigger(e.target.value)}>
            {TRIGGERS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="lp-control">
          <code>.modal z-index</code>
          <input type="number" value={childZ} onChange={(e) => setChildZ(Number(e.target.value))} />
        </label>
        <label className="lp-control">
          <code>.header z-index</code>
          <input type="number" value={siblingZ} onChange={(e) => setSiblingZ(Number(e.target.value))} />
        </label>
      </div>
      <div className="st-stage">
        <div className="st-header" style={{ position: 'relative', zIndex: siblingZ }}>
          .header (z-index: {siblingZ})
        </div>
        <div className="st-card" style={parentStyle}>
          .card
          <div className="st-modal" style={{ position: 'absolute', zIndex: childZ }}>
            .modal (z-index: {childZ})
          </div>
        </div>
      </div>
      <div className={`ct-verdict ${childOnTop ? 'ct-v-fresh' : 'ct-v-stale'}`}>
        {trapped
          ? `.card создаёт свой stacking context. z-index модалки (${childZ}) сравнивается только внутри карточки, а вся карточка участвует в общем порядке как единое целое${
              parentStyle.zIndex ? ` с z-index ${parentStyle.zIndex}` : ' с уровнем 0'
            }. Поэтому ${childOnTop ? 'модалка сверху' : 'шапка перекрывает модалку'}.`
          : `Контекста нет — модалка соревнуется с шапкой напрямую: ${childZ} против ${siblingZ}.`}
      </div>
    </figure>
  );
}
