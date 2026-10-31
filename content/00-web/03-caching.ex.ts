import { exercise, quiz } from '../../src/data/types';

export const noCache = quiz({
  id: 'no-cache',
  question: 'Чем `Cache-Control: no-cache` отличается от `no-store`?',
  options: [
    {
      text: '`no-cache` разрешает хранить ответ, но требует перепроверять его у сервера перед каждым использованием; `no-store` запрещает хранить вообще',
      correct: true,
      explain: 'Название `no-cache` обманчиво. При ETag перепроверка стоит дёшево: сервер отвечает `304` без тела.',
    },
    { text: 'Это синонимы', explain: 'Нет, и путаница между ними — частая ошибка.' },
    { text: '`no-store` разрешает кэш на CDN, а `no-cache` — нет', explain: 'Для CDN-специфичных правил есть `private` / `public` и `s-maxage`.' },
  ],
});

export const hashedAssets = quiz({
  id: 'hashed-assets',
  question: 'Vite собрал `assets/index-4f9a2c.js`. Какая стратегия кэша правильная для **этого файла** и для **index.html**?',
  options: [
    {
      text: 'JS: `max-age=31536000, immutable`; HTML: `no-cache`',
      correct: true,
      explain: 'Хэш в имени меняется при каждом изменении содержимого, поэтому файл можно кэшировать навсегда. HTML не хэширован и ссылается на актуальные имена — его нужно всегда перепроверять.',
    },
    { text: 'Оба файла: `max-age=3600`', explain: 'Тогда после деплоя пользователи до часа будут получать старый HTML со ссылками на старые (или уже удалённые) бандлы.' },
    { text: 'Оба файла: `no-store`', explain: 'Тогда браузер скачивает весь JS на каждом заходе — это лишний трафик и медленный повторный визит.' },
    { text: 'JS: `no-cache`; HTML: `immutable`', explain: 'Ровно наоборот: после деплоя HTML застрянет навсегда.' },
  ],
});

export const cacheDecision = exercise({
  id: 'cache-decision',
  title: 'Реши, можно ли отдать ответ из кэша',
  level: 'M',
  starter: `
// cacheControl — значение заголовка Cache-Control (строка или пустая строка)
// age — сколько секунд ответ уже лежит в кэше
// Верни одно из:
//   'no-store'                — хранить нельзя вообще
//   'fresh'                   — можно отдать из кэша без запроса
//   'stale-while-revalidate'  — отдать из кэша и параллельно обновить
//   'revalidate'              — сначала спросить сервер (условный запрос)
function cacheDecision(cacheControl, age) {
  // твой код
}
`,
  solution: `
function cacheDecision(cacheControl, age) {
  const directives = {};
  for (const part of cacheControl.toLowerCase().split(',')) {
    const [name, value] = part.trim().split('=');
    if (name) directives[name] = value === undefined ? true : Number(value);
  }

  if (directives['no-store']) return 'no-store';
  if (directives['no-cache']) return 'revalidate';

  const maxAge = directives['max-age'];
  if (typeof maxAge !== 'number') return 'revalidate';
  if (age < maxAge) return 'fresh';

  const swr = directives['stale-while-revalidate'];
  if (typeof swr === 'number' && age < maxAge + swr) return 'stale-while-revalidate';
  return 'revalidate';
}
`,
  tests: `
describe('cacheDecision', () => {
  it('no-store побеждает всё', () => {
    expect(cacheDecision('max-age=600, no-store', 0)).toBe('no-store');
  });
  it('no-cache → перепроверка', () => {
    expect(cacheDecision('no-cache', 0)).toBe('revalidate');
  });
  it('свежий ответ', () => {
    expect(cacheDecision('max-age=60', 59)).toBe('fresh');
  });
  it('ровно на границе уже не свежий', () => {
    expect(cacheDecision('max-age=60', 60)).toBe('revalidate');
  });
  it('stale-while-revalidate', () => {
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 75)).toBe('stale-while-revalidate');
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 95)).toBe('revalidate');
  });
  it('регистр и пробелы не важны', () => {
    expect(cacheDecision('  Public,MAX-AGE=100 ', 5)).toBe('fresh');
  });
  it('без max-age и без заголовка — перепроверка', () => {
    expect(cacheDecision('public', 0)).toBe('revalidate');
    expect(cacheDecision('', 0)).toBe('revalidate');
  });
  it('max-age=0 — всегда перепроверка', () => {
    expect(cacheDecision('max-age=0', 0)).toBe('revalidate');
  });
});
`,
  hints: [
    'Сначала разбери заголовок в объект директив: `split(\',\')`, затем каждую часть — по `=`.',
    'Порядок проверок важен: `no-store` → `no-cache` → `max-age` → `stale-while-revalidate`.',
    'Будь внимателен со строгими и нестрогими сравнениями: при `age === maxAge` ответ уже устарел.',
  ],
});
