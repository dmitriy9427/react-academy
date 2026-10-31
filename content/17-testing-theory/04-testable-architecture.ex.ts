import { exercise, quiz } from '../../src/data/types';

export const digestScheduler = exercise({
  id: 'digest-scheduler-di',
  title: 'Сделать код тестируемым: внедрение зависимостей',
  level: 'S',
  starter: `
// Сервис планирует ежедневную рассылку пользователю.
// Правило: следующий запуск — ближайшие user.hourUTC:00:00 (UTC) строго ПОСЛЕ текущего момента,
// плюс случайный сдвиг 0–59 секунд, чтобы рассылки не били в сервер одновременно.
//
// Сейчас код невозможно протестировать: он сам берёт Date.now(), Math.random() и fetch.
// Переделай:
//   computeNextRun(nowMs, hourUTC, jitterSec) — ЧИСТАЯ функция, только расчёт
//   createDigestScheduler({ now, random, sendRequest }) → {
//     nextRun(user)   — computeNextRun(now(), user.hourUTC, Math.floor(random() * 60))
//     async schedule(user) — await sendRequest('POST', '/digests', { userId: user.id, at }) и вернуть at
//   }
const DAY = 24 * 60 * 60 * 1000;

function createDigestScheduler() {
  return {
    nextRun(user) {
      const now = Date.now();
      const d = new Date(now);
      d.setUTCHours(user.hourUTC, 0, 0, 0);
      let at = d.getTime();
      if (at <= now) at += DAY;
      return at + Math.floor(Math.random() * 60) * 1000;
    },
    async schedule(user) {
      const at = this.nextRun(user);
      await fetch('/digests', { method: 'POST', body: JSON.stringify({ userId: user.id, at }) });
      return at;
    },
  };
}
`,
  solution: `
const DAY = 24 * 60 * 60 * 1000;

// Функциональное ядро: никаких часов, случайности и сети — только аргументы
function computeNextRun(nowMs, hourUTC, jitterSec) {
  const d = new Date(nowMs);
  d.setUTCHours(hourUTC, 0, 0, 0);
  let at = d.getTime();
  if (at <= nowMs) at += DAY;
  return at + jitterSec * 1000;
}

// Императивная оболочка: собирает зависимости и вызывает ядро
function createDigestScheduler({ now, random, sendRequest }) {
  const nextRun = (user) => computeNextRun(now(), user.hourUTC, Math.floor(random() * 60));
  return {
    nextRun,
    async schedule(user) {
      const at = nextRun(user);
      await sendRequest('POST', '/digests', { userId: user.id, at });
      return at;
    },
  };
}
`,
  tests: `
const at = (iso) => new Date(iso).getTime();

describe('computeNextRun — чистая функция', () => {
  it('сегодня, если час ещё не наступил', () => {
    expect(computeNextRun(at('2026-03-10T05:30:00Z'), 9, 0)).toBe(at('2026-03-10T09:00:00Z'));
  });
  it('завтра, если час уже прошёл', () => {
    expect(computeNextRun(at('2026-03-10T10:00:00Z'), 9, 0)).toBe(at('2026-03-11T09:00:00Z'));
  });
  it('ровно в момент запуска — уже следующий день', () => {
    expect(computeNextRun(at('2026-03-10T09:00:00Z'), 9, 0)).toBe(at('2026-03-11T09:00:00Z'));
  });
  it('добавляет сдвиг в секундах', () => {
    expect(computeNextRun(at('2026-03-10T05:00:00Z'), 9, 59)).toBe(at('2026-03-10T09:00:59Z'));
  });
  it('переход через месяц и год', () => {
    expect(computeNextRun(at('2026-12-31T23:00:00Z'), 0, 0)).toBe(at('2027-01-01T00:00:00Z'));
  });
});

describe('createDigestScheduler — зависимости снаружи', () => {
  const deps = (over = {}) => ({
    now: () => at('2026-03-10T05:00:00Z'),
    random: () => 0.5,
    sendRequest: vi.fn(async () => ({ ok: true })),
    ...over,
  });

  it('nextRun берёт время и случайность из зависимостей', () => {
    const s = createDigestScheduler(deps());
    expect(s.nextRun({ id: 'u1', hourUTC: 9 })).toBe(at('2026-03-10T09:00:30Z'));
  });
  it('random() = 0.999 → сдвиг 59 секунд, не 60', () => {
    const s = createDigestScheduler(deps({ random: () => 0.999 }));
    expect(s.nextRun({ id: 'u1', hourUTC: 9 })).toBe(at('2026-03-10T09:00:59Z'));
  });
  it('schedule отправляет запрос и возвращает время', async () => {
    const d = deps();
    const result = await createDigestScheduler(d).schedule({ id: 'u7', hourUTC: 9 });
    expect(result).toBe(at('2026-03-10T09:00:30Z'));
    expect(d.sendRequest).toHaveBeenCalledWith('POST', '/digests', { userId: 'u7', at: result });
  });
  it('ошибка сети пробрасывается', async () => {
    const d = deps({ sendRequest: async () => { throw new Error('offline'); } });
    await expect(createDigestScheduler(d).schedule({ id: 'u1', hourUTC: 9 })).rejects.toThrow('offline');
  });
});
`,
  hints: [
    'Вынеси расчёт в `computeNextRun(nowMs, hourUTC, jitterSec)` — он получает всё аргументами и ничего не вызывает.',
    'Фабрика принимает `{ now, random, sendRequest }` и использует их вместо Date.now, Math.random и fetch.',
    'Граница «ровно в момент запуска»: условие `at <= nowMs`, а не `<`.',
  ],
});

export const diQuiz = quiz({
  id: 'di-vs-mock',
  question: 'Код делает `import { db } from "./db"` и вызывает `db.query(...)`. Как протестировать без настоящей базы — и что лучше на длинной дистанции?',
  options: [
    { text: 'Можно `vi.mock("./db")`, но лучше передавать репозиторий параметром (DI): тогда тест не зависит от путей модулей и hoisting, а fake переиспользуется', correct: true, explain: 'vi.mock — инструмент для кода, который нельзя или дорого переделать. Для своего кода явные зависимости проще и надёжнее.' },
    { text: 'Только поднимать настоящую базу', explain: 'Для интеграционных тестов репозитория — да (в Docker). Для бизнес-логики выше — избыточно.' },
    { text: 'Переопределить глобальную переменную db', explain: 'ESM-импорты — живые привязки только для чтения, их нельзя присвоить снаружи.' },
  ],
});
