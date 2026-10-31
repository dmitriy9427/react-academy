import { useState } from 'react';

/** Узел дерева: положение в «пламени» (left/width в %), глубина и собственное время рендера. */
interface PNode {
  id: string;
  label: string;
  depth: number;
  left: number;
  width: number;
  self: number;
}

const ROWS = ['Row 1', 'Row 2', 'Row 3', 'Row 4', 'Row 5'];

const NODES: PNode[] = [
  { id: 'App', label: 'App', depth: 0, left: 0, width: 100, self: 0.4 },
  { id: 'Header', label: 'Header', depth: 1, left: 0, width: 13, self: 0.3 },
  { id: 'NoteBox', label: 'NoteBox', depth: 1, left: 13, width: 15, self: 0.5 },
  { id: 'List', label: 'List', depth: 1, left: 28, width: 60, self: 0.6 },
  { id: 'Footer', label: 'Footer', depth: 1, left: 88, width: 12, self: 0.3 },
  ...ROWS.map((r, i) => ({ id: `r${i}`, label: r, depth: 2, left: 28 + i * 12, width: 12, self: 2.4 })),
];

type Action = 'type' | 'select' | 'tick';

interface Opts {
  memo: boolean;
  callback: boolean;
  colocate: boolean;
}

interface Commit {
  action: Action;
  reasons: Map<string, string>;
  time: number;
}

/** Модель React: кто перерисуется и почему при данном действии и настройках. */
function simulate(action: Action, o: Opts, selected: number, prevSelected: number): Map<string, string> {
  const why = new Map<string, string>();
  if (action === 'tick') {
    why.set('Footer', 'изменилось своё состояние (таймер)');
    return why;
  }
  if (action === 'type' && o.colocate) {
    why.set('NoteBox', 'изменилось своё состояние (черновик живёт внутри NoteBox)');
    return why;
  }
  why.set('App', action === 'type' ? 'изменилось состояние: draft' : 'изменилось состояние: selected');
  why.set('Header', 'родитель перерисовался (Header не в memo)');
  why.set('NoteBox', action === 'type' ? 'изменился проп value' : 'родитель перерисовался');
  why.set('Footer', 'родитель перерисовался');

  const onSelectNew = !o.callback;
  let listRenders = false;
  if (!o.memo) {
    listRenders = true;
    why.set('List', 'родитель перерисовался (без memo пропсы не сравниваются)');
  } else if (action === 'select') {
    listRenders = true;
    why.set('List', `memo: изменился проп selected${onSelectNew ? ' и onSelect (новая функция)' : ''}`);
  } else if (onSelectNew) {
    listRenders = true;
    why.set('List', 'memo не помог: onSelect — новая функция на каждый рендер App');
  }
  if (!listRenders) return why;

  ROWS.forEach((_, i) => {
    const id = `r${i}`;
    if (!o.memo) {
      why.set(id, 'родитель перерисовался');
      return;
    }
    const selChanged = action === 'select' && (i === selected || i === prevSelected) && selected !== prevSelected;
    if (selChanged) why.set(id, 'memo: изменился проп isSelected');
    else if (onSelectNew) why.set(id, 'memo не помог: onSelect — новая ссылка');
  });
  return why;
}

const ACTION_LABEL: Record<Action, string> = {
  type: 'ввод в заметку',
  select: 'выбор строки',
  tick: 'тик таймера',
};

/** Профайлер в миниатюре: «пламя» рендера, причины и длительность коммитов. */
export function RenderProfiler() {
  const [opts, setOpts] = useState<Opts>({ memo: false, callback: false, colocate: false });
  const [selected, setSelected] = useState(0);
  const [commits, setCommits] = useState<Commit[]>([]);
  const [view, setView] = useState<number | null>(null);

  function act(action: Action) {
    let next = selected;
    if (action === 'select') next = (selected + 1) % ROWS.length;
    const reasons = simulate(action, opts, next, selected);
    const time = NODES.filter((n) => reasons.has(n.id)).reduce((s, n) => s + n.self, 0) + (opts.memo ? 0.05 * 6 : 0);
    setSelected(next);
    setCommits((c) => [...c, { action, reasons, time }].slice(-12));
    setView(null);
  }

  function toggle(key: keyof Opts) {
    setOpts((o) => ({ ...o, [key]: !o[key] }));
    setCommits([]);
    setView(null);
  }

  const shown = view !== null ? commits[view] : commits[commits.length - 1];
  const maxTime = Math.max(14, ...commits.map((c) => c.time));
  const total = NODES.reduce((s, n) => s + n.self, 0);

  return (
    <figure className="viz pf">
      <figcaption className="viz-title">Профайлер: кто отрендерился в коммите и почему</figcaption>
      <div className="pf-opts">
        <label className="cm-check">
          <input type="checkbox" checked={opts.memo} onChange={() => toggle('memo')} /> memo(List) и memo(Row)
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={opts.callback} onChange={() => toggle('callback')} /> useCallback для onSelect
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={opts.colocate} onChange={() => toggle('colocate')} /> черновик внутри NoteBox
        </label>
      </div>
      <div className="viz-controls pf-actions">
        <button className="btn" onClick={() => act('type')}>
          Напечатать букву в заметке
        </button>
        <button className="btn" onClick={() => act('select')}>
          Выбрать следующую строку
        </button>
        <button className="btn" onClick={() => act('tick')}>
          Тик таймера в Footer
        </button>
      </div>

      <div className="pf-commits" aria-label="Коммиты">
        <span className="pf-commits-label">коммиты</span>
        <div className="pf-commit-bars">
          {commits.length === 0 && <span className="pf-empty">пока пусто — нажми действие</span>}
          {commits.map((c, i) => {
            const active = shown === c;
            const tone = c.time > 8 ? 'slow' : c.time > 3 ? 'mid' : 'fast';
            return (
              <button
                key={i}
                className={`pf-commit ${tone} ${active ? 'on' : ''}`}
                style={{ height: `${Math.max(10, (c.time / maxTime) * 100)}%` }}
                onClick={() => setView(i)}
                title={`${ACTION_LABEL[c.action]}: ${c.time.toFixed(1)} мс`}
                aria-label={`Коммит ${i + 1}: ${ACTION_LABEL[c.action]}, ${c.time.toFixed(1)} мс`}
              />
            );
          })}
        </div>
      </div>

      <div className="pf-flame" role="img" aria-label="Flame-график рендера">
        {[0, 1, 2].map((depth) => (
          <div key={depth} className="pf-lane">
            {NODES.filter((n) => n.depth === depth).map((n) => {
              const rendered = shown ? shown.reasons.has(n.id) : false;
              const isSel = n.id === `r${selected}`;
              return (
                <div
                  key={n.id}
                  className={`pf-bar ${shown ? (rendered ? (n.self > 1 ? 'hot' : 'warm') : 'skip') : 'idle'}`}
                  style={{ left: `${n.left}%`, width: `${n.width}%` }}
                  title={shown ? (shown.reasons.get(n.id) ?? 'не рендерился в этом коммите') : n.label}
                >
                  <span>
                    {n.label}
                    {isSel && depth === 2 ? ' ★' : ''}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="pf-why">
        {shown ? (
          <>
            <div className="pf-why-head">
              Коммит «{ACTION_LABEL[shown.action]}»: отрендерено {shown.reasons.size} из {NODES.length}, ≈{shown.time.toFixed(1)} мс
              (полный рендер ≈{total.toFixed(1)} мс)
            </div>
            <ul>
              {NODES.filter((n) => shown.reasons.has(n.id)).map((n) => (
                <li key={n.id}>
                  <code>{n.label}</code> — {shown.reasons.get(n.id)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <span className="pf-empty">Серые полосы — компонент в этом коммите не рендерился. Цветные — рендерился; Row дорогие.</span>
        )}
      </div>
      <div className="viz-note">
        {!opts.memo && !opts.colocate
          ? 'Без оптимизаций буква в заметке перерисовывает всё дерево, включая дорогие строки. Попробуй сначала только memo — и посмотри, почему он не срабатывает.'
          : opts.memo && !opts.callback && !opts.colocate
            ? 'memo без стабильного onSelect бесполезен: стрелочная функция в App новая на каждый рендер, сравнение пропсов всегда «изменилось». Платим за сравнение и всё равно рендерим.'
            : opts.colocate && !opts.memo
              ? 'Колокация без единого memo: состояние черновика переехало вниз, и его изменения больше не касаются App и списка. Часто это лучшая «оптимизация».'
              : 'Теперь выбор строки перерисовывает только две строки — старую и новую выбранную. Наведи на полосу, чтобы увидеть причину рендера.'}
      </div>
    </figure>
  );
}
