/**
 * Модель трассы для TraceWaterfallViz (урок 28/03): раскладка span-ов по времени, разбор `traceparent`,
 * критический путь по шагам. Алгоритмы повторяют эталоны задач урока (`parseTraceparent`, `criticalPath`
 * в `content/28-observability/03-logs-tracing.ex.ts`), числа — из таблиц урока и вывода лабы.
 */

export type Service = 'browser' | 'api' | 'stock' | 'db';

export const SERVICE_NAMES: Record<Service, string> = {
  browser: 'браузер',
  api: 'api',
  stock: 'stock (склад)',
  db: 'база',
};

export type Span = {
  key: string;
  traceId: string;
  spanId: string;
  parentId: string | null;
  name: string;
  service: Service;
  startTime: number;
  endTime: number;
  depth: number;
  /** заголовок, с которым пришёл запрос, создавший этот span (у корня и локальных span-ов нет) */
  traceparent?: string;
};

/**
 * Описание трассы деревом. `start` — сдвиг от начала родителя или, если задан `after`, от конца брата `after`.
 * У листа длительность `dur`; родитель заканчивается через `tail` мс после самого позднего ребёнка.
 */
export type SpecNode = {
  key: string;
  name: string;
  service: Service;
  spanId: string;
  start: number;
  after?: string;
  dur?: number;
  tail?: number;
  remote?: boolean;
  children?: SpecNode[];
};

export const formatTraceparent = (traceId: string, parentId: string, flags = '01') => `00-${traceId}-${parentId}-${flags}`;

/** Раскладка: дерево описания → плоский список span-ов с абсолютным временем. `speedup` укорачивает листья. */
export function layoutTrace(root: SpecNode, traceId: string, speedup: Record<string, number> = {}): Span[] {
  const out: Span[] = [];
  const place = (node: SpecNode, start: number, parent: Span | null, depth: number): Span => {
    const span: Span = {
      key: node.key,
      traceId,
      spanId: node.spanId,
      parentId: parent ? parent.spanId : null,
      name: node.name,
      service: node.service,
      startTime: start,
      endTime: start,
      depth,
      traceparent: node.remote && parent ? formatTraceparent(traceId, parent.spanId) : undefined,
    };
    out.push(span);
    if (!node.children?.length) {
      span.endTime = start + Math.max(0, (node.dur ?? 0) - (speedup[node.key] ?? 0));
      return span;
    }
    const placed = new Map<string, Span>();
    let last = start;
    for (const c of node.children) {
      const base = c.after ? placed.get(c.after)!.endTime : start;
      const s = place(c, base + c.start, span, depth + 1);
      placed.set(c.key, s);
      last = Math.max(last, s.endTime);
    }
    span.endTime = last + (node.tail ?? 0);
    return span;
  };
  place(root, 0, null, 0);
  return out;
}

/* ---------------- трассы урока ---------------- */

export const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';
export const BROKEN_TRACE_ID = '81a59bc85a1a50ab56d586a2133748d0';

/** «Трасса и span»: клик «Оплатить», 100 мс. Идентификаторы — из лабы урока (api, stock) и спецификации W3C (корень). */
export const PAY_SPEC: SpecNode = {
  key: 'R',
  name: 'click Pay',
  service: 'browser',
  spanId: '00f067aa0ba902b7',
  start: 0,
  tail: 10,
  children: [
    {
      key: 'B',
      name: 'POST /pay',
      service: 'api',
      spanId: '748e410d637701e7',
      start: 10,
      tail: 5,
      remote: true,
      children: [
        { key: 'C', name: 'stock.reserve', service: 'stock', spanId: '7366daa0206c4159', start: 10, dur: 50, remote: true },
        { key: 'D', name: 'db.write', service: 'api', spanId: 'b9c7c989f97918e1', start: 0, after: 'C', dur: 15 },
      ],
    },
  ],
};

/** «Критический путь»: R 0–100, внутри параллельно A 0–100 и B 20–60. */
export const PARALLEL_SPEC: SpecNode = {
  key: 'R',
  name: 'R',
  service: 'api',
  spanId: 'aaaa000000000001',
  start: 0,
  tail: 0,
  children: [
    { key: 'A', name: 'A', service: 'stock', spanId: 'aaaa000000000002', start: 0, dur: 100, remote: true },
    { key: 'B', name: 'B', service: 'db', spanId: 'aaaa000000000003', start: 20, dur: 40 },
  ],
};

/* ---------------- traceparent ---------------- */

export type Traceparent = { version: string; traceId: string; parentId: string; flags: string; sampled: boolean };

/** Эталон задачи `parseTraceparent` урока 28/03 */
export function parseTraceparent(header: unknown): Traceparent | null {
  if (typeof header !== 'string' || header.length < 55) return null;
  if (header[2] !== '-' || header[35] !== '-' || header[52] !== '-') return null;
  const version = header.slice(0, 2);
  const traceId = header.slice(3, 35);
  const parentId = header.slice(36, 52);
  const flags = header.slice(53, 55);
  const HEX = /^[0-9a-f]+$/;
  if (!HEX.test(version) || version === 'ff') return null;
  if (!HEX.test(traceId) || /^0+$/.test(traceId)) return null;
  if (!HEX.test(parentId) || /^0+$/.test(parentId)) return null;
  if (!HEX.test(flags)) return null;
  if (version === '00') {
    if (header.length !== 55) return null;
  } else if (header.length > 55 && header[55] !== '-') {
    return null;
  }
  return { version, traceId, parentId, flags, sampled: (parseInt(flags, 16) & 1) === 1 };
}

/* ---------------- распространение по трём машинам ---------------- */

export type PropScenario = 'ok' | 'unsampled' | 'broken';

export type Hop = {
  /** кто шлёт и кому */
  from: Service;
  to: Service;
  header: string;
  parsed: Traceparent | null;
};

export type PropResult = {
  spans: Span[];
  hops: Hop[];
  /** что попало в хранилище: трассы по traceId */
  stored: { traceId: string; spans: Span[] }[];
};

/**
 * Клик → API → склад, как в последовательности урока и в лабе. `broken`: браузер шлёт trace-id заглавными
 * (шаг 3 лабы) — API игнорирует заголовок и начинает новую трассу (идентификаторы из `sample` лабы).
 */
export function propagate(scenario: PropScenario): PropResult {
  const flags = scenario === 'unsampled' ? '00' : '01';
  const browser: Span = { key: 'R', traceId: TRACE_ID, spanId: '00f067aa0ba902b7', parentId: null, name: 'click Pay', service: 'browser', startTime: 0, endTime: 100, depth: 0 };
  const h1 = scenario === 'broken' ? formatTraceparent(TRACE_ID.toUpperCase(), browser.spanId, flags) : formatTraceparent(TRACE_ID, browser.spanId, flags);
  const p1 = parseTraceparent(h1);
  const api: Span = p1
    ? { key: 'B', traceId: p1.traceId, spanId: '748e410d637701e7', parentId: p1.parentId, name: 'POST /pay', service: 'api', startTime: 10, endTime: 90, depth: 1, traceparent: h1 }
    : { key: 'B', traceId: BROKEN_TRACE_ID, spanId: 'c7b4a42ee575a2a8', parentId: null, name: 'POST /pay', service: 'api', startTime: 10, endTime: 90, depth: 0, traceparent: h1 };
  const apiFlags = p1 ? p1.flags : '01';
  const h2 = formatTraceparent(api.traceId, api.spanId, apiFlags);
  const p2 = parseTraceparent(h2)!;
  const stock: Span = {
    key: 'C',
    traceId: p2.traceId,
    spanId: p1 ? '7366daa0206c4159' : '74f906bbb955f9a7',
    parentId: p2.parentId,
    name: 'GET /stock',
    service: 'stock',
    startTime: 20,
    endTime: 70,
    depth: api.depth + 1,
    traceparent: h2,
  };
  const spans = [browser, api, stock];
  const sampledOf = (s: Span) => (s.service === 'browser' ? flags === '01' : s === api ? (p1 ? p1.sampled : true) : p2.sampled);
  const stored: PropResult['stored'] = [];
  for (const s of spans) {
    if (!sampledOf(s)) continue;
    let t = stored.find((x) => x.traceId === s.traceId);
    if (!t) stored.push((t = { traceId: s.traceId, spans: [] }));
    t.spans.push(s);
  }
  return {
    spans,
    hops: [
      { from: 'browser', to: 'api', header: h1, parsed: p1 },
      { from: 'api', to: 'stock', header: h2, parsed: p2 },
    ],
    stored,
  };
}

/* ---------------- критический путь ---------------- */

export type CriticalEvent = {
  /** span, внутри которого идём */
  spanKey: string;
  /** отметка времени до шага */
  cursor: number;
  /** ребёнок, закончившийся позже всех (null — детей не осталось) */
  child: string | null;
  /** отрезок, который записан на `spanKey` */
  from: number;
  to: number;
};

/** Эталон `criticalPath` урока, с записью шагов обхода (шаги совпадают с таблицей урока) */
export function criticalWalk(spans: Span[]): { events: CriticalEvent[]; ms: Map<string, number> } {
  const events: CriticalEvent[] = [];
  const ms = new Map<string, number>();
  const roots = spans.filter((s) => s.parentId === null);
  if (roots.length !== 1) return { events, ms };
  const kids = new Map<string, Span[]>();
  for (const s of spans) {
    if (s.parentId === null) continue;
    if (!kids.has(s.parentId)) kids.set(s.parentId, []);
    kids.get(s.parentId)!.push(s);
  }
  const add = (s: Span, amount: number) => {
    if (amount > 0) ms.set(s.key, (ms.get(s.key) || 0) + amount);
  };
  const walk = (span: Span, lo: number, hi: number) => {
    let cursor = hi;
    const used = new Set<Span>();
    const list = kids.get(span.spanId) || [];
    for (;;) {
      let best: Span | null = null;
      let bestStart = 0;
      let bestEnd = -Infinity;
      for (const c of list) {
        if (used.has(c)) continue;
        const cStart = Math.max(c.startTime, lo);
        const cEnd = Math.min(c.endTime, cursor);
        if (cStart >= cEnd) continue;
        if (cEnd > bestEnd || (cEnd === bestEnd && cStart > bestStart)) {
          best = c;
          bestStart = cStart;
          bestEnd = cEnd;
        }
      }
      if (!best) break;
      used.add(best);
      events.push({ spanKey: span.key, cursor, child: best.key, from: bestEnd, to: cursor });
      add(span, cursor - bestEnd);
      walk(best, bestStart, bestEnd);
      cursor = bestStart;
    }
    events.push({ spanKey: span.key, cursor, child: null, from: lo, to: cursor });
    add(span, cursor - lo);
  };
  walk(roots[0], roots[0].startTime, roots[0].endTime);
  return { events, ms };
}

export function criticalPath(spans: Span[]): { key: string; name: string; ms: number }[] {
  const { ms } = criticalWalk(spans);
  return spans.filter((s) => ms.has(s.key)).map((s) => ({ key: s.key, name: s.name, ms: ms.get(s.key)! }));
}
