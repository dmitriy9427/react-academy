import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ACTIONS,
  canDo,
  createEngine,
  INITIAL,
  jsxLines,
  reduce,
  sceneElement,
  type Action,
  type Engine,
  type Entry,
  type Inst,
  type Obj,
  type Phase,
  type SceneCtx,
  type SceneState,
} from './hostconfig';

// Урок 41/06: настоящий react-reconciler с host config — зеркалом R3F. Кнопки меняют JSX, React сам решает, какие методы
// host config вызвать; журнал показывает вызовы по фазам и что R3F сделал с объектами внутри каждого. Справа — два дерева:
// описания (`__r3f`, их создаёт createInstance) и объекты three (их создаёт подключение к сцене). Модель — hostconfig.ts,
// сверена с настоящим R3F 9 в hostconfig.test.ts. react-reconciler грузится лениво — только на этом уроке.

const PHASES: Record<Phase, { title: string; hint: string }> = {
  render: { title: 'Рендер', hint: 'чистая работа: React может её выбросить (Suspense, прерывание)' },
  mutation: { title: 'Коммит: мутации', hint: 'синхронно, без прерываний; здесь меняется сцена' },
  reset: { title: 'resetAfterCommit', hint: 'конец мутаций: R3F меняет пересоздаваемые объекты' },
  layout: { title: 'После мутаций: layout-эффекты', hint: 'рефы уже указывают на новые объекты' },
};

const BUTTONS: Action[][] = [
  ['addFirst', 'insertMiddle', 'addLast', 'lastToFirst', 'firstToLast', 'removeFirst', 'removeMiddle'],
  ['color', 'width', 'rerender', 'suspend', 'resolve', 'group', 'keep'],
];

type Row = { kind: 'entry'; e: Entry } | { kind: 'idle'; who: string[] };

/** Подряд идущие commitUpdate без изменений — одной строкой. */
function collapse(entries: Entry[]): Row[] {
  const rows: Row[] = [];
  for (const e of entries) {
    const idle = e.call.startsWith('commitUpdate') && e.effects.length === 1 && e.effects[0].startsWith('diffProps: изменений нет');
    const prev = rows[rows.length - 1];
    if (idle && prev?.kind === 'idle') prev.who.push(e.call.slice('commitUpdate('.length, -1));
    else if (idle) rows.push({ kind: 'idle', who: [e.call.slice('commitUpdate('.length, -1)] });
    else rows.push({ kind: 'entry', e });
  }
  return rows;
}

function callClass(call: string) {
  if (call.startsWith('createInstance') || call.startsWith('appendInitialChild')) return 'c-render';
  if (call.startsWith('remove')) return 'c-remove';
  if (call.startsWith('hide') || call.startsWith('unhide')) return 'c-hide';
  if (call.startsWith('commitUpdate')) return 'c-update';
  if (call.startsWith('resetAfterCommit')) return 'c-reset';
  return 'c-add';
}

function InstTree({ inst, depth = 0 }: { inst: Inst; depth?: number }): ReactNode {
  return (
    <>
      {inst.children.map((c) => (
        <div key={c.uid}>
          <div className={`rf-hc-node ${c.isHidden ? 'hidden' : ''}`} style={{ paddingLeft: depth * 14 }}>
            <span className="rf-hc-e">e{c.uid}</span> {`<${c.type}${c.props.name ? ` "${c.props.name}"` : ''}>`}{' '}
            <span className="rf-hc-arrow">→</span> <span className="rf-hc-id">{c.object ? `#${c.object.id}` : 'нет объекта'}</span>
            {c.isHidden && <span className="rf-hc-flag">isHidden</span>}
          </div>
          <InstTree inst={c} depth={depth + 1} />
        </div>
      ))}
    </>
  );
}

function ObjTree({ obj, depth = 0 }: { obj: Obj; depth?: number }): ReactNode {
  return (
    <>
      {obj.children.map((c) => (
        <div key={c.id}>
          <div className={`rf-hc-node ${c.visible ? '' : 'hidden'}`} style={{ paddingLeft: depth * 14 }}>
            <span className="rf-hc-id">
              {c.cls} #{c.id}
            </span>{' '}
            «{c.name}»{!c.visible && <span className="rf-hc-flag">visible = false</span>}
            {c.cls === 'Mesh' && (
              <div className="rf-hc-sub">
                geometry {c.geometry ? `#${c.geometry.id} (${c.geometry.args.join('×')})` : '— своя'} · material{' '}
                {c.material ? (
                  <>
                    #{c.material.id} <span className="rf-hc-swatch" style={{ background: c.material.color }} />
                  </>
                ) : (
                  '— своя'
                )}
              </div>
            )}
          </div>
          <ObjTree obj={c} depth={depth + 1} />
        </div>
      ))}
    </>
  );
}

export function HostConfigViz({ title }: { title?: string }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [s, setS] = useState<SceneState>(INITIAL);
  const [, setTick] = useState(0);
  const engine = useRef<Engine | null>(null);
  const pending = useRef<{ p: Promise<void>; resolve: () => void } | null>(null);
  const ctx = useRef<SceneCtx>({
    note: (t, p) => engine.current?.note(t, p),
    promise: () => {
      if (!pending.current) {
        let resolve!: () => void;
        const p = new Promise<void>((r) => (resolve = r));
        pending.current = { p, resolve };
      }
      return pending.current.p;
    },
  });

  const start = (mod: Parameters<typeof createEngine>[0], c: Parameters<typeof createEngine>[1]) => {
    pending.current?.resolve();
    pending.current = null;
    const e = createEngine(mod, c);
    e.onChange = () => setTick((t) => t + 1);
    engine.current = e;
    e.render(sceneElement(INITIAL, ctx.current), 'монтирование');
    setS(INITIAL);
  };

  const mods = useRef<[Parameters<typeof createEngine>[0], Parameters<typeof createEngine>[1]] | null>(null);
  useEffect(() => {
    if (mods.current) return;
    let alive = true;
    Promise.all([import('react-reconciler'), import('react-reconciler/constants')])
      .then(([r, c]) => {
        if (!alive) return;
        const Rec = ((r as { default?: unknown }).default ?? r) as Parameters<typeof createEngine>[0];
        const C = ((c as { default?: unknown }).default ?? c) as Parameters<typeof createEngine>[1];
        mods.current = [Rec, C];
        start(Rec, C);
        setReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  const doAction = (a: Action) => {
    const e = engine.current;
    if (!e || !canDo(s, a)) return;
    const next = reduce(s, a);
    if (a === 'resolve') {
      pending.current?.resolve();
      pending.current = null;
    }
    e.render(sceneElement(next, ctx.current), ACTIONS[a]);
    setS(next);
  };

  const e = engine.current;
  const batch = e?.batch() ?? 0;
  const entries = e ? e.log.filter((x) => x.batch === batch) : [];
  const head = entries[0];
  // Блоки фаз в порядке вызовов: после коммита React может снова рендерить (пре-рендер соседей в Suspense).
  const runs: Array<{ p: Phase; items: Entry[] }> = [];
  for (const x of entries) {
    if (x === head) continue;
    const last = runs[runs.length - 1];
    if (last && last.p === x.phase) last.items.push(x);
    else runs.push({ p: x.phase, items: [x] });
  }
  const byPhase = runs.map((r) => ({ p: r.p, rows: collapse(r.items) }));
  const disposed = e ? e.objects.filter((o) => o.disposed) : [];

  return (
    <figure className="viz rf-hc">
      <figcaption className="viz-title">{title ?? 'Host config R3F: что React вызывает и что R3F делает с объектами'}</figcaption>

      {!ready && <p className="viz-note">{failed ? 'Не удалось загрузить react-reconciler.' : 'Загружаем react-reconciler…'}</p>}

      {ready && e && (
        <>
          {BUTTONS.map((row, i) => (
            <div className="rf-fl-controls" key={i}>
              {row.map((a) => (
                <button key={a} className="btn btn-ghost" disabled={!canDo(s, a)} onClick={() => doAction(a)}>
                  {ACTIONS[a]}
                </button>
              ))}
              {i === 1 && (
                <button className="btn btn-ghost" onClick={() => mods.current && start(...mods.current)}>
                  сначала
                </button>
              )}
            </div>
          ))}

          <div className="rf-hc-cols">
            <div className="rf-js-col rf-hc-jsx">
              <div className="rf-js-h">JSX сейчас</div>
              <pre className="rf-js-code">
                {jsxLines(s).map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </pre>
            </div>
            <div className="rf-js-col">
              <div className="rf-js-h">
                Описания <code>__r3f</code> (экземпляры host config)
              </div>
              <div className="rf-hc-tree">
                <div className="rf-hc-node">
                  <span className="rf-hc-e">e0</span> сцена-контейнер → <span className="rf-hc-id">#0</span>
                </div>
                <InstTree inst={e.sceneInst} depth={1} />
              </div>
            </div>
            <div className="rf-js-col">
              <div className="rf-js-h">Объекты three</div>
              <div className="rf-hc-tree">
                <div className="rf-hc-node">
                  <span className="rf-hc-id">Scene #0</span>
                </div>
                <ObjTree obj={e.scene} depth={1} />
              </div>
              <div className="rf-hc-disposed">
                освобождены (<code>dispose()</code>): {disposed.length ? disposed.map((o) => `#${o.id}`).join(', ') : '—'}
              </div>
            </div>
          </div>

          <div className="rf-js-col rf-hc-log">
            <div className="rf-js-h">
              Журнал последнего действия: <strong>{head?.call}</strong>
            </div>
            {byPhase.map(({ p, rows }, k) => (
              <div key={k} className={`rf-hc-phase ph-${p}`}>
                <div className="rf-hc-ph-title">
                  {PHASES[p].title} <span className="rf-hc-ph-hint">— {PHASES[p].hint}</span>
                </div>
                <ol className="rf-hc-rows">
                  {rows.map((r, i) =>
                    r.kind === 'idle' ? (
                      <li key={i} className="rf-hc-row idle">
                        <code>commitUpdate</code> × {r.who.length} — <code>diffProps</code> пуст, ничего не делаем:{' '}
                        <span className="rf-hc-who">{r.who.join(', ')}</span>
                      </li>
                    ) : (
                      <li key={i} className={`rf-hc-row ${r.e.note ? 'note' : callClass(r.e.call)}`}>
                        <code>{r.e.call}</code>
                        {r.e.effects.length > 0 && (
                          <ul className="rf-hc-fx">
                            {r.e.effects.map((f, j) => (
                              <li key={j}>{f}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ),
                  )}
                </ol>
              </div>
            ))}
            {byPhase.length === 0 && <p className="viz-note">React не вызвал ни одного метода host config.</p>}
          </div>
        </>
      )}

      <p className="viz-note">
        Работает настоящий <code>react-reconciler</code> 0.34: порядок вызовов — его. Методы host config повторяют R3F 9 над игрушечными
        объектами (номер <code>#n</code> — порядок создания; сверено с настоящим R3F на 300 случайных цепочках). Обратите внимание: в фазе
        рендера объектов three нет — только описания <code>e…</code>; <code>commitUpdate</code> React 19 зовёт для каждого узла с новыми
        пропсами, а решает, менять ли что-то, <code>diffProps</code> R3F.
      </p>
    </figure>
  );
}
