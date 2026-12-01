import { describe, expect, it } from 'vitest';
import { criticalPathExercise, parseTraceparentExercise } from '../../../../content/28-observability/03-logs-tracing.ex';
import {
  BROKEN_TRACE_ID,
  PARALLEL_SPEC,
  PAY_SPEC,
  TRACE_ID,
  criticalPath,
  criticalWalk,
  layoutTrace,
  parseTraceparent,
  propagate,
} from './trace';

const solution = <T,>(code: string, name: string) => new Function(`${code}\nreturn ${name};`)() as T;

describe('раскладка — таблица «Трасса и span» урока 28/03', () => {
  it('клик «Оплатить»: начало и конец каждого span-а', () => {
    const spans = layoutTrace(PAY_SPEC, TRACE_ID);
    expect(spans.map((s) => [s.name, s.startTime, s.endTime])).toEqual([
      ['click Pay', 0, 100],
      ['POST /pay', 10, 90],
      ['stock.reserve', 20, 70],
      ['db.write', 70, 85],
    ]);
    expect(spans.map((s) => s.parentId)).toEqual([null, '00f067aa0ba902b7', '748e410d637701e7', '748e410d637701e7']);
    expect(spans[1].traceparent).toBe('00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01');
    expect(spans[2].traceparent).toBe('00-4bf92f3577b34da6a3ce929d0e0e4736-748e410d637701e7-01');
    expect(spans[3].traceparent).toBeUndefined();
  });

  it('ускорение листа сдвигает следующих и укорачивает родителей', () => {
    const spans = layoutTrace(PAY_SPEC, TRACE_ID, { C: 20 });
    expect(spans.map((s) => [s.key, s.startTime, s.endTime])).toEqual([
      ['R', 0, 80],
      ['B', 10, 70],
      ['C', 20, 50],
      ['D', 50, 65],
    ]);
    const par = layoutTrace(PARALLEL_SPEC, 'x', { B: 30 });
    expect(par[0].endTime).toBe(100);
    expect(layoutTrace(PARALLEL_SPEC, 'x', { A: 30 })[0].endTime).toBe(70);
  });
});

describe('критический путь — таблица из семи шагов урока', () => {
  it('шаги обхода и итог R 20, B 15, C 50, D 15', () => {
    const spans = layoutTrace(PAY_SPEC, TRACE_ID);
    const { events } = criticalWalk(spans);
    expect(events.map((e) => [e.spanKey, e.child, e.to - e.from])).toEqual([
      ['R', 'B', 10],
      ['B', 'D', 5],
      ['D', null, 15],
      ['B', 'C', 0],
      ['C', null, 50],
      ['B', null, 10],
      ['R', null, 10],
    ]);
    expect(criticalPath(spans).map((r) => [r.key, r.ms])).toEqual([
      ['R', 20],
      ['B', 15],
      ['C', 50],
      ['D', 15],
    ]);
  });

  it('параллельные A и B: на пути только A', () => {
    expect(criticalPath(layoutTrace(PARALLEL_SPEC, 'x')).map((r) => [r.key, r.ms])).toEqual([['A', 100]]);
  });

  it('совпадает с эталоном задачи criticalPath на разных ускорениях', () => {
    const ref = solution<(s: unknown[]) => { spanId: string; ms: number }[]>(criticalPathExercise.solution, 'criticalPath');
    for (const [spec, speed] of [
      [PAY_SPEC, {}],
      [PAY_SPEC, { C: 35 }],
      [PAY_SPEC, { D: 10, C: 10 }],
      [PARALLEL_SPEC, {}],
      [PARALLEL_SPEC, { A: 50 }],
      [PARALLEL_SPEC, { A: 70 }],
    ] as const) {
      const spans = layoutTrace(spec, 't', speed);
      const mine = criticalPath(spans).map((r) => [spans.find((s) => s.key === r.key)!.spanId, r.ms]);
      expect(mine).toEqual(ref(spans).map((r) => [r.spanId, r.ms]));
    }
  });
});

describe('traceparent и лаба', () => {
  it('совпадает с эталоном задачи parseTraceparent', () => {
    const ref = solution<(h: unknown) => unknown>(parseTraceparentExercise.solution, 'parseTraceparent');
    for (const h of [
      '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
      '00-4BF92F3577B34DA6A3CE929D0E0E4736-00f067aa0ba902b7-01',
      '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-09',
      '00-00000000000000000000000000000000-00f067aa0ba902b7-01',
      'ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
      '01-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01-xyz',
    ]) {
      expect(parseTraceparent(h)).toEqual(ref(h));
    }
  });

  it('нормальный заголовок: одна трасса, идентификаторы из sample лабы', () => {
    const r = propagate('ok');
    expect(r.spans.map((s) => [s.traceId, s.spanId, s.parentId])).toEqual([
      [TRACE_ID, '00f067aa0ba902b7', null],
      [TRACE_ID, '748e410d637701e7', '00f067aa0ba902b7'],
      [TRACE_ID, '7366daa0206c4159', '748e410d637701e7'],
    ]);
    expect(r.stored.map((t) => t.spans.length)).toEqual([3]);
  });

  it('заглавные буквы: API начинает новую трассу, как в шаге 3 лабы', () => {
    const r = propagate('broken');
    expect(r.hops[0].parsed).toBeNull();
    expect(r.spans.slice(1).map((s) => [s.traceId, s.spanId, s.parentId])).toEqual([
      [BROKEN_TRACE_ID, 'c7b4a42ee575a2a8', null],
      [BROKEN_TRACE_ID, '74f906bbb955f9a7', 'c7b4a42ee575a2a8'],
    ]);
    expect(r.stored.map((t) => [t.traceId, t.spans.length])).toEqual([
      [TRACE_ID, 1],
      [BROKEN_TRACE_ID, 2],
    ]);
  });

  it('флаг 00: заголовки идут дальше, но ничего не записано', () => {
    const r = propagate('unsampled');
    expect(r.hops.map((h) => h.header.slice(-2))).toEqual(['00', '00']);
    expect(r.stored).toEqual([]);
  });
});
