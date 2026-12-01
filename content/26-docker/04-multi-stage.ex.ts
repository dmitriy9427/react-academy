import { exercise, lab, quiz } from '../../src/data/types';
import { HAS_CODE, PARSE_DOCKERFILE_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// 1. resolveFrom (J)
// ---------------------------------------------------------------------------

const RESOLVE_FROM_CODE = String.raw`
function resolveFrom(ref, names) {
  const r = ref.toLowerCase();
  if (/^\d+$/.test(r)) {
    const n = Number(r);
    if (n >= names.length) throw new Error('invalid stage index: ' + ref);
    return { type: 'stage', index: n };
  }
  const i = names.indexOf(r);
  return i === -1 ? { type: 'image', image: ref } : { type: 'stage', index: i };
}
`;

export const resolveFromExercise = exercise({
  id: 'docker-resolve-from',
  title: 'resolveFrom: что такое --from — стадия или чужой образ',
  level: 'J',
  starter: String.raw`
// В COPY --from=значение значение бывает тремя вещами: именем стадии (build), номером стадии (0, 1…) или именем ОБРАЗА (nginx:alpine) — тогда файлы берутся из него.
// resolveFrom(ref, names) -> { type: 'stage', index } или { type: 'image', image: ref }
//   names — имена УЖЕ объявленных выше стадий строчными буквами, по порядку; у стадии без имени — null. Пример: ['build', null, 'test'].
// Правила:
//   • ref из цифр — номер стадии: если номер меньше names.length — { type: 'stage', index: номер }, иначе ошибка new Error('invalid stage index: ' + ref).
//   • иначе имя сравнивается с names БЕЗ учёта регистра (Build = build): нашлось — { type: 'stage', index }.
//   • не нашлось — это образ: { type: 'image', image: ref } (ref как написан).
function resolveFrom(ref, names) {
  return null;
}
`,
  solution: RESOLVE_FROM_CODE,
  tests: String.raw`
it('имя стадии', () => {
  expect(resolveFrom('build', ['build'])).toEqual({ type: 'stage', index: 0 });
  expect(resolveFrom('test', ['build', null, 'test'])).toEqual({ type: 'stage', index: 2 });
});

it('регистр имени не важен', () => {
  expect(resolveFrom('BUILD', ['build'])).toEqual({ type: 'stage', index: 0 });
});

it('неизвестное имя — это образ, ref как написан', () => {
  expect(resolveFrom('nginx:alpine', ['build'])).toEqual({ type: 'image', image: 'nginx:alpine' });
  expect(resolveFrom('Node:22', [])).toEqual({ type: 'image', image: 'Node:22' });
});

it('номер стадии', () => {
  expect(resolveFrom('0', ['build', null])).toEqual({ type: 'stage', index: 0 });
  expect(resolveFrom('1', ['build', null])).toEqual({ type: 'stage', index: 1 });
});

it('номер не меньше числа объявленных стадий — ошибка', () => {
  expect(() => resolveFrom('2', ['build', null])).toThrow('invalid stage index: 2');
  expect(() => resolveFrom('0', [])).toThrow('invalid stage index');
});

it('стадия без имени не находится по слову null', () => {
  expect(resolveFrom('null', [null])).toEqual({ type: 'image', image: 'null' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала номер', text: 'Если значение целиком из цифр, это номер стадии (счёт с нуля, в порядке появления `FROM`). Проверка `/^\\d+$/` отличает `0` от `nginx:1`. Номер, за которым нет объявленной выше стадии, — ошибка: стадию, которой ещё нет, копировать нельзя.', code: "if (/^\\d+$/.test(r)) { … }" },
      { title: 'Потом имя', text: 'Имена стадий в Docker не зависят от регистра, поэтому сравниваем строчные буквы. `names.indexOf(r)` даёт номер стадии или `-1`.' },
      { title: 'Иначе — образ', text: 'Всё, что не оказалось стадией, Docker считает именем образа и скачивает его: так `COPY --from=nginx:alpine /etc/nginx/nginx.conf .` берёт файл прямо из образа.' },
    ],
    mistakes: [
      'Сравнивать имя с `names` без приведения к нижнему регистру: `--from=Build` не найдёт стадию `build`.',
      'Считать число в `names.length` допустимым номером: стадия с таким номером ещё не объявлена.',
      'Выдавать ошибку для неизвестного имени: это не ошибка, это внешний образ.',
    ],
  },
  hints: [
    'Три случая в таком порядке: число, известное имя, всё остальное.',
    '`names` может содержать `null` (стадия без имени): `indexOf` по строке его просто не найдёт.',
    'В ответе для образа возвращайте `ref` как написан, без `toLowerCase`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. stages (M)
// ---------------------------------------------------------------------------

const STAGES_CODE = String.raw`
function stages(text) {
  const items = parseDockerfile(text);
  const result = [];
  const names = [];
  for (const item of items) {
    if (item.name === 'FROM') {
      const parts = item.args.split(/\s+/).filter((p) => !p.startsWith('--'));
      const base = parts[0];
      let name = null;
      if (parts.length === 3 && parts[1].toUpperCase() === 'AS') name = parts[2].toLowerCase();
      else if (parts.length !== 1) throw new Error('invalid FROM at line ' + item.line);
      if (name !== null) {
        if (!/^[a-z][a-z0-9_.-]*$/.test(name)) throw new Error('invalid stage name: ' + name);
        if (names.includes(name)) throw new Error('duplicate stage name: ' + name);
      }
      const from = names.indexOf(base.toLowerCase());
      result.push({ index: result.length, name, base, from: from === -1 ? null : from, instructions: [] });
      names.push(name);
    } else if (result.length === 0) {
      if (item.name !== 'ARG') throw new Error('instruction before FROM at line ' + item.line);
    } else {
      result[result.length - 1].instructions.push(item);
    }
  }
  if (result.length === 0) throw new Error('no FROM instruction');
  return result;
}
`;

export const stagesExercise = exercise({
  id: 'docker-stages',
  title: 'stages: разбираем Dockerfile на стадии',
  level: 'M',
  starter: String.raw`
// Каждая инструкция FROM начинает новую стадию. stages(text) -> массив стадий по порядку:
//   { index, name, base, from, instructions }
//   index — номер стадии с нуля; name — имя после AS строчными буквами или null; base — образ или имя прежней стадии КАК НАПИСАНО в FROM;
//   from — номер ПРЕДЫДУЩЕЙ стадии, если base — её имя (без учёта регистра), иначе null (это образ);
//   instructions — инструкции этой стадии без самого FROM, в виде { name, args, line } (как у parseDockerfile).
// Разбор FROM: аргументы через пробелы, слова, начинающиеся с «--» (например --platform=linux/amd64), отбрасываются. Остаётся «образ» или «образ AS имя»
//   (AS в любом регистре). Любая другая форма — new Error('invalid FROM at line N'), N — номер строки FROM.
// Ошибки (тексты начинаются так): имя стадии не подходит под /^[a-z][a-z0-9_.-]*$/ после приведения к нижнему регистру — 'invalid stage name: имя';
//   повтор имени — 'duplicate stage name: имя'; инструкция (кроме ARG) до первого FROM — 'instruction before FROM at line N'
//   (ARG до первого FROM допустим и в стадии не учитывается); нет ни одного FROM — 'no FROM instruction'.
// Готово: parseDockerfile (из урока 02).
${HAS_CODE}${PARSE_DOCKERFILE_CODE}
function stages(text) {
  return [];
}
`,
  solution: HAS_CODE + PARSE_DOCKERFILE_CODE + STAGES_CODE,
  tests: String.raw`
const SPA = ['FROM node:22-alpine AS build', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build', '', 'FROM nginx:alpine', 'COPY --from=build /app/dist /usr/share/nginx/html'].join('\n');

it('две стадии: сборка и раздача', () => {
  const s = stages(SPA);
  expect(s.length).toBe(2);
  expect(s[0].index).toBe(0);
  expect(s[0].name).toBe('build');
  expect(s[0].base).toBe('node:22-alpine');
  expect(s[0].from).toBe(null);
  expect(s[0].instructions.map((i) => i.name)).toEqual(['WORKDIR', 'COPY', 'RUN', 'COPY', 'RUN']);
  expect(s[1]).toEqual({ index: 1, name: null, base: 'nginx:alpine', from: null, instructions: [{ name: 'COPY', args: '--from=build /app/dist /usr/share/nginx/html', line: 9 }] });
});

it('номера строк инструкций сохраняются', () => {
  const s = stages(SPA);
  expect(s[0].instructions.map((i) => i.line)).toEqual([2, 3, 4, 5, 6]);
});

it('AS и имя в любом регистре; имя становится строчным, base — как написано', () => {
  const s = stages('from Node:22 as Build\nRUN x');
  expect(s[0].name).toBe('build');
  expect(s[0].base).toBe('Node:22');
});

it('флаг --platform отбрасывается', () => {
  const s = stages('FROM --platform=linux/amd64 node:22 AS build');
  expect(s[0].base).toBe('node:22');
  expect(s[0].name).toBe('build');
  expect(stages('FROM --platform=linux/arm64 alpine')[0].base).toBe('alpine');
});

it('FROM прежней стадии: from — её номер, регистр не важен', () => {
  const s = stages('FROM node AS base\nFROM base AS dev\nFROM BASE AS build\nFROM nginx\nFROM dev');
  expect(s.map((x) => x.from)).toEqual([null, 0, 0, null, 1]);
  expect(s[2].base).toBe('BASE');
});

it('имя стадии, объявленной ниже или совпадающей с образом, образом и остаётся', () => {
  const s = stages('FROM later AS a\nFROM node AS later');
  expect(s[0].from).toBe(null);
  expect(s[1].from).toBe(null);
});

it('ARG до первого FROM допустим и в стадию не попадает', () => {
  const s = stages('ARG NODE=22\nFROM node:22\nRUN x');
  expect(s.length).toBe(1);
  expect(s[0].instructions).toEqual([{ name: 'RUN', args: 'x', line: 3 }]);
});

it('другая инструкция до FROM — ошибка с номером строки', () => {
  expect(() => stages('# комментарий\nRUN x\nFROM node')).toThrow('instruction before FROM at line 2');
});

it('нет FROM — ошибка', () => {
  expect(() => stages('')).toThrow('no FROM instruction');
  expect(() => stages('# только комментарий\nARG A=1')).toThrow('no FROM instruction');
});

it('одинаковые имена — ошибка, даже в разном регистре', () => {
  expect(() => stages('FROM a AS x\nFROM b AS X')).toThrow('duplicate stage name: x');
});

it('неверная форма FROM и неверное имя', () => {
  expect(() => stages('FROM a AS')).toThrow('invalid FROM at line 1');
  expect(() => stages('FROM a b c')).toThrow('invalid FROM at line 1');
  expect(() => stages('RUN x\nFROM a')).toThrow('instruction before FROM');
  expect(() => stages('\nFROM a AS 1x')).toThrow('invalid stage name: 1x');
  expect(stages('FROM a AS b-c_d.e1')[0].name).toBe('b-c_d.e1');
});

it('продолжение строк и комментарии разбирает parseDockerfile', () => {
  const s = stages('FROM node AS b\nRUN a \\\n  # внутри\n  && b\nCOPY x y');
  expect(s[0].instructions).toEqual([{ name: 'RUN', args: 'a && b', line: 2 }, { name: 'COPY', args: 'x y', line: 5 }]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Опираемся на parseDockerfile', text: 'Список инструкций у нас уже есть. Стадия — это отрезок между двумя `FROM`: идём по инструкциям и на каждом `FROM` заводим новую стадию, а остальные инструкции дописываем в последнюю заведённую.' },
      { title: 'Разбор строки FROM', text: 'Слова с `--` (например `--platform=…`) — флаги, их пропускаем. Остаётся одно слово (образ) или три: образ, `AS`, имя. Имя Docker приводит к нижнему регистру — делаем так же и храним список имён, чтобы ловить повторы.', code: "const parts = item.args.split(/\\s+/).filter((p) => !p.startsWith('--'));" },
      { title: 'Поле from', text: 'Если образ в `FROM` совпал с именем одной из ПРЕДЫДУЩИХ стадий, это не образ из реестра, а наследование: новая стадия начинается с готового результата той. Ищем только среди уже объявленных, поэтому имя, объявленное ниже, образом и остаётся.' },
      { title: 'Особые случаи', text: '`ARG` до первого `FROM` — особая «глобальная» переменная, в стадии её нет. Любая другая инструкция до `FROM` — ошибка. Нет ни одного `FROM` — тоже.' },
    ],
    mistakes: [
      'Искать имя базы среди всех стадий, включая объявленные ниже: наследовать можно только от прежней.',
      'Хранить имя стадии как написано: `Build` и `build` — одна и та же стадия.',
      'Класть сам `FROM` в `instructions`: в списке только то, что выполняется внутри стадии.',
    ],
  },
  hints: [
    'Держите массив `names` рядом с `result`, он понадобится и для повторов, и для поиска `from`.',
    'Сначала простой случай (две стадии без флагов), потом `AS` в разном регистре, потом ошибки.',
    '`ARG` до первого `FROM`: `result.length === 0` и `item.name === \'ARG\'` — просто пропустите.',
  ],
});

// ---------------------------------------------------------------------------
// 3. finalFiles (M)
// ---------------------------------------------------------------------------

const PATH_CODE = String.raw`
function resolvePath(cwd, p) {
  const parts = (p.startsWith('/') ? p : cwd + '/' + p).split('/');
  const out = [];
  for (const x of parts) {
    if (x === '' || x === '.') continue;
    if (x === '..') out.pop();
    else out.push(x);
  }
  return '/' + out.join('/');
}
`;

const FINAL_FILES_CODE = String.raw`
function finalFiles(text, world, target) {
  const all = stages(text);
  let goal = all.length - 1;
  if (target !== undefined) {
    goal = all.findIndex((s) => s.name === String(target).toLowerCase());
    if (goal === -1) throw new Error('unknown target: ' + target);
  }
  const names = all.map((s) => s.name);
  const bases = world.bases || {};
  const runs = world.runs || {};
  const context = world.context.map((f) => f.replace(/^(\.?\/)+/, ''));
  const memo = [];
  const join = (dir, rel) => (dir === '/' ? '' : dir) + '/' + rel;
  const build = (i) => {
    if (memo[i]) return memo[i];
    const st = all[i];
    let files;
    let cwd;
    if (st.from !== null) {
      const parent = build(st.from);
      files = new Set(parent.files);
      cwd = parent.cwd;
    } else {
      files = new Set(bases[st.base] || []);
      cwd = '/';
    }
    for (const ins of st.instructions) {
      if (ins.name === 'WORKDIR') {
        cwd = resolvePath(cwd, ins.args);
      } else if (ins.name === 'RUN') {
        for (const p of runs[ins.args] || []) files.add(resolvePath(cwd, p));
      } else if (ins.name === 'COPY') {
        const words = ins.args.split(/\s+/);
        const flags = words.filter((w) => w.startsWith('--'));
        const paths = words.filter((w) => !w.startsWith('--'));
        const dest = paths.pop();
        const fromFlag = flags.map((f) => /^--from=(.+)$/.exec(f)).find(Boolean);
        let pool = context;
        let srcCwd = null;
        if (fromFlag) {
          const ref = resolveFrom(fromFlag[1], names.slice(0, i));
          if (ref.type === 'stage') {
            const src = build(ref.index);
            pool = [...src.files];
            srcCwd = src.cwd;
          } else {
            pool = bases[ref.image] || [];
            srcCwd = '/';
          }
        }
        const destDir = resolvePath(cwd, dest);
        let asDir = /\/$/.test(dest) || dest === '.' || paths.length > 1;
        const copies = [];
        for (const raw of paths) {
          const s = srcCwd === null ? raw.replace(/^(\.?\/)+/, '').replace(/\/+$/, '') : resolvePath(srcCwd, raw);
          let hits;
          if (srcCwd === null && (s === '.' || s === '')) {
            hits = pool.map((f) => [f, f]);
            asDir = true;
          } else if (s.includes('*')) {
            const re = new RegExp('^' + s.replace(/[.+^(){}|$[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
            hits = pool.filter((f) => re.test(f)).map((f) => [f, f.split('/').pop()]);
            asDir = true;
          } else if (pool.includes(s)) {
            hits = [[s, s.split('/').pop()]];
          } else {
            hits = pool.filter((f) => f.startsWith(s + '/')).map((f) => [f, f.slice(s.length + 1)]);
            asDir = true;
          }
          if (hits.length === 0) throw new Error('not found: ' + raw);
          copies.push(...hits);
        }
        for (const [, rel] of copies) files.add(asDir ? join(destDir, rel) : destDir);
      }
    }
    memo[i] = { files, cwd };
    return memo[i];
  };
  return [...build(goal).files].sort();
}
`;

export const finalFilesExercise = exercise({
  id: 'docker-final-files',
  title: 'finalFiles: что окажется в итоговом образе',
  level: 'M',
  starter: String.raw`
// Итоговый образ — это ТОЛЬКО последняя стадия (или стадия --target). Файлы других стадий в него не попадают, кроме тех, что скопировал COPY --from.
// finalFiles(text, world, target?) -> отсортированный (sort() по умолчанию) массив абсолютных путей файлов итоговой стадии.
//   world.context — пути контекста сборки (папки ./ нет, только файлы: ['package.json', 'src/main.js']);
//   world.bases   — файлы образов: { 'node:22-alpine': ['/usr/local/bin/node'] } (нет образа в объекте — пусто);
//   world.runs    — что создаёт команда RUN: { 'npm run build': ['dist/index.html'] }. Пути относительно WORKDIR, если не начинаются с «/»;
//                   команды, которой нет в объекте, не создают ничего.
//   target — имя стадии (без учёта регистра), необязательно; нет такой — new Error('unknown target: ' + target).
// Модель стадии: набор путей и текущая папка (WORKDIR, сначала «/»). Стадия «FROM образ» стартует с world.bases[образ]; «FROM прежняя_стадия» — с копии её файлов и её WORKDIR.
//   WORKDIR p — меняет папку (относительный путь — от текущей).
//   RUN команда — добавляет world.runs[команда] (через resolvePath от текущей папки).
//   COPY [флаги] источник… назначение — флаги «--…» отбрасываются, кроме --from=ref (разбирает готовая resolveFrom: стадия или образ — тогда пул файлов
//     этой стадии или образа с её WORKDIR, пути источников относительны к нему; иначе пул — world.context). Последнее слово — назначение.
//     Источник: «.» (только из контекста) — все файлы; с «*» — файлы, чей путь целиком подходит (звёздочка внутри имени, через «/» не переходит);
//     точное совпадение с файлом; иначе папка — все файлы внутри неё (внутри папки пути сохраняются относительно неё).
//     Ничего не нашлось — new Error('not found: ' + источник как написан).
//     Назначение — папка, если оно оканчивается на «/», равно «.», источников несколько или источник — «.», шаблон или папка; тогда файл лежит в назначение/относительный_путь
//     (для шаблона относительный путь — только имя файла). Иначе (один файл) назначение — полное имя нового файла.
//     Назначение считается через resolvePath от текущей папки.
// Готовы: parseDockerfile, stages, resolveFrom, resolvePath.
${HAS_CODE}${PARSE_DOCKERFILE_CODE}${RESOLVE_FROM_CODE}${STAGES_CODE}${PATH_CODE}
function finalFiles(text, world, target) {
  return [];
}
`,
  solution: HAS_CODE + PARSE_DOCKERFILE_CODE + RESOLVE_FROM_CODE + STAGES_CODE + PATH_CODE + FINAL_FILES_CODE,
  tests: String.raw`
const WORLD = {
  context: ['package.json', 'package-lock.json', 'src/main.js', 'README.md'],
  bases: { 'node:22-alpine': ['/usr/local/bin/node'], 'nginx:alpine': ['/usr/sbin/nginx', '/etc/nginx/nginx.conf'] },
  runs: { 'npm ci': ['node_modules/react/index.js'], 'npm run build': ['dist/index.html', 'dist/assets/app.js'] },
};
const SPA = ['FROM node:22-alpine AS build', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build', '', 'FROM nginx:alpine', 'COPY --from=build /app/dist /usr/share/nginx/html'].join('\n');

it('SPA: в итоговом образе nginx и только собранная папка', () => {
  expect(finalFiles(SPA, WORLD)).toEqual([
    '/etc/nginx/nginx.conf',
    '/usr/sbin/nginx',
    '/usr/share/nginx/html/assets/app.js',
    '/usr/share/nginx/html/index.html',
  ]);
});

it('--target на стадию сборки: в образе всё, что в ней было', () => {
  expect(finalFiles(SPA, WORLD, 'build')).toEqual([
    '/app/README.md',
    '/app/dist/assets/app.js',
    '/app/dist/index.html',
    '/app/node_modules/react/index.js',
    '/app/package-lock.json',
    '/app/package.json',
    '/app/src/main.js',
    '/usr/local/bin/node',
  ]);
  expect(finalFiles(SPA, WORLD, 'BUILD').length).toBe(8);
});

it('неизвестный target', () => {
  expect(() => finalFiles(SPA, WORLD, 'nope')).toThrow('unknown target: nope');
});

it('одностадийная сборка: в образе и исходники, и node_modules', () => {
  const one = 'FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci';
  const files = finalFiles(one, WORLD);
  expect(files).toContain('/app/src/main.js');
  expect(files).toContain('/app/node_modules/react/index.js');
  expect(files).toContain('/usr/local/bin/node');
});

it('одиночный файл: назначение — имя или папка', () => {
  const w = { context: ['a.txt', 'b.txt'] };
  expect(finalFiles('FROM x\nCOPY a.txt /etc/renamed.txt', w)).toEqual(['/etc/renamed.txt']);
  expect(finalFiles('FROM x\nCOPY a.txt /etc/', w)).toEqual(['/etc/a.txt']);
  expect(finalFiles('FROM x\nWORKDIR /srv\nCOPY a.txt sub/', w)).toEqual(['/srv/sub/a.txt']);
  expect(finalFiles('FROM x\nWORKDIR /srv\nCOPY a.txt .', w)).toEqual(['/srv/a.txt']);
  expect(finalFiles('FROM x\nCOPY a.txt b.txt /dst', w)).toEqual(['/dst/a.txt', '/dst/b.txt']);
});

it('папка-источник: содержимое без самой папки', () => {
  const w = { context: ['src/a.js', 'src/lib/b.js', 'other/c.js'] };
  expect(finalFiles('FROM x\nCOPY src ./out', w)).toEqual(['/out/a.js', '/out/lib/b.js']);
  expect(finalFiles('FROM x\nCOPY src/ /out/', w)).toEqual(['/out/a.js', '/out/lib/b.js']);
});

it('шаблон: только имена файлов, звёздочка не переходит через слэш', () => {
  const w = { context: ['package.json', 'package-lock.json', 'sub/package.json', 'a.js'] };
  expect(finalFiles('FROM x\nCOPY package*.json /d/', w)).toEqual(['/d/package-lock.json', '/d/package.json']);
});

it('одна точка, шаблон или папка без «/» на конце назначения — это всё равно папка', () => {
  const w = { context: ['a.txt', 'b.txt', 'sub/c.txt'] };
  expect(finalFiles('FROM x\nCOPY . /app', w)).toEqual(['/app/a.txt', '/app/b.txt', '/app/sub/c.txt']);
  expect(finalFiles('FROM x\nCOPY ./ /app', w)).toEqual(['/app/a.txt', '/app/b.txt', '/app/sub/c.txt']);
  expect(finalFiles('FROM x\nCOPY *.txt /d', w)).toEqual(['/d/a.txt', '/d/b.txt']);
  expect(finalFiles('FROM x\nCOPY sub /d', w)).toEqual(['/d/c.txt']);
});

it('нет источника — ошибка с именем как написано', () => {
  expect(() => finalFiles('FROM x\nCOPY missing.txt /d', { context: ['a.txt'] })).toThrow('not found: missing.txt');
  expect(() => finalFiles('FROM x AS a\nFROM y\nCOPY --from=a /nothing /d', { context: [] })).toThrow('not found: /nothing');
});

it('флаги, кроме --from, игнорируются', () => {
  expect(finalFiles('FROM x\nCOPY --chown=node:node a.txt /d/', { context: ['a.txt'] })).toEqual(['/d/a.txt']);
});

it('FROM прежней стадии наследует файлы и WORKDIR', () => {
  const w = { context: ['a.txt', 'b.txt'], bases: { alpine: ['/bin/sh'] } };
  const df = 'FROM alpine AS base\nWORKDIR /srv\nCOPY a.txt .\nFROM base\nCOPY b.txt .';
  expect(finalFiles(df, w)).toEqual(['/bin/sh', '/srv/a.txt', '/srv/b.txt']);
  expect(finalFiles(df, w, 'base')).toEqual(['/bin/sh', '/srv/a.txt']);
});

it('COPY --from образа берёт файлы образа', () => {
  const w = { context: [], bases: { 'nginx:alpine': ['/etc/nginx/nginx.conf', '/usr/sbin/nginx'], busybox: [] } };
  expect(finalFiles('FROM busybox\nCOPY --from=nginx:alpine /etc/nginx/nginx.conf /conf/', w)).toEqual(['/conf/nginx.conf']);
});

it('--from по номеру и относительный путь от WORKDIR исходной стадии', () => {
  const w = { context: ['x.txt'], runs: { make: ['out/bin'] } };
  const df = 'FROM a\nWORKDIR /w\nCOPY x.txt .\nRUN make\nFROM b\nCOPY --from=0 out /final';
  expect(finalFiles(df, w)).toEqual(['/final/bin']);
});

it('--from на стадию, объявленную ниже, — это образ, а не стадия', () => {
  const w = { context: [], bases: { later: ['/l'] } };
  expect(finalFiles('FROM a AS first\nCOPY --from=later /l /x\nFROM b AS later', w, 'first')).toEqual(['/x']);
});

it('неизвестный образ — пустой набор, неизвестная команда RUN ничего не создаёт', () => {
  expect(finalFiles('FROM nothing\nRUN whatever', { context: [] })).toEqual([]);
});

it('RUN: абсолютный и относительный пути', () => {
  const w = { context: [], runs: { go: ['/abs/x', 'rel/y', './z'] } };
  expect(finalFiles('FROM a\nWORKDIR /w\nRUN go', w)).toEqual(['/abs/x', '/w/rel/y', '/w/z']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Стадия — набор путей и папка', text: 'Достаточно держать для каждой стадии два значения: `Set` путей файлов и текущий `WORKDIR`. Стадия `FROM образ` начинается с файлов образа; `FROM прежняя_стадия` — с копии файлов и папки той стадии. Копию (`new Set(parent.files)`) делаем, чтобы наследник не менял родителя.' },
      { title: 'Инструкции стадии по порядку', text: '`WORKDIR` двигает текущую папку. `RUN` добавляет то, что про неё сказано в `world.runs`. `COPY` — самая сложная: нужно выбрать пул файлов (контекст, другая стадия или образ), найти среди них источники и решить, лежит ли результат в папке назначения или это новое имя файла.' },
      { title: 'Файл, шаблон или папка', text: 'Источник проверяем в таком порядке: `.` — всё из контекста; есть `*` — шаблон по полному пути; точное имя файла; иначе папка — всё, что начинается с `имя/`. Для папки и шаблона назначение всегда папка. Ничего не нашлось — ошибка.' },
      { title: 'Итог — только целевая стадия', text: 'Строим нужную стадию (последнюю или `--target`) и возвращаем её пути по алфавиту. Остальные стадии участвуют, только когда на них ссылается `FROM` или `COPY --from`.', code: "return [...build(goal).files].sort();" },
    ],
    mistakes: [
      'Объединять файлы всех стадий: это и есть одностадийная сборка с раздутым образом.',
      'Менять множество родительской стадии при наследовании: файлы наследника попадут в неё.',
      'Копировать саму папку вместо её содержимого: `COPY src ./out` кладёт `src/a.js` в `out/a.js`, а не в `out/src/a.js`.',
      'Склеивать корень и путь через `/` без проверки: от `/` получится `//a.txt`.',
    ],
  },
  hints: [
    'Сначала сделайте `build(i)` для одной стадии без `COPY --from`, потом добавьте пул файлов другой стадии.',
    'Для пути назначения используйте готовую `resolvePath(cwd, dest)`; признак «это папка» нужно взять ИЗ СЫРОГО `dest` (оканчивается на `/`).',
    'Файлы стадии и образа лежат с абсолютными путями, файлы контекста — с относительными: источники в них ищите в той же форме.',
  ],
});

// ---------------------------------------------------------------------------
// 4. planBuild (S)
// ---------------------------------------------------------------------------

const PLAN_BUILD_CODE = String.raw`
function planBuild(text, target) {
  const all = stages(text);
  let goal = all.length - 1;
  if (target !== undefined) {
    goal = all.findIndex((s) => s.name === String(target).toLowerCase());
    if (goal === -1) throw new Error('unknown target: ' + target);
  }
  const names = all.map((s) => s.name);
  const deps = all.map((st, i) => {
    const d = new Set();
    if (st.from !== null) d.add(st.from);
    for (const ins of st.instructions) {
      if (ins.name !== 'COPY') continue;
      const m = /--from=(\S+)/.exec(ins.args);
      if (!m) continue;
      const ref = resolveFrom(m[1], names.slice(0, i));
      if (ref.type === 'stage') d.add(ref.index);
    }
    return [...d].sort((a, b) => a - b);
  });
  const need = new Set();
  const visit = (i) => {
    if (need.has(i)) return;
    need.add(i);
    deps[i].forEach(visit);
  };
  visit(goal);
  const needed = [...need].sort((a, b) => a - b);
  const level = {};
  for (const i of needed) level[i] = deps[i].length ? 1 + Math.max(...deps[i].map((d) => level[d])) : 0;
  const waves = [];
  for (const i of needed) (waves[level[i]] = waves[level[i]] || []).push(i);
  return { goal, needed, skipped: all.map((_, i) => i).filter((i) => !need.has(i)), waves };
}
`;

export const planBuildExercise = exercise({
  id: 'docker-plan-build',
  title: '🔧 planBuild: граф стадий как у BuildKit',
  level: 'S',
  starter: String.raw`
// BuildKit не выполняет стадии подряд «сверху вниз»: он строит ГРАФ зависимостей, собирает только нужное для цели и независимые стадии — параллельно.
// planBuild(text, target?) -> { goal, needed, skipped, waves }
//   goal — номер целевой стадии: последняя, а при target (имя без учёта регистра) — стадия с этим именем; нет такой — new Error('unknown target: ' + target).
//   Зависимости стадии: (1) стадия, из которой она наследуется (поле from); (2) стадии, на которые ссылается COPY --from=ref в ЕЁ инструкциях
//   (ref разбирает resolveFrom со списком имён ПРЕДЫДУЩИХ стадий: ссылка на образ — не зависимость, неверный номер — ошибка из resolveFrom).
//   needed — номера стадий, которые нужно собрать (цель и всё, от чего она зависит прямо или через цепочку), по возрастанию.
//   skipped — остальные стадии, по возрастанию.
//   waves — «волны»: массив массивов номеров из needed. Волна 0 — стадии без зависимостей, волна k — стадии, чья самая поздняя зависимость в волне k-1
//   (то есть уровень = 1 + максимальный уровень зависимостей). Внутри волны стадии по возрастанию; стадии одной волны BuildKit собирает параллельно.
// Готовы: parseDockerfile, stages, resolveFrom.
${HAS_CODE}${PARSE_DOCKERFILE_CODE}${RESOLVE_FROM_CODE}${STAGES_CODE}
function planBuild(text, target) {
  return null;
}
`,
  solution: HAS_CODE + PARSE_DOCKERFILE_CODE + RESOLVE_FROM_CODE + STAGES_CODE + PLAN_BUILD_CODE,
  tests: String.raw`
const DF = [
  'FROM node:22 AS deps',
  'RUN npm ci',
  'FROM node:22 AS build',
  'COPY --from=deps /app/node_modules ./node_modules',
  'RUN npm run build',
  'FROM node:22 AS test',
  'COPY --from=deps /app/node_modules ./node_modules',
  'RUN npm test',
  'FROM nginx:alpine',
  'COPY --from=build /app/dist /usr/share/nginx/html',
].join('\n');

it('по умолчанию цель — последняя стадия, ненужная пропускается', () => {
  expect(planBuild(DF)).toEqual({ goal: 3, needed: [0, 1, 3], skipped: [2], waves: [[0], [1], [3]] });
});

it('--target: только то, что нужно этой стадии', () => {
  expect(planBuild(DF, 'test')).toEqual({ goal: 2, needed: [0, 2], skipped: [1, 3], waves: [[0], [2]] });
  expect(planBuild(DF, 'deps')).toEqual({ goal: 0, needed: [0], skipped: [1, 2, 3], waves: [[0]] });
  expect(planBuild(DF, 'BUILD').goal).toBe(1);
});

it('неизвестный target', () => {
  expect(() => planBuild(DF, 'nope')).toThrow('unknown target: nope');
  expect(() => planBuild(DF, '3')).toThrow('unknown target');
});

it('одна стадия', () => {
  expect(planBuild('FROM node\nRUN x')).toEqual({ goal: 0, needed: [0], skipped: [], waves: [[0]] });
});

it('независимые стадии попадают в одну волну', () => {
  const df = 'FROM node AS api\nRUN a\nFROM node AS web\nRUN w\nFROM alpine\nCOPY --from=api /a /a\nCOPY --from=web /w /w';
  expect(planBuild(df)).toEqual({ goal: 2, needed: [0, 1, 2], skipped: [], waves: [[0, 1], [2]] });
});

it('наследование через FROM — тоже зависимость', () => {
  const df = 'FROM node AS base\nFROM base AS dev\nFROM base AS build\nFROM nginx\nCOPY --from=build /d /d';
  expect(planBuild(df)).toEqual({ goal: 3, needed: [0, 2, 3], skipped: [1], waves: [[0], [2], [3]] });
  expect(planBuild(df, 'dev')).toEqual({ goal: 1, needed: [0, 1], skipped: [2, 3], waves: [[0], [1]] });
});

it('уровень = 1 + максимальный уровень зависимостей', () => {
  // 0: a; 1: b (из 0); 2: c; 3: итог берёт из 1 и 2 → уровень 3-й стадии = 1 + max(1, 0) = 2
  const df = 'FROM x AS a\nFROM y AS b\nCOPY --from=a /1 /1\nFROM z AS c\nFROM w\nCOPY --from=b /2 /2\nCOPY --from=c /3 /3';
  expect(planBuild(df)).toEqual({ goal: 3, needed: [0, 1, 2, 3], skipped: [], waves: [[0, 2], [1], [3]] });
});

it('COPY --from по номеру', () => {
  const df = 'FROM a\nRUN x\nFROM b\nCOPY --from=0 /x /x';
  expect(planBuild(df)).toEqual({ goal: 1, needed: [0, 1], skipped: [], waves: [[0], [1]] });
});

it('неверный номер и ссылка на себя — ошибка', () => {
  expect(() => planBuild('FROM a\nCOPY --from=5 /x /x')).toThrow('invalid stage index: 5');
  expect(() => planBuild('FROM a\nCOPY --from=0 /x /x')).toThrow('invalid stage index');
  expect(() => planBuild('FROM a\nFROM b\nCOPY --from=2 /x /x')).toThrow('invalid stage index');
});

it('--from внешним образом и повторные ссылки не создают лишних зависимостей', () => {
  const df = 'FROM a AS one\nFROM b\nCOPY --from=nginx:alpine /e /e\nCOPY --from=one /1 /1\nCOPY --from=ONE /2 /2';
  expect(planBuild(df)).toEqual({ goal: 1, needed: [0, 1], skipped: [], waves: [[0], [1]] });
  expect(planBuild('FROM a AS one\nFROM b\nCOPY --from=nginx:alpine /e /e')).toEqual({ goal: 1, needed: [1], skipped: [0], waves: [[1]] });
});

it('ссылка на стадию, объявленную ниже, — это образ, зависимости нет', () => {
  const df = 'FROM a AS first\nCOPY --from=later /l /l\nFROM b AS later';
  expect(planBuild(df, 'first')).toEqual({ goal: 0, needed: [0], skipped: [1], waves: [[0]] });
});

it('COPY без --from зависимостей не добавляет', () => {
  expect(planBuild('FROM a AS x\nFROM b\nCOPY . .')).toEqual({ goal: 1, needed: [1], skipped: [0], waves: [[1]] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зависимости каждой стадии', text: 'Стадия зависит от двух вещей: от той, из которой она наследуется (`from` из `stages`), и от тех, откуда она копирует (`COPY --from=…`). Ссылку разбирает уже готовая `resolveFrom`: образ зависимостью не считается. Для каждой стадии собираем `Set` номеров и сортируем.', code: "const ref = resolveFrom(m[1], names.slice(0, i));\nif (ref.type === 'stage') d.add(ref.index);" },
      { title: 'Что нужно для цели', text: 'Идём от цели назад по зависимостям и помечаем всё достижимое (обычный обход графа в глубину). Помеченное — `needed`, остальное — `skipped`: BuildKit эти стадии просто не запускает.' },
      { title: 'Волны', text: 'Все зависимости стадии объявлены выше неё, поэтому, идя по возрастанию номеров, мы видим уже посчитанные уровни зависимостей. Уровень = 0, если зависимостей нет, иначе 1 + максимум уровней зависимостей. Стадии одного уровня друг от друга не зависят и собираются параллельно.', code: "level[i] = deps[i].length ? 1 + Math.max(...deps[i].map((d) => level[d])) : 0;" },
    ],
    mistakes: [
      'Считать `COPY --from=образ` зависимостью от стадии: образ скачивается, а не собирается.',
      'Брать в `needed` все стадии до цели: стадия, на которую никто не ссылается, пропускается (в примере — `test`).',
      'Ставить волну по числу зависимостей, а не по самой длинной цепочке: итоговая стадия идёт после ВСЕХ, от кого зависит.',
    ],
  },
  hints: [
    'Сначала `needed` без волн (обход от цели), потом `skipped`, потом волны.',
    'Зависимость на более позднюю стадию невозможна, поэтому номера по возрастанию — уже топологический порядок.',
    'Ссылки `--from` ищите регулярным выражением `/--from=(\\S+)/` в `args` инструкций `COPY`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const whyStagesQuiz = quiz({
  id: 'docker-why-stages-quiz',
  level: 'M',
  question: 'Одностадийный образ SPA: `FROM node`, `COPY . .`, `RUN npm ci && npm run build`, `CMD [\"npx\", \"serve\", \"dist\"]`. Что в нём лишнее по сравнению с multi-stage (сборка в `node`, раздача из `nginx`)?',
  options: [
    { text: 'Исходники, `node_modules`, сам Node и кэш менеджера пакетов: нужны только при сборке, а раздаче достаточно папки `dist` и веб-сервера.', correct: true, explain: 'Образ — это всё, что осталось в файловой системе последней стадии. Сборочные инструменты в production-образе увеличивают размер, время скачивания и поверхность атаки (больше пакетов — больше уязвимостей).' },
    { text: 'Ничего: всё в образе нужно для работы сайта.', explain: 'Браузеру нужны только собранные статические файлы. Node с node_modules после сборки не используется.' },
    { text: 'Папка dist: она дублирует исходники.', explain: 'dist — как раз результат, ради которого всё делалось.' },
    { text: 'Инструкция CMD: в Docker нельзя запускать веб-серверы.', explain: 'Можно: контейнер запускает любой процесс.' },
  ],
});

export const targetQuiz = quiz({
  id: 'docker-target-quiz',
  level: 'M',
  question: 'Для чего команда `docker build --target build -t app:debug .`?',
  options: [
    { text: 'Собрать образ из стадии `build` (и всего, что ей нужно): в нём останутся исходники и инструменты, а стадии ниже не выполнятся. Удобно отлаживать сборку или запускать тесты.', correct: true, explain: '--target останавливает сборку на указанной стадии, итоговым образом становится она. Стадии, которые для неё не нужны, BuildKit пропускает.' },
    { text: 'Сохранить результат сборки в папку `build` на диске.', explain: 'Для вывода файлов служит другая опция (--output); --target выбирает стадию.' },
    { text: 'Собрать образ для платформы `build`.', explain: 'Платформа задаётся --platform (например linux/arm64).' },
    { text: 'Собрать только последнюю стадию без предыдущих.', explain: 'Последняя стадия по умолчанию — и так цель; а ей нужны стадии, из которых она копирует.' },
  ],
});

export const stageOrderQuiz = quiz({
  id: 'docker-stage-order-quiz',
  level: 'M',
  question: 'В Dockerfile четыре стадии, а последняя копирует файлы только из второй (`COPY --from=build`). Стадия `test` в середине не нужна итоговому образу. Что сделает BuildKit при обычном `docker build`?',
  options: [
    { text: 'Пропустит `test`: он собирает только стадии, от которых зависит цель. Независимые между собой нужные стадии собирает параллельно.', correct: true, explain: 'Это отличие BuildKit от старого сборщика, который выполнял все инструкции подряд. Поэтому тесты и линтеры можно вынести в отдельные стадии: на обычную сборку они не влияют, а `--target test` запускает их.' },
    { text: 'Выполнит все стадии сверху вниз подряд, а в образ возьмёт последнюю.', explain: 'Так работал старый сборщик. BuildKit строит граф и пропускает лишнее.' },
    { text: 'Остановится с ошибкой: стадия `test` не используется.', explain: 'Неиспользуемая стадия — не ошибка.' },
    { text: 'Включит `test` в итоговый образ, потому что она стоит между другими.', explain: 'В итоговый образ попадает только последняя стадия и то, что в неё скопировали.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба (не прогонялась: на машине автора нет docker)
// ---------------------------------------------------------------------------

export const multiStageLab = lab({
  id: 'docker-multistage-lab',
  samplesFromDocs: true,
  title: 'Multi-stage: что остаётся в итоговом образе',
  level: 'M',
  goal: 'Собрать образ из двух стадий и убедиться, что тяжёлый файл сборочной стадии в итоговый образ не попал, а с `--target` он на месте.',
  requires: ['Docker 24+'],
  steps: [
    {
      title: 'Создай Dockerfile',
      text: 'Вместо настоящей сборки сайта сборочная стадия «производит» два файла: лёгкий результат `out.txt` и тяжёлый «мусор сборки» `big.bin` на 20 МБ. Итоговая стадия берёт только `out.txt`.',
      commands: `
mkdir multilab && cd multilab
`,
      file: {
        path: 'Dockerfile',
        code: `FROM alpine:3.20 AS build
RUN mkdir /data \\
 && head -c 20000000 /dev/zero > /data/big.bin \\
 && echo hello > /data/out.txt

FROM alpine:3.20
COPY --from=build /data/out.txt /data/out.txt
`,
      },
    },
    {
      title: 'Собери итоговый образ и загляни внутрь',
      text: 'Без `--target` итогом становится последняя стадия. `ls /data` покажет, какие файлы в ней лежат.',
      commands: `
docker build -t multi .
docker run --rm multi ls /data
docker run --rm multi cat /data/out.txt
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд `docker run` (без вывода сборки):',
        rules: [
          { re: '^out\\.txt$', fail: 'В /data должен быть файл out.txt.' },
          { re: '^hello$', fail: 'cat должен напечатать hello.' },
        ],
        reject: [{ re: 'big\\.bin', fail: 'big.bin попал в итоговый образ — проверь, что вторая стадия копирует только /data/out.txt, а не /data целиком.' }],
        sample: `out.txt
hello`,
      },
      hints: ['Если `ls` пишет «No such file or directory», проверь путь в `COPY --from=build`: он должен совпадать с путём в первой стадии.'],
    },
    {
      title: 'Собери стадию build как отдельный образ',
      text: '`--target build` останавливает сборку на первой стадии: итогом становится она целиком вместе с тяжёлым файлом.',
      commands: `
docker build --target build -t multi:build .
docker run --rm multi:build ls /data
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод `docker run --rm multi:build ls /data`:',
        rules: [
          { re: '^big\\.bin$', fail: 'В образе стадии build должен быть big.bin.' },
          { re: '^out\\.txt$', fail: 'И out.txt тоже.' },
        ],
        sample: `big.bin
out.txt`,
      },
    },
    {
      title: 'Сравни размеры',
      text: 'Посмотри размеры двух образов: `docker images multi` покажет оба тега.',
      commands: `
docker images multi
`,
      check: {
        type: 'question',
        question: 'Какой образ окажется больше и почему?',
        options: [
          { text: '`multi:build`: он содержит файл на 20 МБ, а `multi` — только маленький `out.txt`.', correct: true, explain: 'Итоговый образ не знает о файлах другой стадии, если их не скопировали. Поэтому в реальном проекте образ раздачи весит десятки мегабайт, а образ сборки — сотни.' },
          { text: '`multi`: в нём две стадии.', explain: 'Стадии — это шаги сборки, а не слои итогового образа: в него попадает одна.' },
          { text: 'Одинаковые: Docker кэширует общую часть.', explain: 'Кэш ускоряет сборку, но размер образа определяют его слои: у multi:build есть слой с big.bin.' },
        ],
      },
    },
  ],
  cleanup: `docker rmi multi multi:build`,
});
