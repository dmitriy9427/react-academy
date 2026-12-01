/**
 * Модель для BurnRateViz (урок 28/04): поток запросов по минутам, скорость сжигания бюджета в двух скользящих окнах
 * и правило «оба окна ≥ порога». Формулы повторяют `sim.mjs` из лабы `alertsLab` (шаг 2) — тест сверяет их
 * с выводом самой лабы и с эталонами `burnRate` и `alertDecision`.
 */

export const SLO = 0.999;
export const RPM = 1000; // запросов в минуту, как в лабе
export const MINUTES = 400; // длина симуляции, как в лабе
export const PERIOD_MIN = 30 * 24 * 60; // 30 дней в минутах
export const RULE = { long: 60, short: 5, burn: 14.4 } as const; // первая строка таблицы SRE Workbook

/** Инцидент: с минуты `start` в течение `minutes` минут доля плохих запросов равна `rate` */
export type Incident = { start: number; minutes: number; rate: number };

/** Инцидент лабы: с 100-й по 159-ю минуту 2 % ошибок (скорость 20) */
export const LAB_INCIDENT: Incident = { start: 100, minutes: 60, rate: 0.02 };

/** Какие окна смотрит правило: оба (как в уроке) или одно — «наивный» алерт */
export type RuleKind = 'both' | 'long' | 'short';

/** Плохие запросы по минутам */
export function badSeries(inc: Incident, total = MINUTES, rpm = RPM): number[] {
  const bad: number[] = [];
  for (let m = 0; m < total; m++) bad.push(m >= inc.start && m < inc.start + inc.minutes ? inc.rate * rpm : 0);
  return bad;
}

/**
 * Скорость сжигания за окно из `size` последних минут, заканчивающееся минутой `m` (включительно). В начале симуляции
 * окно короче — берём только прошедшие минуты, как `burn(from, to)` в лабе.
 */
export function windowBurn(bad: number[], m: number, size: number, slo = SLO, rpm = RPM): number {
  const from = Math.max(0, m - size + 1);
  let b = 0;
  for (let i = from; i <= m; i++) b += bad[i];
  const n = m - from + 1;
  return b / (n * rpm) / (1 - slo);
}

/** Суммы окна для эталонов урока: `{ total, bad }` */
export function windowCounts(bad: number[], m: number, size: number, rpm = RPM) {
  const from = Math.max(0, m - size + 1);
  let b = 0;
  for (let i = from; i <= m; i++) b += bad[i];
  return { total: (m - from + 1) * rpm, bad: b };
}

export type Point = { minute: number; bad: number; long: number; short: number; firing: boolean };
export type AlertEvent = { minute: number; kind: 'PAGE' | 'отбой'; long: number; short: number };

export function firingBy(kind: RuleKind, long: number, short: number, burn: number = RULE.burn) {
  if (kind === 'long') return long >= burn;
  if (kind === 'short') return short >= burn;
  return long >= burn && short >= burn;
}

/** Прогон симуляции: точки по минутам и переходы «включилось / погасло» */
export function simulate(inc: Incident, kind: RuleKind = 'both', total = MINUTES) {
  const bad = badSeries(inc, total);
  const points: Point[] = [];
  const events: AlertEvent[] = [];
  let firing = false;
  for (let m = 0; m < total; m++) {
    const long = windowBurn(bad, m, RULE.long);
    const short = windowBurn(bad, m, RULE.short);
    const now = firingBy(kind, long, short);
    points.push({ minute: m, bad: bad[m], long, short, firing: now });
    if (now !== firing) {
      events.push({ minute: m, kind: now ? 'PAGE' : 'отбой', long, short });
      firing = now;
    }
  }
  return { points, events };
}

/** Строка в формате вывода `sim.mjs` */
export const eventLine = (e: AlertEvent) => `минута ${e.minute}: ${e.kind}  (1ч: ${e.long.toFixed(1)}, 5м: ${e.short.toFixed(1)})`;

/** Скорость сжигания во время инцидента: доля ошибок / разрешённая доля */
export const incidentBurn = (inc: Incident, slo = SLO) => Math.round((inc.rate / (1 - slo)) * 1e6) / 1e6;

/** Какая доля месячного бюджета сгорела за инцидент: скорость × длительность / период */
export const budgetSpent = (inc: Incident, slo = SLO) => (inc.rate * inc.minutes) / ((1 - slo) * PERIOD_MIN);

/* ---------------- бюджет за 30 дней при постоянной скорости ---------------- */

/** Через сколько дней кончится бюджет при постоянной скорости `speed` */
export const daysToExhaust = (speed: number) => 30 / speed;

/** Остаток бюджета (доля от 1) к дню `day` при постоянной скорости; может уйти в минус */
export const remainingAt = (speed: number, day: number) => 1 - (speed * day) / 30;

/** Счётчики к дню `day` для эталона `errorBudget`: все запросы за 30 дней и плохие на этот день */
export function budgetCounts(speed: number, day: number, slo = SLO, rpm = RPM) {
  const total = PERIOD_MIN * rpm;
  const bad = Math.round(speed * (1 - slo) * day * 24 * 60 * rpm);
  return { total, bad };
}

/** Длительность в днях — понятным текстом: «15 дней», «2,1 дня (50 ч)», «7,2 ч», «43,2 мин» */
export function humanDays(days: number): string {
  const num = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',');
  if (days >= 3) return `${num(days)} дн.`;
  const hours = days * 24;
  if (hours >= 24) return `${num(days)} дн. (${Math.round(hours)} ч)`;
  if (hours >= 1) return `${num(hours)} ч`;
  return `${num(hours * 60)} мин`;
}
