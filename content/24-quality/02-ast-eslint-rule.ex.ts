import { exercise, lab, quiz } from '../../src/data/types';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Деревья в тестах сняты настоящим парсером espree (тем, что внутри ESLint) скриптом и записаны вызовами N(...):
// N(тип, [начало, конец], [строка, колонка, строка конца, колонка конца], { остальные поля }).

const FX_N = String.raw`
const N = (type, range, loc, props) => ({ type, range, loc: { start: { line: loc[0], column: loc[1] }, end: { line: loc[2], column: loc[3] } }, ...props });
`;

const WALK_CODE = String.raw`
function walk(root, visit) {
  function go(node, parent) {
    visit(node, parent);
    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const value = node[key];
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item && typeof item === 'object' && typeof item.type === 'string') go(item, node);
      }
    }
  }
  go(root, null);
}
`;

const CALLEE_CODE = String.raw`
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

function findCalls(root, name) {
  const found = [];
  walk(root, (node) => {
    if (node.type === 'CallExpression' && calleeName(node.callee) === name) found.push(node);
  });
  return found;
}
`;

const ENGINE_HELPERS = String.raw`
// ---- ГОТОВО, менять не нужно ----
// normalizeRule('error') → [2]; normalizeRule(['warn', { allow: ['error'] }]) → [1, { allow: ['error'] }] (из урока 24/01)
function normalizeRule(value) {
  const entry = Array.isArray(value) ? value : [value];
  const levels = { off: 0, warn: 1, error: 2, 0: 0, 1: 1, 2: 2 };
  if (!Object.prototype.hasOwnProperty.call(levels, entry[0])) throw new Error('Invalid severity: ' + entry[0]);
  return [levels[entry[0]], ...entry.slice(1)];
}
// childNodes(node) → дети узла по порядку полей (то, что вы писали в walk): значения-узлы и узлы из массивов; 'parent' пропускается.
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
// interpolate('Вызов {{ name }}', { name: 'f' }) → 'Вызов f'. Пробелы в скобках допустимы; неизвестное имя остаётся как есть.
function interpolate(text, data) {
  if (!data) return text;
  return text.replace(/\{\{([^{}]+)\}\}/g, (whole, term) => (term.trim() in data ? data[term.trim()] : whole));
}
// makeFixer() → объект fixer, который ESLint передаёт в fix(fixer). Каждый метод возвращает правку { range: [от, до], text }.
function makeFixer() {
  const insertAt = (index, text) => ({ range: [index, index], text });
  return {
    insertTextBefore: (node, text) => insertAt(node.range[0], text),
    insertTextAfter: (node, text) => insertAt(node.range[1], text),
    insertTextBeforeRange: (range, text) => insertAt(range[0], text),
    insertTextAfterRange: (range, text) => insertAt(range[1], text),
    replaceText: (node, text) => ({ range: node.range, text }),
    replaceTextRange: (range, text) => ({ range, text }),
    remove: (node) => ({ range: node.range, text: '' }),
    removeRange: (range) => ({ range, text: '' }),
  };
}
// ---- конец готового ----
`;

const CREATE_LINTER_CODE = String.raw`
function createLinter(ruleDefinitions) {
  const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  return {
    verify(ast, text, config) {
      const messages = [];
      const listeners = [];

      for (const [ruleId, value] of Object.entries(config.rules || {})) {
        const [severity, ...options] = normalizeRule(value);
        if (severity === 0) continue;
        if (!hasOwn(ruleDefinitions, ruleId)) throw new Error("Definition for rule '" + ruleId + "' not found.");
        const rule = ruleDefinitions[ruleId];
        const meta = rule.meta || {};
        const context = {
          id: ruleId,
          options,
          sourceCode: {
            text,
            getText: (node) => (node ? text.slice(node.range[0], node.range[1]) : text),
          },
          report({ node, message, messageId, data, fix }) {
            let template;
            if (messageId !== undefined) {
              if (message !== undefined) throw new TypeError('context.report() called with a message and a messageId. Please only pass one.');
              if (!meta.messages || !hasOwn(meta.messages, messageId)) {
                throw new TypeError("context.report() called with a messageId of '" + messageId + "' which is not present in the 'messages' config");
              }
              template = meta.messages[messageId];
            } else if (message) {
              template = message;
            } else {
              throw new TypeError('Missing message property in report() call; add a message that describes the linting problem.');
            }
            const problem = {
              ruleId,
              severity,
              message: interpolate(template, data),
              line: node.loc.start.line,
              column: node.loc.start.column + 1,
              endLine: node.loc.end.line,
              endColumn: node.loc.end.column + 1,
            };
            if (messageId !== undefined) problem.messageId = messageId;
            const edit = fix ? fix(makeFixer()) : null;
            if (edit) {
              if (!meta.fixable) throw new Error('Fixable rules must set the meta.fixable property to "code" or "whitespace".');
              problem.fix = edit;
            }
            messages.push(problem);
          },
        };
        listeners.push(rule.create(context));
      }

      const queue = [];
      (function visit(node, parent) {
        node.parent = parent;
        queue.push([node, true]);
        for (const child of childNodes(node)) visit(child, node);
        queue.push([node, false]);
      })(ast, null);

      for (const [node, entering] of queue) {
        const key = entering ? node.type : node.type + ':exit';
        for (const listener of listeners) {
          if (hasOwn(listener, key)) listener[key](node);
        }
      }

      return messages.sort((a, b) => a.line - b.line || a.column - b.column);
    },
  };
}
`;

const APPLY_FIXES_CODE = String.raw`
function applyFixes(text, messages) {
  const remaining = [];
  const fixes = [];
  for (const message of messages) (message.fix ? fixes : remaining).push(message);
  if (fixes.length === 0) return { fixed: false, output: text, messages };

  fixes.sort((a, b) => a.fix.range[0] - b.fix.range[0] || a.fix.range[1] - b.fix.range[1]);
  let output = '';
  let lastPos = -Infinity;
  let fixed = false;
  for (const message of fixes) {
    const [start, end] = message.fix.range;
    if (lastPos >= start || start > end) {
      remaining.push(message);
      continue;
    }
    output += text.slice(Math.max(0, lastPos), Math.max(0, start)) + message.fix.text;
    lastPos = end;
    fixed = true;
  }
  output += text.slice(Math.max(0, lastPos));
  remaining.sort((a, b) => a.line - b.line || a.column - b.column);
  return { fixed, output, messages: remaining };
}
`;

// Тестовый помощник: прогнать одно правило через мини-линтер из задачи createLinter.
const LINT_HELPER = String.raw`
function lint(rule, ast, text, entry = 'error') {
  return createLinter({ r: rule }).verify(ast, text, { rules: { r: entry } });
}
const where = (m) => m.line + ':' + m.column + ' ' + m.message;
`;

// ---------------------------------------------------------------------------
// Деревья, снятые настоящим парсером (скрипт: gen в scratchpad)
// ---------------------------------------------------------------------------

const FX_CONSOLE = String.raw`const SRC_CONSOLE = "console.log(1);";
const ast_CONSOLE = () => N("Program",[0,15],[1,0,1,15],{body:[N("ExpressionStatement",[0,15],[1,0,1,15],{expression:N("CallExpression",[0,14],[1,0,1,14],{callee:N("MemberExpression",[0,11],[1,0,1,11],{object:N("Identifier",[0,7],[1,0,1,7],{name:"console"}),property:N("Identifier",[8,11],[1,8,1,11],{name:"log"}),computed:false,optional:false}),arguments:[N("Literal",[12,13],[1,12,1,13],{value:1,raw:"1"})],optional:false})})],sourceType:"module"});`;

const FX_DECL = String.raw`const SRC_DECL = "const a = f(b, 2);";
const ast_DECL = () => N("Program",[0,18],[1,0,1,18],{body:[N("VariableDeclaration",[0,18],[1,0,1,18],{declarations:[N("VariableDeclarator",[6,17],[1,6,1,17],{id:N("Identifier",[6,7],[1,6,1,7],{name:"a"}),init:N("CallExpression",[10,17],[1,10,1,17],{callee:N("Identifier",[10,11],[1,10,1,11],{name:"f"}),arguments:[N("Identifier",[12,13],[1,12,1,13],{name:"b"}),N("Literal",[15,16],[1,15,1,16],{value:2,raw:"2"})],optional:false})})],kind:"const"})],sourceType:"module"});`;

const FX_CALLS = String.raw`const SRC_CALLS = "console.log('a');\nconsole.warn('b');\nconst log = console.log;\nconsole['log']('c');\nlogger.console.log('d');\nconsole?.log('e');\nfetch('/api');\na.b.c();\nf()();\nconsole[name]('g');";
const ast_CALLS = () => N("Program",[0,177],[1,0,10,19],{body:[N("ExpressionStatement",[0,17],[1,0,1,17],{expression:N("CallExpression",[0,16],[1,0,1,16],{callee:N("MemberExpression",[0,11],[1,0,1,11],{object:N("Identifier",[0,7],[1,0,1,7],{name:"console"}),property:N("Identifier",[8,11],[1,8,1,11],{name:"log"}),computed:false,optional:false}),arguments:[N("Literal",[12,15],[1,12,1,15],{value:"a",raw:"'a'"})],optional:false})}),N("ExpressionStatement",[18,36],[2,0,2,18],{expression:N("CallExpression",[18,35],[2,0,2,17],{callee:N("MemberExpression",[18,30],[2,0,2,12],{object:N("Identifier",[18,25],[2,0,2,7],{name:"console"}),property:N("Identifier",[26,30],[2,8,2,12],{name:"warn"}),computed:false,optional:false}),arguments:[N("Literal",[31,34],[2,13,2,16],{value:"b",raw:"'b'"})],optional:false})}),N("VariableDeclaration",[37,61],[3,0,3,24],{declarations:[N("VariableDeclarator",[43,60],[3,6,3,23],{id:N("Identifier",[43,46],[3,6,3,9],{name:"log"}),init:N("MemberExpression",[49,60],[3,12,3,23],{object:N("Identifier",[49,56],[3,12,3,19],{name:"console"}),property:N("Identifier",[57,60],[3,20,3,23],{name:"log"}),computed:false,optional:false})})],kind:"const"}),N("ExpressionStatement",[62,82],[4,0,4,20],{expression:N("CallExpression",[62,81],[4,0,4,19],{callee:N("MemberExpression",[62,76],[4,0,4,14],{object:N("Identifier",[62,69],[4,0,4,7],{name:"console"}),property:N("Literal",[70,75],[4,8,4,13],{value:"log",raw:"'log'"}),computed:true,optional:false}),arguments:[N("Literal",[77,80],[4,15,4,18],{value:"c",raw:"'c'"})],optional:false})}),N("ExpressionStatement",[83,107],[5,0,5,24],{expression:N("CallExpression",[83,106],[5,0,5,23],{callee:N("MemberExpression",[83,101],[5,0,5,18],{object:N("MemberExpression",[83,97],[5,0,5,14],{object:N("Identifier",[83,89],[5,0,5,6],{name:"logger"}),property:N("Identifier",[90,97],[5,7,5,14],{name:"console"}),computed:false,optional:false}),property:N("Identifier",[98,101],[5,15,5,18],{name:"log"}),computed:false,optional:false}),arguments:[N("Literal",[102,105],[5,19,5,22],{value:"d",raw:"'d'"})],optional:false})}),N("ExpressionStatement",[108,126],[6,0,6,18],{expression:N("ChainExpression",[108,125],[6,0,6,17],{expression:N("CallExpression",[108,125],[6,0,6,17],{callee:N("MemberExpression",[108,120],[6,0,6,12],{object:N("Identifier",[108,115],[6,0,6,7],{name:"console"}),property:N("Identifier",[117,120],[6,9,6,12],{name:"log"}),computed:false,optional:true}),arguments:[N("Literal",[121,124],[6,13,6,16],{value:"e",raw:"'e'"})],optional:false})})}),N("ExpressionStatement",[127,141],[7,0,7,14],{expression:N("CallExpression",[127,140],[7,0,7,13],{callee:N("Identifier",[127,132],[7,0,7,5],{name:"fetch"}),arguments:[N("Literal",[133,139],[7,6,7,12],{value:"/api",raw:"'/api'"})],optional:false})}),N("ExpressionStatement",[142,150],[8,0,8,8],{expression:N("CallExpression",[142,149],[8,0,8,7],{callee:N("MemberExpression",[142,147],[8,0,8,5],{object:N("MemberExpression",[142,145],[8,0,8,3],{object:N("Identifier",[142,143],[8,0,8,1],{name:"a"}),property:N("Identifier",[144,145],[8,2,8,3],{name:"b"}),computed:false,optional:false}),property:N("Identifier",[146,147],[8,4,8,5],{name:"c"}),computed:false,optional:false}),arguments:[],optional:false})}),N("ExpressionStatement",[151,157],[9,0,9,6],{expression:N("CallExpression",[151,156],[9,0,9,5],{callee:N("CallExpression",[151,154],[9,0,9,3],{callee:N("Identifier",[151,152],[9,0,9,1],{name:"f"}),arguments:[],optional:false}),arguments:[],optional:false})}),N("ExpressionStatement",[158,177],[10,0,10,19],{expression:N("CallExpression",[158,176],[10,0,10,18],{callee:N("MemberExpression",[158,171],[10,0,10,13],{object:N("Identifier",[158,165],[10,0,10,7],{name:"console"}),property:N("Identifier",[166,170],[10,8,10,12],{name:"name"}),computed:true,optional:false}),arguments:[N("Literal",[172,175],[10,14,10,17],{value:"g",raw:"'g'"})],optional:false})})],sourceType:"module"});`;

const FX_NEST = String.raw`const SRC_NEST = "a(b(1));\nconsole.log(a);";
const ast_NEST = () => N("Program",[0,24],[1,0,2,15],{body:[N("ExpressionStatement",[0,8],[1,0,1,8],{expression:N("CallExpression",[0,7],[1,0,1,7],{callee:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),arguments:[N("CallExpression",[2,6],[1,2,1,6],{callee:N("Identifier",[2,3],[1,2,1,3],{name:"b"}),arguments:[N("Literal",[4,5],[1,4,1,5],{value:1,raw:"1"})],optional:false})],optional:false})}),N("ExpressionStatement",[9,24],[2,0,2,15],{expression:N("CallExpression",[9,23],[2,0,2,14],{callee:N("MemberExpression",[9,20],[2,0,2,11],{object:N("Identifier",[9,16],[2,0,2,7],{name:"console"}),property:N("Identifier",[17,20],[2,8,2,11],{name:"log"}),computed:false,optional:false}),arguments:[N("Identifier",[21,22],[2,12,2,13],{name:"a"})],optional:false})})],sourceType:"module"});`;

const FX_CONSOLE_RULE = String.raw`const SRC_CONSOLE_RULE = "console.log(1);\nconsole.warn(2);\nconst f = console.error;\nconsole['info'](3);\nlogger.console.log(4);\nconsole;";
const ast_CONSOLE_RULE = () => N("Program",[0,109],[1,0,6,8],{body:[N("ExpressionStatement",[0,15],[1,0,1,15],{expression:N("CallExpression",[0,14],[1,0,1,14],{callee:N("MemberExpression",[0,11],[1,0,1,11],{object:N("Identifier",[0,7],[1,0,1,7],{name:"console"}),property:N("Identifier",[8,11],[1,8,1,11],{name:"log"}),computed:false,optional:false}),arguments:[N("Literal",[12,13],[1,12,1,13],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[16,32],[2,0,2,16],{expression:N("CallExpression",[16,31],[2,0,2,15],{callee:N("MemberExpression",[16,28],[2,0,2,12],{object:N("Identifier",[16,23],[2,0,2,7],{name:"console"}),property:N("Identifier",[24,28],[2,8,2,12],{name:"warn"}),computed:false,optional:false}),arguments:[N("Literal",[29,30],[2,13,2,14],{value:2,raw:"2"})],optional:false})}),N("VariableDeclaration",[33,57],[3,0,3,24],{declarations:[N("VariableDeclarator",[39,56],[3,6,3,23],{id:N("Identifier",[39,40],[3,6,3,7],{name:"f"}),init:N("MemberExpression",[43,56],[3,10,3,23],{object:N("Identifier",[43,50],[3,10,3,17],{name:"console"}),property:N("Identifier",[51,56],[3,18,3,23],{name:"error"}),computed:false,optional:false})})],kind:"const"}),N("ExpressionStatement",[58,77],[4,0,4,19],{expression:N("CallExpression",[58,76],[4,0,4,18],{callee:N("MemberExpression",[58,73],[4,0,4,15],{object:N("Identifier",[58,65],[4,0,4,7],{name:"console"}),property:N("Literal",[66,72],[4,8,4,14],{value:"info",raw:"'info'"}),computed:true,optional:false}),arguments:[N("Literal",[74,75],[4,16,4,17],{value:3,raw:"3"})],optional:false})}),N("ExpressionStatement",[78,100],[5,0,5,22],{expression:N("CallExpression",[78,99],[5,0,5,21],{callee:N("MemberExpression",[78,96],[5,0,5,18],{object:N("MemberExpression",[78,92],[5,0,5,14],{object:N("Identifier",[78,84],[5,0,5,6],{name:"logger"}),property:N("Identifier",[85,92],[5,7,5,14],{name:"console"}),computed:false,optional:false}),property:N("Identifier",[93,96],[5,15,5,18],{name:"log"}),computed:false,optional:false}),arguments:[N("Literal",[97,98],[5,19,5,20],{value:4,raw:"4"})],optional:false})}),N("ExpressionStatement",[101,109],[6,0,6,8],{expression:N("Identifier",[101,108],[6,0,6,7],{name:"console"})})],sourceType:"module"});`;

const FX_DOT = String.raw`const SRC_DOT = "a['b'];\nx['y-z'];\nc[d];\ne?.['f'];\ng['h']['i'];\nconsole['log'](1);\nk[0];";
const ast_DOT = () => N("Program",[0,71],[1,0,7,5],{body:[N("ExpressionStatement",[0,7],[1,0,1,7],{expression:N("MemberExpression",[0,6],[1,0,1,6],{object:N("Identifier",[0,1],[1,0,1,1],{name:"a"}),property:N("Literal",[2,5],[1,2,1,5],{value:"b",raw:"'b'"}),computed:true,optional:false})}),N("ExpressionStatement",[8,17],[2,0,2,9],{expression:N("MemberExpression",[8,16],[2,0,2,8],{object:N("Identifier",[8,9],[2,0,2,1],{name:"x"}),property:N("Literal",[10,15],[2,2,2,7],{value:"y-z",raw:"'y-z'"}),computed:true,optional:false})}),N("ExpressionStatement",[18,23],[3,0,3,5],{expression:N("MemberExpression",[18,22],[3,0,3,4],{object:N("Identifier",[18,19],[3,0,3,1],{name:"c"}),property:N("Identifier",[20,21],[3,2,3,3],{name:"d"}),computed:true,optional:false})}),N("ExpressionStatement",[24,33],[4,0,4,9],{expression:N("ChainExpression",[24,32],[4,0,4,8],{expression:N("MemberExpression",[24,32],[4,0,4,8],{object:N("Identifier",[24,25],[4,0,4,1],{name:"e"}),property:N("Literal",[28,31],[4,4,4,7],{value:"f",raw:"'f'"}),computed:true,optional:true})})}),N("ExpressionStatement",[34,46],[5,0,5,12],{expression:N("MemberExpression",[34,45],[5,0,5,11],{object:N("MemberExpression",[34,40],[5,0,5,6],{object:N("Identifier",[34,35],[5,0,5,1],{name:"g"}),property:N("Literal",[36,39],[5,2,5,5],{value:"h",raw:"'h'"}),computed:true,optional:false}),property:N("Literal",[41,44],[5,7,5,10],{value:"i",raw:"'i'"}),computed:true,optional:false})}),N("ExpressionStatement",[47,65],[6,0,6,18],{expression:N("CallExpression",[47,64],[6,0,6,17],{callee:N("MemberExpression",[47,61],[6,0,6,14],{object:N("Identifier",[47,54],[6,0,6,7],{name:"console"}),property:N("Literal",[55,60],[6,8,6,13],{value:"log",raw:"'log'"}),computed:true,optional:false}),arguments:[N("Literal",[62,63],[6,15,6,16],{value:1,raw:"1"})],optional:false})}),N("ExpressionStatement",[66,71],[7,0,7,5],{expression:N("MemberExpression",[66,70],[7,0,7,4],{object:N("Identifier",[66,67],[7,0,7,1],{name:"k"}),property:N("Literal",[68,69],[7,2,7,3],{value:0,raw:"0"}),computed:true,optional:false})})],sourceType:"module"});`;

const FX_HOLES = String.raw`const SRC_HOLES = "let x;\nconst [, y] = z;";
const ast_HOLES = () => N("Program",[0,23],[1,0,2,16],{body:[N("VariableDeclaration",[0,6],[1,0,1,6],{declarations:[N("VariableDeclarator",[4,5],[1,4,1,5],{id:N("Identifier",[4,5],[1,4,1,5],{name:"x"}),init:null})],kind:"let"}),N("VariableDeclaration",[7,23],[2,0,2,16],{declarations:[N("VariableDeclarator",[13,22],[2,6,2,15],{id:N("ArrayPattern",[13,18],[2,6,2,11],{elements:[null,N("Identifier",[16,17],[2,9,2,10],{name:"y"})]}),init:N("Identifier",[21,22],[2,14,2,15],{name:"z"})})],kind:"const"})],sourceType:"module"});`;


// ---------------------------------------------------------------------------
// 1. walk (J)
// ---------------------------------------------------------------------------

export const walkExercise = exercise({
  id: 'quality-ast-walk',
  title: 'walk: обход дерева разбора в глубину',
  level: 'J',
  starter: String.raw`
// Дерево разбора (AST) — это вложенные объекты. У каждого узла есть строка type: 'Identifier', 'CallExpression', 'Literal'…
// Остальные поля — либо данные ('name', 'value', 'computed'), либо дети: один узел (callee) или массив узлов (arguments).
//
// walk(root, visit) обходит дерево «в глубину»: вызывает visit(node, parent) для узла, затем (по очереди, в порядке полей
// объекта) для каждого его ребёнка вместе со всеми потомками ребёнка, и только потом переходит к следующему ребёнку.
//   root   — корень (узел Program);
//   parent — родитель узла; у корня это null.
//
// Ребёнок — это значение поля (или элемент массива в поле), у которого есть строковое поле type.
// НЕ дети:
//   • loc (объект без type) и range (массив чисел) — это положение в тексте;
//   • null — пустое место ('let x;' → у VariableDeclarator поле init равно null);
//   • поле parent — ссылка ВВЕРХ, её ESLint добавляет сам; если пойти по ней, обход зациклится.
function walk(root, visit) {
}
`,
  solution: WALK_CODE,
  tests: String.raw`
${FX_N}
${FX_CONSOLE}
${FX_DECL}
${FX_HOLES}

const label = (node) => node.type + (node.name ? ':' + node.name : '');

it('сначала узел, потом дети: «в глубину, сверху вниз»', () => {
  const seen = [];
  walk(ast_CONSOLE(), (node) => seen.push(node.type));
  expect(seen).toEqual(['Program', 'ExpressionStatement', 'CallExpression', 'MemberExpression', 'Identifier', 'Identifier', 'Literal']);
});

it('в visit передаётся родитель; у корня это null', () => {
  const seen = [];
  walk(ast_CONSOLE(), (node, parent) => seen.push(node.type + '<-' + (parent ? parent.type : null)));
  expect(seen).toEqual([
    'Program<-null',
    'ExpressionStatement<-Program',
    'CallExpression<-ExpressionStatement',
    'MemberExpression<-CallExpression',
    'Identifier<-MemberExpression',
    'Identifier<-MemberExpression',
    'Literal<-CallExpression',
  ]);
});

it('дети идут в порядке полей: id объявления раньше init, callee раньше arguments', () => {
  const seen = [];
  walk(ast_DECL(), (node) => seen.push(label(node)));
  expect(seen).toEqual(['Program', 'VariableDeclaration', 'VariableDeclarator', 'Identifier:a', 'CallExpression', 'Identifier:f', 'Identifier:b', 'Literal']);
});

it('root — тот самый объект, а parent — тот самый объект родителя', () => {
  const root = ast_CONSOLE();
  const nodes = [];
  walk(root, (node, parent) => nodes.push([node, parent]));
  expect(nodes[0][0]).toBe(root);
  expect(nodes[1][1]).toBe(root);
  expect(nodes[1][0]).toBe(root.body[0]);
  expect(nodes[2][1]).toBe(root.body[0]);
});

it('null (пустое место) пропускается и не ломает обход', () => {
  const seen = [];
  walk(ast_HOLES(), (node) => seen.push(label(node)));
  expect(seen).toEqual([
    'Program',
    'VariableDeclaration',
    'VariableDeclarator',
    'Identifier:x',
    'VariableDeclaration',
    'VariableDeclarator',
    'ArrayPattern',
    'Identifier:y',
    'Identifier:z',
  ]);
});

it('loc, range и числа не считаются узлами (visit вызывается только для узлов с type)', () => {
  let count = 0;
  walk(ast_CONSOLE(), (node) => {
    expect(typeof node.type).toBe('string');
    count++;
  });
  expect(count).toBe(7);
});

it('поле parent пропускается: после проставления ссылок вверх обход не зацикливается', () => {
  const root = ast_DECL();
  walk(root, (node, parent) => {
    node.parent = parent;
  });
  let count = 0;
  walk(root, () => {
    count++;
  });
  expect(count).toBe(8);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «ребёнок»', text: 'В дереве нет отдельного списка детей: ребёнок — это значение любого поля, если оно объект с полем `type`. Поле `callee` у вызова — один ребёнок, поле `arguments` — массив детей. Поэтому для каждого поля нужно спросить: это узел, массив или что-то ещё (число, строка, `null`, `loc`)?' },
      { title: 'Единообразие: всегда массив', text: 'Чтобы не писать две ветки, превратите значение в массив: одиночный объект станет массивом из одного элемента, а массив останется как есть. Дальше один цикл `for…of` по элементам.', code: 'for (const item of Array.isArray(value) ? value : [value]) {' },
      { title: 'Отберите настоящие узлы', text: 'Подходит элемент, который не `null`, является объектом и имеет строковое `type`. Объект `loc` не имеет `type`; числа массива `range` — не объекты; `null` отсекается первой проверкой.', code: "if (item && typeof item === 'object' && typeof item.type === 'string') go(item, node);" },
      { title: 'Порядок: сам, потом дети', text: 'Внутренняя функция `go(node, parent)` сначала вызывает `visit(node, parent)`, потом проходит по полям и для каждого ребёнка вызывает саму себя. Так и получается обход «в глубину»: пока не закончится первый ребёнок со всеми потомками, второй не начнётся.' },
      { title: 'Не ходите вверх', text: 'ESLint кладёт в каждый узел поле `parent` — ссылку на родителя. Родитель сам является узлом, и если пойти по ссылке, получится бесконечный круг «ребёнок → родитель → ребёнок…». Пропустите ключ `parent`.', code: "if (key === 'parent') continue;" },
    ],
    mistakes: [
      'Обходить только массивы или только одиночные поля: тогда пропадёт либо `arguments`, либо `callee`.',
      'Проверять `if (value.type)` без проверки на `null`: у `let x;` поле `init` равно `null`, и обращение `null.type` падает.',
      'Забыть пропустить `parent`: сначала всё работает, а после проставления ссылок вверх стек переполняется.',
      'Вызывать `visit` для детей до вызова для самого узла: тогда порядок станет «снизу вверх» (это другой обход, он нужен для `:exit`).',
    ],
  },
  hints: [
    'Сделайте внутреннюю функцию `go(node, parent)`: вызовите `visit(node, parent)`, затем обойдите `Object.keys(node)`.',
    'Значение поля превратите в список: `Array.isArray(value) ? value : [value]`; узлом считайте `item && typeof item === \'object\' && typeof item.type === \'string\'`.',
    'Ключ `parent` пропустите (`continue`). Старт: `go(root, null)`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. findCalls (M)
// ---------------------------------------------------------------------------

export const findCallsExercise = exercise({
  id: 'quality-ast-find-calls',
  title: 'findCalls: найти вызовы console.log, как бы они ни были записаны',
  level: 'M',
  starter: String.raw`
// ---- ГОТОВО, менять не нужно (вы написали это в предыдущей задаче) ----
function walk(root, visit) {
  function go(node, parent) {
    visit(node, parent);
    for (const key of Object.keys(node)) {
      if (key === 'parent') continue;
      const value = node[key];
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item && typeof item === 'object' && typeof item.type === 'string') go(item, node);
      }
    }
  }
  go(root, null);
}
// ---- конец готового ----

// Вызов функции — узел CallExpression; то, что вызывают, лежит в поле callee. Нужно превратить callee в имя-строку.
//
// calleeName(callee) → строка 'a.b.c' или null, если имя вычислить нельзя:
//   Identifier   fetch                 → 'fetch'
//   MemberExpression  console.log      → 'console.log'      (object — Identifier console, property — Identifier log, computed: false)
//   MemberExpression  console['log']   → 'console.log'      (computed: true, property — Literal со строкой 'log')
//   MemberExpression  a.b.c            → 'a.b.c'            (object сам MemberExpression: имя собирается рекурсивно)
//   console[name]  (computed, property — Identifier: заранее неизвестно)   → null
//   console[0]     (property — Literal, но число)                          → null
//   f()()  (callee — ещё один CallExpression), this.x()  (ThisExpression)  → null
//
// findCalls(root, name) → массив узлов CallExpression, у которых calleeName(callee) === name, в порядке обхода.
// Вызов 'console?.log(1)' (необязательная цепочка) тоже находится: сам CallExpression лежит внутри узла ChainExpression,
// а обход walk до него доходит.
function calleeName(callee) {
  return null;
}

function findCalls(root, name) {
  return [];
}
`,
  solution: WALK_CODE + CALLEE_CODE,
  tests: String.raw`
${FX_N}
${FX_CALLS}

const id = (name) => ({ type: 'Identifier', name });
const member = (object, property, computed = false) => ({ type: 'MemberExpression', object, property, computed });
const lines = (calls) => calls.map((c) => c.loc.start.line);

it('calleeName: простое имя и цепочка через точку', () => {
  expect(calleeName(id('fetch'))).toBe('fetch');
  expect(calleeName(member(id('console'), id('log')))).toBe('console.log');
  expect(calleeName(member(member(id('a'), id('b')), id('c')))).toBe('a.b.c');
});

it('calleeName: obj["name"] со строкой — то же самое, что obj.name', () => {
  expect(calleeName(member(id('console'), { type: 'Literal', value: 'log', raw: "'log'" }, true))).toBe('console.log');
});

it('calleeName: имя нельзя вычислить заранее — null', () => {
  expect(calleeName(member(id('console'), id('name'), true))).toBe(null);
  expect(calleeName(member(id('k'), { type: 'Literal', value: 0, raw: '0' }, true))).toBe(null);
  expect(calleeName({ type: 'CallExpression', callee: id('f'), arguments: [] })).toBe(null);
  expect(calleeName(member({ type: 'ThisExpression' }, id('x')))).toBe(null);
  expect(calleeName(member({ type: 'CallExpression', callee: id('f'), arguments: [] }, id('x')))).toBe(null);
});

it('calleeName: не путает вычисляемое свойство-идентификатор с обычным', () => {
  expect(calleeName(member(id('a'), id('b'), true))).toBe(null);
});

it('findCalls: console.log находится в трёх записях — точка, ["log"], ?.', () => {
  const found = findCalls(ast_CALLS(), 'console.log');
  expect(lines(found)).toEqual([1, 4, 6]);
  for (const call of found) expect(call.type).toBe('CallExpression');
});

it('findCalls: ссылка без вызова, чужой объект и неизвестное свойство не считаются', () => {
  const root = ast_CALLS();
  expect(lines(findCalls(root, 'console.warn'))).toEqual([2]);
  expect(lines(findCalls(root, 'logger.console.log'))).toEqual([5]);
  expect(findCalls(root, 'console')).toEqual([]);
  expect(findCalls(root, 'log')).toEqual([]);
  expect(findCalls(root, 'console.name')).toEqual([]);
});

it('findCalls: простые функции и длинные цепочки', () => {
  const root = ast_CALLS();
  expect(lines(findCalls(root, 'fetch'))).toEqual([7]);
  expect(lines(findCalls(root, 'a.b.c'))).toEqual([8]);
});

it('findCalls: f()() — внутренний вызов f() найден, внешний (callee — вызов) нет', () => {
  const found = findCalls(ast_CALLS(), 'f');
  expect(lines(found)).toEqual([9]);
  expect(found[0].range).toEqual([hereStart(), hereStart() + 3]);
});

function hereStart() {
  return SRC_CALLS.indexOf('f()()');
}
`,
  walkthrough: {
    steps: [
      { title: 'Почему не искать текст «console.log»', text: 'Поиск по тексту находит и комментарии, и строки, и не видит `console["log"]`, `console?.log`. Дерево различает: комментарий вообще не узел, строка — `Literal`, вызов — `CallExpression`, а то, что вызывается, — поле `callee`. Нам нужно превратить `callee` в читаемое имя.' },
      { title: 'Имя как рекурсия', text: 'Простейший `callee` — `Identifier`, его имя лежит в `name`. `console.log` — `MemberExpression` из двух частей: `object` (`console`) и `property` (`log`). `a.b.c` — это `(a.b).c`: `object` сам оказывается `MemberExpression`. Значит, имя `object` вычисляется тем же `calleeName`, и к нему дописывается `.свойство`.', code: "const object = calleeName(callee.object);\nif (object === null) return null;" },
      { title: 'Два вида свойства', text: 'Если `computed` ложно, `property` — `Identifier`, и имя в `name`. Если `computed` истинно (скобки), свойство — выражение; нам подходит только строка-литерал (`console["log"]` — `Literal` с `value: "log"`). `console[name]` и `console[0]` предсказать нельзя: возвращаем `null`.' },
      { title: 'findCalls — это walk плюс фильтр', text: 'Обходим дерево, смотрим только на узлы типа `CallExpression`, и если `calleeName(node.callee)` равно искомому — запоминаем узел. Необязательная цепочка `console?.log(1)` ничего не меняет: узел `ChainExpression` просто лежит выше, а `CallExpression` внутри найдётся обходом.' },
    ],
    mistakes: [
      'Считать, что `console["log"]` — это `Identifier`-свойство: в нём `Literal`, и поле называется `value`, а не `name`.',
      'Не проверять `computed`: тогда `a[b]` (переменная `b`) примут за `a.b`.',
      'Вернуть имя вида `"undefined.log"` для `f().log`: если `object` не вычислился, результат целиком `null`.',
      'Искать `MemberExpression` вместо `CallExpression`: так «найдётся» и ссылка `const log = console.log` без вызова.',
    ],
  },
  hints: [
    'Для `Identifier` ответ — `callee.name`; для всего, что не `Identifier` и не `MemberExpression`, — `null`.',
    'Для `MemberExpression`: `calleeName(callee.object)`, затем смотрите на `callee.computed` и тип `callee.property`.',
    'findCalls: `walk(root, (node) => { if (node.type === \'CallExpression\' && calleeName(node.callee) === name) found.push(node); })`.',
  ],
});

// ---------------------------------------------------------------------------
// 3. createLinter (S, 🔧)
// ---------------------------------------------------------------------------

export const createLinterExercise = exercise({
  id: 'quality-ast-create-linter',
  title: '🔧 createLinter: мини-ESLint',
  level: 'S',
  starter: String.raw`
${ENGINE_HELPERS}
// Мини-ESLint. Парсера нет: дерево (ast) и текст файла (text) вам уже даны.
//
//   const linter = createLinter({ 'no-console': noConsoleRule, … });      // реестр: имя правила → правило
//   const messages = linter.verify(ast, text, { rules: { 'no-console': ['error', { allow: ['warn'] }] } });
//
// Правило — объект { meta, create(context) }. create вызывается ОДИН раз на проверку и возвращает «подписки»: объект,
// где ключ — тип узла ('CallExpression') или тип с ':exit' ('CallExpression:exit'), а значение — функция(node).
//
// Что делает verify(ast, text, config):
//  1. Для каждого правила из config.rules (в порядке ключей): normalizeRule(значение) → [уровень, ...options].
//     Уровень 0 — правило пропускается (create не вызывается). Правила нет в реестре — throw new Error("Definition for rule 'x' not found.").
//  2. Для включённого правила создаёт context и вызывает rule.create(context):
//       context.id        — имя правила;        context.options — options (массив без уровня);
//       context.sourceCode.text — весь текст;   context.sourceCode.getText(node) — кусок текста узла (node.range), getText() без аргумента — весь текст;
//       context.report({ node, message | messageId, data, fix }) — сообщение о проблеме (см. ниже).
//  3. Обходит дерево в глубину и в этот момент выставляет в каждом узле node.parent (у корня null) — ДО того, как начнут
//     вызываться обработчики, так что обработчик Program уже видит node.body[0].parent.
//     Для узла: сначала «вход» (все правила по порядку: listener[node.type]), затем дети, затем «выход» (listener[node.type + ':exit']).
//  4. Возвращает сообщения, отсортированные по line, затем по column (при равенстве — в порядке появления).
//
// context.report({ node, message, messageId, data, fix }) добавляет объект сообщения:
//   { ruleId, severity (число), message, line, column, endLine, endColumn, [messageId], [fix] }
//   • line = node.loc.start.line;  column = node.loc.start.column + 1 (в сообщениях колонки с единицы, в дереве — с нуля);
//     endLine = node.loc.end.line;  endColumn = node.loc.end.column + 1.
//   • Текст: либо message, либо messageId — ключ из rule.meta.messages (поле messageId в сообщение тоже записывается).
//     В тексте подставляются данные: interpolate(текст, data).
//   • fix — функция(fixer): сообщение получает поле fix = fix(makeFixer()), если результат не null.
//   Ошибки (throw): и message, и messageId сразу; messageId, которого нет в meta.messages; нет ни message, ни messageId;
//   fix вернул правку, а у правила нет meta.fixable.
function createLinter(ruleDefinitions) {
  return {
    verify(ast, text, config) {
      return [];
    },
  };
}
`,
  solution: ENGINE_HELPERS + CREATE_LINTER_CODE,
  tests: String.raw`
${FX_N}
${FX_NEST}

const make = (create, meta) => ({ meta, create });

it('обработчик вызывается для каждого узла своего типа, сверху вниз; :exit — после детей', () => {
  const log = [];
  const rule = make(() => ({
    Program: () => log.push('Program'),
    'Program:exit': () => log.push('Program:exit'),
    CallExpression: () => log.push('enter Call'),
    'CallExpression:exit': () => log.push('exit Call'),
    Identifier: (node) => log.push('Id ' + node.name),
  }));
  createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(log).toEqual([
    'Program',
    'enter Call', 'Id a', 'enter Call', 'Id b', 'exit Call', 'exit Call',
    'enter Call', 'Id console', 'Id log', 'Id a', 'exit Call',
    'Program:exit',
  ]);
});

it('node.parent проставлен заранее: корневой обработчик видит родителей всех потомков', () => {
  let seen = null;
  const rule = make(() => ({
    Program(node) {
      seen = [node.parent, node.body[0].parent === node, node.body[0].expression.callee.parent === node.body[0].expression];
    },
  }));
  createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(seen).toEqual([null, true, true]);
});

it('report: позиция с единицы, конец, ruleId, severity и подстановка данных', () => {
  const rule = make(
    (context) => ({
      CallExpression(node) {
        if (node.parent.type === 'ExpressionStatement' && node.callee.name === 'a') {
          context.report({ node, messageId: 'bad', data: { name: 'вызов', n: 3 } });
        }
      },
    }),
    { messages: { bad: 'Плохой {{ name }} номер {{n}} и {{ nope }}' } },
  );
  const messages = createLinter({ rule }).verify(ast_NEST(), SRC_NEST, { rules: { rule: 'warn' } });
  expect(messages).toEqual([
    { ruleId: 'rule', severity: 1, message: 'Плохой вызов номер 3 и {{ nope }}', messageId: 'bad', line: 1, column: 1, endLine: 1, endColumn: 8 },
  ]);
});

it('report с message (без messageId): сообщение без поля messageId, колонка второго вызова', () => {
  const rule = make((context) => ({
    Identifier(node) {
      if (node.name === 'console') context.report({ node, message: 'Идентификатор ' + node.name });
    },
  }));
  const [m] = createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(m).toEqual({ ruleId: 'r', severity: 2, message: 'Идентификатор console', line: 2, column: 1, endLine: 2, endColumn: 8 });
  expect('messageId' in m).toBe(false);
});

it('уровень off: create даже не вызывается; options — всё после уровня', () => {
  let created = 0;
  let options = null;
  const rule = make((context) => {
    created++;
    options = context.options;
    return {};
  });
  const linter = createLinter({ r: rule });
  linter.verify(ast_NEST(), SRC_NEST, { rules: { r: 'off' } });
  linter.verify(ast_NEST(), SRC_NEST, { rules: { r: 0 } });
  expect(created).toBe(0);
  linter.verify(ast_NEST(), SRC_NEST, { rules: { r: ['error', { allow: ['warn'] }, 'extra'] } });
  expect(created).toBe(1);
  expect(options).toEqual([{ allow: ['warn'] }, 'extra']);
  linter.verify(ast_NEST(), SRC_NEST, { rules: { r: 'warn' } });
  expect(options).toEqual([]);
});

it('сообщения сортируются по строке и колонке; при равенстве — в порядке правил в конфиге', () => {
  const other = make((c) => ({
    CallExpression: (n) => c.report({ node: n, message: 'other' }),
    Identifier: (n) => n.name === 'a' && c.report({ node: n, message: 'idA' }),
  }));
  const tracer = make((c) => ({ CallExpression: (n) => c.report({ node: n, message: 'tracer' }) }));
  const linter = createLinter({ tracer, other });
  const messages = linter.verify(ast_NEST(), SRC_NEST, { rules: { other: 'warn', tracer: 'error' } });
  expect(messages.map((m) => m.line + ':' + m.column + ' ' + m.ruleId + ' ' + m.message)).toEqual([
    '1:1 other other',
    '1:1 tracer tracer',
    '1:1 other idA',
    '1:3 other other',
    '1:3 tracer tracer',
    '2:1 other other',
    '2:1 tracer tracer',
    '2:13 other idA',
  ]);
});

it('порядок сообщений не зависит от порядка обхода: на одной строке — по колонке, между строками — по строке', () => {
  // :exit сначала выходит из вложенного вызова b(…) (1:3), потом из внешнего a(…) (1:1), потом из console.log(…) (2:1)
  const rule = make((c) => ({ 'CallExpression:exit': (n) => c.report({ node: n, message: 'call' }) }));
  const messages = createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'warn' } });
  expect(messages.map((m) => m.line + ':' + m.column)).toEqual(['1:1', '1:3', '2:1']);
  // правило, которое жалуется в обратном порядке (Program:exit обходит узлы само), тоже получает отсортированный результат
  const reverse = make((c) => ({
    'Program:exit': (program) => {
      const calls = [program.body[1].expression, program.body[0].expression.arguments[0], program.body[0].expression];
      for (const node of calls) c.report({ node, message: 'r' });
    },
  }));
  const sorted = createLinter({ r: reverse }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'warn' } });
  expect(sorted.map((m) => m.line + ':' + m.column)).toEqual(['1:1', '1:3', '2:1']);
});

it('sourceCode.getText(node) возвращает текст узла, getText() — весь текст', () => {
  const rule = make((c) => ({
    CallExpression(node) {
      if (node.callee.type === 'MemberExpression') c.report({ node, message: c.sourceCode.getText(node) + '|' + c.sourceCode.getText().length });
    },
  }));
  const [m] = createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(m.message).toBe('console.log(a)|' + SRC_NEST.length);
});

it('fix: правка попадает в сообщение; null — сообщение без fix', () => {
  const rule = make(
    (c) => ({
      Identifier(node) {
        if (node.name === 'b') c.report({ node, message: 'с правкой', fix: (fixer) => fixer.replaceText(node, 'B') });
        if (node.name === 'log') c.report({ node, message: 'без правки', fix: () => null });
      },
    }),
    { fixable: 'code' },
  );
  const messages = createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(messages.map((m) => m.message)).toEqual(['с правкой', 'без правки']);
  expect(messages[0].fix).toEqual({ range: [2, 3], text: 'B' });
  expect('fix' in messages[1]).toBe(false);
});

it('fixer: вставка до и после, удаление, замена диапазона', () => {
  const edits = [];
  const rule = make(
    (c) => ({
      Literal(node) {
        c.report({
          node,
          message: 'x',
          fix(fixer) {
            edits.push(fixer.insertTextBefore(node, '<'), fixer.insertTextAfter(node, '>'), fixer.remove(node), fixer.replaceTextRange([0, 1], 'Z'));
            return null;
          },
        });
      },
    }),
    { fixable: 'code' },
  );
  createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } });
  expect(edits).toEqual([
    { range: [4, 4], text: '<' },
    { range: [5, 5], text: '>' },
    { range: [4, 5], text: '' },
    { range: [0, 1], text: 'Z' },
  ]);
});

it('ошибки программиста правила: неизвестное правило, плохой messageId, message вместе с messageId, нет текста, нет meta.fixable', () => {
  const run = (rule, config = 'error') => createLinter({ r: rule }).verify(ast_NEST(), SRC_NEST, { rules: { r: config } });
  expect(() => createLinter({}).verify(ast_NEST(), SRC_NEST, { rules: { nope: 'error' } })).toThrow("Definition for rule 'nope' not found.");
  expect(() => createLinter({}).verify(ast_NEST(), SRC_NEST, { rules: { nope: 'off' } })).not.toThrow();
  expect(() => run(make((c) => ({ Program: (n) => c.report({ node: n, messageId: 'zzz' }) }), { messages: { a: 'A' } }))).toThrow("messageId of 'zzz'");
  expect(() => run(make((c) => ({ Program: (n) => c.report({ node: n, messageId: 'a', message: 'm' }) }), { messages: { a: 'A' } }))).toThrow('Please only pass one');
  expect(() => run(make((c) => ({ Program: (n) => c.report({ node: n }) })))).toThrow('Missing message');
  expect(() => run(make((c) => ({ Program: (n) => c.report({ node: n, message: 'm', fix: (f) => f.remove(n) }) })))).toThrow('meta.fixable');
});

it('linter можно использовать повторно: сообщения не накапливаются', () => {
  const rule = make((c) => ({ CallExpression: (n) => c.report({ node: n, message: 'вызов' }) }));
  const linter = createLinter({ r: rule });
  expect(linter.verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } })).toHaveLength(3);
  expect(linter.verify(ast_NEST(), SRC_NEST, { rules: { r: 'error' } })).toHaveLength(3);
});

it('конфиг без rules — пустой результат', () => {
  expect(createLinter({}).verify(ast_NEST(), SRC_NEST, {})).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'План: три фазы', text: '`verify` делает три вещи подряд. (1) **Подготовка**: по конфигу выбрать включённые правила и вызвать у каждого `create(context)` — получим список «подписок». (2) **Обход**: пройти дерево и записать очередь событий «вошли в узел» / «вышли из узла», по пути проставив `parent`. (3) **Диспетчер**: пройти очередь и вызвать подписки, у которых ключ равен `тип` (вход) или `тип:exit` (выход). Сообщения собираются в массив и сортируются.' },
      { title: 'Подготовка правил', text: '`Object.entries(config.rules)` даёт пары «имя → запись». `normalizeRule` разбирает запись на уровень и options: `const [severity, ...options] = normalizeRule(value)`. Уровень 0 — пропускаем (`continue`), `create` не вызываем. Правила нет в реестре — ошибка. Реестр проверяйте через `hasOwnProperty`: имя `constructor` не должно найтись.', code: 'const [severity, ...options] = normalizeRule(value);\nif (severity === 0) continue;' },
      { title: 'context и report', text: '`context` — обычный объект с `id`, `options`, `sourceCode` и функцией `report`. Внутри `report` соберите текст (`message` или шаблон из `meta.messages[messageId]`), подставьте данные, посчитайте позицию (`column + 1`: в дереве колонки с нуля, в сообщениях с единицы) и добавьте объект в общий массив `messages`. Функцию `fix`, если она есть, вызовите сразу: `fix(makeFixer())`.' },
      { title: 'Очередь вместо одного прохода', text: 'Если вызывать обработчики прямо во время обхода, при заходе в узел `Program` его потомки ещё не получили `parent`. ESLint делает иначе: сначала обходит дерево целиком и складывает пары `[узел, вход?]` в очередь, выставляя `parent`, и только потом вызывает правила. Рекурсия: `queue.push([node, true])`, затем дети, затем `queue.push([node, false])`.', code: 'node.parent = parent;\nqueue.push([node, true]);\nfor (const child of childNodes(node)) visit(child, node);\nqueue.push([node, false]);' },
      { title: 'Диспетчер и сортировка', text: 'Для каждой пары из очереди выберите ключ: `node.type` при входе, `node.type + \':exit\'` при выходе. Затем по порядку пройдите подписки всех правил и вызовите те, у которых такой ключ есть. В конце `messages.sort((a, b) => a.line - b.line || a.column - b.column)`: сортировка в JS устойчивая, поэтому при равных позициях сообщения остаются в порядке появления.' },
    ],
    mistakes: [
      'Вызывать обработчики во время первого же обхода: `parent` у потомков ещё не выставлен, правило получает `undefined`.',
      'Сравнивать колонки без `+ 1`: сообщения сдвинутся на символ влево, а сравнение с настоящим ESLint не сойдётся.',
      'Не пропускать правила с уровнем `off`: `create` вызовется, и правило может отчитаться, хотя выключено.',
      'Искать правило в реестре через `ruleDefinitions[ruleId]`: имя `constructor` или `toString` «найдётся» в прототипе.',
      'Хранить массив `messages` снаружи `verify`: при повторном вызове результаты накапливаются.',
    ],
  },
  hints: [
    'Сначала подготовьте `listeners`: для каждого включённого правила `listeners.push(rule.create(context))`. Затем постройте очередь событий и только после этого вызывайте подписки.',
    'Очередь строится рекурсией: выставить `node.parent`, добавить `[node, true]`, обойти `childNodes(node)`, добавить `[node, false]`.',
    'В report: текст — `meta.messages[messageId]` или `message`, потом `interpolate(текст, data)`; позиция — `node.loc.start.line` и `node.loc.start.column + 1`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. noConsole (M): своё правило
// ---------------------------------------------------------------------------

export const noConsoleExercise = exercise({
  id: 'quality-ast-no-console',
  title: 'noConsole: ваше первое правило ESLint',
  level: 'M',
  starter: String.raw`
// Правило ESLint — объект { meta, create(context) }.
//   meta.messages — шаблоны текстов по ключам (messageId); {{ method }} подставится из data.
//   meta.schema — описание допустимых настроек (ESLint проверяет по нему конфиг; мини-линтер его не использует).
//   create(context) вызывается один раз и возвращает подписки: { MemberExpression(node) { … } }.
//   context.options — настройки правила из конфига: для ['error', { allow: ['warn'] }] это [{ allow: ['warn'] }];
//   если настроек нет — пустой массив [].
//
// Напишите правило noConsole — упрощённый аналог настоящего no-console. Оно проверяет обращения к console:
//   console.log(1)            — запрещено (метод 'log');
//   console['info'](3)        — запрещено (метод 'info': скобки со строкой — то же самое, что точка);
//   const f = console.error;  — запрещено тоже: правило смотрит на обращение console.метод, вызывают его или нет;
//   console.warn(2)           — запрещено, если 'warn' не в allow;
//   console                   — просто имя, без метода: не трогаем;
//   logger.console.log(4)     — у console тут другой владелец (объект — logger.console, а не имя console): не трогаем;
//   console[name](5)          — метод заранее неизвестен: не трогаем.
// Опция: allow — массив разрешённых методов (по умолчанию пустой).
// Сообщение: messageId 'unexpected', data { method }, узел отчёта — само обращение console.метод (MemberExpression).
// (Настоящее правило ещё проверяет через анализ областей видимости, что console — глобальный, а не ваша переменная; здесь пропускаем.)
//
// Проверка в тестах: правило запускается мини-линтером, который вы написали в предыдущей задаче.
const noConsole = {
  meta: {
    type: 'suggestion',
    messages: { unexpected: 'Не используйте console.{{ method }}.' },
    schema: [{ type: 'object', properties: { allow: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
  },
  create(context) {
    return {};
  },
};
`,
  solution: String.raw`
const noConsole = {
  meta: {
    type: 'suggestion',
    messages: { unexpected: 'Не используйте console.{{ method }}.' },
    schema: [{ type: 'object', properties: { allow: { type: 'array', items: { type: 'string' } } }, additionalProperties: false }],
  },
  create(context) {
    const allow = (context.options[0] && context.options[0].allow) || [];
    return {
      MemberExpression(node) {
        if (node.object.type !== 'Identifier' || node.object.name !== 'console') return;
        const prop = node.property;
        let method = null;
        if (!node.computed && prop.type === 'Identifier') method = prop.name;
        else if (node.computed && prop.type === 'Literal' && typeof prop.value === 'string') method = prop.value;
        if (method === null || allow.includes(method)) return;
        context.report({ node, messageId: 'unexpected', data: { method } });
      },
    };
  },
};
`,
  tests: String.raw`
${FX_N}
${FX_CONSOLE_RULE}
${FX_CALLS}
${ENGINE_HELPERS}
${CREATE_LINTER_CODE}
${LINT_HELPER}

it('по умолчанию запрещён любой метод console: точка, скобки со строкой, ссылка без вызова', () => {
  const messages = lint(noConsole, ast_CONSOLE_RULE(), SRC_CONSOLE_RULE);
  expect(messages.map(where)).toEqual([
    '1:1 Не используйте console.log.',
    '2:1 Не используйте console.warn.',
    '3:11 Не используйте console.error.',
    '4:1 Не используйте console.info.',
  ]);
});

it('allow: разрешённые методы пропускаются', () => {
  const messages = lint(noConsole, ast_CONSOLE_RULE(), SRC_CONSOLE_RULE, ['error', { allow: ['warn', 'error'] }]);
  expect(messages.map(where)).toEqual(['1:1 Не используйте console.log.', '4:1 Не используйте console.info.']);
});

it('если разрешено всё, что используется, сообщений нет', () => {
  const messages = lint(noConsole, ast_CONSOLE_RULE(), SRC_CONSOLE_RULE, ['error', { allow: ['log', 'warn', 'error', 'info'] }]);
  expect(messages).toEqual([]);
});

it('сообщение собрано из messageId и data, уровень берётся из конфига', () => {
  const [first] = lint(noConsole, ast_CONSOLE_RULE(), SRC_CONSOLE_RULE, 'warn');
  expect(first.messageId).toBe('unexpected');
  expect(first.severity).toBe(1);
  expect(first.ruleId).toBe('r');
  expect(first.endColumn).toBe(12);
});

it('чужой владелец, голое имя и вычисляемое имя метода не трогает; необязательная цепочка и ссылка — трогает', () => {
  const messages = lint(noConsole, ast_CALLS(), SRC_CALLS, ['error', { allow: ['warn'] }]);
  expect(messages.map((m) => m.line + ':' + m.column)).toEqual(['1:1', '3:13', '4:1', '6:1']);
});

it('meta.messages содержит ключ unexpected', () => {
  expect(typeof noConsole.meta.messages.unexpected).toBe('string');
});
`,
  walkthrough: {
    steps: [
      { title: 'Какой узел слушать', text: 'Нам важно обращение `console.метод` — это `MemberExpression`. Если слушать `CallExpression`, пропадут ссылки без вызова (`const f = console.error`). Подписка: `MemberExpression(node) { … }`.' },
      { title: 'Отсеять чужое', text: 'Владелец метода — `node.object`. Нужен `Identifier` с именем `console`. Для `logger.console.log` `node.object` — снова `MemberExpression` (`logger.console`), и правило сразу выходит.', code: "if (node.object.type !== 'Identifier' || node.object.name !== 'console') return;" },
      { title: 'Достать имя метода', text: 'Без скобок (`computed` ложно) имя — `property.name`. Со скобками и строкой — `property.value`. `console[name]` или `console[0]` — имя заранее неизвестно, `method` остаётся `null` и правило молчит.' },
      { title: 'Настройки и сообщение', text: '`context.options[0]` — первый объект настроек, его может не быть. `allow` по умолчанию — пустой массив. Если метод в `allow` — выходим, иначе `context.report({ node, messageId: \'unexpected\', data: { method } })`.', code: 'const allow = (context.options[0] && context.options[0].allow) || [];' },
    ],
    mistakes: [
      'Читать `context.options.allow`: `options` — массив, настройки лежат в `context.options[0]`.',
      'Брать имя метода только из `property.name`: для `console["info"]` у литерала нет `name`, будет `undefined`.',
      'Слушать `CallExpression`: правило перестанет ловить ссылки (`const f = console.error`), а настоящий `no-console` их ловит.',
      'Не проверять `object.type`: выражение `a.b.console.log` или `console().x` приведёт к ошибке или ложному срабатыванию.',
    ],
  },
  hints: [
    'Подписка на `MemberExpression`. Первым делом: `node.object` — `Identifier` с именем `console`?',
    'Метод: `node.computed ? (property — Literal со строкой → property.value) : (property — Identifier → property.name)`.',
    'allow: `(context.options[0] && context.options[0].allow) || []`; отчёт: `context.report({ node, messageId: \'unexpected\', data: { method } })`.',
  ],
});

// ---------------------------------------------------------------------------
// 5. applyFixes (M)
// ---------------------------------------------------------------------------

export const applyFixesExercise = exercise({
  id: 'quality-ast-apply-fixes',
  title: 'applyFixes: применить исправления к тексту',
  level: 'M',
  starter: String.raw`
// Каждое сообщение линтера может нести правку fix = { range: [от, до], text }: «заменить символы с номера от (включительно)
// до номера до (не включая) на text». Вставка — пустой диапазон [5, 5]; удаление — text: ''.
//
// applyFixes(text, messages) → { fixed, output, messages } — один проход ESLint --fix:
//  1. Сообщения без fix сразу уходят в «оставшиеся».
//  2. Сообщения с fix сортируются по range[0], при равенстве по range[1].
//  3. Идём по ним и ведём «последнюю позицию» lastPos (сначала -Infinity). Если lastPos >= start правки
//     (правки пересекаются ИЛИ ТОЛЬКО КАСАЮТСЯ: конец прошлой == начало этой), правка пропускается и уходит в «оставшиеся».
//     Иначе: к результату дописывается кусок исходного текста от lastPos до start, затем text правки; lastPos = end.
//  4. В конце дописывается хвост исходного текста от lastPos.
//  Возврат: fixed — применена ли хоть одна правка; output — новый текст; messages — оставшиеся, отсортированные по line, затем column.
//  Если правок нет вовсе: { fixed: false, output: text, messages } — те же сообщения в том же порядке.
// Входные массивы и объекты менять нельзя.
function applyFixes(text, messages) {
  return { fixed: false, output: text, messages };
}
`,
  solution: APPLY_FIXES_CODE,
  tests: String.raw`
const msg = (line, column, fix) => (fix ? { line, column, fix } : { line, column });

it('несколько независимых правок применяются сразу, независимо от порядка в списке', () => {
  const messages = [msg(1, 7, { range: [6, 11], text: 'WORLD' }), msg(1, 1, { range: [0, 5], text: 'HELLO' })];
  const result = applyFixes('hello world', messages);
  expect(result).toEqual({ fixed: true, output: 'HELLO WORLD', messages: [] });
});

it('вставка — пустой диапазон, удаление — пустой текст', () => {
  const result = applyFixes('abcdef', [msg(1, 1, { range: [0, 0], text: '>' }), msg(1, 2, { range: [1, 3], text: '' })]);
  expect(result.output).toBe('>adef');
  expect(result.messages).toEqual([]);
});

it('пересекающаяся правка пропускается, остаётся в messages', () => {
  const a = msg(1, 1, { range: [0, 5], text: 'A' });
  const b = msg(1, 4, { range: [3, 8], text: 'B' });
  const result = applyFixes('0123456789', [b, a]);
  expect(result.output).toBe('A56789');
  expect(result.fixed).toBe(true);
  expect(result.messages).toEqual([b]);
});

it('правки, которые только касаются (конец == начало), тоже считаются пересекающимися', () => {
  const a = msg(1, 1, { range: [0, 5], text: 'A' });
  const b = msg(1, 6, { range: [5, 8], text: 'B' });
  const result = applyFixes('0123456789', [a, b]);
  expect(result.output).toBe('A56789');
  expect(result.messages).toEqual([b]);
});

it('две правки на одном диапазоне: применяется первая, вторая остаётся', () => {
  const a = msg(1, 1, { range: [2, 4], text: 'X' });
  const b = msg(1, 1, { range: [2, 4], text: 'Y' });
  const result = applyFixes('abcdef', [a, b]);
  expect(result.output).toBe('abXef');
  expect(result.messages).toEqual([b]);
});

it('порядок правок определяется началом, а при равном начале — концом, а не порядком в списке', () => {
  // длинная правка начинается раньше короткой, но заканчивается позже: применяется длинная, короткая внутри неё пропускается
  const long = msg(1, 1, { range: [0, 10], text: 'A' });
  const inner = msg(1, 3, { range: [2, 4], text: 'X' });
  for (const order of [[long, inner], [inner, long]]) {
    const result = applyFixes('0123456789ab', order);
    expect(result.output).toBe('Aab');
    expect(result.messages).toEqual([inner]);
  }
  // одинаковое начало: сначала та, что короче
  const short = msg(1, 1, { range: [2, 4], text: 'X' });
  const wide = msg(1, 1, { range: [2, 6], text: 'Y' });
  for (const order of [[short, wide], [wide, short]]) {
    const result = applyFixes('0123456789', order);
    expect(result.output).toBe('01X456789');
    expect(result.messages).toEqual([wide]);
  }
});

it('оставшиеся сообщения: на одной строке — по колонке, независимо от того, были они с правкой или без', () => {
  const plainFar = msg(1, 9);
  const skipped = msg(1, 4, { range: [3, 8], text: 'B' });
  const plainNear = msg(1, 2);
  const lateRight = msg(2, 7);
  const lateLeft = msg(2, 3);
  const result = applyFixes('0123456789', [lateRight, plainFar, skipped, msg(1, 1, { range: [0, 5], text: 'A' }), lateLeft, plainNear]);
  expect(result.messages).toEqual([plainNear, skipped, plainFar, lateLeft, lateRight]);
  // без правок вообще: тот же список в том же порядке, как пришёл (не сортируется)
  const given = [msg(3, 1), msg(1, 5), msg(1, 2)];
  expect(applyFixes('abc', given).messages).toEqual([given[0], given[1], given[2]]);
});

it('сообщения без правок и пропущенные правки возвращаются, отсортированные по позиции', () => {
  const skipped = msg(1, 4, { range: [3, 8], text: 'B' });
  const plain = msg(1, 2);
  const late = msg(2, 1);
  const result = applyFixes('0123456789', [late, skipped, msg(1, 1, { range: [0, 5], text: 'A' }), plain]);
  expect(result.messages).toEqual([plain, skipped, late]);
});

it('нет ни одной правки: текст прежний, fixed false, сообщения в прежнем порядке', () => {
  const messages = [msg(2, 1), msg(1, 1)];
  const result = applyFixes('text', messages);
  expect(result).toEqual({ fixed: false, output: 'text', messages: [msg(2, 1), msg(1, 1)] });
});

it('входные сообщения не меняются', () => {
  const messages = [msg(1, 7, { range: [6, 11], text: 'WORLD' }), msg(1, 1, { range: [0, 5], text: 'HELLO' })];
  const copy = JSON.stringify(messages);
  applyFixes('hello world', messages);
  expect(JSON.stringify(messages)).toBe(copy);
});

it('правка длиннее/короче исходного куска и хвост после последней правки', () => {
  const result = applyFixes('a b c', [msg(1, 3, { range: [2, 3], text: 'LONGER' }), msg(1, 1, { range: [0, 1], text: '' })]);
  expect(result.output).toBe(' LONGER c');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему диапазоны, а не «новый текст»', text: 'Правило видит только свой узел и возвращает маленькую правку «заменить символы с 46 по 54». Правок от разных правил может быть много, и по диапазонам линтер сам решает, какие из них не мешают друг другу. Так же устроены и редакторы: «быстрое исправление» применяет правку по диапазону.' },
      { title: 'Разделите и отсортируйте', text: 'Сообщения без `fix` сразу положите в `remaining`, остальные — в `fixes` и отсортируйте по `range[0]`, при равенстве по `range[1]`. Если правок нет — верните исходный текст и те же сообщения.' },
      { title: 'Идите слева направо', text: 'Храните `lastPos` — конец последней применённой правки (в начале `-Infinity`). Для следующей правки с началом `start`: если `lastPos >= start`, она налезает (или касается) уже применённой — отложите в `remaining`. Иначе допишите кусок оригинала `text.slice(lastPos, start)`, затем `fix.text`, и сдвиньте `lastPos = end`.', code: 'if (lastPos >= start || start > end) { remaining.push(message); continue; }\noutput += text.slice(Math.max(0, lastPos), Math.max(0, start)) + message.fix.text;\nlastPos = end;' },
      { title: 'Хвост и порядок остатка', text: 'После цикла допишите `text.slice(Math.max(0, lastPos))`: это кусок после последней правки (`Math.max(0, …)` нужен, чтобы `-Infinity` превратился в 0). Оставшиеся сообщения отсортируйте по `line`, затем `column`. Почему «касание» тоже считается пересечением: ESLint потом повторит проход, и отложенная правка применится уже к новому тексту (об этом — раздел урока про автоисправление).' },
    ],
    mistakes: [
      'Сравнивать `lastPos > start` вместо `>=`: правки, которые касаются, применятся обе, и результат может расходиться с ESLint (правило могло рассчитывать на неизменный соседний текст).',
      'Применять правки в порядке сообщений, а не по возрастанию `range[0]`: тогда сдвиги позиций ломают текст.',
      'Применять правки прямо к строке по очереди (`text = text.slice(...)…`): после первой правки все позиции остальных съезжают. Здесь результат собирается заново из кусков исходного текста.',
      'Потерять сообщения без `fix`: они должны вернуться в `messages`.',
    ],
  },
  hints: [
    'Разделите сообщения на `fixes` (есть `fix`) и `remaining`. Правки отсортируйте по `fix.range[0]`, затем `fix.range[1]`.',
    'Собирайте `output` слева направо: `lastPos = -Infinity`; для каждой правки, если `lastPos >= start`, — в `remaining`, иначе допишите `text.slice(Math.max(0, lastPos), start)` и `fix.text`.',
    'Не забудьте хвост `text.slice(Math.max(0, lastPos))` и сортировку остатка по `line`, затем `column`.',
  ],
});

// ---------------------------------------------------------------------------
// 6. preferDot (M)
// ---------------------------------------------------------------------------

export const preferDotExercise = exercise({
  id: 'quality-ast-prefer-dot',
  title: 'preferDot: правило с автоисправлением',
  level: 'M',
  starter: String.raw`
// Правило с автоисправлением: в meta обязательно fixable: 'code', а в context.report передаётся fix(fixer).
// fix возвращает правку — например, fixer.replaceTextRange([от, до], 'новый текст'); сам текст файла менять не нужно.
//
// Напишите правило preferDot: obj['name'] → obj.name.
//   Сообщаем, если MemberExpression:
//     • computed (со скобками), не optional (не obj?.['name']);
//     • property — Literal со строкой, которая годится в имя: /^[A-Za-z_$][A-Za-z0-9_$]*$/ (буквы, цифры, _ и $, не с цифры).
//   НЕ сообщаем: a.b, a['b-c'] (дефис), a[b] (переменная), a[0] (число), a?.['b'] (необязательная цепочка).
//   Узел отчёта — property (литерал 'name'): колонка сообщения — начало кавычки.
//   messageId 'useDot', data { name } — шаблон уже в meta.messages: Используйте .{{ name }} вместо ['{{ name }}'].
//   Исправление: заменить текст от конца object до конца всего MemberExpression на '.' + name.
//     a['b']  →  объект a занимает [0, 1], всё выражение [0, 6]  →  правка { range: [1, 6], text: '.b' }.
//   (Почему не replaceText(node, …): тогда пришлось бы заново печатать и сам объект — а он может быть длинным и содержать комментарии.)
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

const preferDot = {
  meta: {
    type: 'suggestion',
    messages: { useDot: "Используйте .{{ name }} вместо ['{{ name }}']." },
    schema: [],
  },
  create(context) {
    return {};
  },
};
`,
  solution: String.raw`
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

const preferDot = {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    messages: { useDot: "Используйте .{{ name }} вместо ['{{ name }}']." },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        const prop = node.property;
        if (!node.computed || node.optional) return;
        if (prop.type !== 'Literal' || typeof prop.value !== 'string' || !IDENTIFIER.test(prop.value)) return;
        context.report({
          node: prop,
          messageId: 'useDot',
          data: { name: prop.value },
          fix(fixer) {
            return fixer.replaceTextRange([node.object.range[1], node.range[1]], '.' + prop.value);
          },
        });
      },
    };
  },
};
`,
  tests: String.raw`
${FX_N}
${FX_DOT}
${ENGINE_HELPERS}
${CREATE_LINTER_CODE}
${APPLY_FIXES_CODE}
${LINT_HELPER}

it('находит только годные для точки строки в скобках; позиция — начало литерала', () => {
  const messages = lint(preferDot, ast_DOT(), SRC_DOT);
  expect(messages.map(where)).toEqual([
    "1:3 Используйте .b вместо ['b'].",
    "5:3 Используйте .h вместо ['h'].",
    "5:8 Используйте .i вместо ['i'].",
    "6:9 Используйте .log вместо ['log'].",
  ]);
  for (const m of messages) expect(m.messageId).toBe('useDot');
});

it('правка заменяет «скобки со строкой» на «.имя»: диапазон от конца объекта до конца выражения', () => {
  const [first] = lint(preferDot, ast_DOT(), SRC_DOT);
  expect(first.fix).toEqual({ range: [1, 6], text: '.b' });
});

it('правило объявляет meta.fixable (иначе линтер отвергнет fix)', () => {
  expect(preferDot.meta.fixable).toBe('code');
});

it('после одного прохода: вложенный g["h"]["i"] исправлен наполовину (правки касаются друг друга)', () => {
  const messages = lint(preferDot, ast_DOT(), SRC_DOT);
  const result = applyFixes(SRC_DOT, messages);
  expect(result.fixed).toBe(true);
  expect(result.output).toBe(["a.b;", "x['y-z'];", "c[d];", "e?.['f'];", "g.h['i'];", "console.log(1);", "k[0];"].join('\n'));
  expect(result.messages).toHaveLength(1);
  expect(result.messages[0].message).toBe("Используйте .i вместо ['i'].");
});

it('необязательная цепочка, дефис, переменная и число не трогаются', () => {
  const messages = lint(preferDot, ast_DOT(), SRC_DOT);
  const lines = messages.map((m) => m.line);
  expect(lines).not.toContain(2);
  expect(lines).not.toContain(3);
  expect(lines).not.toContain(4);
  expect(lines).not.toContain(7);
});
`,
  walkthrough: {
    steps: [
      { title: 'Какие обращения подходят', text: 'Нам нужен `MemberExpression` в скобках (`computed`), не необязательный (`optional`), со строковым литералом, годным в имя. Регулярка `IDENTIFIER` отсекает `\'b-c\'` и `\'1x\'`. Все остальные случаи правило молча пропускает.' },
      { title: 'Куда сообщать', text: 'Узел отчёта — `property`, то есть литерал `\'b\'`: тогда редактор подчеркнёт именно его, а колонка сообщения будет началом кавычки.' },
      { title: 'Какой диапазон менять', text: 'Заменять нужно «скобки со строкой» — от конца `node.object` до конца всего выражения. Для `a[\'b\']` это `[1, 6]`, новый текст — `.b`. Менять весь `node` нельзя: пришлось бы заново записывать объект, а он может быть длинным, содержать вызовы и комментарии.', code: "fix(fixer) {\n  return fixer.replaceTextRange([node.object.range[1], node.range[1]], '.' + prop.value);\n}" },
      { title: 'fixable', text: 'Правило, возвращающее `fix`, обязано объявить `meta.fixable: \'code\'`. Если забыть — линтер выбросит ошибку «Fixable rules must set the `meta.fixable` property» при первом же срабатывании.' },
    ],
    mistakes: [
      'Забыть `fixable: \'code\'` в `meta`: линтер выбросит ошибку.',
      'Заменять `fixer.replaceText(node, …)` текстом, собранным вручную: пропадут комментарии внутри объекта, а длинный объект придётся печатать заново.',
      'Не проверить `optional`: `a?.[\'b\']` превратится в `a.b` и потеряет защиту от `undefined`, то есть изменит поведение программы.',
      'Принимать любую строку: `a[\'b-c\']` превратится в `a.b-c` — разность двух переменных, а не обращение к свойству.',
    ],
  },
  hints: [
    'Подписка `MemberExpression(node)`; сначала отсеките всё, что не подходит (`!node.computed`, `node.optional`, не строковый `Literal`, не проходит `IDENTIFIER`).',
    'Отчёт: `context.report({ node: prop, messageId: \'useDot\', data: { name: prop.value }, fix(fixer) { … } })`.',
    'Правка: `fixer.replaceTextRange([node.object.range[1], node.range[1]], \'.\' + prop.value)`. Не забудьте `fixable: \'code\'` в `meta`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const astCommentsQuiz = quiz({
  id: 'quality-ast-comments-quiz',
  level: 'J',
  question: 'В файле две строки. Сколько узлов CallExpression с вызовом console.log увидит правило, которое слушает CallExpression?',
  code: `// TODO: убрать console.log(1)
const msg = "console.log(1)";`,
  options: [
    { text: '0', correct: true, explain: 'Комментарий в дерево не входит: парсер складывает комментарии в отдельный список. Строка в кавычках — узел Literal со значением-текстом, а не вызов. Ни одного узла CallExpression здесь нет, поэтому правило молчит. Поиск по тексту (grep) нашёл бы обе строки — в этом и разница.' },
    { text: '1 — в комментарии', explain: 'Комментарии не входят в дерево узлов (в AST они хранятся отдельным списком), поэтому правило, слушающее узлы, их не видит.' },
    { text: '1 — в строке', explain: 'Строка в кавычках — это узел Literal. Парсер не разбирает содержимое строки как код, вызова там нет.' },
    { text: '2', explain: 'Ни комментарий, ни строка не содержат узла CallExpression. Для текста внутри них нужно специальное правило по комментариям или литералам, а не по вызовам.' },
  ],
});

export const visitOrderQuiz = quiz({
  id: 'quality-ast-visit-order-quiz',
  level: 'M',
  question: 'Правило объявило CallExpression и CallExpression:exit, оба пишут в журнал «вход имя» / «выход имя» (имя — функция, которую вызывают). В каком порядке записи для кода ниже?',
  code: `a(b(1));`,
  options: [
    { text: 'вход a, вход b, выход b, выход a', correct: true, explain: 'Обход в глубину: вошли во внешний вызов a(…), внутри него нашли вызов b(1), вошли и вышли из него, и только потом вышли из a(…). Выход — после всех потомков.' },
    { text: 'вход a, выход a, вход b, выход b', explain: 'Так было бы для двух соседних вызовов a(); b(); — они не вложены. Здесь b(1) лежит внутри arguments вызова a, поэтому выход из a — после b.' },
    { text: 'вход a, вход b, выход a, выход b', explain: 'Выход из внешнего узла не может случиться раньше, чем закончится его потомок: обход возвращается вверх по цепочке, как выход из вложенных функций.' },
    { text: 'вход b, вход a, выход a, выход b', explain: 'Обход идёт сверху вниз: внешний узел a(…) встречается раньше внутреннего b(1).' },
  ],
});

export const fixOverlapQuiz = quiz({
  id: 'quality-ast-fix-overlap-quiz',
  level: 'M',
  question: 'Правило prefer-dot даёт две правки: для g["h"] — диапазон [1, 6], для всего g["h"]["i"] — диапазон [6, 11]. Что окажется в файле после одного запуска eslint --fix?',
  code: `g['h']['i'];`,
  options: [
    { text: 'g.h.i — ESLint повторяет проход, пока есть исправления', correct: true, explain: 'За один проход применяется только первая правка: конец первой (6) равен началу второй (6), для линтера это «пересечение». Вторая откладывается, ESLint запускает проверку заново (до 10 проходов), правило срабатывает снова на g.h["i"], и вторая правка применяется. Итог в файле — g.h.i. Проверено на настоящем ESLint 10.' },
    { text: "g.h['i'] — остановится после первого прохода", explain: 'После первого прохода действительно получится g.h[\'i\'], но --fix на этом не заканчивается: если остались правки, ESLint делает ещё проходы (максимум 10).' },
    { text: "g['h']['i'] — конфликтующие правки отбрасываются обе", explain: 'Применяется ближайшая к началу файла правка, отбрасывается только та, что мешает ей. Файл меняется.' },
    { text: 'Ошибка: правки конфликтуют', explain: 'Конфликт правок — штатная ситуация, ошибки нет: линтер откладывает мешающую правку и делает ещё один проход.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const astLab = lab({
  id: 'quality-ast-lab',
  title: 'Дерево разбора и собственный плагин ESLint',
  level: 'M',
  goal: 'увидеть настоящее дерево разбора через парсер espree, написать плагин ESLint 10 с двумя правилами (запрет console.log и автоисправление obj["name"] → obj.name), подключить его через flat config, увидеть свои правки в --fix, покрыть правила тестами RuleTester и сравнить плагин с готовым no-restricted-syntax.',
  requires: ['Node.js 20+', 'npm', 'терминал bash или zsh', 'доступ в интернет (пакеты скачиваются)'],
  steps: [
    {
      title: 'Пустой проект и инструменты',
      text: 'Создаём папку, проект Node и ставим два пакета: `eslint` (сам линтер) и `espree` — парсер, которым ESLint разбирает код в дерево (отдельным пакетом он нужен нам, чтобы смотреть дерево глазами). `npm pkg set type=module` включает `import`/`export` в файлах `.js` и `.mjs`. Папки `rules` и `src` понадобятся дальше. Последние две команды печатают версии.',
      commands: `
mkdir ast-lab
cd ast-lab
npm init -y
npm pkg set type=module
npm install --save-dev eslint espree
mkdir -p rules src
npx eslint --version
node -e "import('espree').then((m) => console.log('espree', m.version))"
`,
      expected: 'две последние строки — версии: `v10.14.0` (у вас может быть новее) и `espree 11.x.y`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд:',
        rules: [
          { re: '^v\\d+\\.\\d+\\.\\d+', fail: 'Нет строки с версией ESLint вида `v10.14.0`. Проверь, что `npm install` завершился без ошибок.' },
          { re: '^espree \\d+\\.\\d+\\.\\d+', fail: 'Нет строки `espree X.Y.Z`: пакет espree не установился или команда `node -e` набрана с ошибкой.' },
        ],
        reject: [{ re: 'ERR!|command not found', fail: 'Установка не удалась — прочитай первую строку с `ERR!` выше.' }],
        sample: `
v10.14.0
espree 11.2.0
`,
      },
      hints: ['Если `npm install` пишет про «vulnerabilities» — это отчёт `npm audit`, для лабы он не важен.'],
    },
    {
      title: 'Печатаем дерево сами',
      text: 'Файл `tree.mjs` читает файл с кодом, просит `espree` построить дерево и печатает его отступами: сначала сам узел (`тип`, у `Identifier` — имя, у `Literal` — текст значения), в квадратных скобках — диапазон `range` (с какого по какой символ узел занимает в тексте), перед типом — имя поля, в котором ребёнок лежит у родителя. Это тот же обход «в глубину», что вы писали в задаче `walk`. Создайте файл и запустите на однострочной программе.',
      file: {
        path: 'tree.mjs',
        code: `import { readFileSync } from 'node:fs';
import * as espree from 'espree';

const code = readFileSync(process.argv[2], 'utf8');
const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', range: true });

function show(node, depth = 0, label = '') {
  const detail = node.type === 'Identifier' ? ' ' + node.name : node.type === 'Literal' ? ' ' + node.raw : '';
  console.log('  '.repeat(depth) + label + node.type + detail + '  [' + node.range + ']');
  for (const [key, value] of Object.entries(node)) {
    for (const child of Array.isArray(value) ? value : [value]) {
      if (child && typeof child.type === 'string') show(child, depth + 1, key + ': ');
    }
  }
}

show(ast);
`,
      },
      commands: `
echo "console.log(1);" > one.js
node tree.mjs one.js
`,
      expected: 'дерево из семи строк: `Program`, `ExpressionStatement`, `CallExpression`, `MemberExpression` с двумя `Identifier` (`console` и `log`) и `Literal 1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node tree.mjs one.js`:',
        rules: [
          { re: 'callee: MemberExpression\\s+\\[0,11\\]', fail: 'Нет строки `callee: MemberExpression  [0,11]` — `console.log` занимает символы с 0 по 11. Проверь, что в `one.js` ровно `console.log(1);`.' },
          { re: 'object: Identifier console\\s+\\[0,7\\]', fail: 'Нет `object: Identifier console  [0,7]`.' },
          { re: 'property: Identifier log\\s+\\[8,11\\]', fail: 'Нет `property: Identifier log  [8,11]`.' },
          { re: 'arguments: Literal 1\\s+\\[12,13\\]', fail: 'Нет `arguments: Literal 1  [12,13]`.' },
        ],
        reject: [{ re: 'SyntaxError|Error:', fail: 'Скрипт упал. Прочитай сообщение: чаще всего это опечатка в `tree.mjs` или нет файла `one.js`.' }],
        sample: `
Program  [0,16]
  body: ExpressionStatement  [0,15]
    expression: CallExpression  [0,14]
      callee: MemberExpression  [0,11]
        object: Identifier console  [0,7]
        property: Identifier log  [8,11]
      arguments: Literal 1  [12,13]
`,
      },
      hints: ['`Cannot find module espree` — вы не в папке `ast-lab` или пакет не установился: выполните `npm install` ещё раз.'],
    },
    {
      title: 'Что в дереве есть, а чего нет',
      text: 'Теперь файл из трёх строк: комментарий со словами «console.log», строка с этими же словами и настоящий вызов, записанный через скобки. Поиск по тексту (grep) нашёл бы `console.log` в первых двух строках, а в третьей не нашёл бы вовсе. Посмотрим, что видит дерево.',
      commands: `
cat > two.js <<'EOF'
// console.log(1) — старый вызов
const msg = 'console.log(1)';
console['log'](msg);
EOF
node tree.mjs two.js
`,
      expected: 'в выводе нет ни слова про комментарий; строка — `Literal`; вызов в третьей строке — `CallExpression`, у которого `property` — `Literal \'log\'`, а не `Identifier`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node tree.mjs two.js`:',
        rules: [
          { re: "init: Literal 'console\\.log\\(1\\)'", fail: 'Строка `const msg = ...` должна дать `init: Literal ...`. Проверь содержимое `two.js`.' },
          { re: "property: Literal 'log'", fail: "В третьей строке `console['log']` свойство — `Literal 'log'`. Если у вас `Identifier log`, в файле записано `console.log` без скобок." },
          { re: 'CallExpression', fail: 'Нет узла `CallExpression` — вызова `console[...](msg)`.' },
        ],
        reject: [{ re: 'property: Identifier log', fail: 'Свойство `log` должно быть литералом (в скобках). Проверь третью строку `two.js`.' }],
        sample: `
Program  [0,84]
  body: VariableDeclaration  [33,62]
    declarations: VariableDeclarator  [39,61]
      id: Identifier msg  [39,42]
      init: Literal 'console.log(1)'  [45,61]
  body: ExpressionStatement  [63,83]
    expression: CallExpression  [63,82]
      callee: MemberExpression  [63,77]
        object: Identifier console  [63,70]
        property: Literal 'log'  [71,76]
      arguments: Identifier msg  [78,81]
`,
      },
      hints: ['Если heredoc не сработал, создайте `two.js` вручную в редакторе: три строки из шага.'],
    },
    {
      title: 'Проверьте себя по дереву',
      text: 'Посмотрите на вывод предыдущего шага.',
      check: {
        type: 'question',
        question: 'Сколько узлов `CallExpression` в дереве файла `two.js` и какой из трёх «console.log» в тексте — настоящий вызов?',
        options: [
          { text: 'Один: только вызов в третьей строке, `console["log"](msg)`', correct: true, explain: 'Комментарий не попадает в дерево, строка — узел `Literal` (парсер не заглядывает внутрь кавычек). Единственный `CallExpression` — третья строка, хотя в ней слово «console.log» подряд не встречается.' },
          { text: 'Три: по одному на каждую строку, где написано `console.log`', explain: 'Дерево строится по грамматике языка, а не по тексту. Комментарий в него не входит, строка — просто значение.' },
          { text: 'Два: комментарий и вызов', explain: 'Комментарии парсер складывает в отдельный список, в дереве узлов их нет.' },
          { text: 'Ни одного: `console["log"]` — не вызов', explain: 'Вызов — любое выражение со скобками аргументов после callee, и записанное через `[...]` тоже. Это `CallExpression`, у которого `callee` — `MemberExpression` с `computed: true`.' },
        ],
      },
    },
    {
      title: 'Первое правило: no-console-log',
      text: 'Правило — это объект с `meta` и `create`. `create(context)` возвращает «подписки» на типы узлов; ESLint вызывает функцию каждый раз, когда обход встречает узел такого типа. Внутри мы проверяем форму `console.log(...)` и просим `context.report` сообщить о проблеме по ключу `messageId`. Вспомогательная `propertyName` понимает и `console.log`, и `console["log"]`. Создайте файл `rules/no-console-log.js`.',
      file: {
        path: 'rules/no-console-log.js',
        code: `// Имя свойства у obj.name или obj["name"]; для всего остального — null.
function propertyName(member) {
  const prop = member.property;
  if (!member.computed && prop.type === 'Identifier') return prop.name;
  if (member.computed && prop.type === 'Literal' && typeof prop.value === 'string') return prop.value;
  return null;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'запрещает console.log' },
    messages: { noLog: 'Не оставляйте console.log в коде.' },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== 'MemberExpression') return;
        if (callee.object.type !== 'Identifier' || callee.object.name !== 'console') return;
        if (propertyName(callee) !== 'log') return;
        context.report({ node, messageId: 'noLog' });
      },
    };
  },
};
`,
      },
      expected: 'файл создан; ничего запускать не нужно.',
    },
    {
      title: 'Плагин, конфиг и запуск',
      text: 'Плагин в ESLint — объект с полем `rules`: имя правила → правило. В flat config его регистрируют в `plugins` под любым именем-префиксом (`acme`), а правило включают как `acme/no-console-log`. Создаём `plugin.js`, `eslint.config.js` и пробный файл `src/demo.js`, запускаем линтер. Последняя команда печатает код выхода: ошибки (`error`) дают 1, и именно поэтому CI красный.',
      commands: `
cat > plugin.js <<'EOF'
import noConsoleLog from './rules/no-console-log.js';

export default {
  meta: { name: 'eslint-plugin-acme' },
  rules: { 'no-console-log': noConsoleLog },
};
EOF
cat > eslint.config.js <<'EOF'
import acme from './plugin.js';

export default [
  {
    files: ['src/**/*.js'],
    plugins: { acme },
    rules: { 'acme/no-console-log': 'error' },
  },
];
EOF
cat > src/demo.js <<'EOF'
const user = { name: 'Ann' };
console.log(user['name']);
console.warn('saved');
console['log']('done');
EOF
npx eslint src/demo.js
echo "exit=$?"
`,
      expected: 'две ошибки: `2:1` и `4:1` с текстом «Не оставляйте console.log в коде» и правилом `acme/no-console-log`; строка 3 (`console.warn`) не тронута; `exit=1`. Заметьте: форматтер ESLint убирает точку в конце сообщения.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод этого шага:',
        rules: [
          { re: '2:1\\s+error\\s+Не оставляйте console\\.log в коде\\s+acme/no-console-log', fail: 'Нет ошибки на `2:1`. Проверьте `eslint.config.js` (`files: [\'src/**/*.js\']`) и имя правила `acme/no-console-log`.' },
          { re: '4:1\\s+error\\s+Не оставляйте console\\.log в коде', fail: 'Вызов `console["log"]("done")` на строке 4 должен ловиться: проверьте функцию `propertyName` в правиле.' },
          { re: '^exit=1$', fail: 'Код выхода должен быть 1: правило включено как `error`.' },
        ],
        reject: [{ re: 'Could not find|TypeError|Cannot find', fail: 'ESLint не нашёл плагин или правило. Проверьте пути в `plugin.js` и имя правила в `eslint.config.js`.' }],
        sample: `

/work/ast-lab/src/demo.js
  2:1  error  Не оставляйте console.log в коде  acme/no-console-log
  4:1  error  Не оставляйте console.log в коде  acme/no-console-log

✖ 2 problems (2 errors, 0 warnings)

exit=1
`,
      },
      hints: ['`Cannot find module ./rules/no-console-log.js` — файл правила создан не в папке `rules` или названо иначе.', 'Если вывод пуст, проверьте, что запускаете из папки `ast-lab`, а `eslint.config.js` лежит в ней же.'],
    },
    {
      title: 'Правило с автоисправлением: prefer-dot',
      text: 'Второе правило превращает `obj["name"]` в `obj.name`. В `meta` обязателен `fixable: "code"`. В `report` передаётся `fix(fixer)`: функция возвращает **правку** — какой диапазон символов заменить и на что. Заменяем кусок от конца объекта (`node.object.range[1]`) до конца всего выражения (`node.range[1]`): это и есть «скобки со строкой». Сообщаем на литерале (`node: prop`), поэтому колонка — начало кавычки. Создайте файл, затем перепишите плагин и конфиг так, чтобы они включали оба правила (второе — как `warn`).',
      file: {
        path: 'rules/prefer-dot.js',
        code: `const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export default {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    messages: { useDot: "Используйте .{{ name }} вместо ['{{ name }}']." },
    schema: [],
  },
  create(context) {
    return {
      MemberExpression(node) {
        const prop = node.property;
        if (!node.computed || node.optional) return;
        if (prop.type !== 'Literal' || typeof prop.value !== 'string') return;
        if (!IDENTIFIER.test(prop.value)) return;
        context.report({
          node: prop,
          messageId: 'useDot',
          data: { name: prop.value },
          fix(fixer) {
            return fixer.replaceTextRange([node.object.range[1], node.range[1]], '.' + prop.value);
          },
        });
      },
    };
  },
};
`,
      },
      commands: `
cat > plugin.js <<'EOF'
import noConsoleLog from './rules/no-console-log.js';
import preferDot from './rules/prefer-dot.js';

export default {
  meta: { name: 'eslint-plugin-acme' },
  rules: { 'no-console-log': noConsoleLog, 'prefer-dot': preferDot },
};
EOF
cat > eslint.config.js <<'EOF'
import acme from './plugin.js';

export default [
  {
    files: ['src/**/*.js'],
    plugins: { acme },
    rules: { 'acme/no-console-log': 'error', 'acme/prefer-dot': 'warn' },
  },
];
EOF
npx eslint src/demo.js
`,
      expected: 'четыре замечания: две ошибки (`2:1`, `4:1`) и два предупреждения `acme/prefer-dot` (`2:18` и `4:9`); внизу строка «potentially fixable with the `--fix` option».',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод `npx eslint src/demo.js`:',
        rules: [
          { re: "2:18\\s+warning\\s+Используйте \\.name вместо \\['name'\\]\\s+acme/prefer-dot", fail: 'Нет предупреждения на `2:18`. Проверьте, что `prefer-dot` добавлен и в `plugin.js`, и в `eslint.config.js`.' },
          { re: "4:9\\s+warning\\s+Используйте \\.log вместо \\['log'\\]", fail: 'Нет предупреждения на `4:9`: проверьте условие `!node.computed || node.optional` и регулярку `IDENTIFIER`.' },
          { re: '4 problems \\(2 errors, 2 warnings\\)', fail: 'Должно быть 4 замечания: 2 ошибки и 2 предупреждения.' },
          { re: 'potentially fixable with the .--fix. option', fail: 'Нет строки про `--fix`: проверьте, что в `meta` правила есть `fixable: "code"` и `report` получает `fix`.' },
        ],
        sample: `

/work/ast-lab/src/demo.js
  2:1   error    Не оставляйте console.log в коде   acme/no-console-log
  2:18  warning  Используйте .name вместо ['name']  acme/prefer-dot
  4:1   error    Не оставляйте console.log в коде   acme/no-console-log
  4:9   warning  Используйте .log вместо ['log']    acme/prefer-dot

✖ 4 problems (2 errors, 2 warnings)
  0 errors and 2 warnings potentially fixable with the \`--fix\` option.
`,
      },
      hints: ['Ошибка «Fixable rules must set the `meta.fixable` property» — в `meta` правила `prefer-dot` забыли `fixable: "code"`.'],
    },
    {
      title: 'Что ESLint знает об исправлении',
      text: 'Исправление — не магия, а обычные данные в сообщении: `fix: { range, text }`. ESLint API (`new ESLint()` и `lintFiles`) возвращает те же сообщения, что печатает в терминал; напечатаем позицию и правку каждого. Создайте `messages.mjs` и запустите.',
      file: {
        path: 'messages.mjs',
        code: `import { ESLint } from 'eslint';

const eslint = new ESLint();
const [result] = await eslint.lintFiles(['src/demo.js']);
for (const m of result.messages) {
  console.log(m.ruleId, m.line + ':' + m.column, JSON.stringify(m.fix));
}
`,
      },
      commands: `
node messages.mjs
`,
      expected: 'четыре строки; у `acme/no-console-log` правки нет (`undefined`), у `acme/prefer-dot` — диапазон и новый текст: `{"range":[46,54],"text":".name"}` и `{"range":[87,94],"text":".log"}`. Диапазон `[46,54]` — это 8 символов `[\'name\']` вместе со скобками и кавычками: первая строка занимает 29 символов плюс перевод строки (30), затем `console.log(user` (16 символов) — итого `[` стоит на позиции 46.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node messages.mjs`:',
        rules: [
          { re: 'acme/no-console-log 2:1 undefined', fail: 'У правила без `fix` правки быть не должно (`undefined`).' },
          { re: 'acme/prefer-dot 2:18 \\{"range":\\[46,54\\],"text":"\\.name"\\}', fail: 'У `prefer-dot` на строке 2 должна быть правка `{"range":[46,54],"text":".name"}`. Если диапазон другой — проверьте файл `src/demo.js` (первая строка 29 символов).' },
          { re: 'acme/prefer-dot 4:9 \\{"range":\\[87,94\\],"text":"\\.log"\\}', fail: 'У `prefer-dot` на строке 4 должна быть правка `{"range":[87,94],"text":".log"}`.' },
        ],
        sample: `
acme/no-console-log 2:1 undefined
acme/prefer-dot 2:18 {"range":[46,54],"text":".name"}
acme/no-console-log 4:1 undefined
acme/prefer-dot 4:9 {"range":[87,94],"text":".log"}
`,
      },
      hints: ['Если число в `range` отличается, значит в `src/demo.js` другой текст (лишний пробел или иная первая строка) — правки считаются от начала файла.'],
    },
    {
      title: 'ESLint --fix',
      text: '`--fix` берёт все правки, применяет не пересекающиеся и печатает то, что исправить нельзя. Исправления `prefer-dot` применятся, а `console.log` — нет: у правила `no-console-log` правки нет, потому что автоматически «починить» лишний `console.log` без риска нельзя (удалить вызов — значит изменить поведение программы).',
      commands: `
npx eslint src/demo.js --fix
echo "exit=$?"
cat src/demo.js
`,
      expected: 'остались две ошибки `acme/no-console-log`; в файле `user.name` вместо `user["name"]` и `console.log("done")` вместо `console["log"]("done")`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод:',
        rules: [
          { re: '2 problems \\(2 errors, 0 warnings\\)', fail: 'После `--fix` должны остаться ровно 2 ошибки (`no-console-log`), предупреждений не должно быть.' },
          { re: '^console\\.log\\(user\\.name\\);$', fail: "В файле должна быть строка `console.log(user.name);`: `user['name']` заменилось на `user.name`." },
          { re: "^console\\.log\\('done'\\);$", fail: "В файле должна быть строка `console.log('done');`: `console['log']` заменилось на `console.log`." },
          { re: '^exit=1$', fail: 'Две ошибки остались, поэтому код выхода 1.' },
        ],
        sample: `

/work/ast-lab/src/demo.js
  2:1  error  Не оставляйте console.log в коде  acme/no-console-log
  4:1  error  Не оставляйте console.log в коде  acme/no-console-log

✖ 2 problems (2 errors, 0 warnings)

exit=1
const user = { name: 'Ann' };
console.log(user.name);
console.warn('saved');
console.log('done');
`,
      },
      hints: ['Если файл не изменился, проверьте, что запускаете с `--fix`, а `prefer-dot` не выключен в конфиге.'],
    },
    {
      title: 'Вложенный случай: несколько проходов',
      text: 'В `g["h"]["i"]` две правки, и они касаются друг друга: первая заканчивается там, где начинается вторая. Для ESLint это «пересечение», поэтому за один проход он применит только одну, а потом перезапустит проверку на новом тексте (проходов не больше десяти). Результат виден только в итоговом файле.',
      commands: `
echo "g['h']['i'];" > src/nested.js
npx eslint src/nested.js --fix
echo "exit=$?"
cat src/nested.js
`,
      expected: 'ESLint ничего не печатает про `nested.js` (всё исправлено), `exit=0`, а файл содержит `g.h.i;`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод:',
        rules: [
          { re: '^exit=0$', fail: 'Все замечания должны быть исправлены, код выхода 0.' },
          { re: '^g\\.h\\.i;$', fail: "В файле должно быть `g.h.i;`: ESLint делает несколько проходов. Если у вас `g.h['i'];`, проверьте версию ESLint (`npx eslint --version`)." },
        ],
        sample: `
exit=0
g.h.i;
`,
      },
    },
    {
      title: 'Тесты правил: RuleTester',
      text: '`RuleTester` — часть ESLint, она прогоняет правило по примерам. `valid` — код, на котором правило **молчит**; `invalid` — код, где оно **срабатывает**, с ожидаемыми ошибками (`messageId`, `line`, `column`, `data`) и, если есть правка, `output` — как должен выглядеть код после исправления. Подключаем к `node:test`, чтобы каждый пример шёл отдельной строкой. Создайте файл и запустите.',
      file: {
        path: 'rules.test.js',
        code: `import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import noConsoleLog from './rules/no-console-log.js';
import preferDot from './rules/prefer-dot.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester();

tester.run('no-console-log', noConsoleLog, {
  valid: ['console.warn(1);', 'logger.log(1);', 'const log = console.log;'],
  invalid: [
    { code: 'console.log(1);', errors: [{ messageId: 'noLog', line: 1, column: 1 }] },
    { code: "console['log'](1);", errors: [{ messageId: 'noLog' }] },
  ],
});

tester.run('prefer-dot', preferDot, {
  valid: ['a.b', "a['b-c']", 'a[b]', "a?.['b']", 'a[0]'],
  invalid: [
    {
      code: "a['b']",
      errors: [{ messageId: 'useDot', data: { name: 'b' } }],
      output: 'a.b',
    },
  ],
});
`,
      },
      commands: `
node --test rules.test.js
`,
      expected: 'список примеров с галочками; внизу `tests 11`, `pass 11`, `fail 0`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node --test rules.test.js` (последние строки):',
        rules: [
          { re: 'pass 11', fail: 'Должно пройти 11 примеров (`pass 11`). Если меньше — посмотрите, какой помечен крестиком.' },
          { re: 'fail 0', fail: 'Есть упавшие примеры (`fail` не ноль): прочитайте сообщение под списком.' },
        ],
        reject: [{ re: 'fail [1-9]', fail: 'Есть упавшие примеры: прочитайте сообщение под списком (часто это опечатка в `messageId` или ожидаемой колонке).' }],
        sample: `
  ✔ invalid (1.340792ms)
✔ prefer-dot (10.915375ms)
ℹ tests 11
ℹ suites 6
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 391.366875
`,
      },
      hints: ['Без двух строк `RuleTester.describe = describe; RuleTester.it = it;` тесты тоже работают, но Node покажет весь файл как один тест.'],
    },
    {
      title: 'Сломаем тест нарочно',
      text: 'Хороший тест должен падать, когда правило ведёт себя иначе. Скопируем тесты и в копии ожидаем вместо `a.b` результат `a.c`: RuleTester сравнит с настоящим выводом правила и покажет разницу. Команда `sed` делает замену в потоке и записывает результат в новый файл.',
      commands: `
sed "s/output: 'a.b'/output: 'a.c'/" rules.test.js > broken.test.js
node --test broken.test.js
echo "exit=$?"
`,
      expected: 'тест `a[\'b\']` помечен крестиком, в описании ошибки — `Output is incorrect.` и сравнение `\'a.b\' !== \'a.c\'`; `exit=1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод (нужны строки с ошибкой):',
        rules: [
          { re: 'Output is incorrect', fail: 'Нет сообщения `Output is incorrect.`. Проверьте, что в `broken.test.js` строка `output: \'a.c\'` (откройте файл).' },
          { re: "'a\\.b' !== 'a\\.c'", fail: "Нет сравнения `'a.b' !== 'a.c'`: RuleTester должен показать реальный результат исправления и ожидаемый." },
          { re: '^exit=1$', fail: 'Упавший тест даёт код выхода 1.' },
        ],
        sample: `
ℹ tests 11
ℹ suites 6
ℹ pass 10
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 326.800375

✖ failing tests:

test at node_modules/eslint/lib/rule-tester/rule-tester.js:1970:52
✖ a['b'] (4.408875ms)
  AssertionError [ERR_ASSERTION]: Output is incorrect.
  
  'a.b' !== 'a.c'
  
    generatedMessage: false,
    code: 'ERR_ASSERTION',
    actual: 'a.b',
    expected: 'a.c',
    operator: 'strictEqual',
    diff: 'simple',
    scenarioType: 'invalid',
    scenarioIndex: 0
  }
exit=1
`,
      },
      hints: ['На GNU/Linux и macOS команда `sed` с такой записью работает одинаково, на Windows запускайте в Git Bash или WSL.'],
    },
    {
      title: 'Без плагина: no-restricted-syntax',
      text: 'Прежде чем писать плагин, проверьте готовое правило `no-restricted-syntax`: ему можно передать **селектор** — короткую запись «какие узлы дерева запретить», похожую на CSS. `CallExpression[callee.object.name=\'console\'][callee.property.name=\'log\']` читается так: узел `CallExpression`, у которого `callee.object.name` равно `console` и `callee.property.name` равно `log`. Попробуем на файле из трёх строк. Флаг `-c` указывает другой файл конфигурации.',
      commands: `
cat > eslint.selector.config.js <<'EOF'
export default [
  {
    files: ['src/**/*.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='console'][callee.property.name='log']",
          message: 'Не оставляйте console.log в коде.',
        },
      ],
    },
  },
];
EOF
cat > src/sel.js <<'EOF'
console.log(1);
console.warn(2);
console['log'](3);
EOF
npx eslint -c eslint.selector.config.js src/sel.js
`,
      expected: 'одна ошибка на `1:1`: правило `no-restricted-syntax` поймало `console.log(1)`, но **не поймало** `console["log"](3)` на строке 3.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: '1:1\\s+error\\s+Не оставляйте console\\.log в коде\\s+no-restricted-syntax', fail: 'Нет ошибки на `1:1`. Проверьте селектор и файл `src/sel.js`.' },
          { re: '1 problem \\(1 error, 0 warnings\\)', fail: 'Ожидается ровно одно замечание: строка 3 селектором не ловится.' },
        ],
        sample: `

/work/ast-lab/src/sel.js
  1:1  error  Не оставляйте console.log в коде  no-restricted-syntax

✖ 1 problem (1 error, 0 warnings)
`,
      },
      hints: ['Если замечаний 0, проверьте, что запускаете именно с `-c eslint.selector.config.js`.'],
    },
    {
      title: 'Почему селектор пропустил строку 3?',
      text: 'Вспомните вывод `tree.mjs` для `two.js` (шаг 3).',
      check: {
        type: 'question',
        question: 'Почему селектор `[callee.property.name=\'log\']` не поймал `console["log"](3)`?',
        options: [
          { text: 'В скобках свойство — `Literal` со значением в поле `value`; поля `name` у него нет, селектор не совпадает', correct: true, explain: 'У `Identifier` (запись через точку) строка лежит в `name`, у `Literal` (запись в скобках) — в `value`. Селектор проверяет `name`, поэтому вариант со скобками не видит. Чтобы поймать оба, нужен второй селектор `[callee.property.value=\'log\']` — или собственное правило, как наше.' },
          { text: 'Селекторы вообще не работают с массивами аргументов', explain: 'Дело не в аргументах: проверка идёт по `callee.property`. Строка 3 отличается именно формой свойства.' },
          { text: 'ESLint пропускает файлы, где больше одного замечания', explain: 'Лимита замечаний на файл нет. Проблема в том, что селектор не совпал с узлом.' },
          { text: 'Строка 3 стоит после `console.warn`, и ESLint останавливается на первом найденном', explain: 'ESLint не останавливается после первого замечания, обход идёт до конца файла.' },
        ],
      },
    },
    {
      title: 'Чиним селекторами',
      text: '`no-restricted-syntax` принимает несколько записей. Добавим вторую — для варианта со скобками (`value` вместо `name`).',
      commands: `
cat > eslint.selector.config.js <<'EOF'
export default [
  {
    files: ['src/**/*.js'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "CallExpression[callee.object.name='console'][callee.property.name='log']",
          message: 'Не оставляйте console.log в коде.',
        },
        {
          selector: "CallExpression[callee.object.name='console'][callee.property.value='log']",
          message: 'Не оставляйте console.log в коде.',
        },
      ],
    },
  },
];
EOF
npx eslint -c eslint.selector.config.js src/sel.js
`,
      expected: 'две ошибки: на `1:1` и на `3:1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: '1:1\\s+error', fail: 'Нет ошибки на `1:1`.' },
          { re: '3:1\\s+error', fail: 'Нет ошибки на `3:1`: второй селектор должен сравнивать `callee.property.value`, а не `name`.' },
          { re: '2 problems \\(2 errors, 0 warnings\\)', fail: 'Ожидается 2 ошибки.' },
        ],
        sample: `

/work/ast-lab/src/sel.js
  1:1  error  Не оставляйте console.log в коде  no-restricted-syntax
  3:1  error  Не оставляйте console.log в коде  no-restricted-syntax

✖ 2 problems (2 errors, 0 warnings)
`,
      },
    },
    {
      title: 'Плагин или селектор?',
      text: 'Теперь вы видели оба пути на одной задаче.',
      check: {
        type: 'question',
        question: 'Правило команды: «запрещено вызывать fetch напрямую в папке src/features, нужно использовать api.get». Что выбрать?',
        options: [
          { text: 'Селектор в `no-restricted-syntax` (например, `CallExpression[callee.name=\'fetch\']`) с понятным `message`', correct: true, explain: 'Условие описывается формой узла, логики и автоисправления не нужно — ровно тот случай, ради которого создан `no-restricted-syntax`. Файлы ограничиваются через `files` в конфиге. Плагин здесь — лишний код, который нужно поддерживать.' },
          { text: 'Свой плагин с правилом, потому что без плагина нельзя запретить вызов', explain: 'Можно: селектор делает это одной строкой конфига. Плагин оправдан, когда нужна логика (сравнение двух мест в коде, настройки, подстановка данных в сообщение) или автоисправление.' },
          { text: 'Codemod, который удалит все вызовы `fetch`', explain: 'Codemod — это разовая массовая правка существующего кода; правило нужно, чтобы запретить новые нарушения. Они дополняют друг друга, а не заменяют.' },
          { text: 'Ничего: ESLint не умеет запрещать вызовы функций', explain: 'Умеет: для этого есть и `no-restricted-syntax`, и `no-restricted-globals`, и `no-restricted-properties`.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf ast-lab`,
});
