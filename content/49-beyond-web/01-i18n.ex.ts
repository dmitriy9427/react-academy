import { exercise, quiz } from '../../src/data/types';

export const intlQuiz = quiz({
  id: 'bw-intl-quiz',
  level: 'M',
  question: 'Что верно про форматирование и плюрализацию? (несколько ответов)',
  options: [
    { text: 'Форматирование чисел, дат и валют нужно делать через `Intl` (или `toLocaleString`), а не склеивать строки вручную: разделители, порядок частей и символы валюты зависят от локали', correct: true, explain: '`new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(1234.5)` → «1.234,50 €». Ручная склейка даёт «€1,234.50» везде.' },
    { text: 'В русском языке у существительных три формы после числа (1 файл, 2 файла, 5 файлов), поэтому «один/другое» из английского недостаточно', correct: true, explain: 'По CLDR в русском четыре категории: `one`, `few`, `many`, `other` (последняя — для дробных). В арабском их шесть, в японском одна.' },
    { text: 'Сообщение «{n} файл(ов)» с условным `n === 1 ? "файл" : "файлов"` — надёжный способ перевода', explain: 'Правило встроено в код и верно только для одного языка. Формы должны жить в самом сообщении (ICU `plural`), чтобы переводчик задавал их для своего языка.' },
    { text: 'Дату можно хранить на сервере строкой «01.11.2026» в формате пользователя и отдавать как есть', explain: 'Храните момент времени в UTC (ISO 8601 или timestamp), а формат и часовой пояс применяйте при показе: тогда «01.11» и «11/01» не путаются.' },
  ],
});

export const rtlQuiz = quiz({
  id: 'bw-rtl-quiz',
  level: 'M',
  question: 'Как правильно подготовить вёрстку к языкам с письмом справа налево (арабский, иврит)?',
  options: [
    { text: 'Ставить `dir="rtl"` на корневой элемент по локали и писать стили логическими свойствами (`margin-inline-start`, `padding-inline-end`, `text-align: start`, `inset-inline`)', correct: true, explain: 'Логические свойства сами зеркалятся по направлению письма, а `flex`/`grid` разворачиваются автоматически. Зеркалить нужно направленные иконки (стрелки «назад»), но не логотипы и не часы.' },
    { text: 'Подключать отдельный CSS-файл, где вручную поменяны все `left` на `right`', explain: 'Это работает, но удваивает код и расходится со временем. Логические свойства решают задачу в одном файле.' },
    { text: 'Достаточно перевести тексты — направление браузер определит сам', explain: 'Для блоков направление задаёт атрибут `dir`/`:dir()`; без него разметка останется левосторонней, а смешанный текст (русские слова в арабской фразе) будет выглядеть неправильно.' },
    { text: 'Развернуть всю страницу через `transform: scaleX(-1)`', explain: 'Текст отразится зеркально и станет нечитаемым; трансформация не меняет порядок inline-элементов и ломает выделение и доступность.' },
  ],
});

export const pluralExercise = exercise({
  id: 'bw-ru-plural',
  title: 'Русская плюрализация: one / few / many / other',
  level: 'J',
  starter: `
// ruPlural(n) -> 'one' | 'few' | 'many' | 'other' — категория множественного числа по правилам CLDR для русского.
//   • one:  целое, оканчивается на 1, но не на 11 (1, 21, 101…);
//   • few:  целое, оканчивается на 2–4, но не на 12–14 (2, 3, 4, 22, 103…);
//   • many: остальные целые (0, 5–20, 25, 111, 112…);
//   • other: дробные числа (1.5, 0.2).
//   Знак числа не важен: -1 тоже one.
function ruPlural(n) {
  return 'other';
}
`,
  solution: `
function ruPlural(n) {
  if (!Number.isInteger(n)) return 'other';
  const a = Math.abs(n);
  const d = a % 10;
  const dd = a % 100;
  if (d === 1 && dd !== 11) return 'one';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'few';
  return 'many';
}
`,
  tests: `
it('one: оканчивается на 1, кроме 11', () => {
  expect(ruPlural(1)).toBe('one');
  expect(ruPlural(21)).toBe('one');
  expect(ruPlural(101)).toBe('one');
});

it('few: оканчивается на 2–4, кроме 12–14', () => {
  expect(ruPlural(2)).toBe('few');
  expect(ruPlural(4)).toBe('few');
  expect(ruPlural(23)).toBe('few');
  expect(ruPlural(102)).toBe('few');
});

it('many: ноль, 5–20 и «подростки» 11–14', () => {
  expect(ruPlural(0)).toBe('many');
  expect(ruPlural(5)).toBe('many');
  expect(ruPlural(11)).toBe('many');
  expect(ruPlural(12)).toBe('many');
  expect(ruPlural(14)).toBe('many');
  expect(ruPlural(20)).toBe('many');
  expect(ruPlural(111)).toBe('many');
});

it('дробные — other; знак не важен', () => {
  expect(ruPlural(1.5)).toBe('other');
  expect(ruPlural(0.2)).toBe('other');
  expect(ruPlural(-1)).toBe('one');
  expect(ruPlural(-3)).toBe('few');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не «1 или не 1»', text: 'В английском две формы (1 file / 2 files), и код `n === 1` кажется универсальным. Но русский (и польский, и арабский…) различает больше. Правила записаны в стандарте **CLDR**; `Intl.PluralRules` — их реализация в браузере. Здесь вы пишете то же правило руками, чтобы понять, что за ним стоит.' },
      { title: 'Две последние цифры', text: 'Форма зависит от остатка от деления на 10 и на 100. Остаток 100 нужен из-за «подростков»: 11–14 не следуют правилу последней цифры (11 файлов, а не «11 файл»).', code: `const d = a % 10; const dd = a % 100;` },
      { title: 'Порядок проверок', text: 'Сначала дробные (`other`), потом `one` (на 1, но не 11), потом `few` (на 2–4, но не 12–14), всё прочее — `many`. Если проверять `few` раньше исключения, число 12 ошибочно станет `few`.' },
    ],
    mistakes: [
      'Забыть исключение 11–14: «11 файла» вместо «11 файлов».',
      'Проверять только `n % 10`, без `n % 100`: 111 и 112 ломаются.',
      'Не учесть отрицательные и дробные числа: `-1 % 10` в JS равно `-1`, поэтому нужен `Math.abs`.',
    ],
  },
  hints: [
    'Дробные числа сразу отсекайте: `!Number.isInteger(n)`.',
    'Возьмите `a = Math.abs(n)`, затем `a % 10` и `a % 100`.',
    '`one`: последняя цифра 1 и `a % 100 !== 11`; `few`: цифра 2–4 и `a % 100` не в 12–14.',
  ],
});

export const negotiateExercise = exercise({
  id: 'bw-negotiate-locale',
  title: 'Подбор локали по Accept-Language',
  level: 'M',
  starter: `
// Браузер шлёт заголовок вида "ru-RU,ru;q=0.9,en;q=0.8,*;q=0.1": языки с весами q (по умолчанию 1).
// negotiateLocale(header, supported, fallback) -> строка из supported или fallback
//   • языки пробуются по убыванию q (при равных q — в порядке записи); "*" и q=0 («не подходит») пропускаются;
//   • для каждого языка: 1) точное совпадение без учёта регистра ("ru-RU" → "ru-RU"),
//     2) затем базовый язык ("ru-RU" → "ru"), 3) затем любая поддерживаемая локаль того же языка ("pt" → "pt-BR");
//   • возвращается написание из supported (не из заголовка); если ничего не подошло — fallback.
function negotiateLocale(header, supported, fallback) {
  return fallback;
}
`,
  solution: `
function negotiateLocale(header, supported, fallback) {
  const tags = String(header || '')
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      let q = 1;
      for (const p of params) {
        const m = p.trim().match(/^q=([0-9.]+)$/);
        if (m) q = parseFloat(m[1]);
      }
      return { tag: tag.trim().toLowerCase(), q, index };
    })
    .filter((t) => t.tag && t.tag !== '*' && t.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  const lang = (tag) => tag.split('-')[0];
  const find = (tag) => supported.find((s) => s.toLowerCase() === tag);

  for (const { tag } of tags) {
    const exact = find(tag);
    if (exact) return exact;
    const base = find(lang(tag));
    if (base) return base;
    const same = supported.find((s) => lang(s.toLowerCase()) === lang(tag));
    if (same) return same;
  }
  return fallback;
}
`,
  tests: `
it('точное совпадение и базовый язык', () => {
  expect(negotiateLocale('ru-RU,ru;q=0.9,en;q=0.8', ['en', 'ru'], 'en')).toBe('ru');
  expect(negotiateLocale('de-DE', ['de-DE', 'en'], 'en')).toBe('de-DE');
});

it('учитывает веса q, а не порядок записи', () => {
  expect(negotiateLocale('en-GB;q=0.5,de;q=0.9', ['en', 'de'], 'en')).toBe('de');
});

it('при равных q берётся первый записанный', () => {
  expect(negotiateLocale('fr,de', ['de', 'fr'], 'en')).toBe('fr');
});

it('«pt» подбирает pt-BR; регистр не важен, возвращается написание из supported', () => {
  expect(negotiateLocale('pt', ['pt-BR', 'en'], 'en')).toBe('pt-BR');
  expect(negotiateLocale('EN-us', ['en-US'], 'ru')).toBe('en-US');
});

it('q=0 и "*" пропускаются; нет совпадений — fallback', () => {
  expect(negotiateLocale('de;q=0,*;q=0.5', ['de', 'en'], 'en')).toBe('en');
  expect(negotiateLocale('fr', ['en', 'de'], 'en')).toBe('en');
  expect(negotiateLocale('', ['ru'], 'ru')).toBe('ru');
  expect(negotiateLocale(undefined, ['ru'], 'en')).toBe('en');
});

it('если первый язык не поддерживается, пробуется следующий', () => {
  expect(negotiateLocale('ja,ru;q=0.8', ['ru', 'en'], 'en')).toBe('ru');
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда берётся язык', text: 'Источники локали по убыванию приоритета: явный выбор пользователя (cookie, профиль), сегмент URL (`/ru/`), заголовок `Accept-Language`, значение по умолчанию. Функция реализует третий пункт — «договорённость о содержимом» (content negotiation) из HTTP.' },
      { title: 'Разбор заголовка', text: 'Каждый элемент — `тег;q=вес`. Вес по умолчанию 1. Элементы сортируются по весу (сортировка в JS устойчива, поэтому при равных весах сохраняется порядок записи — но индекс всё равно удобно хранить явно). `q=0` значит «этот язык не хочу».', code: `.sort((a, b) => b.q - a.q || a.index - b.index)` },
      { title: 'Три уровня совпадения', text: 'Пользователь с `ru-RU` спокойно прочтёт `ru`; пользователь с `pt` — `pt-BR`. Поэтому для каждого языка: точное совпадение → базовый язык → любая локаль того же языка. Только затем следующий язык из заголовка.' },
    ],
    mistakes: [
      'Сравнивать регистрозависимо: заголовок может прийти как `en-us`, а в списке `en-US`.',
      'Игнорировать веса и брать первый тег: `en-GB;q=0.5,de;q=0.9` — пользователь предпочитает немецкий.',
      'Подбирать «похожий» язык раньше точного совпадения следующего по весу языка: пользователь с `ru,en;q=0.8` должен получить `ru`, а не `uk`.',
    ],
  },
  hints: [
    'Разбейте строку по запятой, у каждой части отделите параметры по `;` и найдите `q=…`.',
    'Отфильтруйте `*` и `q <= 0`, отсортируйте по `q` убыванием.',
    'Для каждого тега попробуйте: точное совпадение, затем базовый язык, затем любой из supported с тем же языком.',
  ],
});

export const formatterExercise = exercise({
  id: 'bw-create-formatter',
  title: '🔧 createFormatter: мини-ICU MessageFormat',
  level: 'S',
  starter: `
// ICU MessageFormat хранит в одном сообщении и подстановки, и правила форм. Напишите упрощённую версию.
// createFormatter(messages) -> format(locale, key, values)
//   messages = { ru: { key: 'шаблон' }, en: {...} }.
//   Поиск шаблона: messages[locale][key]; нет — messages[язык без региона][key] ("ru-RU" → "ru"); нет — вернуть key.
//   Синтаксис шаблона:
//     • {name} — значение String(values.name); если имени нет в values — оставить "{name}" как есть;
//     • {n, plural, =0 {…} one {…} few {…} many {…} other {…}} — ветка выбирается так: точное "=число", иначе категория
//       new Intl.PluralRules(locale).select(n), иначе "other"; внутри ветки "#" заменяется на n;
//     • {x, select, a {…} b {…} other {…}} — ветка по String(values.x), иначе "other";
//     • ветки могут содержать вложенные {name}, plural и select (скобки вложенные, считаются парами).
//   Пример: '{n, plural, one {# файл} few {# файла} many {# файлов} other {# файла}}' при n=3 → '3 файла'.
function createFormatter(messages) {
  return function format(locale, key, values = {}) {
    return key;
  };
}
`,
  solution: `
function createFormatter(messages) {
  function matching(s, i) {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}') {
        depth--;
        if (depth === 0) return j;
      }
    }
    return -1;
  }

  function render(s, values, locale, hash) {
    let out = '';
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === '#' && hash !== undefined) {
        out += hash;
        i++;
        continue;
      }
      if (ch !== '{') {
        out += ch;
        i++;
        continue;
      }
      const end = matching(s, i);
      if (end === -1) {
        out += s.slice(i);
        break;
      }
      out += argument(s.slice(i + 1, end), values, locale, hash);
      i = end + 1;
    }
    return out;
  }

  function parseOptions(body) {
    const options = {};
    let i = 0;
    while (i < body.length) {
      while (i < body.length && /\\s/.test(body[i])) i++;
      if (i >= body.length) break;
      let j = i;
      while (j < body.length && !/[\\s{]/.test(body[j])) j++;
      const selector = body.slice(i, j);
      while (j < body.length && /\\s/.test(body[j])) j++;
      if (body[j] !== '{') break;
      const close = matching(body, j);
      if (close === -1) break;
      options[selector] = body.slice(j + 1, close);
      i = close + 1;
    }
    return options;
  }

  function argument(inner, values, locale, hash) {
    const c1 = inner.indexOf(',');
    if (c1 === -1) {
      const name = inner.trim();
      return name in values ? String(values[name]) : '{' + name + '}';
    }
    const name = inner.slice(0, c1).trim();
    const rest = inner.slice(c1 + 1);
    const c2 = rest.indexOf(',');
    const type = (c2 === -1 ? rest : rest.slice(0, c2)).trim();
    const options = parseOptions(c2 === -1 ? '' : rest.slice(c2 + 1));
    if (type === 'select') {
      const v = String(values[name]);
      return render(options[v] ?? options.other ?? '', values, locale, hash);
    }
    if (type === 'plural') {
      const n = values[name];
      const branch = options['=' + n] ?? options[new Intl.PluralRules(locale).select(n)] ?? options.other ?? '';
      return render(branch, values, locale, n);
    }
    return String(values[name]);
  }

  return function format(locale, key, values = {}) {
    const lang = locale.split('-')[0];
    const tpl = messages[locale]?.[key] ?? messages[lang]?.[key];
    if (tpl === undefined) return key;
    return render(tpl, values, locale, undefined);
  };
}
`,
  tests: `
const messages = {
  ru: {
    hello: 'Привет, {name}!',
    files: '{n, plural, one {# файл} few {# файла} many {# файлов} other {# файла}}',
    inbox: '{n, plural, =0 {Нет писем} one {# письмо} few {# письма} other {# писем}}',
    added: '{count, plural, one {{user} добавил # фото} other {{user} добавил # фото(-ий)}}',
  },
  en: {
    files: '{n, plural, one {# file} other {# files}}',
    invite: '{gender, select, female {She invited you} male {He invited you} other {They invited you}}',
  },
};
const t = createFormatter(messages);

it('подставляет значения; неизвестное имя остаётся как есть', () => {
  expect(t('ru', 'hello', { name: 'Анна' })).toBe('Привет, Анна!');
  expect(t('ru', 'hello', {})).toBe('Привет, {name}!');
});

it('русский plural выбирает форму по CLDR', () => {
  expect(t('ru', 'files', { n: 1 })).toBe('1 файл');
  expect(t('ru', 'files', { n: 3 })).toBe('3 файла');
  expect(t('ru', 'files', { n: 5 })).toBe('5 файлов');
  expect(t('ru', 'files', { n: 11 })).toBe('11 файлов');
  expect(t('ru', 'files', { n: 21 })).toBe('21 файл');
});

it('точное совпадение =0 важнее категории', () => {
  expect(t('ru', 'inbox', { n: 0 })).toBe('Нет писем');
  expect(t('ru', 'inbox', { n: 2 })).toBe('2 письма');
});

it('английский: две категории', () => {
  expect(t('en', 'files', { n: 1 })).toBe('1 file');
  expect(t('en', 'files', { n: 2 })).toBe('2 files');
});

it('select с запасной веткой other', () => {
  expect(t('en', 'invite', { gender: 'female' })).toBe('She invited you');
  expect(t('en', 'invite', { gender: 'unknown' })).toBe('They invited you');
});

it('вложенные подстановки внутри ветки plural', () => {
  expect(t('ru', 'added', { count: 1, user: 'Олег' })).toBe('Олег добавил 1 фото');
  expect(t('ru', 'added', { count: 4, user: 'Олег' })).toBe('Олег добавил 4 фото(-ий)');
});

it('локаль с регионом падает на язык; нет шаблона — возвращается ключ', () => {
  expect(t('ru-RU', 'hello', { name: 'Ира' })).toBe('Привет, Ира!');
  expect(t('en-GB', 'files', { n: 2 })).toBe('2 files');
  expect(t('ru', 'unknown.key')).toBe('unknown.key');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что решает ICU', text: 'Без ICU приходится писать в коде `n === 1 ? … : …` на каждое слово и язык. **ICU MessageFormat** переносит правила в сам шаблон: код вызывает `t("files", { n })`, а переводчик для каждого языка описывает свои формы. Здесь вы реализуете ядро: подстановки, `plural`, `select`.' },
      { title: 'Парные скобки', text: 'Шаблон вложенный: `{count, plural, one {{user} добавил # фото} …}`. Регулярка тут бессильна — нужен счётчик глубины `{`/`}`. Функция `matching` находит парную закрывающую скобку, остальное — рекурсия: `render` собирает строку, `argument` обрабатывает один блок `{…}`.', code: `if (s[j] === '{') depth++; else if (s[j] === '}') { depth--; if (depth === 0) return j; }` },
      { title: 'Выбор ветки plural', text: 'Сначала точное `=0`/`=1` (его пишут для особых случаев вроде «Нет писем»), потом категория из `Intl.PluralRules(locale)`, потом `other`. Внутри выбранной ветки символ `#` означает «само число» — поэтому в `render` передаётся `hash = n`; во вложенном `select` он остаётся доступным.' },
      { title: 'Запасные варианты', text: 'Ключа нет — возвращаем сам ключ: он виден в интерфейсе и сразу показывает пропущенный перевод. Нет значения — оставляем `{name}`. Локаль `ru-RU` падает на `ru`: словари обычно ведут по языкам, а регион добавляют только при реальных отличиях.' },
    ],
    mistakes: [
      'Искать закрывающую `}` через `indexOf`: на вложенном шаблоне вернётся скобка внутренней ветки.',
      'Выбирать форму через `n === 1`: для русского и арабского это неверно — используйте `Intl.PluralRules`.',
      'Забыть `other`: у языка с редкими категориями (например, `few`) шаблон без `other` оставит пустое место.',
    ],
  },
  hints: [
    'Сначала сделайте `matching(s, i)`: от `{` по глубине скобок до парной `}`.',
    '`render` идёт по строке: обычный символ копирует, `{…}` отдаёт функции `argument`, `#` заменяет на число, если оно задано.',
    'В `argument` разделите внутренность на имя, тип и ветки (первые две запятые); ветки читайте циклом «селектор + {тело}».',
    'Для plural: `options["=" + n] ?? options[new Intl.PluralRules(locale).select(n)] ?? options.other`.',
  ],
});
