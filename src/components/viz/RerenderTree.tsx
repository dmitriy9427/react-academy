import { useRef, useState } from 'react';

interface Node {
  id: string;
  label: string;
  children?: Node[];
  /** Читает контекст Theme */
  consumer?: boolean;
}

const TREE: Node = {
  id: 'app',
  label: 'App',
  children: [
    { id: 'header', label: 'Header', children: [{ id: 'avatar', label: 'Avatar', consumer: true }] },
    {
      id: 'page',
      label: 'Page',
      children: [
        { id: 'filters', label: 'Filters' },
        {
          id: 'list',
          label: 'ProductList',
          children: [
            { id: 'card1', label: 'Card' },
            { id: 'card2', label: 'Card' },
          ],
        },
      ],
    },
    { id: 'footer', label: 'Footer', consumer: true },
  ],
};

function collect(node: Node, out: Node[] = []): Node[] {
  out.push(node);
  node.children?.forEach((c) => collect(c, out));
  return out;
}
const ALL = collect(TREE);

/**
 * Интерактивное дерево компонентов: «setState» в узле перерендеривает его и всех потомков,
 * кроме обёрнутых в memo (их пропсы не изменились). Узлы с ◆ читают контекст.
 */
export function RerenderTree() {
  const [memo, setMemo] = useState<Record<string, boolean>>({});
  const [counts, setCounts] = useState<Record<string, number>>(() => Object.fromEntries(ALL.map((n) => [n.id, 1])));
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const [last, setLast] = useState('Нажми «setState» на любом компоненте или смени тему');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const apply = (rendered: Set<string>, message: string) => {
    setCounts((c) => {
      const next = { ...c };
      rendered.forEach((id) => (next[id] += 1));
      return next;
    });
    setFlash(rendered);
    setLast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFlash(new Set()), 900);
  };

  const update = (start: Node) => {
    const rendered = new Set<string>();
    const walk = (node: Node, isRoot: boolean) => {
      if (!isRoot && memo[node.id]) return; // memo: пропсы те же — поддерево пропущено
      rendered.add(node.id);
      node.children?.forEach((c) => walk(c, false));
    };
    walk(start, true);
    const skipped = collect(start).length - rendered.size;
    apply(rendered, `${start.label}: перерендерено компонентов — ${rendered.size}${skipped ? `, пропущено благодаря memo — ${skipped}` : ''}.`);
  };

  const changeTheme = () => {
    // провайдер в App: обычные потомки рендерятся из-за App, а потребители контекста — даже внутри memo
    const rendered = new Set<string>();
    const walk = (node: Node, isRoot: boolean, blocked: boolean) => {
      const skipHere = !isRoot && memo[node.id];
      const nowBlocked = blocked || skipHere;
      if (!nowBlocked || node.consumer) rendered.add(node.id);
      node.children?.forEach((c) => walk(c, false, nowBlocked));
    };
    walk(TREE, true, false);
    apply(rendered, 'Смена темы в контексте: потребители (◆) перерендерились, даже если они внутри memo-поддерева.');
  };

  const render = (node: Node) => (
    <li key={node.id}>
      <div className={`rt-node ${flash.has(node.id) ? 'flash' : ''} ${memo[node.id] ? 'memo' : ''}`}>
        <span className="rt-label">
          {memo[node.id] && <span className="rt-memo">memo</span>}
          {node.label}
          {node.consumer && <span title="useContext(Theme)"> ◆</span>}
        </span>
        <span className="rt-count" title="Сколько раз отрендерен">
          {counts[node.id]}
        </span>
        <button className="rt-btn" onClick={() => update(node)}>
          setState
        </button>
        {node.id !== 'app' && (
          <label className="rt-toggle">
            <input type="checkbox" checked={!!memo[node.id]} onChange={(e) => setMemo((m) => ({ ...m, [node.id]: e.target.checked }))} />
            memo
          </label>
        )}
      </div>
      {node.children && <ul>{node.children.map(render)}</ul>}
    </li>
  );

  return (
    <figure className="viz rerender-tree">
      <figcaption className="viz-title">Кто перерендерится?</figcaption>
      <ul className="rt-tree">{render(TREE)}</ul>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {last}
        </div>
        <div className="viz-controls">
          <button className="btn" onClick={changeTheme}>
            Сменить тему (context)
          </button>
          <button className="btn btn-ghost" onClick={() => setCounts(Object.fromEntries(ALL.map((n) => [n.id, 1])))}>
            Сбросить счётчики
          </button>
        </div>
      </div>
    </figure>
  );
}
