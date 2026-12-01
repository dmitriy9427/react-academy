import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createWritable as createWritableEx, pipeBackpressure } from '../../../../content/29-nodejs/03-streams-events.ex';
import { DEFAULTS, createSim, evLine, simulate, stateAt, summarize, type CreateWritable, type Ev, type Params, type Pipe } from './backpressure';

const solution = <T,>(code: string, name: string) => new Function(`${code}\nreturn ${name};`)() as T;
const lessonWritable = solution<CreateWritable>(createWritableEx.solution!, 'createWritable');
const lessonPipe = solution<Pipe>(pipeBackpressure.solution!, 'pipe');

/** Настоящий stream.Writable: строка из k символов = k байт, порог в тех же единицах */
const nodeWritable: CreateWritable = ({ highWaterMark, write }) =>
  new Writable({
    highWaterMark,
    write(chunk: Buffer, _enc, cb) {
      write(chunk.toString(), () => cb());
    },
  }) as unknown as ReturnType<CreateWritable>;

const flat = (tr: Ev[]) => tr.map((e) => [Math.round(e.t * 1000) / 1000, e.kind, e.len, e.ok ?? null].join(' '));

/** Прогон с настоящим Node: между событиями отдаём управление nextTick и setImmediate */
async function runNode(p: Params, pipe?: Pipe) {
  const sim = createSim(p, { createWritable: nodeWritable, pipe });
  await new Promise((r) => setImmediate(r));
  while (sim.step()) await new Promise((r) => setImmediate(r));
  return sim.trace;
}

const cases: [string, Params][] = [
  ['по умолчанию (числа урока)', DEFAULTS],
  ['порог 64 КиБ', { ...DEFAULTS, hwm: 64 }],
  ['мелкие чанки', { ...DEFAULTS, chunk: 2, produce: 7, consume: 2 }],
  ['чанк больше порога', { ...DEFAULTS, chunk: 16, total: 240 }],
  ['диск быстрее источника', { ...DEFAULTS, produce: 2, consume: 5 }],
  ['скорости равны', { ...DEFAULTS, produce: 3, consume: 3 }],
];

describe('модель совпадает с настоящим stream.Writable', () => {
  it.each(cases)('%s — с backpressure', async (_, p) => {
    expect(flat(await runNode({ ...p, respect: true }))).toEqual(flat(simulate({ ...p, respect: true })));
  });
  it.each(cases)('%s — без backpressure', async (_, p) => {
    expect(flat(await runNode({ ...p, respect: false }))).toEqual(flat(simulate({ ...p, respect: false })));
  });
});

describe('модель совпадает с эталонами урока', () => {
  it.each(cases)('%s — createWritable и pipe из 29/03', (_, p) => {
    const sim = createSim({ ...p, respect: true }, { createWritable: lessonWritable, pipe: lessonPipe });
    while (sim.step());
    expect(flat(sim.trace)).toEqual(flat(simulate({ ...p, respect: true })));
  });
  it('настоящий Node с pipe из урока', async () => {
    expect(flat(await runNode(DEFAULTS, lessonPipe))).toEqual(flat(simulate(DEFAULTS)));
  });
});

describe('числа на схеме', () => {
  const tr = simulate(DEFAULTS);
  it('как в CodeSteps урока: 6 КиБ → true, 18 КиБ → false, пауза, drain при пустом буфере', () => {
    const lines = tr.map((e) => evLine(e, DEFAULTS)).filter(Boolean).slice(0, 9);
    expect(lines).toEqual([
      '    0 мс  write(6 КиБ) → true   буфер 6 КиБ',
      '  0,5 мс  write(6 КиБ) → true   буфер 12 КиБ',
      '    1 мс  write(6 КиБ) → false  буфер 18 КиБ ≥ 16',
      '    1 мс  src.pause()',
      '    2 мс  диск записал 6 КиБ  буфер 12 КиБ',
      '    4 мс  диск записал 6 КиБ  буфер 6 КиБ',
      '    6 мс  диск записал 6 КиБ  буфер 0 КиБ',
      "    6 мс  'drain'",
      '    6 мс  src.resume()',
    ]);
  });
  it('с backpressure буфер не выше порога + чанк, без — растёт до сотни КиБ; конец одинаковый', () => {
    const a = summarize(tr);
    const b = summarize(simulate({ ...DEFAULTS, respect: false }));
    expect(a.peak).toBe(18);
    expect(b.peak).toBeGreaterThan(150);
    expect(a.finish).toBe(80);
    expect(b.finish).toBe(80);
    expect(b.writesFalse).toBeGreaterThan(30);
    expect(b.pauses).toBe(0);
    expect(tr.filter((e) => e.kind === 'drain').length).toBe(a.pauses);
  });
  it('состояние в момент времени', () => {
    const s = stateAt(tr, DEFAULTS, 3);
    expect(s).toMatchObject({ len: 12, paused: true, produced: 18, written: 6 });
    expect(s.disk).toBeCloseTo(0.5);
    expect(stateAt(tr, DEFAULTS, 80).finished).toBe(true);
  });
});
