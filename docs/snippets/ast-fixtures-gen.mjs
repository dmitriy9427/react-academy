// Снимает деревья настоящим парсером espree и печатает их в формате, который используют тесты уроков 24/02+:
//   N(тип, [начало, конец], [строка, колонка, строка_конца, колонка_конца], { остальные поля })
// Запуск (в scratchpad, не в репозитории): npm i espree; node ast-fixtures-gen.mjs > fx.ts
// В .ex.ts каждое дерево кладут в const FX_ИМЯ = String.raw`…` и подставляют в тесты как ${FX_ИМЯ}
// вместе с помощником N (см. FX_N в content/24-quality/02-ast-eslint-rule.ex.ts).
import * as espree from 'espree';

const SOURCES = {
  CONSOLE: 'console.log(1);',
  DECL: 'const a = f(b, 2);',
};

const emit = (v) => {
  if (Array.isArray(v)) return '[' + v.map(emit).join(',') + ']';
  if (v && typeof v === 'object') {
    if (typeof v.type === 'string' && v.range) {
      const { type, range, loc, start, end, ...rest } = v;
      const props = Object.entries(rest).map(([k, val]) => `${k}:${emit(val)}`).join(',');
      return `N(${JSON.stringify(type)},[${range}],[${loc.start.line},${loc.start.column},${loc.end.line},${loc.end.column}],{${props}})`;
    }
    throw new Error('unexpected object ' + JSON.stringify(v)); // regex, bigint и т. п. — не поддерживаются
  }
  return JSON.stringify(v);
};

for (const [name, src] of Object.entries(SOURCES)) {
  const ast = espree.parse(src, { ecmaVersion: 'latest', sourceType: 'module', loc: true, range: true });
  console.log('const FX_' + name + ' = String.raw`const SRC_' + name + ' = ' + JSON.stringify(src) + ';\nconst ast_' + name + ' = () => ' + emit(ast) + ';`;\n');
}
