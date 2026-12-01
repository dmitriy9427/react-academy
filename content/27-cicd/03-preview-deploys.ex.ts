import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Выражения GitHub Actions («доллар, две фигурные скобки») в этом файле пишем через «@@» и заменяем функцией GH.

const GH = (s: string) => s.split('@@').join('$');

// ---------------------------------------------------------------------------
// Общий код: previewName и previewPlan (решения первых двух задач; в 🔧-задаче даны готовыми)
// ---------------------------------------------------------------------------

const NAME_CODE = String.raw`
function previewName(number, branch) {
  const prefix = 'pr-' + number;
  const slug = branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug === '') return prefix;
  const full = prefix + '-' + slug;
  return full.length <= 30 ? full : full.slice(0, 30).replace(/-+$/, '');
}
`;

const PLAN_CODE = String.raw`
function previewPlan(event, exists) {
  const secrets = !event.fork || Boolean(event.approved);
  if (event.type === 'closed') return { action: exists ? 'destroy' : 'none', secrets };
  if (event.type === 'opened' || event.type === 'reopened' || event.type === 'synchronize') {
    if (!secrets) return { action: 'build-only', secrets };
    return { action: exists ? 'update' : 'create', secrets };
  }
  return { action: 'none', secrets };
}
`;

// ---------------------------------------------------------------------------
// 1. previewName (J)
// ---------------------------------------------------------------------------

export const previewNameExercise = exercise({
  id: 'preview-name',
  title: 'previewName: безопасное имя окружения для PR',
  level: 'J',
  starter: String.raw`
// Каждому pull request (PR) — своё окружение с адресом вида https://ИМЯ.preview.example.com.
// ИМЯ становится частью доменного имени, а там можно только строчные латинские буквы, цифры и дефис,
// и вся «метка» (кусок между точками) не длиннее 63 символов. Имя ветки же бывает любым: 'Feature/Add Login!'.
//
// previewName(number, branch) -> строка
//   number — номер PR (число), branch — имя ветки (строка).
//   Имя начинается с 'pr-' и номера: так оно уникально (номер PR не повторяется), даже если ветки названы одинаково.
//   Дальше, если из ветки что-то остаётся, — дефис и «слаг» ветки:
//     1) всё в нижний регистр;
//     2) каждая непрерывная группа символов, кроме a–z и 0–9 (пробелы, '/', '_', '.', русские буквы, эмодзи…),
//        заменяется ОДНИМ дефисом;
//     3) дефисы по краям слага убираются. Слаг пустой — имя это просто 'pr-' + номер.
//   Длина всего имени — не больше 30 символов: длиннее обрезаем по 30-му символу, затем убираем дефисы,
//   оставшиеся в конце (имя не должно заканчиваться дефисом).
//   Примеры: previewName(42, 'feature/Add-Login') -> 'pr-42-feature-add-login'
//            previewName(7, 'исправление')        -> 'pr-7'
function previewName(number, branch) {
  return '';
}
`,
  solution: NAME_CODE,
  tests: String.raw`
it('обычная ветка: нижний регистр и дефисы', () => {
  expect(previewName(42, 'feature/Add-Login')).toBe('pr-42-feature-add-login');
  expect(previewName(1, 'main')).toBe('pr-1-main');
  expect(previewName(15, 'Fix_Bug.2')).toBe('pr-15-fix-bug-2');
});

it('группа спецсимволов — один дефис, дефисы по краям убираются', () => {
  expect(previewName(3, 'a // b __ c')).toBe('pr-3-a-b-c');
  expect(previewName(3, '--hello--')).toBe('pr-3-hello');
  expect(previewName(3, '/x/')).toBe('pr-3-x');
  expect(previewName(3, 'a--b')).toBe('pr-3-a-b');
});

it('не латинские символы вырезаются как спецсимволы', () => {
  expect(previewName(7, 'fix: Ünicode!!')).toBe('pr-7-fix-nicode');
  expect(previewName(8, 'фича/login')).toBe('pr-8-login');
});

it('слаг пустой — только номер', () => {
  expect(previewName(7, 'исправление')).toBe('pr-7');
  expect(previewName(7, '')).toBe('pr-7');
  expect(previewName(7, '///')).toBe('pr-7');
});

it('цифры в слаге сохраняются', () => {
  expect(previewName(120, 'release-2024')).toBe('pr-120-release-2024');
});

it('длина: ровно 30 остаётся, 31 обрезается', () => {
  const a25 = 'a'.repeat(25);
  expect(previewName(5, a25)).toBe('pr-5-' + a25);
  expect(previewName(5, a25).length).toBe(30);
  expect(previewName(5, a25 + 'b')).toBe('pr-5-' + a25);
});

it('после обрезки дефис на конце убирается', () => {
  const slug = 'a'.repeat(24) + '-b';
  expect(previewName(5, slug)).toBe('pr-5-' + 'a'.repeat(24));
  // два дефиса подряд невозможны, но дефис ровно на 30-й позиции — возможен
  expect(previewName(5, 'a'.repeat(24) + '-bbbb').length).toBe(29);
});

it('одинаковые ветки в разных PR дают разные имена', () => {
  expect(previewName(10, 'fix')).not.toBe(previewName(11, 'fix'));
});

it('свойства на разных ветках: алфавит, длина, начало', () => {
  const branches = ['feature/very-long-branch-name-that-goes-on-and-on', 'Ёжик', 'a b c d e f g h i j k l m n o p q r s t u v', 'x'.repeat(100), 'UPPER_case-Mixed.123/путь'];
  for (const b of branches) {
    for (const n of [1, 99, 123456]) {
      const r = previewName(n, b);
      expect(r).toMatch(/^[a-z0-9-]+$/);
      expect(r.length).toBeLessThanOrEqual(30);
      expect(r.startsWith('pr-' + n)).toBe(true);
      expect(r.endsWith('-')).toBe(false);
      expect(r).not.toMatch(/--/);
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Имя окружения попадает в адрес сайта, а адрес — строго устроенная вещь: буквы, цифры, дефисы. Если взять имя ветки как есть, `feature/Add Login` сломает и адрес, и скрипты, которые создают окружение. Поэтому имя нужно «очистить», а чтобы оно не повторялось — начать с номера PR.' },
      { title: 'Префикс с номером', text: 'Номер PR уникален и не меняется за всё время жизни PR. Имя ветки уникальным не бывает: два человека могут назвать ветки `fix`. Поэтому имя начинается с `pr-` и номера, а слаг ветки добавляется ради читаемости: ревьюер видит в ссылке, о чём PR.', code: "const prefix = 'pr-' + number;" },
      { title: 'Слаг ветки', text: 'Нижний регистр, затем одна регулярка заменяет каждую группу «чужих» символов одним дефисом (`+` после класса — «одна или больше»), затем вторая убирает дефисы по краям. Класс `[^a-z0-9]` — «всё, кроме строчных латинских букв и цифр», поэтому русские буквы и эмодзи тоже заменяются.', code: "branch.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')" },
      { title: 'Пустой слаг и длина', text: 'Если после очистки ничего не осталось — вернуть один префикс (иначе получится `pr-7-` с дефисом на конце). Если имя длиннее 30 — обрезать `slice(0, 30)`; на границе мог оказаться дефис, поэтому убираем конечные дефисы ещё раз.', code: "full.slice(0, 30).replace(/-+$/, '')" },
    ],
    mistakes: [
      'Сделать имя только из ветки: две ветки `fix` в разных PR получат один и тот же адрес и затрут окружения друг друга.',
      'Заменять каждый плохой символ отдельным дефисом: `a // b` превратится в `a----b`. Нужна группа символов (`+` в регулярке).',
      'Забыть убрать дефис после обрезки по длине: имя `pr-5-aaaa…a-` с дефисом на конце не пройдёт проверку доменного имени.',
    ],
  },
  hints: ['Сначала префикс `pr-` и номер, слаг из ветки — отдельной переменной.', 'Две замены подряд: плохие группы в `-`, потом дефисы по краям — в пустую строку.', 'Проверка длины — после сборки полной строки, а не только слага.'],
});

// ---------------------------------------------------------------------------
// 2. previewPlan (M)
// ---------------------------------------------------------------------------

export const previewPlanExercise = exercise({
  id: 'preview-plan',
  title: 'previewPlan: что делать с окружением при событии PR',
  level: 'M',
  starter: String.raw`
// GitHub сообщает о жизни PR событиями (поле type у события pull_request):
//   'opened' — PR открыт; 'synchronize' — в ветку PR запушили новый коммит; 'reopened' — закрытый PR открыли снова;
//   'closed' — PR закрыт (слит или отклонён); есть и другие ('labeled', 'edited', 'assigned' …) — окружению они безразличны.
//
// previewPlan(event, exists) -> { action, secrets }
//   event  — { type, fork?, approved? }: fork === true, если PR прислан из ЧУЖОГО форка (копии репозитория);
//            approved === true, если мейнтейнер (владелец репозитория) просмотрел код и разрешил выкладку.
//   exists — true, если окружение для этого PR уже есть.
//   secrets — true, если задаче можно доверить секреты (токены выкладки): когда PR НЕ из форка или он approved.
//   action — одно из:
//     'create'     — окружения нет, создать;      'update'  — окружение есть, выложить новую версию;
//     'destroy'    — PR закрыт, окружение есть — удалить;
//     'build-only' — только собрать и проверить, НИЧЕГО не выкладывать (форк без разрешения: секретов у такой задачи нет);
//     'none'       — делать нечего.
//   Правила:
//     opened / reopened / synchronize: форк без разрешения -> 'build-only'; иначе окружение есть -> 'update', нет -> 'create'
//       (так любое из этих событий сработает и после потери окружения, и при повторной доставке события);
//     closed: окружение есть -> 'destroy' (форки и разрешения не важны: убирать нужно всегда), иначе 'none';
//     любой другой type -> 'none'.
function previewPlan(event, exists) {
  return { action: 'none', secrets: false };
}
`,
  solution: PLAN_CODE,
  tests: String.raw`
it('opened и reopened: нет окружения — создать, есть — обновить', () => {
  expect(previewPlan({ type: 'opened' }, false)).toEqual({ action: 'create', secrets: true });
  expect(previewPlan({ type: 'reopened' }, false)).toEqual({ action: 'create', secrets: true });
  expect(previewPlan({ type: 'opened' }, true)).toEqual({ action: 'update', secrets: true });
  expect(previewPlan({ type: 'reopened' }, true)).toEqual({ action: 'update', secrets: true });
});

it('synchronize: обновить, а если окружения нет — создать', () => {
  expect(previewPlan({ type: 'synchronize' }, true)).toEqual({ action: 'update', secrets: true });
  expect(previewPlan({ type: 'synchronize' }, false)).toEqual({ action: 'create', secrets: true });
});

it('closed: удалить, если есть; иначе ничего', () => {
  expect(previewPlan({ type: 'closed' }, true)).toEqual({ action: 'destroy', secrets: true });
  expect(previewPlan({ type: 'closed' }, false)).toEqual({ action: 'none', secrets: true });
});

it('другие события окружению безразличны', () => {
  for (const type of ['labeled', 'edited', 'assigned', 'review_requested', '']) {
    expect(previewPlan({ type }, true).action).toBe('none');
    expect(previewPlan({ type }, false).action).toBe('none');
  }
});

it('форк без разрешения: только сборка, секретов нет', () => {
  for (const type of ['opened', 'reopened', 'synchronize']) {
    for (const exists of [true, false]) {
      expect(previewPlan({ type, fork: true }, exists)).toEqual({ action: 'build-only', secrets: false });
      expect(previewPlan({ type, fork: true, approved: false }, exists)).toEqual({ action: 'build-only', secrets: false });
    }
  }
});

it('форк с разрешением — как обычный PR', () => {
  expect(previewPlan({ type: 'opened', fork: true, approved: true }, false)).toEqual({ action: 'create', secrets: true });
  expect(previewPlan({ type: 'synchronize', fork: true, approved: true }, true)).toEqual({ action: 'update', secrets: true });
});

it('approved без fork ничего не меняет', () => {
  expect(previewPlan({ type: 'opened', approved: true }, false)).toEqual({ action: 'create', secrets: true });
  expect(previewPlan({ type: 'opened', fork: false, approved: false }, false)).toEqual({ action: 'create', secrets: true });
});

it('закрытие форка: окружение всё равно убирается (например, после снятого разрешения)', () => {
  expect(previewPlan({ type: 'closed', fork: true }, true).action).toBe('destroy');
  expect(previewPlan({ type: 'closed', fork: true }, false).action).toBe('none');
});

it('другие события форка: ничего, секретов нет', () => {
  expect(previewPlan({ type: 'labeled', fork: true }, true)).toEqual({ action: 'none', secrets: false });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Один и тот же workflow запускается на все события PR, а делать с окружением надо разное. Вынесем решение в чистую функцию «событие + состояние → действие»: её легко проверить без GitHub, а workflow потом просто выполняет ответ.' },
      { title: 'Секреты', text: 'Секреты можно доверить задаче, только если код в PR написан своими или проверен мейнтейнером. Чужой форк без разрешения секретов не получает — это правило GitHub, а мы фиксируем его одной строкой.', code: 'const secrets = !event.fork || Boolean(event.approved);' },
      { title: 'Закрытие — особый случай', text: 'Убирать окружение надо всегда, когда оно есть, независимо от форка: иначе чужие окружения копились бы вечно. Поэтому `closed` разбираем первым и до проверки на секреты не доходим.' },
      { title: 'Три события, одно действие', text: '`opened`, `reopened`, `synchronize` — «версия кода изменилась или появилась». Различаем только «окружение есть» (`update`) и «нет» (`create`); так же работает и повторная доставка события, и случай «окружение потерялось».', code: "return { action: exists ? 'update' : 'create', secrets };" },
    ],
    mistakes: [
      'Создавать окружение на `opened`, а на `synchronize` всегда обновлять: если окружение потерялось (удалили руками), обновлять нечего.',
      'Не отличать `reopened` от `opened`: после закрытия окружение удалено, и `reopened` должен его создать заново.',
      'Для форка без разрешения возвращать `none`: сборку и проверки всё равно нужно запускать, просто без выкладки.',
      'Не убирать окружение форка при `closed`, потому что «секретов нет».',
    ],
  },
  hints: ['Сначала посчитайте `secrets`, потом разберите `closed`, потом три события «версия изменилась».', 'Для трёх событий — одна ветка кода: форк без разрешения → `build-only`, иначе `exists` решает между `update` и `create`.', 'Любое незнакомое событие — `none`.'],
});

// ---------------------------------------------------------------------------
// 3. expiredPreviews (M)
// ---------------------------------------------------------------------------

const EXPIRED_CODE = String.raw`
function expiredPreviews(envs, now, ttlHours) {
  const limit = ttlHours * 3600000;
  return envs.filter((e) => !e.pinned && now - e.updatedAt > limit).map((e) => e.name);
}
`;

export const expiredPreviewsExercise = exercise({
  id: 'preview-expired',
  title: 'expiredPreviews: какие окружения убрать по возрасту',
  level: 'M',
  starter: String.raw`
// Событие 'closed' может потеряться (упал скрипт удаления, сменили настройки), и окружения копятся, а за каждое платят.
// Страховка: раз в сутки по расписанию (schedule) просматривать все окружения и удалять давно не обновлявшиеся.
//
// expiredPreviews(envs, now, ttlHours) -> массив имён окружений, которые пора удалить
//   envs     — массив { name, updatedAt, pinned? }: updatedAt — время последнего обновления, миллисекунды (как Date.now());
//              pinned: true — окружение закреплено (демо для заказчика), его не удаляют никогда.
//   now      — текущее время, миллисекунды.
//   ttlHours — «время жизни» в часах (в часе 3 600 000 миллисекунд; ttlHours может быть дробным, например 0.5).
//   Окружение просрочено, если с последнего обновления прошло СТРОГО больше ttlHours (ровно ttlHours — ещё живо).
//   Порядок результата — как во входном массиве. Входной массив менять нельзя.
function expiredPreviews(envs, now, ttlHours) {
  return [];
}
`,
  solution: EXPIRED_CODE,
  tests: String.raw`
const H = 3600000;
const NOW = 1000 * H;

it('старые удаляются, свежие остаются', () => {
  const envs = [
    { name: 'pr-1', updatedAt: NOW - 100 * H },
    { name: 'pr-2', updatedAt: NOW - 1 * H },
    { name: 'pr-3', updatedAt: NOW - 49 * H },
  ];
  expect(expiredPreviews(envs, NOW, 48)).toEqual(['pr-1', 'pr-3']);
});

it('граница: ровно ttl — ещё живо, на миллисекунду больше — просрочено', () => {
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW - 48 * H }], NOW, 48)).toEqual([]);
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW - 48 * H - 1 }], NOW, 48)).toEqual(['a']);
});

it('закреплённые не удаляются никогда', () => {
  const envs = [{ name: 'demo', updatedAt: 0, pinned: true }, { name: 'old', updatedAt: 0 }, { name: 'x', updatedAt: 0, pinned: false }];
  expect(expiredPreviews(envs, NOW, 1)).toEqual(['old', 'x']);
});

it('ttl дробный и нулевой', () => {
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW - 31 * 60000 }], NOW, 0.5)).toEqual(['a']);
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW - 29 * 60000 }], NOW, 0.5)).toEqual([]);
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW }], NOW, 0)).toEqual([]);
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW - 1 }], NOW, 0)).toEqual(['a']);
});

it('порядок как на входе; пустой список', () => {
  const envs = [{ name: 'z', updatedAt: 5 * H }, { name: 'a', updatedAt: 1 * H }, { name: 'm', updatedAt: 3 * H }];
  expect(expiredPreviews(envs, NOW, 10)).toEqual(['z', 'a', 'm']);
  expect(expiredPreviews([], NOW, 10)).toEqual([]);
});

it('время в будущем (часы разошлись) — не просрочено', () => {
  expect(expiredPreviews([{ name: 'a', updatedAt: NOW + 5 * H }], NOW, 1)).toEqual([]);
});

it('вход не меняется', () => {
  const envs = [{ name: 'a', updatedAt: 0 }];
  const copy = JSON.stringify(envs);
  expiredPreviews(envs, NOW, 1);
  expect(JSON.stringify(envs)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Окружение стоит денег (память, место, иногда лицензии). Удаление по событию `closed` — основной путь, но надёжные системы добавляют второй: периодическую уборку по возрасту. Она подбирает всё, что первый путь по какой-то причине пропустил.' },
      { title: 'Единицы измерения', text: 'Время приходит в миллисекундах, срок — в часах. Переводим срок в миллисекунды: `ttlHours * 3600000` (60 минут × 60 секунд × 1000 миллисекунд). Тогда сравнение идёт в одних единицах.', code: 'const limit = ttlHours * 3600000;' },
      { title: 'Условие', text: 'Возраст — `now - updatedAt`. Просрочено, если возраст строго больше срока и окружение не закреплено. Строгое `>` соблюдает контракт: ровно ttl — ещё живо.', code: 'now - e.updatedAt > limit && !e.pinned' },
      { title: 'Результат', text: '`filter` сохраняет порядок входа и не меняет массив, `map` оставляет только имена.' },
    ],
    mistakes: [
      'Сравнить часы с миллисекундами: `now - updatedAt > ttlHours` удалит всё через 48 миллисекунд.',
      'Написать `>=`: окружение на границе удалится на цикл раньше, чем обещано.',
      'Забыть про `pinned`: демо для заказчика пропадёт ночью.',
    ],
  },
  hints: ['Один час — 3 600 000 миллисекунд.', 'Одно условие внутри `filter`: не закреплено и возраст строго больше срока.', '`.map((e) => e.name)` после фильтра.'],
});

// ---------------------------------------------------------------------------
// 4. createPreviewManager (S)
// ---------------------------------------------------------------------------

const MANAGER_CODE = String.raw`
function createPreviewManager(options) {
  const envs = new Map();
  const comments = new Map();
  let tick = 0;
  function link(url, sha) {
    return 'Preview: ' + url + ' (commit ' + sha.slice(0, 7) + ')';
  }
  return {
    handle(event) {
      const name = previewName(event.number, event.branch);
      const plan = previewPlan(event, envs.has(event.number));
      const evicted = [];
      if (plan.action === 'create') {
        while (envs.size >= options.limit) {
          let oldest = null;
          for (const [number, env] of envs) {
            if (oldest === null || env.tick < envs.get(oldest).tick) oldest = number;
          }
          evicted.push(envs.get(oldest).name);
          envs.delete(oldest);
          comments.set(oldest, 'Preview removed: limit reached');
        }
      }
      if (plan.action === 'create' || plan.action === 'update') {
        const url = 'https://' + name + '.' + options.domain;
        envs.set(event.number, { name, url, sha: event.sha, tick: ++tick });
        comments.set(event.number, link(url, event.sha));
        return { action: plan.action, name, url, evicted };
      }
      if (plan.action === 'destroy') {
        const env = envs.get(event.number);
        envs.delete(event.number);
        comments.set(event.number, 'Preview removed: PR closed');
        return { action: 'destroy', name: env.name, url: null, evicted };
      }
      return { action: plan.action, name, url: null, evicted };
    },
    comment(number) {
      return comments.has(number) ? comments.get(number) : null;
    },
    list() {
      return [...envs.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([number, env]) => ({ number, name: env.name, url: env.url, sha: env.sha }));
    },
  };
}
`;

export const createPreviewManagerExercise = exercise({
  id: 'preview-create-manager',
  title: '🔧 createPreviewManager: жизненный цикл окружений, лимит и комментарий',
  level: 'S',
  starter:
    String.raw`
// Мини-менеджер превью: получает события PR и ведёт список окружений, лимит и по одному комментарию на PR.
// Две готовые функции ниже — решения предыдущих задач (менять не нужно): имя окружения и решение «что делать».
` +
    NAME_CODE +
    PLAN_CODE +
    String.raw`
// createPreviewManager({ limit, domain }) -> { handle(event), comment(number), list() }
//   limit  — сколько окружений может существовать одновременно (число ≥ 1), domain — например 'preview.example.com'.
//
//   handle(event), event = { type, number, branch, sha, fork?, approved? } -> { action, name, url, evicted }
//     Ветка PR за время его жизни не меняется, поэтому имя окружения всегда previewName(number, branch).
//     Что делать, решает previewPlan(event, есть ли окружение для этого number).
//       'create'  — если окружений уже limit, СНАЧАЛА убрать одно: то, к которому дольше всех не прикасались
//                   (прикосновение — создание или обновление). Потом создать: адрес 'https://' + name + '.' + domain.
//       'update'  — запомнить новый sha, окружение считается «только что тронутым». Лимит не затрагивается.
//       'destroy' — убрать окружение.
//       'build-only' и 'none' — состояние не меняется.
//     Комментарий к PR (один на PR, новый текст ЗАМЕНЯЕТ старый, а не добавляется):
//       после create и update: 'Preview: ' + url + ' (commit ' + первые 7 символов sha + ')';
//       после destroy: 'Preview removed: PR closed';
//       у PR, чьё окружение убрали из-за лимита: 'Preview removed: limit reached'.
//       При 'build-only' и 'none' комментарий не трогается (форк с сервисным токеном только на чтение комментировать и не смог бы).
//     Результат:
//       action  — действие из previewPlan;
//       name    — имя окружения (при 'destroy' — имя удалённого);
//       url     — адрес при 'create' и 'update', иначе null;
//       evicted — массив имён окружений, убранных из-за лимита (чаще всего пустой).
//   comment(number) -> текущий текст комментария к PR или null, если комментария не было.
//   list() -> массив { number, name, url, sha } текущих окружений, по возрастанию number.
function createPreviewManager(options) {
  return {
    handle(event) {
      return { action: 'none', name: '', url: null, evicted: [] };
    },
    comment(number) {
      return null;
    },
    list() {
      return [];
    },
  };
}
`,
  solution: NAME_CODE + PLAN_CODE + MANAGER_CODE,
  tests: String.raw`
const D = 'preview.example.com';
const SHA = 'abcdef1234567890';
const ev = (type, number, extra) => ({ type, number, branch: 'feature/x', sha: SHA, ...(extra || {}) });
const mk = (limit) => createPreviewManager({ limit: limit === undefined ? 10 : limit, domain: D });

it('opened создаёт окружение, ссылку и комментарий', () => {
  const m = mk();
  const r = m.handle(ev('opened', 1));
  expect(r).toEqual({ action: 'create', name: 'pr-1-feature-x', url: 'https://pr-1-feature-x.' + D, evicted: [] });
  expect(m.comment(1)).toBe('Preview: https://pr-1-feature-x.' + D + ' (commit abcdef1)');
  expect(m.list()).toEqual([{ number: 1, name: 'pr-1-feature-x', url: 'https://pr-1-feature-x.' + D, sha: SHA }]);
});

it('нет комментария — null', () => {
  expect(mk().comment(5)).toBe(null);
});

it('synchronize обновляет: новый sha, комментарий заменён, окружение одно', () => {
  const m = mk();
  m.handle(ev('opened', 1));
  const r = m.handle(ev('synchronize', 1, { sha: '1234567890abcdef' }));
  expect(r.action).toBe('update');
  expect(r.url).toBe('https://pr-1-feature-x.' + D);
  expect(m.comment(1)).toBe('Preview: https://pr-1-feature-x.' + D + ' (commit 1234567)');
  expect(m.list().length).toBe(1);
  expect(m.list()[0].sha).toBe('1234567890abcdef');
});

it('повторная доставка opened — это update, а не второе окружение', () => {
  const m = mk();
  m.handle(ev('opened', 1));
  expect(m.handle(ev('opened', 1)).action).toBe('update');
  expect(m.list().length).toBe(1);
});

it('synchronize без окружения создаёт его', () => {
  const m = mk();
  expect(m.handle(ev('synchronize', 4)).action).toBe('create');
  expect(m.list().map((e) => e.number)).toEqual([4]);
});

it('closed удаляет окружение и меняет комментарий', () => {
  const m = mk();
  m.handle(ev('opened', 1));
  const r = m.handle(ev('closed', 1));
  expect(r).toEqual({ action: 'destroy', name: 'pr-1-feature-x', url: null, evicted: [] });
  expect(m.list()).toEqual([]);
  expect(m.comment(1)).toBe('Preview removed: PR closed');
});

it('closed без окружения — ничего, комментарий не появляется', () => {
  const m = mk();
  const r = m.handle(ev('closed', 2));
  expect(r).toEqual({ action: 'none', name: 'pr-2-feature-x', url: null, evicted: [] });
  expect(m.comment(2)).toBe(null);
});

it('reopened после closed создаёт окружение заново, комментарий — снова ссылка', () => {
  const m = mk();
  m.handle(ev('opened', 1));
  m.handle(ev('closed', 1));
  expect(m.handle(ev('reopened', 1)).action).toBe('create');
  expect(m.comment(1)).toBe('Preview: https://pr-1-feature-x.' + D + ' (commit abcdef1)');
  expect(m.list().length).toBe(1);
});

it('лимит: создание нового при полном списке убирает давно не тронутое', () => {
  const m = mk(2);
  m.handle(ev('opened', 1));
  m.handle(ev('opened', 2));
  const r = m.handle(ev('opened', 3));
  expect(r.action).toBe('create');
  expect(r.evicted).toEqual(['pr-1-feature-x']);
  expect(m.list().map((e) => e.number)).toEqual([2, 3]);
  expect(m.comment(1)).toBe('Preview removed: limit reached');
});

it('лимит: update «освежает» окружение, убирается другое', () => {
  const m = mk(2);
  m.handle(ev('opened', 1));
  m.handle(ev('opened', 2));
  m.handle(ev('synchronize', 1));
  const r = m.handle(ev('opened', 3));
  expect(r.evicted).toEqual(['pr-2-feature-x']);
  expect(m.list().map((e) => e.number)).toEqual([1, 3]);
  expect(m.comment(2)).toBe('Preview removed: limit reached');
  expect(m.comment(1)).toContain('Preview: ');
});

it('лимит: убирается именно самое давнее из трёх, а не самое свежее', () => {
  const m = mk(3);
  m.handle(ev('opened', 1));
  m.handle(ev('opened', 2));
  m.handle(ev('opened', 3));
  m.handle(ev('synchronize', 1));
  m.handle(ev('synchronize', 2));
  const r = m.handle(ev('opened', 4));
  expect(r.evicted).toEqual(['pr-3-feature-x']);
  expect(m.list().map((e) => e.number)).toEqual([1, 2, 4]);
});

it('update не вытесняет, даже если список полон', () => {
  const m = mk(1);
  m.handle(ev('opened', 1));
  const r = m.handle(ev('synchronize', 1));
  expect(r.evicted).toEqual([]);
  expect(m.list().length).toBe(1);
});

it('закрытие освобождает место: вытеснять не нужно', () => {
  const m = mk(1);
  m.handle(ev('opened', 1));
  m.handle(ev('closed', 1));
  const r = m.handle(ev('opened', 2));
  expect(r.evicted).toEqual([]);
  expect(m.comment(1)).toBe('Preview removed: PR closed');
});

it('вытесненный PR можно открыть заново: создаётся окружение', () => {
  const m = mk(1);
  m.handle(ev('opened', 1));
  m.handle(ev('opened', 2));
  const r = m.handle(ev('synchronize', 1));
  expect(r.action).toBe('create');
  expect(r.evicted).toEqual(['pr-2-feature-x']);
});

it('форк без разрешения: только сборка, ничего не создаётся и не комментируется', () => {
  const m = mk();
  const r = m.handle(ev('opened', 9, { fork: true }));
  expect(r).toEqual({ action: 'build-only', name: 'pr-9-feature-x', url: null, evicted: [] });
  expect(m.list()).toEqual([]);
  expect(m.comment(9)).toBe(null);
});

it('форк с разрешением получает окружение', () => {
  const m = mk();
  expect(m.handle(ev('opened', 9, { fork: true, approved: true })).action).toBe('create');
  expect(m.comment(9)).toContain('Preview: ');
});

it('форк без разрешения не вытесняет чужие окружения', () => {
  const m = mk(1);
  m.handle(ev('opened', 1));
  const r = m.handle(ev('opened', 2, { fork: true }));
  expect(r.evicted).toEqual([]);
  expect(m.list().map((e) => e.number)).toEqual([1]);
});

it('посторонние события ничего не меняют', () => {
  const m = mk();
  m.handle(ev('opened', 1));
  const before = JSON.stringify(m.list());
  const comment = m.comment(1);
  const r = m.handle(ev('labeled', 1, { sha: 'ffffffffffffffff' }));
  expect(r).toEqual({ action: 'none', name: 'pr-1-feature-x', url: null, evicted: [] });
  expect(JSON.stringify(m.list())).toBe(before);
  expect(m.comment(1)).toBe(comment);
});

it('list: по возрастанию номера PR, независимо от порядка создания', () => {
  const m = mk();
  m.handle(ev('opened', 10));
  m.handle(ev('opened', 2));
  m.handle(ev('opened', 33));
  expect(m.list().map((e) => e.number)).toEqual([2, 10, 33]);
});

it('разные ветки — разные имена; имя из previewName', () => {
  const m = mk();
  const r = m.handle({ type: 'opened', number: 7, branch: 'Fix/Login Page', sha: SHA });
  expect(r.name).toBe('pr-7-fix-login-page');
  expect(r.url).toBe('https://pr-7-fix-login-page.' + D);
});

it('менеджеры независимы', () => {
  const a = mk();
  const b = mk();
  a.handle(ev('opened', 1));
  expect(b.list()).toEqual([]);
  expect(b.comment(1)).toBe(null);
});

it('короткий sha в комментарии не ломается', () => {
  const m = mk();
  m.handle(ev('opened', 1, { sha: 'abc' }));
  expect(m.comment(1)).toBe('Preview: https://pr-1-feature-x.' + D + ' (commit abc)');
});

// Общее положение: случайные события против простой независимой модели.
function rng(seed) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

it('случайные последовательности: окружений не больше лимита, список согласован с комментариями', () => {
  const rand = rng(11);
  const types = ['opened', 'synchronize', 'closed', 'reopened', 'labeled'];
  for (let round = 0; round < 40; round++) {
    const limit = 1 + Math.floor(rand() * 3);
    const m = mk(limit);
    const alive = new Set();
    for (let i = 0; i < 40; i++) {
      const type = types[Math.floor(rand() * types.length)];
      const number = 1 + Math.floor(rand() * 5);
      const r = m.handle(ev(type, number));
      for (const name of r.evicted) {
        const n = Number(name.split('-')[1]);
        expect(alive.has(n)).toBe(true);
        alive.delete(n);
      }
      if (r.action === 'create' || r.action === 'update') alive.add(number);
      if (r.action === 'destroy') alive.delete(number);
      expect(m.list().map((e) => e.number)).toEqual([...alive].sort((a, b) => a - b));
      expect(m.list().length).toBeLessThanOrEqual(limit);
      for (const e of m.list()) expect(m.comment(e.number)).toContain(e.url);
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это «мозг» систем вроде Vercel Preview или собственного скрипта на Kubernetes: событие пришло, решаем, что делать, меняем состояние, пишем комментарий. Готовые `previewName` и `previewPlan` отвечают на вопросы «как назвать» и «что делать», ваша часть — состояние: окружения, лимит, комментарии.' },
      { title: 'Состояние', text: 'Три вещи: `envs` (`Map`: номер PR → окружение), `comments` (`Map`: номер PR → текст) и счётчик `tick`. Счётчик увеличивается при каждом создании и обновлении, а в окружении хранится его последнее значение: по нему видно, к какому окружению дольше всех не прикасались.', code: 'envs.set(number, { name, url, sha, tick: ++tick });' },
      { title: 'Лимит перед созданием', text: 'Только `create` может превысить лимит (`update` меняет существующее). Пока окружений не меньше лимита, ищем окружение с наименьшим `tick`, удаляем его, запоминаем имя в `evicted` и меняем комментарий вытесненного PR. Сначала освобождаем место, потом создаём — иначе в какой-то момент окружений было бы `limit + 1`.' },
      { title: 'create и update — один код', text: 'Оба действия записывают окружение с новым `sha` и свежим `tick` и заменяют комментарий на ссылку. Комментарий лежит в `Map` под номером PR, поэтому новый текст заменяет старый — второго комментария не появляется.' },
      { title: 'destroy и остальные', text: '`destroy` берёт имя из хранилища (окружение ещё лежит там), удаляет его и ставит комментарий «removed». `build-only` и `none` ничего не меняют: просто вернуть результат с `url: null`.' },
    ],
    mistakes: [
      'Вытеснять и при `update`: обновление существующего окружения лимит не затрагивает.',
      'Брать для вытеснения окружение с наибольшим `tick` (самое свежее) или самое первое созданное, игнорируя обновления.',
      'Дописывать комментарии в список: на PR с десятью пушами получится десять комментариев; нужен один, перезаписываемый.',
      'Создавать окружение для форка без разрешения «на всякий случай»: выкладка чужого кода — именно то, чего мы избегаем.',
    ],
  },
  hints: ['Состояние: `Map` окружений по номеру PR, `Map` комментариев по номеру PR и счётчик «тиков».', 'Вытеснение — только в ветке `create`, до записи нового окружения: цикл `while (envs.size >= limit)` и поиск наименьшего `tick`.', '`create` и `update` отличаются только значением `action` в результате — запись состояния одна и та же.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const forkQuiz = quiz({
  id: 'preview-fork-quiz',
  level: 'S',
  question:
    'Владелец открытого репозитория хочет превью и для PR из форков. Он переключил workflow на событие `pull_request_target` (оно запускается в контексте основного репозитория, секреты доступны) и добавил шаг `actions/checkout` с `ref: github.event.pull_request.head.sha` (берётся код из PR). Затем идёт `npm ci && npm run build` и выкладка с токеном хостинга. Что здесь опасно?',
  options: [
    {
      text: 'Чужой код (скрипты `postinstall` в зависимостях, конфиг сборки, сами тесты) выполняется с доступом к вашим секретам. Автор PR может вывести токен хостинга и воспользоваться им. Безопасный путь: собирать PR без секретов (обычное `pull_request`), а выкладывать отдельным шагом после просмотра кода мейнтейнером (метка или ручное подтверждение) либо вообще не выкладывать код из форков.',
      correct: true,
      explain: 'Опасно сочетание «код из PR + секреты». Событие `pull_request` из форка секреты и запись не даёт именно из-за этого; `pull_request_target` эту защиту снимает, так что чужой код сразу доверять нельзя.',
    },
    { text: 'Ничего: GitHub сам не позволит форку прочитать секреты.', explain: 'Для обычного `pull_request` — да, но `pull_request_target` секреты выдаёт. Защита снимается именно ради таких сценариев, и ответственность на вас.' },
    { text: 'Только то, что сборка будет дольше из-за скачивания кода из форка.', explain: 'Время не проблема; проблема в том, кто и с какими правами исполняет код.' },
    { text: 'Опасно только в приватных репозиториях, в открытых форки и так видят всё.', explain: 'Видеть код и владеть токеном выкладки — разные вещи. Секреты остаются секретами и в открытом репозитории.' },
  ],
});

export const isolationQuiz = quiz({
  id: 'preview-isolation-quiz',
  level: 'M',
  question: 'Превью приложения при запуске подключается к базе данных и к платёжному сервису. Какую конфигурацию безопасно подставлять в превью-окружения?',
  options: [
    {
      text: 'Отдельную тестовую базу (или отдельную схему) с обезличенными данными и тестовый режим платёжного сервиса. Ссылка на превью открыта десятку людей, а может и больше: любой может нажать «Удалить» или «Оплатить».',
      correct: true,
      explain: 'Превью — место для экспериментов: данные в нём ломают и стирают. Поэтому данные изолированы, а реальные деньги и реальные пользователи недостижимы.',
    },
    { text: 'Production-базу, но «только на чтение» в коде приложения.', explain: '«Только на чтение» держится на коде PR, который как раз и проверяется. Ошибка в нём — и превью пишет в реальные данные; к тому же личные данные клиентов показываются всем, у кого есть ссылка.' },
    { text: 'Production-базу: так данные самые настоящие, и проверка честнее.', explain: 'Честнее, но превью-код ещё не проверен; любая ошибка или миграция в нём испортит настоящие данные.' },
    { text: 'Одну общую базу для всех превью, чтобы не тратить деньги.', explain: 'Общая тестовая база допустима как компромисс, но PR с миграцией сломает все остальные превью сразу: изоляция по PR (схема или копия) надёжнее.' },
  ],
});

export const cleanupQuiz = quiz({
  id: 'preview-cleanup-quiz',
  level: 'M',
  question: 'Для PR автоматически создаются окружения (по 2 ГБ памяти каждое), а удаляются на событии `closed`. Через месяц счёт вырос втрое, хотя PR закрывают регулярно. Что вероятнее всего произошло и как это исправить?',
  options: [
    {
      text: 'Удаление не сработало для части PR (скрипт упал, токен истёк, событие потерялось), и окружения накопились. Нужна страховка: задача по расписанию, удаляющая окружения, которые не обновлялись дольше срока (например, 7 дней), плюс лимит одновременных окружений и уведомление об ошибках удаления.',
      correct: true,
      explain: 'Одному механизму уборки доверять нельзя: событие может не дойти, а скрипт упасть. Вторая линия обороны (срок жизни, лимит) ограничивает худший случай.',
    },
    { text: 'GitHub начал дороже брать за события `closed`: надо отключить их и удалять вручную.', explain: 'Событие бесплатно; платят за запущенные окружения, а не за уведомления.' },
    { text: 'Окружения умеют удаляться сами через сутки: значит, платформа ошиблась, нужно обращаться в поддержку.', explain: 'Сами по себе окружения не удаляются; срок жизни — то, что вы должны настроить.' },
    { text: 'Нужно увеличить размер окружения, тогда будет работать быстрее и дешевле.', explain: 'Больший размер — ещё больший счёт; на причину (забытые окружения) это не влияет.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const previewLab = lab({
  id: 'preview-comment-lab',
  samplesFromDocs: true,
  title: 'Превью-комментарий на PR: создаётся, обновляется, закрывается',
  level: 'M',
  goal: 'Собрать workflow, который на открытие и обновление PR оставляет в нём ОДИН комментарий со ссылкой (и номером запуска) и заменяет его текст при каждом новом коммите, а при закрытии PR пишет «Preview removed». Выкладку заменяет комментарий: настоящий хостинг ничем не отличался бы по устройству.',
  requires: ['Git', 'Аккаунт GitHub и утилита gh (GitHub CLI), выполнен `gh auth login`', 'Свежая версия gh: нужен флаг `gh pr comment --create-if-none` (если gh пишет «unknown flag», обновите: `brew upgrade gh` или установщик с cli.github.com)'],
  steps: [
    {
      title: 'Workflow для событий PR',
      text: 'Событие `pull_request` с типами `opened`, `synchronize`, `reopened`, `closed` (по умолчанию `closed` не включён!). Группа `concurrency` на каждый PR отменяет устаревший запуск. Разрешение `pull-requests: write` нужно, чтобы токен мог писать комментарии. Два job-а: `deploy` (на всё, кроме закрытия) и `cleanup` (на закрытие). Комментарий пишет `gh pr comment --edit-last --create-if-none`: «изменить последний комментарий этого автора, а если его нет — создать». Номер PR и номер запуска — безопасные числа, поэтому подставляются в команду напрямую; **имя ветки или заголовок PR в `run` вставлять нельзя** (в теории урока — почему).',
      file: {
        path: '.github/workflows/preview.yml',
        code: GH(`name: Preview
on:
  pull_request:
    types: [opened, synchronize, reopened, closed]
concurrency:
  group: preview-@@{{ github.event.number }}
  cancel-in-progress: true
permissions:
  contents: read
  pull-requests: write
jobs:
  deploy:
    if: github.event.action != 'closed'
    runs-on: ubuntu-latest
    env:
      GH_TOKEN: @@{{ github.token }}
      GH_REPO: @@{{ github.repository }}
    steps:
      - uses: actions/checkout@v7
      - run: node build.js
      - run: |
          gh pr comment @@{{ github.event.number }} --edit-last --create-if-none --body "Preview: https://example.com/pr-@@{{ github.event.number }} (run @@{{ github.run_number }})"
  cleanup:
    if: github.event.action == 'closed'
    runs-on: ubuntu-latest
    env:
      GH_TOKEN: @@{{ github.token }}
      GH_REPO: @@{{ github.repository }}
    steps:
      - run: |
          gh pr comment @@{{ github.event.number }} --edit-last --create-if-none --body "Preview removed: PR closed"`),
      },
      commands: `
mkdir preview-lab && cd preview-lab
git init -b main
echo 'console.log("v1")' > build.js
mkdir -p .github/workflows
# создай .github/workflows/preview.yml с содержимым выше, затем:
git add -A && git commit -m "Add preview workflow"
gh repo create preview-lab --private --source=. --push
`,
      expected: 'Репозиторий создан, ветка main отправлена.',
    },
    {
      title: 'Открой PR — появится один комментарий',
      text: 'Создаём ветку `feature/hello` с изменением и открываем PR. Через ~30 секунд выведем число комментариев и текст последнего.',
      commands: `
git switch -c feature/hello
echo 'console.log("v2")' > build.js
git commit -am "Change build"
git push -u origin feature/hello
gh pr create --title "Hello" --body "Preview lab"
# подожди ~30 секунд
gh pr view --json comments --jq '(.comments | length), .comments[-1].body'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '^1\\s*$', fail: 'Нет строки «1» (число комментариев). Если вывод «0» — workflow ещё идёт или упал: `gh run list`, `gh run view --log-failed`.' },
          { re: '^Preview: https://example\\.com/pr-\\d+ \\(run \\d+\\)', fail: 'Нет строки комментария вида «Preview: https://example.com/pr-1 (run 1)».' },
        ],
        reject: [{ re: 'unknown flag', fail: 'Старая версия gh: обнови её (флаг --create-if-none появился позже первых версий).' }],
        sample: `1
Preview: https://example.com/pr-1 (run 1)`,
      },
      hints: ['Если комментария нет, посмотри запуск: `gh run list --limit 3` и `gh run view --log-failed`. Частая причина — опечатка в имени файла `.github/workflows/preview.yml`.', 'Если gh просит выбрать ветку или репозиторий, выполни `gh repo set-default`.'],
    },
    {
      title: 'Новый коммит заменяет комментарий',
      text: 'Пушим ещё один коммит. Должен остаться ОДИН комментарий, а номер запуска в нём вырасти.',
      commands: `
echo 'console.log("v3")' > build.js
git commit -am "Change build again" && git push
# подожди ~30 секунд
gh pr view --json comments --jq '(.comments | length), .comments[-1].body'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '^1\\s*$', fail: 'Комментариев должно быть ровно один. Если вывод пустой — запуск ещё идёт, повтори команду.' },
          { re: '\\(run ([2-9]|\\d{2,})\\)', fail: 'Номер запуска не вырос: комментарий не обновился. Подожди и повтори; если не помогает — смотри `gh run list`.' },
        ],
        reject: [{ re: '^[2-9]\\s*$', fail: 'Комментариев больше одного: `--edit-last` не нашёл предыдущий комментарий этого автора. Проверь, что оба job-а пишут от имени одного токена и флаги указаны как в workflow.' }],
        sample: `1
Preview: https://example.com/pr-1 (run 2)`,
      },
    },
    {
      title: 'Закрой PR — комментарий сообщит об уборке',
      text: 'Закрытие запускает job `cleanup`, он заменяет текст последнего комментария.',
      commands: `
gh pr close 1
# подожди ~30 секунд
gh pr view --json comments --jq '(.comments | length), .comments[-1].body'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '^1\\s*$', fail: 'Комментариев должно остаться один: уборка заменяет текст, а не добавляет комментарий.' },
          { re: '^Preview removed: PR closed', fail: 'Текст не изменился. Проверь, что в `types` есть `closed` (по умолчанию его нет) и что запуск закончился: `gh run list --limit 3`.' },
        ],
        sample: `1
Preview removed: PR closed`,
      },
      hints: ['Номер PR в команде `gh pr close 1` — первый PR нового репозитория. Если у тебя другой номер, посмотри `gh pr list --state all`.'],
    },
    {
      title: 'А если PR из форка?',
      text: 'Подумай: тот же workflow запускается на PR от стороннего человека из его форка (копии репозитория).',
      check: {
        type: 'question',
        question: 'Что произойдёт с шагом `gh pr comment` в таком запуске и почему?',
        options: [
          { text: 'Он, скорее всего, упадёт: для событий `pull_request` из форка токен `GITHUB_TOKEN` выдаётся только на чтение, а секретов репозитория у задачи нет. Поэтому превью с выкладкой или комментарием для форков делают иначе: либо обычная сборка без секретов, либо отдельная выкладка после просмотра кода мейнтейнером.', correct: true, explain: 'Это защита от кражи секретов чужим кодом. Расширять права (`pull_request_target`) можно лишь тогда, когда чужой код не исполняется.' },
          { text: 'Всё отработает так же: токен одинаков для всех PR.', explain: 'Для PR из форка токен урезан до чтения, иначе любой мог бы писать в чужие репозитории.' },
          { text: 'Запуск не начнётся вообще: GitHub не запускает workflows для форков.', explain: 'Запускает, но с урезанными правами (а для первых PR от новых участников — после подтверждения мейнтейнера).' },
        ],
      },
    },
  ],
  cleanup: `# Удаление требует отдельного разрешения, gh один раз спросит подтверждение в браузере
gh auth refresh -s delete_repo
gh repo delete preview-lab --yes
cd .. && rm -rf preview-lab`,
});
