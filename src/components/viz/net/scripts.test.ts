import { describe, expect, it } from 'vitest';
import { scriptTimeline, type ScriptType } from './scripts';

const scene = (types: [ScriptType, ScriptType, ScriptType], scanner = true, css: number | null = 50) =>
  scriptTimeline({
    parse: 100,
    css,
    scanner,
    scripts: [
      { name: 'vendor', type: types[0], at: 4, load: 80, exec: 40 },
      { name: 'app', type: types[1], at: 4, load: 40, exec: 30 },
      { name: 'stats', type: types[2], at: 4, load: 30, exec: 10 },
    ],
  });

describe('scriptTimeline', () => {
  it('обычные: парсер стоит до 80-й мс, разбор заканчивается на 256-й', () => {
    const r = scene(['classic', 'classic', 'classic']);
    expect(r.order).toEqual(['vendor', 'app', 'stats']);
    expect(r.runs.map((x) => x.execStart)).toEqual([80, 120, 150]);
    expect(r.parseEnd).toBe(256);
    expect(r.domContentLoaded).toBe(256);
    expect(r.main.find((s) => s.kind === 'wait')).toEqual({ kind: 'wait', start: 4, end: 80, name: 'vendor' });
  });
  it('defer: разбор без остановок до 100, затем по порядку документа, DCL на 180', () => {
    const r = scene(['defer', 'defer', 'defer']);
    expect(r.parseEnd).toBe(100);
    expect(r.order).toEqual(['vendor', 'app', 'stats']);
    expect(r.runs.map((x) => x.execStart)).toEqual([100, 140, 170]);
    expect(r.domContentLoaded).toBe(180);
  });
  it('module ведёт себя как defer', () => {
    expect(scene(['module', 'module', 'module']).runs).toEqual(
      scene(['defer', 'defer', 'defer']).runs.map((x) => ({ ...x, type: 'module' })),
    );
  });
  it('async: по готовности, прерывая разбор; app раньше vendor', () => {
    const r = scene(['async', 'async', 'async']);
    expect(r.order).toEqual(['stats', 'app', 'vendor']);
    expect(r.runs.map((x) => x.execStart)).toEqual([80, 40, 30]);
    expect(r.parseEnd).toBe(180);
    expect(r.main.filter((s) => s.kind === 'parse').map((s) => [s.start, s.end])).toEqual([
      [0, 4],
      [4, 30],
      [70, 80],
      [120, 180],
    ]);
  });
  it('async не ждёт CSS, обычный и defer — ждут', () => {
    const slow = (t: ScriptType) =>
      scriptTimeline({ parse: 10, css: 200, scanner: true, scripts: [{ name: 'a', type: t, at: 0, load: 20, exec: 5 }] });
    expect(slow('async').runs[0].execStart).toBe(20);
    expect(slow('classic').runs[0].execStart).toBe(200);
    expect(slow('defer').runs[0].execStart).toBe(200);
    expect(slow('classic').main[0]).toEqual({ kind: 'wait', start: 0, end: 200, name: 'CSS' });
  });
  it('без preload-сканера обычные скрипты грузятся друг за другом', () => {
    const r = scene(['classic', 'classic', 'classic'], false);
    expect(r.runs.map((x) => x.loadStart)).toEqual([4, 124, 194]);
    expect(r.parseEnd).toBe(330);
  });
  it('async ждёт, пока главный поток освободится, и не задерживает DOMContentLoaded после разбора', () => {
    const r = scriptTimeline({
      parse: 20,
      css: null,
      scanner: true,
      scripts: [
        { name: 'big', type: 'classic', at: 0, load: 10, exec: 50 },
        { name: 'late', type: 'async', at: 0, load: 30, exec: 5 },
        { name: 'slow', type: 'async', at: 0, load: 500, exec: 5 },
      ],
    });
    expect(r.runs[1].execStart).toBe(60);
    expect(r.domContentLoaded).toBe(85);
    expect(r.runs[2].execStart).toBe(500);
    expect(r.allDone).toBe(505);
  });
});
