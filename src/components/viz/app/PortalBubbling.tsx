import { useState } from 'react';

interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

const REACT_TREE: TreeNode = {
  id: 'app',
  label: '<App onClick>',
  children: [
    {
      id: 'card',
      label: '<Card onClick>',
      children: [
        { id: 'btn', label: '<button> Открыть' },
        { id: 'modal', label: '<Modal> → createPortal(…, body)', children: [{ id: 'ok', label: '<button> OK' }] },
      ],
    },
  ],
};

const DOM_TREE: TreeNode = {
  id: 'body',
  label: '<body>',
  children: [
    {
      id: 'root',
      label: '<div id="root">',
      children: [{ id: 'd-card', label: '<div class="card">', children: [{ id: 'd-btn', label: '<button> Открыть' }] }],
    },
    { id: 'd-modal', label: '<div class="modal">', children: [{ id: 'd-ok', label: '<button> OK' }] },
  ],
};

/** Путь всплытия клика по OK: по дереву React и по дереву DOM. */
const REACT_PATH = ['ok', 'modal', 'card', 'app'];
const DOM_PATH = ['d-ok', 'd-modal', 'body'];

function Tree({ node, path, step }: { node: TreeNode; path: string[]; step: number }) {
  const index = path.indexOf(node.id);
  const state = index === -1 ? '' : index <= step ? 'hit' : 'next';
  return (
    <li>
      <span className={`pb-node ${state}`}>
        {node.label}
        {state === 'hit' && <span className="pb-order">{index + 1}</span>}
      </span>
      {node.children && (
        <ul>
          {node.children.map((c) => (
            <Tree key={c.id} node={c} path={path} step={step} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** Портал: DOM-узел живёт в body, а события всплывают по дереву React. */
export function PortalBubbling() {
  const [step, setStep] = useState(-1);
  const max = Math.max(REACT_PATH.length, DOM_PATH.length) - 1;
  return (
    <figure className="viz portal-bubbling">
      <figcaption className="viz-title">Клик по OK внутри портала: два дерева, два пути</figcaption>
      <div className="pb-grid">
        <div>
          <div className="ma-h">дерево React — по нему всплывают синтетические события</div>
          <ul className="pb-tree">
            <Tree node={REACT_TREE} path={REACT_PATH} step={step} />
          </ul>
        </div>
        <div>
          <div className="ma-h">дерево DOM — по нему всплывают нативные события</div>
          <ul className="pb-tree">
            <Tree node={DOM_TREE} path={DOM_PATH} step={step} />
          </ul>
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {step < 0
            ? 'Нажми «Клик по OK».'
            : step < max
              ? 'Событие поднимается…'
              : 'onClick у Card и App сработают, хотя в DOM модалка вне карточки. А document.addEventListener и проверки вида card.contains(e.target) видят DOM-путь — отсюда баги «клик снаружи закрывает модалку, открытую из меню».'}
        </div>
        <div className="viz-controls">
          <button className="btn btn-primary" onClick={() => setStep((s) => (s >= max ? -1 : s + 1))}>
            {step < 0 ? 'Клик по OK' : step >= max ? 'Сначала' : 'Дальше →'}
          </button>
        </div>
      </div>
    </figure>
  );
}
