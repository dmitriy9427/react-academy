// Мутационная проверка тестов задач: портит строки решения, которые пишет ученик (`>=` → `>`, `&&` → `||`, удаление
// оператора…), и показывает мутантов, которых тесты не поймали. Не все выжившие — дыры: границы эпсилонов, порядок
// в стабильной сортировке и подстраховка (бисекция после шага Ньютона) часто эквивалентны. Смотреть глазами.
//
// Запуск: cp docs/snippets/mutate.mts mutate.tmp.mts && OUT=<scratchpad>/mut.txt MODS='37|51' npx vite-node mutate.tmp.mts
// затем удалить mutate.tmp.mts. Результат — в OUT, строки «задача убито/всего» и выжившие.
// При падении или зависании (нехватка памяти, вечный цикл у мутанта) перезапустить с тем же OUT: все начатые задачи
// пропускаются. Задача со строкой «> …» без результата — не проверена. Для нового прогона удалить OUT.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { runTests } from './src/engine/harness';
import { transpile } from './src/engine/transpile';

const OUT = process.env.OUT!;
const all = import.meta.glob<Record<string, any>>('./content/*/*.ex.ts');
const dirs = new RegExp('^\\./content/(' + (process.env.MODS ?? '22|23|24|25|33|37|50|51|52|53') + ')-');
const CAP = 30;

const OPS: [RegExp, string][] = [
  [/>=/g, '>'], [/<=/g, '<'], [/ > /g, ' >= '], [/ < /g, ' <= '],
  [/===/g, '!=='], [/!==/g, '==='], [/&&/g, '||'], [/\|\|/g, '&&'],
  [/ \+ 1\b/g, ' + 2'], [/ - 1\b/g, ' - 2'], [/ \+ /g, ' - '], [/ - /g, ' + '], [/ \* /g, ' / '], [/ \/ /g, ' * '],
  [/Math\.min/g, 'Math.max'], [/Math\.max/g, 'Math.min'], [/Math\.floor/g, 'Math.ceil'], [/Math\.ceil/g, 'Math.floor'],
  [/\.shift\(\)/g, '.pop()'], [/\.sort\(\)/g, ''], [/\btrue\b/g, 'false'], [/\bfalse\b/g, 'true'],
];
const SKIP = /^\s*(\/\/|\*|\/\*)/;
const GUARD = `let __n = 0; const __g = () => { if (++__n > 2000000) throw new Error('LOOP'); };\n`;
const guard = (code: string) => GUARD + code
  .replace(/\bwhile\s*\(/g, 'while (__g(), ')
  .replace(/\bfor\s*\(([^;()\n]*);([^;\n]*);/g, (_, a, b) => `for (${a}; __g(), ${b.trim() || 'true'};`);

interface Mutant { line: number; before: string; after: string; code: string }

function mutants(def: any): Mutant[] {
  const starter = new Set(def.starter.split('\n').map((l: string) => l.trim()));
  const lines: string[] = def.solution.split('\n');
  const out: Mutant[] = [];
  lines.forEach((text, i) => {
    if (!text.trim() || starter.has(text.trim()) || SKIP.test(text)) return;
    const code = text.replace(/\/\/.*$/, '');
    const isLoopHead = /^\s*(for|while)\b/.test(text) && !/\{\s*$/.test(code);
    if (isLoopHead) return;
    for (const [re, to] of OPS) {
      for (const m of code.matchAll(re)) {
        const after = code.slice(0, m.index) + to + code.slice(m.index! + m[0].length);
        out.push({ line: i, before: text.trim(), after: after.trim(), code: [...lines.slice(0, i), after, ...lines.slice(i + 1)].join('\n') });
      }
    }
    // удалить оператор целиком
    if (/;\s*$/.test(code) && !/^\s*(const|let|var|return|throw|function|break|continue|\})/.test(code) && !/^\s*(for|while|if|else)\b/.test(code)) {
      out.push({ line: i, before: text.trim(), after: '(строка удалена)', code: [...lines.slice(0, i), '', ...lines.slice(i + 1)].join('\n') });
    }
  });
  if (out.length <= CAP) return out;
  const step = out.length / CAP;
  return Array.from({ length: CAP }, (_, k) => out[Math.floor(k * step)]);
}

// Перезапуск после падения: всё, что уже начато, пропускаем (упавшая задача так и останется без результата).
const started = new Set(existsSync(OUT) ? readFileSync(OUT, 'utf8').split('\n').filter((l) => l.startsWith('> ')).map((l) => l.slice(2)) : []);
// Мутант может бросить вне теста: такое не должно убивать весь прогон.
process.on('unhandledRejection', () => {});
process.on('uncaughtException', () => {});
let total = 0, killed = 0;
for (const [p, l] of Object.entries(all).sort()) {
  if (!dirs.test(p)) continue;
  const defs = await l();
  for (const [name, def] of Object.entries<any>(defs)) {
    if (def?.type !== 'exercise' || def.env === 'react' || def.env === 'types') continue;
    const prepare = (s: string) => (def.lang === 'ts' ? transpile(s, { modules: false }) : s);
    const tests = prepare(def.tests);
    if (started.has(`${p.slice(10)}#${name}`)) continue;
    const ms = mutants(def);
    appendFileSync(OUT, `> ${p.slice(10)}#${name}\n`);
    const alive: Mutant[] = [];
    for (const m of ms) {
      total++;
      let dead = true;
      try {
        const res = await runTests(guard(prepare(m.code)), tests, { testTimeoutMs: 400 });
        dead = !!res.error || !res.tests?.length || res.tests.some((t) => !t.passed);
      } catch { dead = true; }
      if (dead) killed++; else alive.push(m);
    }
    const tag = p.slice(10).replace('.ex.ts', '') + '#' + name;
    appendFileSync(OUT, `\n${tag} ${ms.length - alive.length}/${ms.length}\n` + alive.map((m) => `  - ${m.before}\n    → ${m.after}`).join('\n') + (alive.length ? '\n' : ''));
  }
}
appendFileSync(OUT, `\nИТОГО убито ${killed}/${total}\n`);
console.log(`done ${killed}/${total}`);
process.exit(0);
