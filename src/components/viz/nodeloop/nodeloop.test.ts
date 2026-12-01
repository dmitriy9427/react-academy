import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createLoop as createLoopEx, loopOrderQuiz } from '../../../../content/29-nodejs/01-event-loop.ex';
import { SCENARIOS, output, simulate, type Op, type Scenario } from './nodeloop';

type Loop = Record<'setTimeout' | 'setImmediate' | 'nextTick' | 'microtask' | 'io', (fn: () => void, d?: number) => void> & {
  run: (main: () => void) => void;
};
const createLoop = new Function(`${createLoopEx.solution}\nreturn createLoop;`)() as () => Loop;

const sc = (id: string) => SCENARIOS.find((s) => s.id === id)!;

/** Прогнать сценарий через эталон `createLoop` урока */
function runEx(s: Scenario): string[] {
  const log: string[] = [];
  const loop = createLoop();
  const exec = (ops: Op[]) => () => {
    for (const op of ops) {
      const fn = exec(op.body ?? []);
      if (op.kind === 'log') log.push(op.text!);
      else if (op.kind === 'timeout') loop.setTimeout(fn, op.delay);
      else if (op.kind === 'immediate') loop.setImmediate(fn);
      else if (op.kind === 'tick') loop.nextTick(fn);
      else if (op.kind === 'micro') loop.microtask(fn);
      else loop.io(fn);
    }
  };
  loop.run(exec(s.ops));
  return log;
}

const dir = mkdtempSync(join(tmpdir(), 'nodeloop-'));
/** Запустить код сценария настоящим Node (CommonJS) */
function runNode(s: Scenario): string[] {
  const file = join(dir, `${s.id}.cjs`);
  writeFileSync(file, s.code);
  return execFileSync(process.execPath, [file], { encoding: 'utf8' }).trim().split('\n');
}

describe('модель совпадает с эталоном createLoop урока 29/01', () => {
  it.each(['basic', 'nested', 'timers'])('%s', (id) => {
    expect(output(sc(id))).toEqual(runEx(sc(id)));
  });

  it('квиз при I/O в ближайшем poll — как createLoop', () => {
    const s = sc('quiz');
    const fast = { ...s, ops: s.ops.map((o) => (o.kind === 'io' ? { ...o, wait: 1 } : o)) };
    expect(output(fast)).toEqual(runEx(fast));
  });
});

describe('модель совпадает с настоящим Node', () => {
  it.each(['basic', 'nested', 'timers'])('%s', (id) => {
    expect(runNode(sc(id))).toEqual(output(sc(id)));
  });

  it('квиз: каждый запуск — один из двух вариантов модели', () => {
    const s = sc('quiz');
    const variants = [output(s, { ripe: true }), output(s, { ripe: false })].map((v) => v.join(' '));
    for (let i = 0; i < 4; i++) expect(variants).toContain(runNode(s).join(' '));
  });
});

describe('числа и выводы урока', () => {
  it('CodeSteps «Кто за кем»', () => {
    expect(output(sc('basic'))).toEqual(['start', 'end', 'tick', 'promise', 'immediate']);
  });

  it('квиз: верные варианты выполняются в обоих режимах, неверный — нет', () => {
    const ripe = output(sc('quiz'), { ripe: true });
    const raw = output(sc('quiz'), { ripe: false });
    expect(ripe).toEqual(['sync', 'tick', 'promise', 'timeout', 'immediate', 'io-immediate', 'io-timeout']);
    expect(raw).toEqual(['sync', 'tick', 'promise', 'immediate', 'timeout', 'io-immediate', 'io-timeout']);
    const correct = loopOrderQuiz.options.map((o) => Boolean(o.correct));
    expect(correct).toEqual([true, true, false, true]);
    for (const v of [ripe, raw]) {
      expect(v[0]).toBe('sync');
      expect(v.indexOf('tick')).toBeLessThan(v.indexOf('promise'));
      expect(v.indexOf('io-immediate')).toBeLessThan(v.indexOf('io-timeout'));
    }
    expect(ripe.indexOf('timeout') < ripe.indexOf('immediate')).not.toBe(raw.indexOf('timeout') < raw.indexOf('immediate'));
  });

  it('nextTick из микрозадачи ждёт конца микрозадач', () => {
    expect(output(sc('nested'))).toEqual(['t1', 'm1', 'm2', 'micro-in-tick', 'tick-in-micro']);
  });

  it('шаги: фазы идут по порядку, очереди видны, immediate из check помечен «на следующий виток»', () => {
    const steps = simulate(sc('quiz'));
    expect(steps[0].where).toBe('main');
    expect(steps.at(-1)!.where).toBe('end');
    const order = ['timers', 'pending', 'poll', 'check', 'close'];
    for (let i = 1; i < steps.length; i++) {
      const [a, b] = [steps[i - 1], steps[i]];
      if (a.tick === b.tick && order.includes(a.where) && order.includes(b.where)) expect(order.indexOf(b.where)).toBeGreaterThanOrEqual(order.indexOf(a.where));
    }
    const reg = steps.find((s) => s.where === 'main' && s.lines[0] === 4)!;
    expect(reg.check.map((i) => i.label)).toEqual(['immediate']);
    const io = steps.find((s) => s.where === 'poll' && s.running === 'readFile')!;
    expect(io.check.map((i) => i.label)).toEqual(['io-immediate']);
    expect(io.timers.map((i) => [i.label, i.due])).toEqual([['io-timeout', 3]]);
  });

  it('прыжок часов к ближайшему таймеру', () => {
    const jump = simulate(sc('timers')).find((s) => s.note.includes('прыгают'))!;
    expect(jump.now).toBe(10);
    expect(jump.note).toContain('1 → 10');
  });

  it('immediate, созданный в check, помечен later', () => {
    const s: Scenario = {
      id: 'x',
      title: '',
      code: '',
      ops: [{ kind: 'immediate', line: 1, body: [{ kind: 'log', text: 'i1', line: 2 }, { kind: 'immediate', line: 3, body: [{ kind: 'log', text: 'i2', line: 3 }] }] }],
    };
    const st = simulate(s).find((x) => x.running === 'i1')!;
    expect(st.check).toEqual([expect.objectContaining({ label: 'i2', later: true })]);
    expect(output(s)).toEqual(runEx(s));
  });
});
