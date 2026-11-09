// Модель таймлайна GSAP: куда встаёт анимация по позиционному параметру.
// Считает без самой библиотеки, чтобы TimelineViz не тянул gsap в основной бандл; сверка с gsap — в timeline.test.ts.

export type Position = number | string | undefined;

export interface PositionContext {
  /** Последняя добавленная анимация; null — таймлайн пуст. */
  recent: { start: number; duration: number } | null;
  /** Текущий конец таймлайна. */
  end: number;
  labels: Record<string, number>;
}

/** Время старта для позиции. Неизвестная метка считается концом таймлайна (GSAP создаёт её там же). */
export function resolvePosition(position: Position, ctx: PositionContext, insertedDuration: number): number {
  if (position === undefined) return ctx.end;
  if (typeof position === 'number') return position;
  if (!Number.isNaN(Number(position)) && !(position in ctx.labels)) return Number(position);

  const recentStart = ctx.recent?.start ?? 0;
  const recentDuration = ctx.recent?.duration ?? 0;
  const percent = position.endsWith('%');
  const eq = position.indexOf('=');
  const first = position[0];

  if (first === '<' || first === '>') {
    const anchor = first === '<' ? recentStart : recentStart + recentDuration;
    const offset = parseFloat(position.slice(1).replace('=', '')) || 0;
    if (!percent) return anchor + offset;
    return anchor + (offset * (eq < 0 ? recentDuration : insertedDuration)) / 100;
  }

  if (eq < 0) return position in ctx.labels ? ctx.labels[position] : ctx.end;

  // '+=1', '-=25%', 'метка+=1': знак стоит прямо перед '='
  const value = parseFloat(position[eq - 1] + position.slice(eq + 1));
  const offset = percent ? (value / 100) * insertedDuration : value;
  return (eq > 1 ? resolvePosition(position.slice(0, eq - 1), ctx, insertedDuration) : ctx.end) + offset;
}

export interface TimelineItem {
  name: string;
  duration: number;
  position?: Position;
}

export interface PlacedItem extends TimelineItem {
  start: number;
}

// Данные TimelineViz. TL_SCALE — длина постоянной шкалы: её хватает на любое сочетание позиций (проверяет тест).
export const TL_SCALE = 6;
export const TL_LABELS = { mid: 1 };
export const TL_NONE = 'без позиции';
export const TL_TRACKS = [
  { name: 'title', duration: 1 },
  { name: 'text', duration: 0.8 },
  { name: 'button', duration: 0.6 },
  { name: 'image', duration: 1.2 },
];
export const TL_OPTIONS = [TL_NONE, '">"', '"<"', '"+=0.5"', '"-=0.3"', '"<0.2"', '"<50%"', '0', '2', '"mid"', '"mid+=0.5"'];

/**
 * Один шаг проигрывания. Закончили только на том краю, к которому едем: первый кадр может дать dt = 0
 * (отметка времени rAF раньше performance.now() при клике), и время 0 при движении вперёд — ещё не конец.
 */
export function advanceTime(time: number, dt: number, direction: 1 | -1, duration: number): { time: number; done: boolean } {
  const next = Math.min(duration, Math.max(0, time + dt * direction));
  return { time: next, done: direction === 1 ? next >= duration : next <= 0 };
}

const roundMs = (seconds: number) => Math.round(seconds * 1000) / 1000;

const optionToPosition = (option: string): Position => {
  if (option === TL_NONE) return undefined;
  return option.startsWith('"') ? option.slice(1, -1) : Number(option);
};

/** Раскладка TimelineViz по выбранным в списках значениям; у первой анимации позиции нет. */
export function layoutFromOptions(options: string[]) {
  const { placed, duration } = layoutTimeline(
    TL_TRACKS.map((t, i) => ({ ...t, position: i === 0 ? undefined : optionToPosition(options[i]) })),
    TL_LABELS,
  );
  // Сумма дробей даёт 3.5999999999999996: ползунок с шагом 0.01 не дотянулся бы до такого конца
  return { placed: placed.map((p) => ({ ...p, start: roundMs(p.start) })), duration: roundMs(duration) };
}

/** Расставить анимации по порядку добавления и вернуть их старт и длину всего таймлайна. */
export function layoutTimeline(items: TimelineItem[], labels: Record<string, number> = {}): { placed: PlacedItem[]; duration: number } {
  const placed: PlacedItem[] = [];
  let end = 0;
  for (const item of items) {
    const recent = placed[placed.length - 1] ?? null;
    const start = resolvePosition(item.position, { recent, end, labels }, item.duration);
    placed.push({ ...item, start });
    end = Math.max(end, start + item.duration);
    // Старт раньше нуля: GSAP сдвигает всех детей вправо, а метки оставляет на месте
    if (start < 0) {
      for (const p of placed) p.start -= start;
      end -= start;
    }
  }
  return { placed, duration: end };
}
