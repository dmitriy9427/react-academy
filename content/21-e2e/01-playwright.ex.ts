import { exercise, quiz } from '../../src/data/types';

export const pollExpect = exercise({
  id: 'web-first-poll',
  title: '🔧 Web-first assertion: повторять до успеха',
  level: 'S',
  starter: `
// expectEventually(check, { timeout = 5000, intervals = [100, 250, 500, 1000] } = {})
//   check — функция, которая бросает, пока условие не выполнено (обычная проверка expect)
//   вызывает check сразу; если бросил — ждёт следующий интервал из списка (последний повторяется) и пробует снова
//   как только check не бросил — промис выполняется со значением, которое вернул check
//   если к моменту timeout check всё ещё бросает — отклонить ПОСЛЕДНЕЙ ошибкой check,
//     дополнив сообщение: 'Timeout 5000ms: ' + message
//   последняя попытка — не позже момента timeout (не ждать дольше, чем осталось)
// Используй setTimeout — тесты гоняют время фейковыми таймерами.
async function expectEventually(check, options = {}) {
  await new Promise((r) => setTimeout(r, 1000));
  return check();
}
`,
  solution: `
async function expectEventually(check, { timeout = 5000, intervals = [100, 250, 500, 1000] } = {}) {
  const start = Date.now();
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  for (let attempt = 0; ; attempt++) {
    try {
      return await check();
    } catch (error) {
      const left = timeout - (Date.now() - start);
      if (left <= 0) {
        error.message = 'Timeout ' + timeout + 'ms: ' + error.message;
        throw error;
      }
      await sleep(Math.min(intervals[Math.min(attempt, intervals.length - 1)], left));
    }
  }
}
`,
  tests: `
beforeEach(() => vi.useFakeTimers());

it('успех с первого раза — без ожидания', async () => {
  const check = vi.fn(() => 'ok');
  await expect(expectEventually(check)).resolves.toBe('ok');
  expect(check).toHaveBeenCalledTimes(1);
});
it('интервалы 100, 250, 500, 1000, 1000…', async () => {
  const times = [];
  const start = Date.now();
  let done = false;
  const check = () => {
    times.push(Date.now() - start);
    if (!done) throw new Error('not yet');
    return 'visible';
  };
  const p = expectEventually(check);
  await vi.advanceTimersByTimeAsync(2000);
  expect(times).toEqual([0, 100, 350, 850, 1850]);
  done = true;
  await vi.advanceTimersByTimeAsync(1000);
  await expect(p).resolves.toBe('visible');
});
it('таймаут: последняя ошибка с пометкой', async () => {
  let n = 0;
  const p = expectEventually(() => { throw new Error('attempt ' + ++n); }, { timeout: 1000 });
  p.catch(() => {});
  await vi.advanceTimersByTimeAsync(1000);
  await expect(p).rejects.toThrow(/^Timeout 1000ms: attempt \\d+$/);
  expect(n).toBe(5); // 0, 100, 350, 850, 1000 — последняя попытка ровно в момент таймаута
});
it('свои интервалы и async-проверка', async () => {
  let ready = false;
  setTimeout(() => (ready = true), 30);
  const p = expectEventually(async () => {
    if (!ready) throw new Error('wait');
    return 42;
  }, { intervals: [10] });
  await vi.advanceTimersByTimeAsync(40);
  await expect(p).resolves.toBe(42);
});
`,
  hints: [
    'Цикл: try { return await check() } catch → посчитать, сколько осталось до таймаута.',
    'Интервал попытки n: `intervals[Math.min(n, intervals.length - 1)]` — последний повторяется.',
    'Спи не дольше оставшегося: `Math.min(interval, left)`. Если осталось ≤ 0 — дополни сообщение и брось ошибку.',
  ],
});

export const locatorQuiz = quiz({
  id: 'playwright-locators',
  question: 'Какой локатор Playwright самый устойчивый для кнопки «Оформить заказ»?',
  options: [
    { text: "page.getByRole('button', { name: 'Оформить заказ' })", correct: true, explain: 'Как в Testing Library: роль + доступное имя. Переживает редизайн, ловит проблемы доступности.' },
    { text: "page.locator('#root > div:nth-child(3) .btn-primary')", explain: 'Привязан к структуре DOM и классам — сломается при любой правке вёрстки.' },
    { text: "page.locator('xpath=//button[2]')", explain: 'Позиция кнопки — деталь реализации.' },
    { text: "page.getByTestId('checkout')", explain: 'Устойчив, но не проверяет то, что видит пользователь. Хороший запасной вариант, не первый.' },
  ],
});

export const actionabilityQuiz = quiz({
  id: 'actionability',
  question: 'Что Playwright проверяет перед `locator.click()`? (несколько ответов)',
  options: [
    { text: 'Элемент прикреплён к DOM и локатор находит ровно один элемент (strict mode)', correct: true, explain: 'Если элементов несколько — ошибка strict mode violation, а не клик по первому.' },
    { text: 'Видим, стабилен (не двигается два кадра анимации подряд) и включён (не disabled)', correct: true, explain: 'Поэтому клик по кнопке во время анимации появления модалки не промахивается.' },
    { text: 'Получает события: в точке клика нет другого элемента сверху (оверлей, тост)', correct: true, explain: 'Если сверху оверлей — Playwright ждёт и в логе пишет, какой элемент перехватывает клик.' },
    { text: 'Что прошло 500 мс после загрузки страницы', explain: 'Фиксированных ожиданий нет — только проверка условий с повторами.' },
  ],
});
