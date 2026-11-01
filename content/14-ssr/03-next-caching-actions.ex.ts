import { exercise, quiz } from '../../src/data/types';

export const dataCache = exercise({
  id: 'next-data-cache',
  title: '🔧 Свой мини-Data Cache: теги, revalidate, дедупликация',
  level: 'S',
  starter: `
// createCache({ now }) — кэш данных в духе Next.js. now() возвращает текущее время в мс (в тестах — подменяется).
//
// cache.get(key, loader, { tags = [], revalidate = false }) → Promise<значение>
//   revalidate: false — запись живёт, пока её не сбросят тегом;
//   revalidate: N (секунд) — если с момента записи прошло БОЛЬШЕ N секунд, запись устарела:
//     вернуть старое значение сразу, а в фоне вызвать loader и обновить запись (stale-while-revalidate);
//     пока идёт фоновая загрузка, второй раз loader не вызывать; ошибка фоновой загрузки глушится,
//     старое значение остаётся;
//   revalidate: 0 — no-store: не читать и не писать кэш, вызывать loader каждый раз.
//   Записи нет → вызвать loader, сохранить результат (время записи — now() на момент окончания загрузки).
//   Параллельные get с одним ключом, пока идёт загрузка, получают тот же промис (loader — один раз).
//   loader бросил → ошибка уходит вызывающему, в кэш ничего не пишется, следующий get пробует снова.
//
// cache.revalidateTag(tag) — удалить все записи с этим тегом; вернуть, сколько удалено.
function createCache({ now = () => Date.now() } = {}) {
  const entries = new Map();
  return {
    async get(key, loader, options = {}) {
      if (entries.has(key)) return entries.get(key);
      const value = await loader();
      entries.set(key, value);
      return value;
    },
    revalidateTag(tag) {
      return 0;
    },
  };
}
`,
  solution: `
function createCache({ now = () => Date.now() } = {}) {
  const entries = new Map(); // key → { value, tags, at }
  const inflight = new Map(); // key → промис загрузки

  function load(key, loader, tags) {
    if (inflight.has(key)) return inflight.get(key);
    const p = Promise.resolve()
      .then(loader)
      .then(
        (value) => {
          inflight.delete(key);
          entries.set(key, { value, tags, at: now() });
          return value;
        },
        (err) => {
          inflight.delete(key);
          throw err;
        },
      );
    inflight.set(key, p);
    return p;
  }

  return {
    get(key, loader, { tags = [], revalidate = false } = {}) {
      if (revalidate === 0) return Promise.resolve().then(loader);
      const entry = entries.get(key);
      if (!entry) return load(key, loader, tags);
      if (revalidate !== false && now() - entry.at > revalidate * 1000) {
        load(key, loader, tags).catch(() => {});
      }
      return Promise.resolve(entry.value);
    },
    revalidateTag(tag) {
      let removed = 0;
      for (const [key, entry] of entries) {
        if (entry.tags.includes(tag)) {
          entries.delete(key);
          removed++;
        }
      }
      return removed;
    },
  };
}
`,
  tests: `
const clock = () => {
  let t = 0;
  return { now: () => t, tick: (sec) => { t += sec * 1000; } };
};
const counter = (values) => {
  let calls = 0;
  const loader = async () => values[Math.min(calls++, values.length - 1)];
  return { loader, calls: () => calls };
};
const flush = () => new Promise((r) => setTimeout(r, 0));

it('без revalidate: второй get берёт значение из кэша', async () => {
  const cache = createCache();
  const l = counter(['v1', 'v2']);
  expect(await cache.get('posts', l.loader)).toBe('v1');
  expect(await cache.get('posts', l.loader)).toBe('v1');
  expect(l.calls()).toBe(1);
});

it('параллельные get с одним ключом вызывают loader один раз', async () => {
  const cache = createCache();
  const l = counter(['v1']);
  const [a, b, c] = await Promise.all([
    cache.get('k', l.loader),
    cache.get('k', l.loader),
    cache.get('k', l.loader),
  ]);
  expect([a, b, c]).toEqual(['v1', 'v1', 'v1']);
  expect(l.calls()).toBe(1);
});

it('revalidateTag удаляет только записи с тегом и возвращает их число', async () => {
  const cache = createCache();
  const posts = counter(['p1', 'p2']);
  const user = counter(['u1', 'u2']);
  await cache.get('posts:1', posts.loader, { tags: ['posts'] });
  await cache.get('user', user.loader, { tags: ['user'] });
  expect(cache.revalidateTag('posts')).toBe(1);
  expect(cache.revalidateTag('nothing')).toBe(0);
  expect(await cache.get('posts:1', posts.loader, { tags: ['posts'] })).toBe('p2');
  expect(await cache.get('user', user.loader, { tags: ['user'] })).toBe('u1');
});

it('revalidate: N — свежая запись не перезагружается', async () => {
  const c = clock();
  const cache = createCache({ now: c.now });
  const l = counter(['v1', 'v2']);
  await cache.get('k', l.loader, { revalidate: 60 });
  c.tick(60);
  expect(await cache.get('k', l.loader, { revalidate: 60 })).toBe('v1');
  expect(l.calls()).toBe(1);
});

it('revalidate: N — устаревшая запись: старое значение сразу, новое — после фоновой загрузки', async () => {
  const c = clock();
  const cache = createCache({ now: c.now });
  const l = counter(['v1', 'v2']);
  await cache.get('k', l.loader, { revalidate: 60 });
  c.tick(61);
  expect(await cache.get('k', l.loader, { revalidate: 60 })).toBe('v1');
  expect(await cache.get('k', l.loader, { revalidate: 60 })).toBe('v1');
  await flush();
  expect(l.calls()).toBe(2);
  expect(await cache.get('k', l.loader, { revalidate: 60 })).toBe('v2');
});

it('ошибка фоновой загрузки не портит запись', async () => {
  const c = clock();
  const cache = createCache({ now: c.now });
  await cache.get('k', async () => 'v1', { revalidate: 10 });
  c.tick(11);
  expect(await cache.get('k', async () => { throw new Error('db down'); }, { revalidate: 10 })).toBe('v1');
  await flush();
  expect(await cache.get('k', async () => 'v2', { revalidate: 10 })).toBe('v1');
});

it('revalidate: 0 — no-store, loader каждый раз', async () => {
  const cache = createCache();
  const l = counter(['v1', 'v2', 'v3']);
  expect(await cache.get('k', l.loader, { revalidate: 0 })).toBe('v1');
  expect(await cache.get('k', l.loader, { revalidate: 0 })).toBe('v2');
  expect(l.calls()).toBe(2);
});

it('ошибка loader уходит вызывающему и не кэшируется', async () => {
  const cache = createCache();
  await expect(cache.get('k', async () => { throw new Error('boom'); })).rejects.toThrow('boom');
  expect(await cache.get('k', async () => 'ok')).toBe('ok');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две структуры',
        text: 'Готовые записи `entries` (значение, теги, время записи) и текущие загрузки `inflight`. Без второй карты параллельные запросы за одним ключом запустят loader несколько раз: запись появится только после `await`.',
        code: `const entries = new Map(); // key → { value, tags, at }
const inflight = new Map(); // key → промис загрузки`,
      },
      {
        title: 'Загрузка с дедупликацией',
        text: 'Промис кладём в `inflight` **синхронно**, до первого `await`. `Promise.resolve().then(loader)` превращает и синхронный `throw` в отклонение. При ошибке убираем промис и ничего не пишем — следующий `get` попробует снова.',
        code: `function load(key, loader, tags) {
  if (inflight.has(key)) return inflight.get(key);
  const p = Promise.resolve().then(loader).then(
    (value) => { inflight.delete(key); entries.set(key, { value, tags, at: now() }); return value; },
    (err) => { inflight.delete(key); throw err; },
  );
  inflight.set(key, p);
  return p;
}`,
      },
      {
        title: 'Stale-while-revalidate',
        text: 'Устаревшая запись не блокирует ответ: пользователь сразу получает старое значение, а фоновая загрузка обновит запись для следующих. Так работает ISR и `revalidate: N` в Next.js. `.catch(() => {})` обязателен: иначе упавшая фоновая загрузка даст unhandled rejection.',
        code: `if (revalidate !== false && now() - entry.at > revalidate * 1000) {
  load(key, loader, tags).catch(() => {});
}
return Promise.resolve(entry.value);`,
      },
      {
        title: 'Теги',
        text: 'Тег связывает записи с сущностью, а не с URL. Одна мутация «пост изменился» сбрасывает и список, и страницу поста, и виджет «последние посты». Удалять во время обхода `Map` безопасно: итератор учитывает удаление.',
        code: `for (const [key, entry] of entries) {
  if (entry.tags.includes(tag)) { entries.delete(key); removed++; }
}`,
      },
    ],
    mistakes: [
      'Сохранять в `inflight` промис после `await` — дедупликация пропадает, параллельные вызовы опять идут в БД.',
      'Кэшировать отклонённый промис — одна сетевая ошибка «залипает» до ревалидации.',
      'На устаревшей записи ждать новую загрузку — это уже не stale-while-revalidate, а обычный промах с задержкой.',
      'Забыть `catch` у фоновой загрузки — unhandled rejection, а в Node это может уронить процесс.',
    ],
  },
  hints: [
    'Нужна вторая Map для промисов, которые ещё грузятся.',
    'Устарело — запусти загрузку без await и верни entry.value.',
    'revalidate: 0 — сразу return loader(), кэш не трогать.',
  ],
});

export const actionAuth = exercise({
  id: 'next-action-auth',
  title: 'Server Action, который удаляет чужие посты',
  kind: 'bug',
  level: 'S',
  starter: `
// createActions({ db, getSession, revalidateTag }) — фабрика Server Actions (в Next.js это файл с 'use server').
//   db.findPost(id) → Promise<{ id, authorId } | null>,  db.deletePost(id) → Promise
//   getSession() → Promise<{ userId, role } | null>  — читает httpOnly-cookie, подделать нельзя
//
// deletePost(formData) должен:
//   1) нет сессии → throw new Error('Unauthorized');
//   2) id не строка из цифр → { ok: false, error: 'invalid' } (в БД не ходить);
//   3) поста нет → { ok: false, error: 'not-found' };
//   4) удалять может автор поста или пользователь с role 'admin', иначе throw new Error('Forbidden');
//   5) после удаления revalidateTag('posts') и { ok: true }.
// Сейчас «защита» есть, но её легко обойти. Найди и исправь.
function createActions({ db, getSession, revalidateTag }) {
  return {
    async deletePost(formData) {
      const id = formData.get('id');
      const userId = formData.get('userId'); // скрытое поле формы
      const post = await db.findPost(id);
      if (post.authorId !== userId) throw new Error('Forbidden');
      await db.deletePost(id);
      revalidateTag('posts');
      return { ok: true };
    },
  };
}
`,
  solution: `
function createActions({ db, getSession, revalidateTag }) {
  return {
    async deletePost(formData) {
      const session = await getSession();
      if (!session) throw new Error('Unauthorized');

      const id = formData.get('id');
      if (typeof id !== 'string' || !/^\\d+$/.test(id)) return { ok: false, error: 'invalid' };

      const post = await db.findPost(id);
      if (!post) return { ok: false, error: 'not-found' };
      if (post.authorId !== session.userId && session.role !== 'admin') throw new Error('Forbidden');

      await db.deletePost(id);
      revalidateTag('posts');
      return { ok: true };
    },
  };
}
`,
  tests: `
const setup = (session) => {
  const posts = new Map([['1', { id: '1', authorId: 'alice' }]]);
  const log = [];
  const actions = createActions({
    db: {
      findPost: async (id) => { log.push('find:' + id); return posts.get(id) ?? null; },
      deletePost: async (id) => { log.push('delete:' + id); posts.delete(id); },
    },
    getSession: async () => session,
    revalidateTag: (tag) => log.push('revalidate:' + tag),
  });
  return { actions, posts, log };
};
const form = (fields) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
};

it('автор удаляет свой пост и сбрасывает тег posts', async () => {
  const { actions, posts, log } = setup({ userId: 'alice', role: 'user' });
  expect(await actions.deletePost(form({ id: '1' }))).toEqual({ ok: true });
  expect(posts.has('1')).toBe(false);
  expect(log).toContain('revalidate:posts');
});

it('чужой userId в форме не помогает: решает сессия', async () => {
  const { actions, posts, log } = setup({ userId: 'mallory', role: 'user' });
  await expect(actions.deletePost(form({ id: '1', userId: 'alice' }))).rejects.toThrow('Forbidden');
  expect(posts.has('1')).toBe(true);
  expect(log).not.toContain('revalidate:posts');
});

it('без сессии — Unauthorized, в БД не ходим', async () => {
  const { actions, posts, log } = setup(null);
  await expect(actions.deletePost(form({ id: '1', userId: 'alice' }))).rejects.toThrow('Unauthorized');
  expect(posts.has('1')).toBe(true);
  expect(log).toEqual([]);
});

it('админ может удалить чужой пост', async () => {
  const { actions, posts } = setup({ userId: 'root', role: 'admin' });
  expect(await actions.deletePost(form({ id: '1' }))).toEqual({ ok: true });
  expect(posts.has('1')).toBe(false);
});

it('несуществующий пост — not-found, а не TypeError', async () => {
  const { actions } = setup({ userId: 'alice', role: 'user' });
  expect(await actions.deletePost(form({ id: '42' }))).toEqual({ ok: false, error: 'not-found' });
});

it('мусор вместо id — invalid, БД не трогаем', async () => {
  const { actions, log } = setup({ userId: 'alice', role: 'user' });
  expect(await actions.deletePost(form({ id: '1 OR 1=1' }))).toEqual({ ok: false, error: 'invalid' });
  expect(await actions.deletePost(form({}))).toEqual({ ok: false, error: 'invalid' });
  expect(log).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Action — это публичный эндпоинт',
        text: 'Next.js даёт каждому Server Action ID и принимает его через `POST` с заголовком `Next-Action`. Вызвать его можно из `curl` с любыми аргументами, без вашей формы. Поэтому всё, что пришло в `formData`, — ввод злоумышленника, включая «скрытое» поле `userId`.',
      },
      {
        title: 'Кто вызывает — только из сессии',
        text: 'Личность берём из того, что клиент подделать не может: httpOnly-cookie, проверенной на сервере. Проверка идёт первой, до любых обращений к БД.',
        code: `const session = await getSession();
if (!session) throw new Error('Unauthorized');`,
      },
      {
        title: 'Валидация ввода',
        text: '`formData.get` вернёт `null`, строку или `File`. Тип проверяем явно, в реальном проекте — схемой (zod из модуля 11). Ожидаемые ошибки пользователя возвращаем значением: форма покажет их через `useActionState`.',
        code: `const id = formData.get('id');
if (typeof id !== 'string' || !/^\\d+$/.test(id)) return { ok: false, error: 'invalid' };`,
      },
      {
        title: 'Авторизация по данным из БД',
        text: 'Владельца сверяем с записью из базы, а не с тем, что прислал клиент. Сначала `null`-проверка: в исходном коде `post.authorId` падал с `TypeError` на несуществующем id.',
        code: `const post = await db.findPost(id);
if (!post) return { ok: false, error: 'not-found' };
if (post.authorId !== session.userId && session.role !== 'admin') throw new Error('Forbidden');`,
      },
      {
        title: 'Ревалидация — только после успеха',
        text: '`revalidateTag` вызываем после реальной записи. Иначе неудачная попытка зря сбросит кэш, а частые неудачные вызовы превратятся в DoS на базу.',
      },
    ],
    mistakes: [
      'Проверять права только в UI (кнопка «Удалить» видна автору) — action всё равно доступен любому.',
      'Брать userId, роль или цену из формы — их подменяют в DevTools за секунду.',
      'Проверять авторизацию в middleware/proxy и считать, что action защищён: action можно вызвать с любой страницы.',
      'Бросать исключения на ошибки валидации — пользователь увидит error boundary вместо подсказки у поля.',
    ],
  },
  hints: [
    'Откуда берётся userId? Может ли клиент его подменить?',
    'Сессия — до обращения к БД. findPost может вернуть null.',
    'Права: автор ИЛИ admin; сравнивай с post.authorId из БД.',
  ],
});

export const layersQuiz = quiz({
  id: 'next-layers-quiz',
  level: 'M',
  question: 'Какие утверждения о слоях кэша Next.js верны?',
  options: [
    {
      text: 'Request Memoization живёт один серверный рендер: три компонента с одинаковым GET-fetch дадут один запрос',
      correct: true,
      explain: 'Мемоизация — на время одного рендера дерева. Между запросами пользователей она не работает, для этого нужен Data Cache.',
    },
    {
      text: 'Data Cache переживает запросы и даже деплой, пока его не сбросят revalidate или тегом',
      correct: true,
      explain: 'Он хранится вне процесса (файловая система или удалённое хранилище) и общий для всех пользователей.',
    },
    {
      text: 'Если страница вызывает cookies() или headers(), Full Route Cache для неё не создаётся',
      correct: true,
      explain: 'Такие API делают маршрут динамическим: HTML зависит от запроса, его нельзя отрендерить заранее при сборке.',
    },
    {
      text: 'Router Cache хранится на сервере и общий для всех пользователей',
      explain: 'Router Cache — память браузера конкретной вкладки: RSC payload посещённых и предзагруженных сегментов.',
    },
    {
      text: 'React cache() из серверного компонента кэширует результат между запросами разных пользователей',
      explain: 'cache() — это и есть мемоизация в рамках одного запроса. Для кэша между запросами — fetch с revalidate или директива use cache.',
    },
  ],
});

export const revalidateQuiz = quiz({
  id: 'next-revalidate-quiz',
  level: 'S',
  question:
    'Server Action меняет заголовок поста и вызывает revalidateTag(\'posts\'). Список постов кэширован через fetch с tags: [\'posts\']. Что произойдёт?',
  code: `'use server';
export async function rename(id, title) {
  await db.post.update({ where: { id }, data: { title } });
  revalidateTag('posts');
}`,
  options: [
    {
      text: 'Записи Data Cache с тегом posts станут недействительны, вместе с ними — Full Route Cache страниц, которые их использовали',
      correct: true,
      explain: 'Full Route Cache строится из данных, поэтому сброс данных сбрасывает и готовый HTML/RSC payload этих маршрутов.',
    },
    {
      text: 'Ответ action сбросит Router Cache в браузере вызвавшего пользователя, и текущая страница придёт с новыми данными',
      correct: true,
      explain: 'Next.js отвечает на action обновлённым RSC payload текущего маршрута и сбрасывает клиентский кэш роутера.',
    },
    {
      text: 'Другие пользователи, у которых страница уже открыта, мгновенно увидят новый заголовок',
      explain: 'Сервер не пушит изменения. Чужие вкладки увидят новое при следующей навигации или router.refresh().',
    },
    {
      text: 'Ничего не изменится, пока не пройдёт revalidate по времени',
      explain: 'Тег — это ревалидация по требованию, она не ждёт таймера.',
    },
  ],
});

export const actionSecurityQuiz = quiz({
  id: 'next-action-security-quiz',
  level: 'S',
  question: 'Что верно про безопасность Server Actions?',
  code: `export default async function Page() {
  const apiKey = process.env.PAYMENT_KEY;
  async function pay(formData) {
    'use server';
    await charge(apiKey, formData.get('amount'));
  }
  return <form action={pay}>…</form>;
}`,
  options: [
    {
      text: 'apiKey из замыкания уходит клиенту в зашифрованном виде и возвращается при вызове — лучше прочитать его внутри action',
      correct: true,
      explain: 'Next.js шифрует захваченные переменные, но они всё равно покидают сервер. Секреты читайте прямо в теле action.',
    },
    {
      text: 'amount нужно проверить на сервере: клиент может прислать отрицательную сумму или строку',
      correct: true,
      explain: 'Аргументы action — недоверенный ввод, как тело любого POST-запроса.',
    },
    {
      text: 'Action нельзя вызвать с другого сайта, поэтому от CSRF он защищён полностью',
      explain: 'Next.js сверяет Origin с Host и принимает только POST — это сильно снижает риск, но не заменяет проверку сессии и прав.',
    },
    {
      text: 'Раз action объявлен внутри серверного компонента, вызвать его может только эта страница',
      explain: 'У action есть публичный ID, и его можно вызвать прямым POST-запросом откуда угодно.',
    },
  ],
});
