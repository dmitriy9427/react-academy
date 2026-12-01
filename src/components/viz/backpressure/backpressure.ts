/**
 * Модель backpressure для 29/03: быстрый источник → Writable с highWaterMark → медленный «диск».
 *
 * Время виртуальное (мс), размеры — в КиБ; один символ строки-чанка = 1 КиБ (так модель сравнивается
 * с настоящим `stream.Writable`, где длина считается в байтах). Планировщик, источник и диск общие —
 * подменить можно сам Writable и функцию pipe: тест прогоняет через тот же сценарий эталоны урока
 * (`createWritable`, `pipe`) и настоящий Node, и трассы должны совпасть.
 */

export type Params = {
  /** размер чанка, КиБ */
  chunk: number;
  /** порог highWaterMark, КиБ */
  hwm: number;
  /** скорость источника, КиБ/мс */
  produce: number;
  /** скорость диска, КиБ/мс */
  consume: number;
  /** сколько данных всего, КиБ (кратно chunk) */
  total: number;
  /** источник слушает write() (pause на false, resume на drain) или пишет не глядя */
  respect: boolean;
};

export const DEFAULTS: Params = { chunk: 6, hwm: 16, produce: 12, consume: 3, total: 240, respect: true };

export type EvKind = 'write' | 'pause' | 'resume' | 'disk-start' | 'disk-done' | 'drain' | 'end' | 'finish';
export type Ev = {
  /** время, мс */
  t: number;
  kind: EvKind;
  /** writableLength после события, КиБ */
  len: number;
  /** что вернул write() */
  ok?: boolean;
  /** для disk-start: когда диск закончит этот чанк */
  until?: number;
};

/** Что нужно от Writable: подмножество API Node, которое реализует и эталон урока */
export type WritableLike = {
  write(chunk: string): boolean;
  end(): void;
  on(event: 'drain' | 'finish', fn: () => void): unknown;
  once(event: 'drain' | 'finish', fn: () => void): unknown;
  readonly writableLength: number;
};
export type Sink = (chunk: string, cb: () => void) => void;
export type CreateWritable = (opts: { highWaterMark: number; write: Sink }) => WritableLike;

export type SourceLike = {
  on(event: 'data', fn: (chunk: string) => void): unknown;
  on(event: 'end', fn: () => void): unknown;
  pause(): void;
  resume(): void;
};
export type Pipe = (src: SourceLike, dst: WritableLike) => unknown;

/* ---------------- собственный Writable модели: правила Node ---------------- */

/**
 * Как `stream.Writable` в Node: длина растёт в write() и падает, когда диск позвал cb;
 * write() → `длина < highWaterMark`; на false ставится флаг needDrain, а drain испускается,
 * когда буфер опустел совсем — но не после end() (в Node так: `!state.ending`).
 */
export const modelWritable: CreateWritable = ({ highWaterMark, write }) => {
  const listeners: Record<string, { fn: () => void; once: boolean }[]> = {};
  const queue: string[] = [];
  let length = 0;
  let writing = false;
  let needDrain = false;
  let ending = false;
  let finished = false;
  const emit = (event: string) => {
    const list = listeners[event] ?? [];
    listeners[event] = list.filter((l) => !l.once);
    list.forEach((l) => l.fn());
  };
  const next = () => {
    if (writing) return;
    const chunk = queue.shift();
    if (chunk === undefined) {
      if (needDrain && !ending) {
        needDrain = false;
        emit('drain');
      }
      if (ending && !finished) {
        finished = true;
        emit('finish');
      }
      return;
    }
    writing = true;
    write(chunk, () => {
      writing = false;
      length -= chunk.length;
      next();
    });
  };
  const api: WritableLike = {
    write(chunk) {
      if (ending) throw new Error('write after end');
      queue.push(chunk);
      length += chunk.length;
      const ok = length < highWaterMark;
      if (!ok) needDrain = true;
      next();
      return ok;
    },
    end() {
      ending = true;
      next();
    },
    on(event, fn) {
      (listeners[event] ??= []).push({ fn, once: false });
      return api;
    },
    once(event, fn) {
      (listeners[event] ??= []).push({ fn, once: true });
      return api;
    },
    get writableLength() {
      return length;
    },
  };
  return api;
};

/** pipe с backpressure — та же логика, что в CodeSteps урока */
export const pipeRespect: Pipe = (src, dst) => {
  src.on('data', (chunk) => {
    if (dst.write(chunk) === false) {
      src.pause();
      dst.once('drain', () => src.resume());
    }
  });
  src.on('end', () => dst.end());
  src.resume();
};

/** «Пишем не глядя»: результат write() игнорируется */
export const pipeIgnore: Pipe = (src, dst) => {
  src.on('data', (chunk) => {
    dst.write(chunk);
  });
  src.on('end', () => dst.end());
  src.resume();
};

/* ---------------- сценарий: планировщик, источник, диск ---------------- */

type Task = { t: number; seq: number; fn: () => void };

/**
 * Собрать сценарий. `step()` выполняет одно событие планировщика и возвращает false, когда событий
 * больше нет: так тест может между шагами отдавать управление настоящему Node (nextTick, setImmediate).
 */
export function createSim(p: Params, impl: { createWritable?: CreateWritable; pipe?: Pipe } = {}) {
  const tasks: Task[] = [];
  let seq = 0;
  let now = 0;
  const at = (t: number, fn: () => void) => tasks.push({ t, seq: seq++, fn });
  const trace: Ev[] = [];
  const createWritable = impl.createWritable ?? modelWritable;
  const pipe = impl.pipe ?? (p.respect ? pipeRespect : pipeIgnore);

  const n = Math.round(p.total / p.chunk);
  const interval = p.chunk / p.produce;
  const diskTime = p.chunk / p.consume;
  const chunkStr = 'x'.repeat(p.chunk);

  // «Диск»: каждый чанк пишется chunk / consume мс, cb — по окончании
  const sink: Sink = (chunk, cb) => {
    const until = now + chunk.length / p.consume;
    trace.push({ t: now, kind: 'disk-start', len: dst.writableLength, until });
    at(until, () => {
      const i = trace.push({ t: now, kind: 'disk-done', len: 0 }) - 1;
      cb();
      trace[i].len = dst.writableLength;
    });
  };
  const dst = createWritable({ highWaterMark: p.hwm, write: sink });
  // Обёртка, чтобы записать в трассу результат write() до событий, которые он вызвал
  const traced: WritableLike = {
    write(chunk) {
      const i = trace.push({ t: now, kind: 'write', len: 0 }) - 1;
      const ok = dst.write(chunk);
      trace[i].len = dst.writableLength;
      trace[i].ok = ok;
      return ok;
    },
    end: () => dst.end(),
    on: (e, fn) => dst.on(e, fn),
    once: (e, fn) => dst.once(e, fn),
    get writableLength() {
      return dst.writableLength;
    },
  };
  dst.on('drain', () => trace.push({ t: now, kind: 'drain', len: dst.writableLength }));
  dst.on('finish', () => trace.push({ t: now, kind: 'finish', len: dst.writableLength }));

  // Источник: чанк каждые chunk / produce мс, пока течёт; после паузы продолжает сразу
  // (как fs.ReadStream: пока стояли, он уже прочитал следующую порцию)
  const on: { data?: (c: string) => void; end?: () => void } = {};
  let emitted = 0;
  let flowing = false;
  let ended = false;
  let gen = 0;
  const tick = (g: number) => () => {
    if (!flowing || g !== gen) return;
    if (emitted < n) {
      emitted++;
      on.data?.(chunkStr);
      if (flowing && g === gen && emitted < n) at(now + interval, tick(g));
      else if (flowing && g === gen) finishSource();
    } else finishSource();
  };
  const finishSource = () => {
    if (ended) return;
    ended = true;
    trace.push({ t: now, kind: 'end', len: dst.writableLength });
    on.end?.();
  };
  const src: SourceLike = {
    on(event: 'data' | 'end', fn: ((c: string) => void) | (() => void)) {
      if (event === 'data') on.data = fn as (c: string) => void;
      else on.end = fn as () => void;
      return src;
    },
    pause() {
      if (!flowing) return;
      flowing = false;
      gen++;
      trace.push({ t: now, kind: 'pause', len: dst.writableLength });
    },
    resume() {
      if (flowing || ended) return;
      flowing = true;
      gen++;
      if (emitted > 0) trace.push({ t: now, kind: 'resume', len: dst.writableLength });
      at(now, tick(gen));
    },
  } as SourceLike;

  pipe(src, traced);

  return {
    trace,
    step(): boolean {
      if (!tasks.length) return false;
      let k = 0;
      for (let i = 1; i < tasks.length; i++) {
        const a = tasks[i];
        const b = tasks[k];
        if (a.t < b.t || (a.t === b.t && a.seq < b.seq)) k = i;
      }
      const [task] = tasks.splice(k, 1);
      now = task.t;
      task.fn();
      return true;
    },
    meta: { n, interval, diskTime },
  };
}

/** Прогнать сценарий модели до конца */
export function simulate(p: Params): Ev[] {
  const sim = createSim(p);
  let guard = 0;
  while (sim.step()) if (++guard > 100000) throw new Error('слишком много шагов');
  return sim.trace;
}

/* ---------------- что показать на схеме ---------------- */

export type Summary = {
  peak: number;
  finish: number;
  sourceDone: number;
  writesFalse: number;
  pauses: number;
  /** суммарно на паузе, мс */
  pausedFor: number;
};

export function summarize(trace: Ev[]): Summary {
  let peak = 0;
  let pausedAt = -1;
  let pausedFor = 0;
  for (const e of trace) {
    peak = Math.max(peak, e.len);
    if (e.kind === 'pause') pausedAt = e.t;
    if (e.kind === 'resume' && pausedAt >= 0) {
      pausedFor += e.t - pausedAt;
      pausedAt = -1;
    }
  }
  const finish = trace.find((e) => e.kind === 'finish')?.t ?? 0;
  return {
    peak,
    finish,
    sourceDone: trace.find((e) => e.kind === 'end')?.t ?? 0,
    writesFalse: trace.filter((e) => e.kind === 'write' && e.ok === false).length,
    pauses: trace.filter((e) => e.kind === 'pause').length,
    pausedFor,
  };
}

export type State = {
  t: number;
  len: number;
  paused: boolean;
  sourceDone: boolean;
  finished: boolean;
  /** сколько КиБ источник отдал в write() */
  produced: number;
  /** сколько КиБ диск уже записал */
  written: number;
  /** чанк на диске: доля готовности 0…1, или null — диск простаивает */
  disk: number | null;
  /** индекс последнего события ≤ t */
  last: number;
};

/** Состояние в момент t: учитываются все события с временем ≤ t */
export function stateAt(trace: Ev[], p: Params, t: number): State {
  const s: State = { t, len: 0, paused: false, sourceDone: false, finished: false, produced: 0, written: 0, disk: null, last: -1 };
  let diskFrom = 0;
  let diskTo = 0;
  let busy = false;
  for (let i = 0; i < trace.length && trace[i].t <= t + 1e-9; i++) {
    const e = trace[i];
    s.len = e.len;
    s.last = i;
    if (e.kind === 'write') s.produced += p.chunk;
    if (e.kind === 'pause') s.paused = true;
    if (e.kind === 'resume') s.paused = false;
    if (e.kind === 'end') s.sourceDone = true;
    if (e.kind === 'finish') s.finished = true;
    if (e.kind === 'disk-start') {
      busy = true;
      diskFrom = e.t;
      diskTo = e.until!;
    }
    if (e.kind === 'disk-done') {
      busy = false;
      s.written += p.chunk;
    }
  }
  if (busy) s.disk = Math.min(1, (t - diskFrom) / (diskTo - diskFrom));
  return s;
}

const ru = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');

/** Строка журнала, как если бы мы писали console.log в обработчиках */
export function evLine(e: Ev, p: Params): string | null {
  const t = `${ru(e.t).padStart(5)} мс  `;
  switch (e.kind) {
    case 'write':
      return `${t}write(${p.chunk} КиБ) → ${e.ok}${e.ok ? ' ' : ''}  буфер ${e.len} КиБ${e.ok ? '' : ` ≥ ${p.hwm}`}`;
    case 'pause':
      return `${t}src.pause()`;
    case 'resume':
      return `${t}src.resume()`;
    case 'disk-done':
      return `${t}диск записал ${p.chunk} КиБ  буфер ${e.len} КиБ`;
    case 'drain':
      return `${t}'drain'`;
    case 'end':
      return `${t}'end' у источника → out.end()`;
    case 'finish':
      return `${t}'finish': всё на диске`;
    default:
      return null;
  }
}
