import { describe, expect, it } from 'vitest';
import {
  ParseError,
  applyFixes,
  arrowsToFunctions,
  calleeName,
  deepestAt,
  fixPasses,
  flatten,
  generate,
  label,
  matchSelector,
  parse,
  preferDotFixes,
  renameImport,
  replaceCalls,
  tokens,
  walkEvents,
  type AstNode,
} from './ast';

const lines = (code: string) =>
  flatten(parse(code).ast).map((it) => `${'  '.repeat(it.depth)}${it.field ? it.field + ': ' : ''}${label(it.node)}  [${it.node.range.join(',')}]`);

describe('дерево — числа урока 24/02', () => {
  it('console.log(1); печатается как в выводе скрипта урока', () => {
    expect(lines('console.log(1);\n')).toEqual([
      'Program  [0,16]',
      '  body: ExpressionStatement  [0,15]',
      '    expression: CallExpression  [0,14]',
      '      callee: MemberExpression  [0,11]',
      '        object: Identifier console  [0,7]',
      '        property: Identifier log  [8,11]',
      '      arguments: Literal 1  [12,13]',
    ]);
  });

  it('токены console.log(1); — таблица урока', () => {
    expect(tokens('console.log(1);').map((t) => `${t.value} ${t.type} ${t.range.join(',')}`)).toEqual([
      'console Identifier 0,7',
      '. Punctuator 7,8',
      'log Identifier 8,11',
      '( Punctuator 11,12',
      '1 Numeric 12,13',
      ') Punctuator 13,14',
      '; Punctuator 14,15',
    ]);
  });

  it('const total = price * 2; — диапазоны из таблицы урока', () => {
    expect(lines('const total = price * 2;')).toEqual([
      'Program  [0,24]',
      '  body: VariableDeclaration const  [0,24]',
      '    declarations: VariableDeclarator  [6,23]',
      '      id: Identifier total  [6,11]',
      '      init: BinaryExpression *  [14,23]',
      '        left: Identifier price  [14,19]',
      '        right: Literal 2  [22,23]',
    ]);
  });

  it('формы записи: computed, ChainExpression, комментарии не узлы', () => {
    expect(lines("console['log'](x);")[3]).toBe('      callee: MemberExpression [ ]  [0,14]');
    expect(lines('console?.log(x);')[2]).toBe('    expression: ChainExpression  [0,15]');
    const { ast, comments } = parse('// console.log(1)\n');
    expect(flatten(ast)).toHaveLength(1);
    expect(comments).toEqual([{ type: 'Line', value: ' console.log(1)', range: [0, 17] }]);
  });

  it('ошибка разбора: return вне функции', () => {
    try {
      parse('if (a == b) { return; }');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ParseError);
      expect((e as ParseError).message).toBe("'return' outside of function");
    }
  });

  it('щелчок по символу — самый глубокий узел', () => {
    const items = flatten(parse('const total = price * 2;').ast);
    expect(label(items[deepestAt(items, 15)!].node)).toBe('Identifier price');
    expect(label(items[deepestAt(items, 20)!].node)).toBe('BinaryExpression *');
    expect(label(items[deepestAt(items, 23)!].node)).toBe('VariableDeclaration const');
  });
});

describe('обход в глубину — a(b(1));', () => {
  it('порядок входов и выходов как в уроке', () => {
    const items = flatten(parse('a(b(1));').ast);
    const ev = walkEvents(items).map((e) => `${e.kind === 'enter' ? 'вход' : 'выход'} ${label(items[e.id].node)}`);
    expect(ev).toEqual([
      'вход Program',
      'вход ExpressionStatement',
      'вход CallExpression',
      'вход Identifier a',
      'выход Identifier a',
      'вход CallExpression',
      'вход Identifier b',
      'выход Identifier b',
      'вход Literal 1',
      'выход Literal 1',
      'выход CallExpression',
      'выход CallExpression',
      'выход ExpressionStatement',
      'выход Program',
    ]);
  });
});

describe('селекторы — таблица урока 24/02', () => {
  const found = (code: string, sel: string) => {
    const items = flatten(parse(code).ast);
    return matchSelector(items, sel).map((id) => code.slice(...items[id].node.range));
  };
  it('четыре селектора', () => {
    expect(found('const _a = _b + c;', 'Identifier[name=/^_/]')).toEqual(['_a', '_b']);
    expect(found('function f(x) { return y; }', 'FunctionDeclaration > Identifier')).toEqual(['f', 'x']);
    expect(found('f(g(1)); h.i();', 'CallExpression > Identifier.callee')).toEqual(['f', 'g']);
    expect(found("import _ from 'lodash';\nimport React from 'react';", 'ImportDeclaration[source.value="lodash"]')).toEqual(["import _ from 'lodash';"]);
  });
  it('потомок через пробел и неверный селектор', () => {
    expect(found('function f(x) { return y; }', 'FunctionDeclaration Identifier')).toEqual(['f', 'x', 'y']);
    expect(() => found('a;', 'Identifier[name')).toThrow(/ожидалась ]/);
  });
});

describe('правки — числа урока 24/02', () => {
  it("console['log'](x); → правка [7,14] '.log'", () => {
    const code = "console['log'](x);";
    const fixes = preferDotFixes(parse(code).ast);
    expect(fixes.map((f) => [f.range, f.text])).toEqual([[[7, 14], '.log']]);
    expect(applyFixes(code, fixes).output).toBe('console.log(x);');
  });

  it("g['h']['i']; — касающиеся правки и три прохода", () => {
    const passes = fixPasses("g['h']['i'];");
    expect(passes.map((p) => p.text)).toEqual(["g['h']['i'];", "g.h['i'];", 'g.h.i;']);
    expect(passes[0].steps.map((s) => [s.fix.range, s.applied, s.lastPosBefore])).toEqual([
      [[1, 6], true, -Infinity],
      [[6, 11], false, 6],
    ]);
    expect(passes[1].fixes.map((f) => f.range)).toEqual([[3, 8]]);
    expect(passes[2].fixes).toEqual([]);
  });

  it('не трогает a?.[\'b\'], a[\'b-c\'], a[name]', () => {
    expect(preferDotFixes(parse("a?.['b']; a['b-c']; a[name]; a[1];").ast)).toEqual([]);
  });
});

describe('codemod — числа урока 24/03', () => {
  const RENAME = { source: 'ui-kit', from: 'Btn', to: 'Button' };
  it('renameImport: три правки и результат из урока', () => {
    const code = "import { Btn, Icon } from 'ui-kit';\nconst a = Btn;\nfoo({ Btn });\n";
    const { fixes } = renameImport(parse(code).ast, RENAME);
    expect(fixes.map((f) => [f.range, f.text])).toEqual([
      [[9, 12], 'Button'],
      [[46, 49], 'Button'],
      [[57, 60], 'Btn: Button'],
    ]);
    expect(applyFixes(code, fixes).output).toBe("import { Button, Icon } from 'ui-kit';\nconst a = Button;\nfoo({ Btn: Button });\n");
  });

  it('renameImport: файл таблицы ролей (совпадает с деревом, снятым jscodeshift в задаче)', () => {
    const code = "import { Btn, Icon } from 'ui-kit';\nimport { Btn as Other } from 'other';\nconst a = Btn;\nfoo(Btn, obj.Btn, { Btn: 1 }, { Btn });";
    const { fixes, roles } = renameImport(parse(code).ast, RENAME);
    expect(applyFixes(code, fixes).output).toBe(
      "import { Button, Icon } from 'ui-kit';\nimport { Btn as Other } from 'other';\nconst a = Button;\nfoo(Button, obj.Btn, { Btn: 1 }, { Btn: Button });",
    );
    expect(roles.map((r) => r.change)).toEqual([true, false, true, true, false, false, true]);
  });

  it('renameImport: алиас меняет только имя в пакете', () => {
    const code = "import { Btn as B } from 'ui-kit';\nconst Btn = 1;\nuse(B, Btn);";
    const { fixes } = renameImport(parse(code).ast, RENAME);
    expect(applyFixes(code, fixes).output).toBe("import { Button as B } from 'ui-kit';\nconst Btn = 1;\nuse(B, Btn);");
  });

  it('replaceCalls: таблица правил урока', () => {
    const run = (code: string) => {
      const { fixes } = replaceCalls(parse(code).ast, code, { callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] });
      return applyFixes(code, fixes).output;
    };
    expect(replaceCalls(parse('oldApi(x, 2);').ast, 'oldApi(x, 2);', { callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] }).fixes.map((f) => [f.range, f.text])).toEqual([
      [[0, 12], 'newApi({ a: x, b: 2 })'],
    ]);
    expect(run('oldApi(a, b);')).toBe('newApi({ a, b });');
    expect(run('oldApi(b, a);')).toBe('newApi({ a: b, b: a });');
    expect(run('oldApi(1);')).toBe('newApi({ a: 1 });');
    expect(run('oldApi();')).toBe('newApi({});');
    expect(run('oldApi(1, 2, 3);')).toBe('oldApi(1, 2, 3);');
    expect(run('oldApi(...xs);')).toBe('oldApi(...xs);');
    expect(run('api.oldApi(1, 2);')).toBe('api.oldApi(1, 2);');
    expect(run('const keep = oldApi;')).toBe('const keep = oldApi;');
  });

  it('replaceCalls: роли пропущенных мест', () => {
    const code = 'oldApi(1, 2, 3);\noldApi(...xs);\napi.oldApi(1, 2);\nconst keep = oldApi;';
    const { roles, fixes } = replaceCalls(parse(code).ast, code, { callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] });
    expect(fixes).toEqual([]);
    expect(roles.map((r) => [code.slice(...r.range), r.change])).toEqual([
      ['oldApi(1, 2, 3)', false],
      ['oldApi(...xs)', false],
      ['api.oldApi(1, 2)', false],
      ['oldApi', false],
    ]);
  });

  it('calleeName', () => {
    const callee = (c: string) => calleeName(((parse(c).ast.body as AstNode[])[0].expression as { callee: AstNode }).callee);
    expect(callee('a.b.c();')).toBe('a.b.c');
    expect(callee("console['log']();")).toBe('console.log');
    expect(callee('console[name]();')).toBe(null);
    expect(callee('f()();')).toBe(null);
  });
});

describe('транспайлер — 22/05', () => {
  const tr = (code: string) => {
    const { ast, steps } = arrowsToFunctions(parse(code).ast, code);
    return { out: generate(ast as never, code), steps };
  };
  it('стрелка → function', () => {
    expect(tr('const f = x => x + 1;').out).toBe('const f = function (x) { return x + 1; };');
    expect(tr('const add = (a, b) => a + b;').out).toBe('const add = function (a, b) { return a + b; };');
  });
  it('вложенные: сначала самая вложенная', () => {
    const { out, steps } = tr('const curry = a => b => a + b;');
    expect(steps.map((s) => s.before)).toEqual(['b => a + b', 'a => function (b) { return a + b; }']);
    expect(out).toBe('const curry = function (a) { return function (b) { return a + b; }; };');
  });
  it('this → .bind(this)', () => {
    const { out, steps } = tr('const o = { n: 5, later() { return [1, 2].map(x => x + this.n); } };');
    expect(steps[0].bind).toBe(true);
    expect(out).toBe('const o = { n: 5, later() { return [1, 2].map((function (x) { return x + this.n; }).bind(this)); } };');
  });
  it('приоритет: 1 + 2 * 3 и (1 + 2) * 3', () => {
    expect(generate(parse('(1 + 2) * 3;').ast as never, '')).toBe('(1 + 2) * 3;');
    expect(generate(parse('1 + 2 * 3;').ast as never, '')).toBe('1 + 2 * 3;');
  });
  it('шаг за шагом: limit', () => {
    const code = 'const curry = a => b => a + b;';
    const one = arrowsToFunctions(parse(code).ast, code, 1);
    expect(generate(one.ast as never, code)).toBe('const curry = a => function (b) { return a + b; };');
  });
});
