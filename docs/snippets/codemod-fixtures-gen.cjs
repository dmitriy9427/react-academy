// Снимает деревья для тестов урока 24/03 (content/24-quality/03-codemods.ex.ts): прогоняет эталонные решения (константы
// CODEMOD_HELPERS, RUNNER_CODE и др. читаются прямо из .ex.ts) на всех сценариях тестов, записывает каждый текст, который разбирался
// (включая промежуточные результаты проходов), и печатает строки reg(текст, () => дерево); в файл, путь которого — argv[2].
// Результат вставляется в FX_TREES. Запуск (в scratchpad, не в репозитории): npm i espree; node codemod-fixtures-gen.cjs fx.txt
// Список сценариев ниже должен совпадать с тестами; нехватку дерева тест покажет ошибкой «Нет готового дерева для текста».
const espree = require('espree');
const fs = require('fs');
const FILE = '/Users/dima/projects/react-academy/content/24-quality/03-codemods.ex.ts';
const src = fs.readFileSync(FILE, 'utf8');
const grab = (name) => {
  const m = src.match(new RegExp('const ' + name + ' = String\\.raw`([\\s\\S]*?)`;'));
  if (!m) throw new Error('no ' + name);
  return m[1];
};
const code = ['CODEMOD_HELPERS', 'CALLEE_NAME_CODE', 'RUNNER_CODE', 'LIST_IMPORTS_CODE', 'RENAME_IMPORT_CODE', 'REPLACE_CALLS_CODE'].map(grab).join('\n');
const lib = new Function(code + '\nreturn { createCodemodRunner, renameImport, replaceCalls, listImports };')();

const texts = [];
const record = (t) => { if (!texts.includes(t)) texts.push(t); };
const real = (t) => espree.parse(t, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
const parse = (t) => { record(t); return real(t); };
const L = (...lines) => lines.join('\n');
const runner = lib.createCodemodRunner(parse);

// listImports (прямой разбор)
[
  L("import React from 'react';", "import { Btn, Icon as Ic } from 'ui-kit';", "import * as utils from './utils';", "import './styles.css';"),
  'import def, { x as y, z } from "m";',
  'const a = 1;',
  L('const a = 1;', 'import { q } from "q";'),
].forEach(record);

// runner
const rename = (file, api) => {
  const j = api.jscodeshift;
  const root = j(file.source);
  root.find(j.CallExpression, { callee: { name: 'f' } }).replaceWith((node) => 'g(' + node.arguments.map((a) => j(a).toSource()).join(', ') + ')');
  return root.toSource();
};
const removeCall = (name) => (file, api) => {
  const j = api.jscodeshift;
  const root = j(file.source);
  root.find(j.ExpressionStatement, { expression: { callee: { name } } }).remove();
  return root.toSource();
};
const replX = (file, api) => {
  const j = api.jscodeshift;
  const root = j(file.source);
  root.find(j.CallExpression, { callee: { name: 'f' } }).replaceWith('X');
  return root.toSource();
};
const justParse = (file, api) => { api.jscodeshift(file.source); return undefined; };
runner.run(justParse, L('foo(1);', 'bar(foo(2));', 'obj.foo(3);'));
runner.run(justParse, 'f(f(1));');
runner.run(justParse, 'f(  1 + 2  );');
runner.run(rename, L('const  a = f( 1 ) ;  // keep', 'let b = 2;'));
runner.run(replX, L('const  a = f( 1 ) ;  // keep', 'let b = 2;'));
const rm = L('a();', 'b();', 'c();', '');
runner.run(removeCall('b'), rm);
runner.run(removeCall('c'), rm);
runner.run(removeCall('a'), rm);
runner.run(removeCall('b'), L('a();', 'b();'));
runner.run(rename, L('f(1);', 'f(2);'));
runner.run(rename, 'f(f(1));');
runner.run(rename, 'g(g(1));');
runner.run(() => undefined, 'f(1);');

// renameImport
const rn = lib.renameImport({ source: 'ui-kit', from: 'Btn', to: 'Button' });
[
  L("import { Btn, Icon } from 'ui-kit';", "import { Btn as Other } from 'other';", 'const a = Btn;', 'foo(Btn, obj.Btn, { Btn: 1 }, { Btn });'),
  L("import { Btn as B } from 'ui-kit';", 'const Btn = 1;', 'use(B, Btn);'),
  L("import { Btn } from 'ui-kit';", 'const x = { [Btn]: 1, Btn: Btn, get: () => Btn };', 'obj[Btn];', 'obj.Btn.prop;'),
  L('// кнопки', 'import {   Btn,   Icon   } from "ui-kit";', 'const a = Btn;'),
  L("import { Icon } from 'ui-kit';", 'const Btn = 1;', 'use(Btn);'),
  L("import { Btn } from 'other';", 'use(Btn);'),
].forEach((t) => console.error('RN', JSON.stringify(runner.run(rn, t).output)));
runner.run(rn, L("import { Button, Icon } from 'ui-kit';", "import { Btn as Other } from 'other';", 'const a = Button;', 'foo(Button, obj.Btn, { Btn: 1 }, { Btn: Button });'));

// replaceCalls
const mig = lib.replaceCalls({ callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] });
[
  L('oldApi(x, 2);', 'oldApi(a, b);', 'oldApi(1, b);', 'oldApi(b, a);'),
  L('oldApi();', 'oldApi(1);', 'oldApi(1, 2, 3);', 'oldApi(...xs);'),
  'oldApi(oldApi(1, 2), 3);',
  L("const r = oldApi( 'x' , \"y\" ) ;  // done", 'const keep = oldApi;'),
  L('newApi({ a: x, b: 2 });', 'newApi({ a, b });', 'newApi({ a: 1, b });', 'newApi({ a: b, b: a });'),
].forEach((t) => console.error('RC', JSON.stringify(runner.run(mig, t))));
console.error('RC', JSON.stringify(runner.run(lib.replaceCalls({ callee: 'api.oldApi', to: 'newApi', keys: ['a', 'b'] }), L('api.oldApi(1, 2);', 'oldApi(1, 2);', 'console.oldApi(1);'))));
console.error('RC', JSON.stringify(runner.run(lib.replaceCalls({ callee: 'fetchUser', to: 'getUser', keys: ['id', 'opts'] }), 'const u = fetchUser(id, { cache: true });')));

const emit = (v) => {
  if (Array.isArray(v)) return '[' + v.map(emit).join(',') + ']';
  if (v && typeof v === 'object') {
    if (typeof v.type === 'string' && v.range) {
      const { type, range, loc, start, end, ...rest } = v;
      const props = Object.entries(rest).map(([k, val]) => `${k}:${emit(val)}`).join(',');
      return `N(${JSON.stringify(type)},[${range}],[${loc.start.line},${loc.start.column},${loc.end.line},${loc.end.column}],{${props}})`;
    }
    throw new Error('unexpected object ' + JSON.stringify(v));
  }
  return JSON.stringify(v);
};
const out = texts.map((t) => `reg(${JSON.stringify(t)}, () => ${emit(real(t))});`).join('\n');
fs.writeFileSync(process.argv[2], out);
console.error('texts:', texts.length, 'bytes:', out.length);
