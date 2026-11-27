// Модель AtViz: куда встаёт третий отрезок последовательности в Motion и в таймлайне GSAP.
// Motion считает по calcNextTime (framer-motion/dist/es/animation/sequence/utils/calc-time.mjs), GSAP — по модели
// TimelineViz (timeline.ts). Сверка с настоящими библиотеками — в at.test.ts.
import { layoutTimeline, type Position } from './timeline';

/** Сцена урока 35/06: a — 0–3 с, b — `at: 1`, 1 с; метка mid на 1.2 с; третий отрезок c — 1 с. */
export const AT_A = 3;
export const AT_B = { at: 1, duration: 1 };
export const AT_C = 1;
export const AT_MID = 1.2;
/** Длина шкалы: хватает на все варианты, кроме '<50%' в Motion (51 с) — он рисуется стрелкой за краем. */
export const AT_SCALE = 5;

type MotionAt = number | string | undefined;

/** Старт отрезка в Motion: current — конец предыдущего, prev — его начало. Опечатка в метке — как будто at нет. */
export function motionStart(at: MotionAt, current: number, prev: number, labels: Record<string, number>): number {
  if (at === undefined) return current;
  if (typeof at === 'number') return at;
  if (at.startsWith('-') || at.startsWith('+')) return Math.max(0, current + parseFloat(at));
  if (at === '<') return prev;
  if (at.startsWith('<')) return Math.max(0, prev + parseFloat(at.slice(1)));
  if (at in labels) return labels[at];
  const [, name, offset] = at.match(/^(.+?)([+-][\d.]+)$/) ?? [];
  return name !== undefined && name in labels ? Math.max(0, labels[name] + parseFloat(offset)) : current;
}

export interface Bar {
  name: 'a' | 'b' | 'c';
  start: number;
  duration: number;
}

/** Три полосы Motion. После b: current = 1 + 1 = 2, prev = 1. */
export function motionLayout(at: MotionAt): Bar[] {
  const current = AT_B.at + AT_B.duration;
  return [
    { name: 'a', start: 0, duration: AT_A },
    { name: 'b', start: AT_B.at, duration: AT_B.duration },
    { name: 'c', start: motionStart(at, current, AT_B.at, { mid: AT_MID }), duration: AT_C },
  ];
}

/** Три полосы GSAP: отрицательный старт сдвигает всех вправо, как в настоящем таймлайне. */
export function gsapLayout(position: Position): Bar[] {
  const { placed } = layoutTimeline(
    [
      { name: 'a', duration: AT_A },
      { name: 'b', duration: AT_B.duration, position: AT_B.at },
      { name: 'c', duration: AT_C, position },
    ],
    { mid: AT_MID },
  );
  return placed.map((p) => ({ name: p.name as Bar['name'], start: Math.round(p.start * 1000) / 1000, duration: p.duration }));
}

export interface AtCase {
  /** Что хотели сказать. */
  intent: string;
  /** Запись в Motion и в GSAP; undefined — без at / без позиции. */
  motion: MotionAt;
  gsap: Position;
  /** Пояснение под шкалами. */
  note: string;
}

/** «Привычная запись»: каждая библиотека записала одну мысль по-своему привычно, а встали в разные места. */
export const HABIT: AtCase[] = [
  { intent: 'на 0.5 с раньше', motion: '-0.5', gsap: '-=0.5', note: 'Motion считает от конца предыдущего отрезка: 2 − 0.5 = 1.5. GSAP «-=» считает от конца всего таймлайна, а это конец a: 3 − 0.5 = 2.5.' },
  { intent: 'пауза 0.5 с', motion: '+0.5', gsap: '+=0.5', note: 'Motion: 2 + 0.5 = 2.5 (после b). GSAP: 3 + 0.5 = 3.5 (после a).' },
  { intent: 'следом', motion: undefined, gsap: undefined, note: 'Без at / без позиции. Motion ставит c за предыдущим отрезком b (2), GSAP — в конец всего таймлайна, то есть за a (3).' },
];

/** «Одна мысль»: записи разные, результат должен совпасть. */
export const SAME_IDEA: AtCase[] = [
  { intent: 'сразу после предыдущего', motion: undefined, gsap: '>', note: 'В Motion это запись без at: отрезки и так идут друг за другом. В GSAP без позиции было бы 3 — конец всего таймлайна, поэтому нужен «>».' },
  { intent: 'на 0.5 с раньше конца предыдущего', motion: '-0.5', gsap: '>-0.5', note: 'Знак в начале строки Motion считает от конца предыдущего отрезка (b кончается на 2). В GSAP то же самое — «>-0.5».' },
  { intent: 'через 0.5 с после конца предыдущего', motion: '+0.5', gsap: '>0.5', note: 'Пауза между b и c. В GSAP «+=0.5» дало бы 3.5: он отсчитывал бы от конца a.' },
  { intent: 'вместе с предыдущим', motion: '<', gsap: '<', note: '«<» в обеих библиотеках — начало предыдущего отрезка (b стартует в 1).' },
  { intent: 'через 0.5 с после начала предыдущего', motion: '<0.5', gsap: '<0.5', note: 'Лесенка: опора — начало b, плюс 0.5.' },
  { intent: 'от метки mid плюс 0.5 с', motion: 'mid+0.5', gsap: 'mid+=0.5', note: 'В Motion смещение пишут прямо после имени, в GSAP — со знаком «=».' },
];

/** «Одна строка»: записали одинаково, а библиотеки поняли по-разному. */
export const SAME_STRING: AtCase[] = [
  { intent: "'-0.5'", motion: '-0.5', gsap: '-0.5', note: 'Для GSAP строка-число — абсолютное время −0.5 с: c встаёт в 0, а a и b он сдвигает на 0.5 вправо.' },
  { intent: "'+0.5'", motion: '+0.5', gsap: '+0.5', note: 'Для GSAP «+0.5» без «=» — просто число 0.5, а не смещение.' },
  { intent: "'-=0.5'", motion: '-=0.5', gsap: '-=0.5', note: 'GSAP: конец таймлайна 3 минус 0.5. Motion читает parseFloat("=0.5") = NaN: длина сцены становится NaN, ошибки в консоли нет.' },
  { intent: "'<50%'", motion: '<50%', gsap: '<50%', note: 'GSAP: начало b плюс половина его длины. Motion процентов не знает: parseFloat("50%") = 50 секунд.' },
  { intent: "'mdi' (опечатка)", motion: 'mdi', gsap: 'mdi', note: 'Motion не нашёл метку и ведёт себя как без at (2). GSAP создаёт новую метку в конце таймлайна (3) и ставит c туда.' },
  { intent: "'mid+0.5'", motion: 'mid+0.5', gsap: 'mid+0.5', note: 'В Motion это метка плюс 0.5 = 1.7. GSAP без «=» ищет метку с именем «mid+0.5», не находит и ставит c в конец (3).' },
];

/** Запись для кода под шкалами. */
export const showAt = (at: MotionAt | Position) => (at === undefined ? '' : typeof at === 'number' ? String(at) : `'${at}'`);
