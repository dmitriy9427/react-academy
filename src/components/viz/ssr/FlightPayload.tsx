import { useEffect, useState } from 'react';

/** Строки в порядке прихода по сети. */
const ROWS: { id: number; text: string; note: string }[] = [
  {
    id: 1,
    text: '1:I["./AddToCart.js",["chunk-cart.js"],"AddToCart"]',
    note: 'I — import: клиентский компонент. В payload нет его кода, только модуль и чанк, который браузер скачает сам. Пропсы для него придут в дереве, в строке 0.',
  },
  {
    id: 2,
    text: '2:"$Sreact.suspense"',
    note: 'Символ Suspense вынесен в отдельную строку, дальше на него ссылаются как "$2". $S — глобальный символ, Symbol.for(\'react.suspense\').',
  },
  {
    id: 0,
    text: '0:["$","main",null,{"children":[["$","h1",null,{"children":"Кофемолка"}],["$","p",null,{"children":"$$129"}],["$","$L1",null,{"productId":42}],["$","$2",null,{"fallback":["$","p",null,{"children":"Загрузка отзывов…"}],"children":"$L3"}]]}]',
    note: 'Корень — результат работы серверных компонентов. От ProductPage остались только теги и текст, его кода (и запроса к БД) в бандле нет. ["$", тип, ключ, пропсы] — элемент; "$$129" — экранированный доллар; "$L1" — тип из строки 1; "$L3" — дыра: отзывы ещё не готовы, Suspense показывает fallback.',
  },
  {
    id: 3,
    text: '3:["$","ul",null,{"children":[["$","li","r1",{"children":"Мелет ровно"}],["$","li","r2",{"children":"Шумновата"}]]}]',
    note: 'Сервер дождался async-компонента Reviews и дописал строку 3 в тот же ответ. Клиент ставит её на место $L3: fallback сменяется отзывами, а состояние AddToCart сохраняется — дерево обновляется, а не перезагружается.',
  },
];

type Node =
  | { kind: 'text'; text: string; row: number }
  | { kind: 'host'; tag: string; props: string; row: number; children: Node[] }
  | { kind: 'client'; name: string; chunk: string; props: string; row: number; moduleRow: number }
  | { kind: 'suspense'; row: number; typeRow: number; fallback: Node[]; children: Node[] }
  | { kind: 'pending'; id: number };

type Raw = unknown;

/** Упрощённый разбор Flight для этой схемы: каждый узел помнит, из какой строки пришёл. */
function build(arrived: Map<number, string>): Node[] {
  const parsed = new Map<number, { module?: [string, string[], string]; raw?: Raw }>();
  arrived.forEach((rest, id) => {
    parsed.set(id, rest[0] === 'I' ? { module: JSON.parse(rest.slice(1)) } : { raw: JSON.parse(rest) });
  });

  const ref = (s: string) => parseInt(s.replace(/^\$L?/, ''), 16);
  const propsText = (p: Record<string, unknown>) =>
    Object.entries(p)
      .filter(([k]) => k !== 'children' && k !== 'fallback')
      .map(([k, v]) => ` ${k}={${JSON.stringify(v)}}`)
      .join('');

  const walk = (v: Raw, row: number): Node[] => {
    if (v == null) return [];
    if (typeof v === 'string') {
      if (v.startsWith('$$')) return [{ kind: 'text', text: v.slice(1), row }];
      if (v.startsWith('$L')) {
        const id = ref(v);
        const r = parsed.get(id);
        return r?.raw !== undefined ? walk(r.raw, id) : [{ kind: 'pending', id }];
      }
      return [{ kind: 'text', text: v, row }];
    }
    if (!Array.isArray(v)) return [{ kind: 'text', text: String(v), row }];
    if (v[0] !== '$') return v.flatMap((x) => walk(x, row));

    const [, type, , props] = v as [string, string, string | null, Record<string, unknown>];
    if (type.startsWith('$L')) {
      const id = ref(type);
      const m = parsed.get(id)?.module;
      if (!m) return [{ kind: 'pending', id }];
      return [{ kind: 'client', name: m[2], chunk: m[1].join(', '), props: propsText(props), row, moduleRow: id }];
    }
    if (type.startsWith('$')) {
      const id = ref(type);
      return [
        {
          kind: 'suspense',
          row,
          typeRow: id,
          fallback: walk(props.fallback, row),
          children: walk(props.children, row),
        },
      ];
    }
    return [{ kind: 'host', tag: type, props: propsText(props), row, children: walk(props.children, row) }];
  };

  const root = parsed.get(0);
  return root?.raw !== undefined ? walk(root.raw, 0) : [];
}

function hasPending(nodes: Node[]): number | null {
  for (const n of nodes) {
    if (n.kind === 'pending') return n.id;
    if (n.kind === 'host' || n.kind === 'suspense') {
      const p = hasPending(n.children);
      if (p !== null) return p;
    }
  }
  return null;
}

function Tree({ nodes, sel }: { nodes: Node[]; sel: number | null }) {
  return (
    <ul className="fp-tree">
      {nodes.map((n, i) => (
        <TreeNode key={i} node={n} sel={sel} />
      ))}
    </ul>
  );
}

function TreeNode({ node: n, sel }: { node: Node; sel: number | null }) {
  if (n.kind === 'pending') {
    return <li className="fp-node pending">⏳ $L{n.id.toString(16)} — строка ещё не пришла</li>;
  }
  if (n.kind === 'text') {
    return <li className={`fp-node text ${sel === n.row ? 'hl' : ''}`}>«{n.text}»</li>;
  }
  if (n.kind === 'client') {
    const hl = sel === n.row || sel === n.moduleRow;
    return (
      <li className={`fp-node client ${hl ? 'hl' : ''}`}>
        <code>
          &lt;{n.name}
          {n.props} /&gt;
        </code>
        <span className="fp-badge client">JS: {n.chunk}</span>
      </li>
    );
  }
  if (n.kind === 'suspense') {
    const waiting = hasPending(n.children);
    const hl = sel === n.row || sel === n.typeRow;
    return (
      <li className={`fp-node suspense ${hl ? 'hl' : ''}`}>
        <code>&lt;Suspense&gt;</code>
        <span className={`fp-badge ${waiting === null ? 'ok' : 'warn'}`}>
          {waiting === null ? 'готово' : `fallback, ждём $L${waiting.toString(16)}`}
        </span>
        <Tree nodes={waiting === null ? n.children : n.fallback} sel={sel} />
      </li>
    );
  }
  return (
    <li className={`fp-node host ${sel === n.row ? 'hl' : ''}`}>
      <code>
        &lt;{n.tag}
        {n.props}&gt;
      </code>
      <Tree nodes={n.children} sel={sel} />
    </li>
  );
}

export function FlightPayload() {
  const [count, setCount] = useState(ROWS.length);
  const [sel, setSel] = useState<number | null>(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setCount((c) => Math.min(c + 1, ROWS.length)), 1100);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    if (count > 0) setSel(ROWS[count - 1].id);
    if (count >= ROWS.length) setPlaying(false);
  }, [playing, count]);

  const arrived = new Map<number, string>();
  ROWS.slice(0, count).forEach((r) => arrived.set(r.id, r.text.slice(r.text.indexOf(':') + 1)));
  const tree = build(arrived);
  const chunks = ROWS.slice(0, count).filter((r) => r.text.includes(':I['));
  const selRow = ROWS.find((r) => r.id === sel && ROWS.indexOf(r) < count);

  return (
    <figure className="viz fp">
      <figcaption className="viz-title">Flight payload: строки по сети → дерево на клиенте</figcaption>
      <div className="viz-controls fp-controls">
        <button className="btn" disabled={count === 0} onClick={() => setCount((c) => c - 1)}>
          ◀
        </button>
        <span className="fp-count">
          пришло строк: <b>{count}</b> из {ROWS.length}
        </span>
        <button className="btn" disabled={count === ROWS.length} onClick={() => setCount((c) => c + 1)}>
          ▶
        </button>
        <button
          className="btn"
          onClick={() => {
            setCount(0);
            setSel(null);
            setPlaying(true);
          }}
        >
          ▶ Проиграть поток
        </button>
      </div>

      <div className="fp-body">
        <div className="fp-payload" role="list" aria-label="строки payload">
          {ROWS.map((r, i) => (
            <button
              key={r.id}
              role="listitem"
              className={`fp-row ${i < count ? '' : 'future'} ${sel === r.id ? 'active' : ''}`}
              disabled={i >= count}
              onClick={() => setSel(r.id)}
            >
              {r.text}
            </button>
          ))}
        </div>
        <div className="fp-result">
          <div className="fp-label">дерево React на клиенте</div>
          {tree.length ? <Tree nodes={tree} sel={sel} /> : <div className="fp-empty">корня (строки 0) ещё нет</div>}
          <div className="fp-js">
            JS-бандл:{' '}
            {chunks.length ? (
              <b>chunk-cart.js — только AddToCart</b>
            ) : (
              <span>пока ничего</span>
            )}
            . Код ProductPage и Reviews на клиент не уходит.
          </div>
        </div>
      </div>
      <div className="viz-note">
        {selRow ? selRow.note : 'Нажми на строку payload слева, чтобы увидеть, какие узлы дерева она дала.'}
      </div>
    </figure>
  );
}
