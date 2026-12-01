import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// 1. parseImageRef (J)
// ---------------------------------------------------------------------------

const PARSE_REF_CODE = String.raw`
function parseImageRef(ref) {
  const bad = () => new Error('invalid reference: ' + ref);
  if (typeof ref !== 'string' || ref === '') throw bad();
  let rest = ref;
  let digest = null;
  const at = rest.indexOf('@');
  if (at !== -1) {
    digest = rest.slice(at + 1);
    rest = rest.slice(0, at);
    if (!/^[a-z0-9]+:[a-f0-9]{32,}$/.test(digest)) throw bad();
  }
  let registry = 'docker.io';
  const slash = rest.indexOf('/');
  if (slash !== -1) {
    const first = rest.slice(0, slash);
    if (first.includes('.') || first.includes(':') || first === 'localhost') {
      if (!/^[A-Za-z0-9.-]+(:[0-9]+)?$/.test(first)) throw bad();
      registry = first;
      rest = rest.slice(slash + 1);
    }
  }
  let tag = null;
  const colon = rest.lastIndexOf(':');
  if (colon !== -1 && colon > rest.lastIndexOf('/')) {
    tag = rest.slice(colon + 1);
    rest = rest.slice(0, colon);
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(tag)) throw bad();
  }
  const part = /^[a-z0-9]+(?:(?:\.|_|__|-+)[a-z0-9]+)*$/;
  if (rest === '' || !rest.split('/').every((p) => part.test(p))) throw bad();
  if (registry === 'docker.io' && !rest.includes('/')) rest = 'library/' + rest;
  if (tag === null && digest === null) tag = 'latest';
  return { registry, repository: rest, tag, digest };
}
`;

export const parseImageRefExercise = exercise({
  id: 'docker-parse-image-ref',
  title: 'parseImageRef: из какого реестра и какой образ скачается',
  level: 'J',
  starter: String.raw`
// Имя образа в команде docker pull / docker run / FROM выглядит так:
//   [реестр/]репозиторий[:тег][@дайджест]       например  ghcr.io/acme/web:1.4.0
// parseImageRef(ref) -> { registry, repository, tag, digest }
//
// Правила (так их читает сам Docker):
//   • Первый кусок до «/» — это РЕЕСТР (адрес сервера), если в нём есть точка или двоеточие, либо он равен 'localhost'
//     (ghcr.io, quay.io, localhost:5000, registry.example.com:8443). Иначе реестра в имени нет: registry = 'docker.io' (Docker Hub).
//   • Репозиторий — всё, что осталось от пути (acme/web). Для Docker Hub без «/» (nginx, node) Docker добавляет 'library/':
//     nginx -> library/nginx. Для других реестров ничего не добавляется.
//   • Тег — часть после последнего «:», если это двоеточие стоит после последнего «/» (так порт реестра не принимают за тег).
//     Нет тега и нет дайджеста -> tag: 'latest'. Есть дайджест, а тега нет -> tag: null.
//   • Дайджест — часть после «@»: 'sha256:' и 64 шестнадцатеричные цифры (допустим любой алгоритм вида слово:hex, не короче 32 цифр hex).
//     Нет дайджеста -> digest: null.
//   • Ошибка Error('invalid reference: ' + ref): пустая строка; заглавные буквы в репозитории; пустой тег ('nginx:');
//     пустой кусок пути ('a//b'); дайджест неверного вида. Кусок репозитория: строчные буквы и цифры, между ними один из
//     разделителей «.», «_», «__» или любое число «-».
//   • Тег: буквы, цифры, «_», «.», «-»; не начинается с «.» или «-»; не длиннее 128 символов.
function parseImageRef(ref) {
  return { registry: '', repository: '', tag: null, digest: null };
}
`,
  solution: PARSE_REF_CODE,
  tests: String.raw`
const HEX = '0123456789abcdef'.repeat(4);

it('просто имя: Docker Hub, library/, latest', () => {
  expect(parseImageRef('nginx')).toEqual({ registry: 'docker.io', repository: 'library/nginx', tag: 'latest', digest: null });
});

it('имя с тегом', () => {
  expect(parseImageRef('node:22-alpine')).toEqual({ registry: 'docker.io', repository: 'library/node', tag: '22-alpine', digest: null });
  expect(parseImageRef('nginx:1.27.2')).toMatchObject({ repository: 'library/nginx', tag: '1.27.2' });
});

it('образ пользователя на Docker Hub: library/ не добавляется', () => {
  expect(parseImageRef('bitnami/redis:7.2')).toEqual({ registry: 'docker.io', repository: 'bitnami/redis', tag: '7.2', digest: null });
});

it('явный docker.io: library/ добавляется только к одиночному имени', () => {
  expect(parseImageRef('docker.io/nginx')).toMatchObject({ registry: 'docker.io', repository: 'library/nginx' });
  expect(parseImageRef('docker.io/library/nginx:1.0')).toMatchObject({ registry: 'docker.io', repository: 'library/nginx', tag: '1.0' });
  expect(parseImageRef('docker.io/bitnami/redis')).toMatchObject({ repository: 'bitnami/redis' });
});

it('другие реестры', () => {
  expect(parseImageRef('ghcr.io/acme/web:1.4.0')).toEqual({ registry: 'ghcr.io', repository: 'acme/web', tag: '1.4.0', digest: null });
  expect(parseImageRef('quay.io/prometheus/prometheus')).toMatchObject({ registry: 'quay.io', repository: 'prometheus/prometheus', tag: 'latest' });
  // у чужого реестра одиночное имя остаётся как есть: library/ — только у Docker Hub
  expect(parseImageRef('registry.example.com/app')).toMatchObject({ registry: 'registry.example.com', repository: 'app' });
});

it('порт реестра — не тег', () => {
  expect(parseImageRef('localhost:5000/app')).toEqual({ registry: 'localhost:5000', repository: 'app', tag: 'latest', digest: null });
  expect(parseImageRef('registry.example.com:8443/team/app:v2')).toEqual({ registry: 'registry.example.com:8443', repository: 'team/app', tag: 'v2', digest: null });
  expect(parseImageRef('localhost/app')).toMatchObject({ registry: 'localhost', repository: 'app' });
});

it('без «/» двоеточие — это тег, даже если после него цифры', () => {
  expect(parseImageRef('my_app:5000')).toMatchObject({ registry: 'docker.io', repository: 'library/my_app', tag: '5000' });
});

it('дайджест: без тега tag равен null, с тегом сохраняются оба', () => {
  expect(parseImageRef('node@sha256:' + HEX)).toEqual({ registry: 'docker.io', repository: 'library/node', tag: null, digest: 'sha256:' + HEX });
  expect(parseImageRef('ghcr.io/acme/web:1.4.0@sha256:' + HEX)).toEqual({ registry: 'ghcr.io', repository: 'acme/web', tag: '1.4.0', digest: 'sha256:' + HEX });
});

it('разделители в имени репозитория', () => {
  expect(parseImageRef('my.org/web_app-v2/api__x')).toMatchObject({ registry: 'my.org', repository: 'web_app-v2/api__x' });
  expect(parseImageRef('team/a--b').repository).toBe('team/a--b');
  expect(parseImageRef('a.b').repository).toBe('library/a.b');
});

it('ошибки', () => {
  const bad = ['', 'Nginx', 'acme/Web', 'nginx:', 'nginx:-1', 'nginx:.x', 'a//b', 'ghcr.io/', '/nginx', 'nginx@sha256:abc', 'nginx@md5', 'a-/b', '-a', 'a..b', 'nginx:' + 'x'.repeat(129)];
  for (const ref of bad) expect(() => parseImageRef(ref), ref).toThrow('invalid reference');
});

it('граница длины тега: 128 символов ещё можно', () => {
  expect(parseImageRef('nginx:' + 'x'.repeat(128)).tag).toBe('x'.repeat(128));
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: срезаем кусочки с краёв', text: "Имя читается как матрёшка: сначала отрезаем дайджест (всё после `@`), потом решаем, есть ли реестр (первый кусок до `/`), потом отрезаем тег (после последнего `:`). То, что осталось, — репозиторий.", code: "const at = rest.indexOf('@');\nif (at !== -1) { digest = rest.slice(at + 1); rest = rest.slice(0, at); }" },
      { title: 'Реестр или часть пути?', text: "`ghcr.io/acme/web` — первый кусок `ghcr.io` с точкой, значит это адрес сервера. А `bitnami/redis` — `bitnami` без точки и двоеточия, значит это владелец образа на Docker Hub. Единственное исключение без точки — `localhost`.", code: "if (first.includes('.') || first.includes(':') || first === 'localhost') { registry = first; }" },
      { title: 'Тег: двоеточие после последнего слэша', text: "В `localhost:5000/app` двоеточие стоит ДО слэша, это порт. В `app:v2` — после (или слэша нет вовсе), это тег. Поэтому сравниваем позицию последнего `:` с позицией последнего `/`.", code: "const colon = rest.lastIndexOf(':');\nif (colon !== -1 && colon > rest.lastIndexOf('/')) { tag = rest.slice(colon + 1); }" },
      { title: 'Умолчания и проверка', text: "Для Docker Hub одиночное имя получает `library/`. Тег `latest` подставляется только если нет ни тега, ни дайджеста. Каждый кусок пути проверяется регулярным выражением (шаблоном для проверки текста): строчные буквы и цифры, а между ними разделители.", code: "if (registry === 'docker.io' && !rest.includes('/')) rest = 'library/' + rest;\nif (tag === null && digest === null) tag = 'latest';" },
    ],
    mistakes: [
      "Искать первое `:` вместо последнего: `registry.example.com:8443/app:v2` развалится на неверные части.",
      "Добавлять `library/` всем одиночным именам, а не только Docker Hub: у `registry.example.com/app` репозиторий остаётся `app`.",
      "Ставить `latest`, когда есть дайджест: образ с дайджестом задан точно, тега у него может не быть.",
      "Принять `localhost` за часть пути: без этой оговорки `localhost/app` стало бы репозиторием `library/localhost/app`.",
    ],
  },
  hints: [
    "Порядок: дайджест → реестр → тег → проверка кусков → умолчания.",
    "Тег — после последнего `:`, но только если оно правее последнего `/`.",
    "Одиночное имя (без `/`) на `docker.io` — это `library/имя`.",
  ],
});

// ---------------------------------------------------------------------------
// 2. parseRunArgs (M)
// ---------------------------------------------------------------------------

const TOKENIZE_CODE = String.raw`
function tokenize(line) {
  const text = line.replace(/\\\r?\n/g, ' ');   // перенос строки через «\» склеивает команду в одну
  const tokens = [];
  let cur = '';
  let has = false;
  let quote = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (quote === '"' && ch === '\\' && (text[i + 1] === '"' || text[i + 1] === '\\')) cur += text[++i];
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      has = true;
    } else if (/\s/.test(ch)) {
      if (has || cur !== '') { tokens.push(cur); cur = ''; has = false; }
    } else if (ch === '\\' && i + 1 < text.length) {
      cur += text[++i];
    } else cur += ch;
  }
  if (quote) throw new Error('unterminated quote');
  if (has || cur !== '') tokens.push(cur);
  return tokens;
}
`;

const PARSE_RUN_CODE = String.raw`
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function parsePort(spec) {
  const bad = () => new Error('invalid port: ' + spec);
  let body = spec;
  let protocol = 'tcp';
  const slash = body.indexOf('/');
  if (slash !== -1) {
    protocol = body.slice(slash + 1);
    body = body.slice(0, slash);
    if (protocol !== 'tcp' && protocol !== 'udp') throw bad();
  }
  const num = (s) => {
    if (!/^[0-9]+$/.test(s)) throw bad();
    const n = Number(s);
    if (n < 1 || n > 65535) throw bad();
    return n;
  };
  const parts = body.split(':');
  if (parts.length === 1) return { ip: null, host: null, container: num(parts[0]), protocol };
  if (parts.length === 2) return { ip: null, host: num(parts[0]), container: num(parts[1]), protocol };
  if (parts.length === 3 && parts[0] !== '') return { ip: parts[0], host: num(parts[1]), container: num(parts[2]), protocol };
  throw bad();
}

function parseVolume(spec) {
  const bad = () => new Error('invalid volume: ' + spec);
  const parts = spec.split(':');
  const target = parts.length === 1 ? parts[0] : parts[1];
  if (parts.length > 3 || !target.startsWith('/')) throw bad();
  if (parts.length === 3 && parts[2] !== 'ro' && parts[2] !== 'rw') throw bad();
  return { source: parts.length === 1 ? null : parts[0], target, readOnly: parts[2] === 'ro' };
}

function parseRunArgs(line) {
  const tokens = tokenize(line);
  if (tokens[0] !== 'docker' || tokens[1] !== 'run') throw new Error('not a docker run command');
  const result = { image: null, command: [], detach: false, rm: false, interactive: false, tty: false, name: null, workdir: null, ports: [], env: {}, volumes: [] };
  const LONG_BOOL = { '--detach': 'detach', '--rm': 'rm', '--interactive': 'interactive', '--tty': 'tty' };
  const SHORT_BOOL = { d: 'detach', i: 'interactive', t: 'tty' };
  const LONG_VALUE = { '--publish': 'p', '--env': 'e', '--volume': 'v', '--workdir': 'w', '--name': 'name' };
  const SHORT_VALUE = { p: 'p', e: 'e', v: 'v', w: 'w' };
  const apply = (kind, value) => {
    if (kind === 'p') result.ports.push(parsePort(value));
    else if (kind === 'v') result.volumes.push(parseVolume(value));
    else if (kind === 'w') result.workdir = value;
    else if (kind === 'name') result.name = value;
    else {
      const eq = value.indexOf('=');
      const key = eq === -1 ? value : value.slice(0, eq);
      if (key === '') throw new Error('invalid env: ' + value);
      result.env[key] = eq === -1 ? null : value.slice(eq + 1);
    }
  };
  let i = 2;
  for (; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token.startsWith('-') || token === '-') break;
    if (token.startsWith('--')) {
      const eq = token.indexOf('=');
      const flag = eq === -1 ? token : token.slice(0, eq);
      if (has(LONG_BOOL, flag)) { result[LONG_BOOL[flag]] = true; continue; }
      if (!has(LONG_VALUE, flag)) throw new Error('unknown option: ' + flag);
      let value;
      if (eq !== -1) value = token.slice(eq + 1);
      else {
        if (i + 1 >= tokens.length) throw new Error('option needs a value: ' + flag);
        value = tokens[++i];
      }
      apply(LONG_VALUE[flag], value);
      continue;
    }
    for (let k = 1; k < token.length; k++) {
      const c = token[k];
      if (has(SHORT_BOOL, c)) { result[SHORT_BOOL[c]] = true; continue; }
      if (!has(SHORT_VALUE, c)) throw new Error('unknown option: -' + c);
      let value = token.slice(k + 1);
      if (value === '') {
        if (i + 1 >= tokens.length) throw new Error('option needs a value: -' + c);
        value = tokens[++i];
      }
      apply(SHORT_VALUE[c], value);
      break;
    }
  }
  if (i >= tokens.length) throw new Error('image required');
  result.image = tokens[i];
  result.command = tokens.slice(i + 1);
  return result;
}
`;

export const parseRunArgsExercise = exercise({
  id: 'docker-parse-run-args',
  title: 'parseRunArgs: что на самом деле просит команда docker run',
  level: 'M',
  starter: String.raw`
// Разберём строку  docker run [ОПЦИИ] ОБРАЗ [КОМАНДА…]  в объект.
//
// parseRunArgs(line) -> {
//   image, command,                      // image — строка как написана (разбирать её не нужно); command — массив слов после образа
//   detach, rm, interactive, tty,        // логические: -d/--detach, --rm, -i/--interactive, -t/--tty (по умолчанию false)
//   name, workdir,                       // --name, -w/--workdir (по умолчанию null)
//   ports:   [{ ip, host, container, protocol }],
//   env:     { КЛЮЧ: значение | null },
//   volumes: [{ source, target, readOnly }],
// }
//
// Опции:
//   • Однобуквенные флаги можно склеивать: -dit = -d -i -t. Если среди склеенных есть опция со значением, значение — остаток слова
//     или (если остатка нет) следующее слово: -p 8080:80, -p8080:80 и -dp 8080:80 — одно и то же.
//   • Длинные: --name web и --name=web равнозначны. Опции со значением: -p/--publish, -e/--env, -v/--volume, -w/--workdir, --name.
//   • Опции можно повторять (-p, -e, -v): порты и тома копятся в порядке записи, а для env повтор ключа перезаписывает значение.
//   • Первое слово, которое не начинается с «-», — образ; ВСЁ после него — команда внутри контейнера (даже слова вида -g).
// Значения:
//   • -p [ip:][хост:]контейнер[/протокол]: '80' -> { ip: null, host: null, container: 80, protocol: 'tcp' };
//     '8080:80' -> host 8080; '127.0.0.1:8080:80/udp' -> ip и protocol 'udp'. Номер порта — целое от 1 до 65535, протокол tcp или udp.
//   • -e КЛЮЧ=значение -> env[КЛЮЧ] = 'значение' (в значении могут быть «=»); просто -e КЛЮЧ -> env[КЛЮЧ] = null (взять с хоста).
//   • -v [источник:]путь[:ro|rw]: 'data:/var/lib/db' -> { source: 'data', target: '/var/lib/db', readOnly: false };
//     '/var/lib/db' -> source: null; третья часть ro -> readOnly: true. Путь внутри контейнера начинается с «/».
// Ошибки (Error с таким текстом): строка не начинается с «docker run» — 'not a docker run command'; нет образа — 'image required';
//   неизвестная опция — 'unknown option: --foo' (для склеенных — 'unknown option: -z'); у опции нет значения — 'option needs a value: --name'
//   (для короткой — '-p'); плохой порт — 'invalid port: СТРОКА'; плохой том — 'invalid volume: СТРОКА'; env с пустым ключом — 'invalid env: СТРОКА'.
// Готово: tokenize(line) -> слова строки с учётом кавычек "…" и '…' и переносов «\» в конце строки (незакрытая кавычка — Error 'unterminated quote').
${TOKENIZE_CODE}
function parseRunArgs(line) {
  return null;
}
`,
  solution: TOKENIZE_CODE + PARSE_RUN_CODE,
  tests: String.raw`
const base = { image: null, command: [], detach: false, rm: false, interactive: false, tty: false, name: null, workdir: null, ports: [], env: {}, volumes: [] };
const run = (line) => parseRunArgs(line);

it('самое простое: только образ', () => {
  expect(run('docker run nginx')).toEqual({ ...base, image: 'nginx' });
});

it('типичный запуск: -d, -p, --name', () => {
  const r = run('docker run -d -p 8080:80 --name web nginx:alpine');
  expect(r).toEqual({ ...base, image: 'nginx:alpine', detach: true, name: 'web', ports: [{ ip: null, host: 8080, container: 80, protocol: 'tcp' }] });
});

it('склеенные флаги и значение сразу после буквы', () => {
  expect(run('docker run -it ubuntu bash')).toMatchObject({ interactive: true, tty: true, detach: false, image: 'ubuntu', command: ['bash'] });
  expect(run('docker run -dp 8080:80 nginx')).toMatchObject({ detach: true, ports: [{ host: 8080, container: 80 }] });
  expect(run('docker run -p8080:80 nginx').ports).toHaveLength(1);
  expect(run('docker run -itp 3000:3000 node').ports[0].container).toBe(3000);
  expect(run('docker run -eMODE=prod nginx').env).toEqual({ MODE: 'prod' });
});

it('--имя=значение и --имя значение одинаковы', () => {
  expect(run('docker run --name=web nginx').name).toBe('web');
  expect(run('docker run --name web nginx').name).toBe('web');
  expect(run('docker run --workdir=/app --rm node').workdir).toBe('/app');
  expect(run('docker run -w /srv --rm node')).toMatchObject({ workdir: '/srv', rm: true });
});

it('формы порта', () => {
  expect(run('docker run -p 80 nginx').ports[0]).toEqual({ ip: null, host: null, container: 80, protocol: 'tcp' });
  expect(run('docker run -p 127.0.0.1:8080:80 nginx').ports[0]).toEqual({ ip: '127.0.0.1', host: 8080, container: 80, protocol: 'tcp' });
  expect(run('docker run -p 5353:53/udp dns').ports[0]).toEqual({ ip: null, host: 5353, container: 53, protocol: 'udp' });
  expect(run('docker run -p 8080:80 -p 8443:443 nginx').ports.map((p) => p.host)).toEqual([8080, 8443]);
});

it('границы номера порта: 1 и 65535 допустимы, 0 и 65536 — нет', () => {
  expect(run('docker run -p 1:1 nginx').ports[0]).toMatchObject({ host: 1, container: 1 });
  expect(run('docker run -p 65535:65535 nginx').ports[0]).toMatchObject({ host: 65535, container: 65535 });
  expect(() => run('docker run -p 80:0 nginx')).toThrow('invalid port');
  expect(() => run('docker run -p 80:65536 nginx')).toThrow('invalid port');
});

it('переменные: со значением, без значения, со знаком = внутри, повтор перезаписывает', () => {
  const r = run('docker run -e A=1 -e B -e URL=postgres://u:p@db/x?a=b --env A=2 app');
  expect(r.env).toEqual({ A: '2', B: null, URL: 'postgres://u:p@db/x?a=b' });
  expect(run('docker run -e EMPTY= app').env).toEqual({ EMPTY: '' });
});

it('тома: именованный, папка хоста, анонимный, только чтение', () => {
  const r = run('docker run -v data:/var/lib/db -v /home/me/src:/app:ro -v /cache --volume logs:/logs:rw app');
  expect(r.volumes).toEqual([
    { source: 'data', target: '/var/lib/db', readOnly: false },
    { source: '/home/me/src', target: '/app', readOnly: true },
    { source: null, target: '/cache', readOnly: false },
    { source: 'logs', target: '/logs', readOnly: false },
  ]);
});

it('всё после образа — команда, даже слова с дефисом', () => {
  const r = run('docker run -d nginx nginx -g "daemon off;"');
  expect(r.image).toBe('nginx');
  expect(r.command).toEqual(['nginx', '-g', 'daemon off;']);
  expect(r.detach).toBe(true);
  expect(run('docker run --rm node:22 node -e "console.log(1)"').command).toEqual(['node', '-e', 'console.log(1)']);
  expect(run('docker run alpine -d').detach).toBe(false);
});

it('кавычки и перенос строки через обратный слэш', () => {
  const text = ['docker run -d \\', '  --name web \\', '  -e "GREETING=hello world" \\', '  nginx'].join('\n');
  expect(run(text)).toMatchObject({ name: 'web', detach: true, env: { GREETING: 'hello world' }, image: 'nginx' });
});

it('ошибки', () => {
  expect(() => run('docker ps')).toThrow('not a docker run command');
  expect(() => run('run nginx')).toThrow('not a docker run command');
  expect(() => run('docker run')).toThrow('image required');
  expect(() => run('docker run -d')).toThrow('image required');
  expect(() => run('docker run --foo nginx')).toThrow('unknown option: --foo');
  expect(() => run('docker run -dz nginx')).toThrow('unknown option: -z');
  expect(() => run('docker run --name')).toThrow('option needs a value: --name');
  expect(run('docker run nginx -p 80')).toMatchObject({ image: 'nginx', command: ['-p', '80'], ports: [] });
  expect(() => run('docker run -p')).toThrow('option needs a value: -p');
  expect(() => run('docker run -p abc nginx')).toThrow('invalid port: abc');
  expect(() => run('docker run -p 70000:80 nginx')).toThrow('invalid port');
  expect(() => run('docker run -p 0:80 nginx')).toThrow('invalid port');
  expect(() => run('docker run -p 8080:80/sctp nginx')).toThrow('invalid port');
  expect(() => run('docker run -p 1:2:3:4 nginx')).toThrow('invalid port');
  expect(() => run('docker run -v data:app nginx')).toThrow('invalid volume: data:app');
  expect(() => run('docker run -v a:/b:xx nginx')).toThrow('invalid volume');
  expect(() => run('docker run -e =1 nginx')).toThrow('invalid env: =1');
  expect(() => run('docker run --constructor nginx')).toThrow('unknown option');
  expect(() => run('docker run -e "A=1 nginx')).toThrow('unterminated quote');
});
`,
  walkthrough: {
    steps: [
      { title: 'Две части команды', text: "Команда делится на ОПЦИИ (всё, что начинается с `-`, пока не встретится слово без дефиса) и ОБРАЗ с КОМАНДОЙ. Как только нашли образ, остальное — это команда, которую Docker запустит внутри контейнера, поэтому её слова с `-` (`-g`, `-e`) разбирать нельзя.", code: "for (; i < tokens.length; i++) {\n  if (!tokens[i].startsWith('-')) break;\n  …\n}\nresult.image = tokens[i];" },
      { title: 'Длинные и короткие опции', text: "У длинных (`--name`) значение бывает после `=` или отдельным словом. У коротких (`-p`) может быть склейка: идём по буквам слова `-dp`; логическая буква (`d`) включает флаг, буква с значением (`p`) забирает остаток слова или следующее слово и прекращает разбор слова.", code: "if (has(SHORT_BOOL, c)) { …; continue; }\nlet value = token.slice(k + 1);\nif (value === '') value = tokens[++i];" },
      { title: 'Значения разбираем отдельными функциями', text: "Порт, том и переменную удобно разбирать отдельными маленькими функциями: `parsePort` делит по `:` и проверяет числа, `parseVolume` смотрит на количество частей. Так ошибки (`invalid port`, `invalid volume`) выбрасываются в одном месте.", code: "if (kind === 'p') result.ports.push(parsePort(value));" },
      { title: 'Таблицы флагов через hasOwnProperty', text: "У любого обычного объекта JavaScript есть «унаследованные» свойства (`constructor`, `toString`), которых вы не добавляли. Если искать флаг оператором `in`, слово вроде `--constructor` будет найдено среди них. Проверяйте `Object.prototype.hasOwnProperty.call(table, key)`.", code: "const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);" },
    ],
    mistakes: [
      "Продолжать искать опции после образа: `docker run alpine -d` не запускает контейнер в фоне, `-d` — аргумент команды внутри.",
      "Считать `-p 8080:80` двумя портами или забыть про вариант без хоста (`-p 80`): он означает «выбери свободный порт хоста сам».",
      "Резать значение переменной по каждому `=`: `URL=postgres://…?a=b` потеряет хвост. Делите только по первому.",
      "Принять `-e KEY` за ошибку: это «передай значение из окружения хоста» (в модели — `null`).",
    ],
  },
  hints: [
    "Сначала сделайте только флаги `-d`, `--name`, образ и команду; порты, тома и переменные добавьте после.",
    "Для склеенных коротких флагов нужен вложенный цикл по буквам слова; опция со значением завершает слово.",
    "Порт: отрежьте `/протокол`, разделите по `:`; одна часть — только контейнер, две — хост и контейнер, три — ip, хост, контейнер.",
  ],
});

// ---------------------------------------------------------------------------
// 3. createMiniDocker (S)
// ---------------------------------------------------------------------------

const MINI_DOCKER_CODE = String.raw`
function createMiniDocker({ registry }) {
  const local = new Set();     // образы, уже скачанные на эту машину
  const containers = [];       // все контейнеры (и остановленные) в порядке создания
  let counter = 0;

  const keyOf = (ref) => ref.registry + '/' + ref.repository + ':' + (ref.tag === null ? 'latest' : ref.tag);

  function pull(image) {
    const ref = parseImageRef(image);
    const key = keyOf(ref);
    if (!has(registry, key)) {
      const prefix = ref.registry + '/' + ref.repository + ':';
      if (Object.keys(registry).some((k) => k.startsWith(prefix))) throw new Error('manifest for ' + ref.repository + ':' + ref.tag + ' not found');
      throw new Error('pull access denied for ' + ref.repository + ', repository does not exist');
    }
    local.add(key);
    return key;
  }

  function find(target) {
    const c = containers.find((x) => x.name === target || x.id === target);
    if (!c) throw new Error('No such container: ' + target);
    return c;
  }

  // Запустить процесс: проверить занятые порты, дописать вывод образа в журнал, при необходимости сразу завершить.
  function begin(c) {
    for (const p of c.ports) {
      if (p.host === null) continue;
      const other = containers.find((o) => o !== c && o.status === 'running' && o.ports.some((q) => q.host === p.host));
      if (other) throw new Error('port is already allocated: ' + p.host);
    }
    c.logs.push(...c.image.logs);
    if (c.image.exitCode !== undefined) { c.status = 'exited'; c.exitCode = c.image.exitCode; }
    else { c.status = 'running'; c.exitCode = null; }
  }

  const row = (c) => ({ id: c.id, name: c.name, image: c.imageRef, status: c.status, exitCode: c.exitCode, ports: c.ports.map((p) => ({ host: p.host, container: p.container })) });

  return {
    pull,
    images: () => [...local].sort(),
    run({ image, name, ports = [], rm = false }) {
      const n = counter + 1;
      const finalName = name === undefined ? 'container-' + n : name;
      if (containers.some((c) => c.name === finalName)) throw new Error('name already in use: ' + finalName);
      const key = pull(image);
      const c = {
        id: n.toString(16).padStart(12, '0'), name: finalName, imageRef: image, image: registry[key],
        ports: ports.map((p) => ({ host: p.host, container: p.container })), status: 'created', exitCode: null, logs: [], layer: new Set(), deleted: new Set(),
      };
      begin(c);
      counter = n;
      if (rm && c.status === 'exited') return c.id;   // --rm: завершился — тут же удалён (и из ps -a его нет)
      containers.push(c);
      return c.id;
    },
    ps({ all = false } = {}) {
      return containers.filter((c) => all || c.status === 'running').map(row);
    },
    stop(target) {
      const c = find(target);
      if (c.status === 'running') { c.status = 'exited'; c.exitCode = 143; }
    },
    start(target) {
      const c = find(target);
      if (c.status !== 'running') begin(c);
    },
    rm(target, { force = false } = {}) {
      const c = find(target);
      if (c.status === 'running' && !force) throw new Error('cannot remove a running container: stop it first or use force');
      containers.splice(containers.indexOf(c), 1);
    },
    logs: (target) => [...find(target).logs],
    exec(target, command) {
      const c = find(target);
      if (c.status !== 'running') throw new Error('container ' + c.name + ' is not running');
      const [program, path] = command;
      const exists = (p) => (c.layer.has(p) || c.image.files.includes(p)) && !c.deleted.has(p);
      if (program === 'touch') { c.deleted.delete(path); c.layer.add(path); return { exitCode: 0, output: '' }; }
      if (program === 'ls') {
        const all = [...new Set([...c.image.files, ...c.layer])].filter((p) => !c.deleted.has(p)).sort();
        return { exitCode: 0, output: all.join('\n') };
      }
      if (program === 'rm') {
        if (!exists(path)) return { exitCode: 1, output: "rm: cannot remove '" + path + "': No such file or directory" };
        c.layer.delete(path);
        c.deleted.add(path);
        return { exitCode: 0, output: '' };
      }
      return { exitCode: 127, output: program + ': not found' };
    },
  };
}
`;

export const createMiniDockerExercise = exercise({
  id: 'docker-mini-docker',
  title: '🔧 createMiniDocker: демон с контейнерами, портами и данными',
  level: 'S',
  starter: String.raw`
// Соберём игрушечный Docker: он помнит образы, контейнеры и их состояния. Разберём то, что вы делаете руками (run, ps, stop, start, rm, logs, exec).
//
// createMiniDocker({ registry }) — registry: «реестр» образов. Ключ — канонический адрес 'docker.io/library/nginx:latest'
// (registry/repository:tag из parseImageRef), значение — образ:
//   { logs: ['…'], files: ['/etc/hosts', …], exitCode? }.  logs — что процесс образа пишет в вывод при каждом запуске; files — файлы образа;
//   exitCode — если есть, процесс сразу завершается с этим кодом (как hello-world), если нет — работает, пока его не остановят.
//
// Методы:
//   pull(image) -> ключ образа. Образа нет в реестре -> Error('pull access denied for РЕПОЗИТОРИЙ, repository does not exist');
//       репозиторий есть, а такого тега нет -> Error('manifest for РЕПОЗИТОРИЙ:ТЕГ not found'). Скачанный образ запоминается (повторный pull ничего не меняет).
//   images() -> ключи скачанных образов по алфавиту.
//   run({ image, name?, ports?, rm? }) -> id контейнера. ports: [{ host, container }] (host может быть null — «любой порт»), rm — флаг --rm.
//       Порядок проверок: 1) имя уже занято ЛЮБЫМ контейнером (и остановленным) -> Error('name already in use: ИМЯ');
//       2) pull(image) (образ скачивается, если его нет локально; ошибки pull пробрасываются); 3) занятый порт: у запущенного контейнера уже есть
//       такой же host (не null) -> Error('port is already allocated: ПОРТ'). Если run упал, контейнер не создаётся (скачанный образ остаётся).
//       Имя по умолчанию — 'container-N', где N — номер контейнера (1, 2, …; считаются только успешно созданные). id — N в шестнадцатеричном виде,
//       дополненный нулями слева до 12 знаков ('000000000001'). Запуск: журнал контейнера пополняется logs образа; есть exitCode -> статус 'exited'
//       с этим кодом, иначе 'running' (exitCode: null). Контейнер с rm, завершившийся сразу, исчезает (но id он получил и номер использован).
//   ps({ all? }) -> массив { id, name, image, status, exitCode, ports } в порядке создания; без all — только запущенные. image — строка как была в run,
//       ports — [{ host, container }].
//   stop(имя или id) -> запущенный становится 'exited' с кодом 143; остановленный — ничего не делает. Неизвестный -> Error('No such container: ИМЯ').
//   start(имя или id) -> остановленный запускается заново по тем же правилам (журнал дописывается, порт проверяется — Error 'port is already allocated: …', статус
//       не меняется); запущенный — ничего не делает.
//   rm(имя или id, { force? }) -> запущенный без force -> Error('cannot remove a running container: stop it first or use force'); иначе контейнер удаляется
//       вместе со своим слоем записи (файлы, которые вы в нём создали).
//   logs(имя или id) -> копия журнала (массив строк).
//   exec(имя или id, команда) -> { exitCode, output }; контейнер не запущен -> Error('container ИМЯ is not running'). Команды (массив слов):
//       ['touch', путь] — создаёт файл в слое записи контейнера; ['ls'] — файлы образа и слоя записи по алфавиту через '\n' (удалённые не показываются);
//       ['rm', путь] — удаляет файл (образа или слоя); нет файла -> { exitCode: 1, output: "rm: cannot remove 'ПУТЬ': No such file or directory" };
//       любая другая команда -> { exitCode: 127, output: 'ИМЯ: not found' }.
// Готово: parseImageRef и has(объект, ключ).
${PARSE_REF_CODE}
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function createMiniDocker({ registry }) {
  return {};
}
`,
  solution: PARSE_REF_CODE + '\nconst has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);\n' + MINI_DOCKER_CODE,
  tests: String.raw`
const NGINX = 'docker.io/library/nginx:latest';
const registry = {
  [NGINX]: { logs: ['nginx: ready'], files: ['/etc/nginx/nginx.conf', '/usr/share/nginx/html/index.html'] },
  'docker.io/library/nginx:1.27-alpine': { logs: ['nginx alpine: ready'], files: ['/etc/hosts'] },
  'docker.io/library/hello-world:latest': { logs: ['Hello from Docker!'], files: [], exitCode: 0 },
  'ghcr.io/acme/web:1.0.0': { logs: ['web started'], files: ['/app/server.js'] },
};
const fresh = () => createMiniDocker({ registry });
const web = { host: 8080, container: 80 };

it('run скачивает образ и запускает контейнер; ps показывает его', () => {
  const d = fresh();
  expect(d.images()).toEqual([]);
  const id = d.run({ image: 'nginx', name: 'web', ports: [web] });
  expect(id).toBe('000000000001');
  expect(d.images()).toEqual([NGINX]);
  expect(d.ps()).toEqual([{ id, name: 'web', image: 'nginx', status: 'running', exitCode: null, ports: [web] }]);
  expect(d.logs('web')).toEqual(['nginx: ready']);
});

it('имя и id по умолчанию: номер контейнера', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  const second = d.run({ image: 'nginx' });
  expect(second).toBe('000000000002');
  expect(d.ps().map((c) => c.name)).toEqual(['web', 'container-2']);
  expect(d.run({ image: 'ghcr.io/acme/web:1.0.0' })).toBe('000000000003');
  expect(d.images()).toEqual([NGINX, 'ghcr.io/acme/web:1.0.0']);
  expect(d.run({ image: 'nginx' })).toBe('000000000004');
  for (let i = 5; i < 17; i++) d.run({ image: 'nginx' });
  expect(d.ps().pop().id).toBe('000000000010');
});

it('теги: разные теги — разные образы', () => {
  const d = fresh();
  d.run({ image: 'nginx:1.27-alpine' });
  d.run({ image: 'nginx' });
  expect(d.images()).toEqual(['docker.io/library/nginx:1.27-alpine', NGINX]);
});

it('образ скачивается один раз', () => {
  const d = fresh();
  d.run({ image: 'nginx' });
  d.run({ image: 'docker.io/library/nginx:latest' });
  expect(d.pull('nginx')).toBe(NGINX);
  expect(d.images()).toEqual([NGINX]);
});

it('ошибки pull: нет репозитория, нет тега', () => {
  const d = fresh();
  expect(() => d.run({ image: 'nope' })).toThrow('pull access denied for library/nope, repository does not exist');
  expect(() => d.pull('acme/ghost')).toThrow('pull access denied for acme/ghost, repository does not exist');
  expect(() => d.run({ image: 'nginx:nope' })).toThrow('manifest for library/nginx:nope not found');
  expect(() => d.run({ image: 'ghcr.io/acme/web' })).toThrow('manifest for acme/web:latest not found');
  expect(d.ps({ all: true })).toEqual([]);
  expect(d.images()).toEqual([]);
});

it('образ, который сразу завершается (hello-world): в ps его нет, в ps -a есть с кодом 0', () => {
  const d = fresh();
  const id = d.run({ image: 'hello-world', name: 'hi' });
  expect(d.ps()).toEqual([]);
  expect(d.ps({ all: true })).toEqual([{ id, name: 'hi', image: 'hello-world', status: 'exited', exitCode: 0, ports: [] }]);
  expect(d.logs('hi')).toEqual(['Hello from Docker!']);
});

it('--rm: завершившийся сразу контейнер удаляется, а работающий живёт до остановки', () => {
  const d = fresh();
  d.run({ image: 'hello-world', name: 'hi', rm: true });
  expect(d.ps({ all: true })).toEqual([]);
  d.run({ image: 'hello-world', name: 'hi' });   // имя свободно: контейнер с --rm исчез
  expect(d.ps({ all: true })).toHaveLength(1);
  d.run({ image: 'nginx', name: 'web', rm: true });
  expect(d.ps().map((c) => c.name)).toEqual(['web']);
});

it('номер использован, даже если контейнер с --rm исчез', () => {
  const d = fresh();
  d.run({ image: 'hello-world', rm: true });
  expect(d.run({ image: 'nginx' })).toBe('000000000002');
});

it('stop: код 143, из ps исчезает, повторный stop безвреден; start возвращает и дописывает журнал', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  d.stop('web');
  expect(d.ps()).toEqual([]);
  expect(d.ps({ all: true })[0]).toMatchObject({ status: 'exited', exitCode: 143 });
  d.stop('web');
  expect(d.ps({ all: true })[0].exitCode).toBe(143);
  d.start('web');
  expect(d.ps()[0]).toMatchObject({ status: 'running', exitCode: null });
  expect(d.logs('web')).toEqual(['nginx: ready', 'nginx: ready']);
  d.start('web');
  expect(d.logs('web')).toHaveLength(2);
});

it('к контейнеру можно обращаться по id', () => {
  const d = fresh();
  const id = d.run({ image: 'nginx', name: 'web' });
  d.stop(id);
  expect(d.ps({ all: true })[0].status).toBe('exited');
  expect(() => d.stop('nope')).toThrow('No such container: nope');
  expect(() => d.start('nope')).toThrow('No such container: nope');
  expect(() => d.logs('nope')).toThrow('No such container: nope');
  expect(() => d.rm('nope')).toThrow('No such container: nope');
  expect(() => d.exec('nope', ['ls'])).toThrow('No such container: nope');
});

it('rm: запущенный без force нельзя, остановленный можно; после rm имя свободно', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  expect(() => d.rm('web')).toThrow('cannot remove a running container: stop it first or use force');
  expect(d.ps()).toHaveLength(1);
  d.stop('web');
  d.rm('web');
  expect(d.ps({ all: true })).toEqual([]);
  expect(() => d.logs('web')).toThrow('No such container');
  d.run({ image: 'nginx', name: 'web' });
  d.rm('web', { force: true });
  expect(d.ps({ all: true })).toEqual([]);
});

it('имя занято и остановленным контейнером', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  expect(() => d.run({ image: 'nginx', name: 'web' })).toThrow('name already in use: web');
  d.stop('web');
  expect(() => d.run({ image: 'nginx', name: 'web' })).toThrow('name already in use: web');
  expect(d.ps({ all: true })).toHaveLength(1);
});

it('проверка имени идёт до скачивания образа', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  expect(() => d.run({ image: 'ghcr.io/acme/web:1.0.0', name: 'web' })).toThrow('name already in use: web');
  expect(d.images()).toEqual([NGINX]);
});

it('порт занят только запущенным контейнером; упавший run ничего не создаёт, но образ остаётся скачанным', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web', ports: [web] });
  expect(() => d.run({ image: 'ghcr.io/acme/web:1.0.0', name: 'api', ports: [{ host: 8080, container: 3000 }] })).toThrow('port is already allocated: 8080');
  expect(d.ps({ all: true })).toHaveLength(1);
  expect(d.images()).toContain('ghcr.io/acme/web:1.0.0');
  expect(d.run({ image: 'nginx', ports: [{ host: 8081, container: 80 }] })).toBe('000000000002');
  d.stop('web');
  expect(() => d.run({ image: 'nginx', name: 'web2', ports: [web] })).not.toThrow();
});

it('порты без host не конфликтуют', () => {
  const d = fresh();
  d.run({ image: 'nginx', ports: [{ host: null, container: 80 }] });
  d.run({ image: 'nginx', ports: [{ host: null, container: 80 }] });
  expect(d.ps()).toHaveLength(2);
});

it('start остановленного контейнера тоже проверяет порт и не меняет состояние при ошибке', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'a', ports: [web] });
  d.stop('a');
  d.run({ image: 'nginx', name: 'b', ports: [web] });
  expect(() => d.start('a')).toThrow('port is already allocated: 8080');
  expect(d.ps({ all: true }).find((c) => c.name === 'a')).toMatchObject({ status: 'exited', exitCode: 143 });
  expect(d.logs('a')).toEqual(['nginx: ready']);
  d.stop('b');
  d.start('a');
  expect(d.ps().map((c) => c.name)).toEqual(['a']);
});

it('exec: ls показывает файлы образа и слоя записи, touch и rm их меняют', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  expect(d.exec('web', ['ls'])).toEqual({ exitCode: 0, output: '/etc/nginx/nginx.conf\n/usr/share/nginx/html/index.html' });
  expect(d.exec('web', ['touch', '/tmp/note.txt'])).toEqual({ exitCode: 0, output: '' });
  expect(d.exec('web', ['ls']).output).toBe('/etc/nginx/nginx.conf\n/tmp/note.txt\n/usr/share/nginx/html/index.html');
  expect(d.exec('web', ['rm', '/etc/nginx/nginx.conf']).exitCode).toBe(0);
  expect(d.exec('web', ['ls']).output).toBe('/tmp/note.txt\n/usr/share/nginx/html/index.html');
  expect(d.exec('web', ['rm', '/etc/nginx/nginx.conf'])).toEqual({ exitCode: 1, output: "rm: cannot remove '/etc/nginx/nginx.conf': No such file or directory" });
  d.exec('web', ['touch', '/etc/nginx/nginx.conf']);
  expect(d.exec('web', ['ls']).output).toContain('/etc/nginx/nginx.conf');
  d.exec('web', ['rm', '/tmp/note.txt']);
  expect(d.exec('web', ['ls']).output).not.toContain('/tmp/note.txt');
  expect(d.exec('web', ['rm', '/tmp/note.txt']).exitCode).toBe(1);
  expect(d.exec('web', ['whoami'])).toEqual({ exitCode: 127, output: 'whoami: not found' });
});

it('exec только в запущенном контейнере', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  d.stop('web');
  expect(() => d.exec('web', ['ls'])).toThrow('container web is not running');
  d.run({ image: 'hello-world', name: 'hi' });
  expect(() => d.exec('hi', ['ls'])).toThrow('container hi is not running');
});

it('главное: файлы живут, пока жив контейнер (stop и start их не трогают), а rm их стирает', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web' });
  d.exec('web', ['touch', '/data/important.db']);
  d.stop('web');
  d.start('web');
  expect(d.exec('web', ['ls']).output).toContain('/data/important.db');
  d.rm('web', { force: true });
  d.run({ image: 'nginx', name: 'web' });
  expect(d.exec('web', ['ls']).output).not.toContain('/data/important.db');
});

it('два контейнера одного образа не видят файлов друг друга', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'a' });
  d.run({ image: 'nginx', name: 'b' });
  d.exec('a', ['touch', '/only-a']);
  expect(d.exec('a', ['ls']).output).toContain('/only-a');
  expect(d.exec('b', ['ls']).output).not.toContain('/only-a');
});

it('ps возвращает копии: изменение результата не портит состояние', () => {
  const d = fresh();
  d.run({ image: 'nginx', name: 'web', ports: [web] });
  const rows = d.ps();
  rows[0].status = 'exited';
  rows[0].ports.push({ host: 1, container: 1 });
  d.logs('web').push('junk');
  expect(d.ps()[0].status).toBe('running');
  expect(d.ps()[0].ports).toEqual([web]);
  expect(d.logs('web')).toEqual(['nginx: ready']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние: образы, контейнеры, счётчик', text: "Демону нужно помнить три вещи: какие образы скачаны (`Set`), какие контейнеры есть (массив в порядке создания — так `ps` покажет их как у настоящего Docker) и сколько контейнеров создано (для имён и id). Контейнер — объект: имя, статус, порты, журнал и свой слой записи (`layer`, `deleted`).", code: "const local = new Set();\nconst containers = [];\nlet counter = 0;" },
      { title: 'pull и ошибки', text: "Ключ образа — `реестр/репозиторий:тег` из готового `parseImageRef`. Нет такого ключа: если у репозитория есть другие теги — «manifest not found», иначе — «pull access denied» (так отвечает Docker Hub и на опечатку в имени, и на отсутствие доступа).", code: "const prefix = ref.registry + '/' + ref.repository + ':';\nif (Object.keys(registry).some((k) => k.startsWith(prefix))) …" },
      { title: 'begin: запуск процесса', text: "И `run`, и `start` запускают процесс одинаково: проверить, не занят ли порт запущенным контейнером, дописать вывод образа в журнал и поставить статус. Вынесите это в одну функцию `begin`, иначе правила разойдутся.", code: "c.logs.push(...c.image.logs);\nif (c.image.exitCode !== undefined) { c.status = 'exited'; … }" },
      { title: 'run: порядок проверок', text: "Сначала имя (оно занято и остановленным контейнером), потом `pull`, потом порт. Контейнер добавляется в список только после успешного `begin`, поэтому упавший `run` ничего не оставляет. `--rm` у сразу завершившегося контейнера означает «не добавлять в список».", code: "if (containers.some((c) => c.name === finalName)) throw …;\nconst key = pull(image);\nbegin(c);\ncontainers.push(c);" },
      { title: 'Слой записи', text: "Файлы образа неизменяемы; всё, что вы создаёте или удаляете в контейнере, записывается в его собственный слой (`layer` — добавленные файлы, `deleted` — скрытые файлы образа). `rm` убирает контейнер вместе со слоем, поэтому новый контейнер начинает с чистого образа.", code: "if (program === 'touch') { c.deleted.delete(path); c.layer.add(path); }" },
    ],
    mistakes: [
      "Считать контейнер и образ одним объектом: два контейнера одного образа должны иметь независимые файлы.",
      "Хранить файлы в образе: тогда `rm` контейнера их не сотрёт, а ведь именно потеря данных — главный сюрприз новичков.",
      "Проверять порт среди всех контейнеров, а не только запущенных: остановленный контейнер порт не занимает.",
      "Добавить контейнер в список до проверок: упавший `run` оставит «призрака», и следующий запуск с тем же именем скажет, что имя занято.",
    ],
  },
  hints: [
    "Заведите `begin(c)` — общий для `run` и `start`: порт, журнал, статус.",
    "Контейнеры храните в массиве в порядке создания; поиск по имени и по id — одна функция `find`, которая бросает `No such container`.",
    "Для слоя записи достаточно двух множеств: добавленные файлы и скрытые файлы образа.",
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const containerVsVmQuiz = quiz({
  id: 'docker-container-vs-vm-quiz',
  level: 'J',
  question: 'Чем контейнер отличается от виртуальной машины?',
  options: [
    { text: 'Контейнер — это обычный процесс на ядре хозяйской системы, только изолированный; у виртуальной машины своё ядро и своя операционная система.', correct: true, explain: 'Поэтому контейнер стартует за доли секунды и весит мегабайты: ядро и «железо» не эмулируются. Цена — контейнеры делят ядро хоста, и контейнер с Linux не запустится на «голом» Windows без прослойки (Docker Desktop внутри держит маленькую виртуальную машину с Linux).' },
    { text: 'Контейнер — это уменьшенная виртуальная машина с маленьким диском.', explain: 'Размер — следствие, а не определение. Внутри контейнера нет ядра и загрузки системы: он делит ядро хоста.' },
    { text: 'Контейнеры быстрее, потому что работают напрямую с процессором, а виртуальные машины — через интерпретатор.', explain: 'Виртуальные машины не интерпретируют код: процессор исполняет его напрямую и там. Разница в том, что у машины целая отдельная операционная система, а у контейнера — нет.' },
    { text: 'Контейнер запускается только на Linux-сервере, на ноутбуке разработчика его не запустить.', explain: 'Запустить можно: Docker Desktop на Mac и Windows прячет маленькую Linux-машину, а контейнеры живут уже в ней.' },
  ],
});

export const defaultImageQuiz = quiz({
  id: 'docker-default-image-quiz',
  level: 'J',
  question: 'Вы выполнили `docker run nginx`. Какой образ скачается (если его ещё нет на машине)?',
  options: [
    { text: 'docker.io/library/nginx:latest — официальный образ с Docker Hub, самый свежий тег по умолчанию.', correct: true, explain: 'Реестр по умолчанию — Docker Hub (docker.io), одиночное имя — это «официальный» образ в пространстве library, тег по умолчанию — latest.' },
    { text: 'Образ той версии nginx, что установлена на вашем компьютере.', explain: 'Docker ничего не знает о программах хозяйской системы. Образ ищется в реестре по имени и тегу.' },
    { text: 'Самая стабильная версия nginx — Docker сам выбирает проверенную.', explain: 'Тег latest — это просто имя, которое владелец образа двигает на свежую сборку. Это не «самая стабильная», и завтра он может указывать на другую версию. В проектах теги закрепляют: nginx:1.27-alpine.' },
    { text: 'Ничего: без явного тега команда завершится ошибкой.', explain: 'Без тега подставится latest. Ошибка была бы, только если такого тега нет в репозитории.' },
  ],
});

export const dataAfterRmQuiz = quiz({
  id: 'docker-data-after-rm-quiz',
  level: 'M',
  question: 'В запущенном контейнере база записала файл /data/app.db (внутри контейнера, без томов). Что будет с файлом?',
  options: [
    { text: 'Переживёт docker stop и docker start, но исчезнет после docker rm.', correct: true, explain: 'Файл лежит в слое записи контейнера. Остановка процесса слой не трогает. Удаление контейнера удаляет и слой — новый контейнер из того же образа начнёт с чистого образа. Поэтому данные хранят в томах (volumes).' },
    { text: 'Исчезнет сразу после docker stop: остановленный контейнер ничего не помнит.', explain: 'Остановленный контейнер сохраняет все файлы; он просто не запущен. Видно в docker ps -a, и docker start вернёт его в прежнем состоянии.' },
    { text: 'Сохранится и после docker rm: образ запомнит изменения.', explain: 'Образ неизменяем. Запись идёт в слой контейнера, а не в образ; чтобы получить образ с изменениями, его пришлось бы собрать заново (docker commit или Dockerfile).' },
    { text: 'Сохранится везде: Docker автоматически копирует записанное на диск хоста.', explain: 'На диск хоста данные попадают только через том (-v) или bind-mount. Без них файл живёт и умирает вместе с контейнером.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const containersLab = lab({
  id: 'docker-containers-lab',
  samplesFromDocs: true,
  title: 'Первые контейнеры: запуск, порты, журнал, потеря данных',
  level: 'J',
  goal: 'Запустить `hello-world`, поднять nginx на порту 8080 и открыть его через `curl`, посмотреть `ps`, `logs`, `exec`, убедиться, что файл в контейнере переживает `stop`/`start`, но исчезает после `rm`.',
  requires: ['Docker 24+ (Docker Desktop или Docker Engine)', 'curl'],
  steps: [
    {
      title: 'Проверь, что Docker работает',
      text: 'Docker состоит из двух частей: **клиент** `docker` (команда в терминале) и **демон** (фоновая программа, которая реально создаёт контейнеры). Команда `docker version` обращается к обеим. Если вы видите ошибку «Cannot connect to the Docker daemon», запустите Docker Desktop (на Mac/Windows) или `sudo systemctl start docker` (Linux).',
      commands: `
docker --version
docker info --format 'server {{.ServerVersion}}'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд:',
        rules: [
          { re: 'Docker version \\d+\\.\\d+', fail: 'Нет строки «Docker version …»: Docker не установлен или не в PATH.' },
          { re: 'server \\d+\\.\\d+', fail: 'Демон не ответил. Запусти Docker Desktop и повтори.' },
        ],
        reject: [{ re: 'Cannot connect|permission denied', fail: 'Клиент не достучался до демона: запусти Docker Desktop или добавь пользователя в группу docker.' }],
        sample: `Docker version 27.3.1, build ce12230
server 27.3.1`,
      },
      hints: ['На Linux «permission denied» лечится так: `sudo usermod -aG docker $USER`, затем перезайти в сессию.'],
    },
    {
      title: 'Hello, world',
      text: 'Первый запуск. Образа `hello-world` у вас нет, поэтому Docker сначала скачает его из Docker Hub (строка «Pulling from library/hello-world»), затем создаст контейнер, тот напечатает приветствие и завершится. Флаг `--rm` удалит контейнер сразу после завершения.',
      commands: `
docker run --rm hello-world
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [{ re: 'Hello from Docker!', fail: 'Нет приветствия «Hello from Docker!».' }],
        reject: [{ re: 'Cannot connect', fail: 'Демон не запущен.' }],
        sample: `Unable to find image 'hello-world:latest' locally
latest: Pulling from library/hello-world
Digest: sha256:d211f485…
Status: Downloaded newer image for hello-world:latest

Hello from Docker!
This message shows that your installation appears to be working correctly.`,
      },
    },
    {
      title: 'Запусти nginx в фоне с пробросом порта',
      text: 'Три новых флага. `-d` (detach): запустить в фоне и вернуть управление. `--name web`: имя, чтобы не работать с длинными id. `-p 8080:80`: **пробросить порт**: обращения к порту 8080 вашего компьютера уходят на порт 80 внутри контейнера, где слушает nginx. Команда напечатает длинный id контейнера (64 шестнадцатеричные цифры).',
      commands: `
docker run -d --name web -p 8080:80 nginx:alpine
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды (id контейнера):',
        rules: [{ re: '^[0-9a-f]{64}$', fail: 'Ожидалась одна строка из 64 шестнадцатеричных цифр — id контейнера.' }],
        reject: [{ re: 'already in use|port is already allocated|Conflict', fail: 'Имя `web` или порт 8080 заняты: выполни `docker rm -f web` или освободи порт.' }],
        sample: `9f3c0e1a5b7d2c4e6f8a0b1c3d5e7f9a1b3c5d7e9f0a2b4c6d8e0f1a3b5c7d9e`,
      },
      hints: ['Порт 8080 занят другой программой? Возьми `-p 8081:80` и дальше везде ходи на 8081.'],
    },
    {
      title: 'Открой сайт',
      text: 'nginx отвечает на `localhost:8080` (`localhost` — адрес вашего собственного компьютера). Команда `curl` делает HTTP-запрос из терминала, как это делал бы браузер; флаг `-s` печатает ответ без индикатора загрузки, `head -5` оставляет первые пять строк.',
      commands: `
curl -s localhost:8080 | head -5
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [{ re: 'Welcome to nginx!', fail: 'Нет заголовка «Welcome to nginx!». Проверь порт в `docker ps`.' }],
        reject: [{ re: 'Connection refused|Failed to connect|Empty reply', fail: 'Порт не отвечает: контейнер ещё стартует или порт проброшен иначе. Подожди секунду и повтори.' }],
        sample: `<!DOCTYPE html>
<html>
<head>
<title>Welcome to nginx!</title>
<style>`,
      },
    },
    {
      title: 'ps и logs',
      text: '`docker ps` — список запущенных контейнеров; столбец PORTS показывает проброс `0.0.0.0:8080->80/tcp` («любой адрес хоста, порт 8080 → порт 80 контейнера»). `docker logs web` — всё, что процесс контейнера написал в вывод; тут будет запись о вашем запросе из предыдущего шага.',
      commands: `
docker ps
docker logs web 2>&1 | tail -n 3
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд:',
        rules: [
          { re: 'web', fail: 'В списке нет контейнера `web`.' },
          { re: '0\\.0\\.0\\.0:8080->80/tcp', fail: 'Нет проброса 0.0.0.0:8080->80/tcp: контейнер запущен без `-p 8080:80`?' },
          { re: '"GET / HTTP/1\\.1" 200', fail: 'В журнале нет успешного запроса GET /. Выполни шаг «Открой сайт» и повтори.' },
        ],
        sample: `CONTAINER ID   IMAGE          COMMAND                  CREATED          STATUS          PORTS                  NAMES
9f3c0e1a5b7d   nginx:alpine   "/docker-entrypoint.…"   30 seconds ago   Up 29 seconds   0.0.0.0:8080->80/tcp   web
2024/11/02 10:15:03 [notice] 1#1: start worker process 31
172.17.0.1 - - [02/Nov/2024:10:15:20 +0000] "GET / HTTP/1.1" 200 615 "-" "curl/8.7.1" "-"`,
      },
    },
    {
      title: 'exec: зайти внутрь и оставить файл',
      text: '`docker exec` запускает ещё одну команду в уже работающем контейнере. Создадим файл внутри и прочитаем его. Файл попадает в **слой записи** контейнера (о слоях — урок 03).',
      commands: `
docker exec web sh -c 'echo hello > /tmp/note.txt && cat /tmp/note.txt'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [{ re: '^hello$', fail: 'Ожидалась строка hello — содержимое файла.' }],
        sample: `hello`,
      },
    },
    {
      title: 'stop и start: файл на месте',
      text: '`docker stop` посылает процессу сигнал завершения, контейнер переходит в статус `Exited`. Файлы остаются. `docker start` запускает тот же контейнер заново.',
      commands: `
docker stop web
docker ps -a --filter name=web --format '{{.Names}} {{.Status}}'
docker start web
docker exec web cat /tmp/note.txt
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод четырёх команд:',
        rules: [
          { re: 'Exited', fail: 'После stop контейнер должен быть в статусе Exited.' },
          { re: '^hello$', fail: 'Файл note.txt пропал? После stop/start он должен остаться.' },
        ],
        sample: `web
web Exited (0) 1 second ago
web
hello`,
      },
    },
    {
      title: 'rm: данные исчезают',
      text: '`docker rm -f web` останавливает (если нужно) и удаляет контейнер вместе с его слоем записи. Запускаем новый из того же образа и ищем файл. Ошибка `No such file` — ожидаемый результат: образ не изменился, файл жил только в удалённом контейнере.',
      commands: `
docker rm -f web
docker run -d --name web -p 8080:80 nginx:alpine
docker exec web cat /tmp/note.txt 2>&1
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх команд:',
        rules: [{ re: 'No such file or directory', fail: 'Файл должен был исчезнуть вместе со старым контейнером. Ты точно выполнил `docker rm -f web`?' }],
        reject: [{ re: 'is not running|No such container', fail: 'Новый контейнер не запустился или назван иначе — проверь `docker ps`.' }],
        sample: `web
9f3c0e1a5b7d2c4e6f8a0b1c3d5e7f9a1b3c5d7e9f0a2b4c6d8e0f1a3b5c7d9e
cat: can't open '/tmp/note.txt': No such file or directory`,
      },
    },
    {
      title: 'Почему файла нет?',
      text: 'Подведём итог шага.',
      check: {
        type: 'question',
        question: 'Почему после `docker rm` и нового `docker run` файла /tmp/note.txt нет?',
        options: [
          { text: 'Файл лежал в слое записи старого контейнера; образ неизменяем, а `rm` удалил контейнер вместе со слоем.', correct: true, explain: 'Новый контейнер получает чистый слой записи поверх того же образа. Постоянные данные нужно класть в том (volume).' },
          { text: 'Команда `docker stop` стёрла файл, а `start` его не вернул.', explain: 'После stop/start файл был на месте (вы это проверили в предыдущем шаге).' },
          { text: 'nginx очищает папку /tmp при каждом запуске.', explain: 'nginx тут ни при чём: то же будет с любым образом.' },
        ],
      },
    },
  ],
  cleanup: `docker rm -f web
docker rmi nginx:alpine hello-world`,
});
