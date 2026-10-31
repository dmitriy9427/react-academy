import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const transferTests = exercise({
  id: 'fake-instead-of-mock',
  title: 'Заменить моки на fake',
  kind: 'bug',
  level: 'S',
  starter: `
// createBank(accounts) — сервис переводов. accounts — хранилище с интерфейсом:
//   get(id) → { id, balance } | null
//   save(account)                       — записать счёт целиком
//   update(id, patch)                   — частичное обновление (одна из реализаций банка пользуется им)
// bank.transfer(from, to, amount):
//   amount > 0, иначе Error('bad amount'); нет счёта → Error('no account'); from === to → Error('same account')
//   не хватает денег → Error('insufficient funds'), балансы не меняются
//   иначе списать с from и зачислить на to
//
// Этот тест проверяет моки, а не перевод: он знает, что банк вызывает save, и в каком порядке.
// Вторая (правильная) реализация банка вызывает update — и тест падает. А баги он пропускает.
// Перепиши тест на fake-хранилище в памяти и проверяй БАЛАНСЫ.
function testTransfer(createBank) {
  const accounts = {
    get: vi.fn((id) => ({ id, balance: 100 })),
    save: vi.fn(),
    update: vi.fn(),
  };
  createBank(accounts).transfer('a', 'b', 30);
  expect(accounts.save).toHaveBeenNthCalledWith(1, { id: 'a', balance: 70 });
  expect(accounts.save).toHaveBeenNthCalledWith(2, { id: 'b', balance: 130 });
}
`,
  solution: `
function createFakeAccounts(initial) {
  const rows = new Map(Object.entries(initial).map(([id, balance]) => [id, { id, balance }]));
  return {
    get: (id) => (rows.has(id) ? { ...rows.get(id) } : null),
    save: (account) => void rows.set(account.id, { ...account }),
    update: (id, patch) => void rows.set(id, { ...rows.get(id), ...patch }),
    balances: () => Object.fromEntries([...rows].map(([id, a]) => [id, a.balance])),
  };
}

function testTransfer(createBank) {
  // успешный перевод
  const accounts = createFakeAccounts({ a: 100, b: 50 });
  const bank = createBank(accounts);
  bank.transfer('a', 'b', 30);
  expect(accounts.balances()).toEqual({ a: 70, b: 80 });

  // все деньги — можно; больше — нельзя, и ничего не меняется
  bank.transfer('a', 'b', 70);
  expect(accounts.balances()).toEqual({ a: 0, b: 150 });
  expect(() => bank.transfer('a', 'b', 1)).toThrow('insufficient funds');
  expect(accounts.balances()).toEqual({ a: 0, b: 150 });

  // валидация
  expect(() => bank.transfer('b', 'a', 0)).toThrow('bad amount');
  expect(() => bank.transfer('b', 'a', -5)).toThrow('bad amount');
  expect(() => bank.transfer('b', 'zzz', 5)).toThrow('no account');
  expect(() => bank.transfer('b', 'b', 5)).toThrow('same account');
  expect(accounts.balances()).toEqual({ a: 0, b: 150 });
}
`,
  tests: mutationTests({
    fn: 'testTransfer',
    setup: `
const viaSave = (bug = '') => (accounts) => ({
  transfer(from, to, amount) {
    if (!(amount > 0) && bug !== 'negative') throw new Error('bad amount');
    if (from === to && bug !== 'same') throw new Error('same account');
    const a = accounts.get(from);
    const b = accounts.get(to);
    if (!a || !b) throw new Error('no account');
    const enough = bug === 'strict' ? a.balance > amount : a.balance >= amount;
    if (!enough && bug !== 'overdraft') throw new Error('insufficient funds');
    accounts.save({ ...a, balance: a.balance - amount });
    if (bug !== 'no-credit') accounts.save({ ...b, balance: b.balance + amount });
  },
});
const viaUpdate = (accounts) => ({
  transfer(from, to, amount) {
    if (typeof amount !== 'number' || amount <= 0) throw new Error('bad amount');
    if (from === to) throw new Error('same account');
    const [a, b] = [to, from].reverse().map((id) => accounts.get(id));
    if (!a || !b) throw new Error('no account');
    if (a.balance < amount) throw new Error('insufficient funds');
    accounts.update(b.id, { balance: b.balance + amount });
    accounts.update(a.id, { balance: a.balance - amount });
  },
});
`,
    correct: [
      { name: 'через save', impl: 'viaSave()' },
      { name: 'через update, в другом порядке', impl: 'viaUpdate' },
    ],
    mutants: [
      { name: 'уходит в минус', impl: "viaSave('overdraft')" },
      { name: 'нельзя перевести все деньги', impl: "viaSave('strict')" },
      { name: 'получатель ничего не получает', impl: "viaSave('no-credit')" },
      { name: 'отрицательная сумма разрешена', impl: "viaSave('negative')" },
      { name: 'перевод самому себе разрешён', impl: "viaSave('same')" },
    ],
  }),
  hints: [
    'Fake-хранилище: Map счетов, get отдаёт копию, save и update пишут. Добавь себе вспомогательный `balances()`.',
    'Проверяй итоговые балансы, а не то, какие методы вызваны: тогда обе правильные реализации пройдут.',
    'Граница: перевод ровно всего баланса разрешён. И после ошибки балансы не должны измениться.',
  ],
});

export const queryClientQuiz = quiz({
  id: 'fresh-query-client',
  question: 'Тесты компонентов с TanStack Query проходят по одному, а вместе падают: второй тест видит данные первого. Что исправить?',
  options: [
    { text: 'Создавать новый QueryClient на каждый тест (в кастомном render) с retry: false — кэш не будет общим', correct: true, explain: 'Общий QueryClient — общий кэш между тестами. Плюс `retry: false`, иначе тест ошибки ждёт три повтора с экспоненциальной задержкой.' },
    { text: 'Мокать useQuery через vi.mock', explain: 'Тогда тест проверяет мок, а не работу компонента с запросами. Лучше настоящий QueryClient + MSW.' },
    { text: 'Увеличить таймаут теста', explain: 'Дело не во времени, а в общем состоянии.' },
  ],
});

export const antipatternQuiz = quiz({
  id: 'mock-antipatterns',
  question: 'Какие из этих тестов — антипаттерны? (несколько ответов)',
  options: [
    { text: '`vi.mock("./utils")` у функции форматирования даты, которую использует компонент', correct: true, explain: 'Чистую быструю функцию мокать незачем: мок только отвязывает тест от реального поведения.' },
    { text: 'Тест: `getPrice.mockReturnValue(100); expect(getPrice()).toBe(100)`', correct: true, explain: 'Тест проверяет мок, а не код. Классический «тест мока».' },
    { text: 'Компонент + настоящий стор + MSW на сеть', explain: 'Это хороший интеграционный тест: замокана только внешняя граница.' },
    { text: '`expect(setState).toHaveBeenCalledWith(...)` для внутреннего useState компонента', correct: true, explain: 'Деталь реализации. Проверяй, что видно на экране после действия.' },
    { text: 'Шпион на analytics.track с проверкой события', explain: 'Отправка события — внешний эффект, его проверка вызова уместна.' },
  ],
});
