import { describe, expect, it } from 'vitest';
import { alertDecisionExercise, alertsLab, burnRateExercise, errorBudgetExercise } from '../../../../content/28-observability/04-alerts-slo.ex';
import {
  LAB_INCIDENT,
  RULE,
  SLO,
  badSeries,
  budgetCounts,
  budgetSpent,
  daysToExhaust,
  eventLine,
  humanDays,
  incidentBurn,
  remainingAt,
  simulate,
  windowBurn,
  windowCounts,
  type Incident,
} from './burnrate';

const solution = <T,>(code: string, name: string) => new Function(`${code}\nreturn ${name};`)() as T;
type Counts = { total: number; bad: number };
const burnRate = solution<(slo: number, total: number, bad: number) => number>(burnRateExercise.solution!, 'burnRate');
const alertDecision = solution<(slo: number, w: Record<string, Counts>) => { severity: string; long: string }[]>(alertDecisionExercise.solution!, 'alertDecision');
const errorBudget = solution<(slo: number, total: number, bad: number) => { allowed: number; remaining: number; spent: number; violated: boolean }>(
  errorBudgetExercise.solution!,
  'errorBudget',
);

const simStep = alertsLab.steps[1];
/** Запустить `sim.mjs` лабы (с подменой инцидента) и собрать её вывод */
function runLab(inc: Incident): string[] {
  let code = simStep.file!.code;
  code = code
    .replace('const START = 100, END = 160;', `const START = ${inc.start}, END = ${inc.start + inc.minutes};`)
    .replace('0.02 * RPM', `${inc.rate} * RPM`);
  const out: string[] = [];
  new Function('console', code)({ log: (...a: unknown[]) => out.push(a.join(' ')) });
  return out;
}

describe('симуляция совпадает с лабой 28/04', () => {
  it('инцидент лабы: вывод — ровно sample шага 2', () => {
    const { events } = simulate(LAB_INCIDENT);
    expect(events.map(eventLine)).toEqual(simStep.check?.type === 'output' ? simStep.check.sample!.split('\n') : []);
    expect(runLab(LAB_INCIDENT)).toEqual(events.map(eventLine));
  });

  it.each<[string, Incident]>([
    ['короткий всплеск', { start: 100, minutes: 3, rate: 0.1 }],
    ['полный отказ', { start: 120, minutes: 10, rate: 1 }],
    ['медленная утечка', { start: 0, minutes: 400, rate: 0.005 }],
    ['почти на пороге', { start: 50, minutes: 90, rate: 0.0145 }],
  ])('%s — те же строки, что выводит sim.mjs', (_, inc) => {
    expect(simulate(inc).events.map(eventLine)).toEqual(runLab(inc));
  });

  it('числа из текста урока: таблица по минутам', () => {
    const { points } = simulate(LAB_INCIDENT);
    const at = (m: number) => [points[m].long.toFixed(1), points[m].short.toFixed(1)];
    expect([100, 120, 140, 143, 160, 161].map(at)).toEqual([
      ['0.3', '4.0'],
      ['7.0', '20.0'],
      ['13.7', '20.0'],
      ['14.7', '20.0'],
      ['19.7', '16.0'],
      ['19.3', '12.0'],
    ]);
  });
});

describe('скорость и решение — как эталоны задач урока', () => {
  const scenarios: Incident[] = [LAB_INCIDENT, { start: 100, minutes: 3, rate: 0.1 }, { start: 30, minutes: 200, rate: 0.015 }];

  it('windowBurn = burnRate по суммам окна', () => {
    for (const inc of scenarios) {
      const bad = badSeries(inc);
      for (let m = 0; m < bad.length; m++) {
        for (const size of [RULE.long, RULE.short]) {
          const c = windowCounts(bad, m, size);
          expect(windowBurn(bad, m, size)).toBeCloseTo(burnRate(SLO, c.total, c.bad), 5);
        }
      }
    }
  });

  it('правило «оба окна» горит ровно тогда, когда alertDecision даёт страницу 1ч / 5м', () => {
    for (const inc of scenarios) {
      const bad = badSeries(inc);
      const { points } = simulate(inc);
      for (const p of points) {
        const fired = alertDecision(SLO, { '1h': windowCounts(bad, p.minute, 60), '5m': windowCounts(bad, p.minute, 5) });
        expect(p.firing).toBe(fired.some((r) => r.long === '1h'));
      }
    }
  });
});

describe('одно окно вместо двух', () => {
  it('только часовое окно: страница висит ещё 16 минут после починки', () => {
    expect(simulate(LAB_INCIDENT, 'long').events.map((e) => [e.minute, e.kind])).toEqual([
      [143, 'PAGE'],
      [176, 'отбой'],
    ]);
  });
  it('только пятиминутное: звонок раньше, но и на 3-минутный всплеск, который сам прошёл', () => {
    expect(simulate(LAB_INCIDENT, 'short').events.map((e) => e.minute)).toEqual([103, 161]);
    const spike = { start: 100, minutes: 3, rate: 0.1 };
    expect(simulate(spike, 'short').events.map((e) => e.kind)).toEqual(['PAGE', 'отбой']);
    expect(simulate(spike, 'both').events).toEqual([]);
  });
});

describe('бюджет', () => {
  it('скорость инцидента и сгоревшая доля: скорость × длительность / период', () => {
    expect(incidentBurn(LAB_INCIDENT)).toBe(20);
    expect(budgetSpent(LAB_INCIDENT)).toBeCloseTo((20 * 60) / 43200, 10);
    // «скорость 14,4 в течение часа — 2 % месячного бюджета»
    expect(budgetSpent({ start: 0, minutes: 60, rate: 0.0144 })).toBeCloseTo(0.02, 10);
  });

  it('дни до конца бюджета — таблица «Скорость сжигания» урока', () => {
    expect([1, 2, 5, 10, 14.4, 100, 1000].map((s) => humanDays(daysToExhaust(s)))).toEqual([
      '30 дн.',
      '15 дн.',
      '6 дн.',
      '3 дн.',
      '2,1 дн. (50 ч)',
      '7,2 ч',
      '43,2 мин',
    ]);
  });

  it('остаток — как errorBudget на счётчиках за 30 дней (1000 запросов в минуту)', () => {
    for (const speed of [1, 2, 5, 14.4]) {
      for (const day of [0, 1, 3, 6, 10, 15, 30]) {
        const { total, bad } = budgetCounts(speed, day);
        const r = errorBudget(SLO, total, Math.min(bad, total));
        expect(r.allowed).toBe(43200);
        expect(1 - r.spent).toBeCloseTo(remainingAt(speed, day), 5);
        expect(r.violated).toBe(remainingAt(speed, day) < -1e-9);
      }
    }
  });
});
