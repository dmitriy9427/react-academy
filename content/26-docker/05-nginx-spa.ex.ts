import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Важно: в nginx переменная $uri пишется без фигурных скобок — именно так она стоит в конфигах и в этих задачах.

// ---------------------------------------------------------------------------
// 1. tryFiles (J)
// ---------------------------------------------------------------------------

const TRY_FILES_CODE = String.raw`
function tryFiles(files, uri, list) {
  const sub = (s) => s.split('$uri').join(uri);
  for (const item of list.slice(0, -1)) {
    const p = sub(item);
    const rel = p.replace(/^\/+/, '');
    if (p.endsWith('/')) {
      if (files.includes(rel + 'index.html')) return { redirect: '/' + rel + 'index.html' };
    } else if (files.includes(rel)) {
      return { file: rel };
    }
  }
  const last = list[list.length - 1];
  if (last.startsWith('=')) return { status: Number(last.slice(1)) };
  return { redirect: sub(last) };
}
`;

export const tryFilesExercise = exercise({
  id: 'nginx-try-files',
  title: 'tryFiles: директива try_files для SPA',
  level: 'J',
  starter: String.raw`
// try_files перебирает варианты и отдаёт первый существующий. Типичная запись для SPA: try_files $uri $uri/ /index.html;
// tryFiles(files, uri, list) -> { file } | { redirect } | { status }
//   files — файлы на диске сервера, пути БЕЗ начального «/» (['index.html', 'about/index.html', 'assets/app.js']);
//   uri — адрес запроса с «/» в начале ('/assets/app.js'); list — аргументы try_files: ['$uri', '$uri/', '/index.html'].
// Правила:
//   • Все аргументы, кроме ПОСЛЕДНЕГО, — кандидаты. В каждом слово $uri заменяется на uri (подстановка текстом, как есть).
//   • Кандидат без «/» на конце — файл: если такой файл есть в files (после отбрасывания начального «/») → { file: путь без начального «/» }.
//   • Кандидат с «/» на конце — папка: подходит, если в ней есть index.html (files содержит путь + 'index.html') → { redirect: '/' + путь + 'index.html' }
//     (nginx не отдаёт индекс сразу, а перенаправляет внутри себя на его адрес). Папка без index.html не подходит.
//   • Последний аргумент не проверяется на существование. Начинается с «=» (=404) → { status: число }. Иначе это адрес
//     (после подстановки $uri) → { redirect: адрес }.
function tryFiles(files, uri, list) {
  return null;
}
`,
  solution: TRY_FILES_CODE,
  tests: String.raw`
const FILES = ['index.html', 'about/index.html', 'assets/app.js', 'style.css', 'docs/readme.txt'];
const SPA = ['$uri', '$uri/', '/index.html'];

it('существующий файл отдаётся сразу', () => {
  expect(tryFiles(FILES, '/assets/app.js', SPA)).toEqual({ file: 'assets/app.js' });
  expect(tryFiles(FILES, '/style.css', SPA)).toEqual({ file: 'style.css' });
  expect(tryFiles(FILES, '/index.html', SPA)).toEqual({ file: 'index.html' });
});

it('корень и папки с index.html — внутренний переход на индекс', () => {
  expect(tryFiles(FILES, '/', SPA)).toEqual({ redirect: '/index.html' });
  expect(tryFiles(FILES, '/about', SPA)).toEqual({ redirect: '/about/index.html' });
  expect(tryFiles(FILES, '/about/', SPA)).toEqual({ redirect: '/about/index.html' });
});

it('SPA-маршрут, которого нет на диске, ведёт на /index.html', () => {
  expect(tryFiles(FILES, '/users/42', SPA)).toEqual({ redirect: '/index.html' });
});

it('=404 в конце: нет файла — статус', () => {
  expect(tryFiles(FILES, '/assets/missing.js', ['$uri', '=404'])).toEqual({ status: 404 });
  expect(tryFiles(FILES, '/x', ['$uri', '=403'])).toEqual({ status: 403 });
  expect(tryFiles(FILES, '/assets/app.js', ['$uri', '=404'])).toEqual({ file: 'assets/app.js' });
});

it('папка без index.html не подходит', () => {
  expect(tryFiles(FILES, '/docs', ['$uri/', '=404'])).toEqual({ status: 404 });
});

it('папка без слэша в кандидате $uri — не файл', () => {
  expect(tryFiles(FILES, '/assets', ['$uri', '/index.html'])).toEqual({ redirect: '/index.html' });
  expect(tryFiles(FILES, '/about', ['$uri', '=404'])).toEqual({ status: 404 });
});

it('конкретный файл вместо $uri', () => {
  expect(tryFiles(FILES, '/anything', ['/style.css', '=404'])).toEqual({ file: 'style.css' });
  expect(tryFiles(FILES, '/anything', ['/nope.html', '/index.html'])).toEqual({ redirect: '/index.html' });
  expect(tryFiles(FILES, '/anything', ['about/', '=404'])).toEqual({ redirect: '/about/index.html' });
});

it('последний аргумент не проверяется на существование и тоже подставляет $uri', () => {
  expect(tryFiles(FILES, '/style.css', ['$uri/', '/index.html'])).toEqual({ redirect: '/index.html' });
  expect(tryFiles(FILES, '/a', ['/missing.html', '/fallback$uri'])).toEqual({ redirect: '/fallback/a' });
});

it('первый подходящий кандидат побеждает', () => {
  expect(tryFiles(FILES, '/about', ['$uri/', '$uri', '=404'])).toEqual({ redirect: '/about/index.html' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Все, кроме последнего, — кандидаты', text: 'Директива перебирает аргументы по порядку и берёт первый подходящий. Но последний аргумент особый: это «запасной выход», он не проверяется. Поэтому цикл идёт по `list.slice(0, -1)`, а последний обрабатывается отдельно.' },
      { title: 'Файл или папка', text: 'Если кандидат оканчивается на `/`, это папка: она подходит, только когда в ней есть `index.html`. Тогда nginx не отдаёт файл сразу, а делает внутренний переход на адрес индекса — это важно в `serve` (там сработает `location` для нового адреса). Иначе кандидат — файл: ищем его в `files` без начального `/`.', code: "if (p.endsWith('/')) { … redirect … } else if (files.includes(rel)) { return { file: rel }; }" },
      { title: 'Запасной выход', text: '`=404` — вернуть статус без поиска файла. Любой другой последний аргумент — адрес, на который nginx перенаправляет запрос внутри себя (`/index.html` для SPA).' },
    ],
    mistakes: [
      'Проверять последний аргумент на существование: `try_files $uri /index.html` должен отдать запасной адрес, даже если `/index.html` лежит где угодно.',
      'Оставить в пути начальный `/` при поиске в `files`: на диске пути хранятся без него.',
      'Считать папку подходящей, если в ней есть какие-то файлы, но нет `index.html`.',
    ],
  },
  hints: [
    '`$uri` меняйте текстом: `s.split(\'$uri\').join(uri)`.',
    'Сначала файлы (`$uri`), потом папки (`$uri/`), потом последний аргумент.',
    'У результата три формы: `{ file }`, `{ redirect }`, `{ status }` — других ключей не добавляйте.',
  ],
});

// ---------------------------------------------------------------------------
// 2. matchLocation (M)
// ---------------------------------------------------------------------------

const MATCH_LOCATION_CODE = String.raw`
function matchLocation(locations, uri) {
  let best = null;
  for (const loc of locations) {
    if (loc.modifier === '=') {
      if (uri === loc.path) return loc;
    } else if (loc.modifier === '' || loc.modifier === '^~') {
      if (uri.startsWith(loc.path) && (best === null || loc.path.length > best.path.length)) best = loc;
    }
  }
  if (best !== null && best.modifier === '^~') return best;
  for (const loc of locations) {
    if (loc.modifier === '~' || loc.modifier === '~*') {
      if (new RegExp(loc.path, loc.modifier === '~*' ? 'i' : '').test(uri)) return loc;
    }
  }
  return best;
}
`;

export const matchLocationExercise = exercise({
  id: 'nginx-match-location',
  title: 'matchLocation: какой location выберет nginx',
  level: 'M',
  starter: String.raw`
// В server бывает несколько location, и запрос попадает ровно в один. Порядок записи в файле почти не важен: выбор идёт по правилам приоритета.
// matchLocation(locations, uri) -> один из объектов locations или null.
//   locations — массив { modifier, path } в порядке записи в конфиге; modifier: '' (обычный префикс), '=', '^~', '~' (регулярное выражение с учётом регистра),
//   '~*' (регулярное выражение без учёта регистра). Для '~' и '~*' path — текст регулярного выражения.
// Алгоритм nginx:
//   1) Точное совпадение: modifier '=' и uri === path — выбираем сразу.
//   2) Среди location с modifier '' и '^~' выбираем ДЛИННЕЙШИЙ префикс (uri начинается с path). Если выбранный — '^~', выбираем его сразу
//      (регулярные выражения не проверяются).
//   3) Иначе проверяем регулярные location ('~', '~*') В ПОРЯДКЕ ЗАПИСИ: первый, чьё выражение подошло к uri, побеждает.
//   4) Иначе — запомненный префикс из шага 2 (или null, если подходящего префикса нет).
function matchLocation(locations, uri) {
  return null;
}
`,
  solution: MATCH_LOCATION_CODE,
  tests: String.raw`
const L = (modifier, path) => ({ modifier, path });
const RE_JS = L('~*', '\\.(js|css)$');

it('обычный префикс: побеждает самый длинный', () => {
  const a = L('', '/'), b = L('', '/api/'), c = L('', '/api/v1/');
  expect(matchLocation([a, b, c], '/api/v1/users')).toBe(c);
  expect(matchLocation([c, b, a], '/api/v1/users')).toBe(c);
  expect(matchLocation([a, b, c], '/api/users')).toBe(b);
  expect(matchLocation([a, b, c], '/other')).toBe(a);
});

it('нет подходящего location — null', () => {
  expect(matchLocation([L('', '/api/')], '/x')).toBe(null);
  expect(matchLocation([], '/x')).toBe(null);
});

it('точное совпадение сильнее всего и работает только при равенстве', () => {
  const exact = L('=', '/index.html'), any = L('', '/'), re = L('~', 'html$');
  expect(matchLocation([any, re, exact], '/index.html')).toBe(exact);
  expect(matchLocation([any, re, exact], '/index.html/')).toBe(any);
  expect(matchLocation([L('=', '/')], '/x')).toBe(null);
});

it('регулярное выражение сильнее обычного префикса', () => {
  const root = L('', '/'), assets = L('', '/assets/');
  expect(matchLocation([assets, root, RE_JS], '/assets/app.js')).toBe(RE_JS);
  expect(matchLocation([assets, root, RE_JS], '/assets/logo.png')).toBe(assets);
});

it('^~ сильнее регулярных выражений', () => {
  const pref = L('^~', '/assets/');
  expect(matchLocation([RE_JS, pref], '/assets/app.js')).toBe(pref);
  expect(matchLocation([RE_JS, pref], '/other/app.js')).toBe(RE_JS);
});

it('^~ действует, только если он — самый длинный префикс', () => {
  const short = L('^~', '/a/'), long = L('', '/a/b/'), re = L('~', 'c$');
  expect(matchLocation([short, long, re], '/a/b/c')).toBe(re);
  expect(matchLocation([short, long, re], '/a/x/c')).toBe(short);
});

it('среди регулярных первый по порядку записи', () => {
  const r1 = L('~', 'app'), r2 = L('~', 'js$');
  expect(matchLocation([r1, r2], '/app.js')).toBe(r1);
  expect(matchLocation([r2, r1], '/app.js')).toBe(r2);
});

it('~ учитывает регистр, ~* нет', () => {
  const cs = L('~', '\\.js$'), ci = L('~*', '\\.js$'), root = L('', '/');
  expect(matchLocation([root, cs], '/A.JS')).toBe(root);
  expect(matchLocation([root, ci], '/A.JS')).toBe(ci);
  expect(matchLocation([root, cs], '/a.js')).toBe(cs);
});

it('если регулярное выражение не подошло, остаётся запомненный префикс', () => {
  const root = L('', '/');
  expect(matchLocation([root, RE_JS], '/readme.txt')).toBe(root);
});

it('регулярное выражение без префикса: подходит и один, и другой тип', () => {
  expect(matchLocation([L('~', '^/user/[0-9]+$')], '/user/42')).toEqual(L('~', '^/user/[0-9]+$'));
  expect(matchLocation([L('~', '^/user/[0-9]+$')], '/user/x')).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала точное совпадение и лучший префикс', text: 'За один проход по списку делаем две вещи: если нашли `=` с равным адресом — сразу возвращаем его, а для обычных и `^~` запоминаем самый длинный префикс (`best`). Порядок записи при этом не важен.' },
      { title: '^~ останавливает поиск', text: 'Если лучший префикс помечен `^~`, регулярные выражения даже не проверяются. Поэтому `location ^~ /assets/` защищает папку от случайного срабатывания `~* \\.js$`.', code: "if (best !== null && best.modifier === '^~') return best;" },
      { title: 'Регулярные выражения — по порядку', text: 'Теперь проходим регулярные location в порядке записи; первое подошедшее побеждает. Для `~*` добавляем флаг `i` (без учёта регистра). Не подошло ни одно — возвращаем запомненный префикс (или `null`).' },
    ],
    mistakes: [
      'Выбирать первый подошедший префикс вместо самого длинного: `/` встретился раньше `/api/`.',
      'Проверять регулярные выражения раньше точных и `^~`-префиксов.',
      'Считать, что `^~` работает всегда: он сработает, только если именно этот префикс самый длинный.',
      'Сравнивать регулярные выражения по длине вместо порядка записи.',
    ],
  },
  hints: [
    'Сначала реализуйте только `=` и префиксы, потом `^~`, потом регулярные.',
    'Для `new RegExp(path, flags)` флаг пустой строкой — для `~`, `\'i\'` — для `~*`.',
    'Самый длинный префикс: сравнивайте `loc.path.length` с длиной уже запомненного.',
  ],
});

// ---------------------------------------------------------------------------
// 3. parseNginxConf (M)
// ---------------------------------------------------------------------------

const PARSE_NGINX_CODE = String.raw`
function parseNginxConf(text) {
  const tokens = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '#') { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (c === '{' || c === '}' || c === ';') { tokens.push({ t: c }); i++; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j++;
      if (j >= text.length) throw new Error('unterminated string');
      tokens.push({ t: 'w', v: text.slice(i + 1, j) });
      i = j + 1;
      continue;
    }
    let j = i;
    while (j < text.length && !/[\s{};#]/.test(text[j])) j++;
    tokens.push({ t: 'w', v: text.slice(i, j) });
    i = j;
  }
  let pos = 0;
  function statements(nested) {
    const out = [];
    for (;;) {
      const tok = tokens[pos];
      if (tok === undefined) {
        if (nested) throw new Error('missing }');
        return out;
      }
      if (tok.t === '}') {
        if (!nested) throw new Error('unexpected }');
        pos++;
        return out;
      }
      const words = [];
      while (tokens[pos] && tokens[pos].t === 'w') words.push(tokens[pos++].v);
      if (words.length === 0) throw new Error('unexpected ' + tok.t);
      const end = tokens[pos];
      if (end === undefined || end.t === '}') throw new Error('missing ;');
      pos++;
      if (end.t === ';') out.push({ words });
      else out.push({ words, block: statements(true) });
    }
  }
  const top = statements(false);
  const servers = top.filter((s) => s.words[0] === 'server' && s.block);
  if (servers.length !== 1) throw new Error('expected one server block');
  const plain = (b) => ({ name: b.words[0], args: b.words.slice(1) });
  const result = { directives: [], locations: [] };
  for (const st of servers[0].block) {
    if (st.words[0] === 'location' && st.block) {
      const rest = st.words.slice(1);
      let modifier = '';
      if (['=', '^~', '~', '~*'].includes(rest[0])) modifier = rest.shift();
      if (rest.length !== 1) throw new Error('invalid location');
      result.locations.push({ modifier, path: rest[0], directives: st.block.filter((b) => !b.block).map(plain) });
    } else if (!st.block) {
      result.directives.push(plain(st));
    }
  }
  return result;
}
`;

export const parseNginxConfExercise = exercise({
  id: 'nginx-parse-conf',
  title: 'parseNginxConf: читаем конфигурацию nginx',
  level: 'M',
  starter: String.raw`
// Конфиг nginx — это директивы «имя аргумент аргумент;» и блоки «имя аргументы { … }». Комментарий начинается с «#» и идёт до конца строки.
// Аргумент в кавычках (" или ') — один аргумент со всем текстом внутри, кавычки в результат не входят: add_header Cache-Control "public, max-age=60";
// parseNginxConf(text) -> { directives, locations }
//   Текст должен содержать ровно один блок server { … } (другие директивы верхнего уровня, например worker_processes, игнорируются). Иначе new Error('expected one server block').
//   directives — директивы самого server: [{ name, args }], args — массив строк. Блоки внутри server, кроме location, игнорируются.
//   locations — блоки location по порядку: { modifier, path, directives }; modifier — '=', '^~', '~', '~*' или '' (если не указан).
//     directives внутри location — такие же { name, args }; вложенные блоки внутри location игнорируются.
//   Слов в заголовке location после модификатора должно быть ровно одно (путь), иначе new Error('invalid location').
// Ошибки: незакрытая кавычка — 'unterminated string'; нет «;» в конце директивы — 'missing ;'; нет закрывающей «}» — 'missing }';
//   лишняя «}» — 'unexpected }'; «{» или «;» без слов перед ними — 'unexpected ' + символ.
function parseNginxConf(text) {
  return { directives: [], locations: [] };
}
`,
  solution: PARSE_NGINX_CODE,
  tests: String.raw`
const CONF = [
  '# SPA',
  'server {',
  '  listen 80;',
  '  root /usr/share/nginx/html;  # корень',
  '  add_header X-Frame-Options "DENY" always;',
  '  location = /index.html { add_header Cache-Control "no-cache"; }',
  '  location ~* \\.(js|css)$ {',
  '    expires 1y;',
  '    try_files $uri =404;',
  '  }',
  '  location / { try_files $uri $uri/ /index.html; }',
  '}',
].join('\n');

it('директивы server и список location', () => {
  const c = parseNginxConf(CONF);
  expect(c.directives).toEqual([
    { name: 'listen', args: ['80'] },
    { name: 'root', args: ['/usr/share/nginx/html'] },
    { name: 'add_header', args: ['X-Frame-Options', 'DENY', 'always'] },
  ]);
  expect(c.locations.length).toBe(3);
  expect(c.locations[0]).toEqual({ modifier: '=', path: '/index.html', directives: [{ name: 'add_header', args: ['Cache-Control', 'no-cache'] }] });
});

it('регулярное выражение в заголовке location — одно слово', () => {
  const c = parseNginxConf(CONF);
  expect(c.locations[1].modifier).toBe('~*');
  expect(c.locations[1].path).toBe('\\.(js|css)$');
  expect(c.locations[1].directives).toEqual([{ name: 'expires', args: ['1y'] }, { name: 'try_files', args: ['$uri', '=404'] }]);
});

it('location без модификатора', () => {
  const c = parseNginxConf(CONF);
  expect(c.locations[2]).toEqual({ modifier: '', path: '/', directives: [{ name: 'try_files', args: ['$uri', '$uri/', '/index.html'] }] });
});

it('кавычки: один аргумент с пробелами и запятыми, одинарные тоже', () => {
  const c = parseNginxConf("server { add_header Cache-Control \"public, max-age=31536000, immutable\"; add_header X 'a b'; }");
  expect(c.directives[0].args).toEqual(['Cache-Control', 'public, max-age=31536000, immutable']);
  expect(c.directives[1].args).toEqual(['X', 'a b']);
});

it('«#» внутри кавычек — не комментарий; комментарий после директивы отбрасывается', () => {
  const c = parseNginxConf('server {\n  add_header X "a#b"; # хвост\n  listen 80; }');
  expect(c.directives).toEqual([{ name: 'add_header', args: ['X', 'a#b'] }, { name: 'listen', args: ['80'] }]);
});

it('комментарий в самом конце файла, без перевода строки', () => {
  expect(parseNginxConf('server { listen 80; } # конец').directives).toEqual([{ name: 'listen', args: ['80'] }]);
  expect(parseNginxConf('server { add_header X "a b"; }\n# хвост').directives).toEqual([{ name: 'add_header', args: ['X', 'a b'] }]);
});

it('директивы верхнего уровня и чужие блоки игнорируются', () => {
  const c = parseNginxConf('worker_processes 1;\nevents { x 1; }\nserver { listen 80; upstream_x { a b; } location /a { x 1; if_block { y; } } }');
  expect(c.directives).toEqual([{ name: 'listen', args: ['80'] }]);
  expect(c.locations).toEqual([{ modifier: '', path: '/a', directives: [{ name: 'x', args: ['1'] }] }]);
});

it('пустой server', () => {
  expect(parseNginxConf('server {}')).toEqual({ directives: [], locations: [] });
});

it('нужен ровно один server', () => {
  expect(() => parseNginxConf('listen 80;')).toThrow('expected one server block');
  expect(() => parseNginxConf('server {} server {}')).toThrow('expected one server block');
});

it('ошибки синтаксиса', () => {
  expect(() => parseNginxConf('server { listen 80 }')).toThrow('missing ;');
  expect(() => parseNginxConf('server { listen 80;')).toThrow('missing }');
  expect(() => parseNginxConf('server { location / { x 1; }')).toThrow('missing }');
  expect(() => parseNginxConf('server { } }')).toThrow('unexpected }');
  expect(() => parseNginxConf('server { ; }')).toThrow('unexpected ;');
  expect(() => parseNginxConf('server { { } }')).toThrow('unexpected {');
  expect(() => parseNginxConf('server { add_header X "a; }')).toThrow('unterminated string');
});

it('неверный заголовок location', () => {
  expect(() => parseNginxConf('server { location { x 1; } }')).toThrow('invalid location');
  expect(() => parseNginxConf('server { location = { x 1; } }')).toThrow('invalid location');
  expect(() => parseNginxConf('server { location /a /b { x 1; } }')).toThrow('invalid location');
});
`,
  walkthrough: {
    steps: [
      { title: 'Разбиваем текст на слова и знаки', text: 'Сначала превращаем текст в список «токенов»: слова, знаки `{`, `}`, `;`. Пробелы пропускаем, `#` — комментарий до конца строки, текст в кавычках — одно слово (без кавычек). Обычное слово заканчивается на пробел, `;`, фигурную скобку или `#`.', code: "while (j < text.length && !/[\\s{};#]/.test(text[j])) j++;" },
      { title: 'Операторы', text: 'Оператор — это слова до `;` (директива) или до `{` (блок, внутри которого такие же операторы — рекурсия). Функция `statements` читает операторы, пока не встретит `}` или конец текста, и проверяет ошибки: пропущенная `;`, незакрытый блок, лишняя скобка.' },
      { title: 'Достаём server и location', text: 'Из операторов верхнего уровня берём единственный `server`. Его директивы без блока — `directives`, блоки `location` — `locations`. В заголовке `location` необязательное первое слово из `= ^~ ~ ~*` — модификатор, остальное — путь (ровно одно слово).' },
    ],
    mistakes: [
      'Резать текст по пробелам: тогда `"public, max-age=60"` распадётся на несколько аргументов.',
      'Принимать `#` внутри кавычек за комментарий.',
      'Не проверять `;`: директива без точки с запятой съедает следующую строку, а настоящий nginx просто не запустится.',
    ],
  },
  hints: [
    'Шаг первый — токенизатор: пройдите по символам и получите массив `{ t: \'w\', v }` и знаков.',
    'Разбор блоков — рекурсивная функция: после `{` вызывайте её же, она вернёт управление на `}`.',
    'Модификатор `location` — первое слово заголовка, если оно одно из `=`, `^~`, `~`, `~*`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. serve (S)
// ---------------------------------------------------------------------------

const SERVE_CODE = String.raw`
const SUCCESS = [200, 201, 204, 206, 301, 302, 303, 304, 307, 308];

function serve(conf, files, uri) {
  let current = uri;
  for (let hop = 0; hop <= 10; hop++) {
    const loc = matchLocation(conf.locations, current);
    const dirs = loc ? loc.directives : [];
    const own = dirs.filter((d) => d.name === 'add_header');
    const source = own.length ? own : conf.directives.filter((d) => d.name === 'add_header');
    const headersFor = (status) => {
      const h = {};
      for (const d of source) if (SUCCESS.includes(status) || d.args[2] === 'always') h[d.args[0]] = d.args[1];
      return h;
    };
    const ret = dirs.find((d) => d.name === 'return');
    if (ret) {
      const status = Number(ret.args[0]);
      const h = headersFor(status);
      if (status >= 300 && status < 400 && ret.args[1]) h.Location = ret.args[1];
      return { status, headers: h };
    }
    const pass = dirs.find((d) => d.name === 'proxy_pass');
    if (pass) {
      const m = /^(https?:\/\/[^/]+)(\/.*)?$/.exec(pass.args[0]);
      if (!m) throw new Error('invalid proxy_pass: ' + pass.args[0]);
      const path = m[2] === undefined ? current : m[2] + current.slice(loc.path.length);
      return { status: 200, proxy: m[1] + path, headers: headersFor(200) };
    }
    const tf = dirs.find((d) => d.name === 'try_files');
    const r = tryFiles(files, current, tf ? tf.args : ['$uri', '=404']);
    if (r.file !== undefined) return { status: 200, file: r.file, headers: headersFor(200) };
    if (r.status !== undefined) return { status: r.status, headers: headersFor(r.status) };
    current = r.redirect;
  }
  return { status: 500, headers: {} };
}
`;

export const serveExercise = exercise({
  id: 'nginx-serve',
  title: '🔧 serve: мини-nginx для SPA',
  level: 'S',
  starter: String.raw`
// Соберём из готовых кусков мини-nginx. serve(conf, files, uri) -> { status, headers, file?, proxy? }
//   conf — результат parseNginxConf; files — файлы на диске без начального «/»; uri — адрес запроса ('/assets/app.js', без параметров).
// Алгоритм (один «заход»):
//   1) Найти location через matchLocation(conf.locations, текущий_адрес). Не нашёлся — директив location нет (будут только директивы server).
//   2) Директива return КОД [адрес] в location: ответ { status: КОД, headers }; для кодов 300–399 с адресом в заголовки добавляется Location: адрес.
//   3) Директива proxy_pass схема://хост[:порт][/путь]: ответ { status: 200, proxy: адрес_апстрима + путь, headers }.
//      Если в proxy_pass путь после хоста ЕСТЬ (хотя бы «/»), то адрес запроса так: этот путь + остаток после префикса location
//      (current.slice(loc.path.length)): location /api/ + proxy_pass http://api:3000/ превращает /api/users в http://api:3000/users.
//      Если пути нет (http://api:3000) — адрес запроса передаётся как есть: /api/users → http://api:3000/api/users.
//      Не похоже на адрес — new Error('invalid proxy_pass: ' + значение).
//   4) Иначе try_files: аргументы из location, а если директивы нет (или location не найден) — ['$uri', '=404']. Вызов готовой tryFiles:
//      { file } → { status: 200, file, headers }; { status } → { status, headers }; { redirect } — внутренний переход: ВЕСЬ алгоритм
//      повторяется для нового адреса (с новым location!). Переходов не больше 10, иначе { status: 500, headers: {} }.
// Заголовки (headers) — объект «имя → значение» из директив add_header того location, на котором закончился заход:
//   • Если в location есть хотя бы одна add_header — берутся ТОЛЬКО они, а add_header уровня server игнорируются (nginx их не наследует!).
//     Если в location add_header нет — берутся add_header из server. Формат: add_header ИМЯ ЗНАЧЕНИЕ [always];
//   • add_header добавляется к ответу лишь при кодах 200, 201, 204, 206, 301, 302, 303, 304, 307, 308 — либо при любом коде, если указано always.
// Готовы (из прошлых задач): tryFiles, matchLocation, parseNginxConf.
${TRY_FILES_CODE}${MATCH_LOCATION_CODE}${PARSE_NGINX_CODE}
function serve(conf, files, uri) {
  return { status: 500, headers: {} };
}
`,
  solution: TRY_FILES_CODE + MATCH_LOCATION_CODE + PARSE_NGINX_CODE + SERVE_CODE,
  tests: String.raw`
const FILES = ['index.html', 'favicon.ico', 'assets/app.abc123.js', 'assets/app.abc123.css'];
const CONF = parseNginxConf([
  'server {',
  '  listen 80;',
  '  add_header X-Content-Type-Options "nosniff";',
  '  location = /index.html { add_header Cache-Control "no-cache"; }',
  '  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; try_files $uri =404; }',
  '  location /api/ { proxy_pass http://api:3000/; }',
  '  location /legacy { return 301 /; }',
  '  location / { try_files $uri $uri/ /index.html; }',
  '}',
].join('\n'));
const NOSNIFF = { 'X-Content-Type-Options': 'nosniff' };

it('корень отдаёт index.html с заголовками location = /index.html', () => {
  expect(serve(CONF, FILES, '/')).toEqual({ status: 200, file: 'index.html', headers: { 'Cache-Control': 'no-cache' } });
  expect(serve(CONF, FILES, '/index.html')).toEqual({ status: 200, file: 'index.html', headers: { 'Cache-Control': 'no-cache' } });
});

it('маршрут SPA, которого нет на диске, получает index.html', () => {
  expect(serve(CONF, FILES, '/about')).toEqual({ status: 200, file: 'index.html', headers: { 'Cache-Control': 'no-cache' } });
  expect(serve(CONF, FILES, '/users/42/edit').file).toBe('index.html');
});

it('обычный файл: заголовки server наследуются, если у location своих нет', () => {
  expect(serve(CONF, FILES, '/favicon.ico')).toEqual({ status: 200, file: 'favicon.ico', headers: NOSNIFF });
});

it('хешированные ассеты: свои заголовки вытесняют заголовки server', () => {
  expect(serve(CONF, FILES, '/assets/app.abc123.js')).toEqual({ status: 200, file: 'assets/app.abc123.js', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } });
});

it('несуществующий ассет — 404 без заголовка кэширования (add_header не при ошибках)', () => {
  expect(serve(CONF, FILES, '/assets/missing.js')).toEqual({ status: 404, headers: {} });
});

it('always добавляет заголовок и к ошибкам', () => {
  const conf = parseNginxConf('server { location /a/ { add_header X-A "1" always; add_header X-B "2"; try_files $uri =404; } }');
  expect(serve(conf, [], '/a/x')).toEqual({ status: 404, headers: { 'X-A': '1' } });
  expect(serve(conf, ['a/x'], '/a/x')).toEqual({ status: 200, file: 'a/x', headers: { 'X-A': '1', 'X-B': '2' } });
});

it('proxy_pass со слэшем на конце отрезает префикс location', () => {
  expect(serve(CONF, FILES, '/api/users')).toEqual({ status: 200, proxy: 'http://api:3000/users', headers: NOSNIFF });
  expect(serve(CONF, FILES, '/api/')).toEqual({ status: 200, proxy: 'http://api:3000/', headers: NOSNIFF });
});

it('proxy_pass без пути передаёт адрес как есть; с путём — подставляет его', () => {
  const a = parseNginxConf('server { location /api/ { proxy_pass http://api:3000; } }');
  expect(serve(a, [], '/api/users').proxy).toBe('http://api:3000/api/users');
  const b = parseNginxConf('server { location /api/ { proxy_pass http://api:3000/v1/; } }');
  expect(serve(b, [], '/api/users').proxy).toBe('http://api:3000/v1/users');
  const c = parseNginxConf('server { location /api { proxy_pass https://x.io:8443/v2; } }');
  expect(serve(c, [], '/api/a/b').proxy).toBe('https://x.io:8443/v2/a/b');
});

it('неверный proxy_pass', () => {
  const conf = parseNginxConf('server { location /a { proxy_pass api:3000; } }');
  expect(() => serve(conf, [], '/a')).toThrow('invalid proxy_pass: api:3000');
});

it('/apix не попадает в location /api/', () => {
  expect(serve(CONF, FILES, '/apix').file).toBe('index.html');
});

it('return: редирект получает Location и заголовки server', () => {
  expect(serve(CONF, FILES, '/legacy')).toEqual({ status: 301, headers: { 'X-Content-Type-Options': 'nosniff', Location: '/' } });
  const conf = parseNginxConf('server { location /gone { return 410; } location /ok { return 200 done; } }');
  expect(serve(conf, [], '/gone')).toEqual({ status: 410, headers: {} });
  expect(serve(conf, [], '/ok')).toEqual({ status: 200, headers: {} });
});

it('без try_files работает правило по умолчанию: файл или 404', () => {
  const conf = parseNginxConf('server { location /api/ { proxy_pass http://a:1/; } }');
  expect(serve(conf, ['f.txt'], '/f.txt')).toEqual({ status: 200, file: 'f.txt', headers: {} });
  expect(serve(conf, ['f.txt'], '/g.txt')).toEqual({ status: 404, headers: {} });
  const noLoc = parseNginxConf('server { add_header X "1"; }');
  expect(serve(noLoc, ['f.txt'], '/f.txt')).toEqual({ status: 200, file: 'f.txt', headers: { X: '1' } });
});

it('регулярный location для картинок сильнее префикса /', () => {
  const conf = parseNginxConf('server { location / { try_files $uri =404; } location ~* \\.(png|svg)$ { add_header Cache-Control "max-age=3600"; try_files $uri =404; } }');
  expect(serve(conf, ['logo.SVG'], '/logo.SVG').headers).toEqual({ 'Cache-Control': 'max-age=3600' });
  expect(serve(conf, ['a.txt'], '/a.txt').headers).toEqual({});
});

it('бесконечная цепочка переходов обрывается статусом 500', () => {
  const conf = parseNginxConf('server { location / { try_files $uri /loop; } location /loop { try_files $uri /; } }');
  expect(serve(conf, [], '/x')).toEqual({ status: 500, headers: {} });
});

it('граница цепочки: 10 внутренних переходов ещё можно, 11 — уже 500', () => {
  const rule = (k) => 'location = /p' + k + ' { try_files $uri /p' + (k + 1) + '; }';
  const chain = (last) => parseNginxConf('server { ' + Array.from({ length: last }, (_, k) => rule(k)).join(' ') + ' location = /p' + last + ' { return 418; } }');
  expect(serve(chain(10), [], '/p0')).toEqual({ status: 418, headers: {} });
  expect(serve(chain(11), [], '/p0')).toEqual({ status: 500, headers: {} });
  expect(serve(chain(1), [], '/p0')).toEqual({ status: 418, headers: {} });
});

it('Location добавляется только к кодам 300–399 и только если адрес указан', () => {
  const conf = parseNginxConf('server { location = /a { return 300 /x; } location = /b { return 399 /x; } location = /c { return 400 /x; } location = /d { return 302; } location = /e { return 299 /x; } }');
  expect(serve(conf, [], '/a').headers).toEqual({ Location: '/x' });
  expect(serve(conf, [], '/b').headers).toEqual({ Location: '/x' });
  expect(serve(conf, [], '/c').headers).toEqual({});
  expect(serve(conf, [], '/d').headers).toEqual({});
  expect(serve(conf, [], '/e').headers).toEqual({});
});

it('переход попадает именно в location нового адреса', () => {
  const conf = parseNginxConf('server { location /a { try_files $uri /b; } location /b { return 418; } }');
  expect(serve(conf, [], '/a')).toEqual({ status: 418, headers: {} });
});
`,
  walkthrough: {
    steps: [
      { title: 'Один заход в цикле', text: 'Внутренний переход — это просто повтор того же алгоритма для нового адреса, поэтому весь код захода кладём в цикл `for` с лимитом 10 переходов. На каждом заходе заново ищем `location` для текущего адреса: у `/index.html` он другой, чем у `/about`, и заголовки тоже другие.' },
      { title: 'Заголовки', text: 'Выбираем источник: свои `add_header` у location, а если их нет — `add_header` сервера. Вместе они не складываются: это известная ловушка nginx (добавили `Cache-Control` в location и потеряли заголовки безопасности сервера). И показываем заголовки только при успешных кодах либо с `always`. Статус известен лишь в конце захода, поэтому заголовки собираем функцией от статуса.', code: "const source = own.length ? own : conf.directives.filter((d) => d.name === 'add_header');" },
      { title: 'Что делает location', text: 'По порядку: `return` (код и, для редиректов, `Location`); `proxy_pass` (проксируем: если в адресе апстрима есть путь, подставляем его вместо префикса location, иначе пересылаем адрес как есть); иначе `try_files` с правилом по умолчанию `$uri =404`. Ответ `redirect` не возвращаем, а переходим на новый адрес.' },
    ],
    mistakes: [
      'Искать `location` один раз для исходного адреса: после перехода на `/index.html` нужен location этого адреса, иначе `index.html` получит не те заголовки.',
      'Складывать `add_header` server и location в один набор: nginx этого не делает.',
      'Добавлять `Cache-Control` к ответу 404: ошибка с `max-age=1 год` закэшируется на год. Поэтому в nginx `add_header` без `always` ошибкам не добавляется.',
      'Забыть про остаток адреса в `proxy_pass` с путём: `/api/users` превратится в `/users`, а не в `/api/users`.',
    ],
  },
  hints: [
    'Начните без `return` и `proxy_pass`: только `matchLocation` + `tryFiles` + переход по `redirect`; потом заголовки; потом остальное.',
    'Лимит переходов: счётчик в цикле; когда он вышел, верните `{ status: 500, headers: {} }`.',
    'Для proxy_pass хватит регулярного выражения: хост (`https?://[^/]+`) и необязательный путь.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const spaRouteQuiz = quiz({
  id: 'nginx-spa-route-quiz',
  level: 'M',
  question: 'SPA с клиентским роутером (React Router) раздаёт nginx со строкой `location / { try_files $uri =404; }`. Пользователь открыл `/users/42`, всё работает, нажал F5. Что он увидит?',
  options: [
    { text: '404 от nginx: файла `users/42` на диске нет, а клиентский роутер ещё не загружен — запрос обработал сервер, а не JavaScript.', correct: true, explain: 'Клиентские маршруты существуют только в браузере. При обновлении страницы запрос идёт на сервер. Поэтому в конце try_files ставят /index.html: сервер отдаёт каркас, а роутер уже в браузере показывает нужную страницу.' },
    { text: 'Страницу пользователя: nginx понимает клиентские маршруты.', explain: 'nginx видит только файлы на диске и правила в конфиге.' },
    { text: 'Пустую страницу, потому что nginx отдаст index.html с кодом 204.', explain: 'Такого поведения у этой конфигурации нет: она отдаст 404.' },
    { text: 'Редирект на `/`.', explain: 'Редиректа никто не настраивал.' },
  ],
});

export const locationQuiz = quiz({
  id: 'nginx-location-quiz',
  level: 'M',
  question: 'В конфиге: `location / {…}`, `location ^~ /assets/ {…}`, `location ~* \\.js$ {…}`. Какой блок обработает `/assets/app.js`?',
  options: [
    { text: '`^~ /assets/`: это самый длинный префикс, а модификатор `^~` запрещает проверять регулярные выражения.', correct: true, explain: 'Порядок выбора: точное совпадение, затем самый длинный префикс; если он ^~, выбор закончен; иначе регулярные выражения по порядку записи; иначе тот префикс.' },
    { text: '`~* \\.js$`: регулярные выражения всегда сильнее префиксов.', explain: 'Сильнее обычных префиксов, но не префикса с ^~.' },
    { text: '`/`: он записан первым.', explain: 'Порядок записи важен только для регулярных выражений между собой.' },
    { text: 'Ни один: nginx сообщит о конфликте.', explain: 'Конфликта нет: у правил строгий приоритет.' },
  ],
});

export const cacheQuiz = quiz({
  id: 'nginx-cache-quiz',
  level: 'M',
  question: 'Почему файлам `assets/app.abc123.js` ставят `Cache-Control: public, max-age=31536000, immutable`, а `index.html` — `no-cache`?',
  options: [
    { text: 'Имя ассета содержит хеш содержимого: новая версия получит другое имя, поэтому старое можно хранить год. `index.html` всегда лежит под одним именем и указывает на текущие ассеты — его нужно проверять у сервера каждый раз.', correct: true, explain: 'Если закэшировать index.html надолго, пользователи годами будут получать ссылки на старые ассеты. `no-cache` не значит «не хранить»: браузер хранит копию, но перед использованием спрашивает сервер, не изменилась ли она.' },
    { text: 'Ассеты весят больше, поэтому их кэшируют дольше.', explain: 'Размер не причина; причина — неизменность файла под данным именем.' },
    { text: '`no-cache` запрещает сохранять файл вообще, чтобы пользователь всегда видел свежую версию.', explain: 'Запрещает сохранять `no-store`. `no-cache` разрешает хранить, но требует проверки.' },
    { text: 'Это требование стандарта HTTP.', explain: 'Это рекомендация практики, не стандарт.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба (не прогонялась: на машине автора нет docker)
// ---------------------------------------------------------------------------

export const nginxLab = lab({
  id: 'nginx-spa-lab',
  samplesFromDocs: true,
  title: 'nginx для SPA: маршруты, кэш и сжатие',
  level: 'M',
  goal: 'Собрать образ `nginx:alpine` с игрушечным SPA и проверить `curl`-ом: клиентский маршрут отдаёт `index.html`, несуществующий ассет даёт 404, у ассета и `index.html` разные заголовки кэширования, ответы сжимаются.',
  requires: ['Docker 24+', 'curl'],
  steps: [
    {
      title: 'Файлы сайта',
      text: 'Игрушечный «собранный сайт»: `index.html` и один «ассет» с хешем в имени. Это то, что в реальном проекте приходит из стадии `build` ([урок 04](/learn/26-docker/04-multi-stage)).',
      commands: `
mkdir nginxlab && cd nginxlab
mkdir assets
echo '<!doctype html><title>spa</title><script src="/assets/app.abc123.js"></script>' > index.html
yes 'console.log("hello from the app");' | head -20 > assets/app.abc123.js
ls -R
`,
      expected: 'Печатаются index.html и assets/app.abc123.js.',
    },
    {
      title: 'Конфиг nginx',
      text: 'Файл заменит стандартный `default.conf`. Обратите внимание: в `location /assets/` свой `try_files … =404` (иначе опечатка в имени скрипта вернула бы `index.html` с кодом 200, и браузер пытался бы выполнить HTML как JavaScript).',
      file: {
        path: 'default.conf',
        code: `server {
  listen 80;
  root /usr/share/nginx/html;

  gzip on;
  gzip_types text/css text/javascript application/javascript application/json;

  location = /index.html {
    add_header Cache-Control "no-cache";
  }

  location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
    try_files $uri =404;
  }

  location / {
    try_files $uri $uri/ /index.html;
  }
}
`,
      },
    },
    {
      title: 'Dockerfile и запуск',
      text: 'Кладём сайт и конфиг в образ и запускаем на порту 8080.',
      file: {
        path: 'Dockerfile',
        code: `FROM nginx:alpine
COPY default.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/index.html
COPY assets /usr/share/nginx/html/assets
`,
      },
      commands: `
docker build -t spa-nginx .
docker run -d --rm --name spa -p 8080:80 spa-nginx
sleep 1
curl -s -o /dev/null -w '%{http_code}\\n' localhost:8080/
`,
      expected: 'Последняя команда печатает 200.',
    },
    {
      title: 'Клиентский маршрут и несуществующий ассет',
      text: '`/users/42` — адрес клиентского роутера, файла на диске нет: сервер должен отдать `index.html`. А несуществующий ассет должен дать честные 404.',
      commands: `
curl -s -o /dev/null -w '%{http_code}\\n' localhost:8080/users/42
curl -s -o /dev/null -w '%{http_code}\\n' localhost:8080/assets/missing.js
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд (два числа):',
        rules: [{ re: '^200\\s+404$', fail: 'Ожидалось 200 для /users/42 и 404 для /assets/missing.js. Если оба 404 — проверь последнюю строку try_files в location /; если оба 200 — try_files в /assets/.' }],
        sample: `200
404`,
      },
    },
    {
      title: 'Заголовки кэширования и сжатие',
      text: 'Смотрим только заголовки (`-I`): у ассета — год и `immutable`, у `index.html` — `no-cache`; с `Accept-Encoding: gzip` ответ на ассет приходит сжатым.',
      commands: `
curl -sI localhost:8080/assets/app.abc123.js | grep -i cache-control
curl -sI localhost:8080/index.html | grep -i cache-control
curl -sI -H 'Accept-Encoding: gzip' localhost:8080/assets/app.abc123.js | grep -i content-encoding
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх команд:',
        rules: [
          { re: 'cache-control:\\s*public,\\s*max-age=31536000,\\s*immutable', fail: 'У ассета должен быть Cache-Control: public, max-age=31536000, immutable.' },
          { re: 'cache-control:\\s*no-cache', fail: 'У index.html должен быть Cache-Control: no-cache.' },
          { re: 'content-encoding:\\s*gzip', fail: 'Нет Content-Encoding: gzip. Проверь gzip on и gzip_types (тип файла text/javascript или application/javascript).' },
        ],
        sample: `Cache-Control: public, max-age=31536000, immutable
Cache-Control: no-cache
Content-Encoding: gzip`,
      },
      hints: ['Пустой вывод первой команды — конфиг не подхватился: перезапусти контейнер после правки (`docker stop spa`, затем `docker build` и `docker run` снова).'],
    },
    {
      title: 'Пойми результат',
      text: 'Подумай, что произойдёт при деплое новой версии сайта: появится `app.def456.js`, а `index.html` изменится.',
      check: {
        type: 'question',
        question: 'Почему пользователь, у которого в кэше браузера лежит старая версия, увидит новую, хотя ассеты закэшированы на год?',
        options: [
          { text: 'Он запросит `index.html` (кэш `no-cache` требует проверки), получит новую версию со ссылкой на `app.def456.js` — файл с новым именем, которого в кэше нет.', correct: true, explain: 'Именно ради этого имена ассетов содержат хеш содержимого: долгий кэш безопасен, потому что адрес меняется вместе с файлом.' },
          { text: 'Браузер через год сам сбросит кэш.', explain: 'Нет, пользователи получали бы старый сайт целый год.' },
          { text: 'nginx пришлёт браузеру команду очистить кэш.', explain: 'У HTTP нет такой команды.' },
        ],
      },
    },
  ],
  cleanup: `docker stop spa; docker rmi spa-nginx`,
});
