import { exercise, quiz } from '../../src/data/types';

export const reactXssQuiz = quiz({
  id: 'sec-react-xss-quiz',
  level: 'M',
  question: 'Какие из этих React-фрагментов уязвимы к XSS, если `userInput` и `profileUrl` приходят от пользователя? (несколько ответов)',
  code: `A. <div>{userInput}</div>
B. <a href={profileUrl}>Профиль</a>
C. <div dangerouslySetInnerHTML={{ __html: userInput }} />
D. <input defaultValue={userInput} />`,
  options: [
    { text: 'A', explain: 'React экранирует текст в `{}` — разметка из `userInput` будет показана как текст, а не выполнена.' },
    { text: 'B', correct: true, explain: 'React не проверяет схему URL: `javascript:alert(document.cookie)` в `href` сработает по клику. Нужно проверять схему (http/https/mailto) или строить URL через `new URL`.' },
    { text: 'C', correct: true, explain: 'Название говорит само за себя: HTML вставляется как есть. Допустимо только после санитизации проверенной библиотекой (DOMPurify) и желательно под CSP.' },
    { text: 'D', explain: 'Значение атрибута экранируется, выйти из него нельзя.' },
  ],
});

export const domXssQuiz = quiz({
  id: 'sec-dom-xss-quiz',
  level: 'M',
  question: 'Страница делает `el.innerHTML = location.hash.slice(1)`. Пользователь открывает ссылку `/#<img src=x onerror=alert(1)>`. Что это за XSS и почему сервер ничего не заметит?',
  options: [
    { text: 'DOM-based: данные после `#` в запрос на сервер не уходят, а опасная вставка происходит в браузере', correct: true, explain: 'Фрагмент URL браузер на сервер не отправляет. Источник (`location.hash`) и приёмник (`innerHTML`) находятся в клиентском коде, поэтому серверные фильтры и WAF бессильны.' },
    { text: 'Stored: payload сохраняется в базе', explain: 'Здесь ничего не сохраняется — вредоносная часть живёт в самой ссылке.' },
    { text: 'Reflected: сервер вернул payload в HTML-ответе', explain: 'Reflected предполагает, что сервер подставил значение в ответ. Тут сервер не видит фрагмент.' },
    { text: 'Это не XSS: `onerror` у картинки сработает только при её загрузке', explain: '`src=x` не загрузится, и `onerror` как раз сработает — это классическая проверка XSS.' },
  ],
});

export const escapeHtml = exercise({
  id: 'sec-escape-html',
  title: 'escapeHtml: экранирование для HTML',
  level: 'J',
  starter: `
// escapeHtml(value) -> строка, безопасная для вставки в текст HTML и в значение атрибута в кавычках.
//   & -> &amp;   < -> &lt;   > -> &gt;   " -> &quot;   ' -> &#39;
//   Любое значение сначала приводится к строке (String(value)); null и undefined -> ''.
//   Экранирование выполняется за один проход: '&' не должен быть заменён повторно.
function escapeHtml(value) {
  return String(value);
}
`,
  solution: `
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}
`,
  tests: `
it('экранирует все пять символов', () => {
  expect(escapeHtml('<b>"Tom" & \\'Jerry\\'</b>')).toBe('&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;');
});

it('не экранирует повторно собственные замены', () => {
  expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  expect(escapeHtml('<')).toBe('&lt;');
});

it('обычный текст не меняется', () => {
  expect(escapeHtml('Привет, мир 123')).toBe('Привет, мир 123');
});

it('приводит к строке', () => {
  expect(escapeHtml(42)).toBe('42');
  expect(escapeHtml(null)).toBe('');
  expect(escapeHtml(undefined)).toBe('');
});

it('payload из XSS-шпаргалки становится текстом', () => {
  const out = escapeHtml('<img src=x onerror="alert(1)">');
  expect(out).not.toContain('<');
  expect(out).not.toContain('"');
  expect(out).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
});

it('значение атрибута не может закрыть кавычку', () => {
  const html = '<input value="' + escapeHtml('x" onfocus="alert(1)') + '">';
  expect(html).toBe('<input value="x&quot; onfocus=&quot;alert(1)">');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'XSS возникает, когда данные пользователя попадают в HTML как **разметка**, а не как **текст**. Экранирование превращает управляющие символы в безопасные сущности: браузер покажет `<`, но не станет открывать тег.' },
      { title: 'Какие символы', text: 'В тексте опасны `<` и `&`; в значении атрибута ещё и кавычки — иначе можно «закрыть» атрибут и дописать свой (`onfocus=...`). Универсальная функция экранирует все пять, поэтому подходит для обоих мест.' },
      { title: 'Один проход', text: 'Заменять символы последовательно (`.replace("<", ...)` затем `.replace("&", ...)`) опасно: порядок даёт двойное экранирование или пропуски. Одна регулярка и таблица замен обрабатывает каждый символ ровно один раз.', code: `value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch])` },
      { title: 'Границы', text: 'Это экранирование **для HTML-контекста**. Для JS-строки, URL, CSS нужны другие правила, а `href` вообще нужно проверять схему. «Один универсальный escape» не существует — именно поэтому лучше использовать шаблонизатор или React, которые знают контекст.' },
    ],
    mistakes: [
      'Экранировать `&` последним: уже созданные `&lt;` превратятся в `&amp;lt;`.',
      'Не экранировать кавычки — ломается защита значений атрибутов.',
      'Экранировать данные при записи в базу, а не при выводе: контекст (HTML, JSON, PDF) становится известен только при выводе.',
      'Считать экранирование HTML достаточным для `href` и `<script>`: там нужны другие правила.',
    ],
  },
  hints: [
    'Таблица `{ "&": "&amp;", ... }` и `replace(/[&<>"\']/g, (ch) => table[ch])`.',
    'Сначала обработайте `null` и `undefined`, потом `String(value)`.',
  ],
});

export const safeUrl = exercise({
  id: 'sec-safe-url',
  title: 'safeUrl: проверка href на javascript:',
  level: 'M',
  starter: `
// safeUrl(url) -> исходный url, если он безопасен для href, иначе '#'.
//   Безопасны: схемы http, https, mailto, tel и относительные ссылки ('/a', 'a/b', '#x', '?q=1', '//host/p').
//   Опасны: javascript:, data:, vbscript:, file: и любая неизвестная схема.
// Браузер перед разбором URL: убирает из него все символы табуляции и перевода строки (\\t \\n \\r) в любом месте и
// отбрасывает ведущие и замыкающие управляющие символы и пробелы (коды 0..32). Схема не зависит от регистра.
// Значение, не являющееся строкой, -> '#'.
function safeUrl(url) {
  return url;
}
`,
  solution: `
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

function safeUrl(url) {
  if (typeof url !== 'string') return '#';
  const cleaned = url
    .replace(/[\\t\\n\\r]/g, '')
    .replace(/^[\\u0000-\\u0020]+|[\\u0000-\\u0020]+$/g, '');
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(cleaned);
  if (!m) return url;
  return SAFE_SCHEMES.has(m[1].toLowerCase()) ? url : '#';
}
`,
  tests: `
it('http, https, mailto, tel проходят без изменений', () => {
  expect(safeUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
  expect(safeUrl('http://example.com')).toBe('http://example.com');
  expect(safeUrl('mailto:me@example.com')).toBe('mailto:me@example.com');
  expect(safeUrl('tel:+123456')).toBe('tel:+123456');
});

it('относительные ссылки проходят', () => {
  for (const u of ['/docs', 'docs/a', '#top', '?q=1', '//cdn.example.com/x.js', 'a/b:c']) {
    expect(safeUrl(u)).toBe(u);
  }
});

it('javascript: отвергается', () => {
  expect(safeUrl('javascript:alert(1)')).toBe('#');
});

it('регистр и ведущие пробелы не обманывают', () => {
  expect(safeUrl('JaVaScRiPt:alert(1)')).toBe('#');
  expect(safeUrl('  javascript:alert(1)')).toBe('#');
  expect(safeUrl('\\u0001javascript:alert(1)')).toBe('#');
});

it('табуляция и перенос внутри схемы убираются браузером', () => {
  expect(safeUrl('java\\tscript:alert(1)')).toBe('#');
  expect(safeUrl('jav\\nascript:alert(1)')).toBe('#');
  expect(safeUrl('java\\r\\nscript:alert(1)')).toBe('#');
});

it('data:, vbscript:, file: и неизвестные схемы отвергаются', () => {
  expect(safeUrl('data:text/html,<script>alert(1)</script>')).toBe('#');
  expect(safeUrl('vbscript:msgbox(1)')).toBe('#');
  expect(safeUrl('file:///etc/passwd')).toBe('#');
  expect(safeUrl('ftp://example.com')).toBe('#');
});

it('не строка -> #', () => {
  expect(safeUrl(null)).toBe('#');
  expect(safeUrl(undefined)).toBe('#');
  expect(safeUrl(123)).toBe('#');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'React экранирует текст, но не смотрит на содержимое `href` и `src`. Ссылка `javascript:...` выполнится по клику, поэтому всё, что приходит от пользователя (поле «сайт» в профиле, `?next=`), нужно проверять.' },
      { title: 'Белый список, а не чёрный', text: 'Разрешаем известные схемы (`http`, `https`, `mailto`, `tel`) и всё относительное. Чёрный список (`javascript:`) всегда неполон: есть `data:`, `vbscript:` и то, что придумают позже.' },
      { title: 'Нормализуем как браузер', text: 'Браузер выбрасывает из URL табуляцию и переносы строк, обрезает ведущие управляющие символы. Значит, `java\\nscript:` для него — всё тот же `javascript:`. Проверять нужно **то, что увидит браузер**, а не исходную строку.', code: `url.replace(/[\\t\\n\\r]/g, '').replace(/^[\\u0000-\\u0020]+|[\\u0000-\\u0020]+$/g, '')` },
      { title: 'Определяем схему', text: 'Схема — это буквы/цифры/`+.-` до первого двоеточия. Если такого префикса нет (`/docs`, `a/b:c`, `?q=`), ссылка относительная и безопасна. Иначе сверяем схему в нижнем регистре с белым списком.' },
    ],
    mistakes: [
      'Проверять `url.startsWith("javascript:")` без нормализации регистра и пробелов.',
      'Использовать чёрный список схем.',
      'Вернуть очищенную строку вместо исходной: безопасная ссылка не должна меняться.',
      'Считать относительной любую строку с двоеточием: `a/b:c` — путь, а `x:y` — схема `x`.',
    ],
  },
  hints: [
    'Сначала нормализация: уберите `\\t\\n\\r` везде и коды 0..32 по краям.',
    'Схема: `/^([a-zA-Z][a-zA-Z0-9+.-]*):/`. Если не совпало — ссылка относительная.',
    '`new Set([...]).has(scheme.toLowerCase())`.',
  ],
});

export const sanitizeHtml = exercise({
  id: 'sec-sanitize-html',
  title: '🔧 Санитайзер HTML по белому списку',
  level: 'S',
  starter: `
// Даны помощники. Не используйте DOMParser/innerHTML — в воркере их нет; разбирайте строку сами.
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
function safeHref(url) {
  const cleaned = url.replace(/[\\t\\n\\r]/g, '').replace(/^[\\u0000-\\u0020]+|[\\u0000-\\u0020]+$/g, '');
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(cleaned);
  return !m || ['http', 'https', 'mailto'].includes(m[1].toLowerCase());
}

// sanitize(html) -> безопасный HTML.
//   Разрешены теги: p, b, i, em, strong, ul, ol, li, code, br, a. Имена тегов приводятся к нижнему регистру.
//   Атрибуты у всех тегов удаляются, кроме href у <a>: он остаётся, только если safeHref(значение) === true
//   (значение выводится через escAttr в двойных кавычках; href в одинарных кавычках и без кавычек тоже читается).
//   Неразрешённый тег удаляется, а его содержимое остаётся. <script> и <style> удаляются ВМЕСТЕ с содержимым.
//   Комментарии <!-- --> удаляются. Текст экранируется через escText. '<', не образующий тег, — просто текст.
//   Структура чинится: закрывающий тег без пары пропускается; закрывающий тег закрывает и вложенные открытые;
//   в конце закрываются все незакрытые теги. <br> и </br> — особый случай: <br> всегда без закрытия, </br> игнорируется.
function sanitize(html) {
  return html;
}
`,
  solution: `
const escText = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s) => escText(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
function safeHref(url) {
  const cleaned = url.replace(/[\\t\\n\\r]/g, '').replace(/^[\\u0000-\\u0020]+|[\\u0000-\\u0020]+$/g, '');
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(cleaned);
  return !m || ['http', 'https', 'mailto'].includes(m[1].toLowerCase());
}

const ALLOWED = new Set(['p', 'b', 'i', 'em', 'strong', 'ul', 'ol', 'li', 'code', 'br', 'a']);

function readHref(attrs) {
  const re = /([^\\s=\\/"']+)(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(attrs))) {
    if (m[1].toLowerCase() === 'href') return m[2] ?? m[3] ?? m[4] ?? '';
  }
  return null;
}

function sanitize(html) {
  const re = /<!--[\\s\\S]*?-->|<(\\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  const stack = [];
  let out = '';
  let last = 0;
  let skip = null;
  let m;
  while ((m = re.exec(html))) {
    if (skip === null) out += escText(html.slice(last, m.index));
    last = re.lastIndex;
    if (m[0].startsWith('<!--')) continue;
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    if (skip !== null) {
      if (closing && name === skip) skip = null;
      continue;
    }
    if (name === 'script' || name === 'style') {
      if (!closing) skip = name;
      continue;
    }
    if (!ALLOWED.has(name)) continue;
    if (closing) {
      const i = stack.lastIndexOf(name);
      if (i === -1) continue;
      while (stack.length > i) out += '</' + stack.pop() + '>';
      continue;
    }
    if (name === 'br') {
      out += '<br>';
    } else if (name === 'a') {
      const href = readHref(m[3]);
      out += href !== null && safeHref(href) ? '<a href="' + escAttr(href) + '">' : '<a>';
      stack.push('a');
    } else {
      out += '<' + name + '>';
      stack.push(name);
    }
  }
  if (skip === null) out += escText(html.slice(last));
  while (stack.length) out += '</' + stack.pop() + '>';
  return out;
}
`,
  tests: `
it('разрешённая разметка сохраняется', () => {
  expect(sanitize('<p>Hi <b>there</b> and <em>you</em></p>')).toBe('<p>Hi <b>there</b> and <em>you</em></p>');
  expect(sanitize('<ul><li>a</li><li>b</li></ul>')).toBe('<ul><li>a</li><li>b</li></ul>');
});

it('текст экранируется', () => {
  expect(sanitize('a < b & c > d')).toBe('a &lt; b &amp; c &gt; d');
});

it('script и style удаляются вместе с содержимым', () => {
  expect(sanitize('x<script>alert(1)</script>y')).toBe('xy');
  expect(sanitize('x<STYLE>body{display:none}</STYLE>y')).toBe('xy');
  expect(sanitize('x<script>alert(1)')).toBe('x');
});

it('неразрешённые теги снимаются, текст остаётся', () => {
  expect(sanitize('<div><span>text</span></div>')).toBe('text');
  expect(sanitize('<img src=x onerror=alert(1)>ok')).toBe('ok');
  expect(sanitize('<iframe src="//evil"></iframe>safe')).toBe('safe');
});

it('атрибуты удаляются', () => {
  expect(sanitize('<b onclick="evil()" style="color:red">x</b>')).toBe('<b>x</b>');
  expect(sanitize('<p class="a" id=b>x</p>')).toBe('<p>x</p>');
});

it('имена тегов в любом регистре', () => {
  expect(sanitize('<B>x</B>')).toBe('<b>x</b>');
});

it('безопасные ссылки сохраняются, & в href экранируется, лишние атрибуты уходят', () => {
  expect(sanitize('<a href="https://ex.com/?a=1&b=2" target="_blank" onclick="x()">go</a>')).toBe(
    '<a href="https://ex.com/?a=1&amp;b=2">go</a>',
  );
  expect(sanitize("<a href='/docs'>d</a>")).toBe('<a href="/docs">d</a>');
  expect(sanitize('<a href=/docs>d</a>')).toBe('<a href="/docs">d</a>');
  expect(sanitize('<a href="mailto:a@b.c">m</a>')).toBe('<a href="mailto:a@b.c">m</a>');
});

it('опасные href отбрасываются, ссылка остаётся без адреса', () => {
  expect(sanitize('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>');
  expect(sanitize('<a href=" JaVa\\tScript:alert(1)">x</a>')).toBe('<a>x</a>');
  expect(sanitize('<a href="data:text/html,hi">x</a>')).toBe('<a>x</a>');
});

it('сущности в href не обходят проверку: & экранируется, адрес остаётся относительным', () => {
  expect(sanitize('<a href="&#106;avascript:alert(1)">x</a>')).toBe('<a href="&amp;#106;avascript:alert(1)">x</a>');
});

it('атрибут, похожий на href, не принимается за настоящий', () => {
  expect(sanitize('<a title="href=javascript:alert(1)">x</a>')).toBe('<a>x</a>');
  expect(sanitize('<a data-href="javascript:1" href="/ok">x</a>')).toBe('<a href="/ok">x</a>');
});

it('> внутри значения атрибута не завершает тег', () => {
  expect(sanitize('<a title="a>b" href="/x">l</a>')).toBe('<a href="/x">l</a>');
});

it('комментарии удаляются', () => {
  expect(sanitize('a<!-- <script>alert(1)</script> -->b')).toBe('ab');
});

it('br без закрытия, </br> игнорируется', () => {
  expect(sanitize('a<br/>b<br>c</br>d')).toBe('a<br>b<br>cd');
});

it('структура чинится', () => {
  expect(sanitize('<b><i>x</b>')).toBe('<b><i>x</i></b>');
  expect(sanitize('<p>one')).toBe('<p>one</p>');
  expect(sanitize('</b>x')).toBe('x');
  expect(sanitize('<ul><li>a<li>b</ul>')).toBe('<ul><li>a<li>b</li></li></ul>');
});

it('незавершённый тег — текст', () => {
  expect(sanitize('a <b')).toBe('a &lt;b');
});

it('результат не содержит опасных конструкций', () => {
  const dirty = '<script>1</script><img src=x onerror=alert(1)><a href="javascript:1" onmouseover="2">t</a><svg onload=alert(1)>';
  const clean = sanitize(dirty);
  expect(clean).not.toMatch(/script|onerror|onmouseover|onload|javascript|<img|<svg/i);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Иногда HTML от пользователя нужен (комментарии с форматированием, письма, Markdown). Экранировать его нельзя — форматирование пропадёт. Тогда **санитайзер** пропускает только заведомо безопасное подмножество. Это модель того, что делает DOMPurify; в продакшене пишут не свой, а берут проверенный.' },
      { title: 'Белый список', text: 'Разрешаем небольшой набор тегов и один атрибут (`href` у `a`). Всё остальное удаляем. Белый список надёжнее чёрного: новый опасный тег или атрибут (`onpointerenter`, `<svg onload>`) автоматически не пройдёт.' },
      { title: 'Токенизация', text: 'Одна регулярка находит комментарии и теги; текст между ними экранируется. Значения атрибутов в кавычках могут содержать `>`, поэтому шаблон тега учитывает строки в кавычках.', code: `/<!--[\\s\\S]*?-->|<(\\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g` },
      { title: 'script, style и стек', text: 'Для `script`/`style` включаем режим «пропускать всё до закрывающего тега». Открытые теги кладём в стек: закрывающий тег закрывает и вложенные, а в конце закрываем незакрытые. Так выход всегда сбалансирован и не «ломает» страницу вокруг.' },
      { title: 'Ссылки', text: 'Атрибуты разбираем отдельной регуляркой, чтобы `title="href=..."` не принять за настоящий `href`. Адрес проверяем `safeHref` и выводим через `escAttr`: экранированный `&` нейтрализует трюк с `&#106;avascript:` — браузер увидит текст `&#106;...`, а не букву `j`.' },
    ],
    mistakes: [
      'Чистить HTML регулярками «убрать `<script>`»: `<ScRiPt>`, `<svg onload>`, `<img onerror>` проходят мимо.',
      'Использовать чёрный список тегов и атрибутов.',
      'Искать `href` подстрокой в строке атрибутов: `data-href` или значение другого атрибута обманут проверку.',
      'Не экранировать значение `href`: кавычка в нём закрывает атрибут.',
      'Санитизировать один раз при сохранении, а затем менять разметку (например, после парсинга Markdown): санитизировать нужно последним шагом перед вставкой.',
    ],
  },
  hints: [
    'Идите по совпадениям регулярки: текст до совпадения экранируйте, затем решайте, что делать с тегом.',
    'Переменная `skip` хранит имя тега (`script`/`style`), пока вы выбрасываете всё до его закрытия.',
    'Для закрывающего тега: `stack.lastIndexOf(name)`; если `-1` — пропустите, иначе закройте всё до этого индекса.',
    'Атрибуты разбирайте циклом `exec` по `([^\\s=\\/"\']+)(?:\\s*=\\s*("..."|\'...\'|bare))?`.',
  ],
});
