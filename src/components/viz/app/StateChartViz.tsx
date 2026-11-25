import { useEffect, useState } from 'react';
import { assign, createActor, fromPromise, setup, type AnyStateMachine } from 'xstate';

/*
 * Живая диаграмма автомата `checkoutMachine` из урока 10/10 на настоящем XState 5.
 * Автомат — тот же, что в песочнице `checkoutDemo`; подменён только актор `pay` (через `provide`):
 * вместо фейкового API — «сервер», которым управляет переключатель (успех / ошибка / молчит).
 * Журнал строится из `inspect`: на каждый микрошаг XState сообщает, какие переходы сработали,
 * а exit/действия/entry берутся из определений узлов этого же автомата.
 */

const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => {
        const e = event as { field: 'city' | 'street'; value: string };
        return { ...context.address, [e.field]: e.value };
      },
    }),
    countAttempt: assign({ attempts: ({ context }) => context.attempts + 1 }),
    saveOrder: assign({ orderNumber: ({ event }) => (event as unknown as { output: { number: string } }).output.number, error: null }),
    saveError: assign({ error: ({ event }) => ((event as unknown as { error: Error }).error).message }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
    noAttemptsLeft: ({ context }) => context.attempts >= 3,
  },
  actors: {
    pay: fromPromise<{ number: string }, { items: Item[] }>(async () => ({ number: '' })),
  },
  delays: { payTimeout: 3000 },
  types: {} as {
    context: Ctx;
    input: { items: Item[] };
    events:
      | { type: 'NEXT' }
      | { type: 'BACK' }
      | { type: 'CANCEL' }
      | { type: 'RETRY' }
      | { type: 'SET_ADDRESS'; field: 'city' | 'street'; value: string };
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input.items, address: { city: '', street: '' }, attempts: 0, orderNumber: null, error: null }),
  states: {
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: { on: { BACK: 'cart', SET_ADDRESS: { actions: 'setAddress' }, NEXT: { target: 'payment', guard: 'addressOk' } } },
    payment: {
      initial: 'paying',
      entry: assign({ attempts: 0, error: null }),
      on: { CANCEL: 'shipping' },
      states: {
        paying: {
          entry: 'countAttempt',
          invoke: {
            src: 'pay',
            input: ({ context }) => ({ items: context.items }),
            onDone: { target: '#checkout.done', actions: 'saveOrder' },
            onError: { target: 'failed', actions: 'saveError' },
          },
          after: { payTimeout: { target: 'failed', actions: assign({ error: 'Таймаут' }) } },
        },
        failed: {
          always: { guard: 'noAttemptsLeft', target: 'exhausted' },
          on: { RETRY: 'paying' },
        },
        exhausted: {},
      },
    },
    done: { type: 'final' },
  },
});

interface Item {
  productId: number;
  title: string;
  price: number;
  qty: number;
}
interface Ctx {
  items: Item[];
  address: { city: string; street: string };
  attempts: number;
  orderNumber: string | null;
  error: string | null;
}

const ITEMS: Item[] = [
  { productId: 6, title: 'Wave Buds', price: 5000, qty: 2 },
  { productId: 8, title: 'Orbit Watch', price: 15000, qty: 1 },
];
const PAY_TIMEOUT = 3000;
const SERVER_MS = 1000;

type Server = 'ok' | 'fail' | 'silent';
type ReqStatus = 'идёт' | 'успех' | 'ошибка' | 'отменён (abort)';
interface Req {
  n: number;
  status: ReqStatus;
}
interface Row {
  group: number;
  event: string;
  from: string;
  to: string;
  exit: string[];
  actions: string[];
  entry: string[];
  edge: string | null;
  rejected?: boolean;
}

type Snap = ReturnType<ReturnType<typeof createActor<typeof checkoutMachine>>['getSnapshot']>;

interface Model {
  actor: ReturnType<typeof createActor<typeof checkoutMachine>>;
  rows: Row[];
  reqs: Req[];
  payingSince: number | null;
}

// ── разбор значения состояния и действий ────────────────────────────────────────────

/** Активные узлы по значению: 'cart' → ['checkout.cart'], {payment:'paying'} → ['checkout.payment', 'checkout.payment.paying']. */
function activeIds(value: unknown, prefix = 'checkout'): string[] {
  if (typeof value === 'string') return [`${prefix}.${value}`];
  const out: string[] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out.push(`${prefix}.${k}`, ...activeIds(v, `${prefix}.${k}`));
  }
  return out;
}
const short = (id: string) => id.replace(/^checkout\./, '');
const depth = (id: string) => id.split('.').length;
const showValue = (v: unknown) => (typeof v === 'string' ? v : activeIds(v).map(short).at(-1)!);

type ActionLike = string | { type?: string };
const actType = (a: ActionLike) => (typeof a === 'string' ? a : (a.type ?? '?'));

function nodeOf(machine: AnyStateMachine, id: string) {
  return machine.getStateNodeById(id) as unknown as {
    entry: ActionLike[];
    exit: ActionLike[];
    invoke: { src: string }[];
  };
}

function entryLabels(machine: AnyStateMachine, id: string): string[] {
  const n = nodeOf(machine, id);
  const out = n.entry.map((a) => {
    const t = actType(a);
    if (t === 'xstate.assign') return 'assign(attempts = 0, error = null)';
    if (t === 'xstate.raise') return 'таймер payTimeout 3 с';
    return t;
  });
  for (const inv of n.invoke) out.push(`запуск ${inv.src}`);
  return out.length ? [`${id.split('.').at(-1)}: ${out.join(', ')}`] : [];
}
function exitLabels(machine: AnyStateMachine, id: string): string[] {
  const n = nodeOf(machine, id);
  const out = n.exit.map((a) => (actType(a) === 'xstate.cancel' ? 'снять таймер' : actType(a)));
  for (const inv of n.invoke) out.push(`стоп актора ${inv.src}`);
  return out.length ? [`${id.split('.').at(-1)}: ${out.join(', ')}`] : [];
}

function eventKind(type: string): string {
  if (type === '') return 'always';
  if (type.startsWith('xstate.done.actor')) return 'onDone';
  if (type.startsWith('xstate.error.actor')) return 'onError';
  if (type.startsWith('xstate.after')) return 'after';
  return type;
}
function eventLabel(e: { type: string; field?: string; value?: string }): string {
  const k = eventKind(e.type);
  if (k === 'onDone' || k === 'onError') return `${k} (pay)`;
  if (k === 'after') return 'after payTimeout';
  if (k === 'SET_ADDRESS') return `SET_ADDRESS ${e.field}=${JSON.stringify(e.value)}`;
  return k;
}

/** Стрелка на схеме по «откуда» и «каким событием». */
const EDGE_BY: Record<string, string> = {
  'cart|NEXT': 'next1',
  'shipping|BACK': 'back',
  'shipping|SET_ADDRESS': 'setaddr',
  'shipping|NEXT': 'next2',
  'payment|CANCEL': 'cancel',
  'payment.paying|onError': 'error',
  'payment.paying|after': 'timeout',
  'payment.paying|onDone': 'done',
  'payment.failed|RETRY': 'retry',
  'payment.failed|always': 'always',
};

// ── модель: актор + журнал ──────────────────────────────────────────────────────────

function createModel(items: Item[], serverOf: () => Server, onChange: () => void): Model {
  const model: Model = { actor: null!, rows: [], reqs: [], payingSince: null };
  let group = 0;
  let pending: { label: string; from: string } | null = null;
  let steps = 0;
  let prev: unknown = 'cart';

  const pay = fromPromise<{ number: string }, { items: Item[] }>(({ signal }) => {
    const req: Req = { n: model.reqs.length + 1, status: 'идёт' };
    model.reqs = [...model.reqs, req].slice(-4);
    const mode = serverOf();
    const set = (s: ReqStatus) => {
      req.status = s;
      model.reqs = [...model.reqs];
      onChange();
    };
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      if (mode !== 'silent') {
        timer = setTimeout(() => {
          if (mode === 'ok') {
            set('успех');
            resolve({ number: `A-${1030 + req.n}` });
          } else {
            set('ошибка');
            reject(new Error('Карта отклонена'));
          }
        }, SERVER_MS);
      }
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        if (req.status === 'идёт') set('отменён (abort)');
        reject(new Error('aborted'));
      });
    });
  });

  const machine = checkoutMachine.provide({ actors: { pay } });

  model.actor = createActor(machine, {
    input: { items },
    inspect: (ev) => {
      const actor = model.actor;
      if (!actor || ev.actorRef !== actor) return;
      if (ev.type === '@xstate.event') {
        if (ev.event.type === 'xstate.init' || ev.event.type === 'xstate.stop') {
          pending = null;
          return;
        }
        group++;
        steps = 0;
        pending = { label: eventLabel(ev.event as { type: string }), from: showValue(prev) };
      } else if (ev.type === '@xstate.microstep') {
        steps++;
        const next = (ev.snapshot as unknown as { value: unknown }).value;
        const before = activeIds(prev);
        const after = activeIds(next);
        const exited = before.filter((id) => !after.includes(id)).sort((a, b) => depth(b) - depth(a));
        const entered = after.filter((id) => !before.includes(id)).sort((a, b) => depth(a) - depth(b));
        const t = (ev as unknown as { _transitions: { source: { id: string }; eventType: string; actions: ActionLike[] }[] })
          ._transitions[0];
        const kind = eventKind(t.eventType);
        const actions = t.actions.map((a) => (actType(a) === 'xstate.assign' ? "assign(error = 'Таймаут')" : actType(a)));
        model.rows.push({
          group,
          event: kind === 'always' ? 'always (без события)' : (pending?.label ?? kind),
          from: showValue(prev),
          to: showValue(next),
          exit: exited.flatMap((id) => exitLabels(machine, id)),
          actions,
          entry: entered.flatMap((id) => entryLabels(machine, id)),
          edge: EDGE_BY[`${short(t.source.id)}|${kind}`] ?? null,
        });
        if (entered.includes('checkout.payment.paying')) model.payingSince = performance.now();
        if (exited.includes('checkout.payment.paying')) model.payingSince = null;
        prev = next;
      } else if (ev.type === '@xstate.snapshot' && pending) {
        if (steps === 0) {
          model.rows.push({
            group,
            event: pending.label,
            from: pending.from,
            to: pending.from,
            exit: [],
            actions: [],
            entry: [],
            edge: null,
            rejected: true,
          });
        }
        pending = null;
        model.rows = model.rows.slice(-8);
        onChange();
      }
    },
  });
  model.actor.subscribe({ next: onChange, error: () => {} });
  model.actor.start();
  return model;
}

// ── схема ───────────────────────────────────────────────────────────────────────────

interface Box {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
const BOXES: Box[] = [
  { id: 'checkout.cart', label: 'cart', x: 14, y: 52, w: 104, h: 46 },
  { id: 'checkout.shipping', label: 'shipping', x: 196, y: 52, w: 112, h: 46 },
  { id: 'checkout.payment.paying', label: 'paying', x: 384, y: 62, w: 110, h: 52 },
  { id: 'checkout.payment.failed', label: 'failed', x: 594, y: 62, w: 104, h: 52 },
  { id: 'checkout.payment.exhausted', label: 'exhausted', x: 594, y: 178, w: 104, h: 46 },
  { id: 'checkout.done', label: 'done', x: 196, y: 262, w: 112, h: 46 },
];
const PAYMENT = { x: 360, y: 14, w: 352, h: 230 };

interface Edge {
  id: string;
  d: string;
  label: string;
  lx: number;
  ly: number;
  anchor?: 'start' | 'middle' | 'end';
}
const EDGES: Edge[] = [
  { id: 'next1', d: 'M118,66 L194,66', label: 'NEXT [hasItems]', lx: 156, ly: 44 },
  { id: 'back', d: 'M196,86 L120,86', label: 'BACK', lx: 156, ly: 104 },
  { id: 'setaddr', d: 'M232,52 C222,18 282,18 272,50', label: 'SET_ADDRESS', lx: 252, ly: 16 },
  { id: 'next2', d: 'M308,66 L382,74', label: 'NEXT [addressOk]', lx: 334, ly: 50 },
  { id: 'cancel', d: 'M360,140 C330,140 270,130 258,100', label: 'CANCEL', lx: 300, ly: 150 },
  { id: 'error', d: 'M494,72 L592,72', label: 'onError', lx: 543, ly: 66 },
  { id: 'retry', d: 'M594,90 L496,90', label: 'RETRY', lx: 545, ly: 85 },
  { id: 'timeout', d: 'M494,106 L592,106', label: 'after 3 с', lx: 543, ly: 123 },
  { id: 'always', d: 'M646,114 L646,176', label: 'always', lx: 640, ly: 142, anchor: 'end' },
  { id: 'done', d: 'M420,114 C420,200 380,285 310,285', label: 'onDone', lx: 410, ly: 216, anchor: 'end' },
];
const ALWAYS_GUARD = { x: 640, y: 156, text: '[noAttemptsLeft]' };

// ── компонент ───────────────────────────────────────────────────────────────────────

const SERVERS: { id: Server; label: string }[] = [
  { id: 'ok', label: 'отвечает успехом за 1 с' },
  { id: 'fail', label: 'отвечает ошибкой за 1 с' },
  { id: 'silent', label: 'молчит (дольше payTimeout)' },
];

/** Автомат оформления заказа живьём: текущее состояние, доступные события, переходы и порядок действий. */
export function StateChartViz() {
  const [server, setServer] = useState<Server>('ok');
  const [empty, setEmpty] = useState(false);
  const [gen, setGen] = useState(0);
  const [model, setModel] = useState<Model | null>(null);
  const [, setTick] = useState(0);

  // режим сервера читается актором pay в момент запроса: актор из-за смены режима не пересоздаётся
  const [serverBox] = useState(() => ({ current: 'ok' as Server }));
  const pickServer = (s: Server) => {
    serverBox.current = s;
    setServer(s);
  };

  // актор создаётся в эффекте и останавливается при уборке: в StrictMode первый экземпляр просто остановится
  useEffect(() => {
    const m = createModel(empty ? [] : ITEMS, () => serverBox.current, () => setTick((t) => t + 1));
    setModel(m);
    return () => {
      m.actor.stop();
    };
  }, [gen, empty, serverBox]);

  // обратный отсчёт таймера payTimeout, пока автомат в paying
  const [now, setNow] = useState(0);
  const paying = model?.payingSince != null;
  useEffect(() => {
    if (!paying) return;
    let raf = 0;
    const loop = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paying]);

  if (!model) return <figure className="viz state-chart" />;
  const snap: Snap = model.actor.getSnapshot();
  const ctx = snap.context;
  const active = activeIds(snap.value);
  const lastGroup = model.rows.at(-1)?.group;
  const hot = new Set(model.rows.filter((r) => r.group === lastGroup && r.edge).map((r) => r.edge!));
  const send = (e: Parameters<typeof model.actor.send>[0]) => model.actor.send(e);
  const can = (e: Parameters<Snap['can']>[0]) => snap.can(e);
  const left = model.payingSince != null ? Math.max(0, PAY_TIMEOUT - (now - model.payingSince)) : 0;

  function fillAddress() {
    send({ type: 'SET_ADDRESS', field: 'city', value: 'Казань' });
    send({ type: 'SET_ADDRESS', field: 'street', value: 'Баумана 1' });
  }

  return (
    <figure className="viz state-chart">
      <figcaption className="viz-title">checkoutMachine живьём: состояние, события и порядок действий</figcaption>

      <div className="viz-controls">
        <span className="muted small">Сервер оплаты:</span>
        {SERVERS.map((s) => (
          <button key={s.id} className={`chip ${server === s.id ? 'active' : ''}`} onClick={() => pickServer(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="sc-scroll">
        <svg className="sc-svg" viewBox="0 0 720 320" role="img" aria-label="Диаграмма состояний оформления заказа">
          <defs>
            <marker id="sc-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="sc-arrowhead" />
            </marker>
            <marker id="sc-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="sc-arrowhead hot" />
            </marker>
          </defs>

          <g className={`sc-parent ${active.includes('checkout.payment') ? 'active' : ''}`}>
            <rect x={PAYMENT.x} y={PAYMENT.y} width={PAYMENT.w} height={PAYMENT.h} rx={12} />
            <text x={PAYMENT.x + 12} y={PAYMENT.y + 20} className="sc-name">
              payment
            </text>
            <text x={PAYMENT.x + 82} y={PAYMENT.y + 20} className="sc-note">
              entry: attempts = 0
            </text>
          </g>

          {EDGES.map((e) => (
            <g key={e.id} className={`sc-edge ${hot.has(e.id) ? 'hot' : ''}`}>
              <path d={e.d} markerEnd={`url(#${hot.has(e.id) ? 'sc-arrow-hot' : 'sc-arrow'})`} />
              <text x={e.lx} y={e.ly} textAnchor={e.anchor ?? 'middle'}>
                {e.label}
              </text>
            </g>
          ))}
          <text x={ALWAYS_GUARD.x} y={ALWAYS_GUARD.y} textAnchor="end" className="sc-note">
            {ALWAYS_GUARD.text}
          </text>

          {BOXES.map((b) => {
            const on = active.includes(b.id);
            const isPaying = b.id === 'checkout.payment.paying' && on;
            return (
              <g key={b.id} className={`sc-node ${on ? 'active' : ''}`} transform={`translate(${b.x},${b.y})`}>
                <rect width={b.w} height={b.h} rx={10} />
                {b.id === 'checkout.done' && <rect x={4} y={4} width={b.w - 8} height={b.h - 8} rx={7} className="sc-final" />}
                <text x={b.w / 2} y={isPaying ? 20 : b.h / 2 + 5} textAnchor="middle" className="sc-name">
                  {b.label}
                </text>
                {isPaying && (
                  <>
                    <text x={b.w / 2} y={36} textAnchor="middle" className="sc-note">
                      таймер {(left / 1000).toFixed(1).replace('.', ',')} с
                    </text>
                    <rect x={8} y={42} width={(b.w - 16) * (left / PAY_TIMEOUT)} height={4} rx={2} className="sc-bar" />
                  </>
                )}
              </g>
            );
          })}
          <circle cx={8} cy={75} r={4} className="sc-initial" />
          <text x={4} y={44} className="sc-note">
            initial
          </text>
        </svg>
      </div>

      <div className="sc-panel">
        <div className="sc-events">
          <div className="sc-row">
            <button className="btn" disabled={!can({ type: 'NEXT' })} onClick={() => send({ type: 'NEXT' })}>
              NEXT{snap.matches('shipping') ? ' (Оплатить)' : ''}
            </button>
            <button className="btn" disabled={!can({ type: 'BACK' })} onClick={() => send({ type: 'BACK' })}>
              BACK
            </button>
            <button className="btn" disabled={!can({ type: 'RETRY' })} onClick={() => send({ type: 'RETRY' })}>
              RETRY
            </button>
            <button className="btn" disabled={!can({ type: 'CANCEL' })} onClick={() => send({ type: 'CANCEL' })}>
              CANCEL
            </button>
          </div>
          <div className="sc-row">
            {(['city', 'street'] as const).map((field) => (
              <label key={field} className="sc-field">
                <code>SET_ADDRESS {field}</code>
                <input
                  className="sc-input"
                  value={ctx.address[field]}
                  disabled={!can({ type: 'SET_ADDRESS', field, value: '' })}
                  onChange={(e) => send({ type: 'SET_ADDRESS', field, value: e.target.value })}
                />
              </label>
            ))}
            <button className="chip" disabled={!can({ type: 'SET_ADDRESS', field: 'city', value: '' })} onClick={fillAddress}>
              Казань, Баумана 1
            </button>
          </div>
          <div className="sc-row small">
            <button className={`chip ${empty ? 'active' : ''}`} onClick={() => setEmpty((v) => !v)}>
              {empty ? 'корзина пуста' : `в корзине ${ITEMS.length} товара`}
            </button>
            <button className="btn" onClick={() => setGen((g) => g + 1)}>
              Сначала
            </button>
            <span className="muted">серые кнопки — snapshot.can(событие) = false</span>
          </div>
        </div>

        <dl className="sc-context">
          <dt>value</dt>
          <dd>
            <code>{JSON.stringify(snap.value)}</code>
            {snap.status === 'done' && <span className="sc-done"> status: done</span>}
          </dd>
          <dt>attempts</dt>
          <dd>
            <code>{ctx.attempts}</code> <span className="muted">из 3</span>
          </dd>
          <dt>error</dt>
          <dd>
            <code>{JSON.stringify(ctx.error)}</code>
          </dd>
          <dt>address</dt>
          <dd>
            <code>{JSON.stringify(ctx.address)}</code>
          </dd>
          <dt>orderNumber</dt>
          <dd>
            <code>{JSON.stringify(ctx.orderNumber)}</code>
          </dd>
          <dt>запросы pay</dt>
          <dd>
            {model.reqs.length === 0 ? (
              <span className="muted">не было</span>
            ) : (
              model.reqs.map((r) => (
                <span key={r.n} className={`sc-req ${r.status === 'идёт' ? 'live' : ''}`}>
                  #{r.n} {r.status}
                </span>
              ))
            )}
          </dd>
        </dl>
      </div>

      <div className="sc-log" aria-live="polite">
        {model.rows.length === 0 ? (
          <span className="muted">Журнал: событие → было → стало → что выполнилось (exit, действия перехода, entry).</span>
        ) : (
          model.rows.map((r, i) => (
            <div key={i} className={`${r.group === lastGroup ? 'last' : ''} ${r.rejected ? 'rejected' : ''}`}>
              <b>{r.event}</b>: {r.from} → {r.to}
              {r.rejected ? (
                <span> · не принято: guard = false или события нет в этом состоянии</span>
              ) : (
                <span className="sc-acts">
                  {r.exit.length > 0 && <> · exit: {r.exit.join('; ')}</>}
                  {r.actions.length > 0 && <> · действия: {r.actions.join(', ')}</>}
                  {r.entry.length > 0 && <> · entry: {r.entry.join('; ')}</>}
                  {r.exit.length + r.actions.length + r.entry.length === 0 && <> · без действий</>}
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </figure>
  );
}

