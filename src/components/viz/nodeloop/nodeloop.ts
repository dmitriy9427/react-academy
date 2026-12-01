/**
 * Модель цикла Node по шагам (29/01): фазы витка, очереди nextTick и микрозадач, часы.
 * Правила — те же, что в эталоне `createLoop` урока (виртуальное время, срок таймера = now + max(1, delay),
 * после каждого колбэка опустошаются nextTick, затем микрозадачи; фазы poll и check берут только то,
 * что было в очереди до начала фазы). Два добавления ради наглядности:
 *  - `ripe: false` — к первому витку прошло меньше 1 мс, таймер на 0 мс ещё не созрел;
 *  - у I/O есть `wait` — сколько фаз poll пройдёт, пока операция закончится (чтение файла в пуле потоков).
 */

export type Phase = 'timers' | 'pending' | 'poll' | 'check' | 'close';
export type Where = 'main' | 'tick' | 'micro' | Phase | 'end';
export type OpKind = 'log' | 'timeout' | 'immediate' | 'tick' | 'micro' | 'io';

export interface Op {
  kind: OpKind;
  /** Строка кода (с 1) */
  line: number;
  /** Для `log`: что печатает */
  text?: string;
  /** Для `timeout` */
  delay?: number;
  /** Для `io`: через сколько фаз poll готов колбэк (по умолчанию 1 — в ближайшей) */
  wait?: number;
  /** Имя колбэка на схеме; по умолчанию — что он печатает первым */
  label?: string;
  body?: Op[];
}

export interface Scenario {
  id: string;
  title: string;
  code: string;
  ops: Op[];
  /** В сценарии есть гонка setTimeout(0) / setImmediate из главного модуля */
  race?: boolean;
}

export interface Item {
  id: number;
  label: string;
  line: number;
  body: Op[];
  due?: number;
  wait?: number;
  /** Добавлен во время своей фазы — выполнится только на следующем витке */
  later?: boolean;
}

export interface LoopStep {
  tick: number;
  now: number;
  where: Where;
  running: string | null;
  lines: number[];
  ticks: Item[];
  micros: Item[];
  timers: Item[];
  poll: Item[];
  check: Item[];
  out: string[];
  /** Что напечатано на этом шаге */
  printed: string[];
  note: string;
}

export const PHASES: { id: Phase; sub: string }[] = [
  { id: 'timers', sub: 'setTimeout, setInterval' },
  { id: 'pending', sub: 'отложенные системные' },
  { id: 'poll', sub: 'колбэки ввода-вывода' },
  { id: 'check', sub: 'setImmediate' },
  { id: 'close', sub: "on('close')" },
];

const MAX = 2147483647;
export const normDelay = (d: number | undefined) => (typeof d === 'number' && d >= 1 && d <= MAX ? d : 1);

function labelOf(op: Op): string {
  if (op.label) return op.label;
  const first = op.body?.find((o) => o.kind === 'log');
  return first?.text ?? op.kind;
}

const q = (s: string) => `«${s}»`;

export function simulate(sc: Scenario, opts: { ripe?: boolean } = {}): LoopStep[] {
  const ripe = opts.ripe ?? true;
  let now = 0;
  let seq = 0;
  let tick = 0;
  let ticks: Item[] = [];
  let micros: Item[] = [];
  let timers: Item[] = [];
  let ios: Item[] = [];
  let imms: Item[] = [];
  /** Пачка текущей фазы poll/check — то, что было в очереди к её началу */
  let batch: Item[] = [];
  let where: Where = 'main';
  let running: string | null = null;
  let lines: number[] = [];
  const out: string[] = [];
  let printed: string[] = [];
  const steps: LoopStep[] = [];

  const copy = (a: Item[], later = false) => a.map((x) => ({ ...x, later: later || x.later }));
  const push = (note: string) => {
    steps.push({
      tick,
      now,
      where,
      running,
      lines: [...lines],
      ticks: copy(ticks),
      micros: copy(micros),
      timers: copy(timers).sort((a, b) => a.due! - b.due! || a.id - b.id),
      poll: where === 'poll' ? [...copy(batch), ...copy(ios, true)] : copy(ios),
      check: where === 'check' ? [...copy(batch), ...copy(imms, true)] : copy(imms),
      out: [...out],
      printed,
      note,
    });
    printed = [];
    if (steps.length > 300) throw new Error('слишком много шагов');
  };

  const item = (op: Op): Item => ({ id: seq++, label: labelOf(op), line: op.line, body: op.body ?? [] });

  /** Выполнить операции колбэка; вернуть пояснения */
  function exec(ops: Op[]): string[] {
    const parts: string[] = [];
    for (const op of ops) {
      switch (op.kind) {
        case 'log':
          out.push(op.text!);
          printed.push(op.text!);
          parts.push(where === 'main' ? `console.log печатает ${q(op.text!)} сразу — это синхронный код.` : `Печатает ${q(op.text!)}.`);
          break;
        case 'timeout': {
          const d = normDelay(op.delay);
          const it = { ...item(op), due: now + d };
          timers.push(it);
          parts.push(
            `setTimeout ставит таймер ${q(it.label)}: срок = now ${now} + ${d} = ${it.due} мс.` +
              (d !== op.delay ? ` Задержка ${op.delay ?? 'не задана'} заменяется на 1 мс.` : ''),
          );
          break;
        }
        case 'immediate': {
          const it = item(op);
          imms.push(it);
          parts.push(
            where === 'check'
              ? `setImmediate кладёт ${q(it.label)} в очередь check. Фаза check уже идёт и берёт только то, что было до её начала, — ${q(it.label)} выполнится на следующем витке.`
              : `setImmediate кладёт ${q(it.label)} в очередь фазы check.`,
          );
          break;
        }
        case 'tick': {
          const it = item(op);
          ticks.push(it);
          parts.push(
            where === 'micro'
              ? `process.nextTick кладёт ${q(it.label)} в очередь nextTick. Но сейчас идут микрозадачи: новый тик подождёт, пока они кончатся.`
              : where === 'tick'
                ? `process.nextTick кладёт ${q(it.label)} в очередь nextTick — он выполнится в этом же проходе, раньше микрозадач.`
                : `process.nextTick кладёт ${q(it.label)} в очередь nextTick — она выполнится раньше любой фазы цикла.`,
          );
          break;
        }
        case 'micro': {
          const it = item(op);
          micros.push(it);
          parts.push(`then кладёт ${q(it.label)} в очередь микрозадач V8.`);
          break;
        }
        case 'io': {
          const it = { ...item(op), wait: op.wait ?? 1 };
          ios.push(it);
          parts.push(
            `fs.readFile отдаёт чтение пулу потоков libuv и сразу возвращается. Колбэк ${q(it.label)} попадёт в фазу poll, когда чтение закончится` +
              (it.wait > 1 ? ` (здесь — через ${it.wait} витка).` : '.'),
          );
          break;
        }
      }
    }
    return parts;
  }

  const linesOf = (it: Item) => [...new Set([it.line, ...it.body.map((o) => o.line)])];

  function drain() {
    const where0 = where;
    let first = true;
    while (ticks.length || micros.length) {
      while (ticks.length) {
        const it = ticks.shift()!;
        const wasMicros = micros.length > 0;
        where = 'tick';
        running = it.label;
        lines = linesOf(it);
        const lead = first ? `${where0 === 'main' ? 'Скрипт' : 'Колбэк'} закончился — до продолжения цикла опустошаются срочные очереди. ` : '';
        const parts = exec(it.body);
        const why = first && wasMicros ? ' Очередь nextTick идёт первой, даже если then зарегистрирован раньше.' : '';
        push(`${lead}Очередь nextTick: выполняется ${q(it.label)}.${why} ${parts.join(' ')}`.trim());
        first = false;
      }
      while (micros.length) {
        const it = micros.shift()!;
        where = 'micro';
        running = it.label;
        lines = linesOf(it);
        const lead = first ? `${where0 === 'main' ? 'Скрипт' : 'Колбэк'} закончился, очередь nextTick пуста — дальше микрозадачи. ` : '';
        const parts = exec(it.body);
        const back = !micros.length && ticks.length ? ' Микрозадачи кончились, а в nextTick появилась работа — проход повторяется.' : '';
        push(`${lead}Очередь микрозадач: выполняется ${q(it.label)}. ${parts.join(' ')}${back}`.trim());
        first = false;
      }
    }
    running = null;
    lines = [];
  }

  function macro(it: Item, phase: Phase, note: string) {
    where = phase;
    running = it.label;
    lines = linesOf(it);
    const parts = exec(it.body);
    push(`${note} ${parts.join(' ')}`.trim());
    drain();
  }

  // ---- главный скрипт: по строчке ----
  where = 'main';
  for (const op of sc.ops) {
    lines = [op.line];
    running = 'скрипт';
    const parts = exec([op]);
    push(parts.join(' '));
  }
  running = null;
  lines = [];
  if (!ticks.length && !micros.length) push('Скрипт закончился, срочные очереди пусты — начинается цикл.');
  else drain();

  // ---- витки ----
  while (timers.length || ios.length || imms.length) {
    tick++;
    const idle = !ios.length && !imms.length;
    const earliest = timers.length ? Math.min(...timers.map((t) => t.due!)) : 0;
    const inc = tick === 1 && !ripe ? 0 : 1;
    const before = now;
    now = Math.max(now + inc, idle ? earliest : 0);

    where = 'timers';
    running = null;
    lines = [];
    const due = timers.filter((t) => t.due! <= now).sort((a, b) => a.due! - b.due! || a.id - b.id);
    const clock =
      idle && earliest > before + inc
        ? `Ни I/O, ни immediate нет — цикл ждёт в poll до ближайшего таймера: часы прыгают ${before} → ${now} мс.`
        : tick === 1 && !ripe
          ? `К первому витку прошло меньше 1 мс: now = ${now} мс.`
          : `Часы: now = ${now} мс.`;
    let timersNote: string;
    if (due.length) timersNote = `Фаза timers: созрели ${due.map((t) => q(t.label)).join(', ')} — срок ≤ ${now} мс.`;
    else if (timers.length) {
      const t = timers.reduce((a, b) => (b.due! < a.due! ? b : a));
      timersNote = `Фаза timers: ${q(t.label)} ещё не созрел (срок ${t.due} мс > now ${now}), фаза пуста.`;
    } else timersNote = 'Фаза timers: таймеров нет.';
    push(`Виток ${tick}. ${clock} ${timersNote}`);
    timers = timers.filter((t) => t.due! > now);
    for (const t of due) macro(t, 'timers', `Фаза timers: выполняется ${q(t.label)}.`);

    // pending — в прикладном коде пуста; poll
    const ready = ios.filter((i) => i.wait! <= 1);
    ios = ios.filter((i) => i.wait! > 1).map((i) => ({ ...i, wait: i.wait! - 1 }));
    batch = ready;
    if (!ready.length && ios.length) {
      where = 'poll';
      push(`Фазы pending и poll: колбэков нет — чтение ${ios.map((i) => q(i.label)).join(', ')} ещё идёт в пуле потоков.${imms.length ? ' В очереди check есть работа, поэтому poll не ждёт и идёт дальше.' : ''}`);
    }
    while (batch.length) {
      const it = batch.shift()!;
      macro(it, 'poll', `Фаза poll: чтение закончилось, выполняется колбэк ${q(it.label)}.`);
    }

    batch = imms;
    imms = [];
    while (batch.length) {
      const it = batch.shift()!;
      macro(it, 'check', `Фаза check (сразу после poll): выполняется ${q(it.label)}.`);
    }
    // close — колбэков закрытия в сценариях нет
  }

  where = 'end';
  running = null;
  lines = [];
  push(
    tick
      ? 'Фаза close пуста. Не осталось ни таймеров, ни I/O, ни immediate — цикл останавливается, процесс завершается.'
      : 'Срочные очереди пусты, а таймеров, I/O и immediate нет — цикл не делает ни одного витка, процесс завершается.',
  );
  return steps;
}

export const output = (sc: Scenario, opts?: { ripe?: boolean }) => {
  const s = simulate(sc, opts);
  return s[s.length - 1].out;
};

/* ---------------- сценарии урока ---------------- */

const log = (text: string, line: number): Op => ({ kind: 'log', text, line });
const cb = (kind: OpKind, line: number, text: string, extra: Partial<Op> = {}): Op => ({ kind, line, body: [log(text, line)], ...extra });

export const SCENARIOS: Scenario[] = [
  {
    id: 'basic',
    title: 'Кто за кем',
    code: `console.log('start');
setImmediate(() => console.log('immediate'));
process.nextTick(() => console.log('tick'));
Promise.resolve().then(() => console.log('promise'));
console.log('end');`,
    ops: [log('start', 1), cb('immediate', 2, 'immediate'), cb('tick', 3, 'tick'), cb('micro', 4, 'promise'), log('end', 5)],
  },
  {
    id: 'quiz',
    title: 'Квиз: таймер, immediate и readFile',
    race: true,
    code: `const fs = require('fs');

setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
process.nextTick(() => console.log('tick'));
Promise.resolve().then(() => console.log('promise'));
console.log('sync');

fs.readFile(__filename, () => {
  setTimeout(() => console.log('io-timeout'), 0);
  setImmediate(() => console.log('io-immediate'));
});`,
    ops: [
      cb('timeout', 3, 'timeout', { delay: 0 }),
      cb('immediate', 4, 'immediate'),
      cb('tick', 5, 'tick'),
      cb('micro', 6, 'promise'),
      log('sync', 7),
      {
        kind: 'io',
        line: 9,
        label: 'readFile',
        wait: 2,
        body: [cb('timeout', 10, 'io-timeout', { delay: 0 }), cb('immediate', 11, 'io-immediate')],
      },
    ],
  },
  {
    id: 'nested',
    title: 'nextTick и микрозадачи друг в друге',
    code: `Promise.resolve().then(() => {
  console.log('m1');
  process.nextTick(() => console.log('tick-in-micro'));
});
Promise.resolve().then(() => console.log('m2'));
process.nextTick(() => {
  console.log('t1');
  Promise.resolve().then(() => console.log('micro-in-tick'));
});`,
    ops: [
      { kind: 'micro', line: 1, body: [log('m1', 2), cb('tick', 3, 'tick-in-micro')] },
      cb('micro', 5, 'm2'),
      { kind: 'tick', line: 6, body: [log('t1', 7), cb('micro', 8, 'micro-in-tick')] },
    ],
  },
  {
    id: 'timers',
    title: 'Очереди между таймерами',
    code: `setTimeout(() => {
  console.log('t1');
  process.nextTick(() => console.log('tick'));
  Promise.resolve().then(() => console.log('micro'));
}, 1);
setTimeout(() => console.log('t2'), 1);
setTimeout(() => console.log('t10'), 10);`,
    ops: [
      { kind: 'timeout', line: 1, delay: 1, body: [log('t1', 2), cb('tick', 3, 'tick'), cb('micro', 4, 'micro')] },
      cb('timeout', 6, 't2', { delay: 1 }),
      cb('timeout', 7, 't10', { delay: 10 }),
    ],
  },
];
