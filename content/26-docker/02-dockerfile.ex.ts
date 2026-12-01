import { exercise, lab, quiz } from '../../src/data/types';
import { HAS_CODE, PARSE_DOCKERFILE_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Там, где в тексте нужен знак $ с фигурной скобкой, контракт вынесен в обычную строку с экранированием.


// ---------------------------------------------------------------------------
// 1. parseDockerfile (M)
// ---------------------------------------------------------------------------


export const parseDockerfileExercise = exercise({
  id: 'docker-parse-dockerfile',
  title: 'parseDockerfile: из текста — в список инструкций',
  level: 'M',
  starter: String.raw`
// Dockerfile — текстовый файл: каждая инструкция (FROM, RUN, COPY…) стоит в начале строки, дальше её аргументы.
// parseDockerfile(text) -> массив { name, args, line } в порядке файла:
//   name — имя инструкции ЗАГЛАВНЫМИ буквами (from и FROM — одно и то же);
//   args — аргументы одной строкой, без пробелов по краям;
//   line — номер строки (с единицы), на которой инструкция НАЧИНАЕТСЯ.
//
// Правила:
//   • Пустые строки и строки, первое непробельное слово которых начинается с «#», — комментарии, пропускаются.
//     «#» в середине инструкции (RUN echo "# не комментарий") комментарием не считается.
//   • Строка, которая заканчивается обратным слэшем «\» (пробелы после него допустимы), продолжается на следующей строке.
//     Части склеиваются через ОДИН пробел, у каждой части пробелы по краям убираются, а сам «\» выбрасывается.
//     Пустые строки и комментарии ВНУТРИ продолжения пропускаются и склейку не прерывают.
//     Если слэш стоит на последней строке файла — инструкция просто заканчивается.
//   • Строки могут оканчиваться на \r\n (Windows) и быть с отступом.
//   • Имя инструкции не из списка — Error('unknown instruction: ИМЯ at line N'), где ИМЯ заглавными, N — строка начала.
//     Известные: FROM RUN CMD LABEL MAINTAINER EXPOSE ENV ADD COPY ENTRYPOINT VOLUME USER WORKDIR ARG ONBUILD STOPSIGNAL HEALTHCHECK SHELL.
//   • Инструкция без аргументов — Error('missing arguments: ИМЯ at line N').
function parseDockerfile(text) {
  return [];
}
`,
  solution: PARSE_DOCKERFILE_CODE,
  tests: String.raw`
const lines = (...rows) => rows.join('\n');

it('простой файл: имя заглавными, аргументы, номера строк', () => {
  const text = lines('FROM node:22-alpine', 'WORKDIR /app', 'copy . .', 'CMD ["node", "server.js"]');
  expect(parseDockerfile(text)).toEqual([
    { name: 'FROM', args: 'node:22-alpine', line: 1 },
    { name: 'WORKDIR', args: '/app', line: 2 },
    { name: 'COPY', args: '. .', line: 3 },
    { name: 'CMD', args: '["node", "server.js"]', line: 4 },
  ]);
});

it('комментарии и пустые строки пропускаются, но считаются в номерах строк', () => {
  const text = lines('# syntax=docker/dockerfile:1', '', 'FROM alpine', '   # комментарий с отступом', '', 'RUN echo hi');
  expect(parseDockerfile(text).map((x) => x.line)).toEqual([3, 6]);
});

it('«#» внутри инструкции — не комментарий', () => {
  expect(parseDockerfile('RUN echo "# not a comment"')[0].args).toBe('echo "# not a comment"');
  expect(parseDockerfile('RUN echo hi # хвост')[0].args).toBe('echo hi # хвост');
});

it('продолжение строк через обратный слэш склеивается через один пробел', () => {
  const text = lines('RUN apt-get update && \\', '    apt-get install -y curl \\', '    git', 'USER node');
  expect(parseDockerfile(text)).toEqual([
    { name: 'RUN', args: 'apt-get update && apt-get install -y curl git', line: 1 },
    { name: 'USER', args: 'node', line: 4 },
  ]);
});

it('комментарии и пустые строки внутри продолжения не прерывают его', () => {
  const text = lines('RUN a \\', '  # зачем это', '', '  && b', 'CMD x');
  expect(parseDockerfile(text)).toEqual([
    { name: 'RUN', args: 'a && b', line: 1 },
    { name: 'CMD', args: 'x', line: 5 },
  ]);
});

it('пробелы после слэша допустимы; слэш в конце файла просто заканчивает инструкцию', () => {
  expect(parseDockerfile('RUN a \\   \n  b')[0].args).toBe('a b');
  expect(parseDockerfile('RUN a \\')).toEqual([{ name: 'RUN', args: 'a', line: 1 }]);
  expect(parseDockerfile('RUN a \\\n\n# конец\n')).toEqual([{ name: 'RUN', args: 'a', line: 1 }]);
});

it('окончания строк Windows и отступы', () => {
  const text = 'FROM alpine\r\n  run echo 1 \\\r\n  2\r\n';
  expect(parseDockerfile(text)).toEqual([
    { name: 'FROM', args: 'alpine', line: 1 },
    { name: 'RUN', args: 'echo 1 2', line: 2 },
  ]);
});

it('внутренние пробелы в аргументах сохраняются, JSON-форма остаётся как написана', () => {
  expect(parseDockerfile('ENV MSG="hello   world"')[0].args).toBe('ENV MSG="hello   world"'.slice(4));
  expect(parseDockerfile('CMD [ "a",  "b" ]')[0].args).toBe('[ "a",  "b" ]');
});

it('пустой файл и файл из одних комментариев — пустой список', () => {
  expect(parseDockerfile('')).toEqual([]);
  expect(parseDockerfile('# только комментарий\n\n')).toEqual([]);
});

it('неизвестная инструкция и инструкция без аргументов', () => {
  expect(() => parseDockerfile('FROM a\nRUNN echo')).toThrow('unknown instruction: RUNN at line 2');
  expect(() => parseDockerfile('\n\nfoo bar')).toThrow('unknown instruction: FOO at line 3');
  expect(() => parseDockerfile('FROM a\n\nRUN')).toThrow('missing arguments: RUN at line 3');
  expect(() => parseDockerfile('CMD \\\n  \n')).toThrow('missing arguments: CMD at line 1');
});

it('номер строки инструкции после многострочной — настоящий', () => {
  const text = lines('RUN a \\', '  b \\', '  c', '', 'RUN d');
  expect(parseDockerfile(text).map((x) => x.line)).toEqual([1, 5]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала строки, потом инструкции', text: "Идея: файл читается строка за строкой, но инструкция может занимать несколько строк. Поэтому внешний цикл переходит от инструкции к инструкции, а внутренний собирает одну инструкцию из её физических строк.", code: "while (i < lines.length) {\n  if (skippable(lines[i])) { i++; continue; }\n  const startLine = i + 1;\n  …\n}" },
      { title: 'Склейка продолжений', text: "Пока строка (после обрезки хвостовых пробелов) заканчивается на `\\`, добавляем её без слэша и пробелов по краям плюс один пробел, затем переходим к следующей строке, пропуская по дороге комментарии и пустые строки. Последняя часть добавляется как есть.", code: "if (!t.endsWith('\\\\')) { joined += t.trim(); break; }\njoined += t.slice(0, -1).trim() + ' ';" },
      { title: 'Имя и аргументы', text: "Из склеенной строки первое слово — имя (в верхний регистр), остальное — аргументы. Проверяем имя по списку известных, а пустые аргументы — ошибка. Номер строки запоминаем ДО склейки: он указывает на начало инструкции.", code: "const m = /^(\\S+)\\s*([\\s\\S]*)$/.exec(joined.trim());" },
    ],
    mistakes: [
      "Считать «#» комментарием в любом месте строки: `RUN echo \"# x\"` — это обычная инструкция. Комментарий — только когда `#` первый непробельный символ строки.",
      "Запоминать номер строки после склейки: ошибки и предупреждения будут указывать на последнюю строку инструкции, а не на первую.",
      "Не пропускать комментарии внутри продолжения: Docker их игнорирует, и инструкция продолжается.",
      "Склеивать продолжения без пробела: `apt-get update && \\` + `apt-get install` превратится в `&&apt-get`.",
    ],
  },
  hints: [
    "Заведите функцию `skippable(строка)` для пустых и комментариев и используйте её и в начале инструкции, и внутри продолжения.",
    "`trimEnd()` перед проверкой `endsWith('\\\\')` разрешает пробелы после слэша.",
    "Регулярное выражение для имени и аргументов: `/^(\\S+)\\s*([\\s\\S]*)$/` — `(\\S+)` это первое слово (любые символы кроме пробела), `\\s*` — пробелы, `([\\s\\S]*)` — всё остальное, включая переводы строк.",
  ],
});

// ---------------------------------------------------------------------------
// 2. effectiveCommand (M)
// ---------------------------------------------------------------------------

const EFFECTIVE_CODE = String.raw`
function effectiveCommand(instructions, run = {}) {
  const args = run.args || [];
  let from = -1;
  instructions.forEach((x, i) => { if (x.name === 'FROM') from = i; });
  const stage = instructions.slice(from + 1);   // считается только последняя стадия
  const last = (name) => {
    for (let i = stage.length - 1; i >= 0; i--) if (stage[i].name === name) return stage[i];
    return null;
  };
  const form = (text) => {
    if (text.startsWith('[')) {
      try {
        const value = JSON.parse(text);
        if (Array.isArray(value) && value.every((x) => typeof x === 'string')) return { exec: value };
      } catch (e) { /* не JSON — значит, shell-форма */ }
    }
    return { shell: text };
  };
  const wrap = (text) => ['/bin/sh', '-c', text];
  const finish = (argv, shell) => {
    if (argv.length === 0) throw new Error('no command specified');
    return { argv, shell };
  };
  if (run.entrypoint) return finish([...run.entrypoint, ...args], false);
  const ep = last('ENTRYPOINT') && form(last('ENTRYPOINT').args);
  const cmd = last('CMD') && form(last('CMD').args);
  if (ep) {
    if (ep.shell !== undefined) return finish(wrap(ep.shell), true);
    const tail = args.length ? args : cmd ? (cmd.exec || wrap(cmd.shell)) : [];
    return finish([...ep.exec, ...tail], false);
  }
  if (args.length) return finish([...args], false);
  if (cmd) return cmd.exec ? finish([...cmd.exec], false) : finish(wrap(cmd.shell), true);
  throw new Error('no command specified');
}
`;

export const effectiveCommandExercise = exercise({
  id: 'docker-effective-command',
  title: 'effectiveCommand: что на самом деле запустится — CMD, ENTRYPOINT и аргументы run',
  level: 'M',
  starter: String.raw`
// Какая команда выполнится внутри контейнера? Это решают ENTRYPOINT и CMD из Dockerfile и то, что вы дописали в docker run после имени образа.
//
// effectiveCommand(instructions, run) -> { argv, shell }
//   instructions — результат parseDockerfile (массив { name, args, line }); run — { args?: string[], entrypoint?: string[] }:
//     args — слова после имени образа в docker run (по умолчанию []); entrypoint — то, что передано как --entrypoint (массив слов).
//   argv — итоговая команда массивом слов; shell — true, если argv начинается с «/bin/sh -c», который Docker добавил САМ (shell-форма).
//
// Формы записи ENTRYPOINT и CMD:
//   • exec-форма — JSON-массив строк: ["node", "server.js"]  →  слова как есть;
//   • shell-форма — всё остальное: node server.js  →  ['/bin/sh', '-c', 'node server.js'].
//     Если запись начинается с «[», но это не JSON-массив строк, она тоже shell-форма.
// Правила:
//   1. Учитывается только ПОСЛЕДНЯЯ стадия (инструкции после последнего FROM), а в ней — последний ENTRYPOINT и последний CMD.
//   2. run.entrypoint задан: argv = run.entrypoint + run.args; ENTRYPOINT и CMD из Dockerfile игнорируются (shell: false).
//   3. ENTRYPOINT в shell-форме: argv = ['/bin/sh', '-c', текст ENTRYPOINT], shell: true; CMD и args игнорируются.
//   4. ENTRYPOINT в exec-форме: argv = ENTRYPOINT + хвост, где хвост — run.args, если они есть; иначе CMD (exec-форма как есть,
//      shell-форма — как ['/bin/sh', '-c', текст]); нет ни того ни другого — хвост пуст. shell: false.
//   5. ENTRYPOINT нет: argv = run.args, если они есть (CMD игнорируется); иначе CMD (exec — слова, shell — ['/bin/sh','-c',текст] и shell: true).
//   6. Итоговая команда пуста — Error('no command specified').
function effectiveCommand(instructions, run) {
  return { argv: [], shell: false };
}
`,
  solution: EFFECTIVE_CODE,
  tests: String.raw`
const I = (...pairs) => pairs.map(([name, args], k) => ({ name, args, line: k + 1 }));
const ex = (a) => ({ argv: a, shell: false });
const sh = (text) => ({ argv: ['/bin/sh', '-c', text], shell: true });

it('только CMD в exec-форме', () => {
  expect(effectiveCommand(I(['FROM', 'node'], ['CMD', '["node", "server.js"]']))).toEqual(ex(['node', 'server.js']));
});

it('CMD в shell-форме превращается в /bin/sh -c', () => {
  expect(effectiveCommand(I(['FROM', 'node'], ['CMD', 'node server.js --port 80']))).toEqual(sh('node server.js --port 80'));
});

it('аргументы docker run полностью заменяют CMD', () => {
  const df = I(['FROM', 'node'], ['CMD', '["node", "server.js"]']);
  expect(effectiveCommand(df, { args: ['node', '-v'] })).toEqual(ex(['node', '-v']));
  expect(effectiveCommand(df, { args: [] })).toEqual(ex(['node', 'server.js']));
  expect(effectiveCommand(I(['FROM', 'a'], ['CMD', 'echo hi']), { args: ['ls'] })).toEqual(ex(['ls']));
});

it('ENTRYPOINT + CMD (оба exec): CMD — аргументы по умолчанию', () => {
  const df = I(['FROM', 'node'], ['ENTRYPOINT', '["node"]'], ['CMD', '["server.js"]']);
  expect(effectiveCommand(df)).toEqual(ex(['node', 'server.js']));
  expect(effectiveCommand(df, { args: ['other.js', '--debug'] })).toEqual(ex(['node', 'other.js', '--debug']));
});

it('ENTRYPOINT (exec) без CMD: аргументы run или ничего', () => {
  const df = I(['FROM', 'a'], ['ENTRYPOINT', '["curl", "-s"]']);
  expect(effectiveCommand(df)).toEqual(ex(['curl', '-s']));
  expect(effectiveCommand(df, { args: ['example.com'] })).toEqual(ex(['curl', '-s', 'example.com']));
});

it('ENTRYPOINT (exec) + CMD в shell-форме: оболочка попадает в аргументы', () => {
  const df = I(['FROM', 'a'], ['ENTRYPOINT', '["echo"]'], ['CMD', 'hello world']);
  expect(effectiveCommand(df)).toEqual({ argv: ['echo', '/bin/sh', '-c', 'hello world'], shell: false });
});

it('ENTRYPOINT в shell-форме игнорирует CMD и аргументы run', () => {
  const df = I(['FROM', 'a'], ['ENTRYPOINT', 'node server.js'], ['CMD', '["--x"]']);
  expect(effectiveCommand(df)).toEqual(sh('node server.js'));
  expect(effectiveCommand(df, { args: ['--y'] })).toEqual(sh('node server.js'));
});

it('побеждают последние ENTRYPOINT и CMD, учитывается последняя стадия', () => {
  const df = I(['FROM', 'node', ], ['CMD', '["old"]'], ['CMD', '["new"]'], ['FROM', 'nginx'], ['CMD', '["nginx", "-g", "daemon off;"]'], ['ENTRYPOINT', '["a"]'], ['ENTRYPOINT', '["b"]']);
  expect(effectiveCommand(df)).toEqual(ex(['b', 'nginx', '-g', 'daemon off;']));
  const onlyFirst = I(['FROM', 'node'], ['CMD', '["old"]'], ['CMD', '["new"]'], ['FROM', 'nginx']);
  expect(() => effectiveCommand(onlyFirst)).toThrow('no command specified');
});

it('--entrypoint заменяет ENTRYPOINT и сбрасывает CMD', () => {
  const df = I(['FROM', 'node'], ['ENTRYPOINT', '["node"]'], ['CMD', '["server.js"]']);
  expect(effectiveCommand(df, { entrypoint: ['sh'] })).toEqual(ex(['sh']));
  expect(effectiveCommand(df, { entrypoint: ['sh'], args: ['-c', 'ls'] })).toEqual(ex(['sh', '-c', 'ls']));
  expect(effectiveCommand(I(['FROM', 'a'], ['ENTRYPOINT', 'run.sh']), { entrypoint: ['bash'] })).toEqual(ex(['bash']));
});

it('«почти JSON» — это shell-форма', () => {
  expect(effectiveCommand(I(['FROM', 'a'], ['CMD', "['node', 'server.js']"]))).toEqual(sh("['node', 'server.js']"));
  expect(effectiveCommand(I(['FROM', 'a'], ['CMD', '[1, 2]']))).toEqual(sh('[1, 2]'));
  expect(effectiveCommand(I(['FROM', 'a'], ['CMD', '["a", "b"']))).toEqual(sh('["a", "b"'));
});

it('пустой ENTRYPOINT [] сбрасывает точку входа, остаётся CMD', () => {
  const df = I(['FROM', 'a'], ['ENTRYPOINT', '["old"]'], ['ENTRYPOINT', '[]'], ['CMD', '["x", "y"]']);
  expect(effectiveCommand(df)).toEqual(ex(['x', 'y']));
});

it('нет команды вообще — ошибка', () => {
  expect(() => effectiveCommand(I(['FROM', 'a'], ['RUN', 'ls']))).toThrow('no command specified');
  expect(() => effectiveCommand(I(['FROM', 'a'], ['ENTRYPOINT', '[]']))).toThrow('no command specified');
  expect(effectiveCommand(I(['FROM', 'a']), { args: ['sh'] })).toEqual(ex(['sh']));
});

it('входные данные не изменяются', () => {
  const df = I(['FROM', 'a'], ['CMD', '["x"]']);
  const copy = JSON.stringify(df);
  const args = ['y'];
  effectiveCommand(df, { args });
  expect(JSON.stringify(df)).toBe(copy);
  expect(args).toEqual(['y']);
  const result = effectiveCommand(df);
  result.argv.push('junk');
  expect(effectiveCommand(df).argv).toEqual(['x']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала найти «последние»', text: "Для запуска важны последняя стадия (после последнего `FROM`), в ней последний `ENTRYPOINT` и последний `CMD`: более ранние перекрываются. Заведите функцию `last(имя)`, которая идёт по стадии с конца.", code: "const stage = instructions.slice(from + 1);\nconst last = (name) => …;" },
      { title: 'Два вида записи', text: "Каждую запись разбираем функцией `form`: JSON-массив строк — exec-форма (`{ exec: [...] }`), иначе shell-форма (`{ shell: текст }`). Запись, начинающаяся с `[`, но не разбирающаяся как JSON, — тоже shell.", code: "try { const v = JSON.parse(text); if (Array.isArray(v) && v.every(isString)) return { exec: v }; } catch {}\nreturn { shell: text };" },
      { title: 'Ветки по таблице', text: "Дальше — чистая таблица: `--entrypoint` побеждает всё; shell-ENTRYPOINT игнорирует остальное; exec-ENTRYPOINT берёт хвост из `args` или из `CMD`; без ENTRYPOINT работают `args`, а за ними `CMD`.", code: "if (ep.shell !== undefined) return finish(wrap(ep.shell), true);\nconst tail = args.length ? args : cmd ? … : [];" },
      { title: 'Пустой результат', text: "Если команды нет вовсе, настоящий Docker отказывается запускать контейнер (`No command specified`). Проверку удобно сделать в одной функции `finish`, через которую проходят все ветки.", code: "if (argv.length === 0) throw new Error('no command specified');" },
    ],
    mistakes: [
      "Склеивать ENTRYPOINT, CMD и args всегда: `args` из `docker run` ЗАМЕНЯЮТ CMD, а не дописываются к нему.",
      "Забыть, что ENTRYPOINT в shell-форме отключает и CMD, и args: приложение молча игнорирует переданные аргументы.",
      "Считать «почти JSON» (`['a', 'b']` с одинарными кавычками) exec-формой: JSON требует двойные кавычки, иначе это shell-форма.",
      "Брать инструкции всех стадий: итоговый образ — это последняя стадия.",
    ],
  },
  hints: [
    "Начните с самого простого: нет ENTRYPOINT — команда это `args` или CMD.",
    "Для shell-формы Docker всегда добавляет `['/bin/sh', '-c', текст]`.",
    "Сделайте вспомогательные `form(text)` и `wrap(text)`, а проверку «команды нет» — в одном месте.",
  ],
});

// ---------------------------------------------------------------------------
// 3. expandVars (M)
// ---------------------------------------------------------------------------

const EXPAND_CODE = String.raw`
function expandVars(text, vars) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '$') { out += '$'; i++; continue; }
    if (ch !== '$') { out += ch; continue; }
    const next = text[i + 1];
    if (next === '{') {
      const end = text.indexOf('}', i + 2);
      if (end === -1) throw new Error('bad substitution: ' + text.slice(i));
      const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:(:[-+])([\s\S]*))?$/.exec(text.slice(i + 2, end));
      if (!m) throw new Error('bad substitution: ' + text.slice(i, end + 1));
      const value = has(vars, m[1]) ? vars[m[1]] : undefined;
      const filled = value !== undefined && value !== '';
      if (m[2] === ':-') out += filled ? value : expandVars(m[3], vars);
      else if (m[2] === ':+') out += filled ? expandVars(m[3], vars) : '';
      else out += value === undefined ? '' : value;
      i = end;
    } else if (next !== undefined && /[A-Za-z_]/.test(next)) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;
      const name = text.slice(i + 1, j);
      out += has(vars, name) ? vars[name] : '';
      i = j - 1;
    } else out += '$';
  }
  return out;
}
`;

const EXPAND_CONTRACT = `
// В Dockerfile значения можно собирать из переменных: ENV URL=http://\${HOST}:\${PORT:-80}/api. Разберём, как Docker подставляет значения.
// expandVars(text, vars) -> строка. vars — обычный объект { ИМЯ: 'значение' }.
//   • $ИМЯ и \${ИМЯ} — значение переменной; неизвестная переменная даёт пустую строку. Имя: буква или «_», дальше буквы, цифры, «_».
//     В записи без фигурных скобок имя читается как можно дольше: «$Ax» — это переменная Ax, а не A со следующим «x».
//   • \${ИМЯ:-запасное} — значение переменной, а если она не задана ИЛИ пустая — запасное (в нём тоже подставляются переменные).
//   • \${ИМЯ:+другое} — если переменная задана и непустая, то «другое» (с подстановкой), иначе пустая строка.
//   • Обратный слэш перед «$» отключает подстановку: «\\$ИМЯ» превращается в «$ИМЯ» (слэш пропадает).
//   • «$», после которого нет имени и нет «{» (конец строки, цифра, пробел), остаётся обычным знаком.
//   • Ошибки Error('bad substitution: …'): нет закрывающей «}», пусто или неверное имя в фигурных скобках, неподдерживаемая форма вроде \${ИМЯ:=x}.
//   • Искать имя нужно только среди СОБСТВЕННЫХ ключей vars (toString и constructor — не переменные).
`;

export const expandVarsExercise = exercise({
  id: 'docker-expand-vars',
  title: 'expandVars: подстановка $VAR, ${VAR:-запасное}, ${VAR:+другое}',
  level: 'M',
  starter: String.raw`${EXPAND_CONTRACT}${HAS_CODE}
function expandVars(text, vars) {
  return text;
}
`,
  solution: HAS_CODE + EXPAND_CODE,
  tests: String.raw`
// В тестах «@» заменяется на «$»: так проще писать строки со знаком доллара и фигурной скобкой.
const S = (s) => s.split('@').join('$');
const E = (text, vars = {}) => expandVars(S(text), vars);

it('простая подстановка $ИМЯ и с фигурными скобками', () => {
  expect(E('@A', { A: '1' })).toBe('1');
  expect(E('v@{A}x', { A: '1' })).toBe('v1x');
  expect(E('@A-@B', { A: 'a', B: 'b' })).toBe('a-b');
  expect(E('http://@{HOST}:@{PORT}/', { HOST: 'h', PORT: '80' })).toBe('http://h:80/');
});

it('без скобок имя читается до конца: $Ax — это переменная Ax', () => {
  expect(E('@Ax', { A: '1' })).toBe('');
  expect(E('@Ax', { A: '1', Ax: '2' })).toBe('2');
  expect(E('@{A}x', { A: '1' })).toBe('1x');
  expect(E('@A.@A_b', { A: 'x', A_b: 'y' })).toBe('x.y');
});

it('неизвестная переменная — пустая строка', () => {
  expect(E('[@A][@{B}]')).toBe('[][]');
});

it(':- — запасное значение, если переменная не задана или пуста', () => {
  expect(E('@{A:-d}')).toBe('d');
  expect(E('@{A:-d}', { A: '' })).toBe('d');
  expect(E('@{A:-d}', { A: 'v' })).toBe('v');
  expect(E('@{A:-}', {})).toBe('');
  expect(E('@{A:-two words}', {})).toBe('two words');
});

it(':+ — другое значение, если переменная задана и непуста', () => {
  expect(E('@{A:+yes}', { A: 'v' })).toBe('yes');
  expect(E('@{A:+yes}')).toBe('');
  expect(E('@{A:+yes}', { A: '' })).toBe('');
  expect(E('x@{A:+-@A}y', { A: 'v' })).toBe('x-vy');
});

it('в запасном и «другом» значении тоже подставляются переменные', () => {
  expect(E('@{A:-@B}', { B: 'bee' })).toBe('bee');
  expect(E('@{A:-@B:@C}', { B: 'b', C: 'c' })).toBe('b:c');
});

it('обратный слэш отключает подстановку, одинокий «$» остаётся знаком', () => {
  expect(E('\\@A', { A: '1' })).toBe('$A');
  expect(E('\\@{A}', { A: '1' })).toBe(S('@{A}'));
  expect(E('price: 5@ and @')).toBe('price: 5$ and $');
  expect(E('@1 @- @')).toBe('$1 $- $');
  expect(E('@@A', { A: 'x' })).toBe('$x');
  expect(E('a\\b')).toBe('a\\b');
});

it('ошибки подстановки', () => {
  expect(() => E('@{A')).toThrow('bad substitution');
  expect(() => E('@{}')).toThrow('bad substitution');
  expect(() => E('@{1A}')).toThrow('bad substitution');
  expect(() => E('@{A:=x}')).toThrow('bad substitution');
  expect(() => E('@{A-x}')).toThrow('bad substitution');
});

it('имена ищутся только среди собственных ключей', () => {
  expect(E('@constructor|@{toString}|@{__proto__:-d}')).toBe('||d');
});

it('значения не обрабатываются повторно, а текст без $ не меняется', () => {
  expect(E('@A', { A: '@B', B: 'no' })).toBe('@B');
  expect(E('plain text, 100%')).toBe('plain text, 100%');
  expect(E('')).toBe('');
});
`,
  walkthrough: {
    steps: [
      { title: 'Идём по символам', text: "Проходим текст слева направо и копируем символы в результат. Особое внимание — трём случаям: `\\$` (экранированный знак), `$` с буквой (простая переменная) и `$` с `{` (форма со скобками). Всё остальное копируется как есть.", code: "if (ch === '\\\\' && text[i + 1] === '$') { out += '$'; i++; continue; }" },
      { title: 'Без скобок: имя читается жадно', text: "После `$` и буквы читаем имя, пока идут буквы, цифры и `_`. Поэтому `$Ax` — переменная `Ax`. Если нужно присоединить текст к значению, используют форму со скобками: `${A}x`.", code: "while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;" },
      { title: 'Со скобками: имя и необязательный модификатор', text: "Берём всё до первой `}` и разбираем регулярным выражением: имя, затем необязательно `:-…` или `:+…`. Не подошло — `bad substitution`. Для `:-` и `:+` значение «задано» означает «есть и не пусто».", code: "const filled = value !== undefined && value !== '';\nif (m[2] === ':-') out += filled ? value : expandVars(m[3], vars);" },
      { title: 'Свои ключи', text: "Если искать имя как `vars[name]`, то `$constructor` вернёт функцию из прототипа объекта. Проверяйте `hasOwnProperty`.", code: "const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);" },
    ],
    mistakes: [
      "Читать имя переменной по одной букве: `$APP_VERSION` превратится в значение `$A` и текст `PP_VERSION`.",
      "Считать «пустую» переменную заданной для `:-`: в записи с двоеточием пустая строка тоже заменяется запасным значением.",
      "Забыть подставлять переменные внутри запасного значения: `${A:-$B}` должен дать значение `B`.",
      "Подставлять значения повторно: то, что лежит в переменной, не интерпретируется как новый шаблон.",
    ],
  },
  hints: [
    "Сначала только `$ИМЯ` и `${ИМЯ}`, потом `:-`, потом `:+`, потом экранирование и ошибки.",
    "Для разбора содержимого скобок хватит одного регулярного выражения: `^(имя)(?:(:[-+])(.*))?$` — имя, затем необязательная часть `:-…` или `:+…`.",
    "Вызовите `expandVars` рекурсивно для запасного значения.",
  ],
});

// ---------------------------------------------------------------------------
// 4. containerEnv (M)
// ---------------------------------------------------------------------------

const CONTAINER_ENV_CODE = String.raw`
function parseEnvPairs(args) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*=/.test(args)) {
    const m = /^(\S+)\s+([\s\S]*)$/.exec(args);   // старая форма: ENV ИМЯ значение со словами
    if (!m || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(m[1])) throw new Error('bad ENV: ' + args);
    return [[m[1], m[2].trim()]];
  }
  const pairs = [];
  let i = 0;
  while (i < args.length) {
    while (i < args.length && /\s/.test(args[i])) i++;
    if (i >= args.length) break;
    const eq = args.indexOf('=', i);
    const key = eq === -1 ? '' : args.slice(i, eq);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) throw new Error('bad ENV: ' + args);
    i = eq + 1;
    let value;
    if (args[i] === '"' || args[i] === "'") {
      const end = args.indexOf(args[i], i + 1);
      if (end === -1) throw new Error('bad ENV: ' + args);
      value = args.slice(i + 1, end);
      i = end + 1;
    } else {
      let j = i;
      while (j < args.length && !/\s/.test(args[j])) j++;
      value = args.slice(i, j);
      i = j;
    }
    pairs.push([key, value]);
  }
  return pairs;
}

function containerEnv(instructions, options = {}) {
  const buildArgs = options.buildArgs || {};
  const runEnv = options.runEnv || {};
  let from = -1;
  instructions.forEach((x, i) => { if (x.name === 'FROM') from = i; });
  const vars = {};   // всё, что видно во время сборки (ARG и ENV)
  const envs = {};   // то, что останется в контейнере (только ENV)
  for (const item of instructions.slice(from + 1)) {
    if (item.name === 'ARG') {
      const eq = item.args.indexOf('=');
      const name = (eq === -1 ? item.args : item.args.slice(0, eq)).trim();
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('bad ARG: ' + item.args);
      if (has(envs, name)) continue;   // ENV с тем же именем сильнее ARG
      let value;
      if (has(buildArgs, name)) value = buildArgs[name];
      else if (eq !== -1) value = expandVars(item.args.slice(eq + 1).trim().replace(/^(["'])([\s\S]*)\1$/, '$2'), vars);
      if (value !== undefined) vars[name] = value;
    } else if (item.name === 'ENV') {
      const snapshot = { ...vars };   // все значения одной инструкции считаются по состоянию ДО неё
      const updates = parseEnvPairs(item.args).map(([k, v]) => [k, expandVars(v, snapshot)]);
      for (const [k, v] of updates) { vars[k] = v; envs[k] = v; }
    }
  }
  return { ...envs, ...runEnv };
}
`;

const CONTAINER_ENV_CONTRACT = `
// Какие переменные окружения увидит процесс в контейнере? Это зависит от того, как они заданы: ENV остаётся в образе, ARG существует только при сборке,
// а docker run -e добавляет и перекрывает.
// containerEnv(instructions, { buildArgs, runEnv }) -> объект { ИМЯ: 'значение' } — окружение контейнера.
//   instructions — результат parseDockerfile; buildArgs — значения --build-arg { ИМЯ: 'значение' } (по умолчанию {}); runEnv — значения -e при docker run (по умолчанию {}).
// Правила:
//   • Учитывается только последняя стадия (инструкции после последнего FROM).
//   • ENV ИМЯ=значение ИМЯ2="значение со словами" — несколько пар через пробел; значение в двойных или одинарных кавычках может содержать пробелы (кавычки убираются).
//     Старая форма  ENV ИМЯ значение до конца строки  — одна пара. Неверный синтаксис — Error('bad ENV: аргументы').
//   • В значениях подставляются переменные (готовая expandVars) — и из ARG, и из прошлых ENV. Все пары ОДНОЙ инструкции видят состояние ДО неё:
//     после  ENV A=1  инструкция  ENV A=2 B=\${A}  даст B=1.
//   • ARG ИМЯ или ARG ИМЯ=по_умолчанию (кавычки у значения убираются, переменные подставляются): значение берётся из buildArgs (если ключ есть), иначе из значения
//     по умолчанию, иначе переменная остаётся незаданной. ARG видна в последующих ENV (через подстановку), но в окружение контейнера САМА не попадает.
//     Если ENV с таким же именем уже задана выше, ARG ничего не меняет (ENV сильнее). Неверное имя — Error('bad ARG: аргументы').
//   • buildArgs, которых нет ни в одной инструкции ARG, игнорируются.
//   • Итог: все ENV, затем поверх них runEnv (запуск с -e перекрывает образ).
// Готовы: parseDockerfile, expandVars.
`;

export const containerEnvExercise = exercise({
  id: 'docker-container-env',
  title: 'containerEnv: ARG против ENV — что останется в контейнере',
  level: 'M',
  starter: String.raw`${CONTAINER_ENV_CONTRACT}${HAS_CODE}
${PARSE_DOCKERFILE_CODE}
${EXPAND_CODE}
function containerEnv(instructions, options) {
  return {};
}
`,
  solution: HAS_CODE + PARSE_DOCKERFILE_CODE + EXPAND_CODE + CONTAINER_ENV_CODE,
  tests: String.raw`
const S = (s) => s.split('@').join('$');
const env = (rows, options) => containerEnv(parseDockerfile(S(rows.join('\n'))), options);

it('ENV остаётся в контейнере: одна пара, несколько пар, кавычки', () => {
  expect(env(['FROM a', 'ENV MODE=prod'])).toEqual({ MODE: 'prod' });
  expect(env(['FROM a', 'ENV A=1 B=2'])).toEqual({ A: '1', B: '2' });
  expect(env(['FROM a', 'ENV MSG="hello big world" X=1 Y=\'two words\''])).toEqual({ MSG: 'hello big world', X: '1', Y: 'two words' });
});

it('старая форма ENV ИМЯ значение (всё до конца строки)', () => {
  expect(env(['FROM a', 'ENV GREETING hello big world'])).toEqual({ GREETING: 'hello big world' });
  expect(env(['FROM a', 'ENV A=1', 'ENV B two=words'])).toEqual({ A: '1', B: 'two=words' });
});

it('ARG виден при сборке, но в контейнер не попадает', () => {
  expect(env(['FROM a', 'ARG VERSION=1.2', 'RUN echo @VERSION'])).toEqual({});
  expect(env(['FROM a', 'ARG TOKEN'], { buildArgs: { TOKEN: 'secret' } })).toEqual({});
});

it('ARG попадает в контейнер только через ENV', () => {
  expect(env(['FROM a', 'ARG VERSION=1.2', 'ENV APP_VERSION=@VERSION'])).toEqual({ APP_VERSION: '1.2' });
  expect(env(['FROM a', 'ARG VERSION=1.2', 'ENV APP_VERSION=@{VERSION}-x'], { buildArgs: { VERSION: '9.9' } })).toEqual({ APP_VERSION: '9.9-x' });
});

it('ARG без значения по умолчанию и без --build-arg остаётся незаданной', () => {
  expect(env(['FROM a', 'ARG V', 'ENV X=[@V][@{V:-none}]'])).toEqual({ X: '[][none]' });
});

it('--build-arg для необъявленного ARG игнорируется', () => {
  expect(env(['FROM a', 'ENV A=1'], { buildArgs: { A: '2', B: '3' } })).toEqual({ A: '1' });
  expect(env(['FROM a', 'ENV X=@B'], { buildArgs: { B: '3' } })).toEqual({ X: '' });
});

it('значение ARG по умолчанию в кавычках и с подстановкой', () => {
  expect(env(['FROM a', 'ARG BASE="my app"', 'ARG TITLE=@BASE!', 'ENV T=@{TITLE}'])).toEqual({ T: 'my app!' });
});

it('ENV сильнее ARG с тем же именем', () => {
  expect(env(['FROM a', 'ENV X=env', 'ARG X=arg', 'ENV Y=@X'], { buildArgs: { X: 'cli' } })).toEqual({ X: 'env', Y: 'env' });
  expect(env(['FROM a', 'ARG X=arg', 'ENV X=env'])).toEqual({ X: 'env' });
});

it('в одной инструкции ENV все пары видят состояние ДО неё', () => {
  expect(env(['FROM a', 'ENV A=1', 'ENV A=2 B=@{A}'])).toEqual({ A: '2', B: '1' });
  expect(env(['FROM a', 'ENV A=1 B=@{A}'])).toEqual({ A: '1', B: '' });
});

it('следующая инструкция уже видит прошлую', () => {
  expect(env(['FROM a', 'ENV A=1', 'ENV B=@A@A'])).toEqual({ A: '1', B: '11' });
});

it('docker run -e перекрывает и добавляет', () => {
  expect(env(['FROM a', 'ENV MODE=prod LEVEL=info'], { runEnv: { MODE: 'dev', EXTRA: 'x' } })).toEqual({ MODE: 'dev', LEVEL: 'info', EXTRA: 'x' });
});

it('учитывается только последняя стадия', () => {
  const rows = ['FROM node AS build', 'ENV BUILD_ONLY=1', 'ARG V=1', 'FROM nginx', 'ENV RUN_ONLY=2', 'ENV V2=@V'];
  expect(env(rows)).toEqual({ RUN_ONLY: '2', V2: '' });
});

it('ошибки', () => {
  expect(() => env(['FROM a', 'ENV =1'])).toThrow('bad ENV');
  expect(() => env(['FROM a', 'ENV A'])).toThrow('bad ENV');
  expect(() => env(['FROM a', 'ENV A="oops'])).toThrow('bad ENV');
  expect(() => env(['FROM a', 'ARG 1x'])).toThrow('bad ARG');
});

it('входные данные не изменяются', () => {
  const df = parseDockerfile('FROM a\nARG V=1\nENV X=@V'.split('@').join('$'));
  const copy = JSON.stringify(df);
  const buildArgs = { V: '2' };
  const runEnv = { Z: '1' };
  containerEnv(df, { buildArgs, runEnv });
  expect(JSON.stringify(df)).toBe(copy);
  expect(buildArgs).toEqual({ V: '2' });
  expect(runEnv).toEqual({ Z: '1' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Два набора переменных', text: "Нужны два словаря. `vars` — всё, что видно ВО ВРЕМЯ сборки (ARG и ENV): из него подставляются значения. `envs` — то, что останется в образе: только ENV. Итог — `envs`, поверх которого лежит `runEnv`.", code: "const vars = {};\nconst envs = {};" },
      { title: 'ARG: источник значения', text: "Значение ARG берётся из `--build-arg`, иначе из значения по умолчанию, иначе не задано вовсе. В `vars` оно попадает, в `envs` — нет. Если ENV с таким именем уже есть, ARG ничего не меняет.", code: "if (has(envs, name)) continue;\nif (has(buildArgs, name)) value = buildArgs[name];" },
      { title: 'ENV: пары и «снимок»', text: "Разберите пары (с кавычками и старой формой), а значения подставьте по снимку состояния ДО инструкции. Поэтому `ENV A=2 B=${A}` даёт `B` старое значение `A`. После подстановки обновите `vars` и `envs`.", code: "const snapshot = { ...vars };\nconst updates = parseEnvPairs(args).map(([k, v]) => [k, expandVars(v, snapshot)]);" },
    ],
    mistakes: [
      "Складывать ARG в окружение контейнера: именно поэтому секреты, переданные через `--build-arg`, остаются в истории образа (`docker history`), но не в `env` контейнера.",
      "Подставлять значения по ходу пары за парой: `ENV A=2 B=${A}` даст `B=2`, а Docker даёт старое значение `A`.",
      "Разбирать `ENV A=1 B=2` как одно значение `1 B=2`: если запись начинается с `ИМЯ=`, это форма с парами.",
      "Забыть про `docker run -e`: оно перекрывает ENV образа и поэтому им меняют настройки без пересборки.",
    ],
  },
  hints: [
    "Сначала `ENV` с одной парой и `runEnv`; потом пары с кавычками; потом ARG; потом «снимок».",
    "Для пар: если аргументы не начинаются с `ИМЯ=`, это старая форма — одна пара.",
    "`snapshot = { ...vars }` до разбора значений текущей ENV.",
  ],
});

// ---------------------------------------------------------------------------
// 5. lintDockerfile (S)
// ---------------------------------------------------------------------------

const LINT_CODE = String.raw`
function lintDockerfile(text) {
  const items = parseDockerfile(text);
  const out = [];
  const ORDER = ['unpinned-base', 'use-copy', 'no-user', 'apt-update-alone', 'cd-in-run', 'shell-form-cmd', 'multiple-cmd', 'prefer-npm-ci'];
  const add = (line, rule, message) => out.push({ line, rule, message });
  const isExec = (args) => {
    try { return Array.isArray(JSON.parse(args)); } catch (e) { return false; }
  };

  // разбить на стадии
  const stages = [];
  for (const item of items) {
    if (item.name === 'FROM') stages.push({ from: item, items: [] });
    else if (stages.length) stages[stages.length - 1].items.push(item);
  }

  const seen = new Set();   // имена стадий, объявленные выше: FROM build — не внешний образ
  for (const stage of stages) {
    const words = stage.from.args.split(/\s+/).filter((w) => !w.startsWith('--'));
    const image = words[0];
    const lastColon = image.lastIndexOf(':');
    const tag = lastColon > image.lastIndexOf('/') ? image.slice(lastColon + 1) : null;
    const internal = seen.has(image) || image === 'scratch' || image.includes('@') || image.includes('$');
    if (!internal && (tag === null || tag === 'latest')) add(stage.from.line, 'unpinned-base', 'Образ ' + image + ' без закреплённого тега: сборка завтра может дать другой результат');
    if (words.length >= 3 && words[1].toUpperCase() === 'AS') seen.add(words[2]);
  }

  for (const stage of stages) {
    for (const item of stage.items) {
      if (item.name === 'ADD') {
        let sources;
        if (item.args.startsWith('[')) {
          try { sources = JSON.parse(item.args).slice(0, -1); } catch (e) { sources = []; }
        } else {
          const words = item.args.split(/\s+/).filter((w) => !w.startsWith('--'));
          sources = words.slice(0, -1);
        }
        const plain = sources.some((s) => !/^https?:\/\//.test(s) && !/\.(tar|tar\.gz|tgz|tar\.bz2|tar\.xz)$/i.test(s));
        if (plain) add(item.line, 'use-copy', 'ADD без распаковки архива или скачивания — используйте COPY: он делает ровно то, что написано');
      }
      if (item.name === 'RUN') {
        if (/apt-get\s+update/.test(item.args) && !/apt-get\s+(?:-\S+\s+)*install/.test(item.args)) {
          add(item.line, 'apt-update-alone', 'apt-get update без install в той же инструкции: слой с устаревшим списком пакетов попадёт в кэш');
        }
        if (/(^|&&|;|\|\|)\s*cd\s/.test(item.args)) add(item.line, 'cd-in-run', 'cd внутри RUN действует только до конца этой инструкции — используйте WORKDIR');
        if (/\bnpm\s+(?:install|i)\s*(?:$|&&|;|\|)/.test(item.args)) add(item.line, 'prefer-npm-ci', 'Голый npm install не воспроизводим — используйте npm ci');
      }
      if ((item.name === 'CMD' || item.name === 'ENTRYPOINT') && !isExec(item.args)) {
        add(item.line, 'shell-form-cmd', item.name + ' в shell-форме: процесс запускается под /bin/sh, сигналы остановки до приложения не дойдут');
      }
    }
    for (const name of ['CMD', 'ENTRYPOINT']) {
      const same = stage.items.filter((x) => x.name === name);
      for (const extra of same.slice(0, -1)) add(extra.line, 'multiple-cmd', 'Несколько ' + name + ' в одной стадии: действует только последняя');
    }
  }

  if (stages.length) {
    const last = stages[stages.length - 1];
    const users = last.items.filter((x) => x.name === 'USER');
    const user = users.length ? users[users.length - 1].args.split(':')[0].trim() : null;
    if (user === null || user === 'root' || user === '0') add(last.from.line, 'no-user', 'Последняя стадия запускается от root: добавьте USER с обычным пользователем');
  }

  return out.map((m, i) => ({ m, i })).sort((a, b) => a.m.line - b.m.line || ORDER.indexOf(a.m.rule) - ORDER.indexOf(b.m.rule) || a.i - b.i).map((x) => x.m);
}
`;

export const lintDockerfileExercise = exercise({
  id: 'docker-lint-dockerfile',
  title: '🔧 lintDockerfile: мини-hadolint',
  level: 'S',
  starter: String.raw`
// Линтер читает Dockerfile и находит типичные ошибки, не запуская сборку (в жизни для этого есть hadolint).
// lintDockerfile(text) -> массив { line, rule, message }, отсортированный по line, затем по порядку правил в списке ниже, затем по порядку обнаружения.
//   line — номер строки НАЧАЛА инструкции, с которой связано замечание; rule — имя правила; message — понятное объяснение (любая непустая строка).
//   Ошибки разбора (parseDockerfile) пробрасываются как есть.
//
// Правила (в этом порядке):
//   1. 'unpinned-base' — у FROM образ без тега или с тегом latest. Не считаются: scratch, образ с дайджестом (@), образ с переменной ($…),
//      а также имя стадии, объявленной РАНЬШЕ через AS (FROM build AS app). У FROM бывают флаги вида --platform=…: их пропустите.
//      Замечание — на строке этого FROM. Формат: FROM [--флаги] образ [AS имя].
//   2. 'use-copy' — ADD, у которого хотя бы один источник не URL (http:// или https://) и не архив (.tar .tar.gz .tgz .tar.bz2 .tar.xz — Docker распаковывает
//      их сам, ради этого ADD и нужен). Источники — всё, кроме последнего слова (назначения); флаги --chown=… не слова. Форма JSON-массива тоже допустима.
//   3. 'no-user' — в ПОСЛЕДНЕЙ стадии нет USER или последний USER — root или 0 (часть до двоеточия: USER root:root). Замечание — на строке последнего FROM.
//      Нет ни одного FROM — это правило не проверяется.
//   4. 'apt-update-alone' — RUN с «apt-get update», в которой нет «apt-get install» (допустимы флаги между: apt-get -y install). Раздельные RUN для update и install
//      кэшируются порознь, и install потом работает с устаревшим списком.
//   5. 'cd-in-run' — в RUN есть команда cd (в начале или после &&, ;, ||): её действие кончается вместе с RUN, нужен WORKDIR.
//   6. 'shell-form-cmd' — CMD или ENTRYPOINT не в виде JSON-массива (shell-форма: процесс запускается под /bin/sh, сигналы остановки до него не доходят).
//   7. 'multiple-cmd' — в одной стадии несколько CMD (отдельно — несколько ENTRYPOINT): замечание на каждой, кроме последней, — действует только она.
//   8. 'prefer-npm-ci' — RUN с «npm install» (или «npm i») без аргументов: сразу конец строки или &&, ; |. Установка пакета (npm install -g x, npm i left-pad) не считается.
// Одно и то же правило на одной инструкции сообщается один раз.
// Готово: parseDockerfile.
${PARSE_DOCKERFILE_CODE}
function lintDockerfile(text) {
  return [];
}
`,
  solution: PARSE_DOCKERFILE_CODE + LINT_CODE,
  tests: String.raw`
const lint = (...rows) => lintDockerfile(rows.join('\n')).map((m) => m.line + ' ' + m.rule);

it('чистый Dockerfile — замечаний нет', () => {
  expect(lint('FROM node:22-alpine', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'USER node', 'CMD ["node", "server.js"]')).toEqual([]);
  expect(lintDockerfile('')).toEqual([]);
});

it('сообщение — непустая строка, у замечания есть line и rule', () => {
  const result = lintDockerfile('FROM node\nUSER node\nCMD ["x"]');
  expect(result).toHaveLength(1);
  expect(result[0].line).toBe(1);
  expect(result[0].rule).toBe('unpinned-base');
  expect(typeof result[0].message).toBe('string');
  expect(result[0].message.length).toBeGreaterThan(5);
});

it('unpinned-base: без тега и latest; с тегом, дайджестом, scratch и переменной — нормально', () => {
  expect(lint('FROM node', 'USER a')).toEqual(['1 unpinned-base']);
  expect(lint('FROM node:latest', 'USER a')).toEqual(['1 unpinned-base']);
  expect(lint('FROM ghcr.io/acme/web', 'USER a')).toEqual(['1 unpinned-base']);
  expect(lint('FROM localhost:5000/app', 'USER a')).toEqual(['1 unpinned-base']);
  expect(lint('FROM localhost:5000/app:2', 'USER a')).toEqual([]);
  expect(lint('FROM node:22', 'USER a')).toEqual([]);
  expect(lint('FROM node@sha256:' + '0'.repeat(64), 'USER a')).toEqual([]);
  expect(lint('FROM scratch', 'USER a')).toEqual([]);
  expect(lint('ARG BASE=node:22', 'FROM $BASE', 'USER a')).toEqual([]);
});

it('unpinned-base: флаги FROM пропускаются, имя прежней стадии — не внешний образ', () => {
  expect(lint('FROM --platform=linux/amd64 node AS build', 'FROM build AS app', 'USER a')).toEqual(['1 unpinned-base']);
  expect(lint('FROM --platform=$BUILDPLATFORM node:22 AS build', 'FROM build', 'USER a')).toEqual([]);
  expect(lint('FROM node:22', 'FROM build', 'USER a')).toEqual(['2 unpinned-base']);
});

it('use-copy: ADD обычных файлов — замечание; URL и архивы — нет', () => {
  expect(lint('FROM a:1', 'ADD . /app', 'USER u')).toEqual(['2 use-copy']);
  expect(lint('FROM a:1', 'ADD --chown=node:node src/ /app/src/', 'USER u')).toEqual(['2 use-copy']);
  expect(lint('FROM a:1', 'ADD app.tar.gz /app/', 'USER u')).toEqual([]);
  expect(lint('FROM a:1', 'ADD https://example.com/x.bin /bin/x', 'USER u')).toEqual([]);
  expect(lint('FROM a:1', 'ADD a.TGZ b.tar.xz /d/', 'USER u')).toEqual([]);
  expect(lint('FROM a:1', 'ADD a.tar notes.txt /d/', 'USER u')).toEqual(['2 use-copy']);
  expect(lint('FROM a:1', 'ADD ["config.json", "/etc/"]', 'USER u')).toEqual(['2 use-copy']);
  expect(lint('FROM a:1', 'COPY . /app', 'USER u')).toEqual([]);
});

it('no-user: нет USER или root; считается последняя стадия и последний USER', () => {
  expect(lint('FROM a:1')).toEqual(['1 no-user']);
  expect(lint('FROM a:1', 'USER root')).toEqual(['1 no-user']);
  expect(lint('FROM a:1', 'USER 0')).toEqual(['1 no-user']);
  expect(lint('FROM a:1', 'USER root:root')).toEqual(['1 no-user']);
  expect(lint('FROM a:1', 'USER node', 'USER root')).toEqual(['1 no-user']);
  expect(lint('FROM a:1', 'USER root', 'USER node')).toEqual([]);
  expect(lint('FROM a:1', 'USER node:node')).toEqual([]);
  expect(lint('FROM a:1 AS build', 'FROM b:1', 'USER app')).toEqual([]);
  expect(lint('FROM a:1 AS build', 'USER app', 'FROM b:1')).toEqual(['3 no-user']);
});

it('apt-update-alone: update без install в той же инструкции', () => {
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get update')).toEqual(['3 apt-update-alone']);
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get update && apt-get install -y curl')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get update && \\', '    apt-get -y --no-install-recommends install curl')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get update', 'RUN apt-get install -y curl')).toEqual(['3 apt-update-alone']);
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get install -y curl')).toEqual([]);
});

it('cd-in-run: cd в начале или после разделителя', () => {
  expect(lint('FROM a:1', 'USER u', 'RUN cd /app && make')).toEqual(['3 cd-in-run']);
  expect(lint('FROM a:1', 'USER u', 'RUN make; cd /app')).toEqual(['3 cd-in-run']);
  expect(lint('FROM a:1', 'USER u', 'RUN make && cd /app && make install')).toEqual(['3 cd-in-run']);
  expect(lint('FROM a:1', 'USER u', 'RUN ls /abcd && echo cdrom')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'WORKDIR /app')).toEqual([]);
});

it('shell-form-cmd: CMD и ENTRYPOINT не JSON-массивом', () => {
  expect(lint('FROM a:1', 'USER u', 'CMD node server.js')).toEqual(['3 shell-form-cmd']);
  expect(lint('FROM a:1', 'USER u', 'ENTRYPOINT ./run.sh')).toEqual(['3 shell-form-cmd']);
  expect(lint('FROM a:1', 'USER u', 'CMD ["node", "server.js"]')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', "CMD ['node']")).toEqual(['3 shell-form-cmd']);
  expect(lint('FROM a:1', 'USER u', 'CMD npm start')).toEqual(['3 shell-form-cmd']);
});

it('multiple-cmd: кроме последнего CMD (и отдельно ENTRYPOINT) в стадии', () => {
  expect(lint('FROM a:1', 'USER u', 'CMD ["a"]', 'CMD ["b"]')).toEqual(['3 multiple-cmd']);
  expect(lint('FROM a:1', 'USER u', 'CMD ["a"]', 'CMD ["b"]', 'CMD ["c"]')).toEqual(['3 multiple-cmd', '4 multiple-cmd']);
  expect(lint('FROM a:1', 'USER u', 'ENTRYPOINT ["a"]', 'CMD ["b"]')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'ENTRYPOINT ["a"]', 'ENTRYPOINT ["b"]')).toEqual(['3 multiple-cmd']);
  expect(lint('FROM a:1 AS x', 'CMD ["a"]', 'FROM b:1', 'USER u', 'CMD ["b"]')).toEqual([]);
});

it('prefer-npm-ci: голый npm install; установка пакета не считается', () => {
  expect(lint('FROM a:1', 'USER u', 'RUN npm install')).toEqual(['3 prefer-npm-ci']);
  expect(lint('FROM a:1', 'USER u', 'RUN npm i')).toEqual(['3 prefer-npm-ci']);
  expect(lint('FROM a:1', 'USER u', 'RUN npm install && npm run build')).toEqual(['3 prefer-npm-ci']);
  expect(lint('FROM a:1', 'USER u', 'RUN npm run build; npm install')).toEqual(['3 prefer-npm-ci']);
  expect(lint('FROM a:1', 'USER u', 'RUN npm install -g pnpm')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'RUN npm i left-pad')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'RUN npm ci')).toEqual([]);
  expect(lint('FROM a:1', 'USER u', 'RUN pnpm install')).toEqual([]);
});

it('порядок: по строке, при равной строке — по порядку правил; повтор правила на инструкции один раз', () => {
  expect(lint('FROM node', 'RUN cd /app && npm install && cd /x', 'CMD node s.js')).toEqual(['1 unpinned-base', '1 no-user', '2 cd-in-run', '2 prefer-npm-ci', '3 shell-form-cmd']);
  expect(lint('FROM a:1', 'USER u', 'RUN apt-get update', 'ADD . /a', 'RUN cd /a')).toEqual(['3 apt-update-alone', '4 use-copy', '5 cd-in-run']);
});

it('номер строки — начало многострочной инструкции', () => {
  expect(lint('FROM a:1', 'USER u', '', 'RUN apt-get update \\', '  && cd /x')).toEqual(['4 apt-update-alone', '4 cd-in-run']);
});

it('все правила сразу на «плохом» Dockerfile', () => {
  const bad = ['FROM node', 'ADD . /app', 'RUN apt-get update', 'RUN cd /app && npm install', 'CMD echo one', 'CMD npm start'];
  expect(lint(...bad)).toEqual(['1 unpinned-base', '1 no-user', '2 use-copy', '3 apt-update-alone', '4 cd-in-run', '4 prefer-npm-ci', '5 shell-form-cmd', '5 multiple-cmd', '6 shell-form-cmd']);
});

it('ошибка разбора пробрасывается', () => {
  expect(() => lintDockerfile('FROM a:1\nRUNN x')).toThrow('unknown instruction');
});
`,
  walkthrough: {
    steps: [
      { title: 'Разбить на стадии', text: "Каждое `FROM` начинает новую стадию. Часть правил действует на всё, часть — только на последнюю стадию (`no-user`) или на стадию целиком (`multiple-cmd`: в каждой стадии «последний» CMD свой). Поэтому сначала разложите инструкции по стадиям.", code: "if (item.name === 'FROM') stages.push({ from: item, items: [] });\nelse stages[stages.length - 1].items.push(item);" },
      { title: 'Правила как отдельные проверки', text: "Каждое правило — маленькое условие над одной инструкцией: для `use-copy` смотрим источники `ADD`, для `apt-update-alone` — регулярку по тексту `RUN`, для `shell-form-cmd` — разбирается ли запись как JSON-массив. Общий помощник `add(line, rule, message)` складывает замечания в массив.", code: "if (/apt-get\\s+update/.test(item.args) && !/apt-get\\s+(?:-\\S+\\s+)*install/.test(item.args)) add(…);" },
      { title: 'Образы: тег, дайджест, свои стадии', text: "В `FROM` пропустите флаги (`--platform=…`), возьмите образ и необязательное `AS имя`. Тег — часть после последнего `:`, если она правее последнего `/`. Имя ранее объявленной стадии — не внешний образ, его тег проверять нельзя.", code: "const tag = lastColon > image.lastIndexOf('/') ? image.slice(lastColon + 1) : null;" },
      { title: 'Порядок вывода', text: "Сортировка: по строке, при равных строках — по номеру правила в списке, при равных — по порядку обнаружения. Чтобы последнее было надёжным, сохраните индекс обнаружения рядом с замечанием.", code: ".sort((a, b) => a.m.line - b.m.line || ORDER.indexOf(a.m.rule) - ORDER.indexOf(b.m.rule) || a.i - b.i)" },
    ],
    mistakes: [
      "Проверять `no-user` по всему файлу: промежуточные стадии (сборка) могут работать от root, важна только итоговая.",
      "Принять `localhost:5000/app` за образ с тегом `5000`: тег — двоеточие после последнего слэша.",
      "Ругаться на `ADD` с архивом: ради автоматической распаковки `ADD` и существует.",
      "Считать любое слово `cd` внутри RUN: `echo cdrom` и `ls /abcd` не вызывают `cd`. Команда `cd` — в начале или после `&&`, `;`, `||`.",
    ],
  },
  hints: [
    "Сначала `unpinned-base` и `no-user` — они работают на уровне стадий; затем правила для отдельных инструкций.",
    "Для `cd-in-run` подойдёт регулярное выражение `/(^|&&|;|\\|\\|)\\s*cd\\s/`: `(^|&&|;|\\|\\|)` — «начало строки или один из разделителей команд», `\\s*` — любое число пробелов, `cd\\s` — слово cd и пробел после него.",
    "Храните замечания вместе с индексом обнаружения, чтобы сортировка была устойчивой при равных строке и правиле.",
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const entrypointCmdQuiz = quiz({
  id: 'docker-entrypoint-cmd-quiz',
  level: 'M',
  question: 'В Dockerfile: ENTRYPOINT ["node"] и CMD ["server.js"]. Что запустится после `docker run myimage other.js`?',
  options: [
    { text: 'node other.js — аргументы docker run заменяют CMD, а ENTRYPOINT остаётся.', correct: true, explain: 'ENTRYPOINT — «что запускать», CMD — аргументы по умолчанию. Всё, что вы пишете после имени образа в docker run, заменяет CMD целиком.' },
    { text: 'node server.js other.js — аргументы дописываются в конец.', explain: 'Аргументы docker run ничего не дописывают: они ЗАМЕНЯЮТ CMD. Склейка получается только с ENTRYPOINT.' },
    { text: 'other.js — запустится как программа, потому что команда перекрывает ENTRYPOINT.', explain: 'Перекрыть ENTRYPOINT можно только флагом --entrypoint. Слова после имени образа попадают в аргументы.' },
    { text: 'Ошибка: нельзя одновременно использовать ENTRYPOINT и CMD.', explain: 'Можно и нужно: это стандартная пара «программа + аргументы по умолчанию».' },
  ],
});

export const argEnvQuiz = quiz({
  id: 'docker-arg-env-quiz',
  level: 'M',
  question: 'В Dockerfile: `ARG API_URL=http://dev` и `RUN echo $API_URL`. Контейнер запущен командой `docker run myimage env`. Увидите ли вы API_URL в списке?',
  options: [
    { text: 'Нет: ARG существует только во время сборки, в окружение контейнера он не попадает.', correct: true, explain: 'Чтобы значение осталось в контейнере, нужно скопировать его в ENV: `ENV API_URL=$API_URL`. Заодно это причина, по которой нельзя передавать секреты через ARG: они остаются в истории образа.' },
    { text: 'Да: ARG и ENV — это одно и то же, просто разные названия.', explain: 'Разные: ENV сохраняется в образе и виден в запущенном контейнере, ARG существует только пока идёт сборка.' },
    { text: 'Да, но только если при запуске указать флаг --build-arg.', explain: '--build-arg относится к docker build, а не к docker run, и тоже не создаёт переменную окружения в контейнере.' },
    { text: 'Нет: переменные окружения из Dockerfile вообще не доходят до контейнера.', explain: 'ENV доходит. Не доходит только ARG.' },
  ],
});

export const shellFormQuiz = quiz({
  id: 'docker-shell-form-quiz',
  level: 'M',
  question: 'Почему в Dockerfile советуют писать CMD в exec-форме (CMD ["node", "server.js"]), а не CMD node server.js?',
  options: [
    { text: 'В shell-форме процессом номер 1 становится оболочка /bin/sh, а не приложение, и сигнал остановки от docker stop может не дойти до приложения — контейнер будет «убит» только через 10 секунд.', correct: true, explain: 'docker stop шлёт сигнал SIGTERM процессу номер 1. Оболочка обычно не передаёт сигналы дальше, поэтому приложение не успевает завершиться аккуратно (закрыть соединения, дописать данные), и Docker убивает его принудительно.' },
    { text: 'Shell-форма не работает на Alpine.', explain: 'Работает везде, где есть /bin/sh. Проблема не в совместимости, а в том, кто становится процессом номер 1.' },
    { text: 'Exec-форма быстрее собирается.', explain: 'На сборку форма не влияет: она определяет только то, как запускается процесс.' },
    { text: 'В shell-форме нельзя использовать переменные окружения.', explain: 'Как раз наоборот: подстановку переменных делает оболочка, поэтому в exec-форме `$VAR` не раскрывается, если не запустить оболочку явно.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const dockerfileLab = lab({
  id: 'docker-dockerfile-lab',
  samplesFromDocs: true,
  title: 'Свой образ с Node-сервером',
  level: 'M',
  goal: 'Собрать образ с маленьким Node-сервером, запустить его, поменять переменную окружения без пересборки, подменить команду запуска и посмотреть историю слоёв.',
  requires: ['Docker 24+', 'curl'],
  steps: [
    {
      title: 'Подготовь папку',
      text: 'Создайте пустую папку для опыта и перейдите в неё. Все следующие файлы лежат в ней.',
      commands: `
mkdir dockerlab && cd dockerlab
pwd
`,
      expected: 'Печатается путь, оканчивающийся на /dockerlab.',
    },
    {
      title: 'Напиши сервер',
      text: 'Сервер отвечает на любой запрос строкой «приветствие from номер-процесса». Номер процесса нам пригодится: внутри контейнера у сервера он будет равен 1 (о причинах — в тексте урока про exec-форму).',
      file: {
        path: 'server.js',
        code: `const http = require('node:http');

http
  .createServer((req, res) => {
    res.end(process.env.GREETING + ' from ' + process.pid + '\\n');
  })
  .listen(3000);
`,
      },
    },
    {
      title: 'Напиши Dockerfile',
      text: 'Каждая строка — одна инструкция. `FROM` выбирает основу, `WORKDIR` создаёт и выбирает рабочую папку, `COPY` кладёт файл в образ, `ENV` задаёт значение по умолчанию, `EXPOSE` лишь документирует порт (опубликовать его нужно флагом `-p`), `USER node` запускает процесс не от root, `CMD` в exec-форме — команда запуска.',
      file: {
        path: 'Dockerfile',
        code: `FROM node:22-alpine
WORKDIR /app
COPY server.js .
ENV GREETING=hello
EXPOSE 3000
USER node
CMD ["node", "server.js"]
`,
      },
    },
    {
      title: 'Собери образ',
      text: '`docker build -t hello-node:1 .` собирает образ из Dockerfile в текущей папке (точка в конце — **контекст сборки**: папка, файлы которой доступны инструкции COPY). Флаг `-t` задаёт имя и тег. Затем смотрим на результат.',
      commands: `
docker build -t hello-node:1 .
docker images hello-node
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод `docker images hello-node` (последние строки):',
        rules: [{ re: 'hello-node\\s+1\\s', fail: 'В списке нет образа hello-node с тегом 1: сборка прошла?' }],
        reject: [{ re: 'ERROR|failed to solve', fail: 'Сборка упала — найди первую строку с ERROR: чаще всего опечатка в имени файла или нет файла в папке.' }],
        sample: `REPOSITORY   TAG   IMAGE ID       CREATED          SIZE
hello-node   1     3c1d0b6f2a9e   10 seconds ago   160MB`,
      },
      hints: ['«COPY failed: file not found» — вы запускаете команду не из папки dockerlab или файл server.js назван иначе.'],
    },
    {
      title: 'Запусти и проверь',
      text: 'Запускаем в фоне с пробросом порта и обращаемся к серверу. Запомните число в конце ответа: это номер процесса (PID) внутри контейнера.',
      commands: `
docker run -d --name hn -p 3000:3000 hello-node:1
sleep 1
curl -s localhost:3000
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод (последняя строка — ответ сервера):',
        rules: [{ re: '^hello from 1$', fail: 'Ожидалась строка «hello from 1». Если PID другой — CMD записан в shell-форме? Проверь Dockerfile.' }],
        reject: [{ re: 'Connection refused|Empty reply|already in use|port is already allocated', fail: 'Порт 3000 занят или контейнер ещё не поднялся. Освободи порт или подожди секунду.' }],
        sample: `9b1d5e2c7a4f8e0d3c6b9a1f4e7d0c3b6a9f2e5d8c1b4a7f0e3d6c9b2a5f8e1d
hello from 1`,
      },
    },
    {
      title: 'Поменяй переменную без пересборки',
      text: '`-e GREETING=bonjour` перекрывает `ENV` из образа только для этого контейнера. Образ при этом не меняется: так один образ работает в разных окружениях.',
      commands: `
docker rm -f hn
docker run -d --name hn -p 3000:3000 -e GREETING=bonjour hello-node:1
sleep 1
curl -s localhost:3000
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команд:',
        rules: [{ re: '^bonjour from 1$', fail: 'Ожидалась строка «bonjour from 1»: значение из -e не применилось.' }],
        sample: `hn
5f2a8c0e1d4b7a9c3e6f0b2d5a8c1e4f7b0d3a6c9e2f5b8a1d4c7e0f3b6a9d2c
bonjour from 1`,
      },
    },
    {
      title: 'Подмени команду запуска',
      text: 'Слова после имени образа заменяют `CMD` целиком. `--rm` удалит контейнер после завершения. Здесь вместо сервера запустится `node -v`.',
      commands: `
docker run --rm hello-node:1 node -v
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: '^v22\\.\\d+\\.\\d+$', fail: 'Ожидалась версия Node вида v22.x.y: команда после образа не применилась.' }],
        sample: `v22.11.0`,
      },
    },
    {
      title: 'Кто запустил процесс',
      text: 'Инструкция `USER node` сделала так, что процесс работает от обычного пользователя, а не от root. Проверим командой `whoami` внутри уже запущенного контейнера.',
      commands: `
docker exec hn whoami
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: '^node$', fail: 'Ожидалось node. root означает, что инструкция USER не сработала.' }],
        sample: `node`,
      },
    },
    {
      title: 'История слоёв',
      text: '`docker history` показывает, из каких инструкций собран образ (каждая — слой; подробно — урок про слои и кэш). Новые слои сверху.',
      commands: `
docker history hello-node:1
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод (первые строки):',
        rules: [
          { re: 'CMD', fail: 'Нет строки с CMD в истории.' },
          { re: 'server\\.js', fail: 'Нет слоя с COPY server.js.' },
        ],
        sample: `IMAGE          CREATED          CREATED BY                                      SIZE      COMMENT
3c1d0b6f2a9e   2 minutes ago    CMD ["node" "server.js"]                        0B        buildkit.dockerfile.v0
<missing>      2 minutes ago    USER node                                       0B        buildkit.dockerfile.v0
<missing>      2 minutes ago    EXPOSE map[3000/tcp:{}]                         0B        buildkit.dockerfile.v0
<missing>      2 minutes ago    ENV GREETING=hello                              0B        buildkit.dockerfile.v0
<missing>      2 minutes ago    COPY server.js . # buildkit                     198B      buildkit.dockerfile.v0`,
      },
    },
    {
      title: 'ENTRYPOINT или CMD?',
      text: 'Закрепим различие.',
      check: {
        type: 'question',
        question: 'Вы хотите, чтобы образ всегда запускал `node`, а имя скрипта по умолчанию было `server.js`, но его можно было заменить в `docker run`. Как записать?',
        options: [
          { text: 'ENTRYPOINT ["node"] и CMD ["server.js"].', correct: true, explain: 'ENTRYPOINT задаёт неизменную часть, CMD — аргументы по умолчанию, которые заменяются словами после имени образа.' },
          { text: 'CMD ["node"] и ENTRYPOINT ["server.js"].', explain: 'Наоборот: ENTRYPOINT был бы аргументом, а CMD — программой; получится «server.js node».' },
          { text: 'Только CMD ["node", "server.js"]: имя скрипта в docker run заменит только вторую часть.', explain: 'Слова после имени образа заменят CMD целиком, и `node` тоже пропадёт.' },
        ],
      },
    },
  ],
  cleanup: `docker rm -f hn
docker rmi hello-node:1
cd .. && rm -rf dockerlab`,
});
