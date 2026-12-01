import { exercise, lab, quiz } from '../../src/data/types';
import { HAS_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»: в этом файле знак доллара не нужен вовсе).

// ---------------------------------------------------------------------------
// 1. volumeKind (J)
// ---------------------------------------------------------------------------

const VOLUME_KIND_CODE = String.raw`
function volumeKind(entry) {
  const parts = entry.split(':');
  if (parts.length > 3 || parts.some((p) => p === '')) throw new Error('bad volume: ' + entry);
  if (parts.length === 1) {
    if (!parts[0].startsWith('/')) throw new Error('bad volume: ' + entry);
    return { kind: 'anonymous', source: null, target: parts[0], mode: 'rw' };
  }
  const [source, target, mode = 'rw'] = parts;
  if (!target.startsWith('/') || (mode !== 'ro' && mode !== 'rw')) throw new Error('bad volume: ' + entry);
  const bind = /^[./~]/.test(source);
  return { kind: bind ? 'bind' : 'named', source, target, mode };
}
`;

export const volumeKindExercise = exercise({
  id: 'compose-volume-kind',
  title: 'volumeKind: какой это том',
  level: 'J',
  starter: String.raw`
// В compose.yaml том записывают строкой «источник:путь-в-контейнере[:режим]». От источника зависит, что это за том:
//   • источник начинается с «.», «/» или «~»  → "bind"  (папка с вашего компьютера, например ./src:/app/src);
//   • источник — просто имя (pgdata)           → "named" (том, которым управляет Docker, живёт дольше контейнера);
//   • одна часть — только путь в контейнере    → "anonymous" (безымянный том, source = null, например /app/node_modules).
// volumeKind(entry) -> { kind, source, target, mode }. mode: "ro" (только чтение) или "rw" (чтение и запись); если не указан — "rw".
// Ошибка new Error('bad volume: ' + entry), если: частей больше трёх; какая-то часть пустая; путь в контейнере (target) не начинается с "/";
// режим не "ro" и не "rw". Для anonymous путь без "/" в начале — тоже ошибка.
function volumeKind(entry) {
  return null;
}
`,
  solution: VOLUME_KIND_CODE,
  tests: String.raw`
it('именованный том', () => {
  expect(volumeKind('pgdata:/var/lib/postgresql/data')).toEqual({ kind: 'named', source: 'pgdata', target: '/var/lib/postgresql/data', mode: 'rw' });
});

it('bind-mount: относительный, текущая папка, абсолютный, домашняя', () => {
  expect(volumeKind('./src:/app/src')).toEqual({ kind: 'bind', source: './src', target: '/app/src', mode: 'rw' });
  expect(volumeKind('.:/app').kind).toBe('bind');
  expect(volumeKind('../shared:/shared').kind).toBe('bind');
  expect(volumeKind('/host/data:/data').kind).toBe('bind');
  expect(volumeKind('~/cfg:/cfg').kind).toBe('bind');
});

it('режим ro', () => {
  expect(volumeKind('/host/data:/data:ro')).toEqual({ kind: 'bind', source: '/host/data', target: '/data', mode: 'ro' });
  expect(volumeKind('pgdata:/data:rw').mode).toBe('rw');
});

it('анонимный том', () => {
  expect(volumeKind('/app/node_modules')).toEqual({ kind: 'anonymous', source: null, target: '/app/node_modules', mode: 'rw' });
});

it('ошибки', () => {
  for (const bad of ['', 'data:', ':/data', 'a:/b:rw:x', 'rel/path', 'a:b', 'a:/b:wr', 'a::/b']) {
    expect(() => volumeKind(bad), bad).toThrow('bad volume: ' + bad);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем различать', text: 'Три вида томов ведут себя по-разному: bind-mount показывает контейнеру папку с вашего компьютера (правите файл — контейнер видит сразу), именованный том хранит данные в месте, которым управляет Docker (база данных переживёт `docker compose down`), анонимный том безымянный и нужен для хитрости с `node_modules`.' },
      { title: 'Режем строку по двоеточиям', text: 'Одна часть — анонимный том, две или три — «источник:цель[:режим]». Больше трёх частей или пустая часть — ошибка.', code: "const parts = entry.split(':');" },
      { title: 'Источник решает', text: 'Если источник начинается с `.`, `/` или `~` — это путь на вашем компьютере (bind). Иначе это имя тома (named). Регулярка `^[./~]` проверяет первый символ.', code: "const bind = /^[./~]/.test(source);" },
      { title: 'Проверки', text: 'Путь внутри контейнера всегда абсолютный (с `/`), режим — только `ro` или `rw`.' },
    ],
    mistakes: [
      'Считать `pgdata:/data` bind-mount-ом: без точки или слэша в начале это имя тома.',
      'Забыть значение по умолчанию `rw` для режима.',
    ],
  },
  hints: [
    'Сначала разберите случай одной части (анонимный том), потом деструктуризацию `[source, target, mode = "rw"]`.',
    'Различить bind и named: первый символ источника.',
  ],
});

// ---------------------------------------------------------------------------
// 2. parseCompose (M)
// ---------------------------------------------------------------------------

const PARSE_COMPOSE_CODE = String.raw`
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\' && quote === '"') i++;
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      if (i === 0 || /[\s:\-\[,]/.test(line[i - 1])) quote = ch;
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function scalar(s) {
  s = s.trim();
  if (s.length >= 2 && s[0] === '"' && s[s.length - 1] === '"') return s.slice(1, -1).replace(/\\(["\\])/g, '$1');
  if (s.length >= 2 && s[0] === "'" && s[s.length - 1] === "'") return s.slice(1, -1).replace(/''/g, "'");
  return s;
}

function parseCompose(text) {
  const rows = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const body = stripComment(raw);
    if (body.trim() === '') return;
    if (/^ *\t/.test(body)) throw new Error('tab in indentation at line ' + (i + 1));
    rows.push({ indent: body.length - body.trimStart().length, text: body.trim(), line: i + 1 });
  });
  let pos = 0;
  const isItem = (t) => t === '-' || t.startsWith('- ');

  function list(indent) {
    const out = [];
    while (pos < rows.length && rows[pos].indent === indent && isItem(rows[pos].text)) {
      const v = rows[pos].text.slice(1).trim();
      if (v === '') throw new Error('empty list item at line ' + rows[pos].line);
      out.push(scalar(v));
      pos++;
      if (pos < rows.length && rows[pos].indent > indent) throw new Error('unexpected indent at line ' + rows[pos].line);
    }
    return out;
  }

  function map(indent) {
    const out = {};
    while (pos < rows.length && rows[pos].indent === indent) {
      const row = rows[pos];
      if (isItem(row.text)) throw new Error('unexpected list item at line ' + row.line);
      const m = /^([^\s:'"][^:]*?|"[^"]*"|'[^']*')\s*:(?:\s+(.*))?$/.exec(row.text);
      if (!m) throw new Error('bad line ' + row.line + ': ' + row.text);
      const key = scalar(m[1]);
      if (has(out, key)) throw new Error('duplicate key ' + key + ' at line ' + row.line);
      pos++;
      if (m[2] !== undefined && m[2].trim() !== '') {
        out[key] = scalar(m[2]);
        if (pos < rows.length && rows[pos].indent > indent) throw new Error('unexpected indent at line ' + rows[pos].line);
      } else if (pos < rows.length && rows[pos].indent > indent) {
        out[key] = block(rows[pos].indent);
      } else if (pos < rows.length && rows[pos].indent === indent && isItem(rows[pos].text)) {
        out[key] = list(indent);
      } else {
        out[key] = null;
      }
    }
    return out;
  }

  function block(indent) {
    return isItem(rows[pos].text) ? list(indent) : map(indent);
  }

  if (rows.length === 0) return {};
  if (rows[0].indent !== 0) throw new Error('unexpected indent at line ' + rows[0].line);
  const result = block(0);
  if (pos < rows.length) throw new Error('bad indentation at line ' + rows[pos].line);
  return result;
}
`;

export const parseComposeExercise = exercise({
  id: 'compose-parse',
  title: 'parseCompose: разбираем простой YAML',
  level: 'M',
  starter: String.raw`
// Compose-файл написан на YAML. Мы разбираем его подмножество (настоящий парсер не подключаем).
// parseCompose(text) -> объект или массив:
//   • строки «ключ: значение» — пары объекта; «ключ:» без значения, после которого идут строки с БОЛЬШИМ отступом — вложенный блок;
//   • блок из строк «- элемент» — массив строк (элемент — всегда строка целиком, даже если внутри есть «: »);
//     список можно писать под ключом на том же отступе (depends_on:\n- api);
//   • «ключ:» без значения и без вложенного блока — null;
//   • значение — строка. В двойных кавычках: \" и \\ превращаются в " и \, кавычки снимаются. В одинарных: '' превращается в ', кавычки снимаются.
//     Без кавычек — как есть (обрезать пробелы по краям). Числа и true/false остаются СТРОКАМИ ("8080:80", "3000", "true");
//   • ключ делится по ПЕРВОМУ двоеточию, за которым пробел или конец строки: «test: curl http://x/health» — ключ test, значение curl http://x/health;
//   • комментарий — «#» в начале строки или после пробела вне кавычек: срезается вместе с остатком строки; пустые строки пропускаются; CRLF допустим;
//   • пустой текст → {}.
// Ошибки (new Error с текстом, начинающимся так, как написано; продолжение — на ваше усмотрение):
//   'tab in indentation' — табуляция в отступе; 'duplicate key' — ключ повторён в одном объекте; 'unexpected indent' — отступ без ключа-родителя
//   (например, после «a: 1» идёт более глубокая строка, или первая строка с отступом); 'bad indentation' — отступ не совпадает ни с одним уровнем;
//   'bad line' — строка не «ключ: значение» (например, просто слово); 'unexpected list item' — «- » там, где ждали ключ; 'empty list item' — «-» без значения.
// Готов: has.
${HAS_CODE}
function parseCompose(text) {
  return null;
}
`,
  solution: HAS_CODE + PARSE_COMPOSE_CODE,
  tests: String.raw`
const SAMPLE = [
  'services:',
  '  web:',
  '    image: nginx:alpine   # главный образ',
  '    ports:',
  '      - "8080:80"',
  '      - 9090:90',
  '    depends_on:',
  '    - api',
  '  api:',
  '    environment:',
  '      NODE_ENV: development',
  '      URL: \'http://x\'',
  'volumes:',
  '  data:',
].join('\n');

it('вложенные блоки, списки, кавычки, комментарии, пустое значение', () => {
  expect(parseCompose(SAMPLE)).toEqual({
    services: {
      web: { image: 'nginx:alpine', ports: ['8080:80', '9090:90'], depends_on: ['api'] },
      api: { environment: { NODE_ENV: 'development', URL: 'http://x' } },
    },
    volumes: { data: null },
  });
});

it('значение с двоеточием и пробелами', () => {
  expect(parseCompose('test: curl -f http://localhost:3000/health || exit 1')).toEqual({ test: 'curl -f http://localhost:3000/health || exit 1' });
});

it('решётка внутри кавычек — не комментарий', () => {
  expect(parseCompose('command: echo "a # b"  # правда')).toEqual({ command: 'echo "a # b"' });
  expect(parseCompose('x: "a # b"')).toEqual({ x: 'a # b' });
  expect(parseCompose('x: it#s')).toEqual({ x: 'it#s' });
});

it('экранирование в кавычках', () => {
  expect(parseCompose('x: "say \\"hi\\""')).toEqual({ x: 'say "hi"' });
  expect(parseCompose("x: 'it''s'")).toEqual({ x: "it's" });
  expect(parseCompose('x: "back\\\\slash"')).toEqual({ x: 'back\\slash' });
});

it('кавычки и «#»: экранированная кавычка не закрывает строку; «\\» в одинарных — обычный символ; апостроф в слове — не кавычка', () => {
  expect(parseCompose('x: "a \\" # b"  # c')).toEqual({ x: 'a " # b' });
  expect(parseCompose("x: 'a\\'  # c")).toEqual({ x: 'a\\' });
  expect(parseCompose("x: it's  # c")).toEqual({ x: "it's" });
  expect(parseCompose('x: a #b')).toEqual({ x: 'a' });
});

it('пустые кавычки — пустая строка', () => {
  expect(parseCompose('a: ""\nb: \'\'')).toEqual({ a: '', b: '' });
});

it('в ошибках номер строки считается с единицы и учитывает пустые строки и комментарии', () => {
  expect(() => parseCompose('a: 1\n\n# x\n  b: 2')).toThrow('unexpected indent at line 4');
  expect(() => parseCompose('a:\n\tb: 1')).toThrow('tab in indentation at line 2');
  expect(() => parseCompose('a: 1\na: 2')).toThrow('duplicate key a at line 2');
  expect(() => parseCompose('a: 1\nслово')).toThrow('bad line 2: слово');
});

it('числа и булевы значения остаются строками', () => {
  expect(parseCompose('a: 3000\nb: true\nc: 1.5')).toEqual({ a: '3000', b: 'true', c: '1.5' });
});

it('список в списке значений: элемент целиком, даже с двоеточием', () => {
  expect(parseCompose('environment:\n  - A=1\n  - URL=http://x:80\n  - "B: c"')).toEqual({ environment: ['A=1', 'URL=http://x:80', 'B: c'] });
});

it('CRLF, пустые строки и комментарии между строками', () => {
  expect(parseCompose('a:\r\n\r\n  # заметка\r\n  b: 1\r\n')).toEqual({ a: { b: '1' } });
});

it('значение с двоеточием без пробела — часть значения: ключ делится по первому «: »', () => {
  expect(parseCompose('ports:\n  - 127.0.0.1:8080:80')).toEqual({ ports: ['127.0.0.1:8080:80'] });
});

it('пустой текст и текст из одних комментариев', () => {
  expect(parseCompose('')).toEqual({});
  expect(parseCompose('# ничего\n\n')).toEqual({});
});

it('ключ без значения и без вложенности — null, следующий ключ на том же уровне', () => {
  expect(parseCompose('a:\nb: 1')).toEqual({ a: null, b: '1' });
});

it('ошибки', () => {
  expect(() => parseCompose('a:\n\tb: 1')).toThrow('tab in indentation');
  expect(() => parseCompose('a: 1\na: 2')).toThrow('duplicate key');
  expect(() => parseCompose('a: 1\n  b: 2')).toThrow('unexpected indent');
  expect(() => parseCompose('  a: 1')).toThrow('unexpected indent');
  expect(() => parseCompose('a:\n    b: 1\n  c: 2')).toThrow('bad indentation');
  expect(() => parseCompose('просто слово')).toThrow('bad line');
  expect(() => parseCompose('a: 1\n- x')).toThrow('unexpected list item');
  expect(() => parseCompose('a:\n  -\n  - x')).toThrow('empty list item');
});

it('список и ключи на одном уровне — ошибка отступа', () => {
  expect(() => parseCompose('a:\n  - x\n  b: 1')).toThrow('bad indentation');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем свой парсер', text: 'Compose-файл — это YAML: вложенность задана пробелами. Чтобы понять, как программа «видит» ваш файл (и почему лишний пробел ломает запуск), разбираем подмножество YAML сами: пары «ключ: значение», вложенные блоки, списки.' },
      { title: 'Шаг 1: строки с отступами', text: 'Сначала превращаем текст в список «строк» `{ indent, text, line }`: срезаем комментарии (но не `#` в кавычках), пропускаем пустые, запрещаем табуляцию. Отступ — число пробелов в начале.', code: "rows.push({ indent, text: body.trim(), line: i + 1 });" },
      { title: 'Шаг 2: рекурсия по отступам', text: 'Блок — это подряд идущие строки с одним и тем же отступом. Строка «ключ:» без значения открывает вложенный блок: следующая строка с БОЛЬШИМ отступом определяет его отступ. Глубина кода повторяет глубину файла.', code: "out[key] = block(rows[pos].indent);" },
      { title: 'Шаг 3: значения', text: 'Ключ делится по первому «двоеточие и пробел» (`test: curl http://x` — ключ `test`). Значение: кавычки снимаем, всё остальное оставляем строкой. Список — подряд строки «- …» с одним отступом.' },
      { title: 'Шаг 4: ошибки', text: 'Отступ, не совпавший ни с одним уровнем, и строка без двоеточия — ошибки: настоящий Compose в этих случаях тоже отказывается запускаться.' },
    ],
    mistakes: [
      'Резать ключ по любому двоеточию: ломаются значения вроде `http://x:80`.',
      'Считать «#» комментарием внутри кавычек: `"a # b"` должна остаться как есть.',
      'Превращать `8080:80` или `true` в числа и булевы значения: ниже по уроку мы работаем со строками (в настоящем YAML порты поэтому пишут в кавычках).',
    ],
  },
  hints: [
    'Сначала постройте массив строк с отступами, потом рекурсивные функции для блока-объекта и блока-списка.',
    'Если за «ключ:» следует строка с большим отступом — вызывайте разбор блока с этим отступом.',
    'Список под ключом может стоять на том же отступе, что и ключ (`depends_on:` и `- api` в одной колонке).',
  ],
});

// ---------------------------------------------------------------------------
// 3. startOrder (M)
// ---------------------------------------------------------------------------

const DEPENDS_CODE = String.raw`
function dependsOn(def) {
  const raw = (def || {}).depends_on;
  const out = [];
  if (Array.isArray(raw)) {
    for (const name of raw) out.push({ name, condition: 'service_started' });
  } else if (raw && typeof raw === 'object') {
    for (const name of Object.keys(raw)) out.push({ name, condition: (raw[name] && raw[name].condition) || 'service_started' });
  }
  return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}
`;

const START_ORDER_CODE = String.raw`
function startOrder(services) {
  const names = Object.keys(services).sort();
  for (const name of names) {
    for (const d of dependsOn(services[name])) {
      if (d.condition !== 'service_started' && d.condition !== 'service_healthy') throw new Error('unknown condition: ' + d.condition + ' (' + name + ' -> ' + d.name + ')');
      if (!has(services, d.name)) throw new Error('unknown service: ' + d.name + ' (required by ' + name + ')');
      if (d.condition === 'service_healthy' && !(services[d.name] || {}).healthcheck) throw new Error('no healthcheck: ' + d.name + ' (required by ' + name + ')');
    }
  }
  const wave = {};
  const waves = [];
  let left = names.slice();
  while (left.length > 0) {
    const ready = left.filter((n) => dependsOn(services[n]).every((d) => has(wave, d.name)));
    if (ready.length === 0) throw new Error('dependency cycle among: ' + left.join(', '));
    for (const n of ready) wave[n] = waves.length;
    waves.push(ready);
    left = left.filter((n) => !has(wave, n));
  }
  return waves;
}
`;

export const startOrderExercise = exercise({
  id: 'compose-start-order',
  title: 'startOrder: в каком порядке стартуют сервисы',
  level: 'M',
  starter: String.raw`
// depends_on говорит Compose, какие сервисы должны стартовать раньше. startOrder(services) -> «волны»: массив массивов имён.
// Волна 0 — сервисы без зависимостей; волна N — те, у кого все зависимости уже в более ранних волнах. Внутри волны имена по алфавиту.
//   Сервисы одной волны можно запускать одновременно.
// services — объект { имя: описание }; описание может быть null. Зависимости читает готовая dependsOn(описание) -> [{ name, condition }],
// отсортированный по name; condition — 'service_started' (по умолчанию) или 'service_healthy' (ждать, пока healthcheck сообщит «здоров»).
// Проверки, в таком порядке, по сервисам в алфавитном порядке и по зависимостям в алфавитном порядке; на каждой зависимости — по порядку:
//   1) condition не из двух перечисленных → new Error('unknown condition: ' + condition + ' (' + сервис + ' -> ' + зависимость + ')');
//   2) зависимости нет среди services → new Error('unknown service: ' + зависимость + ' (required by ' + сервис + ')');
//   3) condition 'service_healthy', а у зависимости нет поля healthcheck → new Error('no healthcheck: ' + зависимость + ' (required by ' + сервис + ')').
// Если после проверок остались сервисы, которые не могут стартовать (цикл, в том числе зависимость от самого себя) →
//   new Error('dependency cycle among: ' + оставшиеся имена через ", " по алфавиту).
// Пустой services → [].
// Готовы: has, dependsOn.
${HAS_CODE}${DEPENDS_CODE}
function startOrder(services) {
  return null;
}
`,
  solution: HAS_CODE + DEPENDS_CODE + START_ORDER_CODE,
  tests: String.raw`
it('цепочка и независимый сервис: волны', () => {
  const services = {
    web: { depends_on: ['api'] },
    api: { depends_on: { db: { condition: 'service_healthy' } } },
    db: { healthcheck: { test: 'pg_isready' } },
    cache: {},
  };
  expect(startOrder(services)).toEqual([['cache', 'db'], ['api'], ['web']]);
});

it('сервис ждёт самую позднюю из зависимостей', () => {
  const services = { a: {}, b: { depends_on: ['a'] }, c: { depends_on: ['a', 'b'] }, d: { depends_on: ['a'] } };
  expect(startOrder(services)).toEqual([['a'], ['b', 'd'], ['c']]);
});

it('имена в волне по алфавиту, зависимости как объект без условия', () => {
  expect(startOrder({ z: {}, m: {}, a: { depends_on: { z: null } } })).toEqual([['m', 'z'], ['a']]);
});

it('описание сервиса может быть null; пустой набор', () => {
  expect(startOrder({ a: null, b: { depends_on: ['a'] } })).toEqual([['a'], ['b']]);
  expect(startOrder({})).toEqual([]);
});

it('неизвестный сервис', () => {
  expect(() => startOrder({ web: { depends_on: ['ghost'] } })).toThrow('unknown service: ghost (required by web)');
});

it('healthy без healthcheck', () => {
  expect(() => startOrder({ db: {}, api: { depends_on: { db: { condition: 'service_healthy' } } } })).toThrow('no healthcheck: db (required by api)');
});

it('неизвестное условие проверяется раньше остального', () => {
  expect(() => startOrder({ api: { depends_on: { ghost: { condition: 'service_ready' } } } })).toThrow('unknown condition: service_ready (api -> ghost)');
});

it('цикл и зависимость от самого себя', () => {
  expect(() => startOrder({ a: { depends_on: ['b'] }, b: { depends_on: ['a'] }, c: {} })).toThrow('dependency cycle among: a, b');
  expect(() => startOrder({ a: { depends_on: ['a'] } })).toThrow('dependency cycle among: a');
});

it('зависящие от цикла сервисы тоже названы', () => {
  expect(() => startOrder({ a: { depends_on: ['b'] }, b: { depends_on: ['a'] }, w: { depends_on: ['a'] } })).toThrow('dependency cycle among: a, b, w');
});

it('вход не меняется', () => {
  const services = { b: { depends_on: ['a'] }, a: {} };
  const copy = JSON.stringify(services);
  startOrder(services);
  expect(JSON.stringify(services)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем волны', text: 'Если `web` зависит от `api`, а `api` от `db`, запуск всех сразу даст ошибки подключения. Порядок — это обход графа зависимостей: сначала те, у кого зависимостей нет. Сервисы без связи друг с другом запускают одновременно (одна волна).' },
      { title: 'Проверки заранее', text: 'До поиска порядка проверяем описание: зависимость от несуществующего сервиса, условие `service_healthy` без `healthcheck` (ждать «здоров» не от чего), незнакомое условие. Так ошибка в файле находится до запуска любого контейнера.' },
      { title: 'Волны по готовности', text: 'Повторяем: берём из оставшихся сервисов те, чьи зависимости уже получили номер волны; они образуют новую волну. Работа — как «снимать слои с луковицы».', code: "const ready = left.filter((n) => dependsOn(services[n]).every((d) => has(wave, d.name)));" },
      { title: 'Цикл', text: 'Если оставшиеся сервисы есть, а готовых нет — они ждут друг друга (цикл) или зависят от цикла. Это ошибка конфигурации, а не повод повиснуть.' },
    ],
    mistakes: [
      'Присваивать номер волны сразу при проверке: два сервиса в одной итерации увидят друг друга «готовыми». Сначала отберите всю волну, потом отметьте.',
      'Забыть, что зависимость от самого себя — тоже цикл.',
    ],
  },
  hints: [
    'Храните «в какой волне уже стоит сервис» в объекте и отбирайте тех, чьи зависимости там уже есть.',
    'Если за проход никого не нашлось, а сервисы остались — бросайте ошибку про цикл.',
  ],
});

// ---------------------------------------------------------------------------
// 4. createCompose (S)
// ---------------------------------------------------------------------------

const CREATE_COMPOSE_CODE = String.raw`
function createCompose(config, options = {}) {
  const project = options.project || 'app';
  const probes = options.probesToHealthy || {};
  const services = config.services || {};
  const declaredVolumes = Object.keys(config.volumes || {});
  const declaredNetworks = Object.keys(config.networks || {});
  const containers = new Map();
  const startedOrder = [];
  const networks = new Set();
  const volumes = new Set();
  const cname = (s) => project + '-' + s + '-1';

  function netNames(s) {
    const n = (services[s] || {}).networks;
    const list = Array.isArray(n) ? n : n && typeof n === 'object' ? Object.keys(n) : [];
    return list.length > 0 ? list : ['default'];
  }
  const netsOf = (s) => netNames(s).map((n) => project + '_' + n);

  function hostPorts(ports) {
    const out = [];
    for (const entry of ports || []) {
      const p = String(entry).split('/')[0].split(':');
      if (p.length === 2) out.push(p[0]);
      else if (p.length === 3) out.push(p[1]);
    }
    return out;
  }

  function validate() {
    for (const s of Object.keys(services).sort()) {
      const def = services[s] || {};
      for (const v of def.volumes || []) {
        const k = volumeKind(v);
        if (k.kind === 'named' && !declaredVolumes.includes(k.source)) return 'undefined volume: ' + k.source + ' (service ' + s + ')';
      }
      for (const n of netNames(s)) {
        if (n !== 'default' && !declaredNetworks.includes(n)) return 'undefined network: ' + n + ' (service ' + s + ')';
      }
    }
    return null;
  }

  function up() {
    const log = [];
    let bad;
    let order;
    try {
      bad = validate();
      if (!bad) order = startOrder(services);
    } catch (e) {
      bad = e.message;
    }
    if (bad) return { log, error: bad };

    const wantNets = new Set();
    const wantVols = new Set();
    for (const s of Object.keys(services)) {
      netsOf(s).forEach((n) => wantNets.add(n));
      for (const v of (services[s] || {}).volumes || []) {
        const k = volumeKind(v);
        if (k.kind === 'named') wantVols.add(project + '_' + k.source);
      }
    }
    for (const n of [...wantNets].sort()) {
      if (!networks.has(n)) { networks.add(n); log.push('Network ' + n + ' Created'); }
    }
    for (const v of [...wantVols].sort()) {
      if (!volumes.has(v)) { volumes.add(v); log.push('Volume ' + v + ' Created'); }
    }

    for (const wave of order) {
      for (const s of wave) {
        const name = cname(s);
        if (containers.has(name)) { log.push('Container ' + name + ' Running'); continue; }
        const def = services[s] || {};
        for (const d of dependsOn(def)) {
          if (d.condition !== 'service_healthy') continue;
          const dep = cname(d.name);
          log.push('Container ' + dep + ' Waiting');
          if (containers.get(dep).health !== 'healthy') {
            log.push('Container ' + dep + ' Error');
            return { log, error: 'dependency failed to start: container ' + dep + ' is unhealthy' };
          }
          log.push('Container ' + dep + ' Healthy');
        }
        const used = new Set();
        for (const c of containers.values()) c.ports.forEach((p) => used.add(p));
        const mine = hostPorts(def.ports);
        const clash = mine.find((p) => used.has(p));
        if (clash !== undefined) {
          log.push('Container ' + name + ' Error');
          return { log, error: 'Bind for 0.0.0.0:' + clash + ' failed: port is already allocated' };
        }
        const hc = def.healthcheck;
        const need = has(probes, s) ? probes[s] : 1;
        const retries = hc && hc.retries !== undefined ? Number(hc.retries) : 3;
        const health = !hc ? '' : need <= retries ? 'healthy' : 'unhealthy';
        containers.set(name, { service: s, health, ports: mine });
        startedOrder.push(name);
        log.push('Container ' + name + ' Started');
      }
    }
    return { log, error: null };
  }

  function ps() {
    return [...containers.entries()]
      .map(([name, c]) => ({ name, service: c.service, health: c.health }))
      .sort((a, b) => (a.name < b.name ? -1 : 1));
  }

  function down(opts = {}) {
    const log = [];
    for (const name of startedOrder.slice().reverse()) {
      log.push('Container ' + name + ' Stopped');
      log.push('Container ' + name + ' Removed');
    }
    startedOrder.length = 0;
    containers.clear();
    for (const n of [...networks].sort()) log.push('Network ' + n + ' Removed');
    networks.clear();
    if (opts.volumes) {
      for (const v of [...volumes].sort()) log.push('Volume ' + v + ' Removed');
      volumes.clear();
    }
    return log;
  }

  function reachable(from, to) {
    if (!containers.has(cname(from)) || !containers.has(cname(to))) return false;
    const mine = new Set(netsOf(from));
    return netsOf(to).some((n) => mine.has(n));
  }

  return { up, ps, down, reachable, volumes: () => [...volumes].sort() };
}
`;

const CREATE_COMPOSE_CONTRACT = [
  '// createCompose(config, options) — мини-«docker compose». config — разобранный compose-файл (как даёт parseCompose): { services, volumes?, networks? }.',
  '//   services[имя]: { ports?: ["8080:80"], depends_on?, healthcheck?: { retries? }, volumes?: ["pgdata:/data", "./src:/app", "/app/node_modules"], networks?: ["back"] }.',
  '//   options: { project = "app", probesToHealthy = {} }. Имя контейнера — project + "-" + сервис + "-1" (app-db-1). Имя сети — project + "_" + имя (app_default).',
  '//   probesToHealthy[сервис] — сколько проверок healthcheck нужно, чтобы стать «здоровым» (по умолчанию 1). У healthcheck retries по умолчанию 3:',
  '//   сервис здоров, если нужно проверок ≤ retries; иначе «нездоров». Без healthcheck состояние здоровья пустое ("").',
  '// up() -> { log: string[], error: string | null }. Сначала проверки, при ошибке log пуст и ничего не создано (error — текст):',
  '//   том из volumes сервиса вида "имя:/путь" (kind "named" из volumeKind), которого нет среди config.volumes → "undefined volume: имя (service сервис)" (сервисы по алфавиту);',
  '//   сеть из networks сервиса, которой нет среди config.networks (кроме "default") → "undefined network: имя (service сервис)"; ошибка volumeKind или startOrder — её message.',
  '//   Если сервис не указал networks, он в сети "default". Сети, которые используют сервисы, создаются по алфавиту: "Network app_default Created"; затем так же named-тома:',
  '//   "Volume app_pgdata Created" (имя тома — project + "_" + имя). Уже существующие не создаются заново. bind и anonymous тома в журнал не пишутся.',
  '//   Затем по волнам startOrder (внутри волны по алфавиту) для каждого сервиса:',
  '//     контейнер уже есть → "Container app-db-1 Running", дальше к следующему;',
  '//     для каждой зависимости с условием service_healthy (по алфавиту): "Container app-db-1 Waiting"; если она нездорова — "Container app-db-1 Error" и конец с',
  '//       error "dependency failed to start: container app-db-1 is unhealthy" (контейнеры, уже запущенные, остаются); здорова — "Container app-db-1 Healthy";',
  '//     порты: у ports вид "хост:контейнер", "ip:хост:контейнер" или "контейнер" (только последний ничего не публикует; суффикс "/tcp" отбросить). Если порт хоста',
  '//       уже занят запущенным контейнером: "Container ИМЯ Error" и конец с error "Bind for 0.0.0.0:ПОРТ failed: port is already allocated";',
  '//     иначе контейнер запущен: "Container ИМЯ Started".',
  '// ps() -> [{ name, service, health }] запущенных контейнеров, по name. down({ volumes }) -> log: каждый запущенный контейнер в ОБРАТНОМ порядке запуска:',
  '//   "Container ИМЯ Stopped", "Container ИМЯ Removed"; затем "Network ИМЯ Removed" по алфавиту; с volumes: true ещё "Volume ИМЯ Removed" по алфавиту (иначе тома остаются).',
  '// reachable(из, в) -> true, если оба контейнера запущены и сервисы делят хотя бы одну сеть (тогда «в» открывается из «из» по имени сервиса). volumes() -> имена существующих томов.',
  '// Готовы: has, volumeKind, dependsOn, startOrder.',
].join('\n');

export const createComposeExercise = exercise({
  id: 'compose-create',
  title: '🔧 createCompose: свой docker compose up / ps / down',
  level: 'S',
  starter: `
${CREATE_COMPOSE_CONTRACT}
${HAS_CODE}${VOLUME_KIND_CODE}${DEPENDS_CODE}${START_ORDER_CODE}
function createCompose(config, options = {}) {
  return {
    up() { return { log: [], error: null }; },
    ps() { return []; },
    down() { return []; },
    reachable() { return false; },
    volumes() { return []; },
  };
}
`,
  solution: HAS_CODE + VOLUME_KIND_CODE + DEPENDS_CODE + START_ORDER_CODE + CREATE_COMPOSE_CODE,
  tests: String.raw`
const mk = () => ({
  services: {
    db: { image: 'postgres:16', volumes: ['pgdata:/var/lib/postgresql/data'], healthcheck: { test: 'pg_isready', retries: 3 } },
    api: { build: '.', ports: ['3000:3000'], volumes: ['./src:/app/src', '/app/node_modules'], depends_on: { db: { condition: 'service_healthy' } } },
    web: { image: 'nginx', ports: ['8080:80'], depends_on: ['api'] },
  },
  volumes: { pgdata: null },
});

it('up: сеть, том, затем контейнеры по порядку зависимостей с ожиданием здоровья', () => {
  const c = createCompose(mk());
  expect(c.up()).toEqual({
    log: [
      'Network app_default Created',
      'Volume app_pgdata Created',
      'Container app-db-1 Started',
      'Container app-db-1 Waiting',
      'Container app-db-1 Healthy',
      'Container app-api-1 Started',
      'Container app-web-1 Started',
    ],
    error: null,
  });
});

it('ps: запущенные контейнеры по имени, со здоровьем', () => {
  const c = createCompose(mk());
  expect(c.ps()).toEqual([]);
  c.up();
  expect(c.ps()).toEqual([
    { name: 'app-api-1', service: 'api', health: '' },
    { name: 'app-db-1', service: 'db', health: 'healthy' },
    { name: 'app-web-1', service: 'web', health: '' },
  ]);
});

it('нездоровая база: запуск api отменён, база остаётся запущенной', () => {
  const c = createCompose(mk(), { probesToHealthy: { db: 5 } });
  expect(c.up()).toEqual({
    log: [
      'Network app_default Created',
      'Volume app_pgdata Created',
      'Container app-db-1 Started',
      'Container app-db-1 Waiting',
      'Container app-db-1 Error',
    ],
    error: 'dependency failed to start: container app-db-1 is unhealthy',
  });
  expect(c.ps()).toEqual([{ name: 'app-db-1', service: 'db', health: 'unhealthy' }]);
});

it('границы healthcheck: нужно ровно retries проверок — здоров, на одну больше — нет; свой retries', () => {
  const ok = createCompose(mk(), { probesToHealthy: { db: 3 } });
  expect(ok.up().error).toBe(null);
  const custom = mk();
  custom.services.db.healthcheck = { test: 'x', retries: '5' };
  expect(createCompose(custom, { probesToHealthy: { db: 5 } }).up().error).toBe(null);
  expect(createCompose(custom, { probesToHealthy: { db: 6 } }).up().error).toMatch(/unhealthy/);
});

it('повторный up: контейнеры уже работают, ничего не создаётся заново', () => {
  const c = createCompose(mk());
  c.up();
  expect(c.up()).toEqual({
    log: ['Container app-db-1 Running', 'Container app-api-1 Running', 'Container app-web-1 Running'],
    error: null,
  });
});

it('down: обратный порядок, сеть удаляется, том остаётся', () => {
  const c = createCompose(mk());
  c.up();
  expect(c.down()).toEqual([
    'Container app-web-1 Stopped',
    'Container app-web-1 Removed',
    'Container app-api-1 Stopped',
    'Container app-api-1 Removed',
    'Container app-db-1 Stopped',
    'Container app-db-1 Removed',
    'Network app_default Removed',
  ]);
  expect(c.ps()).toEqual([]);
  expect(c.volumes()).toEqual(['app_pgdata']);
});

it('после down том не создаётся заново, а сеть — да; down -v удаляет том', () => {
  const c = createCompose(mk());
  c.up();
  c.down();
  expect(c.up().log).toEqual([
    'Network app_default Created',
    'Container app-db-1 Started',
    'Container app-db-1 Waiting',
    'Container app-db-1 Healthy',
    'Container app-api-1 Started',
    'Container app-web-1 Started',
  ]);
  expect(c.down({ volumes: true })).toContain('Volume app_pgdata Removed');
  expect(c.volumes()).toEqual([]);
});

it('down без запуска — пустой журнал; down -v удаляет только существующие тома', () => {
  const c = createCompose(mk());
  expect(c.down()).toEqual([]);
  expect(c.down({ volumes: true })).toEqual([]);
});

it('занятый порт хоста: второй контейнер не стартует', () => {
  const c = createCompose({ services: { a: { ports: ['80:80'] }, b: { ports: ['127.0.0.1:80:8080/tcp'] } } });
  expect(c.up()).toEqual({
    log: ['Network app_default Created', 'Container app-a-1 Started', 'Container app-b-1 Error'],
    error: 'Bind for 0.0.0.0:80 failed: port is already allocated',
  });
  expect(c.ps().map((x) => x.name)).toEqual(['app-a-1']);
});

it('порт без хоста ничего не занимает', () => {
  const c = createCompose({ services: { a: { ports: ['3000'] }, b: { ports: ['3000'] } } });
  expect(c.up().error).toBe(null);
});

it('свои сети: имя сервиса доступно только в общей сети', () => {
  const c = createCompose({
    services: { front: { networks: ['fnet'] }, api: { networks: ['fnet', 'bnet'] }, db: { networks: ['bnet'] } },
    networks: { fnet: null, bnet: null },
  });
  const r = c.up();
  expect(r.log.slice(0, 2)).toEqual(['Network app_bnet Created', 'Network app_fnet Created']);
  expect(c.reachable('front', 'api')).toBe(true);
  expect(c.reachable('api', 'db')).toBe(true);
  expect(c.reachable('front', 'db')).toBe(false);
  expect(c.reachable('front', 'ghost')).toBe(false);
});

it('сеть по умолчанию общая; остановленные недоступны', () => {
  const c = createCompose({ services: { a: {}, b: {} } });
  expect(c.reachable('a', 'b')).toBe(false);
  c.up();
  expect(c.reachable('a', 'b')).toBe(true);
  c.down();
  expect(c.reachable('a', 'b')).toBe(false);
});

it('имя проекта', () => {
  const c = createCompose({ services: { db: {} } }, { project: 'shop' });
  expect(c.up().log).toEqual(['Network shop_default Created', 'Container shop-db-1 Started']);
});

it('ошибки конфигурации: ничего не создаётся', () => {
  const undefinedVolume = createCompose({ services: { x: { volumes: ['cache:/c'] } } });
  expect(undefinedVolume.up()).toEqual({ log: [], error: 'undefined volume: cache (service x)' });
  expect(undefinedVolume.ps()).toEqual([]);
  expect(createCompose({ services: { x: { networks: ['nope'] } } }).up()).toEqual({ log: [], error: 'undefined network: nope (service x)' });
  expect(createCompose({ services: { web: { depends_on: ['ghost'] } } }).up()).toEqual({ log: [], error: 'unknown service: ghost (required by web)' });
  expect(createCompose({ services: { a: { depends_on: ['b'] }, b: { depends_on: ['a'] } } }).up().error).toMatch(/cycle/);
  expect(createCompose({ services: { db: {}, api: { depends_on: { db: { condition: 'service_healthy' } } } } }).up()).toEqual({ log: [], error: 'no healthcheck: db (required by api)' });
});

it('сети можно перечислить и словарём (с настройками или пустыми)', () => {
  const c = createCompose({
    services: { front: { networks: { fnet: {} } }, api: { networks: { fnet: null, bnet: { aliases: ['backend'] } } }, db: { networks: { bnet: {} } } },
    networks: { fnet: null, bnet: null },
  });
  expect(c.up().log.slice(0, 2)).toEqual(['Network app_bnet Created', 'Network app_fnet Created']);
  expect(c.reachable('front', 'api')).toBe(true);
  expect(c.reachable('front', 'db')).toBe(false);
});

it('повторный цикл up → down → up → down: каждый контейнер останавливается один раз', () => {
  const c = createCompose({ services: { a: {}, b: { depends_on: ['a'] } } });
  c.up();
  c.down();
  c.up();
  expect(c.down()).toEqual([
    'Container app-b-1 Stopped',
    'Container app-b-1 Removed',
    'Container app-a-1 Stopped',
    'Container app-a-1 Removed',
    'Network app_default Removed',
  ]);
  expect(c.down()).toEqual([]);
});

it('сеть default создаётся, только если ею кто-то пользуется', () => {
  const c = createCompose({ services: { a: { networks: ['n'] } }, networks: { n: null } });
  expect(c.up().log).toEqual(['Network app_n Created', 'Container app-a-1 Started']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает compose up', text: 'Прочитать файл, проверить его, создать сети и тома, запустить контейнеры в порядке зависимостей. Мы повторяем эти шаги на объектах: журнал `log` — то, что напечатал бы настоящий `docker compose up`.' },
      { title: 'Проверки до запуска', text: 'Том или сеть, которых нет в файле, зависимость от несуществующего сервиса — всё это ловится до создания чего-либо. Поэтому при ошибке журнал пуст: Compose отказывается стартовать, а не стартует наполовину.' },
      { title: 'Сети и тома', text: 'Сервис без `networks` попадает в сеть `ИМЯ-ПРОЕКТА_default`. Именно общая сеть позволяет обращаться к другому сервису по его имени. Именованные тома создаются один раз и переживают `down`.', code: "networks.add(n); log.push('Network ' + n + ' Created');" },
      { title: 'Волны и ожидание здоровья', text: 'Идём по волнам из `startOrder`. Для зависимости с `service_healthy` пишем `Waiting`, затем `Healthy` или `Error`. Ошибка прерывает запуск, но уже стартовавшие контейнеры остаются: так ведёт себя и настоящий Compose.' },
      { title: 'down', text: 'Останавливаем и удаляем контейнеры в обратном порядке (сначала зависящие), затем сети. Тома — только с флагом `-v`: данные базы не должны пропадать от обычной остановки.' },
    ],
    mistakes: [
      'Создавать сеть `default` всегда, даже если все сервисы указали свои сети.',
      'Останавливать контейнеры в прямом порядке: база остановится раньше приложения, и приложение получит ошибки соединения при завершении.',
      'Пропускать `Running` для уже запущенных контейнеров или запускать их второй раз.',
    ],
  },
  hints: [
    'Храните контейнеры в `Map`, порядок запуска — отдельным массивом: в `down` он понадобится развёрнутым.',
    'Сначала напишите проверки и создание сетей и томов, потом запуск контейнеров по волнам.',
    'Порт хоста — первая часть при двух частях и вторая при трёх; сравнивайте строки.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const nodeModulesQuiz = quiz({
  id: 'compose-node-modules-quiz',
  level: 'M',
  question: 'Образ собран так, что `npm ci` поставил зависимости в `/app/node_modules`. В compose для разработки добавили bind-mount `.:/app`, чтобы правки кода сразу попадали в контейнер. Контейнер падает: `Cannot find module \'express\'`. Почему и как исправить?',
  code: `services:
  api:
    build: .
    volumes:
      - .:/app`,
  options: [
    { text: 'Bind-mount закрыл папку `/app` образа папкой с компьютера, где `node_modules` нет (или лежат зависимости под другую ОС). Добавить анонимный том `- /app/node_modules`: тогда эта подпапка остаётся «из образа».', correct: true, explain: 'Монтирование поверх папки скрывает всё, что в ней было в образе. Более глубокий том `/app/node_modules` монтируется поверх bind-mount и при создании заполняется содержимым из образа — так код берётся с компьютера, а зависимости из образа.' },
    { text: 'Docker не умеет монтировать папки, начинающиеся с точки: нужно написать абсолютный путь.', explain: 'Относительный путь `.` в compose допустим (отсчёт от папки файла compose).' },
    { text: 'Нужно убрать `build: .` и использовать готовый образ.', explain: 'Дело не в сборке, а в том, что bind-mount скрыл `node_modules` внутри `/app`.' },
    { text: 'Нужно запускать `npm ci` в `command` при каждом старте.', explain: 'Заработает, но медленно, и поставит зависимости на ваш компьютер в папку проекта (через bind-mount), возможно с бинарниками не под вашу ОС.' },
  ],
});

export const dependsOnQuiz = quiz({
  id: 'compose-depends-on-quiz',
  level: 'M',
  question: 'В compose написано `api: depends_on: [db]`. Контейнер `db` — PostgreSQL, которому после старта нужно ещё несколько секунд на инициализацию. Что произойдёт при `docker compose up`?',
  options: [
    { text: '`api` стартует сразу после того, как контейнер `db` запущен, но не обязательно готов: первые подключения могут упасть. Для ожидания готовности нужны `healthcheck` у `db` и `condition: service_healthy` (и повторные попытки подключения в самом приложении).', correct: true, explain: '`depends_on` в короткой форме — только порядок запуска процессов. «Контейнер запущен» не значит «база принимает соединения». Условие service_healthy заставляет Compose ждать, пока healthcheck сообщит «здоров».' },
    { text: '`api` дождётся, пока PostgreSQL начнёт принимать подключения: Compose определяет это сам.', explain: 'Compose не знает, что значит «готов» для вашей программы; это определяет healthcheck.' },
    { text: 'Compose запустит `api` и `db` одновременно: порядок не гарантируется.', explain: 'Порядок запуска гарантируется: `db` стартует раньше. Не гарантируется готовность.' },
    { text: 'Compose выдаст ошибку: для `depends_on` обязателен `healthcheck`.', explain: 'Короткая форма работает без healthcheck. Он обязателен только для service_healthy.' },
  ],
});

export const hostnameQuiz = quiz({
  id: 'compose-hostname-quiz',
  level: 'M',
  question: 'Сервисы `api` и `db` (Postgres, порты в compose не публикуются) в одном compose-проекте. По какому адресу `api` подключается к базе, и как подключиться с вашего ноутбука?',
  options: [
    { text: 'Из `api`: `db:5432` (имя сервиса — имя хоста во внутренней сети). С ноутбука напрямую нельзя, пока порт не опубликован (`ports: ["5432:5432"]`); тогда `localhost:5432`.', correct: true, explain: 'В сети проекта работает DNS по именам сервисов. `ports` публикует порт контейнера на хост, то есть открывает его ноутбуку; контейнерам друг к другу публикация не нужна.' },
    { text: 'Из `api`: `localhost:5432`.', explain: 'Внутри контейнера `localhost` — сам этот контейнер (`api`), а не соседний.' },
    { text: 'Из `api`: IP-адрес базы, который нужно вписать вручную в compose.', explain: 'Адреса меняются при пересоздании контейнера; именно поэтому есть имена сервисов.' },
    { text: 'Из `api` и с ноутбука одинаково: `db:5432`.', explain: 'Имя `db` понимает только DNS внутри сети проекта; ноутбук его не знает.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const composeLab = lab({
  id: 'compose-dev-lab',
  samplesFromDocs: true,
  title: 'Две службы в одной сети',
  level: 'M',
  goal: 'Поднять одной командой nginx и маленький «api», убедиться, что `web` обращается к `api` по имени сервиса, что порт `api` с компьютера недоступен, и убрать всё через `down`.',
  requires: ['Docker 24+ с Docker Compose v2 (`docker compose`)', 'curl'],
  steps: [
    {
      title: 'Файл compose',
      text: 'Сервис `api` — однострочный HTTP-сервер на Node с healthcheck (раз в 2 секунды запрашивает свой же адрес через `wget`). Сервис `web` — nginx, который публикует порт 8080 и ждёт, пока `api` станет «здоровым». Порт у `api` не публикуем.',
      commands: `
mkdir composelab && cd composelab
`,
      file: {
        path: 'compose.yaml',
        code: `services:
  api:
    image: node:22-alpine
    command: node -e "require('http').createServer((q,r)=>r.end('hello from api')).listen(3000)"
    healthcheck:
      test: wget -qO- http://localhost:3000 || exit 1
      interval: 2s
      retries: 10
  web:
    image: nginx:alpine
    ports:
      - "8080:80"
    depends_on:
      api:
        condition: service_healthy
`,
      },
    },
    {
      title: 'Подними и посмотри порядок',
      text: 'Ключ `-d` — в фоне. Поток ошибок объединяем с обычным (`2>&1`): Compose печатает прогресс туда. Ищите, что `web` запустился только после `Healthy` у `api`.',
      commands: `
docker compose up -d 2>&1
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод `docker compose up -d`:',
        rules: [
          { re: 'api-1\\s+Healthy', fail: 'Нет строки «Container …-api-1 Healthy»: проверь, что у api есть healthcheck и у web — condition: service_healthy.' },
          { re: 'web-1\\s+Started', fail: 'Нет строки «Container …-web-1 Started».' },
        ],
        reject: [{ re: 'yaml:|error|invalid', fail: 'Compose не принял файл: проверь отступы (только пробелы) и кавычки у "8080:80".' }],
        sample: ` Network composelab_default  Created
 Container composelab-api-1  Created
 Container composelab-web-1  Created
 Container composelab-api-1  Starting
 Container composelab-api-1  Started
 Container composelab-api-1  Waiting
 Container composelab-api-1  Healthy
 Container composelab-web-1  Starting
 Container composelab-web-1  Started`,
      },
      hints: ['Если `api` не становится здоровым, посмотри `docker compose logs api`: возможно, опечатка в команде `node -e`.'],
    },
    {
      title: 'Статус',
      text: 'Команда `ps` показывает контейнеры проекта. Колонка STATUS у `api` содержит «healthy».',
      commands: `
docker compose ps
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод `docker compose ps`:',
        rules: [
          { re: 'api-1.*healthy', fail: 'У api в статусе нет «healthy» — подожди несколько секунд и повтори.' },
          { re: 'web-1.*Up', fail: 'web не в состоянии Up.' },
        ],
        sample: `NAME                  IMAGE            COMMAND                  SERVICE   CREATED         STATUS                   PORTS
composelab-api-1      node:22-alpine   "docker-entrypoint.s…"   api       10 seconds ago  Up 10 seconds (healthy)
composelab-web-1      nginx:alpine     "/docker-entrypoint.…"   web       9 seconds ago   Up 8 seconds             0.0.0.0:8080->80/tcp`,
      },
    },
    {
      title: 'Имя сервиса как адрес',
      text: 'Выполняем команду внутри контейнера `web` (`exec`): из него `api` доступен по имени сервиса. `wget` есть в образе alpine.',
      commands: `
docker compose exec web wget -qO- http://api:3000; echo
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'hello from api', fail: 'Ответа от api нет. Проверь, что оба сервиса в одном проекте (одна папка и compose.yaml) и api работает (`docker compose ps`).' }],
        sample: 'hello from api',
      },
    },
    {
      title: 'Почему с компьютера не получится',
      text: 'Попробуйте с компьютера: `curl -s --max-time 3 localhost:3000 || echo недоступно`. У `api` нет блока `ports`.',
      commands: `
curl -s --max-time 3 localhost:3000 || echo недоступно
`,
      check: {
        type: 'question',
        question: 'Почему `web` получил ответ от `api`, а `curl` с компьютера — нет?',
        options: [
          { text: 'Контейнеры проекта видят друг друга по имени сервиса во внутренней сети, а порт `api` не опубликован на хост — компьютер до него не дотянется.', correct: true, explain: '`ports` открывает порт контейнера хосту. Сеть между контейнерами работает без публикации.' },
          { text: 'Потому что `curl` медленнее `wget`.', explain: 'Дело не в программе: порт 3000 хоста никто не слушает.' },
          { text: 'Потому что `api` слушает порт 3000 только для nginx.', explain: 'Сервер слушает порт в своей сети; любой участник сети может обратиться. Хост не участник.' },
        ],
      },
    },
    {
      title: 'Убери за собой',
      text: '`down` останавливает и удаляет контейнеры и сеть проекта в обратном порядке.',
      commands: `
docker compose down 2>&1
docker compose ps
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд:',
        rules: [
          { re: 'web-1\\s+Removed', fail: 'Нет «Container …-web-1 Removed».' },
          { re: 'Network composelab_default\\s+Removed', fail: 'Сеть проекта не удалена.' },
        ],
        sample: ` Container composelab-web-1  Stopping
 Container composelab-web-1  Stopped
 Container composelab-web-1  Removed
 Container composelab-api-1  Stopping
 Container composelab-api-1  Stopped
 Container composelab-api-1  Removed
 Network composelab_default  Removing
 Network composelab_default  Removed
NAME      IMAGE     COMMAND   SERVICE   CREATED   STATUS    PORTS`,
      },
    },
  ],
  cleanup: `docker compose down -v 2>/dev/null; cd .. && rm -rf composelab`,
});
