import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { typecheck } from './typecheck';

const load = async (name: string) => readFileSync(new URL(`../../node_modules/typescript-api/lib/${name}`, import.meta.url), 'utf8');

const helpers = `
type Expect<T extends true> = T;
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
`;

describe('typecheck', () => {
  it('правильные типы', async () => {
    const res = await typecheck('type MyPick<T, K extends keyof T> = { [P in K]: T[P] };', `${helpers}
      interface Todo { a: string; b: number }
      type cases = [Expect<Equal<MyPick<Todo, 'a'>, { a: string }>>];
      // @ts-expect-error
      type bad = MyPick<Todo, 'zzz'>;
      const arr = [1, 2].at(-1);`, load);
    expect(res.tests).toEqual([{ name: 'Все проверки типов сходятся', passed: true }]);
  });

  it('ошибки с номером строки', async () => {
    const res = await typecheck('type MyPick<T, K> = any;', `${helpers}
type cases = [Expect<Equal<MyPick<{ a: 1 }, 'a'>, { a: 1 }>>];`, load);
    expect(res.tests?.[0].passed).toBe(false);
    expect(res.tests?.[0].name).toMatch(/тесты, строка 5/);
  });
});
