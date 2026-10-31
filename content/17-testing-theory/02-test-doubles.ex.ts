import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const doublesQuiz = quiz({
  id: 'doubles-terms',
  question: 'Кто есть кто? `const send = vi.fn(); service.notify(user); expect(send).toHaveBeenCalledWith(user.email)`',
  options: [
    { text: 'send — spy: записывает вызовы, проверка идёт после действия', correct: true, explain: 'vi.fn по Мезарошу — test spy. Если ещё задать mockReturnValue, он одновременно и stub.' },
    { text: 'send — mock в строгом смысле', explain: 'Строгий mock сам хранит ожидания и падает при нарушении (verify). Здесь ожидание формулирует тест после действия.' },
    { text: 'send — fake', explain: 'Fake — рабочая облегчённая реализация (in-memory). vi.fn ничего не делает.' },
    { text: 'send — dummy', explain: 'Dummy не вызывается вовсе.' },
  ],
});

export const placeOrderTests = exercise({
  id: 'place-order-tests',
  title: 'Двойники своими руками: тест сервиса заказов',
  level: 'M',
  starter: `
// createOrderService({ payment, mailer, repo }) возвращает { place(order) }.
// Поведение place(order):
//   1. payment.charge(order.total) → { ok: true } | { ok: false, reason }
//   2. успех: repo.save({ ...order, status: 'paid' }), mailer.send(order.email, 'Заказ оплачен'),
//      вернуть { status: 'paid' }
//   3. отказ: repo.save({ ...order, status: 'failed' }), письмо НЕ отправлять,
//      вернуть { status: 'failed', reason }
//
// Напиши тест, который проверит оба сценария. Двойники собери сам:
// stub для payment, spy для mailer (можно vi.fn), fake для repo (объект с Map внутри).
async function testPlaceOrder(createOrderService) {
  const payment = { charge: () => ({ ok: true }) };
  const mailer = { send: () => {} };
  const repo = { save: () => {} };
  const service = createOrderService({ payment, mailer, repo });
  await service.place({ id: 'o1', total: 500, email: 'ann@x.io' });
}
`,
  solution: `
function createFakeRepo() {
  const rows = new Map();
  return {
    save: (order) => void rows.set(order.id, { ...order }),
    findById: (id) => rows.get(id),
  };
}

async function testPlaceOrder(createOrderService) {
  const order = { id: 'o1', total: 500, email: 'ann@x.io' };

  // успех: stub отвечает ok, spy записывает письма, fake хранит заказы
  {
    const charge = vi.fn(() => ({ ok: true }));
    const send = vi.fn();
    const repo = createFakeRepo();
    const service = createOrderService({ payment: { charge }, mailer: { send }, repo });

    expect(await service.place(order)).toEqual({ status: 'paid' });
    expect(charge).toHaveBeenCalledWith(500);
    expect(repo.findById('o1')).toMatchObject({ status: 'paid', total: 500 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith('ann@x.io', 'Заказ оплачен');
  }

  // отказ: stub отвечает ошибкой
  {
    const send = vi.fn();
    const repo = createFakeRepo();
    const payment = { charge: () => ({ ok: false, reason: 'card_declined' }) };
    const service = createOrderService({ payment, mailer: { send }, repo });

    expect(await service.place(order)).toEqual({ status: 'failed', reason: 'card_declined' });
    expect(repo.findById('o1')?.status).toBe('failed');
    expect(send).not.toHaveBeenCalled();
  }
}
`,
  tests: mutationTests({
    fn: 'testPlaceOrder',
    setup: `
const makeService = (bug = '') => ({ payment, mailer, repo }) => ({
  async place(order) {
    const res = await payment.charge(bug === 'amount' ? order.total * 100 : order.total);
    if (res.ok || bug === 'ignore-fail') {
      if (bug !== 'no-save') repo.save({ ...order, status: 'paid' });
      mailer.send(order.email, 'Заказ оплачен');
      if (bug === 'double-mail') mailer.send(order.email, 'Заказ оплачен');
      return { status: 'paid' };
    }
    repo.save({ ...order, status: bug === 'fail-status' ? 'paid' : 'failed' });
    if (bug === 'mail-on-fail') mailer.send(order.email, 'Заказ оплачен');
    return bug === 'no-reason' ? { status: 'failed' } : { status: 'failed', reason: res.reason };
  },
});
const viaThen = ({ payment, mailer, repo }) => ({
  place: (order) =>
    Promise.resolve(payment.charge(order.total)).then((res) => {
      const status = res.ok ? 'paid' : 'failed';
      repo.save(Object.assign({}, order, { status }));
      if (!res.ok) return { status, reason: res.reason };
      mailer.send(order.email, 'Заказ оплачен');
      return { status };
    }),
});
`,
    correct: [
      { name: 'async/await', impl: 'makeService()' },
      { name: 'цепочка then', impl: 'viaThen' },
    ],
    mutants: [
      { name: 'отказ оплаты игнорируется', impl: "makeService('ignore-fail')" },
      { name: 'письмо уходит при отказе', impl: "makeService('mail-on-fail')" },
      { name: 'при отказе в базе статус paid', impl: "makeService('fail-status')" },
      { name: 'успешный заказ не сохраняется', impl: "makeService('no-save')" },
      { name: 'письмо отправляется дважды', impl: "makeService('double-mail')" },
      { name: 'списывается сумма в 100 раз больше', impl: "makeService('amount')" },
      { name: 'потеряна причина отказа', impl: "makeService('no-reason')" },
    ],
  }),
  hints: [
    'Два сценария — два набора двойников. Stub для payment задаёт сценарий: `{ charge: () => ({ ok: false, reason: "x" }) }`.',
    'Fake-репозиторий: Map внутри, save кладёт, findById читает. Проверяй состояние фейка, а не то, как его вызывали.',
    'Для писем нужен spy: `vi.fn()` и `toHaveBeenCalledTimes(1)` / `not.toHaveBeenCalled()`.',
  ],
});

export const inMemoryRepo = exercise({
  id: 'in-memory-repo',
  title: 'Fake: репозиторий пользователей в памяти',
  level: 'M',
  starter: `
// Fake должен вести себя как настоящая БД — иначе тесты с ним будут врать.
// createUserRepo() → {
//   create({ email, name })  → { id, email, name }  (id: 'u1', 'u2', …)
//                              email уникален: повтор → throw Error('email taken')
//   findById(id)             → копия пользователя или null
//   findByEmail(email)       → копия или null (без учёта регистра)
//   update(id, patch)        → обновлённая копия; нет такого id → throw Error('not found')
//   list()                   → копии всех, в порядке создания
// Важно: наружу отдаём КОПИИ. Изменение объекта снаружи не должно менять «базу».
function createUserRepo() {
  const users = [];
  return {
    create(data) {
      const user = { id: 'u' + (users.length + 1), ...data };
      users.push(user);
      return user;
    },
    findById: (id) => users.find((u) => u.id === id),
    findByEmail: (email) => users.find((u) => u.email === email),
    update(id, patch) {
      const user = users.find((u) => u.id === id);
      Object.assign(user, patch);
      return user;
    },
    list: () => users,
  };
}
`,
  solution: `
function createUserRepo() {
  const users = new Map();
  let seq = 0;
  const copy = (u) => (u ? { ...u } : null);
  const byEmail = (email) => [...users.values()].find((u) => u.email.toLowerCase() === email.toLowerCase());

  return {
    create({ email, name }) {
      if (byEmail(email)) throw new Error('email taken');
      const user = { id: 'u' + ++seq, email, name };
      users.set(user.id, user);
      return copy(user);
    },
    findById: (id) => copy(users.get(id)),
    findByEmail: (email) => copy(byEmail(email)),
    update(id, patch) {
      const user = users.get(id);
      if (!user) throw new Error('not found');
      const next = { ...user, ...patch, id };
      users.set(id, next);
      return copy(next);
    },
    list: () => [...users.values()].map(copy),
  };
}
`,
  tests: `
describe('создание и поиск', () => {
  it('выдаёт последовательные id', () => {
    const repo = createUserRepo();
    expect(repo.create({ email: 'a@x.io', name: 'A' })).toEqual({ id: 'u1', email: 'a@x.io', name: 'A' });
    expect(repo.create({ email: 'b@x.io', name: 'B' }).id).toBe('u2');
  });
  it('findById и findByEmail без учёта регистра', () => {
    const repo = createUserRepo();
    repo.create({ email: 'Ann@X.io', name: 'Ann' });
    expect(repo.findById('u1').name).toBe('Ann');
    expect(repo.findByEmail('ann@x.io').id).toBe('u1');
    expect(repo.findById('nope')).toBeNull();
    expect(repo.findByEmail('nope@x.io')).toBeNull();
  });
  it('email уникален', () => {
    const repo = createUserRepo();
    repo.create({ email: 'a@x.io', name: 'A' });
    expect(() => repo.create({ email: 'A@x.io', name: 'Copy' })).toThrow('email taken');
  });
});
describe('изоляция: наружу — копии', () => {
  it('изменение результата не меняет базу', () => {
    const repo = createUserRepo();
    const created = repo.create({ email: 'a@x.io', name: 'A' });
    created.name = 'HACK';
    repo.findById('u1').name = 'HACK';
    repo.list()[0].name = 'HACK';
    expect(repo.findById('u1').name).toBe('A');
  });
  it('update возвращает копию и не даёт сменить id', () => {
    const repo = createUserRepo();
    repo.create({ email: 'a@x.io', name: 'A' });
    const updated = repo.update('u1', { name: 'B', id: 'evil' });
    expect(updated).toEqual({ id: 'u1', email: 'a@x.io', name: 'B' });
    updated.name = 'HACK';
    expect(repo.list()).toEqual([{ id: 'u1', email: 'a@x.io', name: 'B' }]);
  });
  it('update несуществующего — ошибка', () => {
    expect(() => createUserRepo().update('u9', { name: 'x' })).toThrow('not found');
  });
});
`,
  hints: [
    'Храни пользователей в Map по id и считай id отдельным счётчиком.',
    'Копируй на выходе: `(u) => (u ? { ...u } : null)` — и в create, и в find*, и в list.',
    'В update собери новый объект `{ ...user, ...patch, id }` — так patch не перезапишет id.',
  ],
});
