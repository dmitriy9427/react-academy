import { describe, expect, it } from 'vitest';
import { diffLines } from './diff';
import { runCode, runTests } from './harness';
import { inspect } from './inspect';

describe('inspect', () => {
  it('форматирует значения как Node', () => {
    expect(inspect('a')).toBe('a');
    expect(inspect(['a', 1, null, undefined])).toBe("[ 'a', 1, null, undefined ]");
    expect(inspect({ a: 1, 'b-c': [1, 2] })).toBe("{ a: 1, 'b-c': [ 1, 2 ] }");
    expect(inspect({})).toBe('{}');
    expect(inspect([])).toBe('[]');
    expect(inspect(new Map([['k', 1]]))).toBe("Map(1) { 'k' => 1 }");
    expect(inspect(new Set([1, 2]))).toBe('Set(2) { 1, 2 }');
    expect(inspect(-0)).toBe('-0');
    expect(inspect(10n)).toBe('10n');
    expect(inspect(function foo() {})).toBe('[Function: foo]');
    expect(inspect(class Foo {})).toBe('[class Foo]');
    expect(inspect({ a: { b: { c: { d: 1 } } } })).toBe('{ a: { b: { c: [Object] } } }');
    class User {
      name = 'Ann';
    }
    expect(inspect(new User())).toBe("User { name: 'Ann' }");
    expect(inspect(Object.create(null))).toBe('[Object: null prototype] {}');
    // eslint-disable-next-line no-sparse-arrays
    expect(inspect([1, , 3])).toBe('[ 1, <1 empty item>, 3 ]');
    const self: Record<string, unknown> = {};
    self.self = self;
    expect(inspect(self)).toBe('{ self: [Circular] }');
  });
});

describe('runCode', () => {
  it('сохраняет порядок event loop', async () => {
    const res = await runCode(`
      console.log(1);
      setTimeout(() => console.log(4), 0);
      Promise.resolve().then(() => console.log(3));
      console.log(2);
    `);
    expect(res.logs.map((l) => l.text)).toEqual(['1', '2', '3', '4']);
  });

  it('работает в strict mode и ловит ошибки', async () => {
    const res = await runCode(`function f() { return this } console.log(f()); null.x;`);
    expect(res.logs[0].text).toBe('undefined');
    expect(res.error).toMatch(/TypeError/);
  });

  it('останавливает забытый setInterval', async () => {
    const res = await runCode(`setInterval(() => {}, 10)`, { maxWaitMs: 100 });
    expect(res.timedOut).toBe(true);
  });

  it('поддерживает top-level await', async () => {
    const res = await runCode(`await new Promise(r => setTimeout(r, 10)); console.log('done')`);
    expect(res.logs[0].text).toBe('done');
  });
});

describe('runTests', () => {
  it('считает пройденные и упавшие тесты', async () => {
    const res = await runTests(
      'function sum(a, b) { return a + b }',
      `
      describe('sum', () => {
        it('складывает', () => expect(sum(1, 2)).toBe(3));
        it('падает', () => expect(sum(1, 2)).toBe(4));
        it('сравнивает объекты', () => expect({ a: [1] }).toEqual({ a: [1] }));
      });
    `,
    );
    expect(res.tests?.map((t) => t.passed)).toEqual([true, false, true]);
    expect(res.tests?.[1].name).toBe('sum › падает');
    expect(res.tests?.[1].error).toContain('Ожидалось: 4');
  });

  it('фейковые таймеры и моки', async () => {
    const res = await runTests(
      `function later(fn) { setTimeout(fn, 1000) }`,
      `
      it('вызывает через секунду', () => {
        vi.useFakeTimers();
        const spy = vi.fn();
        later(spy);
        vi.advanceTimersByTime(999);
        expect(spy).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(spy).toHaveBeenCalledTimes(1);
      });
      it('Date.now подчиняется фейковому времени', () => {
        vi.useFakeTimers();
        vi.setSystemTime(1000);
        vi.advanceTimersByTime(500);
        expect(Date.now()).toBe(1500);
      });
    `,
    );
    expect(res.tests?.every((t) => t.passed)).toBe(true);
  });

  it('resolves / rejects / toThrow', async () => {
    const res = await runTests(
      '',
      `
      it('a', async () => { await expect(Promise.resolve(1)).resolves.toBe(1) });
      it('b', async () => { await expect(Promise.reject(new Error('x'))).rejects.toThrow('x') });
      it('c', () => { expect(() => { throw new TypeError('bad') }).toThrow(TypeError) });
      it('d', () => { expect({ id: 1, n: 'a' }).toEqual({ id: expect.any(Number), n: 'a' }) });
    `,
    );
    expect(res.tests?.map((t) => t.passed)).toEqual([true, true, true, true]);
  });

  it('сообщает о синтаксической ошибке', async () => {
    const res = await runTests('function (', 'it("x", () => {})');
    expect(res.tests?.[0].passed).toBe(false);
    expect(res.error).toMatch(/SyntaxError/);
  });

  it('обрывает зависший тест', async () => {
    const res = await runTests('', `it('hang', () => new Promise(() => {}))`, { testTimeoutMs: 50 });
    expect(res.tests?.[0].error).toMatch(/не завершился/);
  });
});

describe('diffLines', () => {
  it('находит добавленные и удалённые строки', () => {
    expect(diffLines('a\nb\nc', 'a\nc\nd')).toEqual([
      { type: 'same', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'same', text: 'c' },
      { type: 'add', text: 'd' },
    ]);
  });
});
