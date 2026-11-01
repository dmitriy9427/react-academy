import { exercise, quiz } from '../../src/data/types';

export const conflictQuiz = quiz({
  id: 'sd-collab-conflict-quiz',
  level: 'M',
  question: 'Документ «abcd». Пользователь A вставил «X» в позицию 0, одновременно пользователь B удалил символ в позиции 2 («c»). Каждый применил свою правку локально и получил чужую «как есть». Что получится у каждого?',
  options: [
    { text: 'У A получится «Xacd» (удалился «b»), у B — «Xabd» (удалился «c»): документы разошлись, потому что чужая позиция относится к другой версии текста. Нужно преобразовать операции друг относительно друга (OT) или хранить стабильные идентификаторы символов вместо индексов (CRDT)', correct: true, explain: 'Индекс — это адрес в конкретной версии документа, а версии у пользователей разные.' },
    { text: 'У обоих получится «Xabd»: операции независимы, порядок применения не важен', explain: 'Независимы только на вид. Удаление по индексу 2 у A после вставки попадёт на «b», а у B — на «c».' },
    { text: 'У обоих получится «Xacd», потому что вставка всегда применяется раньше удаления', explain: 'Правило «сначала вставки» не сделает индекс удаления верным: он остаётся индексом в версии без вставки.' },
    { text: 'Достаточно, чтобы клиенты отправляли правки строго по очереди', explain: 'Тогда пропадает одновременная работа, ради которой всё затевалось: пользователь ждал бы, пока коллега допишет.' },
  ],
});

export const approachQuiz = quiz({
  id: 'sd-ot-vs-crdt-quiz',
  level: 'M',
  question: 'Что верно про OT и CRDT? (несколько ответов)',
  options: [
    { text: 'OT обычно опирается на центральный сервер, который задаёт порядок операций и преобразует их; CRDT не требует центрального порядка', correct: true, explain: 'Поэтому CRDT удобен для офлайн-режима и p2p, а OT — там, где сервер всё равно есть.' },
    { text: 'CRDT гарантирует сходимость за счёт свойств слияния: коммутативность, ассоциативность и идемпотентность', correct: true, explain: 'Реплики придут к одному состоянию при любом порядке и числе повторов доставки.' },
    { text: 'CRDT для текста не требует лишней памяти: удалённые символы просто исчезают', explain: 'Наоборот: многие CRDT хранят «надгробия» (tombstones) удалённых символов; нужна сборка мусора или сжатие.' },
    { text: 'LWW (последняя запись побеждает) годится для текста документа: побеждает тот, чья правка новее', explain: 'Тогда одна правка затрёт другую целиком. LWW подходит для независимых полей (цвет, название), а не для текста.' },
  ],
});

export const applyOpExercise = exercise({
  id: 'sd-apply-op',
  title: 'Применить операцию к тексту',
  level: 'J',
  starter: `
// applyOp(text, op) -> новая строка. Операции:
//   { type: 'insert', pos, text } — вставить text перед символом с индексом pos (pos === text.length — в конец);
//   { type: 'delete', pos }       — удалить один символ с индексом pos.
//   null — «пустая» операция (её получают, когда правка стала не нужна): строка не меняется.
// Исходную строку не меняем (строки неизменяемы, но результат — новая).
function applyOp(text, op) {
  return text;
}
`,
  solution: `
function applyOp(text, op) {
  if (!op) return text;
  if (op.type === 'insert') return text.slice(0, op.pos) + op.text + text.slice(op.pos);
  return text.slice(0, op.pos) + text.slice(op.pos + 1);
}
`,
  tests: `
it('вставка в начало, середину и конец', () => {
  expect(applyOp('abc', { type: 'insert', pos: 0, text: 'X' })).toBe('Xabc');
  expect(applyOp('abc', { type: 'insert', pos: 2, text: 'XY' })).toBe('abXYc');
  expect(applyOp('abc', { type: 'insert', pos: 3, text: '!' })).toBe('abc!');
});

it('удаление одного символа', () => {
  expect(applyOp('abc', { type: 'delete', pos: 0 })).toBe('bc');
  expect(applyOp('abc', { type: 'delete', pos: 1 })).toBe('ac');
  expect(applyOp('abc', { type: 'delete', pos: 2 })).toBe('ab');
});

it('null не меняет текст', () => {
  expect(applyOp('abc', null)).toBe('abc');
});

it('операции можно применять подряд', () => {
  const ops = [
    { type: 'insert', pos: 0, text: 'He' },
    { type: 'insert', pos: 2, text: 'llo' },
    { type: 'delete', pos: 0 },
  ];
  expect(ops.reduce(applyOp, '')).toBe('ello');
});
`,
  walkthrough: {
    steps: [
      { title: 'Операция — это данные', text: 'Правка описывается объектом `{ type, pos, … }`, а не вызовом функции. Данные можно отправить по сети, сохранить в журнале, преобразовать и применить позже — в этом основа совместного редактирования.' },
      { title: 'Срезы', text: 'Вставка — склейка двух срезов вокруг позиции. Удаление — склейка среза до позиции и среза после удаляемого символа.', code: `text.slice(0, op.pos) + op.text + text.slice(op.pos)` },
      { title: 'Пустая операция', text: '`null` — нормальный результат преобразования: двое удалили один и тот же символ, и вторая правка уже ничего не делает. Поэтому применяющая функция обязана это принимать.' },
    ],
    mistakes: [
      'Использовать `splice` на строке: у строк его нет, нужен массив символов или срезы.',
      'Забыть про `null`: после преобразования операции «исчезают», и код падает на `op.type`.',
      'Считать позицию 1-индексной: в тексте и массивах индексы с нуля.',
    ],
  },
  hints: [
    'Сначала обработайте `null`.',
    'Вставка: `text.slice(0, pos) + op.text + text.slice(pos)`.',
    'Удаление: `text.slice(0, pos) + text.slice(pos + 1)`.',
  ],
});

export const transformExercise = exercise({
  id: 'sd-ot-transform',
  title: '🔧 transform: сходимость двух правок',
  level: 'S',
  starter: `
// transform(a, b) -> a' : операция a, пересчитанная так, чтобы её можно было применить ПОСЛЕ b,
// когда обе создавались одновременно, на одном и том же тексте. Исходные объекты не менять.
// Операции: { type: 'insert', pos, text, site } и { type: 'delete', pos, site }; site — строка, идентификатор клиента.
// Результат — новая операция или null, если a уже не нужна. Нужно, чтобы для любых одновременных a и b
// выполнялось: apply(apply(doc, a), transform(b, a)) === apply(apply(doc, b), transform(a, b)).
// Правила:
//   • insert против insert: если a.pos < b.pos, либо позиции равны и a.site < b.site — a остаётся как есть
//     (вставка a левее или «первая»); иначе a.pos сдвигается вправо на длину b.text;
//   • insert против delete: если b.pos < a.pos — a.pos уменьшается на 1, иначе без изменений;
//   • delete против insert: если b.pos <= a.pos — a.pos сдвигается вправо на длину b.text, иначе без изменений;
//   • delete против delete: если b.pos < a.pos — a.pos уменьшается на 1; если равны — null (символ уже удалён);
//     иначе без изменений.
function transform(a, b) {
  return a;
}
`,
  solution: `
function transform(a, b) {
  if (!a) return null;
  if (!b) return { ...a };
  if (a.type === 'insert' && b.type === 'insert') {
    const aFirst = a.pos < b.pos || (a.pos === b.pos && a.site < b.site);
    return aFirst ? { ...a } : { ...a, pos: a.pos + b.text.length };
  }
  if (a.type === 'insert') {
    return b.pos < a.pos ? { ...a, pos: a.pos - 1 } : { ...a };
  }
  if (b.type === 'insert') {
    return b.pos <= a.pos ? { ...a, pos: a.pos + b.text.length } : { ...a };
  }
  if (b.pos < a.pos) return { ...a, pos: a.pos - 1 };
  if (b.pos === a.pos) return null;
  return { ...a };
}
`,
  tests: `
const apply = (doc, op) => {
  if (!op) return doc;
  if (op.type === 'insert') return doc.slice(0, op.pos) + op.text + doc.slice(op.pos);
  return doc.slice(0, op.pos) + doc.slice(op.pos + 1);
};
const ins = (pos, text, site) => ({ type: 'insert', pos, text, site });
const del = (pos, site) => ({ type: 'delete', pos, site });

it('вставка правее чужой вставки сдвигается', () => {
  expect(transform(ins(3, 'x', 'A'), ins(1, 'yy', 'B'))).toEqual(ins(5, 'x', 'A'));
});

it('вставка левее чужой остаётся', () => {
  expect(transform(ins(1, 'x', 'A'), ins(3, 'yy', 'B'))).toEqual(ins(1, 'x', 'A'));
});

it('одна позиция: порядок решает site', () => {
  expect(transform(ins(2, 'x', 'A'), ins(2, 'yy', 'B'))).toEqual(ins(2, 'x', 'A'));
  expect(transform(ins(2, 'yy', 'B'), ins(2, 'x', 'A'))).toEqual(ins(3, 'yy', 'B'));
});

it('вставка и удаление', () => {
  expect(transform(ins(3, 'x', 'A'), del(1, 'B'))).toEqual(ins(2, 'x', 'A'));
  expect(transform(ins(3, 'x', 'A'), del(3, 'B'))).toEqual(ins(3, 'x', 'A'));
  expect(transform(ins(1, 'x', 'A'), del(3, 'B'))).toEqual(ins(1, 'x', 'A'));
});

it('удаление и вставка', () => {
  expect(transform(del(2, 'A'), ins(0, 'x', 'B'))).toEqual(del(3, 'A'));
  expect(transform(del(2, 'A'), ins(2, 'xy', 'B'))).toEqual(del(4, 'A'));
  expect(transform(del(2, 'A'), ins(3, 'x', 'B'))).toEqual(del(2, 'A'));
});

it('два удаления', () => {
  expect(transform(del(3, 'A'), del(1, 'B'))).toEqual(del(2, 'A'));
  expect(transform(del(1, 'A'), del(3, 'B'))).toEqual(del(1, 'A'));
  expect(transform(del(2, 'A'), del(2, 'B'))).toBe(null);
});

it('входные объекты не меняются', () => {
  const a = ins(3, 'x', 'A');
  const b = ins(1, 'yy', 'B');
  const copy = JSON.stringify([a, b]);
  transform(a, b);
  expect(JSON.stringify([a, b])).toBe(copy);
});

it('сходимость: все пары одновременных правок на тексте «abcd»', () => {
  const doc = 'abcd';
  const opsFor = (site, text) => [
    ...[0, 1, 2, 3, 4].map((p) => ins(p, text, site)),
    ...[0, 1, 2, 3].map((p) => del(p, site)),
  ];
  let checked = 0;
  for (const a of opsFor('A', 'x')) {
    for (const b of opsFor('B', 'yy')) {
      const left = apply(apply(doc, a), transform(b, a));
      const right = apply(apply(doc, b), transform(a, b));
      expect(left, JSON.stringify([a, b])).toBe(right);
      checked++;
    }
  }
  expect(checked).toBe(81);
});

it('сценарий из урока: вставка в начало и удаление «c»', () => {
  const a = ins(0, 'X', 'A');
  const b = del(2, 'B');
  expect(apply(apply('abcd', a), transform(b, a))).toBe('Xabd');
  expect(apply(apply('abcd', b), transform(a, b))).toBe('Xabd');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что значит «одновременно»', text: 'Обе операции созданы на одном и том же тексте — каждый пользователь не видел правку другого. Если применить чужую операцию «как есть», её индекс окажется привязан к чужой версии документа и «поплывёт».' },
      { title: 'Идея transform', text: '`transform(a, b)` отвечает: «как должна выглядеть `a`, если `b` уже применена?» Это сдвиг индекса: чужая вставка слева сдвигает вправо, чужое удаление слева — влево. Чужая правка справа ничего не меняет.', code: `// b вставил len символов левее или в ту же позицию\nreturn { ...a, pos: a.pos + b.text.length };` },
      { title: 'Равные позиции', text: 'Две вставки в одну позицию — единственный случай, где нужно правило-арбитр. Порядок задаём по `site`: у всех клиентов он одинаков, значит все выберут одну и ту же очерёдность, и документы совпадут.' },
      { title: 'Свойство сходимости (TP1)', text: 'Главная проверка: `a` затем `b′` и `b` затем `a′` дают один результат. В тесте перебираются все пары операций на коротком тексте — так находят ошибки в граничных случаях (`<` против `<=`).' },
    ],
    mistakes: [
      'Перепутать `<` и `<=` в delete против insert: вставка в ту же позицию должна сдвигать удаление (удаляется тот же символ, что и раньше).',
      'Не вернуть `null` для двойного удаления: символ удалится дважды, а соседний — вместе с ним.',
      'Мутировать `a`: операция уже лежит в журнале или отправлена, правка на месте ломает всех остальных.',
      'Разрешать вставкам с равными позициями выбирать порядок по времени прихода: на разных клиентах он разный, документы разойдутся.',
    ],
  },
  hints: [
    'Разберите четыре комбинации: insert/insert, insert/delete, delete/insert, delete/delete.',
    'В insert против insert сначала сравните `pos`, при равенстве — `site`.',
    'Удаление одного и того же символа даёт `null` для второй правки.',
    'Если сомневаетесь в знаке, прогоните тест на сходимость: он покажет конкретную пару, где документы расходятся.',
  ],
});

export const lwwExercise = exercise({
  id: 'sd-lww-map',
  title: '🔧 CRDT: LWW-карта с часами Лампорта',
  level: 'S',
  starter: `
// LWW-карта (Last-Write-Wins Map) — простейший CRDT: реплики обмениваются состоянием и всегда приходят к одному.
// createLwwMap(site) -> { set(key, value), remove(key), get(key), toObject(), state(), merge(remoteState) }
//   site — уникальный идентификатор реплики (строка).
// Каждая запись хранит { value, clock, site, deleted }. У реплики есть счётчик clock (часы Лампорта).
//   • set/remove: clock реплики увеличивается на 1 и записывается в запись; remove ставит deleted: true
//     («надгробие», value можно оставить undefined);
//   • побеждает запись с большим clock; при равенстве — с большим site (сравнение строк);
//   • get(key) — значение или undefined (если нет или удалено); toObject() — только живые записи;
//   • state() — копия всех записей (включая надгробия) в виде обычного объекта { key: { value, clock, site, deleted } };
//   • merge(remoteState): для каждого ключа берётся победившая запись; clock реплики становится не меньше
//     наибольшего clock среди ВСЕХ пришедших записей (даже проигравших). Состояние remoteState не менять и
//     не хранить по ссылке.
// Слияние должно быть коммутативным, ассоциативным и идемпотентным — тогда реплики сходятся.
function createLwwMap(site) {
  return {
    set() {},
    remove() {},
    get: () => undefined,
    toObject: () => ({}),
    state: () => ({}),
    merge() {},
  };
}
`,
  solution: `
function createLwwMap(site) {
  const entries = new Map();
  let clock = 0;

  const newer = (a, b) => a.clock > b.clock || (a.clock === b.clock && a.site > b.site);

  function write(key, entry) {
    clock += 1;
    entries.set(key, { value: undefined, deleted: false, ...entry, clock, site });
  }

  return {
    set: (key, value) => write(key, { value }),
    remove: (key) => write(key, { deleted: true }),
    get(key) {
      const e = entries.get(key);
      return e && !e.deleted ? e.value : undefined;
    },
    toObject() {
      const out = {};
      for (const [k, e] of entries) if (!e.deleted) out[k] = e.value;
      return out;
    },
    state() {
      const out = {};
      for (const [k, e] of entries) out[k] = { ...e };
      return out;
    },
    merge(remote) {
      for (const [k, e] of Object.entries(remote)) {
        const mine = entries.get(k);
        if (!mine || newer(e, mine)) entries.set(k, { ...e });
        if (e.clock > clock) clock = e.clock;
      }
    },
  };
}
`,
  tests: `
it('set, get, remove на одной реплике', () => {
  const a = createLwwMap('a');
  a.set('title', 'Черновик');
  a.set('color', 'red');
  expect(a.get('title')).toBe('Черновик');
  a.remove('color');
  expect(a.get('color')).toBe(undefined);
  expect(a.toObject()).toEqual({ title: 'Черновик' });
});

it('надгробие остаётся в state()', () => {
  const a = createLwwMap('a');
  a.set('x', 1);
  a.remove('x');
  expect(a.state().x).toMatchObject({ deleted: true, clock: 2, site: 'a' });
});

it('одновременные записи одного ключа: при равных часах побеждает больший site', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  a.set('x', 'от a');
  b.set('x', 'от b');
  const sa = a.state();
  const sb = b.state();
  a.merge(sb);
  b.merge(sa);
  expect(a.get('x')).toBe('от b');
  expect(b.get('x')).toBe('от b');
});

it('больший clock побеждает независимо от site', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  b.set('x', 1);
  a.set('x', 1);
  a.set('x', 2);
  b.merge(a.state());
  a.merge(b.state());
  expect(a.get('x')).toBe(2);
  expect(b.get('x')).toBe(2);
});

it('часы Лампорта: запись после слияния новее всего, что реплика видела', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  for (let i = 0; i < 5; i++) b.set('k' + i, i);
  b.set('x', 'старое');
  a.merge(b.state());
  a.set('x', 'новое');
  b.merge(a.state());
  expect(b.get('x')).toBe('новое');
  expect(a.state().x.clock).toBeGreaterThan(b.state().k4.clock);
});

it('удаление и конкурентная запись решаются тем же правилом', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  a.set('x', 1);
  b.merge(a.state());
  a.remove('x');
  b.set('x', 9);
  const sa = a.state();
  const sb = b.state();
  a.merge(sb);
  b.merge(sa);
  expect(a.toObject()).toEqual(b.toObject());
  expect(a.toObject()).toEqual({ x: 9 });
});

it('слияние идемпотентно и не зависит от порядка', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  const c = createLwwMap('c');
  a.set('x', 'a');
  b.set('x', 'b');
  b.set('y', 'b');
  c.set('y', 'c');
  c.remove('x');
  const states = [a.state(), b.state(), c.state()];
  const orders = [[0, 1, 2], [2, 1, 0], [1, 0, 2, 1, 0]];
  const results = orders.map((order) => {
    const r = createLwwMap('r');
    for (const i of order) r.merge(states[i]);
    return JSON.stringify(Object.entries(r.state()).sort(([x], [y]) => x.localeCompare(y)));
  });
  expect(results[1]).toBe(results[0]);
  expect(results[2]).toBe(results[0]);
});

it('merge не хранит чужие объекты по ссылке', () => {
  const a = createLwwMap('a');
  const b = createLwwMap('b');
  a.set('x', 1);
  const remote = a.state();
  b.merge(remote);
  remote.x.value = 'испорчено';
  expect(b.get('x')).toBe(1);
  b.state().x.value = 'испорчено';
  expect(b.get('x')).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем часы Лампорта', text: 'Физическим часам клиентов верить нельзя: они расходятся, а пользователь может их перевести. Часы Лампорта — просто счётчик: каждая запись увеличивает его, а при слиянии он подтягивается к максимуму из увиденного. Благодаря этому запись, сделанная *после* получения чужой, всегда «новее» неё.', code: `clock += 1;                 // своя запись\nif (e.clock > clock) clock = e.clock;   // при слиянии` },
      { title: 'Правило победителя', text: 'Сравниваем пару `(clock, site)`: сначала часы, затем идентификатор реплики как арбитр. Это *полный порядок*: для любых двух записей есть единственный победитель, одинаковый на всех репликах. Отсюда сходимость без координации.' },
      { title: 'Надгробия', text: 'Удаление — это тоже запись (`deleted: true`). Если просто стереть ключ, то после слияния с репликой, которая ещё не знает об удалении, ключ воскреснет. Надгробие несёт часы и потому побеждает более старые записи. Цена — хранение мусора; его убирают сборкой, когда все реплики подтвердили удаление.' },
      { title: 'Три свойства слияния', text: 'Коммутативность (порядок не важен), ассоциативность (группировка не важна), идемпотентность (повтор не меняет результат). Именно они позволяют слать состояние по ненадёжной сети: дубли и перестановки не страшны.' },
    ],
    mistakes: [
      'Обновлять `clock` только от победивших записей: проигравшая запись с большим счётчиком тоже должна его подтянуть, иначе следующая локальная запись окажется «старше» уже виденного.',
      'Удалять ключ из `Map` вместо надгробия: удалённое значение вернётся при слиянии.',
      'Хранить чужие объекты по ссылке: правка в одной реплике незаметно меняет другую.',
      'Использовать `Date.now()` вместо логических часов: сломанные часы клиента затирают чужие правки.',
    ],
  },
  hints: [
    'Храните `Map` ключ → `{ value, clock, site, deleted }` и счётчик `clock`.',
    'Напишите функцию `newer(a, b)`: сначала сравнение `clock`, при равенстве — `site`.',
    'В `merge` копируйте записи (`{ ...e }`) и подтягивайте `clock` по всем пришедшим записям.',
    '`state()` возвращайте копией, а не самой `Map`.',
  ],
});
