/** Модель «временная шкала скриптов»: разбор HTML, загрузка и выполнение обычных / async / defer / module. */

export type ScriptType = 'classic' | 'async' | 'defer' | 'module';

export interface ScriptSpec {
  name: string;
  type: ScriptType;
  /** Сколько мс разбора HTML прошло до тега (позиция в документе). */
  at: number;
  /** Длительность загрузки, мс. */
  load: number;
  /** Длительность выполнения, мс. */
  exec: number;
}

export interface ScriptOptions {
  /** Сколько мс главного потока занимает разбор всего HTML. */
  parse: number;
  scripts: ScriptSpec[];
  /** Загрузка блокирующего CSS из `<head>`, мс; `null` — CSS нет. */
  css: number | null;
  /** Preload-сканер: все ресурсы начинают грузиться в момент 0; без него — когда парсер дошёл до тега. */
  scanner: boolean;
}

export type SegKind = 'parse' | 'exec' | 'wait';

export interface Seg {
  kind: SegKind;
  start: number;
  end: number;
  /** Для `exec` — имя скрипта; для `wait` — чего ждёт парсер. */
  name?: string;
}

export interface ScriptRun {
  name: string;
  type: ScriptType;
  loadStart: number;
  loadEnd: number;
  execStart: number;
  execEnd: number;
}

export interface ScriptResult {
  main: Seg[];
  runs: ScriptRun[];
  /** Имена в порядке выполнения. */
  order: string[];
  parseEnd: number;
  domContentLoaded: number;
  /** Когда выполнен последний скрипт (событие load ждёт и async). */
  allDone: number;
}

export function scriptTimeline(o: ScriptOptions): ScriptResult {
  const cssEnd = o.css ?? 0;
  const items = o.scripts.map((s, i) => ({ ...s, i })).sort((a, b) => a.at - b.at || a.i - b.i);
  const start = new Map<string, number>();
  const runs = new Map<string, ScriptRun>();
  const main: Seg[] = [];
  const order: string[] = [];
  let t = 0;

  const ready = (name: string) => (start.has(name) ? start.get(name)! + o.scripts.find((s) => s.name === name)!.load : Infinity);
  if (o.scanner) for (const s of o.scripts) start.set(s.name, 0);

  const push = (kind: SegKind, a: number, b: number, name?: string) => {
    if (b > a) main.push({ kind, start: a, end: b, name });
  };
  const exec = (s: ScriptSpec) => {
    const loadStart = start.get(s.name)!;
    runs.set(s.name, { name: s.name, type: s.type, loadStart, loadEnd: loadStart + s.load, execStart: t, execEnd: t + s.exec });
    push('exec', t, t + s.exec, s.name);
    order.push(s.name);
    t += s.exec;
  };
  // async-скрипт, известный браузеру и ещё не выполненный, с самым ранним моментом готовности
  const nextAsync = () => {
    let best: ScriptSpec | null = null;
    for (const s of o.scripts) {
      if (s.type !== 'async' || runs.has(s.name) || !start.has(s.name)) continue;
      if (!best || ready(s.name) < ready(best.name)) best = s;
    }
    return best;
  };
  const runReadyAsync = () => {
    for (let a = nextAsync(); a && ready(a.name) <= t; a = nextAsync()) exec(a);
  };
  // главный поток свободен до `until`: в это время успевают выполниться готовые async
  const waitUntil = (until: number, why: string) => {
    for (;;) {
      runReadyAsync();
      const a = nextAsync();
      if (a && ready(a.name) < until) {
        push('wait', t, ready(a.name), why);
        t = Math.max(t, ready(a.name));
        continue;
      }
      push('wait', t, until, why);
      t = Math.max(t, until);
      return;
    }
  };

  let p = 0;
  let k = 0;
  const deferred: ScriptSpec[] = [];
  for (;;) {
    runReadyAsync();
    const target = k < items.length ? items[k].at : o.parse;
    if (p < target) {
      const end = t + (target - p);
      const a = nextAsync();
      const stop = a ? Math.max(t, ready(a.name)) : Infinity;
      const until = Math.min(end, stop);
      push('parse', t, until);
      p += until - t;
      t = until;
      continue;
    }
    if (k >= items.length) break;
    const s = items[k++];
    if (!start.has(s.name)) start.set(s.name, t);
    if (s.type === 'classic') {
      const r = ready(s.name);
      waitUntil(Math.max(r, cssEnd), r >= cssEnd ? s.name : 'CSS');
      exec(s);
    } else if (s.type === 'defer' || s.type === 'module') deferred.push(s);
  }
  const parseEnd = t;
  for (const s of deferred) {
    const r = ready(s.name);
    waitUntil(Math.max(r, cssEnd), r >= cssEnd ? s.name : 'CSS');
    exec(s);
  }
  const domContentLoaded = t;
  for (let a = nextAsync(); a; a = nextAsync()) {
    waitUntil(ready(a.name), a.name);
    runReadyAsync();
  }
  return {
    main,
    runs: o.scripts.map((s) => runs.get(s.name)!),
    order,
    parseEnd,
    domContentLoaded,
    allDone: t,
  };
}
