import { exercise, quiz } from '../../src/data/types';

export const fixtures = exercise({
  id: 'own-fixtures',
  title: '🔧 Фикстуры как в Playwright',
  level: 'S+',
  starter: `
// createTest(definitions) → test(name, body); test.run() → Promise<[{ name, status, error? }]>
// Фикстура: async ({ ...зависимости }, use) => { подготовка; await use(значение); очистка }
// Тело теста и фикстуры объявляют зависимости ДЕСТРУКТУРИЗАЦИЕЙ первого параметра:
//   test('…', async ({ page, user }) => …)  — нужны page и user
// Правила:
//   - создаются только запрошенные фикстуры (и их зависимости), каждая — один раз на тест
//   - зависимости создаются раньше зависящих; очистка — в обратном порядке
//   - очистка выполняется, даже если тест упал
//   - неизвестная фикстура → тест fail с error 'Unknown fixture: имя'
// Подсказка: имена параметров можно достать из fn.toString() — так делает и Playwright.
function createTest(definitions) {
  const tests = [];
  const test = (name, body) => tests.push({ name, body });
  test.run = async () => {
    const results = [];
    for (const t of tests) {
      try {
        await t.body({});
        results.push({ name: t.name, status: 'pass' });
      } catch (e) {
        results.push({ name: t.name, status: 'fail', error: e.message });
      }
    }
    return results;
  };
  return test;
}
`,
  solution: `
// Имена из деструктуризации первого параметра: async ({ page, user }) => … → ['page', 'user']
function paramNames(fn) {
  const match = fn.toString().match(/^[^(]*\\(\\s*\\{([^}]*)\\}/);
  if (!match) return [];
  return match[1].split(',').map((s) => s.split(':')[0].trim()).filter(Boolean);
}

function createTest(definitions) {
  const tests = [];
  const test = (name, body) => tests.push({ name, body });

  test.run = async () => {
    const results = [];
    for (const t of tests) {
      const values = {};
      const teardowns = [];
      const setup = async (name) => {
        if (name in values) return values[name];
        const fixture = definitions[name];
        if (!fixture) throw new Error('Unknown fixture: ' + name);
        const deps = {};
        for (const dep of paramNames(fixture)) deps[dep] = await setup(dep);

        // фикстура «засыпает» на await use(value), пока идёт тест
        let provide;
        const provided = new Promise((resolve) => (provide = resolve));
        let finishTest;
        const testDone = new Promise((resolve) => (finishTest = resolve));
        const running = fixture(deps, async (value) => {
          provide(value);
          await testDone;
        });
        values[name] = await Promise.race([provided, running.then(() => undefined)]);
        teardowns.push(async () => {
          finishTest();
          await running;
        });
        return values[name];
      };

      let error = null;
      try {
        const args = {};
        for (const name of paramNames(t.body)) args[name] = await setup(name);
        await t.body(args);
      } catch (e) {
        error = e;
      }
      for (const teardown of teardowns.reverse()) {
        try {
          await teardown();
        } catch (e) {
          error = error ?? e;
        }
      }
      results.push(error ? { name: t.name, status: 'fail', error: error.message } : { name: t.name, status: 'pass' });
    }
    return results;
  };
  return test;
}
`,
  tests: `
const makeDefs = (log) => ({
  browser: async ({}, use) => {
    log.push('browser:up');
    await use({ kind: 'chromium' });
    log.push('browser:down');
  },
  page: async ({ browser }, use) => {
    log.push('page:up');
    await use({ browser, url: 'about:blank' });
    log.push('page:down');
  },
  user: async ({}, use) => {
    log.push('user:up');
    await use({ name: 'Ann' });
    log.push('user:down');
  },
});

it('создаёт зависимости по деструктуризации и чистит в обратном порядке', async () => {
  const log = [];
  const test = createTest(makeDefs(log));
  let seen;
  test('открывает страницу', async ({ page }) => {
    seen = page;
    log.push('test');
  });
  expect(await test.run()).toEqual([{ name: 'открывает страницу', status: 'pass' }]);
  expect(seen).toEqual({ browser: { kind: 'chromium' }, url: 'about:blank' });
  expect(log).toEqual(['browser:up', 'page:up', 'test', 'page:down', 'browser:down']);
});
it('ленивость: незапрошенные фикстуры не создаются', async () => {
  const log = [];
  const test = createTest(makeDefs(log));
  test('только пользователь', async ({ user }) => log.push('hi ' + user.name));
  await test.run();
  expect(log).toEqual(['user:up', 'hi Ann', 'user:down']);
});
it('одна фикстура на тест, даже если нужна нескольким', async () => {
  const log = [];
  const test = createTest(makeDefs(log));
  test('обе', async ({ page, browser }) => expect(page.browser).toBe(browser));
  expect((await test.run())[0].status).toBe('pass');
  expect(log.filter((l) => l === 'browser:up')).toHaveLength(1);
});
it('очистка после упавшего теста; свежие фикстуры на каждый тест', async () => {
  const log = [];
  const test = createTest(makeDefs(log));
  test('падает', async ({ user }) => {
    throw new Error('boom');
  });
  test('второй', async ({ user }) => {});
  expect(await test.run()).toEqual([
    { name: 'падает', status: 'fail', error: 'boom' },
    { name: 'второй', status: 'pass' },
  ]);
  expect(log).toEqual(['user:up', 'user:down', 'user:up', 'user:down']);
});
it('неизвестная фикстура', async () => {
  const test = createTest({});
  test('x', async ({ db }) => {});
  expect(await test.run()).toEqual([{ name: 'x', status: 'fail', error: 'Unknown fixture: db' }]);
});
`,
  hints: [
    'Имена: `fn.toString().match(/^[^(]*\\(\\s*\\{([^}]*)\\}/)` и split по запятой.',
    'Фикстура должна «замереть» на `await use(value)`, пока идёт тест. Дай ей use, который отдаёт value наружу (resolve одного промиса) и ждёт другой промис — «тест закончился».',
    'Очистка = разрешить «тест закончился» и дождаться завершения функции фикстуры. Делай это в обратном порядке создания.',
  ],
});

export const shards = exercise({
  id: 'balance-shards',
  title: 'Шардинг тестов по длительности',
  level: 'M',
  starter: `
// assignShards(files, total) — разложить тестовые файлы по total джобам CI так,
// чтобы самая долгая джоба была как можно короче.
//   files: [{ name, ms }] — длительность из прошлого прогона
//   → массив из total массивов имён
// Жадный алгоритм LPT: сортируем по убыванию длительности (при равенстве — по имени),
// каждый файл кладём в джобу с наименьшей суммой (при равенстве — с меньшим номером).
// Внутри джобы имена — в порядке добавления.
function assignShards(files, total) {
  const shards = Array.from({ length: total }, () => []);
  files.forEach((f, i) => shards[i % total].push(f.name));
  return shards;
}
`,
  solution: `
function assignShards(files, total) {
  const shards = Array.from({ length: total }, () => ({ names: [], ms: 0 }));
  const sorted = [...files].sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name));
  for (const file of sorted) {
    let target = shards[0];
    for (const shard of shards) if (shard.ms < target.ms) target = shard;
    target.names.push(file.name);
    target.ms += file.ms;
  }
  return shards.map((s) => s.names);
}
`,
  tests: `
const sum = (files, names) => names.reduce((s, n) => s + files.find((f) => f.name === n).ms, 0);

it('большие файлы не оказываются в одной джобе', () => {
  const files = [
    { name: 'a', ms: 10 }, { name: 'b', ms: 10 }, { name: 'c', ms: 10 },
    { name: 'checkout', ms: 60 }, { name: 'search', ms: 50 }, { name: 'd', ms: 10 },
  ];
  expect(assignShards(files, 2)).toEqual([['checkout', 'b', 'd'], ['search', 'a', 'c']]);
});
it('максимальная джоба близка к идеалу', () => {
  const files = Array.from({ length: 20 }, (_, i) => ({ name: 'f' + String(i).padStart(2, '0'), ms: (i * 37) % 91 + 5 }));
  const shards = assignShards(files, 4);
  const loads = shards.map((names) => sum(files, names));
  const ideal = files.reduce((s, f) => s + f.ms, 0) / 4;
  expect(Math.max(...loads)).toBeLessThan(ideal * 1.1);
  expect(shards.flat().sort()).toEqual(files.map((f) => f.name).sort());
});
it('джоб больше, чем файлов', () => {
  expect(assignShards([{ name: 'x', ms: 5 }], 3)).toEqual([['x'], [], []]);
});
it('исходный массив не меняется', () => {
  const files = [{ name: 'b', ms: 1 }, { name: 'a', ms: 2 }];
  assignShards(files, 2);
  expect(files.map((f) => f.name)).toEqual(['b', 'a']);
});
`,
  hints: [
    'Скопируй и отсортируй: `[...files].sort((a, b) => b.ms - a.ms || a.name.localeCompare(b.name))`.',
    'Держи у каждой джобы сумму миллисекунд. Для каждого файла найди джобу с минимальной суммой (первую из равных).',
  ],
});

export const flakyQuiz = quiz({
  id: 'flaky-e2e',
  question: 'E2E-тест падает в CI примерно в 1 из 20 прогонов. Что делать в первую очередь?',
  options: [
    { text: 'Включить trace: "on-first-retry", дождаться падения и открыть трассу: снимки DOM, сеть и консоль на каждом шаге покажут, чего тест не дождался', correct: true, explain: 'Типичные причины: проверка без авто-ожидания, зависимость от порядка или данных другого теста, анимации, гонка с сетью, время и часовой пояс.' },
    { text: 'Поставить retries: 3 и забыть', explain: 'Ретраи прячут проблему. Они полезны как временная мера с пометкой flaky в отчёте, но не как решение.' },
    { text: 'Добавить waitForTimeout(3000) перед проверкой', explain: 'Сделает тест медленнее, а падения — реже, но не исчезнут.' },
  ],
});
