import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Многоокенные алерты (пороги 14,4 / 6 / 1; окна 1 ч + 5 мин, 6 ч + 30 мин, 3 дня + 6 ч; короткое окно = 1/12 длинного)
// сверены с Google SRE Workbook, глава «Alerting on SLOs», таблица 5-8 (SLO 99,9 % за 30 дней). Лаба прогнана на Node 24.12.
// Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// errorBudget
// ---------------------------------------------------------------------------

export const errorBudgetExercise = exercise({
  id: 'obs-error-budget',
  title: 'errorBudget: сколько ошибок мы ещё можем себе позволить',
  level: 'J',
  starter: String.raw`
// SLO (цель по надёжности) говорит, какая доля запросов должна быть удачной. Например, 99,9 %: из каждой 1000 запросов
// можно «потерять» 1. Эти разрешённые потери и называются БЮДЖЕТОМ ОШИБОК: пока он не кончился, мы укладываемся в цель.
//
// errorBudget(slo, total, bad) -> { allowed, remaining, spent, violated }
//   slo   — цель долей от единицы (0.999 означает 99,9 %), от 0 до 1 включительно
//   total — сколько запросов было за период, bad — сколько из них плохих (0 <= bad <= total)
//   allowed   — сколько плохих запросов разрешено: total * (1 - slo), округлить до 6 знаков после запятой
//               (Math.round(x * 1e6) / 1e6) — иначе 1000000 * (1 - 0.999) даст 1000.0000000000009
//   remaining — allowed - bad, тоже с округлением до 6 знаков; бывает отрицательным (бюджет перерасходован)
//   spent     — какая доля бюджета потрачена: bad / allowed, округлить до 6 знаков. Если allowed равен 0:
//               0 при bad = 0 и Infinity при bad > 0
//   violated  — true, если плохих запросов БОЛЬШЕ разрешённого (bad > allowed). Ровно столько, сколько разрешено, — ещё не нарушение.
//   Неверные входы (slo вне [0, 1], total < 0, bad < 0, bad > total) — бросить RangeError.
//
// Пример. slo = 0.999, total = 1 000 000, bad = 250 → allowed 1000, remaining 750, spent 0.25, violated false.
//        bad = 1500 → remaining -500, spent 1.5, violated true.

function errorBudget(slo, total, bad) {
  return null;
}
`,
  solution: String.raw`
function errorBudget(slo, total, bad) {
  if (!(slo >= 0 && slo <= 1) || total < 0 || bad < 0 || bad > total) throw new RangeError('bad input');
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const allowed = r6(total * (1 - slo));
  return {
    allowed,
    remaining: r6(allowed - bad),
    spent: allowed === 0 ? (bad > 0 ? Infinity : 0) : r6(bad / allowed),
    violated: bad > allowed,
  };
}
`,
  tests: String.raw`
it('пример из условия', () => {
  expect(errorBudget(0.999, 1000000, 250)).toEqual({ allowed: 1000, remaining: 750, spent: 0.25, violated: false });
  expect(errorBudget(0.999, 1000000, 1500)).toEqual({ allowed: 1000, remaining: -500, spent: 1.5, violated: true });
});
it('ровно в бюджет — не нарушение', () => {
  expect(errorBudget(0.999, 1000000, 1000)).toEqual({ allowed: 1000, remaining: 0, spent: 1, violated: false });
});
it('на один плохой запрос больше — нарушение', () => {
  const r = errorBudget(0.999, 1000000, 1001);
  expect(r.violated).toBe(true);
  expect(r.remaining).toBe(-1);
});
it('другая цель: 99 % от 200 запросов', () => {
  expect(errorBudget(0.99, 200, 1)).toEqual({ allowed: 2, remaining: 1, spent: 0.5, violated: false });
});
it('дробный бюджет не округляется до целого', () => {
  const r = errorBudget(0.99, 150, 1);
  expect(r.allowed).toBe(1.5);
  expect(r.remaining).toBe(0.5);
  expect(r.spent).toBe(0.666667);
});
it('нет запросов — нет трат', () => {
  expect(errorBudget(0.999, 0, 0)).toEqual({ allowed: 0, remaining: 0, spent: 0, violated: false });
});
it('цель 100 %: бюджета нет, любая ошибка — нарушение', () => {
  expect(errorBudget(1, 10, 0)).toEqual({ allowed: 0, remaining: 0, spent: 0, violated: false });
  expect(errorBudget(1, 10, 1)).toEqual({ allowed: 0, remaining: -1, spent: Infinity, violated: true });
});
it('цель 0 %: бюджет — все запросы', () => {
  expect(errorBudget(0, 10, 10)).toEqual({ allowed: 10, remaining: 0, spent: 1, violated: false });
});
it('ошибки в аргументах', () => {
  expect(() => errorBudget(1.1, 10, 0)).toThrow(RangeError);
  expect(() => errorBudget(-0.1, 10, 0)).toThrow(RangeError);
  expect(() => errorBudget(0.9, -1, 0)).toThrow(RangeError);
  expect(() => errorBudget(0.9, 10, -1)).toThrow(RangeError);
  expect(() => errorBudget(0.9, 10, 11)).toThrow(RangeError);
  expect(() => errorBudget(NaN, 10, 0)).toThrow(RangeError);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое бюджет', text: 'Цель 99,9 % — это обещание, что **не больше 0,1 %** запросов будут плохими. Эти 0,1 % и есть бюджет: его можно тратить на релизы, эксперименты и поломки. Кончился — выкладки замораживают и чинят надёжность.' },
      { title: 'Сколько разрешено', text: 'Разрешённая доля — `1 - slo`. Умножаем на число запросов: для `0.999` и миллиона запросов получаем 1000 плохих. Из-за двоичных дробей `1 - 0.999` не ровно `0.001`, поэтому округляем до 6 знаков.', code: 'const allowed = r6(total * (1 - slo));' },
      { title: 'Сколько осталось', text: '`remaining = allowed - bad`. Если плохих больше разрешённого, число станет отрицательным — это нормально и полезно: видно, насколько вышли за цель.' },
      { title: 'Доля потраченного и граница', text: '`spent = bad / allowed` (0,25 — четверть бюджета). Если `allowed` равен нулю, делить нельзя: при цели 100 % любая ошибка тратит «бесконечность». Нарушение — строго `bad > allowed`: ровно 1000 из 1000 разрешённых цель ещё держит.', code: 'violated: bad > allowed' },
    ],
    mistakes: [
      'Считать нарушением `bad >= allowed`: при ровно 99,9 % цель выполнена.',
      'Не округлять: `1000000 * (1 - 0.999)` равно `1000.0000000000009`, и сравнения с тысячей ведут себя странно.',
      'Делить на ноль при цели 100 %: получится `NaN` вместо понятного `Infinity`.',
    ],
  },
  hints: [
    'Разрешённая доля плохих запросов — `1 - slo`; умножьте на `total`.',
    'Округление: `Math.round(x * 1e6) / 1e6`. Применяйте его к `allowed`, `remaining` и `spent`.',
    '`spent` при `allowed === 0` обработайте отдельной веткой, до деления.',
  ],
});

// ---------------------------------------------------------------------------
// burnRate
// ---------------------------------------------------------------------------

export const burnRateExercise = exercise({
  id: 'obs-burn-rate',
  title: 'burnRate: во сколько раз быстрее нормы горит бюджет',
  level: 'M',
  starter: String.raw`
// Процент ошибок сам по себе мало говорит: 0,5 % плохих запросов — это много или мало? Зависит от цели. Поэтому смотрят на
// СКОРОСТЬ СЖИГАНИЯ (burn rate): во сколько раз доля плохих запросов больше той, что разрешена целью.
//   burn rate 1 — бюджет к концу периода (30 дней) закончится ровно вовремя; 2 — вдвое быстрее (за 15 дней); 10 — за 3 дня.
//
// burnRate(slo, total, bad) -> число
//   slo — цель долей от единицы (0.999), total — запросов в окне, bad — плохих в окне.
//   Результат = (bad / total) / (1 - slo), округлённый до 6 знаков после запятой (Math.round(x * 1e6) / 1e6).
//   total равен 0 (данных нет) → 0.
//   slo равен 1 (бюджета нет): 0 при bad = 0 и Infinity при bad > 0.
//   Неверные входы (slo вне [0, 1], total < 0, bad < 0, bad > total) → RangeError.
//
// Пример. slo = 0.999 (разрешено 0,1 % = 0.001). За окно 10 000 запросов, 144 плохих: доля 0.0144, делим на 0.001 → 14.4.

function burnRate(slo, total, bad) {
  return null;
}
`,
  solution: String.raw`
function burnRate(slo, total, bad) {
  if (!(slo >= 0 && slo <= 1) || total < 0 || bad < 0 || bad > total) throw new RangeError('bad input');
  if (total === 0) return 0;
  if (slo === 1) return bad > 0 ? Infinity : 0;
  return Math.round(((bad / total) / (1 - slo)) * 1e6) / 1e6;
}
`,
  tests: String.raw`
it('пример из условия', () => {
  expect(burnRate(0.999, 10000, 144)).toBe(14.4);
});
it('ровно в норму — 1', () => {
  expect(burnRate(0.999, 10000, 10)).toBe(1);
  expect(burnRate(0.99, 100, 1)).toBe(1);
});
it('без ошибок — 0', () => {
  expect(burnRate(0.999, 5000, 0)).toBe(0);
});
it('все запросы плохие: скорость равна 1 / (1 - slo)', () => {
  expect(burnRate(0.999, 100, 100)).toBe(1000);
  expect(burnRate(0.99, 100, 100)).toBe(100);
});
it('одна и та же доля ошибок при разных целях — разная скорость', () => {
  expect(burnRate(0.99, 1000, 5)).toBe(0.5);
  expect(burnRate(0.999, 1000, 5)).toBe(5);
  expect(burnRate(0.9999, 1000, 5)).toBe(50);
});
it('результат округлён до 6 знаков', () => {
  expect(burnRate(0.99, 300, 1)).toBe(0.333333);
});
it('нет данных — 0', () => {
  expect(burnRate(0.999, 0, 0)).toBe(0);
});
it('цель 0 %: границы допустимы', () => {
  expect(burnRate(0, 10, 5)).toBe(0.5);
});
it('цель 100 %', () => {
  expect(burnRate(1, 10, 0)).toBe(0);
  expect(burnRate(1, 10, 1)).toBe(Infinity);
});
it('ошибки в аргументах', () => {
  expect(() => burnRate(1.5, 10, 1)).toThrow(RangeError);
  expect(() => burnRate(-1, 10, 1)).toThrow(RangeError);
  expect(() => burnRate(0.9, -1, 0)).toThrow(RangeError);
  expect(() => burnRate(0.9, 10, -1)).toThrow(RangeError);
  expect(() => burnRate(0.9, 10, 11)).toThrow(RangeError);
});
it('связь с бюджетом: при скорости b бюджет 30 дней кончается за 30 / b дней', () => {
  const b = burnRate(0.999, 1000, 20);
  expect(b).toBe(20);
  expect(30 / b).toBe(1.5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем отношение, а не процент', text: 'Для цели 99 % процент ошибок 0,5 % — это половина нормы, а для цели 99,9 % — пятикратное превышение. Делим долю плохих запросов на разрешённую долю — и получаем число, которое значит одно и то же для любой цели.' },
      { title: 'Считаем на числах', text: 'Окно: 10 000 запросов, 144 плохих. Доля плохих: `144 / 10000 = 0.0144`. Разрешено `1 - 0.999 = 0.001`. Скорость: `0.0144 / 0.001 = 14.4`. Если держаться такого темпа, бюджет на 30 дней кончится за `30 / 14.4`, то есть примерно за 2 дня.', code: 'const rate = bad / total;\nreturn rate / (1 - slo);' },
      { title: 'Особые случаи', text: 'Нет запросов — нет данных, скорость 0 (а не `NaN` от деления `0/0`). Цель 100 % делит на ноль: ошибок нет — 0, есть — `Infinity`.' },
      { title: 'Округление', text: '`0.0144 / 0.001` в двоичных дробях даёт `14.399999999999999`. Дальше мы будем сравнивать скорость с порогом 14,4, и без округления до 6 знаков алерт мог бы не сработать из-за хвоста в 15-м знаке.', code: 'Math.round(x * 1e6) / 1e6' },
    ],
    mistakes: [
      'Сравнивать с порогом сырой результат деления: `14.399999999999999 >= 14.4` — `false`.',
      'Делить на `total` без проверки на ноль: в тихий час окно может быть пустым.',
      'Считать скорость как долю ошибок в процентах: она должна быть относительной к цели.',
    ],
  },
  hints: [
    'Доля плохих в окне — `bad / total`; разрешённая — `1 - slo`; скорость — их отношение.',
    'Сначала проверьте вход (RangeError), затем `total === 0` и `slo === 1`, и только потом делите.',
    'Округлите итог: `Math.round(x * 1e6) / 1e6`.',
  ],
});

// ---------------------------------------------------------------------------
// alertDecision
// ---------------------------------------------------------------------------

export const alertDecisionExercise = exercise({
  id: 'obs-alert-decision',
  title: 'alertDecision: многоокенный алерт по скорости сжигания',
  level: 'M',
  starter: String.raw`
// Один порог на одном окне плох: короткое окно шумит от каждого всплеска, длинное долго не отпускает уже закончившийся инцидент.
// Решение — два окна сразу: алерт срабатывает, только когда ОБА окна выше порога. Длинное подтверждает, что проблема серьёзная,
// короткое — что она идёт прямо сейчас. Таблица правил (Google SRE Workbook, SLO 99,9 % за 30 дней) дана здесь:
//
//   const RULES = [
//     { severity: 'page',   long: '1h', short: '5m',  burn: 14.4 },   // страница дежурному: за час уходит 2 % бюджета
//     { severity: 'page',   long: '6h', short: '30m', burn: 6 },      // за 6 часов — 5 % бюджета
//     { severity: 'ticket', long: '3d', short: '6h',  burn: 1 },      // за 3 дня — 10 %: не будить, завести задачу
//   ];
//
// alertDecision(slo, windows) -> массив сработавших правил, в порядке таблицы, каждое — { severity, long, short, burn }
//   windows — объект «имя окна → { total, bad }», например { '1h': { total: 60000, bad: 900 }, '5m': {...}, ... }.
//   Правило срабатывает, если ОБА его окна присутствуют в windows и у каждого скорость (burnRate из прошлой задачи: (bad/total)/(1-slo),
//   округление до 6 знаков, total = 0 → 0) НЕ МЕНЬШЕ порога правила. Нет одного из окон — правило не срабатывает (без ошибок).
//   Ничего не сработало → [].
//   Функция burnRate ниже дана готовой. Входы считайте верными.
//
// Пример. slo 0.999. '1h': burn 20 и '5m': burn 20 → срабатывает первое правило. '1h': 20, '5m': 2 → нет (всплеск уже кончился).

function burnRate(slo, total, bad) {
  if (total === 0) return 0;
  if (slo === 1) return bad > 0 ? Infinity : 0;
  return Math.round(((bad / total) / (1 - slo)) * 1e6) / 1e6;
}

const RULES = [
  { severity: 'page', long: '1h', short: '5m', burn: 14.4 },
  { severity: 'page', long: '6h', short: '30m', burn: 6 },
  { severity: 'ticket', long: '3d', short: '6h', burn: 1 },
];

function alertDecision(slo, windows) {
  return null;
}
`,
  solution: String.raw`
function burnRate(slo, total, bad) {
  if (total === 0) return 0;
  if (slo === 1) return bad > 0 ? Infinity : 0;
  return Math.round(((bad / total) / (1 - slo)) * 1e6) / 1e6;
}

const RULES = [
  { severity: 'page', long: '1h', short: '5m', burn: 14.4 },
  { severity: 'page', long: '6h', short: '30m', burn: 6 },
  { severity: 'ticket', long: '3d', short: '6h', burn: 1 },
];

function alertDecision(slo, windows) {
  const fired = [];
  for (const rule of RULES) {
    const a = windows[rule.long];
    const b = windows[rule.short];
    if (!a || !b) continue;
    if (burnRate(slo, a.total, a.bad) >= rule.burn && burnRate(slo, b.total, b.bad) >= rule.burn) {
      fired.push({ severity: rule.severity, long: rule.long, short: rule.short, burn: rule.burn });
    }
  }
  return fired;
}
`,
  tests: String.raw`
// окно с заданной скоростью сжигания при цели 99,9 %: 10 000 запросов, bad = burn * 10
const w = (burn) => ({ total: 10000, bad: Math.round(burn * 10) });
const P1 = { severity: 'page', long: '1h', short: '5m', burn: 14.4 };
const P2 = { severity: 'page', long: '6h', short: '30m', burn: 6 };
const T1 = { severity: 'ticket', long: '3d', short: '6h', burn: 1 };

it('оба окна выше порога — страница', () => {
  expect(alertDecision(0.999, { '1h': w(20), '5m': w(20) })).toEqual([P1]);
});
it('всплеск уже кончился: короткое окно ниже порога — молчим', () => {
  expect(alertDecision(0.999, { '1h': w(20), '5m': w(2) })).toEqual([]);
});
it('короткое окно высокое, длинное низкое — молчим (мелкий всплеск)', () => {
  expect(alertDecision(0.999, { '1h': w(2), '5m': w(50) })).toEqual([]);
});
it('порог включительно: ровно 14,4', () => {
  expect(alertDecision(0.999, { '1h': w(14.4), '5m': w(14.4) })).toEqual([P1]);
});
it('чуть ниже порога — нет', () => {
  expect(alertDecision(0.999, { '1h': w(14.3), '5m': w(14.4) })).toEqual([]);
  expect(alertDecision(0.999, { '1h': w(14.4), '5m': w(14.3) })).toEqual([]);
});
it('медленный пожар: страница по второму правилу', () => {
  expect(alertDecision(0.999, { '1h': w(8), '5m': w(8), '6h': w(6), '30m': w(6) })).toEqual([P2]);
});
it('тихая утечка: только тикет', () => {
  expect(alertDecision(0.999, { '3d': w(1), '6h': w(1) })).toEqual([T1]);
  expect(alertDecision(0.999, { '3d': w(0.9), '6h': w(3) })).toEqual([]);
});
it('несколько правил сразу — в порядке таблицы', () => {
  const got = alertDecision(0.999, { '1h': w(15), '5m': w(15), '6h': w(7), '30m': w(7), '3d': w(1.5) });
  // окно '6h' (7) — длинное для второго правила и короткое для третьего (7 >= 1)
  expect(got).toEqual([P1, P2, T1]);
});
it('окно у правил общее: шестичасовое — длинное для второго и короткое для третьего', () => {
  expect(alertDecision(0.999, { '6h': w(7), '30m': w(7), '3d': w(2) })).toEqual([P2, T1]);
  expect(alertDecision(0.999, { '6h': w(0.5), '30m': w(7), '3d': w(2) })).toEqual([]);
});
it('нет одного из окон — правило не срабатывает, без ошибок', () => {
  expect(alertDecision(0.999, { '1h': w(50) })).toEqual([]);
  expect(alertDecision(0.999, { '5m': w(50) })).toEqual([]);
  expect(alertDecision(0.999, {})).toEqual([]);
});
it('пустое окно (нет запросов) считается скоростью 0', () => {
  expect(alertDecision(0.999, { '3d': { total: 0, bad: 0 }, '6h': w(5) })).toEqual([]);
});
it('другая цель меняет скорость: те же ошибки при 99 % не страшны', () => {
  const win = { total: 10000, bad: 150 }; // доля 1,5 %
  expect(alertDecision(0.999, { '1h': win, '5m': win })).toEqual([P1]);
  expect(alertDecision(0.99, { '1h': win, '5m': win })).toEqual([]);
});
it('дробный порог: 14,4 с округлением', () => {
  const win = { total: 10000, bad: 144 };
  expect(alertDecision(0.999, { '1h': win, '5m': win })).toEqual([P1]);
});
it('результат — новые объекты, таблица правил не портится', () => {
  const first = alertDecision(0.999, { '1h': w(20), '5m': w(20) });
  first[0].burn = 999;
  expect(alertDecision(0.999, { '1h': w(20), '5m': w(20) })).toEqual([P1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему два окна', text: 'Короткое окно (5 минут) быстро замечает беду, но срабатывает от любого всплеска. Длинное (1 час) устойчиво, но после починки ещё долго остаётся «красным». Требуем **оба** — и получаем алерт, который и серьёзный, и актуальный. Короткое окно делают примерно в 12 раз короче длинного (так советует Google SRE Workbook).' },
      { title: 'Что означают пороги', text: 'Скорость 14,4 в течение часа сжигает `14.4 * 1ч / 720ч = 2 %` месячного бюджета (в 30 днях 720 часов). Скорость 6 за 6 часов — `6 * 6 / 720 = 5 %`. Скорость 1 за 3 дня — `1 * 72 / 720 = 10 %`. Чем быстрее горит, тем быстрее будим человека; медленную утечку просто записываем в задачи.' },
      { title: 'Проходим таблицу', text: 'Для каждого правила берём два окна из `windows`. Нет любого — пропускаем без ошибки: данные могут ещё не накопиться. Иначе считаем `burnRate` обоих окон и сравниваем с порогом через `>=`.', code: 'if (!a || !b) continue;' },
      { title: 'Порядок и копии', text: 'Результат — в порядке таблицы: сначала самые срочные. Складываем новые объекты, а не ссылки на элементы `RULES`: иначе вызывающий код сможет испортить таблицу, исправив результат.', code: 'fired.push({ severity: rule.severity, long: rule.long, short: rule.short, burn: rule.burn });' },
    ],
    mistakes: [
      'Использовать `||` вместо `&&`: алерт сработает от любого всплеска в коротком окне.',
      'Сравнивать строго `>` : ровно 14,4 тоже считается срабатыванием.',
      'Падать, если какого-то окна нет: в начале работы системы данных за 3 дня ещё нет.',
      'Возвращать сами объекты из таблицы правил.',
    ],
  },
  hints: [
    'Идите по `RULES` и для каждого правила достаньте `windows[rule.long]` и `windows[rule.short]`.',
    'Правило срабатывает, когда оба окна есть и `burnRate(...) >= rule.burn` для обоих.',
    'В ответ кладите новый объект `{ severity, long, short, burn }`.',
  ],
});

// ---------------------------------------------------------------------------
// createAlertManager
// ---------------------------------------------------------------------------

const MANAGER_CODE = String.raw`
function createAlertManager(opts) {
  const groupBy = opts.groupBy || [];
  const repeatMs = opts.repeatMs;
  const escalateMs = opts.escalateMs;
  const chain = opts.chain && opts.chain.length ? opts.chain : ['oncall'];
  const groups = new Map();

  const fp = (alert) => {
    const l = alert.labels || {};
    return alert.name + '{' + Object.keys(l).sort().map((k) => k + '=' + l[k]).join(',') + '}';
  };
  const keyOf = (alert) => {
    const l = alert.labels || {};
    return groupBy.map((k) => (k in l ? String(l[k]) : '')).join('|');
  };

  return {
    fire(alert) {
      const key = keyOf(alert);
      let g = groups.get(key);
      if (!g) {
        g = { active: new Set(), notified: new Set(), sent: false, sentAt: 0, escAt: 0, level: 0, acked: false };
        groups.set(key, g);
      }
      g.active.add(fp(alert));
    },
    resolve(alert) {
      const g = groups.get(keyOf(alert));
      if (!g) return;
      const id = fp(alert);
      g.active.delete(id);
      g.notified.delete(id);
    },
    ack(group) {
      const g = groups.get(group);
      if (!g) return false;
      g.acked = true;
      return true;
    },
    tick(now) {
      const out = [];
      for (const [key, g] of [...groups]) {
        if (g.active.size === 0) {
          if (g.sent) out.push({ kind: 'resolved', group: key, to: chain[g.level], alerts: [] });
          groups.delete(key);
          continue;
        }
        const alerts = [...g.active].sort();
        const notify = (kind) => {
          g.sent = true;
          g.sentAt = now;
          g.notified = new Set(alerts);
          out.push({ kind, group: key, to: chain[g.level], alerts });
        };
        if (!g.sent) {
          g.escAt = now;
          notify('new');
        } else if (alerts.some((a) => !g.notified.has(a))) {
          g.acked = false;
          notify('update');
        } else if (!g.acked && g.level < chain.length - 1 && now - g.escAt >= escalateMs) {
          g.level++;
          g.escAt = now;
          notify('escalate');
        } else if (!g.acked && now - g.sentAt >= repeatMs) {
          notify('repeat');
        }
      }
      return out;
    },
  };
}
`;

export const createAlertManagerExercise = exercise({
  id: 'obs-alert-manager',
  title: '🔧 createAlertManager: группировка, повторы и эскалация',
  level: 'S',
  starter: String.raw`
// Хороший алерт будит человека один раз и сообщает суть. Плохая система алертов: упала база — и в телефон летят 40 страниц
// «сервис X недоступен»; никто не проснулся — и тишина до утра. Мини-версия того, что делает Alertmanager для Prometheus:
// группирует алерты, не повторяет одно и то же слишком часто, передаёт проблему вышестоящему, если никто не откликнулся.
// Время приходит снаружи (числа, например минуты), своих таймеров нет — так функцию легко проверить.
//
// createAlertManager({ groupBy, repeatMs, escalateMs, chain }) -> { fire, resolve, ack, tick }
//   groupBy    — массив имён меток, по которым группируются алерты (по умолчанию [] — все алерты в одной группе)
//   repeatMs   — через сколько напоминать о неснятой проблеме
//   escalateMs — через сколько без подтверждения передавать на следующую ступень
//   chain      — ступени по порядку, например ['dev', 'lead', 'cto'] (по умолчанию ['oncall'])
//
//   Алерт — объект { name, labels } (labels — объект «метка → значение», может отсутствовать).
//   ОТПЕЧАТОК алерта (fingerprint): name + '{' + метки по алфавиту «ключ=значение» через запятую + '}',
//     например 'HighErrors{region=eu,service=checkout}'; без меток — 'HighErrors{}'. Два алерта с одним отпечатком — один и тот же алерт.
//   КЛЮЧ ГРУППЫ: значения меток из groupBy (в порядке groupBy) через '|'; нет метки — пустая строка.
//     Для groupBy = ['service'] алерт с service=checkout попадает в группу 'checkout'; для [] ключ — ''.
//
//   fire(alert)    — алерт сработал (повторный fire с тем же отпечатком ничего не меняет).
//   resolve(alert) — алерт закончился (неизвестный — игнорировать).
//   ack(ключГруппы) — дежурный взял группу в работу: напоминания и эскалация прекращаются. true, если группа есть, иначе false.
//   tick(now)      — «часы пробили»: вернуть массив уведомлений { kind, group, to, alerts }, в порядке создания групп.
//     alerts — отпечатки активных алертов группы по алфавиту; to — chain[ступень]. Для каждой группы не больше одного уведомления:
//     1) активных алертов нет: если о группе уже сообщали — { kind: 'resolved', alerts: [] } на текущую ступень, и группа забывается
//        (потом новый fire создаст группу с нуля, со ступени 0); если не сообщали — забыть молча;
//     2) об этой группе ещё не сообщали → kind 'new' (ступень 0); таймер эскалации стартует в этот момент;
//     3) среди активных есть алерт, которого не было в прошлом уведомлении → kind 'update' на текущую ступень; подтверждение снимается;
//     4) иначе, если не подтверждена, ступень не последняя и с начала таймера эскалации прошло >= escalateMs → kind 'escalate':
//        ступень +1, таймер эскалации стартует заново;
//     5) иначе, если не подтверждена и с прошлого уведомления прошло >= repeatMs → kind 'repeat' на текущую ступень;
//     6) иначе — ничего.
//     После любого уведомления kind new/update/escalate/repeat запоминается его время и список алертов. resolve убирает алерт и из
//     «уже сообщённых»: если он потом сработает снова, это снова update. Сокращение числа алертов само по себе уведомления не вызывает.
//
// Пример. groupBy ['service'], repeatMs 30, escalateMs 60, chain ['dev','lead']. fire(HighErrors, service=checkout);
//   tick(0) → [{kind:'new', group:'checkout', to:'dev', alerts:['HighErrors{service=checkout}']}]
//   tick(30) → repeat на dev;  tick(60) → escalate на lead (таймер эскалации с 0);  tick(90) → repeat на lead.

function createAlertManager(opts) {
  return {
    fire(alert) {},
    resolve(alert) {},
    ack(group) {
      return false;
    },
    tick(now) {
      return [];
    },
  };
}
`,
  solution: MANAGER_CODE,
  tests: String.raw`
const A = (name, labels) => ({ name, labels });
const F = (name, labels) => {
  const l = labels || {};
  return name + '{' + Object.keys(l).sort().map((k) => k + '=' + l[k]).join(',') + '}';
};
const mk = (extra) => createAlertManager(Object.assign({ groupBy: ['service'], repeatMs: 30, escalateMs: 60, chain: ['dev', 'lead', 'cto'] }, extra));
const co = { service: 'checkout' };
const E = A('HighErrors', co);

it('пока алертов нет — тишина', () => {
  expect(mk().tick(0)).toEqual([]);
});
it('первое уведомление: new на ступень 0', () => {
  const m = mk();
  m.fire(E);
  expect(m.tick(0)).toEqual([{ kind: 'new', group: 'checkout', to: 'dev', alerts: [F('HighErrors', co)] }]);
});
it('повторные fire и tick до срока — тишина', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.fire(E);
  expect(m.tick(1)).toEqual([]);
  expect(m.tick(29)).toEqual([]);
});
it('напоминание ровно через repeatMs, не раньше', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  expect(m.tick(29)).toEqual([]);
  const r = m.tick(30);
  expect(r).toEqual([{ kind: 'repeat', group: 'checkout', to: 'dev', alerts: [F('HighErrors', co)] }]);
  expect(m.tick(59)).toEqual([]);
});
it('алерты одной группы — одно уведомление, отпечатки по алфавиту', () => {
  const m = mk();
  m.fire(A('Slow', co));
  m.fire(A('Errors', co));
  expect(m.tick(0)).toEqual([{ kind: 'new', group: 'checkout', to: 'dev', alerts: [F('Errors', co), F('Slow', co)] }]);
});
it('разные группы — разные уведомления, в порядке создания групп', () => {
  const m = mk();
  m.fire(A('X', { service: 'search' }));
  m.fire(A('X', co));
  m.fire(A('Y', { service: 'search' }));
  const r = m.tick(0);
  expect(r.map((n) => n.group)).toEqual(['search', 'checkout']);
  expect(r[0].alerts).toEqual([F('X', { service: 'search' }), F('Y', { service: 'search' })]);
});
it('эскалация, затем напоминания на новой ступени, затем верхняя ступень остаётся', () => {
  const m = mk();
  m.fire(E);
  expect(m.tick(0)[0].kind).toBe('new');
  expect(m.tick(30)[0]).toMatchObject({ kind: 'repeat', to: 'dev' });
  const e1 = m.tick(60);
  expect(e1).toEqual([{ kind: 'escalate', group: 'checkout', to: 'lead', alerts: [F('HighErrors', co)] }]);
  expect(m.tick(89)).toEqual([]);
  expect(m.tick(90)[0]).toMatchObject({ kind: 'repeat', to: 'lead' });
  expect(m.tick(120)[0]).toMatchObject({ kind: 'escalate', to: 'cto' });
  expect(m.tick(150)[0]).toMatchObject({ kind: 'repeat', to: 'cto' });
  expect(m.tick(300)[0]).toMatchObject({ kind: 'repeat', to: 'cto' });
  expect(m.tick(330)[0]).toMatchObject({ kind: 'repeat', to: 'cto' });
});
it('эскалация сама сдвигает время напоминания', () => {
  const m = mk({ repeatMs: 60, escalateMs: 60 });
  m.fire(E);
  m.tick(0);
  expect(m.tick(60)[0].kind).toBe('escalate');
  expect(m.tick(119)).toEqual([]);
  expect(m.tick(120)[0].kind).toBe('escalate');
});
it('ack останавливает напоминания и эскалацию', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  expect(m.ack('checkout')).toBe(true);
  expect(m.tick(30)).toEqual([]);
  expect(m.tick(60)).toEqual([]);
  expect(m.tick(1000)).toEqual([]);
});
it('ack: неизвестная группа — false', () => {
  const m = mk();
  expect(m.ack('nope')).toBe(false);
  m.fire(E);
  m.tick(0);
  expect(m.ack('payments')).toBe(false);
});
it('ack до первого уведомления: new всё равно уходит', () => {
  const m = mk();
  m.fire(E);
  expect(m.ack('checkout')).toBe(true);
  expect(m.tick(0)[0].kind).toBe('new');
  expect(m.tick(100)).toEqual([]);
});
it('новый алерт в группе — update, подтверждение снимается, время напоминания сдвигается', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.ack('checkout');
  m.fire(A('Slow', co));
  const u = m.tick(5);
  expect(u).toEqual([{ kind: 'update', group: 'checkout', to: 'dev', alerts: [F('HighErrors', co), F('Slow', co)] }]);
  expect(m.tick(34)).toEqual([]);
  expect(m.tick(35)[0].kind).toBe('repeat');
});
it('update не сбрасывает ступень и таймер эскалации', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.tick(60);
  m.fire(A('Slow', co));
  expect(m.tick(70)[0]).toMatchObject({ kind: 'update', to: 'lead' });
  expect(m.tick(120)[0]).toMatchObject({ kind: 'escalate', to: 'cto' });
});
it('закрытие: resolved один раз, группа забывается', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.resolve(E);
  expect(m.tick(5)).toEqual([{ kind: 'resolved', group: 'checkout', to: 'dev', alerts: [] }]);
  expect(m.tick(6)).toEqual([]);
});
it('после resolved новый алерт начинает с нуля: ступень 0, new', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.tick(60);
  m.resolve(E);
  expect(m.tick(61)[0]).toMatchObject({ kind: 'resolved', to: 'lead' });
  m.fire(E);
  expect(m.tick(62)).toEqual([{ kind: 'new', group: 'checkout', to: 'dev', alerts: [F('HighErrors', co)] }]);
  expect(m.tick(122)[0]).toMatchObject({ kind: 'escalate', to: 'lead' });
});
it('сработал и закончился до первого tick — молчим', () => {
  const m = mk();
  m.fire(E);
  m.resolve(E);
  expect(m.tick(0)).toEqual([]);
  m.fire(E);
  expect(m.tick(1)[0].kind).toBe('new');
});
it('resolved для подтверждённой группы тоже приходит', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  m.ack('checkout');
  m.resolve(E);
  expect(m.tick(1)[0].kind).toBe('resolved');
});
it('часть алертов закрылась: уведомления нет, напоминание — про оставшиеся', () => {
  const m = mk();
  m.fire(A('Errors', co));
  m.fire(A('Slow', co));
  m.tick(0);
  m.resolve(A('Slow', co));
  expect(m.tick(1)).toEqual([]);
  expect(m.tick(30)).toEqual([{ kind: 'repeat', group: 'checkout', to: 'dev', alerts: [F('Errors', co)] }]);
});
it('закрытый алерт, сработавший снова, — update', () => {
  const m = mk();
  m.fire(A('Errors', co));
  m.fire(A('Slow', co));
  m.tick(0);
  m.resolve(A('Slow', co));
  m.tick(1);
  m.fire(A('Slow', co));
  expect(m.tick(2)).toEqual([{ kind: 'update', group: 'checkout', to: 'dev', alerts: [F('Errors', co), F('Slow', co)] }]);
});
it('закрытие и повторное срабатывание между tick-ами — тоже update (resolve убирает алерт из сообщённых)', () => {
  const m = mk();
  m.fire(A('Errors', co));
  m.fire(A('Slow', co));
  m.tick(0);
  m.resolve(A('Slow', co));
  m.fire(A('Slow', co));
  expect(m.tick(1)[0].kind).toBe('update');
});
it('resolve неизвестного алерта и неизвестной группы — без последствий', () => {
  const m = mk();
  m.resolve(E);
  m.fire(E);
  m.resolve(A('Other', co));
  m.resolve(A('HighErrors', { service: 'search' }));
  expect(m.tick(0)).toEqual([{ kind: 'new', group: 'checkout', to: 'dev', alerts: [F('HighErrors', co)] }]);
});
it('порядок меток не важен: один и тот же алерт', () => {
  const m = createAlertManager({ groupBy: [], repeatMs: 10, escalateMs: 100, chain: ['a'] });
  m.fire({ name: 'X', labels: { b: 1, a: 2 } });
  m.resolve({ name: 'X', labels: { a: 2, b: 1 } });
  expect(m.tick(0)).toEqual([]);
  m.fire({ name: 'X', labels: { b: 1, a: 2 } });
  expect(m.tick(1)[0].alerts).toEqual(['X{a=2,b=1}']);
});
it('без меток отпечаток — имя и пустые скобки', () => {
  const m = createAlertManager({ repeatMs: 10, escalateMs: 100 });
  m.fire({ name: 'Down' });
  expect(m.tick(0)).toEqual([{ kind: 'new', group: '', to: 'oncall', alerts: ['Down{}'] }]);
});
it('groupBy пустой: всё в одной группе', () => {
  const m = createAlertManager({ groupBy: [], repeatMs: 10, escalateMs: 100, chain: ['a'] });
  m.fire(A('X', { service: 'a' }));
  m.fire(A('Y', { service: 'b' }));
  const r = m.tick(0);
  expect(r).toHaveLength(1);
  expect(r[0].group).toBe('');
  expect(r[0].alerts).toEqual(['X{service=a}', 'Y{service=b}']);
});
it('несколько меток в groupBy: ключ через «|», нет метки — пустая строка', () => {
  const m = createAlertManager({ groupBy: ['service', 'region'], repeatMs: 10, escalateMs: 100, chain: ['a'] });
  m.fire(A('X', { service: 'cart', region: 'eu', pod: '1' }));
  m.fire(A('X', { service: 'cart', region: 'eu', pod: '2' }));
  m.fire(A('X', { service: 'cart' }));
  const r = m.tick(0);
  expect(r.map((n) => n.group)).toEqual(['cart|eu', 'cart|']);
  expect(r[0].alerts).toEqual(['X{pod=1,region=eu,service=cart}', 'X{pod=2,region=eu,service=cart}']);
  expect(m.ack('cart|eu')).toBe(true);
  expect(m.ack('cart|')).toBe(true);
});
it('одна ступень в цепочке: эскалации нет, напоминания идут', () => {
  const m = createAlertManager({ groupBy: [], repeatMs: 10, escalateMs: 20, chain: ['solo'] });
  m.fire(E);
  m.tick(0);
  expect(m.tick(10)[0]).toMatchObject({ kind: 'repeat', to: 'solo' });
  expect(m.tick(20)[0]).toMatchObject({ kind: 'repeat', to: 'solo' });
  expect(m.tick(40)[0]).toMatchObject({ kind: 'repeat', to: 'solo' });
});
it('одно уведомление на группу за tick, даже если пора и для escalate, и для repeat', () => {
  const m = mk({ repeatMs: 10, escalateMs: 10 });
  m.fire(E);
  m.tick(0);
  const r = m.tick(10);
  expect(r).toHaveLength(1);
  expect(r[0].kind).toBe('escalate');
});
it('большой скачок времени — всё равно одна ступень за tick', () => {
  const m = mk();
  m.fire(E);
  m.tick(0);
  expect(m.tick(1000)[0]).toMatchObject({ kind: 'escalate', to: 'lead' });
  expect(m.tick(1001)).toEqual([]);
  expect(m.tick(1060)[0]).toMatchObject({ kind: 'escalate', to: 'cto' });
});
it('группы независимы: ack и эскалация одной не трогают другую', () => {
  const m = mk();
  m.fire(A('X', co));
  m.fire(A('X', { service: 'search' }));
  m.tick(0);
  m.ack('checkout');
  const r = m.tick(60);
  expect(r).toHaveLength(1);
  expect(r[0]).toMatchObject({ group: 'search', kind: 'escalate' });
});
it('метки не обязаны быть строками', () => {
  const m = createAlertManager({ groupBy: ['shard'], repeatMs: 10, escalateMs: 100, chain: ['a'] });
  m.fire(A('X', { shard: 3 }));
  expect(m.tick(0)[0].group).toBe('3');
  expect(m.ack('3')).toBe(true);
});
it('входные объекты алертов не меняются', () => {
  const m = mk();
  const a = A('X', { z: 1, service: 'cart' });
  const copy = JSON.parse(JSON.stringify(a));
  m.fire(a);
  m.tick(0);
  m.resolve(a);
  expect(a).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это всё', text: 'Если каждый упавший под порождает свою страницу, дежурный получает 40 сообщений об одной аварии и перестаёт читать — это называется усталостью от алертов. Группировка превращает их в одно уведомление, подавление повторов не даёт слать одно и то же каждую секунду, а эскалация гарантирует, что проблема не потеряется, если дежурный спит.' },
      { title: 'Состояние группы', text: 'Для каждой группы храним: множество активных отпечатков, множество «о чём уже сообщили», отправляли ли вообще, время последней отправки, время старта таймера эскалации, ступень и флаг подтверждения. `fire` и `resolve` только меняют множества, а уведомления рождаются в `tick` — так удобно проверять время.', code: "g = { active: new Set(), notified: new Set(), sent: false, sentAt: 0, escAt: 0, level: 0, acked: false };" },
      { title: 'Отпечаток и ключ группы', text: 'Отпечаток: имя и отсортированные метки — чтобы один и тот же алерт не считался двумя из-за порядка ключей. Ключ группы: значения из `groupBy` через `|`, а отсутствующая метка — пустая строка. Метки могут быть числами, поэтому приводим к строке.', code: "return alert.name + '{' + Object.keys(l).sort().map((k) => k + '=' + l[k]).join(',') + '}';" },
      { title: 'tick: один выбор за раз', text: 'Для каждой группы проверяем по порядку: пусто → `resolved` или тихое забывание; не сообщали → `new`; появился неизвестный алерт → `update`; пора эскалировать → `escalate`; пора напомнить → `repeat`. Используем цепочку `if / else if`: уведомление на группу — не больше одного, а эскалация важнее напоминания.' },
      { title: 'Тонкости', text: '`resolve` убирает алерт и из `notified`, иначе вернувшийся алерт не вызвал бы `update`. `update` снимает подтверждение: новая проблема заслуживает внимания, но ступень и таймер эскалации не трогает. Перед обходом копируем `groups` в массив: внутри цикла мы удаляем группы.', code: 'for (const [key, g] of [...groups]) {' },
    ],
    mistakes: [
      'Слать уведомление на каждый `fire`: вернётся шквал страниц, ради борьбы с которым всё затевалось.',
      'Проверять напоминание раньше эскалации: тогда при совпадении сроков дежурный получит `repeat`, а старший не узнает ничего.',
      'Не убирать закрытый алерт из «уже сообщённых»: повторное срабатывание пройдёт молча.',
      'Сбрасывать ступень при `update`: проблема, дошедшая до `cto`, вернулась бы к `dev` просто от нового алерта.',
      'Удалять группы прямо во время обхода `Map` без копии.',
    ],
  },
  hints: [
    'Храните по группе: `active`, `notified` (множества отпечатков), `sent`, `sentAt`, `escAt`, `level`, `acked`.',
    '`fire`/`resolve` только меняют множества. Все уведомления рождаются в `tick`, цепочкой `if / else if` в порядке из условия.',
    'После `new`, `update`, `escalate` и `repeat` обновляйте `sentAt` и `notified`; таймер эскалации `escAt` ставьте на `new` и на `escalate`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const burnQuiz = quiz({
  id: 'obs-burn-quiz',
  level: 'M',
  question:
    'Цель — 99,9 % удачных запросов за 30 дней. Последний час доля ошибок держится на 1,44 %. Что верно?',
  options: [
    {
      text: 'Скорость сжигания 14,4; если так продолжится, бюджет закончится примерно за 2 дня, и это повод разбудить дежурного.',
      correct: true,
      explain:
        'Разрешено 0,1 %, фактически 1,44 %: 1,44 / 0,1 = 14,4. За час сгорело 14,4 / 720 = 2 % месячного бюджета, дальше с таким темпом 30 / 14,4 ≈ 2 дня. Это в точности первое правило таблицы Google SRE Workbook.',
    },
    { text: 'Скорость 1,44, это почти норма: ошибок меньше двух процентов.', explain: 'Процент ошибок надо делить на разрешённый (0,1 %), а не сравнивать с «круглыми» числами. Две сотых — гигантская утечка при такой цели.' },
    { text: 'Ничего страшного: бюджет рассчитан на месяц, а прошёл всего час.', explain: 'Бюджет месячный, но тратить его на 2 % в час нельзя: к концу второго дня он закончится, и остаток месяца вы будете нарушать цель.' },
    { text: 'Скорость 144: надо умножать на 100.', explain: 'Перевод в проценты тут ни при чём. Скорость — отношение фактической доли ошибок к разрешённой, оба числа в одних единицах.' },
  ],
});

export const windowsQuiz = quiz({
  id: 'obs-windows-quiz',
  level: 'M',
  question:
    'Почему алерт по скорости сжигания смотрит сразу на длинное (1 час) и короткое (5 минут) окна и срабатывает, только когда выше порога оба?',
  options: [
    {
      text: 'Длинное окно отсекает мелкие всплески, а короткое быстро гасит алерт после починки: иначе он «горел» бы ещё заметное время (в нашей симуляции в лабе — около 15 минут).',
      correct: true,
      explain:
        'С одним часовым окном после починки среднее за час остаётся высоким ещё долго, алерт висит и мешает; с одним пятиминутным будит от каждого дребезга. Вместе они дают «серьёзно и всё ещё идёт». Правило из SRE Workbook: короткое окно — 1/12 длинного.',
    },
    { text: 'Чтобы алерт срабатывал вдвое реже просто из принципа.', explain: 'Цель не «реже», а точнее: не пропускать настоящие аварии и не будить без причины.' },
    { text: 'Потому что система мониторинга не умеет считать за один час точнее, чем за пять минут.', explain: 'Умеет: дело не в точности вычисления, а в компромиссе между скоростью реакции и устойчивостью к шуму.' },
    { text: 'Чтобы сумма двух окон давала ровно 65 минут — это магическое число из документации.', explain: 'Никакого магического числа нет; соотношение 12:1 — рекомендация, которую можно менять.' },
  ],
});

export const symptomQuiz = quiz({
  id: 'obs-symptom-quiz',
  level: 'M',
  question:
    'Какие из этих алертов стоит отправлять на телефон дежурному в 3 часа ночи? (Выберите все подходящие.)',
  options: [
    {
      text: 'Доля ошибок оформления заказа сжигает бюджет в 20 раз быстрее нормы уже час и ещё идёт.',
      correct: true,
      explain: 'Это симптом: пользователи прямо сейчас не могут купить. Он ведёт к действию и сформулирован через их опыт.',
    },
    {
      text: 'Загрузка процессора сервера 92 % в течение 5 минут.',
      explain: 'Это причина-кандидат, а не симптом: пользователи могут быть счастливы при 92 % процессора. Такое — на график или в тикет, а не в 3 часа ночи.',
    },
    {
      text: 'Каждая отдельная ошибка 500 от любого запроса.',
      explain: 'Единичные ошибки нормальны и укладываются в бюджет. Алерт на каждую превратится в шум, на который перестанут реагировать.',
    },
    {
      text: 'Свободное место на диске упадёт до нуля примерно через час при нынешнем темпе.',
      correct: true,
      explain: 'Это прогноз неизбежной поломки с запасом времени на действие: хороший исключительный случай среди «причин». Когда диск закончится, пострадают пользователи, и ждать до этого не нужно.',
    },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const alertsLab = lab({
  id: 'obs-alerts-lab',
  title: 'Бюджет ошибок и многоокенный алерт на симуляции потока запросов',
  level: 'M',
  goal: 'Посчитать на Node.js бюджет ошибок для цели 99,9 % за 30 дней, затем прогнать симуляцию часового инцидента (2 % ошибок) и увидеть, в какую минуту срабатывает страница и как быстро она снимается после починки.',
  requires: ['Node.js 22+'],
  steps: [
    {
      title: 'Бюджет в запросах и минутах',
      text: 'Файл `budget.mjs` считает бюджет: сервис получает 1000 запросов в минуту, цель 99,9 % за 30 дней. Сколько плохих запросов можно себе позволить? И сколько минут полного отказа это составляет? Ответ — в последней строке: это и есть «43 минуты» из таблицы Google SRE Workbook.',
      file: {
        path: 'budget.mjs',
        code: `const slo = 0.999;
const days = 30;
const rpm = 1000; // запросов в минуту
const total = days * 24 * 60 * rpm;
const allowed = Math.round(total * (1 - slo));
console.log('запросов за 30 дней:', total);
console.log('можно ошибиться:', allowed);
console.log('минут полного отказа при 1000 запросов в минуту:', allowed / rpm);`,
      },
      commands: `
node budget.mjs
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '^можно ошибиться:\\s*43200\\s*$', fail: 'Должно получиться 43200: 43 200 000 запросов умножить на 0,001.' },
          { re: 'минут полного отказа.*:\\s*43\\.2\\s*$', fail: 'Минут полного отказа должно быть 43,2: 43 200 плохих запросов делить на 1000 в минуту.' },
        ],
        reject: [{ re: 'Error|SyntaxError', fail: 'Скрипт упал: проверь, что файл сохранён целиком, и запускай `node budget.mjs` из той же папки.' }],
        sample: `запросов за 30 дней: 43200000
можно ошибиться: 43200
минут полного отказа при 1000 запросов в минуту: 43.2`,
      },
      hints: ['Файл должен называться `budget.mjs` (расширение `.mjs` включает современные модули).', 'Команду `node budget.mjs` запускай в той папке, где лежит файл.'],
    },
    {
      title: 'Симуляция инцидента',
      text: 'Файл `sim.mjs` прокручивает 400 минут. С 100-й по 159-ю минуту сервис отдаёт 2 % ошибок (скорость сжигания 20), в остальное время ошибок нет. Для каждой минуты считаем скорость за последний час и за последние 5 минут и выводим моменты, когда правило «оба ≥ 14,4» включается и выключается.',
      file: {
        path: 'sim.mjs',
        code: `const SLO = 0.999;
const RPM = 1000;
const START = 100, END = 160; // ошибки с минуты START по END-1
const bad = [];
for (let m = 0; m < 400; m++) bad.push(m >= START && m < END ? 0.02 * RPM : 0);

// скорость сжигания за окно минут [from..to]
const burn = (from, to) => {
  let b = 0;
  for (let i = Math.max(0, from); i <= to; i++) b += bad[i];
  const n = to - Math.max(0, from) + 1;
  return b / (n * RPM) / (1 - SLO);
};

let firing = false;
for (let m = 0; m < 400; m++) {
  const long = burn(m - 59, m); // последний час
  const short = burn(m - 4, m); // последние 5 минут
  const now = long >= 14.4 && short >= 14.4;
  if (now !== firing) {
    console.log('минута ' + m + ': ' + (now ? 'PAGE' : 'отбой') + '  (1ч: ' + long.toFixed(1) + ', 5м: ' + short.toFixed(1) + ')');
    firing = now;
  }
}`,
      },
      commands: `
node sim.mjs
`,
      expected: 'Две строки: страница в минуту 143 и отбой в минуту 161.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '^минута 143: PAGE', fail: 'Страница должна сработать в минуту 143: к этому моменту за час накопилось 44 минуты ошибок, и средняя скорость за час дошла до 14,4.' },
          { re: '^минута 161: отбой', fail: 'Отбой должен прийти в минуту 161: через две минуты после конца ошибок короткое окно упало ниже порога.' },
        ],
        reject: [{ re: 'Error|SyntaxError', fail: 'Скрипт упал: проверь, что файл сохранён целиком.' }],
        sample: `минута 143: PAGE  (1ч: 14.7, 5м: 20.0)
минута 161: отбой  (1ч: 19.3, 5м: 12.0)`,
      },
      hints: ['Если вывода нет совсем — проверь, что в файле `sim.mjs` цикл `for` дописан до конца.', 'Если числа другие, проверь `START`, `END` и `0.02` в строке с `bad.push`.'],
    },
    {
      title: 'Почему отбой пришёл так быстро',
      text: 'Посмотри на последнюю строку: в минуту 161 скорость за час всё ещё **19,3** — гораздо выше порога 14,4. Но алерт уже погас.',
      check: {
        type: 'question',
        question: 'Почему алерт погас, хотя часовое окно всё ещё показывает 19,3?',
        options: [
          { text: 'Правило требует оба окна выше порога, а пятиминутное окно (12,0) уже ниже: ошибки прекратились, и страница снимается через пару минут, а не через час.', correct: true, explain: 'Именно за этим нужно короткое окно. Без него алерт держался бы, пока часовая средняя не упадёт ниже 14,4, то есть ещё около 15 минут после починки.' },
          { text: 'Скрипт ошибся: при скорости 19,3 алерт должен гореть.', explain: 'Скрипт верен. Правило по замыслу «оба окна», и это его главное свойство.' },
          { text: 'Часовое окно в симуляции не обновляется после минуты 160.', explain: 'Обновляется каждую минуту; просто в нём ещё лежат плохие минуты инцидента, поэтому скорость остаётся высокой.' },
        ],
      },
    },
    {
      title: 'Медленная утечка',
      text: 'Теперь представь, что ошибки не 2 %, а 0,5 % (скорость сжигания 5) круглые сутки.',
      check: {
        type: 'question',
        question: 'Какие правила таблицы (14,4 / 6 / 1) сработают на устойчивых 0,5 % ошибок?',
        options: [
          { text: 'Страницы не будет (5 меньше и 14,4, и 6), но примерно через 14 часов сработает тикет: среднее за 3 дня дойдёт до скорости 1.', correct: true, explain: 'При скорости 5 среднее за 3 дня (72 часа) достигнет 1 через 72 / 5 = 14,4 часа. Для страницы нужно хотя бы 6. Так и задумано: такая утечка за месяц съест весь бюджет, но будить среди ночи не нужно, достаточно задачи на утро.' },
          { text: 'Сразу сработает страница по правилу 14,4.', explain: 'Скорость 5 ниже 14,4, и ниже 6 тоже, поэтому ни одно из страничных правил не выполнено.' },
          { text: 'Не сработает ничего: 0,5 % — это мало.', explain: 'Мало в процентах, но много относительно цели 99,9 %: бюджет кончится за 30 / 5 = 6 дней. Тикет по третьему правилу как раз для таких случаев.' },
        ],
      },
    },
  ],
  cleanup: `rm budget.mjs sim.mjs`,
});
