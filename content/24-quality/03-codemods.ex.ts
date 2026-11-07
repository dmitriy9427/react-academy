import { exercise, lab, quiz } from '../../src/data/types';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Парсера в песочнице нет: деревья в тестах сняты настоящим парсером espree (тем, что внутри ESLint) и записаны
// вызовами N(тип, [от, до], [строка, колонка, строка конца, колонка конца], { поля }), как в уроке 24/02.
// Тесты находят дерево по тексту файла: reg(текст, () => дерево); parse(текст) отдаёт свежую копию дерева.

const FX_N = String.raw`
const N = (type, range, loc, props) => ({ type, range, loc: { start: { line: loc[0], column: loc[1] }, end: { line: loc[2], column: loc[3] } }, ...props });
const L = (...lines) => lines.join('\n');
const TREES = Object.create(null);
const reg = (text, make) => { TREES[text] = make; };
const parse = (text) => {
  if (!TREES[text]) throw new Error('Нет готового дерева для текста: ' + JSON.stringify(text));
  return TREES[text]();
};
`;

// Готовые помощники мини-jscodeshift (в стартере второй задачи они выданы целиком).
const CODEMOD_HELPERS = String.raw`
// ---- ГОТОВО, менять не нужно ----
// childNodes(node) → дети узла по порядку полей (то, что вы писали в walk из 24/02): значения-узлы и узлы из массивов; 'parent' пропускается.
function childNodes(node) {
  const result = [];
  for (const key of Object.keys(node)) {
    if (key === 'parent') continue;
    const value = node[key];
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item && typeof item === 'object' && typeof item.type === 'string') result.push(item);
    }
  }
  return result;
}
// walkTree(node, visit): вызывает visit(node) для узла и всех его потомков, сверху вниз (как walk из 24/02).
function walkTree(node, visit) {
  visit(node);
  for (const child of childNodes(node)) walkTree(child, visit);
}
// linkParents(root): проставляет каждому узлу node.parent (у корня — null).
function linkParents(node, parent = null) {
  node.parent = parent;
  for (const child of childNodes(node)) linkParents(child, node);
}
// matchNode(node, pattern): подходит ли узел под образец. Образец — объект: каждое его поле должно совпасть с полем узла.
//   Вложенный объект сравнивается вглубь ({ callee: { name: 'f' } }), функция вызывается со значением поля и должна вернуть true,
//   всё остальное сравнивается через ===. Так устроен второй аргумент find(тип, образец) в настоящем jscodeshift.
function matchNode(node, pattern) {
  if (typeof pattern === 'function') return Boolean(pattern(node));
  if (pattern === null || typeof pattern !== 'object') return node === pattern;
  if (node === null || typeof node !== 'object') return false;
  return Object.keys(pattern).every((key) => matchNode(node[key], pattern[key]));
}
// applyEdits(text, edits) → { output, skipped }: один проход применения правок { range: [от, до], text } — тот же алгоритм,
//   что applyFixes из 24/02: сортировка по началу, правка, которая пересекается с применённой или только касается её, откладывается
//   (skipped — сколько отложено).
function applyEdits(text, edits) {
  const sorted = edits.slice().sort((a, b) => a.range[0] - b.range[0] || a.range[1] - b.range[1]);
  let output = '';
  let last = -Infinity;
  let skipped = 0;
  for (const edit of sorted) {
    const [start, end] = edit.range;
    if (last >= start) {
      skipped += 1;
      continue;
    }
    output += text.slice(Math.max(0, last), start) + edit.text;
    last = end;
  }
  return { output: output + text.slice(Math.max(0, last)), skipped };
}
// withTypeNames(j): делает так, что j.CallExpression === 'CallExpression' (в настоящем jscodeshift там описание типа узла, нам хватает имени).
function withTypeNames(fn) {
  return new Proxy(fn, { get: (target, key) => (typeof key === 'string' && !(key in target) ? key : target[key]) });
}
// ---- конец готового ----
`;

const CALLEE_NAME_CODE = String.raw`
// calleeName(callee) → 'fetchUser', 'api.fetchUser', 'a.b.c'; для console['log'] → 'console.log'; если имя заранее неизвестно — null (из 24/02).
function calleeName(callee) {
  if (callee.type === 'Identifier') return callee.name;
  if (callee.type !== 'MemberExpression') return null;
  const object = calleeName(callee.object);
  if (object === null) return null;
  const prop = callee.property;
  if (!callee.computed && prop.type === 'Identifier') return object + '.' + prop.name;
  if (callee.computed && prop.type === 'Literal' && typeof prop.value === 'string') return object + '.' + prop.value;
  return null;
}
`;

const RUNNER_CODE = String.raw`
function createCodemodRunner(parse) {
  const MAX_PASSES = 10;

  // Коллекция: список узлов + общий «журнал» scope = { text, edits, root }. Методы, которые меняют код, только кладут правки в журнал.
  function makeCollection(nodes, scope) {
    const collection = {
      size: () => nodes.length,
      nodes: () => nodes.slice(),
      forEach(fn) {
        nodes.forEach((node, index) => fn(node, index));
        return collection;
      },
      filter: (fn) => makeCollection(nodes.filter(fn), scope),
      find(type, pattern) {
        const found = [];
        for (const root of nodes) {
          for (const child of childNodes(root)) {
            walkTree(child, (node) => {
              if (node.type === type && (pattern === undefined || matchNode(node, pattern))) found.push(node);
            });
          }
        }
        return makeCollection(found, scope);
      },
      replaceWith(replacement) {
        for (const node of nodes) {
          const text = typeof replacement === 'function' ? replacement(node) : replacement;
          scope.edits.push({ range: node.range, text });
        }
        return collection;
      },
      remove() {
        for (const node of nodes) {
          const [start, end] = node.range;
          const isStatement = Boolean(node.parent && Array.isArray(node.parent.body) && node.parent.body.includes(node));
          const eatNewline = isStatement && scope.text[end] === '\n';
          scope.edits.push({ range: [start, eatNewline ? end + 1 : end], text: '' });
        }
        return collection;
      },
      toSource() {
        if (scope.root !== collection) return nodes.map((node) => scope.text.slice(node.range[0], node.range[1])).join('\n');
        return applyEdits(scope.text, scope.edits).output;
      },
    };
    return collection;
  }

  function run(transform, source) {
    let text = source;
    let passes = 0;
    for (;;) {
      let scope = null;
      const j = withTypeNames((input) => {
        if (typeof input === 'string') {
          const ast = parse(input);
          linkParents(ast);
          scope = { text: input, edits: [], root: null };
          scope.root = makeCollection([ast], scope);
          return scope.root;
        }
        if (!scope) throw new Error('j(node) нельзя вызывать раньше j(source)');
        return makeCollection([input], scope);
      });
      const result = transform({ path: 'file.js', source: text }, { jscodeshift: j });
      if (typeof result !== 'string' || result === text) return { output: text, passes };
      text = result;
      passes += 1;
      if (passes > MAX_PASSES) throw new Error('Codemod did not converge in ' + MAX_PASSES + ' passes');
    }
  }

  return { run };
}
`;

const LIST_IMPORTS_CODE = String.raw`
function listImports(ast) {
  const result = [];
  for (const node of ast.body) {
    if (node.type !== 'ImportDeclaration') continue;
    for (const spec of node.specifiers) {
      let imported = '*';
      if (spec.type === 'ImportSpecifier') imported = spec.imported.name;
      else if (spec.type === 'ImportDefaultSpecifier') imported = 'default';
      result.push({ source: node.source.value, imported, local: spec.local.name });
    }
  }
  return result;
}
`;

const RENAME_IMPORT_CODE = String.raw`
function renameImport({ source, from, to }) {
  return function transform(file, api) {
    const j = api.jscodeshift;
    const root = j(file.source);

    const specs = root
      .find(j.ImportDeclaration, { source: { value: source } })
      .find(j.ImportSpecifier, { imported: { name: from } });
    if (specs.size() === 0) return undefined;

    // import { Btn as B }: меняем только то, что импортируем; локальное имя B и его использования остаются
    specs.filter((spec) => spec.local.name !== from).find(j.Identifier, { name: from }).replaceWith(to);

    // import { Btn }: меняем импорт и все использования этого имени
    const plain = specs.filter((spec) => spec.local.name === from);
    if (plain.size() === 0) return root.toSource();
    plain.replaceWith(to);

    const isReference = (id) => {
      const parent = id.parent;
      if (parent.type.startsWith('Import')) return false;
      if (parent.type === 'MemberExpression' && parent.property === id && !parent.computed) return false;
      if (parent.type === 'Property' && !parent.computed && (parent.key === id || parent.shorthand)) return false;
      return true;
    };
    root.find(j.Identifier, { name: from }).filter(isReference).replaceWith(to);

    // { Btn } → { Btn: Button }: ключ остаётся прежним, значение — новое имя
    root
      .find(j.Property, { shorthand: true, value: { name: from } })
      .filter((prop) => prop.parent.type === 'ObjectExpression')
      .replaceWith(from + ': ' + to);

    return root.toSource();
  };
}
`;

const REPLACE_CALLS_CODE = String.raw`
function replaceCalls({ callee, to, keys }) {
  return function transform(file, api) {
    const j = api.jscodeshift;
    const root = j(file.source);
    root
      .find(j.CallExpression)
      .filter((call) => calleeName(call.callee) === callee)
      .filter((call) => call.arguments.length <= keys.length)
      .filter((call) => call.arguments.every((arg) => arg.type !== 'SpreadElement'))
      .replaceWith((call) => {
        const pairs = call.arguments.map((arg, i) =>
          arg.type === 'Identifier' && arg.name === keys[i] ? keys[i] : keys[i] + ': ' + j(arg).toSource()
        );
        return pairs.length === 0 ? to + '({})' : to + '({ ' + pairs.join(', ') + ' })';
      });
    return root.toSource();
  };
}
`;

// ---------------------------------------------------------------------------
// Деревья, снятые настоящим парсером (скрипт: docs/snippets/ast-fixtures-gen.mjs, режим REGISTER)
// ---------------------------------------------------------------------------

const FX_TREES = String.raw`
reg("import React from 'react';\nimport { Btn, Icon as Ic } from 'ui-kit';\nimport * as utils from './utils';\nimport './styles.css';", () => N("Program",[0,125],[1,0,4,22],{body:[N("ImportDeclaration",[0,26],[1,0,1,26],{specifiers:[N("ImportDefaultSpecifier",[7,12],[1,7,1,12],{local:N("Identifier",[7,12],[1,7,1,12],{name:"React"})})],source:N("Literal",[18,25],[1,18,1,25],{value:"react",raw:"'react'"}),attributes:[]}),N("ImportDeclaration",[27,68],[2,0,2,41],{specifiers:[N("ImportSpecifier",[36,39],[2,9,2,12],{imported:N("Identifier",[36,39],[2,9,2,12],{name:"Btn"}),local:N("Identifier",[36,39],[2,9,2,12],{name:"Btn"})}),N("ImportSpecifier",[41,51],[2,14,2,24],{imported:N("Identifier",[41,45],[2,14,2,18],{name:"Icon"}),local:N("Identifier",[49,51],[2,22,2,24],{name:"Ic"})})],source:N("Literal",[59,67],[2,32,2,40],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("ImportDeclaration",[69,102],[3,0,3,33],{specifiers:[N("ImportNamespaceSpecifier",[76,86],[3,7,3,17],{local:N("Identifier",[81,86],[3,12,3,17],{name:"utils"})})],source:N("Literal",[92,101],[3,23,3,32],{value:"./utils",raw:"'./utils'"}),attributes:[]}),N("ImportDeclaration",[103,125],[4,0,4,22],{specifiers:[],source:N("Literal",[110,124],[4,7,4,21],{value:"./styles.css",raw:"'./styles.css'"}),attributes:[]})],sourceType:"module"}));
reg("import def, { x as y, z } from \"m\";", () => N("Program",[0,35],[1,0,1,35],{body:[N("ImportDeclaration",[0,35],[1,0,1,35],{specifiers:[N("ImportDefaultSpecifier",[7,10],[1,7,1,10],{local:N("Identifier",[7,10],[1,7,1,10],{name:"def"})}),N("ImportSpecifier",[14,20],[1,14,1,20],{imported:N("Identifier",[14,15],[1,14,1,15],{name:"x"}),local:N("Identifier",[19,20],[1,19,1,20],{name:"y"})}),N("ImportSpecifier",[22,23],[1,22,1,23],{imported:N("Identifier",[22,23],[1,22,1,23],{name:"z"}),local:N("Identifier",[22,23],[1,22,1,23],{name:"z"})})],source:N("Literal",[31,34],[1,31,1,34],{value:"m",raw:"\"m\""}),attributes:[]})],sourceType:"module"}));
reg("const a = 1;", () => N("Program",[0,12],[1,0,1,12],{body:[N("VariableDeclaration",[0,12],[1,0,1,12],{declarations:[N("VariableDeclarator",[6,11],[1,6,1,11],{id:N("Identifier",[6,7],[1,6,1,7],{name:"a"}),init:N("Literal",[10,11],[1,10,1,11],{value:1,raw:"1"})})],kind:"const"})],sourceType:"module"}));
reg("const a = 1;\nimport { q } from \"q\";", () => N("Program",[0,35],[1,0,2,22],{body:[N("VariableDeclaration",[0,12],[1,0,1,12],{declarations:[N("VariableDeclarator",[6,11],[1,6,1,11],{id:N("Identifier",[6,7],[1,6,1,7],{name:"a"}),init:N("Literal",[10,11],[1,10,1,11],{value:1,raw:"1"})})],kind:"const"}),N("ImportDeclaration",[13,35],[2,0,2,22],{specifiers:[N("ImportSpecifier",[22,23],[2,9,2,10],{imported:N("Identifier",[22,23],[2,9,2,10],{name:"q"}),local:N("Identifier",[22,23],[2,9,2,10],{name:"q"})})],source:N("Literal",[31,34],[2,18,2,21],{value:"q",raw:"\"q\""}),attributes:[]})],sourceType:"module"}));
reg("foo(1);\nbar(foo(2));\nobj.foo(3);", () => N("Program",[0,32],[1,0,3,11],{body:[N("ExpressionStatement",[0,7],[1,0,1,7],{expression:N("CallExpression",[0,6],[1,0,1,6],{callee:N("Identifier",[0,3],[1,0,1,3],{name:"foo"}),arguments:[N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[8,20],[2,0,2,12],{expression:N("CallExpression",[8,19],[2,0,2,11],{callee:N("Identifier",[8,11],[2,0,2,3],{name:"bar"}),arguments:[N("CallExpression",[12,18],[2,4,2,10],{callee:N("Identifier",[12,15],[2,4,2,7],{name:"foo"}),arguments:[N("Literal",[16,17],[2,8,2,9],{value:2,raw:"2"})],optional:false})],optional:false})}),N("ExpressionStatement",[21,32],[3,0,3,11],{expression:N("CallExpression",[21,31],[3,0,3,10],{callee:N("MemberExpression",[21,28],[3,0,3,7],{object:N("Identifier",[21,24],[3,0,3,3],{name:"obj"}),property:N("Identifier",[25,28],[3,4,3,7],{name:"foo"}),computed:false,optional:false}),arguments:[N("Literal",[29,30],[3,8,3,9],{value:3,raw:"3"})],optional:false})})],sourceType:"module"}));
reg("f(f(1));", () => N("Program",[0,8],[1,0,1,8],{body:[N("ExpressionStatement",[0,8],[1,0,1,8],{expression:N("CallExpression",[0,7],[1,0,1,7],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"f"}),arguments:[N("CallExpression",[2,6],[1,2,1,6],{callee:N("Identifier",[2,3],[1,2,1,3],{name:"f"}),arguments:[N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"})],optional:false})],optional:false})})],sourceType:"module"}));
reg("f(  1 + 2  );", () => N("Program",[0,13],[1,0,1,13],{body:[N("ExpressionStatement",[0,13],[1,0,1,13],{expression:N("CallExpression",[0,12],[1,0,1,12],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"f"}),arguments:[N("BinaryExpression",[4,9],[1,4,1,9],{left:N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"}),operator:"+",right:N("Literal",[8,9],[1,8,1,9],{value:2,raw:"2"})})],optional:false})})],sourceType:"module"}));
reg("const  a = f( 1 ) ;  // keep\nlet b = 2;", () => N("Program",[0,39],[1,0,2,10],{body:[N("VariableDeclaration",[0,19],[1,0,1,19],{declarations:[N("VariableDeclarator",[7,17],[1,7,1,17],{id:N("Identifier",[7,8],[1,7,1,8],{name:"a"}),init:N("CallExpression",[11,17],[1,11,1,17],{callee:N("Identifier",[11,12],[1,11,1,12],{name:"f"}),arguments:[N("Literal",[14,15],[1,14,1,15],{value:1,raw:"1"})],optional:false})})],kind:"const"}),N("VariableDeclaration",[29,39],[2,0,2,10],{declarations:[N("VariableDeclarator",[33,38],[2,4,2,9],{id:N("Identifier",[33,34],[2,4,2,5],{name:"b"}),init:N("Literal",[37,38],[2,8,2,9],{value:2,raw:"2"})})],kind:"let"})],sourceType:"module"}));
reg("const  a = g(1) ;  // keep\nlet b = 2;", () => N("Program",[0,37],[1,0,2,10],{body:[N("VariableDeclaration",[0,17],[1,0,1,17],{declarations:[N("VariableDeclarator",[7,15],[1,7,1,15],{id:N("Identifier",[7,8],[1,7,1,8],{name:"a"}),init:N("CallExpression",[11,15],[1,11,1,15],{callee:N("Identifier",[11,12],[1,11,1,12],{name:"g"}),arguments:[N("Literal",[13,14],[1,13,1,14],{value:1,raw:"1"})],optional:false})})],kind:"const"}),N("VariableDeclaration",[27,37],[2,0,2,10],{declarations:[N("VariableDeclarator",[31,36],[2,4,2,9],{id:N("Identifier",[31,32],[2,4,2,5],{name:"b"}),init:N("Literal",[35,36],[2,8,2,9],{value:2,raw:"2"})})],kind:"let"})],sourceType:"module"}));
reg("const  a = X ;  // keep\nlet b = 2;", () => N("Program",[0,34],[1,0,2,10],{body:[N("VariableDeclaration",[0,14],[1,0,1,14],{declarations:[N("VariableDeclarator",[7,12],[1,7,1,12],{id:N("Identifier",[7,8],[1,7,1,8],{name:"a"}),init:N("Identifier",[11,12],[1,11,1,12],{name:"X"})})],kind:"const"}),N("VariableDeclaration",[24,34],[2,0,2,10],{declarations:[N("VariableDeclarator",[28,33],[2,4,2,9],{id:N("Identifier",[28,29],[2,4,2,5],{name:"b"}),init:N("Literal",[32,33],[2,8,2,9],{value:2,raw:"2"})})],kind:"let"})],sourceType:"module"}));
reg("a();\nb();\nc();\n", () => N("Program",[0,15],[1,0,4,0],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})}),N("ExpressionStatement",[5,9],[2,0,2,4],{expression:N("CallExpression",[5,8],[2,0,2,3],{callee:N("Identifier",[5,6],[2,0,2,1],{name:"b"}),arguments:[],optional:false})}),N("ExpressionStatement",[10,14],[3,0,3,4],{expression:N("CallExpression",[10,13],[3,0,3,3],{callee:N("Identifier",[10,11],[3,0,3,1],{name:"c"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("a();\nc();\n", () => N("Program",[0,10],[1,0,3,0],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})}),N("ExpressionStatement",[5,9],[2,0,2,4],{expression:N("CallExpression",[5,8],[2,0,2,3],{callee:N("Identifier",[5,6],[2,0,2,1],{name:"c"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("a();\nb();\n", () => N("Program",[0,10],[1,0,3,0],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})}),N("ExpressionStatement",[5,9],[2,0,2,4],{expression:N("CallExpression",[5,8],[2,0,2,3],{callee:N("Identifier",[5,6],[2,0,2,1],{name:"b"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("b();\nc();\n", () => N("Program",[0,10],[1,0,3,0],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"b"}),arguments:[],optional:false})}),N("ExpressionStatement",[5,9],[2,0,2,4],{expression:N("CallExpression",[5,8],[2,0,2,3],{callee:N("Identifier",[5,6],[2,0,2,1],{name:"c"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("a();\nb();", () => N("Program",[0,9],[1,0,2,4],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})}),N("ExpressionStatement",[5,9],[2,0,2,4],{expression:N("CallExpression",[5,8],[2,0,2,3],{callee:N("Identifier",[5,6],[2,0,2,1],{name:"b"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("a();\n", () => N("Program",[0,5],[1,0,2,0],{body:[N("ExpressionStatement",[0,4],[1,0,1,4],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("f(1);\nf(2);", () => N("Program",[0,11],[1,0,2,5],{body:[N("ExpressionStatement",[0,5],[1,0,1,5],{expression:N("CallExpression",[0,4],[1,0,1,4],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"f"}),arguments:[N("Literal",[2,3],[1,2,1,3],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[6,11],[2,0,2,5],{expression:N("CallExpression",[6,10],[2,0,2,4],{callee:N("Identifier",[6,7],[2,0,2,1],{name:"f"}),arguments:[N("Literal",[8,9],[2,2,2,3],{value:2,raw:"2"})],optional:false})})],sourceType:"module"}));
reg("g(1);\ng(2);", () => N("Program",[0,11],[1,0,2,5],{body:[N("ExpressionStatement",[0,5],[1,0,1,5],{expression:N("CallExpression",[0,4],[1,0,1,4],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"g"}),arguments:[N("Literal",[2,3],[1,2,1,3],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[6,11],[2,0,2,5],{expression:N("CallExpression",[6,10],[2,0,2,4],{callee:N("Identifier",[6,7],[2,0,2,1],{name:"g"}),arguments:[N("Literal",[8,9],[2,2,2,3],{value:2,raw:"2"})],optional:false})})],sourceType:"module"}));
reg("g(f(1));", () => N("Program",[0,8],[1,0,1,8],{body:[N("ExpressionStatement",[0,8],[1,0,1,8],{expression:N("CallExpression",[0,7],[1,0,1,7],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"g"}),arguments:[N("CallExpression",[2,6],[1,2,1,6],{callee:N("Identifier",[2,3],[1,2,1,3],{name:"f"}),arguments:[N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"})],optional:false})],optional:false})})],sourceType:"module"}));
reg("g(g(1));", () => N("Program",[0,8],[1,0,1,8],{body:[N("ExpressionStatement",[0,8],[1,0,1,8],{expression:N("CallExpression",[0,7],[1,0,1,7],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"g"}),arguments:[N("CallExpression",[2,6],[1,2,1,6],{callee:N("Identifier",[2,3],[1,2,1,3],{name:"g"}),arguments:[N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"})],optional:false})],optional:false})})],sourceType:"module"}));
reg("import { Btn, Icon } from 'ui-kit';\nimport { Btn as Other } from 'other';\nconst a = Btn;\nfoo(Btn, obj.Btn, { Btn: 1 }, { Btn });", () => N("Program",[0,128],[1,0,4,39],{body:[N("ImportDeclaration",[0,35],[1,0,1,35],{specifiers:[N("ImportSpecifier",[9,12],[1,9,1,12],{imported:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"}),local:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"})}),N("ImportSpecifier",[14,18],[1,14,1,18],{imported:N("Identifier",[14,18],[1,14,1,18],{name:"Icon"}),local:N("Identifier",[14,18],[1,14,1,18],{name:"Icon"})})],source:N("Literal",[26,34],[1,26,1,34],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("ImportDeclaration",[36,73],[2,0,2,37],{specifiers:[N("ImportSpecifier",[45,57],[2,9,2,21],{imported:N("Identifier",[45,48],[2,9,2,12],{name:"Btn"}),local:N("Identifier",[52,57],[2,16,2,21],{name:"Other"})})],source:N("Literal",[65,72],[2,29,2,36],{value:"other",raw:"'other'"}),attributes:[]}),N("VariableDeclaration",[74,88],[3,0,3,14],{declarations:[N("VariableDeclarator",[80,87],[3,6,3,13],{id:N("Identifier",[80,81],[3,6,3,7],{name:"a"}),init:N("Identifier",[84,87],[3,10,3,13],{name:"Btn"})})],kind:"const"}),N("ExpressionStatement",[89,128],[4,0,4,39],{expression:N("CallExpression",[89,127],[4,0,4,38],{callee:N("Identifier",[89,92],[4,0,4,3],{name:"foo"}),arguments:[N("Identifier",[93,96],[4,4,4,7],{name:"Btn"}),N("MemberExpression",[98,105],[4,9,4,16],{object:N("Identifier",[98,101],[4,9,4,12],{name:"obj"}),property:N("Identifier",[102,105],[4,13,4,16],{name:"Btn"}),computed:false,optional:false}),N("ObjectExpression",[107,117],[4,18,4,28],{properties:[N("Property",[109,115],[4,20,4,26],{method:false,shorthand:false,computed:false,key:N("Identifier",[109,112],[4,20,4,23],{name:"Btn"}),value:N("Literal",[114,115],[4,25,4,26],{value:1,raw:"1"}),kind:"init"})]}),N("ObjectExpression",[119,126],[4,30,4,37],{properties:[N("Property",[121,124],[4,32,4,35],{method:false,shorthand:true,computed:false,key:N("Identifier",[121,124],[4,32,4,35],{name:"Btn"}),value:N("Identifier",[121,124],[4,32,4,35],{name:"Btn"}),kind:"init"})]})],optional:false})})],sourceType:"module"}));
reg("import { Button, Icon } from 'ui-kit';\nimport { Btn as Other } from 'other';\nconst a = Button;\nfoo(Button, obj.Btn, { Btn: 1 }, { Btn: Button });", () => N("Program",[0,145],[1,0,4,50],{body:[N("ImportDeclaration",[0,38],[1,0,1,38],{specifiers:[N("ImportSpecifier",[9,15],[1,9,1,15],{imported:N("Identifier",[9,15],[1,9,1,15],{name:"Button"}),local:N("Identifier",[9,15],[1,9,1,15],{name:"Button"})}),N("ImportSpecifier",[17,21],[1,17,1,21],{imported:N("Identifier",[17,21],[1,17,1,21],{name:"Icon"}),local:N("Identifier",[17,21],[1,17,1,21],{name:"Icon"})})],source:N("Literal",[29,37],[1,29,1,37],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("ImportDeclaration",[39,76],[2,0,2,37],{specifiers:[N("ImportSpecifier",[48,60],[2,9,2,21],{imported:N("Identifier",[48,51],[2,9,2,12],{name:"Btn"}),local:N("Identifier",[55,60],[2,16,2,21],{name:"Other"})})],source:N("Literal",[68,75],[2,29,2,36],{value:"other",raw:"'other'"}),attributes:[]}),N("VariableDeclaration",[77,94],[3,0,3,17],{declarations:[N("VariableDeclarator",[83,93],[3,6,3,16],{id:N("Identifier",[83,84],[3,6,3,7],{name:"a"}),init:N("Identifier",[87,93],[3,10,3,16],{name:"Button"})})],kind:"const"}),N("ExpressionStatement",[95,145],[4,0,4,50],{expression:N("CallExpression",[95,144],[4,0,4,49],{callee:N("Identifier",[95,98],[4,0,4,3],{name:"foo"}),arguments:[N("Identifier",[99,105],[4,4,4,10],{name:"Button"}),N("MemberExpression",[107,114],[4,12,4,19],{object:N("Identifier",[107,110],[4,12,4,15],{name:"obj"}),property:N("Identifier",[111,114],[4,16,4,19],{name:"Btn"}),computed:false,optional:false}),N("ObjectExpression",[116,126],[4,21,4,31],{properties:[N("Property",[118,124],[4,23,4,29],{method:false,shorthand:false,computed:false,key:N("Identifier",[118,121],[4,23,4,26],{name:"Btn"}),value:N("Literal",[123,124],[4,28,4,29],{value:1,raw:"1"}),kind:"init"})]}),N("ObjectExpression",[128,143],[4,33,4,48],{properties:[N("Property",[130,141],[4,35,4,46],{method:false,shorthand:false,computed:false,key:N("Identifier",[130,133],[4,35,4,38],{name:"Btn"}),value:N("Identifier",[135,141],[4,40,4,46],{name:"Button"}),kind:"init"})]})],optional:false})})],sourceType:"module"}));
reg("import { Btn as B } from 'ui-kit';\nconst Btn = 1;\nuse(B, Btn);", () => N("Program",[0,62],[1,0,3,12],{body:[N("ImportDeclaration",[0,34],[1,0,1,34],{specifiers:[N("ImportSpecifier",[9,17],[1,9,1,17],{imported:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"}),local:N("Identifier",[16,17],[1,16,1,17],{name:"B"})})],source:N("Literal",[25,33],[1,25,1,33],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("VariableDeclaration",[35,49],[2,0,2,14],{declarations:[N("VariableDeclarator",[41,48],[2,6,2,13],{id:N("Identifier",[41,44],[2,6,2,9],{name:"Btn"}),init:N("Literal",[47,48],[2,12,2,13],{value:1,raw:"1"})})],kind:"const"}),N("ExpressionStatement",[50,62],[3,0,3,12],{expression:N("CallExpression",[50,61],[3,0,3,11],{callee:N("Identifier",[50,53],[3,0,3,3],{name:"use"}),arguments:[N("Identifier",[54,55],[3,4,3,5],{name:"B"}),N("Identifier",[57,60],[3,7,3,10],{name:"Btn"})],optional:false})})],sourceType:"module"}));
reg("import { Button as B } from 'ui-kit';\nconst Btn = 1;\nuse(B, Btn);", () => N("Program",[0,65],[1,0,3,12],{body:[N("ImportDeclaration",[0,37],[1,0,1,37],{specifiers:[N("ImportSpecifier",[9,20],[1,9,1,20],{imported:N("Identifier",[9,15],[1,9,1,15],{name:"Button"}),local:N("Identifier",[19,20],[1,19,1,20],{name:"B"})})],source:N("Literal",[28,36],[1,28,1,36],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("VariableDeclaration",[38,52],[2,0,2,14],{declarations:[N("VariableDeclarator",[44,51],[2,6,2,13],{id:N("Identifier",[44,47],[2,6,2,9],{name:"Btn"}),init:N("Literal",[50,51],[2,12,2,13],{value:1,raw:"1"})})],kind:"const"}),N("ExpressionStatement",[53,65],[3,0,3,12],{expression:N("CallExpression",[53,64],[3,0,3,11],{callee:N("Identifier",[53,56],[3,0,3,3],{name:"use"}),arguments:[N("Identifier",[57,58],[3,4,3,5],{name:"B"}),N("Identifier",[60,63],[3,7,3,10],{name:"Btn"})],optional:false})})],sourceType:"module"}));
reg("import { Btn } from 'ui-kit';\nconst x = { [Btn]: 1, Btn: Btn, get: () => Btn };\nobj[Btn];\nobj.Btn.prop;", () => N("Program",[0,103],[1,0,4,13],{body:[N("ImportDeclaration",[0,29],[1,0,1,29],{specifiers:[N("ImportSpecifier",[9,12],[1,9,1,12],{imported:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"}),local:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"})})],source:N("Literal",[20,28],[1,20,1,28],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("VariableDeclaration",[30,79],[2,0,2,49],{declarations:[N("VariableDeclarator",[36,78],[2,6,2,48],{id:N("Identifier",[36,37],[2,6,2,7],{name:"x"}),init:N("ObjectExpression",[40,78],[2,10,2,48],{properties:[N("Property",[42,50],[2,12,2,20],{method:false,shorthand:false,computed:true,key:N("Identifier",[43,46],[2,13,2,16],{name:"Btn"}),value:N("Literal",[49,50],[2,19,2,20],{value:1,raw:"1"}),kind:"init"}),N("Property",[52,60],[2,22,2,30],{method:false,shorthand:false,computed:false,key:N("Identifier",[52,55],[2,22,2,25],{name:"Btn"}),value:N("Identifier",[57,60],[2,27,2,30],{name:"Btn"}),kind:"init"}),N("Property",[62,76],[2,32,2,46],{method:false,shorthand:false,computed:false,key:N("Identifier",[62,65],[2,32,2,35],{name:"get"}),value:N("ArrowFunctionExpression",[67,76],[2,37,2,46],{id:null,expression:true,generator:false,async:false,params:[],body:N("Identifier",[73,76],[2,43,2,46],{name:"Btn"})}),kind:"init"})]})})],kind:"const"}),N("ExpressionStatement",[80,89],[3,0,3,9],{expression:N("MemberExpression",[80,88],[3,0,3,8],{object:N("Identifier",[80,83],[3,0,3,3],{name:"obj"}),property:N("Identifier",[84,87],[3,4,3,7],{name:"Btn"}),computed:true,optional:false})}),N("ExpressionStatement",[90,103],[4,0,4,13],{expression:N("MemberExpression",[90,102],[4,0,4,12],{object:N("MemberExpression",[90,97],[4,0,4,7],{object:N("Identifier",[90,93],[4,0,4,3],{name:"obj"}),property:N("Identifier",[94,97],[4,4,4,7],{name:"Btn"}),computed:false,optional:false}),property:N("Identifier",[98,102],[4,8,4,12],{name:"prop"}),computed:false,optional:false})})],sourceType:"module"}));
reg("import { Button } from 'ui-kit';\nconst x = { [Button]: 1, Btn: Button, get: () => Button };\nobj[Button];\nobj.Btn.prop;", () => N("Program",[0,118],[1,0,4,13],{body:[N("ImportDeclaration",[0,32],[1,0,1,32],{specifiers:[N("ImportSpecifier",[9,15],[1,9,1,15],{imported:N("Identifier",[9,15],[1,9,1,15],{name:"Button"}),local:N("Identifier",[9,15],[1,9,1,15],{name:"Button"})})],source:N("Literal",[23,31],[1,23,1,31],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("VariableDeclaration",[33,91],[2,0,2,58],{declarations:[N("VariableDeclarator",[39,90],[2,6,2,57],{id:N("Identifier",[39,40],[2,6,2,7],{name:"x"}),init:N("ObjectExpression",[43,90],[2,10,2,57],{properties:[N("Property",[45,56],[2,12,2,23],{method:false,shorthand:false,computed:true,key:N("Identifier",[46,52],[2,13,2,19],{name:"Button"}),value:N("Literal",[55,56],[2,22,2,23],{value:1,raw:"1"}),kind:"init"}),N("Property",[58,69],[2,25,2,36],{method:false,shorthand:false,computed:false,key:N("Identifier",[58,61],[2,25,2,28],{name:"Btn"}),value:N("Identifier",[63,69],[2,30,2,36],{name:"Button"}),kind:"init"}),N("Property",[71,88],[2,38,2,55],{method:false,shorthand:false,computed:false,key:N("Identifier",[71,74],[2,38,2,41],{name:"get"}),value:N("ArrowFunctionExpression",[76,88],[2,43,2,55],{id:null,expression:true,generator:false,async:false,params:[],body:N("Identifier",[82,88],[2,49,2,55],{name:"Button"})}),kind:"init"})]})})],kind:"const"}),N("ExpressionStatement",[92,104],[3,0,3,12],{expression:N("MemberExpression",[92,103],[3,0,3,11],{object:N("Identifier",[92,95],[3,0,3,3],{name:"obj"}),property:N("Identifier",[96,102],[3,4,3,10],{name:"Button"}),computed:true,optional:false})}),N("ExpressionStatement",[105,118],[4,0,4,13],{expression:N("MemberExpression",[105,117],[4,0,4,12],{object:N("MemberExpression",[105,112],[4,0,4,7],{object:N("Identifier",[105,108],[4,0,4,3],{name:"obj"}),property:N("Identifier",[109,112],[4,4,4,7],{name:"Btn"}),computed:false,optional:false}),property:N("Identifier",[113,117],[4,8,4,12],{name:"prop"}),computed:false,optional:false})})],sourceType:"module"}));
reg("// кнопки\nimport {   Btn,   Icon   } from \"ui-kit\";\nconst a = Btn;", () => N("Program",[0,66],[1,0,3,14],{body:[N("ImportDeclaration",[10,51],[2,0,2,41],{specifiers:[N("ImportSpecifier",[21,24],[2,11,2,14],{imported:N("Identifier",[21,24],[2,11,2,14],{name:"Btn"}),local:N("Identifier",[21,24],[2,11,2,14],{name:"Btn"})}),N("ImportSpecifier",[28,32],[2,18,2,22],{imported:N("Identifier",[28,32],[2,18,2,22],{name:"Icon"}),local:N("Identifier",[28,32],[2,18,2,22],{name:"Icon"})})],source:N("Literal",[42,50],[2,32,2,40],{value:"ui-kit",raw:"\"ui-kit\""}),attributes:[]}),N("VariableDeclaration",[52,66],[3,0,3,14],{declarations:[N("VariableDeclarator",[58,65],[3,6,3,13],{id:N("Identifier",[58,59],[3,6,3,7],{name:"a"}),init:N("Identifier",[62,65],[3,10,3,13],{name:"Btn"})})],kind:"const"})],sourceType:"module"}));
reg("// кнопки\nimport {   Button,   Icon   } from \"ui-kit\";\nconst a = Button;", () => N("Program",[0,72],[1,0,3,17],{body:[N("ImportDeclaration",[10,54],[2,0,2,44],{specifiers:[N("ImportSpecifier",[21,27],[2,11,2,17],{imported:N("Identifier",[21,27],[2,11,2,17],{name:"Button"}),local:N("Identifier",[21,27],[2,11,2,17],{name:"Button"})}),N("ImportSpecifier",[31,35],[2,21,2,25],{imported:N("Identifier",[31,35],[2,21,2,25],{name:"Icon"}),local:N("Identifier",[31,35],[2,21,2,25],{name:"Icon"})})],source:N("Literal",[45,53],[2,35,2,43],{value:"ui-kit",raw:"\"ui-kit\""}),attributes:[]}),N("VariableDeclaration",[55,72],[3,0,3,17],{declarations:[N("VariableDeclarator",[61,71],[3,6,3,16],{id:N("Identifier",[61,62],[3,6,3,7],{name:"a"}),init:N("Identifier",[65,71],[3,10,3,16],{name:"Button"})})],kind:"const"})],sourceType:"module"}));
reg("import { Icon } from 'ui-kit';\nconst Btn = 1;\nuse(Btn);", () => N("Program",[0,55],[1,0,3,9],{body:[N("ImportDeclaration",[0,30],[1,0,1,30],{specifiers:[N("ImportSpecifier",[9,13],[1,9,1,13],{imported:N("Identifier",[9,13],[1,9,1,13],{name:"Icon"}),local:N("Identifier",[9,13],[1,9,1,13],{name:"Icon"})})],source:N("Literal",[21,29],[1,21,1,29],{value:"ui-kit",raw:"'ui-kit'"}),attributes:[]}),N("VariableDeclaration",[31,45],[2,0,2,14],{declarations:[N("VariableDeclarator",[37,44],[2,6,2,13],{id:N("Identifier",[37,40],[2,6,2,9],{name:"Btn"}),init:N("Literal",[43,44],[2,12,2,13],{value:1,raw:"1"})})],kind:"const"}),N("ExpressionStatement",[46,55],[3,0,3,9],{expression:N("CallExpression",[46,54],[3,0,3,8],{callee:N("Identifier",[46,49],[3,0,3,3],{name:"use"}),arguments:[N("Identifier",[50,53],[3,4,3,7],{name:"Btn"})],optional:false})})],sourceType:"module"}));
reg("import { Btn } from 'other';\nuse(Btn);", () => N("Program",[0,38],[1,0,2,9],{body:[N("ImportDeclaration",[0,28],[1,0,1,28],{specifiers:[N("ImportSpecifier",[9,12],[1,9,1,12],{imported:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"}),local:N("Identifier",[9,12],[1,9,1,12],{name:"Btn"})})],source:N("Literal",[20,27],[1,20,1,27],{value:"other",raw:"'other'"}),attributes:[]}),N("ExpressionStatement",[29,38],[2,0,2,9],{expression:N("CallExpression",[29,37],[2,0,2,8],{callee:N("Identifier",[29,32],[2,0,2,3],{name:"use"}),arguments:[N("Identifier",[33,36],[2,4,2,7],{name:"Btn"})],optional:false})})],sourceType:"module"}));
reg("oldApi(x, 2);\noldApi(a, b);\noldApi(1, b);\noldApi(b, a);", () => N("Program",[0,55],[1,0,4,13],{body:[N("ExpressionStatement",[0,13],[1,0,1,13],{expression:N("CallExpression",[0,12],[1,0,1,12],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"oldApi"}),arguments:[N("Identifier",[7,8],[1,7,1,8],{name:"x"}),N("Literal",[10,11],[1,10,1,11],{value:2,raw:"2"})],optional:false})}),N("ExpressionStatement",[14,27],[2,0,2,13],{expression:N("CallExpression",[14,26],[2,0,2,12],{callee:N("Identifier",[14,20],[2,0,2,6],{name:"oldApi"}),arguments:[N("Identifier",[21,22],[2,7,2,8],{name:"a"}),N("Identifier",[24,25],[2,10,2,11],{name:"b"})],optional:false})}),N("ExpressionStatement",[28,41],[3,0,3,13],{expression:N("CallExpression",[28,40],[3,0,3,12],{callee:N("Identifier",[28,34],[3,0,3,6],{name:"oldApi"}),arguments:[N("Literal",[35,36],[3,7,3,8],{value:1,raw:"1"}),N("Identifier",[38,39],[3,10,3,11],{name:"b"})],optional:false})}),N("ExpressionStatement",[42,55],[4,0,4,13],{expression:N("CallExpression",[42,54],[4,0,4,12],{callee:N("Identifier",[42,48],[4,0,4,6],{name:"oldApi"}),arguments:[N("Identifier",[49,50],[4,7,4,8],{name:"b"}),N("Identifier",[52,53],[4,10,4,11],{name:"a"})],optional:false})})],sourceType:"module"}));
reg("newApi({ a: x, b: 2 });\nnewApi({ a, b });\nnewApi({ a: 1, b });\nnewApi({ a: b, b: a });", () => N("Program",[0,86],[1,0,4,23],{body:[N("ExpressionStatement",[0,23],[1,0,1,23],{expression:N("CallExpression",[0,22],[1,0,1,22],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"newApi"}),arguments:[N("ObjectExpression",[7,21],[1,7,1,21],{properties:[N("Property",[9,13],[1,9,1,13],{method:false,shorthand:false,computed:false,key:N("Identifier",[9,10],[1,9,1,10],{name:"a"}),value:N("Identifier",[12,13],[1,12,1,13],{name:"x"}),kind:"init"}),N("Property",[15,19],[1,15,1,19],{method:false,shorthand:false,computed:false,key:N("Identifier",[15,16],[1,15,1,16],{name:"b"}),value:N("Literal",[18,19],[1,18,1,19],{value:2,raw:"2"}),kind:"init"})]})],optional:false})}),N("ExpressionStatement",[24,41],[2,0,2,17],{expression:N("CallExpression",[24,40],[2,0,2,16],{callee:N("Identifier",[24,30],[2,0,2,6],{name:"newApi"}),arguments:[N("ObjectExpression",[31,39],[2,7,2,15],{properties:[N("Property",[33,34],[2,9,2,10],{method:false,shorthand:true,computed:false,key:N("Identifier",[33,34],[2,9,2,10],{name:"a"}),value:N("Identifier",[33,34],[2,9,2,10],{name:"a"}),kind:"init"}),N("Property",[36,37],[2,12,2,13],{method:false,shorthand:true,computed:false,key:N("Identifier",[36,37],[2,12,2,13],{name:"b"}),value:N("Identifier",[36,37],[2,12,2,13],{name:"b"}),kind:"init"})]})],optional:false})}),N("ExpressionStatement",[42,62],[3,0,3,20],{expression:N("CallExpression",[42,61],[3,0,3,19],{callee:N("Identifier",[42,48],[3,0,3,6],{name:"newApi"}),arguments:[N("ObjectExpression",[49,60],[3,7,3,18],{properties:[N("Property",[51,55],[3,9,3,13],{method:false,shorthand:false,computed:false,key:N("Identifier",[51,52],[3,9,3,10],{name:"a"}),value:N("Literal",[54,55],[3,12,3,13],{value:1,raw:"1"}),kind:"init"}),N("Property",[57,58],[3,15,3,16],{method:false,shorthand:true,computed:false,key:N("Identifier",[57,58],[3,15,3,16],{name:"b"}),value:N("Identifier",[57,58],[3,15,3,16],{name:"b"}),kind:"init"})]})],optional:false})}),N("ExpressionStatement",[63,86],[4,0,4,23],{expression:N("CallExpression",[63,85],[4,0,4,22],{callee:N("Identifier",[63,69],[4,0,4,6],{name:"newApi"}),arguments:[N("ObjectExpression",[70,84],[4,7,4,21],{properties:[N("Property",[72,76],[4,9,4,13],{method:false,shorthand:false,computed:false,key:N("Identifier",[72,73],[4,9,4,10],{name:"a"}),value:N("Identifier",[75,76],[4,12,4,13],{name:"b"}),kind:"init"}),N("Property",[78,82],[4,15,4,19],{method:false,shorthand:false,computed:false,key:N("Identifier",[78,79],[4,15,4,16],{name:"b"}),value:N("Identifier",[81,82],[4,18,4,19],{name:"a"}),kind:"init"})]})],optional:false})})],sourceType:"module"}));
reg("oldApi();\noldApi(1);\noldApi(1, 2, 3);\noldApi(...xs);", () => N("Program",[0,52],[1,0,4,14],{body:[N("ExpressionStatement",[0,9],[1,0,1,9],{expression:N("CallExpression",[0,8],[1,0,1,8],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"oldApi"}),arguments:[],optional:false})}),N("ExpressionStatement",[10,20],[2,0,2,10],{expression:N("CallExpression",[10,19],[2,0,2,9],{callee:N("Identifier",[10,16],[2,0,2,6],{name:"oldApi"}),arguments:[N("Literal",[17,18],[2,7,2,8],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[21,37],[3,0,3,16],{expression:N("CallExpression",[21,36],[3,0,3,15],{callee:N("Identifier",[21,27],[3,0,3,6],{name:"oldApi"}),arguments:[N("Literal",[28,29],[3,7,3,8],{value:1,raw:"1"}),N("Literal",[31,32],[3,10,3,11],{value:2,raw:"2"}),N("Literal",[34,35],[3,13,3,14],{value:3,raw:"3"})],optional:false})}),N("ExpressionStatement",[38,52],[4,0,4,14],{expression:N("CallExpression",[38,51],[4,0,4,13],{callee:N("Identifier",[38,44],[4,0,4,6],{name:"oldApi"}),arguments:[N("SpreadElement",[45,50],[4,7,4,12],{argument:N("Identifier",[48,50],[4,10,4,12],{name:"xs"})})],optional:false})})],sourceType:"module"}));
reg("newApi({});\nnewApi({ a: 1 });\noldApi(1, 2, 3);\noldApi(...xs);", () => N("Program",[0,61],[1,0,4,14],{body:[N("ExpressionStatement",[0,11],[1,0,1,11],{expression:N("CallExpression",[0,10],[1,0,1,10],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"newApi"}),arguments:[N("ObjectExpression",[7,9],[1,7,1,9],{properties:[]})],optional:false})}),N("ExpressionStatement",[12,29],[2,0,2,17],{expression:N("CallExpression",[12,28],[2,0,2,16],{callee:N("Identifier",[12,18],[2,0,2,6],{name:"newApi"}),arguments:[N("ObjectExpression",[19,27],[2,7,2,15],{properties:[N("Property",[21,25],[2,9,2,13],{method:false,shorthand:false,computed:false,key:N("Identifier",[21,22],[2,9,2,10],{name:"a"}),value:N("Literal",[24,25],[2,12,2,13],{value:1,raw:"1"}),kind:"init"})]})],optional:false})}),N("ExpressionStatement",[30,46],[3,0,3,16],{expression:N("CallExpression",[30,45],[3,0,3,15],{callee:N("Identifier",[30,36],[3,0,3,6],{name:"oldApi"}),arguments:[N("Literal",[37,38],[3,7,3,8],{value:1,raw:"1"}),N("Literal",[40,41],[3,10,3,11],{value:2,raw:"2"}),N("Literal",[43,44],[3,13,3,14],{value:3,raw:"3"})],optional:false})}),N("ExpressionStatement",[47,61],[4,0,4,14],{expression:N("CallExpression",[47,60],[4,0,4,13],{callee:N("Identifier",[47,53],[4,0,4,6],{name:"oldApi"}),arguments:[N("SpreadElement",[54,59],[4,7,4,12],{argument:N("Identifier",[57,59],[4,10,4,12],{name:"xs"})})],optional:false})})],sourceType:"module"}));
reg("oldApi(oldApi(1, 2), 3);", () => N("Program",[0,24],[1,0,1,24],{body:[N("ExpressionStatement",[0,24],[1,0,1,24],{expression:N("CallExpression",[0,23],[1,0,1,23],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"oldApi"}),arguments:[N("CallExpression",[7,19],[1,7,1,19],{callee:N("Identifier",[7,13],[1,7,1,13],{name:"oldApi"}),arguments:[N("Literal",[14,15],[1,14,1,15],{value:1,raw:"1"}),N("Literal",[17,18],[1,17,1,18],{value:2,raw:"2"})],optional:false}),N("Literal",[21,22],[1,21,1,22],{value:3,raw:"3"})],optional:false})})],sourceType:"module"}));
reg("newApi({ a: oldApi(1, 2), b: 3 });", () => N("Program",[0,34],[1,0,1,34],{body:[N("ExpressionStatement",[0,34],[1,0,1,34],{expression:N("CallExpression",[0,33],[1,0,1,33],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"newApi"}),arguments:[N("ObjectExpression",[7,32],[1,7,1,32],{properties:[N("Property",[9,24],[1,9,1,24],{method:false,shorthand:false,computed:false,key:N("Identifier",[9,10],[1,9,1,10],{name:"a"}),value:N("CallExpression",[12,24],[1,12,1,24],{callee:N("Identifier",[12,18],[1,12,1,18],{name:"oldApi"}),arguments:[N("Literal",[19,20],[1,19,1,20],{value:1,raw:"1"}),N("Literal",[22,23],[1,22,1,23],{value:2,raw:"2"})],optional:false}),kind:"init"}),N("Property",[26,30],[1,26,1,30],{method:false,shorthand:false,computed:false,key:N("Identifier",[26,27],[1,26,1,27],{name:"b"}),value:N("Literal",[29,30],[1,29,1,30],{value:3,raw:"3"}),kind:"init"})]})],optional:false})})],sourceType:"module"}));
reg("newApi({ a: newApi({ a: 1, b: 2 }), b: 3 });", () => N("Program",[0,44],[1,0,1,44],{body:[N("ExpressionStatement",[0,44],[1,0,1,44],{expression:N("CallExpression",[0,43],[1,0,1,43],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"newApi"}),arguments:[N("ObjectExpression",[7,42],[1,7,1,42],{properties:[N("Property",[9,34],[1,9,1,34],{method:false,shorthand:false,computed:false,key:N("Identifier",[9,10],[1,9,1,10],{name:"a"}),value:N("CallExpression",[12,34],[1,12,1,34],{callee:N("Identifier",[12,18],[1,12,1,18],{name:"newApi"}),arguments:[N("ObjectExpression",[19,33],[1,19,1,33],{properties:[N("Property",[21,25],[1,21,1,25],{method:false,shorthand:false,computed:false,key:N("Identifier",[21,22],[1,21,1,22],{name:"a"}),value:N("Literal",[24,25],[1,24,1,25],{value:1,raw:"1"}),kind:"init"}),N("Property",[27,31],[1,27,1,31],{method:false,shorthand:false,computed:false,key:N("Identifier",[27,28],[1,27,1,28],{name:"b"}),value:N("Literal",[30,31],[1,30,1,31],{value:2,raw:"2"}),kind:"init"})]})],optional:false}),kind:"init"}),N("Property",[36,40],[1,36,1,40],{method:false,shorthand:false,computed:false,key:N("Identifier",[36,37],[1,36,1,37],{name:"b"}),value:N("Literal",[39,40],[1,39,1,40],{value:3,raw:"3"}),kind:"init"})]})],optional:false})})],sourceType:"module"}));
reg("const r = oldApi( 'x' , \"y\" ) ;  // done\nconst keep = oldApi;", () => N("Program",[0,61],[1,0,2,20],{body:[N("VariableDeclaration",[0,31],[1,0,1,31],{declarations:[N("VariableDeclarator",[6,29],[1,6,1,29],{id:N("Identifier",[6,7],[1,6,1,7],{name:"r"}),init:N("CallExpression",[10,29],[1,10,1,29],{callee:N("Identifier",[10,16],[1,10,1,16],{name:"oldApi"}),arguments:[N("Literal",[18,21],[1,18,1,21],{value:"x",raw:"'x'"}),N("Literal",[24,27],[1,24,1,27],{value:"y",raw:"\"y\""})],optional:false})})],kind:"const"}),N("VariableDeclaration",[41,61],[2,0,2,20],{declarations:[N("VariableDeclarator",[47,60],[2,6,2,19],{id:N("Identifier",[47,51],[2,6,2,10],{name:"keep"}),init:N("Identifier",[54,60],[2,13,2,19],{name:"oldApi"})})],kind:"const"})],sourceType:"module"}));
reg("const r = newApi({ a: 'x', b: \"y\" }) ;  // done\nconst keep = oldApi;", () => N("Program",[0,68],[1,0,2,20],{body:[N("VariableDeclaration",[0,38],[1,0,1,38],{declarations:[N("VariableDeclarator",[6,36],[1,6,1,36],{id:N("Identifier",[6,7],[1,6,1,7],{name:"r"}),init:N("CallExpression",[10,36],[1,10,1,36],{callee:N("Identifier",[10,16],[1,10,1,16],{name:"newApi"}),arguments:[N("ObjectExpression",[17,35],[1,17,1,35],{properties:[N("Property",[19,25],[1,19,1,25],{method:false,shorthand:false,computed:false,key:N("Identifier",[19,20],[1,19,1,20],{name:"a"}),value:N("Literal",[22,25],[1,22,1,25],{value:"x",raw:"'x'"}),kind:"init"}),N("Property",[27,33],[1,27,1,33],{method:false,shorthand:false,computed:false,key:N("Identifier",[27,28],[1,27,1,28],{name:"b"}),value:N("Literal",[30,33],[1,30,1,33],{value:"y",raw:"\"y\""}),kind:"init"})]})],optional:false})})],kind:"const"}),N("VariableDeclaration",[48,68],[2,0,2,20],{declarations:[N("VariableDeclarator",[54,67],[2,6,2,19],{id:N("Identifier",[54,58],[2,6,2,10],{name:"keep"}),init:N("Identifier",[61,67],[2,13,2,19],{name:"oldApi"})})],kind:"const"})],sourceType:"module"}));
reg("api.oldApi(1, 2);\noldApi(1, 2);\nconsole.oldApi(1);", () => N("Program",[0,50],[1,0,3,18],{body:[N("ExpressionStatement",[0,17],[1,0,1,17],{expression:N("CallExpression",[0,16],[1,0,1,16],{callee:N("MemberExpression",[0,10],[1,0,1,10],{object:N("Identifier",[0,3],[1,0,1,3],{name:"api"}),property:N("Identifier",[4,10],[1,4,1,10],{name:"oldApi"}),computed:false,optional:false}),arguments:[N("Literal",[11,12],[1,11,1,12],{value:1,raw:"1"}),N("Literal",[14,15],[1,14,1,15],{value:2,raw:"2"})],optional:false})}),N("ExpressionStatement",[18,31],[2,0,2,13],{expression:N("CallExpression",[18,30],[2,0,2,12],{callee:N("Identifier",[18,24],[2,0,2,6],{name:"oldApi"}),arguments:[N("Literal",[25,26],[2,7,2,8],{value:1,raw:"1"}),N("Literal",[28,29],[2,10,2,11],{value:2,raw:"2"})],optional:false})}),N("ExpressionStatement",[32,50],[3,0,3,18],{expression:N("CallExpression",[32,49],[3,0,3,17],{callee:N("MemberExpression",[32,46],[3,0,3,14],{object:N("Identifier",[32,39],[3,0,3,7],{name:"console"}),property:N("Identifier",[40,46],[3,8,3,14],{name:"oldApi"}),computed:false,optional:false}),arguments:[N("Literal",[47,48],[3,15,3,16],{value:1,raw:"1"})],optional:false})})],sourceType:"module"}));
reg("newApi({ a: 1, b: 2 });\noldApi(1, 2);\nconsole.oldApi(1);", () => N("Program",[0,56],[1,0,3,18],{body:[N("ExpressionStatement",[0,23],[1,0,1,23],{expression:N("CallExpression",[0,22],[1,0,1,22],{callee:N("Identifier",[0,6],[1,0,1,6],{name:"newApi"}),arguments:[N("ObjectExpression",[7,21],[1,7,1,21],{properties:[N("Property",[9,13],[1,9,1,13],{method:false,shorthand:false,computed:false,key:N("Identifier",[9,10],[1,9,1,10],{name:"a"}),value:N("Literal",[12,13],[1,12,1,13],{value:1,raw:"1"}),kind:"init"}),N("Property",[15,19],[1,15,1,19],{method:false,shorthand:false,computed:false,key:N("Identifier",[15,16],[1,15,1,16],{name:"b"}),value:N("Literal",[18,19],[1,18,1,19],{value:2,raw:"2"}),kind:"init"})]})],optional:false})}),N("ExpressionStatement",[24,37],[2,0,2,13],{expression:N("CallExpression",[24,36],[2,0,2,12],{callee:N("Identifier",[24,30],[2,0,2,6],{name:"oldApi"}),arguments:[N("Literal",[31,32],[2,7,2,8],{value:1,raw:"1"}),N("Literal",[34,35],[2,10,2,11],{value:2,raw:"2"})],optional:false})}),N("ExpressionStatement",[38,56],[3,0,3,18],{expression:N("CallExpression",[38,55],[3,0,3,17],{callee:N("MemberExpression",[38,52],[3,0,3,14],{object:N("Identifier",[38,45],[3,0,3,7],{name:"console"}),property:N("Identifier",[46,52],[3,8,3,14],{name:"oldApi"}),computed:false,optional:false}),arguments:[N("Literal",[53,54],[3,15,3,16],{value:1,raw:"1"})],optional:false})})],sourceType:"module"}));
reg("const u = fetchUser(id, { cache: true });", () => N("Program",[0,41],[1,0,1,41],{body:[N("VariableDeclaration",[0,41],[1,0,1,41],{declarations:[N("VariableDeclarator",[6,40],[1,6,1,40],{id:N("Identifier",[6,7],[1,6,1,7],{name:"u"}),init:N("CallExpression",[10,40],[1,10,1,40],{callee:N("Identifier",[10,19],[1,10,1,19],{name:"fetchUser"}),arguments:[N("Identifier",[20,22],[1,20,1,22],{name:"id"}),N("ObjectExpression",[24,39],[1,24,1,39],{properties:[N("Property",[26,37],[1,26,1,37],{method:false,shorthand:false,computed:false,key:N("Identifier",[26,31],[1,26,1,31],{name:"cache"}),value:N("Literal",[33,37],[1,33,1,37],{value:true,raw:"true"}),kind:"init"})]})],optional:false})})],kind:"const"})],sourceType:"module"}));
reg("const u = getUser({ id, opts: { cache: true } });", () => N("Program",[0,49],[1,0,1,49],{body:[N("VariableDeclaration",[0,49],[1,0,1,49],{declarations:[N("VariableDeclarator",[6,48],[1,6,1,48],{id:N("Identifier",[6,7],[1,6,1,7],{name:"u"}),init:N("CallExpression",[10,48],[1,10,1,48],{callee:N("Identifier",[10,17],[1,10,1,17],{name:"getUser"}),arguments:[N("ObjectExpression",[18,47],[1,18,1,47],{properties:[N("Property",[20,22],[1,20,1,22],{method:false,shorthand:true,computed:false,key:N("Identifier",[20,22],[1,20,1,22],{name:"id"}),value:N("Identifier",[20,22],[1,20,1,22],{name:"id"}),kind:"init"}),N("Property",[24,45],[1,24,1,45],{method:false,shorthand:false,computed:false,key:N("Identifier",[24,28],[1,24,1,28],{name:"opts"}),value:N("ObjectExpression",[30,45],[1,30,1,45],{properties:[N("Property",[32,43],[1,32,1,43],{method:false,shorthand:false,computed:false,key:N("Identifier",[32,37],[1,32,1,37],{name:"cache"}),value:N("Literal",[39,43],[1,39,1,43],{value:true,raw:"true"}),kind:"init"})]}),kind:"init"})]})],optional:false})})],kind:"const"})],sourceType:"module"}));
`;

// ---------------------------------------------------------------------------
// 1. listImports (J)
// ---------------------------------------------------------------------------

export const listImportsExercise = exercise({
  id: 'quality-codemod-list-imports',
  title: 'listImports: что и откуда импортирует файл',
  level: 'J',
  starter: String.raw`
// Первый шаг почти любого codemod — понять, что в файле импортируется. В дереве каждая строка import — узел ImportDeclaration:
//   source        — Literal с путём ('ui-kit'), сам путь лежит в source.value;
//   specifiers    — список «что берём»; его элементы бывают трёх видов:
//
//   Что написано                        Узел                         Поля
//   import React from 'react'           ImportDefaultSpecifier       local: React
//   import { Btn } from 'ui-kit'        ImportSpecifier              imported: Btn, local: Btn (у записи без as это одно и то же имя)
//   import { Icon as Ic } from 'ui-kit' ImportSpecifier              imported: Icon, local: Ic  (imported — как называется ТАМ, local — как у НАС)
//   import * as utils from './utils'    ImportNamespaceSpecifier     local: utils
//
// import './styles.css' (без «что берём») — specifiers пустой; такая строка в результат не попадает.
//
// listImports(ast) → [{ source, imported, local }, …] в порядке файла.
//   Для импорта по умолчанию imported — 'default', для import * — '*'. Имена — это поля name узлов Identifier.
//   Смотрим только оператор верхнего уровня: ast.body (корень — Program).
function listImports(ast) {
  return [];
}
`,
  solution: LIST_IMPORTS_CODE,
  tests: String.raw`
${FX_N}
${FX_TREES}

it('собирает все виды импортов, алиас сохраняет оба имени, импорт без имён пропускает', () => {
  const src = L("import React from 'react';", "import { Btn, Icon as Ic } from 'ui-kit';", "import * as utils from './utils';", "import './styles.css';");
  expect(listImports(parse(src))).toEqual([
    { source: 'react', imported: 'default', local: 'React' },
    { source: 'ui-kit', imported: 'Btn', local: 'Btn' },
    { source: 'ui-kit', imported: 'Icon', local: 'Ic' },
    { source: './utils', imported: '*', local: 'utils' },
  ]);
});

it('импорт по умолчанию и именованные в одной строке', () => {
  expect(listImports(parse('import def, { x as y, z } from "m";'))).toEqual([
    { source: 'm', imported: 'default', local: 'def' },
    { source: 'm', imported: 'x', local: 'y' },
    { source: 'm', imported: 'z', local: 'z' },
  ]);
});

it('в файле без импортов — пустой список', () => {
  expect(listImports(parse('const a = 1;'))).toEqual([]);
});

it('импорты после других операторов тоже находятся', () => {
  expect(listImports(parse(L('const a = 1;', 'import { q } from "q";')))).toEqual([{ source: 'q', imported: 'q', local: 'q' }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Какие узлы нас интересуют',
        text: 'Верхний уровень файла — `ast.body`, список операторов. Среди них нужны только `ImportDeclaration`; всё остальное (`const a = 1`) пропускаем.',
      },
      {
        title: 'Путь и список «что берём»',
        text: 'Путь лежит в `node.source.value`. «Что берём» — в `node.specifiers`: для каждого элемента получится одна запись результата. Строка `import \'./styles.css\'` даёт пустой список — записей не будет, и отдельной проверки не нужно.',
      },
      {
        title: 'Три вида элемента — три значения imported',
        text: 'Для `ImportSpecifier` имя «там» — `spec.imported.name`; для `ImportDefaultSpecifier` — слово `default`; для `ImportNamespaceSpecifier` — звёздочка. Имя «у нас» во всех трёх — `spec.local.name`.',
        code: "let imported = '*';\nif (spec.type === 'ImportSpecifier') imported = spec.imported.name;\nelse if (spec.type === 'ImportDefaultSpecifier') imported = 'default';",
      },
    ],
    mistakes: [
      'Брать `spec.imported.name` для всех видов: у `ImportDefaultSpecifier` поля `imported` нет, будет ошибка.',
      'Путать `imported` и `local`: в `import { Icon as Ic }` первое — `Icon`, второе — `Ic`; в коде файла встретится только `Ic`.',
      'Искать импорты по всему дереву вместо `ast.body`: в JavaScript `import` разрешён только на верхнем уровне, обход всего дерева ничего не добавит, но тратит время.',
    ],
  },
  hints: [
    'Пройдите циклом по `ast.body`, оставьте `node.type === \'ImportDeclaration\'`, затем внутри — цикл по `node.specifiers`.',
    'Имя «там»: у `ImportSpecifier` это `spec.imported.name`, у остальных видов — строка `\'default\'` или `\'*\'`. Имя «у нас» — всегда `spec.local.name`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. createCodemodRunner (S)
// ---------------------------------------------------------------------------

export const codemodRunnerExercise = exercise({
  id: 'quality-codemod-runner',
  title: '🔧 createCodemodRunner: мини-jscodeshift',
  level: 'S',
  starter: String.raw`
${CODEMOD_HELPERS}
// Мини-jscodeshift. Парсера нет: его роль играет функция parse(текст) → дерево, которую вам передают.
//
//   const runner = createCodemodRunner(parse);
//   const { output, passes } = runner.run(transform, 'f(f(1));');
//
// transform — функция, какую пишут для настоящего jscodeshift (с одним отличием, см. ниже):
//   function transform(file, api) {
//     const j = api.jscodeshift;
//     const root = j(file.source);                                    // разобрать текст, получить коллекцию из одного узла — корня
//     root.find(j.CallExpression, { callee: { name: 'f' } })          // найти потомков
//         .replaceWith((node) => 'g(' + j(node.arguments[0]).toSource() + ')');   // заменить на ТЕКСТ
//     return root.toSource();                                         // итоговый текст файла
//   }
//   Вернуть можно строку (новый текст) или undefined (ничего не менять). file = { path, source }, api = { jscodeshift: j }.
//
// Что должен уметь j (его создаёт run заново на каждый проход):
//   • j.CallExpression — просто строка 'CallExpression' (это уже сделано: withTypeNames).
//   • j(текст) — вызывает parse(текст), проставляет linkParents (node.parent у каждого узла) и возвращает КОРНЕВУЮ коллекцию из одного узла.
//   • j(узел) — коллекция из этого узла (нужна, чтобы взять его исходный текст: j(node).toSource()). До j(текст) вызывать нельзя — ошибка.
//
// Коллекция — список узлов и общий «журнал» scope = { text, edits, root }: исходный текст файла, накопленные правки { range, text }
// и корневая коллекция. Методы коллекции:
//   size() — сколько узлов;  nodes() — копия массива узлов (изменение копии коллекцию не меняет);
//   forEach(fn) — fn(узел, индекс), возвращает ту же коллекцию;  filter(fn) — новая коллекция из подошедших узлов;
//   find(тип, образец?) — новая коллекция: ПОТОМКИ всех узлов коллекции (сам узел не входит) с node.type === тип, подошедшие под образец
//     (matchNode, образец необязателен);
//   replaceWith(текст | функция(узел) → текст) — кладёт в журнал правку { range: node.range, text } для каждого узла; сам текст не меняет;
//   remove() — правка «удалить узел» (text ''); если узел — оператор (лежит в массиве body своего родителя) и сразу за ним идёт перевод
//     строки, он удаляется тоже (иначе останется пустая строка);
//   toSource() — у КОРНЕВОЙ коллекции: applyEdits(исходный текст, правки).output; у остальных: исходные куски узлов (по range), через '\n'.
//
// run(transform, source) → { output, passes }: проход за проходом.
//   Проход: создать j, вызвать transform({ path: 'file.js', source: текущий текст }, { jscodeshift: j }).
//   Если вернулась не строка или строка не отличается от текущего текста — конец: { output: текущий текст, passes }.
//   Иначе текст = результат, passes += 1 и новый проход (пересекающиеся правки были отложены — их нужно найти заново на новом тексте).
//   Больше 10 изменяющих проходов — throw new Error('Codemod did not converge in 10 passes'): так ловят codemod, который не сходится.
//   passes — число проходов, которые что-то изменили: на уже мигрированном коде это 0.
function createCodemodRunner(parse) {
  return {
    run(transform, source) {
      return { output: source, passes: 0 };
    },
  };
}
`,
  solution: CODEMOD_HELPERS + RUNNER_CODE,
  tests: String.raw`
${FX_N}
${FX_TREES}

const runner = createCodemodRunner(parse);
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

it('find ищет только потомков, фильтрует по типу и по образцу (вложенному, с функцией)', () => {
  const found = {};
  runner.run((file, api) => {
    const j = api.jscodeshift;
    const root = j(file.source);
    found.program = root.find(j.Program).size();
    found.calls = root.find(j.CallExpression).size();
    found.foo = root.find(j.CallExpression, { callee: { name: 'foo' } }).size();
    found.ids = root.find(j.Identifier, { name: 'foo' }).size();
    found.two = root.find(j.CallExpression, { arguments: (args) => args[0].value === 2 }).size();
    found.deep = root.find(j.ExpressionStatement).find(j.Literal).size();
    return undefined;
  }, L('foo(1);', 'bar(foo(2));', 'obj.foo(3);'));
  expect(found).toEqual({ program: 0, calls: 4, foo: 2, ids: 3, two: 1, deep: 3 });
});

it('j.Тип — строка с именем типа', () => {
  let name;
  runner.run((file, api) => {
    name = api.jscodeshift.CallExpression;
    api.jscodeshift(file.source);
    return undefined;
  }, 'f(f(1));');
  expect(name).toBe('CallExpression');
});

it('у узлов есть parent; filter, forEach и nodes работают на копиях', () => {
  const names = [];
  let sizes;
  runner.run((file, api) => {
    const j = api.jscodeshift;
    const root = j(file.source);
    root.find(j.Identifier).filter((n) => n.parent.type === 'CallExpression' && n.parent.callee === n).forEach((n) => names.push(n.name));
    const calls = root.find(j.CallExpression);
    const copy = calls.nodes();
    copy.pop();
    sizes = [copy.length, calls.size(), calls.nodes().length];
    return undefined;
  }, L('foo(1);', 'bar(foo(2));', 'obj.foo(3);'));
  expect(names).toEqual(['foo', 'bar', 'foo']);
  expect(sizes).toEqual([3, 4, 4]);
});

it('replaceWith(функция) меняет только узел, остальной текст — пробелы, комментарии — остаётся', () => {
  const result = runner.run(rename, L('const  a = f( 1 ) ;  // keep', 'let b = 2;'));
  expect(result.output).toBe(L('const  a = g(1) ;  // keep', 'let b = 2;'));
});

it('replaceWith(строка) подставляет один и тот же текст во все узлы', () => {
  const result = runner.run((file, api) => {
    const j = api.jscodeshift;
    const root = j(file.source);
    root.find(j.CallExpression, { callee: { name: 'f' } }).replaceWith('X');
    return root.toSource();
  }, L('const  a = f( 1 ) ;  // keep', 'let b = 2;'));
  expect(result.output).toBe(L('const  a = X ;  // keep', 'let b = 2;'));
});

it('j(узел).toSource() возвращает исходный текст узла, как он написан', () => {
  const seen = [];
  runner.run((file, api) => {
    const j = api.jscodeshift;
    const root = j(file.source);
    const call = root.find(j.CallExpression).nodes()[0];
    seen.push(j(call).toSource(), j(call.arguments[0]).toSource(), root.find(j.Literal).toSource());
    return undefined;
  }, 'f(  1 + 2  );');
  expect(seen).toEqual(['f(  1 + 2  )', '1 + 2', '1\n2']);
});

it('remove убирает оператор вместе с переводом строки после него', () => {
  const src = L('a();', 'b();', 'c();', '');
  expect(runner.run(removeCall('b'), src).output).toBe(L('a();', 'c();', ''));
  expect(runner.run(removeCall('c'), src).output).toBe(L('a();', 'b();', ''));
  expect(runner.run(removeCall('a'), L('a();', 'b();', 'c();', '')).output).toBe(L('b();', 'c();', ''));
});

it('remove последнего оператора без перевода строки в конце файла', () => {
  expect(runner.run(removeCall('b'), L('a();', 'b();')).output).toBe(L('a();', ''));
});

// Код без точек с запятой: узел-выражение a() заканчивается прямо перед переводом строки, но он не оператор.
reg("a()\nb()\n", () => N("Program",[0,8],[1,0,3,0],{body:[N("ExpressionStatement",[0,3],[1,0,1,3],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[],optional:false})}),N("ExpressionStatement",[4,7],[2,0,2,3],{expression:N("CallExpression",[4,7],[2,0,2,3],{callee:N("Identifier",[4,5],[2,0,2,1],{name:"b"}),arguments:[],optional:false})})],sourceType:"module"}));

reg("\nb()\n", () => N("Program",[1,5],[2,0,3,0],{body:[N("ExpressionStatement",[1,4],[2,0,2,3],{expression:N("CallExpression",[1,4],[2,0,2,3],{callee:N("Identifier",[1,2],[2,0,2,1],{name:"b"}),arguments:[],optional:false})})],sourceType:"module"}));
reg("b()\n", () => N("Program",[0,4],[1,0,2,0],{body:[N("ExpressionStatement",[0,3],[1,0,1,3],{expression:N("CallExpression",[0,3],[1,0,1,3],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"b"}),arguments:[],optional:false})})],sourceType:"module"}));

it('remove съедает перевод строки только у оператора; у выражения внутри оператора он остаётся', () => {
  const src = L('a()', 'b()', '');
  const removeExpr = (file, api) => {
    const j = api.jscodeshift;
    const root = j(file.source);
    root.find(j.CallExpression, { callee: { name: 'a' } }).remove();
    return root.toSource();
  };
  expect(runner.run(removeExpr, src).output).toBe(L('', 'b()', ''));
  expect(runner.run(removeCall('a'), src).output).toBe(L('b()', ''));
});

it('независимые правки применяются за один проход', () => {
  const sources = [];
  const result = runner.run((file, api) => {
    sources.push(file.source);
    return rename(file, api);
  }, L('f(1);', 'f(2);'));
  expect(result).toEqual({ output: L('g(1);', 'g(2);'), passes: 1 });
  expect(sources).toEqual([L('f(1);', 'f(2);'), L('g(1);', 'g(2);')]);
});

it('вложенные правки: внешняя применяется, внутренняя откладывается и находится на следующем проходе', () => {
  const sources = [];
  const result = runner.run((file, api) => {
    sources.push(file.source);
    return rename(file, api);
  }, 'f(f(1));');
  expect(result).toEqual({ output: 'g(g(1));', passes: 2 });
  expect(sources).toEqual(['f(f(1));', 'g(f(1));', 'g(g(1));']);
});

it('идемпотентность: на уже мигрированном коде проходов нет', () => {
  expect(runner.run(rename, 'g(g(1));')).toEqual({ output: 'g(g(1));', passes: 0 });
});

it('transform вернул undefined — файл не тронут', () => {
  expect(runner.run(() => undefined, 'f(1);')).toEqual({ output: 'f(1);', passes: 0 });
});

it('вызов j(узел) раньше j(текст) — ошибка', () => {
  expect(() => runner.run((file, api) => api.jscodeshift({ type: 'Program', range: [0, 1] }), 'f(1);')).toThrow();
});

it('ровно десять изменяющих проходов — ещё можно, одиннадцатый — уже ошибка', () => {
  const growTo = (n) => (file) => (file.source.length < n ? file.source + 'x' : undefined);
  expect(runner.run(growTo(10), '')).toEqual({ output: 'xxxxxxxxxx', passes: 10 });
  expect(() => runner.run(growTo(11), '')).toThrow(/converge/);
  expect(runner.run(growTo(0), '')).toEqual({ output: '', passes: 0 });
});

it('codemod, который не сходится, не зацикливает запуск', () => {
  expect(() => runner.run((file) => file.source + ' ', 'a;')).toThrow(/converge/);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Коллекция — это список узлов и общий журнал',
        text: 'Все методы одной цепочки (`find`, `filter`, `replaceWith`) работают с одним и тем же `scope`: у него исходный текст файла, список накопленных правок и ссылка на корневую коллекцию. Поэтому `root.find(…).replaceWith(…)` и `root.toSource()` «видят» друг друга без сложных связей.',
      },
      {
        title: 'find: обойти потомков и отобрать по типу и образцу',
        text: 'Для каждого узла коллекции берём его детей (`childNodes`) и обходим их сверху вниз (`walkTree`). Сам узел в результат не попадает — как в настоящем jscodeshift. Узел подходит, если `node.type === type` и (образец не задан или `matchNode(node, pattern)`).',
        code: 'for (const child of childNodes(root)) walkTree(child, (node) => { … });',
      },
      {
        title: 'replaceWith и remove ничего не пишут в текст',
        text: 'Они кладут в журнал правки `{ range, text }` — такие же, как у `fixer` в 24/02. `replaceWith(функция)` вызывает функцию для каждого узла и берёт из неё текст. `remove()` — правка с пустым текстом; для оператора, за которым идёт перевод строки, диапазон расширяется на один символ, чтобы не осталась пустая строка.',
      },
      {
        title: 'toSource применяет журнал',
        text: 'У корневой коллекции `toSource()` вызывает `applyEdits(текст, правки)`, у остальных (`j(узел).toSource()`) возвращает исходный кусок текста по `range`. Корень отличаем так: `scope.root === collection`.',
      },
      {
        title: 'run: проходы до неизменности',
        text: 'На каждом проходе создаём новый `j` (чтобы журнал правок не тянулся с прошлого прохода) и вызываем `transform`. Не строка или тот же текст — конец. Иначе новый текст становится исходным для следующего прохода: отложенные (пересекающиеся) правки codemod найдёт заново. Счётчик проходов защищает от codemod, который меняет файл бесконечно.',
      },
    ],
    mistakes: [
      'Применять `replaceWith` сразу к тексту строки: после первой замены все `range` остальных узлов съезжают. Правки копятся в журнале и применяются один раз, справа налево по позициям — как в `applyEdits`.',
      'Включать в результат `find` сам узел, с которого начали: тогда `root.find(j.Program)` вернёт корень, а `find` по вложенным коллекциям задвоит узлы.',
      'Создать один `j` и журнал на все проходы: правки первого прохода применятся второй раз к уже изменённому тексту.',
      'Считать проход, в котором ничего не изменилось: `passes` должен быть 0 на мигрированном коде — это и есть проверка идемпотентности.',
    ],
  },
  hints: [
    'Сначала сделайте `makeCollection(nodes, scope)`, возвращающий объект с методами. Методы, которые создают новую коллекцию, вызывают `makeCollection(…, scope)` с тем же `scope`.',
    '`find`: `for (const root of nodes) for (const child of childNodes(root)) walkTree(child, (node) => { … })`. Образец проверяйте через `matchNode(node, pattern)`.',
    '`run`: `for (;;) { создать j; result = transform(…); if (typeof result !== \'string\' || result === text) return { output: text, passes }; text = result; passes += 1; if (passes > 10) throw … }`.',
  ],
});

// ---------------------------------------------------------------------------
// 3. renameImport (M)
// ---------------------------------------------------------------------------

export const renameImportExercise = exercise({
  id: 'quality-codemod-rename-import',
  title: 'renameImport: переименовать импорт и его использования',
  level: 'M',
  starter: String.raw`
${CALLEE_NAME_CODE}
// Codemod-фабрика: renameImport({ source, from, to }) возвращает transform(file, api) в стиле jscodeshift.
// Запускается мини-раннером из предыдущей задачи: createCodemodRunner(parse).run(transform, текст) → { output, passes }.
// Что умеет j (напоминание): j(file.source) → корень; .find(j.Тип, образец?) → потомки; .filter(fn(узел)); .replaceWith(текст | fn(узел));
// .size(); .nodes(); .remove(); .toSource(); j(узел).toSource() — исходный текст узла. У каждого узла есть node.parent.
//
// Задача: в файле import { Btn } from 'ui-kit' → import { Button } from 'ui-kit' (source: 'ui-kit', from: 'Btn', to: 'Button').
//   1. Берём только импорты из пакета source и в них — ImportSpecifier с imported.name === from. Нет таких — вернуть undefined (файл не трогаем).
//   2. Алиас: import { Btn as B } from 'ui-kit' → меняем только то, что импортируем (imported): import { Button as B }. Локальное имя B
//      и его использования в коде не трогаем — они от переименования не зависят.
//   3. Без алиаса (local.name === from): заменяем сам ImportSpecifier на to и ВСЕ использования локального имени в файле — но только
//      настоящие ссылки на переменную. Не трогаем:
//        • имя внутри любого импорта — родитель ImportSpecifier / ImportDefaultSpecifier… (другой пакет: import { Btn as X } from 'other');
//        • obj.Btn — свойство после точки (MemberExpression, property, computed: false);
//        • { Btn: 1 } — ключ объекта (Property, key, computed: false).
//      Но obj[Btn] и { [Btn]: 1 } — это уже переменная (computed: true), и { Btn: Btn } — значение справа тоже переменная.
//   4. Сокращённая запись { Btn } (Property с shorthand: true в ObjectExpression) → { Btn: Button }: ключ остаётся прежним, меняется значение.
//   Остальное форматирование файла сохраняется: заменяются только нужные узлы.
function renameImport({ source, from, to }) {
  return function transform(file, api) {
    return undefined;
  };
}
`,
  solution: CALLEE_NAME_CODE + RENAME_IMPORT_CODE,
  tests: String.raw`
${FX_N}
${FX_TREES}
${CODEMOD_HELPERS}
${RUNNER_CODE}

const runner = createCodemodRunner(parse);
const rename = renameImport({ source: 'ui-kit', from: 'Btn', to: 'Button' });

it('переименовывает импорт и все использования; чужое не трогает', () => {
  const src = L("import { Btn, Icon } from 'ui-kit';", "import { Btn as Other } from 'other';", 'const a = Btn;', 'foo(Btn, obj.Btn, { Btn: 1 }, { Btn });');
  const result = runner.run(rename, src);
  expect(result.output).toBe(
    L("import { Button, Icon } from 'ui-kit';", "import { Btn as Other } from 'other';", 'const a = Button;', 'foo(Button, obj.Btn, { Btn: 1 }, { Btn: Button });')
  );
  expect(result.passes).toBe(1);
});

it('алиас: меняется только импортируемое имя, локальное и его использования остаются', () => {
  const src = L("import { Btn as B } from 'ui-kit';", 'const Btn = 1;', 'use(B, Btn);');
  expect(runner.run(rename, src).output).toBe(L("import { Button as B } from 'ui-kit';", 'const Btn = 1;', 'use(B, Btn);'));
});

it('вычисляемые свойства — это переменная, обычные ключи и свойства после точки — нет', () => {
  const src = L("import { Btn } from 'ui-kit';", 'const x = { [Btn]: 1, Btn: Btn, get: () => Btn };', 'obj[Btn];', 'obj.Btn.prop;');
  expect(runner.run(rename, src).output).toBe(
    L("import { Button } from 'ui-kit';", 'const x = { [Button]: 1, Btn: Button, get: () => Button };', 'obj[Button];', 'obj.Btn.prop;')
  );
});

it('форматирование вокруг сохраняется: пробелы, кавычки, комментарии', () => {
  const src = L('// кнопки', 'import {   Btn,   Icon   } from "ui-kit";', 'const a = Btn;');
  expect(runner.run(rename, src).output).toBe(L('// кнопки', 'import {   Button,   Icon   } from "ui-kit";', 'const a = Button;'));
});

it('нет импорта из нужного пакета или нужного имени — ничего не меняется', () => {
  const noName = L("import { Icon } from 'ui-kit';", 'const Btn = 1;', 'use(Btn);');
  expect(runner.run(rename, noName)).toEqual({ output: noName, passes: 0 });
  const otherSource = L("import { Btn } from 'other';", 'use(Btn);');
  expect(runner.run(rename, otherSource)).toEqual({ output: otherSource, passes: 0 });
});

it('идемпотентность: второй запуск на результате ничего не меняет', () => {
  const done = L("import { Button, Icon } from 'ui-kit';", "import { Btn as Other } from 'other';", 'const a = Button;', 'foo(Button, obj.Btn, { Btn: 1 }, { Btn: Button });');
  expect(runner.run(rename, done)).toEqual({ output: done, passes: 0 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сузьте поиск до нужных specifier',
        text: 'Цепочка `find(ImportDeclaration, { source: { value: source } }).find(ImportSpecifier, { imported: { name: from } })` оставляет только нужные имена из нужного пакета. Если коллекция пуста — `return undefined`: файл не меняется, и раннер сразу заканчивает.',
      },
      {
        title: 'Алиас и обычный импорт — разные случаи',
        text: 'Для `Btn as B` достаточно заменить найденный внутри specifier `Identifier` с именем `Btn` (это `imported`). Для `Btn` без алиаса (`local.name === from`) заменяем весь specifier и дальше идём по файлу — локальное имя переименовывается везде.',
        code: "specs.filter((s) => s.local.name !== from).find(j.Identifier, { name: from }).replaceWith(to);\nconst plain = specs.filter((s) => s.local.name === from);",
      },
      {
        title: 'Что считать использованием имени',
        text: 'Все `Identifier` с именем `from`, кроме трёх мест: внутри импортов, после точки (`obj.Btn`), ключ объекта без скобок (`{ Btn: 1 }`). Всё это читается из `node.parent`: для `obj.Btn` родитель — `MemberExpression`, у которого `property === node` и `computed === false`.',
      },
      {
        title: 'Сокращённая запись {Btn} — отдельный случай',
        text: 'В `{ Btn }` ключ и значение — одно слово. Если заменить его на `Button`, получится `{ Button }` — у объекта сменится ключ, и код, который читает `obj.Btn`, сломается. Поэтому такой `Property` (в `ObjectExpression`) заменяем целиком на текст `Btn: Button`, а его ключ и значение из общего поиска исключаем.',
      },
    ],
    mistakes: [
      'Переименовать все `Identifier` с именем `Btn` подряд: поломаются `obj.Btn`, `{ Btn: 1 }` и импорты из других пакетов. Настоящий jscodeshift на таком наивном коде дал бы то же самое (см. лабу).',
      'Забыть про `{ Btn }`: в результате `{ Button }` меняет форму объекта.',
      'Менять алиас: в `Btn as B` после переименования должно остаться `B`, а использования `B` в коде вообще не нужно трогать.',
      'Заменять `ImportSpecifier` целиком для алиаса: потеряется `as B`.',
    ],
  },
  hints: [
    'Начните с `const specs = root.find(j.ImportDeclaration, …).find(j.ImportSpecifier, …)`; `if (specs.size() === 0) return undefined`.',
    'Для ссылок: `root.find(j.Identifier, { name: from }).filter(isReference).replaceWith(to)`, где `isReference` смотрит на `id.parent.type` и на `computed`.',
    'Для `{ Btn }`: `root.find(j.Property, { shorthand: true, value: { name: from } }).filter(p => p.parent.type === \'ObjectExpression\').replaceWith(from + \': \' + to)`. Из общего поиска ссылок такие `Identifier` нужно исключить (родитель — shorthand-`Property`).',
  ],
});

// ---------------------------------------------------------------------------
// 4. replaceCalls (M)
// ---------------------------------------------------------------------------

export const replaceCallsExercise = exercise({
  id: 'quality-codemod-replace-calls',
  title: 'replaceCalls: oldApi(a, b) → newApi({ a, b })',
  level: 'M',
  starter: String.raw`
${CALLEE_NAME_CODE}
// replaceCalls({ callee, to, keys }) возвращает transform(file, api) для раннера из задачи createCodemodRunner.
// Миграция API с позиционными аргументами на объект с именованными: oldApi(x, 2) → newApi({ a: x, b: 2 }) (keys: ['a', 'b']).
//
// Правила:
//   • Вызов подходит, если calleeName(call.callee) === callee (так находятся и oldApi(…), и api.oldApi(…); console.oldApi — другое имя).
//   • Аргументов должно быть не больше, чем keys: меньше — можно (oldApi(1) → newApi({ a: 1 }), oldApi() → newApi({})),
//     больше — автоматически не перенести (непонятно, как назвать лишний), вызов остаётся как есть.
//     То же для вызова с ...spread среди аргументов (arg.type === 'SpreadElement').
//   • Формат результата: callee заменяется на to, аргументы — на ОДИН объект: 'newApi({ a: x, b: 2 })', пары через запятую с пробелом.
//     Если аргумент — просто имя, совпадающее с ключом на его позиции, пишется короткая форма: oldApi(a, b) → newApi({ a, b }).
//     Иначе 'ключ: исходный текст аргумента' — текст берите как он написан: j(arg).toSource() (кавычки и пробелы внутри сохраняются).
//     Нет аргументов — 'newApi({})'.
//   • Заменяется только сам вызов; пробелы и комментарии вокруг — как были. Упоминание без вызова (const keep = oldApi) не трогаем.
//   • Вложенные вызовы oldApi(oldApi(1, 2), 3) раннер доведёт за несколько проходов — заменять внутренний отдельно не нужно.
function replaceCalls({ callee, to, keys }) {
  return function transform(file, api) {
    return undefined;
  };
}
`,
  solution: CALLEE_NAME_CODE + REPLACE_CALLS_CODE,
  tests: String.raw`
${FX_N}
${FX_TREES}
${CODEMOD_HELPERS}
${RUNNER_CODE}

const runner = createCodemodRunner(parse);
const migrate = replaceCalls({ callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] });

it('аргументы становятся объектом; имя, совпавшее с ключом на своём месте, пишется коротко', () => {
  const src = L('oldApi(x, 2);', 'oldApi(a, b);', 'oldApi(1, b);', 'oldApi(b, a);');
  expect(runner.run(migrate, src).output).toBe(L('newApi({ a: x, b: 2 });', 'newApi({ a, b });', 'newApi({ a: 1, b });', 'newApi({ a: b, b: a });'));
});

it('callee может быть цепочкой; чужие имена не трогаются', () => {
  const src = L('api.oldApi(1, 2);', 'oldApi(1, 2);', 'console.oldApi(1);');
  const result = runner.run(replaceCalls({ callee: 'api.oldApi', to: 'newApi', keys: ['a', 'b'] }), src);
  expect(result.output).toBe(L('newApi({ a: 1, b: 2 });', 'oldApi(1, 2);', 'console.oldApi(1);'));
});

it('меньше аргументов — можно; больше ключей или spread — вызов остаётся нетронутым', () => {
  const src = L('oldApi();', 'oldApi(1);', 'oldApi(1, 2, 3);', 'oldApi(...xs);');
  expect(runner.run(migrate, src).output).toBe(L('newApi({});', 'newApi({ a: 1 });', 'oldApi(1, 2, 3);', 'oldApi(...xs);'));
});

it('вложенные вызовы дорабатываются на втором проходе', () => {
  const result = runner.run(migrate, 'oldApi(oldApi(1, 2), 3);');
  expect(result).toEqual({ output: 'newApi({ a: newApi({ a: 1, b: 2 }), b: 3 });', passes: 2 });
});

it('текст аргументов и всё вокруг вызова сохраняется как есть', () => {
  const src = L("const r = oldApi( 'x' , \"y\" ) ;  // done", 'const keep = oldApi;');
  expect(runner.run(migrate, src).output).toBe(L("const r = newApi({ a: 'x', b: \"y\" }) ;  // done", 'const keep = oldApi;'));
});

it('другие имена и ключи', () => {
  const t = replaceCalls({ callee: 'fetchUser', to: 'getUser', keys: ['id', 'opts'] });
  expect(runner.run(t, 'const u = fetchUser(id, { cache: true });').output).toBe('const u = getUser({ id, opts: { cache: true } });');
});

it('идемпотентность: на уже мигрированном коде проходов нет', () => {
  const done = L('newApi({ a: x, b: 2 });', 'newApi({ a, b });', 'newApi({ a: 1, b });', 'newApi({ a: b, b: a });');
  expect(runner.run(migrate, done)).toEqual({ output: done, passes: 0 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Отберите вызовы цепочкой фильтров',
        text: 'Начните с `root.find(j.CallExpression)` и по очереди оставляйте: нужное имя (`calleeName(call.callee) === callee`), допустимое число аргументов, отсутствие `SpreadElement`. Так каждое условие читается отдельно.',
      },
      {
        title: 'Соберите пары «ключ: значение»',
        text: 'Для аргумента номер `i` ключ — `keys[i]`. Если сам аргумент — `Identifier` с тем же именем, пара коротким именем (`a`); иначе `ключ: текст`, где текст берём как написано автором — `j(arg).toSource()`. Это сохраняет кавычки и вложенные скобки внутри аргумента.',
        code: "arg.type === 'Identifier' && arg.name === keys[i] ? keys[i] : keys[i] + ': ' + j(arg).toSource()",
      },
      {
        title: 'Склейте результат',
        text: 'Нет пар — `to + \'({})\'`; иначе `to + \'({ \' + pairs.join(\', \') + \' })\'`. Заменяется весь вызов целиком, а пробелы и комментарии вокруг остаются на месте, потому что `replaceWith` меняет только диапазон узла.',
      },
      {
        title: 'Почему вложенные вызовы не нужно обрабатывать вручную',
        text: 'У внешнего и внутреннего вызова диапазоны вложены. Раннер применяет внешнюю правку, а внутреннюю откладывает; текст внутреннего аргумента в результате остаётся прежним (`oldApi(1, 2)`), и на втором проходе его находит тот же transform.',
      },
    ],
    mistakes: [
      'Печатать аргумент через `JSON.stringify` или `String(arg.value)`: пропадут кавычки, а выражения вроде `{ cache: true }` превратятся в мусор. Исходный текст — только через `j(arg).toSource()`.',
      'Молча переносить лишние аргументы: у `oldApi(1, 2, 3)` нет ключа для третьего, автоматически его не назвать — вызов нужно оставить для ручной правки.',
      'Менять любое упоминание `oldApi`, а не только вызов: `const keep = oldApi` или передача функции в другую (`map(oldApi)`) не вызов, и эта миграция его не касается.',
      'Сравнивать только `callee.name`: у `api.oldApi` имени нет, а у `console.oldApi` оно оказалось бы «oldApi» у свойства — нужна проверка по полному пути, `calleeName`.',
    ],
  },
  hints: [
    '`root.find(j.CallExpression).filter(…).filter(…).replaceWith((call) => …)` — функция возвращает текст нового вызова.',
    'Пары: `call.arguments.map((arg, i) => …)`; потом `pairs.join(\', \')`.',
    'Нет аргументов — отдельная ветка: `to + \'({})\'`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const idempotentQuiz = quiz({
  id: 'quality-codemod-idempotent-quiz',
  level: 'M',
  question: 'Файл содержит только строку const u = fetchUser(1);. Codemod запустили два раза подряд на одном и том же файле. Что в файле после второго запуска?',
  code: `// codemod: каждое имя fetchUser → api.fetchUser
root.find(j.Identifier, { name: 'fetchUser' })
  .replaceWith(j.memberExpression(j.identifier('api'), j.identifier('fetchUser')));`,
  options: [
    { text: 'const u = api.api.fetchUser(1);', correct: true, explain: 'Codemod ищет имя fetchUser, а не «вызов, который ещё не мигрирован». После первого запуска в файле api.fetchUser: слово fetchUser там по-прежнему есть (теперь как свойство после точки), и второй запуск оборачивает его ещё раз. Это проверено в лабе: после третьего запуска будет api.api.api.fetchUser. Правильно сужать поиск: только Identifier, который не является свойством MemberExpression (или только CallExpression с callee-Identifier).' },
    { text: 'const u = api.fetchUser(1); — второй запуск ничего не меняет', explain: 'Так было бы у идемпотентного codemod. Но этот ищет любое имя fetchUser, в том числе то, что уже стоит после api., поэтому не пропускает уже мигрированный код.' },
    { text: 'Ошибка при втором запуске: файл уже обработан', explain: 'jscodeshift не помнит, какие файлы он уже трогал: каждый запуск разбирает файл заново и ведёт себя как в первый раз. Защиту от повторной обработки должен обеспечить сам codemod.' },
    { text: 'const u = fetchUser(1); — второй запуск откатывает изменения', explain: 'Codemod ничего не откатывает: он применяет одну и ту же трансформацию к тому, что лежит в файле.' },
  ],
});

export const codemodVsRuleQuiz = quiz({
  id: 'quality-codemod-vs-rule-quiz',
  level: 'M',
  question: 'Команда одним codemod заменила 400 вызовов moment() на dayjs() и влила изменения. Через две недели в main появились новые вызовы moment() от коллеги, который не знал о миграции. Что нужно было сделать вместе с codemod?',
  options: [
    { text: 'Добавить в линтер запрет на импорт moment (например, no-restricted-imports) с сообщением «используйте dayjs»', correct: true, explain: 'Codemod работает один раз в момент запуска и исправляет то, что уже есть. Новые нарушения появятся, пока им ничто не мешает. Правило линтера (урок 24/02 и 24/01) падает в редакторе, хуке и CI сразу, в момент написания кода, и в сообщении объясняет, что делать. Вместе они закрывают миграцию: codemod убирает старое, правило не пускает новое.' },
    { text: 'Запускать codemod по расписанию каждую ночь', explain: 'Это скроет проблему, а не решит её: автор не узнает, что писал «устаревшим способом», и будет повторять. К тому же ночные изменения в чужих ветках порождают конфликты. Запрет в линтере дешевле и объясняет причину.' },
    { text: 'Ничего: codemod запоминает имена и сам исправит новые вызовы', explain: 'Codemod не живёт в проекте, это одноразовая программа: после завершения она ничего не запоминает и никого не слушает.' },
    { text: 'Просить всех в чате не использовать moment', explain: 'Договорённость без проверки работает ровно до первого человека, который её не прочитал. Всё механическое должна проверять автоматика (мысль всего модуля 24).' },
  ],
});

export const rolloutQuiz = quiz({
  id: 'quality-codemod-rollout-quiz',
  level: 'M',
  question: 'Codemod переписал 212 файлов в 9 пакетах монорепозитория. В двух пакетах после этого красные тесты. Как выкатывать безопасно?',
  options: [
    { text: 'Запускать codemod отдельно на каждый пакет, один PR на пакет; проверять тесты и типы пакета и влить зелёные, а упавшие разобрать отдельно', correct: true, explain: 'Маленький PR можно прочитать (ревьюер видит одинаковые правки), откатить без остального и влить независимо. Какие пакеты затронуты и какие проверки запускать, подскажет граф зависимостей (команда affected из урока 23/03). Красные пакеты не задерживают остальные.' },
    { text: 'Один PR на все 212 файлов: так проще проследить миграцию', explain: 'Такой PR невозможно внимательно прочитать, а красные тесты двух пакетов блокируют остальные семь. Откатить можно только всё сразу.' },
    { text: 'Отключить упавшие тесты и влить всё одним PR', explain: 'Упавшие тесты как раз показали места, где codemod ошибся или где код зависел от старого поведения. Отключив их, вы теряете эту информацию и выкатываете скрытую поломку.' },
    { text: 'Запустить codemod ещё раз: он сам исправит красные пакеты', explain: 'Идемпотентный codemod на втором запуске ничего не меняет. Красные тесты — это место, где нужна человеческая правка или улучшение codemod.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const codemodLab = lab({
  id: 'quality-codemod-lab',
  title: 'Настоящий jscodeshift на проекте из шести файлов',
  level: 'M',
  goal: 'написать и запустить два codemod на настоящем jscodeshift 17: переименование импорта и миграцию вызовов. Увидеть, чем наивная замена ломает код, как dry-run показывает изменения до записи, что recast не трогает нетронутые строки, как проверять идемпотентность и зачем иногда нужен второй запуск.',
  requires: ['Node.js 20+', 'npm', 'git', 'терминал bash или zsh', 'доступ в интернет (пакеты скачиваются)'],
  steps: [
    {
      title: 'Установка и версия',
      text: 'Создаём пустой проект и ставим **jscodeshift** — запускатель codemod от Facebook. Внутри него парсер Babel (разбирает код в дерево) и **recast** — библиотека, которая печатает дерево обратно в текст, сохраняя форматирование нетронутых мест.',
      commands: `
mkdir codemod-lab
cd codemod-lab
npm init -y
npm install --save-dev jscodeshift
npx jscodeshift --version
`,
      expected: 'версии: `jscodeshift: 17.x.y`, а ниже — babel, flow и recast.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды (`npx jscodeshift --version`):',
        rules: [
          { re: 'jscodeshift: \\d+\\.\\d+\\.\\d+', fail: 'Нет строки `jscodeshift: X.Y.Z`. Проверь, что `npm install` завершился без ошибок.' },
          { re: 'recast: \\d+\\.\\d+\\.\\d+', fail: 'Нет строки с версией recast — выведи полный текст `npx jscodeshift --version`.' },
        ],
        reject: [{ re: 'ERR!|command not found', fail: 'Установка не удалась — найди первую строку с `ERR!` выше.' }],
        sample: `
Wrote to /work/codemod-lab/package.json:

{
  "name": "codemod-lab",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "test": "echo \\"Error: no test specified\\" && exit 1"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "commonjs"
}



added 95 packages, and audited 96 packages in 790ms

7 packages are looking for funding
  run \`npm fund\` for details

found 0 vulnerabilities
jscodeshift: 17.4.0
 - babel: 7.29.7
 - babylon: 7.29.12
 - flow: 0.338.0
 - recast: 0.23.21
`,
      },
      hints: ['Версии у вас могут быть новее, это нормально: важен формат вывода.'],
    },
    {
      title: 'Проект из шести файлов',
      text: 'Создаём «приложение», которое мы будем мигрировать: страницы, компонент на TypeScript, API и файл со старым форматированием. Задача миграции: (1) в пакете `ui-kit` компонент `Btn` переименован в `Button`; (2) функция `fetchUser(id, opts)` заменена на `getUser({ id, opts })`. Ловушки уже заложены: **`Btn` есть и в других местах** (локальная переменная в `Profile.js`, свойство `theme.Btn`, ключ объекта), **в `odd-format.js` странное форматирование**, а `Card.tsx` написан на TypeScript. Сохраняем состояние в git, чтобы смотреть diff.',
      commands: `
printf 'node_modules\\n' > .gitignore
mkdir -p src/pages src/api src/legacy src/components
cat > src/pages/Home.js <<'EOF'
import { Btn, Icon } from 'ui-kit';
import { theme } from '../theme';
import { fetchUser } from '../api/users';

export function Home(id) {
  const user = fetchUser(id, { cache: true });
  const actions = { Btn, label: 'Войти' };
  return [Btn, Icon, user, actions, theme.Btn];
}
EOF
cat > src/pages/Profile.js <<'EOF'
import { Btn as PrimaryBtn } from 'ui-kit';
import { fetchUser } from '../api/users';

const Btn = 'локальная переменная, не из ui-kit';

export const Profile = (id, opts) => [PrimaryBtn, Btn, fetchUser(fetchUser(id), opts)];
EOF
cat > src/legacy/odd-format.js <<'EOF'
// Старый файл со своим стилем: codemod не должен его «причёсывать»
import {   Btn   } from "ui-kit"   // без точки с запятой
const   cfg = {  a : 1,
	b : 2 }   // здесь табуляция
function    legacy ( ) {  return   Btn  }
EOF
cat > src/components/Card.tsx <<'EOF'
import { Btn } from 'ui-kit';

interface Props { title: string }

export const Card = ({ title }: Props) => [title, Btn];
EOF
cat > src/api/users.js <<'EOF'
export function fetchUser(id, opts) { return get('/users/' + id, opts); }
export function getUser({ id, opts }) { return get('/users/' + id, opts); }
EOF
cat > src/other.js <<'EOF'
export const answer = 42;
EOF
git init -q
git add -A
git -c user.name=lab -c user.email=lab@example.com commit -qm "base"
find src -type f | sort
git log --oneline
`,
      expected: 'шесть файлов в `src/` и один коммит `base`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд (`find` и `git log`):',
        rules: [
          { re: 'src/pages/Home\\.js', fail: 'Нет `src/pages/Home.js` — файл не создался, проверь блок `cat > src/pages/Home.js`.' },
          { re: 'src/components/Card\\.tsx', fail: 'Нет `src/components/Card.tsx`.' },
          { re: 'src/legacy/odd-format\\.js', fail: 'Нет `src/legacy/odd-format.js`.' },
          { re: '[0-9a-f]{7} base', fail: 'Нет коммита `base`: проверь `git init` и `git commit`.' },
        ],
        sample: `
src/api/users.js
src/components/Card.tsx
src/legacy/odd-format.js
src/other.js
src/pages/Home.js
src/pages/Profile.js
1d79df5 base
`,
      },
      hints: ['Если `git commit` ругается на имя и почту, они уже заданы в команде через `-c user.name=… -c user.email=…`. Проверь, что строка не разорвалась.'],
    },
    {
      title: 'Наивная замена и чем она плоха',
      text: 'Самый короткий codemod: найти каждое имя `Btn` и переименовать в `Button`. `-d` (`--dry`) — «сухой прогон», файлы не записываются, `-p` (`--print`) печатает результат. Сравните вывод с исходным файлом `Home.js`: в нём были `{ Btn, label }` и `theme.Btn`.',
      file: {
        path: 'naive-rename.js',
        code: `// Наивно: переименовать каждое имя Btn в Button. Так делать НЕ надо.
module.exports = function transform(file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);
  root.find(j.Identifier, { name: 'Btn' }).forEach((path) => {
    path.node.name = 'Button';
  });
  return root.toSource();
};
`,
      },
      commands: `
npx jscodeshift -t naive-rename.js src/pages/Home.js --dry --print 2>&1 | grep -v "^    at "
`,
      expected: 'в выведенном файле `theme.Button` (было `theme.Btn`) и `{ Button, label: … }` вместо `{ Btn, label: … }`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: 'theme\\.Button', fail: 'Не вижу `theme.Button` — запусти команду именно на `src/pages/Home.js`, с `--dry --print`.' },
          { re: '\\{ Button, label', fail: 'Не вижу `{ Button, label` — выведи весь результат команды.' },
        ],
        sample: `
Processing 1 files... 
Spawning 1 workers...
Running in dry mode, no files will be written! 
Sending 1 files to free worker...
import { Button, Icon } from 'ui-kit';
import { theme } from '../theme';
import { fetchUser } from '../api/users';

export function Home(id) {
  const user = fetchUser(id, { cache: true });
  const actions = { Button, label: 'Войти' };
  return [Button, Icon, user, actions, theme.Button];
}

All done. 
Results: 
0 errors
0 unmodified
0 skipped
1 ok
Time elapsed: 0.161seconds 
`,
      },
      hints: ['`2>&1 | grep -v "^    at "` только убирает длинные строки стека ошибок; на этом шаге ошибок нет.'],
    },
    {
      title: 'Что сломал наивный вариант',
      text: 'Посмотрите на результат прошлого шага внимательно. Это не «два косметических дефекта»: **`theme.Button`** — свойство объекта `theme` у него другое имя (`Btn`), и код, который его читает, теперь получит `undefined`; а в **`{ Button, label }`** сокращённая запись поменяла ключ объекта: был `actions.Btn`, стал `actions.Button`. Оба дефекта молчат при запуске, ломается только поведение. Ответьте, почему ошибки не заметил ни парсер, ни `git diff`.',
      check: {
        type: 'question',
        question: 'Почему наивный codemod "переименовал лишнее"?',
        options: [
          { text: 'Он искал по имени, а не по смыслу: `Identifier` с именем `Btn` — это и переменная, и свойство после точки, и ключ объекта. Различить их можно только по родителю узла', correct: true, explain: 'Именно так. Для дерева `Btn` в `theme.Btn` — такой же `Identifier`, как и `Btn` в `const a = Btn`. Поэтому в `rename-import.js` на следующем шаге каждое найденное имя проверяется по `path.parent`.' },
          { text: 'jscodeshift работает с текстом, как поиск-замена, и просто не умеет различать слова', explain: 'Нет: jscodeshift разбирает файл в дерево и видит типы узлов. Ошибку внёс сам codemod — он не проверил, что за узел перед ним.' },
          { text: 'Флаг --dry (сухой прогон) выводит не то, что будет записано', explain: 'Сухой прогон выполняет тот же код и печатает тот же результат, что и настоящий запуск, просто без записи на диск.' },
        ],
      },
    },
    {
      title: 'TypeScript: парсер по умолчанию не справится',
      text: 'Jscodeshift по умолчанию разбирает файлы парсером `babel`, который понимает современный JavaScript и JSX, но не TypeScript. В `Card.tsx` есть `interface`. Запустим на нём тот же наивный codemod.',
      commands: `
npx jscodeshift -t naive-rename.js src/components/Card.tsx --dry 2>&1 | grep -E "ERR|^[0-9]+ (errors|ok)"
`,
      expected: 'строка `ERR src/components/Card.tsx Transformation error` с текстом про `interface` и `1 errors`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: 'ERR src/components/Card\\.tsx', fail: 'Нет строки `ERR src/components/Card.tsx` — файл разобрался? Проверь содержимое `Card.tsx` (там должен быть `interface Props`).' },
          { re: "reserved word 'interface'", fail: 'Нет сообщения про `interface` — ошибка другая? Вставь вывод целиком.' },
        ],
        sample: `
 ERR src/components/Card.tsx Transformation error (Unexpected reserved word 'interface'. (3:0))
1 errors
0 ok
`,
      },
      hints: ['Лечится в одну строку в самом codemod: `module.exports.parser = \'tsx\'` — это на следующем шаге.'],
    },
    {
      title: 'Аккуратный codemod: сначала сухой прогон',
      text: 'Теперь настоящий codemod. Он отличает ссылки на переменную от свойств и ключей (по `parent`), не трогает импорт `Btn as X` из другого пакета, обрабатывает алиас (`Btn as PrimaryBtn`) и сокращённую запись `{ Btn }` и объявляет парсер `tsx` (понимает и JS, и TypeScript). Параметры передаются из командной строки: всё, что вы напишете как `--имя=значение`, попадёт в третий аргумент `options`. Сначала два сухих прогона: по всем файлам, а потом без папки `legacy` (флаг `--ignore-pattern` — так выкатывают «по частям»).',
      file: {
        path: 'rename-import.js',
        code: `// import { Btn } from 'ui-kit' → import { Button } from 'ui-kit' и все использования.
// Параметры: --source=ui-kit --from=Btn --to=Button
module.exports = function transform(file, api, options) {
  const j = api.jscodeshift;
  const { source, from, to } = options;
  const root = j(file.source);

  const specs = root
    .find(j.ImportDeclaration, { source: { value: source } })
    .find(j.ImportSpecifier, { imported: { name: from } });
  if (specs.size() === 0) return undefined; // файл не затронут — не трогаем

  // import { Btn as B } — меняем только то, что импортируем; локальное имя B и его использования остаются
  specs.filter((p) => p.node.local.name !== from).forEach((p) => {
    p.node.imported.name = to;
  });

  // import { Btn } — меняем импорт и все использования этого имени
  const plain = specs.filter((p) => p.node.local.name === from);
  if (plain.size() === 0) return root.toSource();
  plain.forEach((p) => {
    p.node.imported.name = to;
    p.node.local.name = to;
  });

  root
    .find(j.Identifier, { name: from })
    .filter((p) => {
      const parent = p.parent.node;
      if (parent.type.startsWith('Import')) return false; // чужие импорты: import { Btn as X } from 'other'
      if (parent.type === 'MemberExpression' && parent.property === p.node && !parent.computed) return false; // obj.Btn
      if (parent.type === 'ObjectProperty' && parent.key === p.node && !parent.computed) return false; // { Btn: 1 }
      if (parent.type === 'ObjectProperty' && parent.shorthand && parent.value === p.node) return false; // { Btn } — ниже
      return true;
    })
    .forEach((p) => {
      p.node.name = to;
    });

  // { Btn } → { Btn: Button }: ключ остаётся прежним, значение — новое имя
  root
    .find(j.ObjectProperty, { shorthand: true, value: { name: from } })
    .filter((p) => p.parent.node.type === 'ObjectExpression')
    .forEach((p) => {
      p.replace(j.objectProperty(j.identifier(from), j.identifier(to)));
    });

  return root.toSource();
};

module.exports.parser = 'tsx'; // понимает и JS, и TypeScript
`,
      },
      commands: `
npx jscodeshift -t rename-import.js src --source=ui-kit --from=Btn --to=Button --dry 2>&1 | grep -E "^Processing|ERR|^[0-9]+ (errors|unmodified|skipped|ok)"
npx jscodeshift -t rename-import.js src --ignore-pattern='**/legacy/**' --source=ui-kit --from=Btn --to=Button --dry 2>&1 | grep -E "^Processing|ERR|^[0-9]+ (errors|unmodified|skipped|ok)"
`,
      expected: 'первый прогон: 6 файлов, `4 ok`, `2 skipped`; второй: 5 файлов, `3 ok`, `2 skipped`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'Processing 6 files', fail: 'Нет `Processing 6 files` — в первом прогоне должны обрабатываться все шесть файлов проекта.' },
          { re: '4 ok', fail: 'Нет `4 ok`: должны изменяться `Home.js`, `Profile.js`, `odd-format.js` и `Card.tsx`.' },
          { re: 'Processing 5 files', fail: 'Нет `Processing 5 files` — второй прогон с `--ignore-pattern` должен пропустить папку `legacy`.' },
          { re: '3 ok', fail: 'Нет `3 ok` во втором прогоне.' },
        ],
        reject: [{ re: 'ERR ', fail: 'Есть файл с ошибкой — прочитай строку `ERR` и сверь файл `rename-import.js` с образцом (особенно последнюю строку про парсер).' }],
        sample: `
Processing 6 files... 
0 errors
0 unmodified
2 skipped
4 ok
Processing 5 files... 
0 errors
0 unmodified
2 skipped
3 ok
`,
      },
      hints: [
        '`skipped` — файлы, где `transform` вернул `undefined` (ничего не делаем); `unmodified` — файлы, где вернулся тот же текст.',
        'Кавычки в `--ignore-pattern=\'**/legacy/**\'` нужны, чтобы оболочка не раскрыла звёздочки сама.',
      ],
    },
    {
      title: 'Настоящий запуск и diff',
      text: 'Запускаем без `--dry`: файлы записываются. `git diff` покажет построчно, что изменилось. Смотрите три вещи: (1) `theme.Btn` и `{ Btn: 1 }`/`obj.Btn` остались; (2) `{ Btn, label }` стал `{ Btn: Button, label }`; (3) в `odd-format.js` изменились **только** строки с `Btn`, остальное (пробелы, табуляция, комментарии, кавычки) осталось. Это «сохранение форматирования» recast. Но посмотрите на строку с `return`: recast **перепечатал оператор целиком** — добавил `;` и схлопнул пробелы. Нетронутые узлы он копирует из исходника, а изменённый узел и его ближайшего «печатаемого» родителя собирает заново.',
      commands: `
npx jscodeshift -t rename-import.js src --source=ui-kit --from=Btn --to=Button 2>&1 | grep -E "ERR|^[0-9]+ (errors|unmodified|skipped|ok)"
git diff --stat | cat
git diff -U0 --no-color src | grep -E "^[-+][^-+]"
`,
      expected: 'четыре изменённых файла и список строк `-`/`+`; `theme.Btn` в списке не меняется.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх команд:',
        rules: [
          { re: '4 ok', fail: 'Нет `4 ok` — должны измениться четыре файла.' },
          { re: 'Btn: Button', fail: 'Нет `Btn: Button` — сокращённая запись `{ Btn }` должна стать `{ Btn: Button }`.' },
          { re: 'Button as PrimaryBtn', fail: 'Нет `Button as PrimaryBtn` — в `Profile.js` при алиасе должно измениться только импортируемое имя.' },
          { re: 'import \\{   Button   \\} from "ui-kit"', fail: 'Нет `import {   Button   } from "ui-kit"` с тремя пробелами и двойными кавычками — форматирование нетронутой строки должно сохраняться.' },
        ],
        reject: [{ re: 'theme\\.Button', fail: 'Есть `theme.Button`: свойство после точки менять нельзя. Сверь фильтр в `rename-import.js` со строкой про `MemberExpression`.' }],
        sample: `
0 errors
0 unmodified
2 skipped
4 ok
 src/components/Card.tsx  | 4 ++--
 src/legacy/odd-format.js | 4 ++--
 src/pages/Home.js        | 6 +++---
 src/pages/Profile.js     | 2 +-
 4 files changed, 8 insertions(+), 8 deletions(-)
-import { Btn } from 'ui-kit';
+import { Button } from 'ui-kit';
-export const Card = ({ title }: Props) => [title, Btn];
+export const Card = ({ title }: Props) => [title, Button];
-import {   Btn   } from "ui-kit"   // без точки с запятой
+import {   Button   } from "ui-kit"   // без точки с запятой
-function    legacy ( ) {  return   Btn  }
+function    legacy ( ) {  return Button;  }
-import { Btn, Icon } from 'ui-kit';
+import { Button, Icon } from 'ui-kit';
-  const actions = { Btn, label: 'Войти' };
-  return [Btn, Icon, user, actions, theme.Btn];
+  const actions = { Btn: Button, label: 'Войти' };
+  return [Button, Icon, user, actions, theme.Btn];
-import { Btn as PrimaryBtn } from 'ui-kit';
+import { Button as PrimaryBtn } from 'ui-kit';
`,
      },
    },
    {
      title: 'Идемпотентность: второй запуск',
      text: 'Codemod **идемпотентный**, если повторный запуск на уже изменённом коде ничего не меняет. Это главный способ убедиться, что вы не размножаете правки: запускаем ту же команду ещё раз. Все шесть файлов должны уйти в `skipped` (в них уже нет `Btn` из `ui-kit`), а `git status` — остаться таким же. Затем фиксируем результат коммитом.',
      commands: `
npx jscodeshift -t rename-import.js src --source=ui-kit --from=Btn --to=Button 2>&1 | grep -E "ERR|^[0-9]+ (errors|unmodified|skipped|ok)"
git status --short
git add src
git -c user.name=lab -c user.email=lab@example.com commit -qm "ui-kit: Btn to Button"
`,
      expected: '`0 ok`, `6 skipped`; в `git status` те же четыре файла со статусом `M`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод первых двух команд:',
        rules: [
          { re: '0 ok', fail: 'Не `0 ok`: второй запуск что-то поменял, codemod не идемпотентен.' },
          { re: '6 skipped', fail: 'Нет `6 skipped`: все шесть файлов должны быть пропущены.' },
        ],
        sample: `
0 errors
0 unmodified
6 skipped
0 ok
 M src/components/Card.tsx
 M src/legacy/odd-format.js
 M src/pages/Home.js
 M src/pages/Profile.js
?? naive-rename.js
?? rename-import.js
`,
      },
    },
    {
      title: 'Миграция вызовов: два запуска вместо одного',
      text: 'Второй codemod заменяет `fetchUser(id, opts)` на `getUser({ id, opts })`. В `Profile.js` специально есть вложенный вызов `fetchUser(fetchUser(id), opts)`. Запустим тот же codemod три раза подряд и посмотрим, сколько файлов изменилось в каждом запуске. **Обратите внимание на форму результата:** новый объект `{ id, opts }` recast печатает **по-своему** — в несколько строк, потому что у него свой стиль печати для узлов, которых не было в исходнике. Поэтому после codemod обычно запускают Prettier (следующий шаг).',
      file: {
        path: 'replace-calls.js',
        code: `// fetchUser(id, opts) → getUser({ id, opts })
// Параметры: --callee=fetchUser --to=getUser --keys=id,opts
module.exports = function transform(file, api, options) {
  const j = api.jscodeshift;
  const keys = options.keys.split(',');
  const root = j(file.source);

  const calls = root
    .find(j.CallExpression, { callee: { name: options.callee } })
    .filter((p) => p.node.arguments.length <= keys.length)
    .filter((p) => p.node.arguments.every((a) => a.type !== 'SpreadElement'));
  if (calls.size() === 0) return undefined;

  calls.replaceWith((p) => {
    const props = p.node.arguments.map((arg, i) => {
      const prop = j.objectProperty(j.identifier(keys[i]), arg);
      prop.shorthand = arg.type === 'Identifier' && arg.name === keys[i]; // fetchUser(id) → { id }
      return prop;
    });
    return j.callExpression(j.identifier(options.to), [j.objectExpression(props)]);
  });

  return root.toSource();
};

module.exports.parser = 'tsx';
`,
      },
      commands: `
for i in 1 2 3; do
  echo "запуск $i"
  npx jscodeshift -t replace-calls.js src --callee=fetchUser --to=getUser --keys=id,opts 2>&1 | grep -E "ERR|^[0-9]+ ok"
done
git diff -U0 --no-color src | grep -E "^[-+][^-+]"
`,
      expected: 'запуск 1: `2 ok` (`Home.js`, `Profile.js`); запуск 2: `1 ok` (`Profile.js` — внутренний вызов); запуск 3: `0 ok`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'запуск 1[\\s\\S]*?2 ok', fail: 'Первый запуск должен изменить два файла (`2 ok`): `Home.js` и `Profile.js`.' },
          { re: 'запуск 2[\\s\\S]*?1 ok', fail: 'Второй запуск должен изменить один файл (`1 ok`): внутренний вызов `fetchUser(id)` в `Profile.js`.' },
          { re: 'запуск 3[\\s\\S]*?0 ok', fail: 'Третий запуск должен ничего не изменить (`0 ok`).' },
          { re: 'getUser\\(\\{', fail: 'Нет `getUser({` в diff — вызовы не заменились.' },
        ],
        reject: [{ re: 'ERR ', fail: 'Есть файл с ошибкой — прочитай строку `ERR` и сверь `replace-calls.js` с образцом.' }],
        sample: `
запуск 1
2 ok
запуск 2
1 ok
запуск 3
0 ok
-  const user = fetchUser(id, { cache: true });
+  const user = getUser({
+    id,
+    opts: { cache: true }
+  });
-export const Profile = (id, opts) => [PrimaryBtn, Btn, fetchUser(fetchUser(id), opts)];
+export const Profile = (id, opts) => [PrimaryBtn, Btn, getUser({
+  id: getUser({
+    id
+  }),
+  opts
+})];
`,
      },
      hints: [
        'Почему вложенный вызов не заменился сразу: `find` собрал оба вызова до замены, внешний заменили на новый узел, а у старого внутреннего уже нет места в дереве — второй запуск находит его заново. Так же устроен раннер из урока: пересекающиеся правки откладываются до следующего прохода.',
        'Если в последнем запуске вместо `0 ok` вы видите `1 ok`, запустите ещё раз: каждый уровень вложенности требует одного запуска.',
      ],
    },
    {
      title: 'Prettier после codemod — отдельным коммитом',
      text: 'Codemod меняет смысл, форматирование — не его дело. Новые узлы, которые напечатал recast (многострочный `getUser({ … })`, запятые, перенос), выглядят не так, как в остальном проекте. Принято запускать форматтер **отдельным шагом** (и отдельным коммитом), чтобы в diff миграции была только миграция. Ставим Prettier и прогоняем два файла со сгенерированным кодом. Флаг `--single-quote` нужен потому, что в этом проекте кавычки одинарные, а Prettier по умолчанию двойные: без флага в diff попал бы каждый импорт и каждая строка (мы проверили) — шум, который и прячут отдельным коммитом. Обратите внимание: объект `getUser({ id, opts })` Prettier **не** собирает обратно в одну строку — он оставляет объект раскрытым, если после `{` в исходнике стоял перевод строки.',
      commands: `
git -c user.name=lab -c user.email=lab@example.com commit -qam "fetchUser to getUser"
npm install --save-dev prettier
npx prettier --version
npx prettier --write --single-quote src/pages/Home.js src/pages/Profile.js | sed -E 's/ [0-9]+ms.*//'
git diff -U0 --no-color src | grep -E "^[-+][^-+]"
`,
      expected: 'версия Prettier, два файла в списке и короткий diff: запятые в конце, переформатированный массив в `Profile.js`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: '^\\d+\\.\\d+\\.\\d+', fail: 'Нет строки с версией Prettier.' },
          { re: 'src/pages/Home\\.js', fail: 'В выводе Prettier нет `src/pages/Home.js`.' },
          { re: 'opts: \\{ cache: true \\},', fail: 'Нет строки `opts: { cache: true },` — Prettier должен был дописать запятую после последнего свойства.' },
        ],
        sample: `

added 1 package, and audited 97 packages in 564ms

8 packages are looking for funding
  run \`npm fund\` for details

found 0 vulnerabilities
3.9.10
src/pages/Home.js
src/pages/Profile.js
-    opts: { cache: true }
+    opts: { cache: true },
-export const Profile = (id, opts) => [PrimaryBtn, Btn, getUser({
-  id: getUser({
-    id
+export const Profile = (id, opts) => [
+  PrimaryBtn,
+  Btn,
+  getUser({
+    id: getUser({
+      id,
+    }),
+    opts,
-  opts
-})];
+];
`,
      },
      hints: ['Если в diff попали все импорты со сменой кавычек, значит, флаг `--single-quote` не передался. Проверьте строку с `prettier --write`.'],
    },
    {
      title: 'Ловушка: codemod, который не идемпотентен',
      text: 'В квизе перед лабой был вопрос про этот случай. Проверим на настоящем jscodeshift: codemod ищет **любое** имя `fetchUser` и превращает его в `api.fetchUser`. После первого запуска слово `fetchUser` в файле осталось — теперь после точки. Запускаем три раза на отдельном файле.',
      file: {
        path: 'bad-prefix.js',
        code: `// Ошибка: превращает КАЖДОЕ имя fetchUser в api.fetchUser — в том числе то, что уже стоит после api.
module.exports = function transform(file, api) {
  const j = api.jscodeshift;
  const root = j(file.source);
  root.find(j.Identifier, { name: 'fetchUser' }).replaceWith(
    j.memberExpression(j.identifier('api'), j.identifier('fetchUser'))
  );
  return root.toSource();
};
`,
      },
      commands: `
echo "const user = fetchUser(1);" > scratch.js
for i in 1 2 3; do
  npx jscodeshift -t bad-prefix.js scratch.js 2>&1 | grep -E "ERR|^[0-9]+ ok"
  cat scratch.js
done
`,
      expected: 'три раза `1 ok`, а в файле: `api.fetchUser(1)`, затем `api.api.fetchUser(1)`, затем `api.api.api.fetchUser(1)`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'api\\.fetchUser\\(1\\)', fail: 'Не вижу `api.fetchUser(1)` после первого запуска.' },
          { re: 'api\\.api\\.fetchUser\\(1\\)', fail: 'Не вижу `api.api.fetchUser(1)`: после второго запуска имя должно оборачиваться ещё раз.' },
          { re: 'api\\.api\\.api\\.fetchUser\\(1\\)', fail: 'Не вижу `api.api.api.fetchUser(1)` после третьего запуска.' },
        ],
        sample: `
1 ok
const user = api.fetchUser(1);
1 ok
const user = api.api.fetchUser(1);
1 ok
const user = api.api.api.fetchUser(1);
`,
      },
      hints: ['Исправление: ограничить поиск `CallExpression` с `callee`-`Identifier` или пропускать `Identifier`, у которого родитель — `MemberExpression` и он стоит в поле `property`. Тогда уже мигрированный код codemod не найдёт.'],
    },
  ],
  cleanup: `
cd ..
rm -rf codemod-lab
`,
});
