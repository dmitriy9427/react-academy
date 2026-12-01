import { exercise, playground, quiz } from '../../src/data/types';

export const fillForwardsQuiz = quiz({
  id: 'anim-waapi-fill-quiz',
  level: 'M',
  question:
    'Вы вызвали `box.animate({ transform: "translateX(200px)" }, { duration: 500, fill: "forwards" })`. Анимация закончилась, блок стоит на 200 px. Что лежит в `box.style.transform`?',
  options: [
    {
      text: 'Пустая строка: анимация держит значение в своём слое эффектов, inline-стиль она не трогает',
      correct: true,
      explain:
        'Эффекты анимаций применяются поверх каскада и не записываются в `style`. Чтобы «закрепить» итог, вызывают `anim.commitStyles()` и затем `anim.cancel()` — иначе завершённая `forwards`-анимация висит в памяти и перекрывает любые будущие изменения.',
    },
    {
      text: '`translateX(200px)`: после завершения WAAPI копирует итоговое значение в `style`',
      explain:
        'Нет, автоматического копирования нет. Для этого существует отдельный метод `commitStyles()`.',
    },
    {
      text: '`translateX(0)`: `fill: "forwards"` лишь удерживает значение визуально, а в `style` пишет начальное',
      explain: 'В `style` анимация вообще ничего не пишет — ни начальное, ни конечное значение.',
    },
    {
      text: '`none`, потому что `transform` нельзя анимировать без `will-change`',
      explain: '`will-change` нужен только как подсказка для слоя; анимация работает и без него.',
    },
  ],
});

export const finishedRejectQuiz = quiz({
  id: 'anim-waapi-finished-quiz',
  level: 'M',
  question:
    'Код `await anim.finished` ждёт конца анимации. Пользователь ушёл со страницы, и компонент вызвал `anim.cancel()`. Что произойдёт с `await`?',
  options: [
    {
      text: 'Промис отклонится с `DOMException` (`AbortError`): без `try/catch` код после `await` не выполнится, а ошибка всплывёт',
      correct: true,
      explain:
        '`cancel()` — это не «досрочное завершение»: `finished` отклоняется. Поэтому в компонентах пишут `anim.finished.catch(() => {})` или `try/await/catch`. Если нужен именно конец с итоговым состоянием, зовите `finish()`.',
    },
    {
      text: 'Промис выполнится сразу, как при `finish()`',
      explain: 'Это поведение `finish()`. `cancel()` откатывает анимацию и отклоняет промис.',
    },
    {
      text: 'Промис зависнет навсегда: отменённая анимация не завершится никогда',
      explain:
        'Он не зависает, а отклоняется с `AbortError`, поэтому ошибку можно и нужно обработать.',
    },
    {
      text: 'Ничего: `finished` — это колбэк, а не промис, и он просто не вызовется',
      explain:
        'С 2020 года `finished` — это промис (старый колбэк — `onfinish`). Он создаётся заново после каждого `play()` из конца.',
    },
  ],
});

export const phaseAt = exercise({
  id: 'anim-waapi-phase-at',
  title: 'phaseAt: до, во время или после',
  level: 'J',
  starter: `
// phaseAt(time, timing) -> 'before' | 'active' | 'after'
// time — локальное время анимации в мс (то, что показывает currentTime).
// timing = { delay = 0, duration, iterations = 1 }.
//   - 'before':  time < delay                           (задержка ещё идёт)
//   - 'active':  delay <= time < delay + duration * iterations
//   - 'after':   time >= delay + duration * iterations  (анимация окончена)
// iterations может быть Infinity — тогда 'after' никогда не наступает.
function phaseAt(time, timing) {
  return 'before';
}
`,
  solution: `
function phaseAt(time, { delay = 0, duration, iterations = 1 }) {
  if (time < delay) return 'before';
  if (time < delay + duration * iterations) return 'active';
  return 'after';
}
`,
  tests: `
const t = { delay: 200, duration: 1000, iterations: 2 };

it('до конца задержки — before', () => {
  expect(phaseAt(0, t)).toBe('before');
  expect(phaseAt(199, t)).toBe('before');
});

it('начало активной фазы включительно', () => {
  expect(phaseAt(200, t)).toBe('active');
  expect(phaseAt(1200, t)).toBe('active');
  expect(phaseAt(2199, t)).toBe('active');
});

it('конец активной фазы — уже after', () => {
  expect(phaseAt(2200, t)).toBe('after');
  expect(phaseAt(99999, t)).toBe('after');
});

it('значения по умолчанию: delay = 0, iterations = 1', () => {
  expect(phaseAt(0, { duration: 500 })).toBe('active');
  expect(phaseAt(499, { duration: 500 })).toBe('active');
  expect(phaseAt(500, { duration: 500 })).toBe('after');
});

it('бесконечная анимация никогда не заканчивается', () => {
  expect(phaseAt(1e9, { duration: 300, iterations: Infinity })).toBe('active');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Три фазы вместо двух',
        text: 'У анимации не «идёт / не идёт», а три фазы: **before** (ждём `delay`), **active** (играем итерации), **after** (всё сыграно). От фазы зависит, применяется ли эффект вообще: именно здесь работает `fill`, которое мы используем в следующей задаче.',
      },
      {
        title: 'Длина активной фазы',
        text: 'Одна итерация длится `duration`, всего их `iterations`, поэтому активная фаза занимает `duration * iterations`. Для `Infinity` произведение тоже `Infinity`, и условие `time < ...` всегда истинно.',
        code: `const activeDuration = duration * iterations;`,
      },
      {
        title: 'Границы',
        text: 'Начало активной фазы включительно (`time === delay` уже `active`), конец — исключительно (`time === delay + activeDuration` уже `after`). Проверяем сверху вниз: сначала `before`, затем `active`, остальное — `after`.',
        code: `if (time < delay) return 'before';
if (time < delay + duration * iterations) return 'active';
return 'after';`,
      },
    ],
    mistakes: [
      'Сравнить `time <= delay` для `before`: в момент `delay` анимация уже активна.',
      'Забыть умножить на `iterations`: двухитерационная анимация «заканчивается» в середине.',
      'Включить `endDelay` в расчёт здесь: он сдвигает момент `finished`, но не меняет то, что рисуется.',
    ],
  },
  hints: [
    'Сначала посчитайте, где заканчивается активная фаза: `delay + duration * iterations`.',
    'Три ветки сверху вниз: меньше `delay`, меньше конца активной фазы, иначе.',
  ],
});

export const reverseFrom = exercise({
  id: 'anim-waapi-reverse-from',
  title: 'reverseFrom: что делает reverse() посреди анимации',
  level: 'M',
  starter: `
// reverseFrom(anim) моделирует animation.reverse().
// anim = { currentTime, playbackRate, duration }
//   currentTime — число в мс или null (анимация ещё не запускалась / idle).
// Возвращает { currentTime, playbackRate, remaining }:
//   - playbackRate меняет знак (2 -> -2, -1 -> 1);
//   - currentTime сохраняется (анимация идёт обратно с того же места), кроме авто-перемотки:
//       * новая скорость < 0 и currentTime это null или <= 0 -> перемотать в конец (duration);
//       * новая скорость > 0 и currentTime это null или < 0 или >= duration -> перемотать в 0;
//   - remaining — сколько мс реального времени до достижения края:
//       скорость > 0: (duration - currentTime) / скорость;
//       скорость < 0: currentTime / (-скорость).
function reverseFrom(anim) {
  return { currentTime: anim.currentTime, playbackRate: anim.playbackRate, remaining: 0 };
}
`,
  solution: `
function reverseFrom({ currentTime, playbackRate, duration }) {
  const rate = -playbackRate;
  let time = currentTime;
  if (rate < 0 && (time === null || time <= 0)) time = duration;
  else if (rate > 0 && (time === null || time < 0 || time >= duration)) time = 0;
  const remaining = rate > 0 ? (duration - time) / rate : time / -rate;
  return { currentTime: time, playbackRate: rate, remaining };
}
`,
  tests: `
it('посреди анимации время сохраняется, скорость меняет знак', () => {
  const r = reverseFrom({ currentTime: 300, playbackRate: 1, duration: 1000 });
  expect(r).toEqual({ currentTime: 300, playbackRate: -1, remaining: 300 });
});

it('обратно идти осталось ровно столько, сколько уже прошло', () => {
  const r = reverseFrom({ currentTime: 750, playbackRate: 1, duration: 1000 });
  expect(r.remaining).toBe(750);
});

it('скорость учитывается: при x2 назад идти вдвое быстрее', () => {
  const r = reverseFrom({ currentTime: 600, playbackRate: 2, duration: 1000 });
  expect(r).toEqual({ currentTime: 600, playbackRate: -2, remaining: 300 });
});

it('повторный reverse снова разворачивает вперёд', () => {
  const r = reverseFrom({ currentTime: 300, playbackRate: -1, duration: 1000 });
  expect(r).toEqual({ currentTime: 300, playbackRate: 1, remaining: 700 });
});

it('завершённая вперёд анимация едет назад с конца', () => {
  const r = reverseFrom({ currentTime: 1000, playbackRate: 1, duration: 1000 });
  expect(r).toEqual({ currentTime: 1000, playbackRate: -1, remaining: 1000 });
});

it('ещё не запускавшаяся анимация проигрывается назад с конца', () => {
  const r = reverseFrom({ currentTime: null, playbackRate: 1, duration: 1000 });
  expect(r).toEqual({ currentTime: 1000, playbackRate: -1, remaining: 1000 });
});

it('анимация, доехавшая назад до нуля, при reverse() заново идёт вперёд с нуля', () => {
  const r = reverseFrom({ currentTime: 0, playbackRate: -1, duration: 1000 });
  expect(r).toEqual({ currentTime: 0, playbackRate: 1, remaining: 1000 });
});

it('скорость учитывается и при развороте вперёд', () => {
  const r = reverseFrom({ currentTime: 200, playbackRate: -2, duration: 1000 });
  expect(r).toEqual({ currentTime: 200, playbackRate: 2, remaining: 400 });
});

it('авто-перемотка при развороте вперёд: null, меньше нуля, конец', () => {
  const zero = { currentTime: 0, playbackRate: 1, remaining: 1000 };
  expect(reverseFrom({ currentTime: null, playbackRate: -1, duration: 1000 })).toEqual(zero);
  expect(reverseFrom({ currentTime: -5, playbackRate: -1, duration: 1000 })).toEqual(zero);
  expect(reverseFrom({ currentTime: 1000, playbackRate: -1, duration: 1000 })).toEqual(zero);
});

it('авто-перемотка при развороте назад: ноль и меньше нуля — в конец', () => {
  const end = { currentTime: 1000, playbackRate: -1, remaining: 1000 };
  expect(reverseFrom({ currentTime: 0, playbackRate: 1, duration: 1000 })).toEqual(end);
  expect(reverseFrom({ currentTime: -5, playbackRate: 1, duration: 1000 })).toEqual(end);
});

it('вход не мутируется', () => {
  const a = Object.freeze({ currentTime: 100, playbackRate: 1, duration: 500 });
  expect(() => reverseFrom(a)).not.toThrow();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое reverse()',
        text: 'Это не «перемотать на начало и сыграть задом наперёд», а **смена знака `playbackRate`**. Время `currentTime` не трогается, поэтому анимация, остановленная на 30 %, поедет назад ровно с 30 % — без скачка. Именно поэтому на `reverse()` удобно строить открытие/закрытие меню.',
      },
      {
        title: 'Новая скорость',
        text: 'Меняем знак и дальше работаем с уже новой скоростью `rate`: от неё зависит, какой край считается «концом пути».',
        code: `const rate = -playbackRate;`,
      },
      {
        title: 'Авто-перемотка',
        text: 'Если анимацию разворачивают в сторону, куда ехать некуда (идти назад из нуля, вперёд из конца или с `null`), браузер сам перематывает её на противоположный край — иначе `reverse()` ничего бы не показал. Условия у краёв разные: назад из `0` — перемотка, вперёд из `0` — нет.',
        code: `if (rate < 0 && (time === null || time <= 0)) time = duration;
else if (rate > 0 && (time === null || time < 0 || time >= duration)) time = 0;`,
      },
      {
        title: 'Сколько ещё ехать',
        text: 'Расстояние делим на модуль скорости: вперёд осталось `duration − time`, назад — `time`. На скорости 2 это вдвое меньше миллисекунд реального времени.',
        code: `const remaining = rate > 0 ? (duration - time) / rate : time / -rate;`,
      },
    ],
    mistakes: [
      'Сбрасывать `currentTime` в 0 или в `duration` всегда: при `reverse()` посреди пути появится скачок.',
      'Считать `remaining` без деления на скорость — на `playbackRate = 2` ответ окажется вдвое больше.',
      'Забыть про `null`: анимация в состоянии idle не имеет времени, и `null - 0` даёт тихие баги.',
    ],
  },
  hints: [
    'Сначала вычислите новую скорость `rate = -playbackRate`, дальше пользуйтесь только ей.',
    'Авто-перемотка зависит от знака новой скорости: назад из `<= 0`/`null` — в `duration`, вперёд из `>= duration`/`< 0`/`null` — в 0.',
    '`remaining` — путь до края, поделённый на модуль скорости.',
  ],
});

export const timingAt = exercise({
  id: 'anim-waapi-timing-at',
  title: '🔧 timingAt: номер итерации и прогресс по спецификации',
  level: 'S',
  starter: `
// timingAt(time, timing) — ядро модели тайминга WAAPI (без easing).
// timing = { delay = 0, duration, iterations = 1, direction = 'normal',
//            fill = 'none', iterationStart = 0 }, duration > 0, iterations >= 0 (может быть Infinity).
// Возвращает { iteration, progress } или null, если эффект сейчас не применяется.
//
// 1. Фазы (как в phaseAt): before — time < delay; after — time >= delay + duration * iterations.
//    Длина активной фазы activeDuration = duration * iterations.
// 2. «Активное время» activeTime:
//    - active: time - delay;
//    - before: если fill это 'backwards' или 'both' — 0, иначе вернуть null;
//    - after: если fill это 'forwards' или 'both' — activeDuration, иначе null.
// 3. overall = activeTime / duration + iterationStart.
// 4. progress до direction: simple = overall % 1.
//    Исключение: если activeTime === activeDuration, iterations > 0 и (iterations + iterationStart) % 1 === 0,
//    то simple = 1 (последняя итерация закончилась ровно на единице, а не на нуле).
// 5. iteration = Math.floor(overall); но если simple === 1 по исключению — Math.floor(overall) - 1.
// 6. direction: 'normal' — progress = simple; 'reverse' — 1 - simple;
//    'alternate' — чётная iteration идёт как normal, нечётная как reverse;
//    'alternate-reverse' — наоборот: чётная как reverse, нечётная как normal.
function timingAt(time, timing) {
  return null;
}
`,
  solution: `
function timingAt(time, timing) {
  const {
    delay = 0,
    duration,
    iterations = 1,
    direction = 'normal',
    fill = 'none',
    iterationStart = 0,
  } = timing;
  const activeDuration = duration * iterations;

  let activeTime;
  if (time < delay) {
    if (fill !== 'backwards' && fill !== 'both') return null;
    activeTime = 0;
  } else if (time >= delay + activeDuration) {
    if (fill !== 'forwards' && fill !== 'both') return null;
    activeTime = activeDuration;
  } else {
    activeTime = time - delay;
  }

  const overall = activeTime / duration + iterationStart;
  let simple = overall % 1;
  let iteration = Math.floor(overall);
  if (
    activeTime === activeDuration &&
    iterations > 0 &&
    (iterations + iterationStart) % 1 === 0
  ) {
    simple = 1;
    iteration -= 1;
  }

  const reversed =
    direction === 'reverse' ||
    (direction === 'alternate' && iteration % 2 === 1) ||
    (direction === 'alternate-reverse' && iteration % 2 === 0);
  return { iteration, progress: reversed ? 1 - simple : simple };
}
`,
  tests: `
const near = (r, iteration, progress) => {
  expect(r).not.toBeNull();
  expect(r.iteration).toBe(iteration);
  expect(r.progress).toBeCloseTo(progress, 6);
};

it('простая анимация: прогресс растёт линейно', () => {
  const t = { duration: 1000 };
  near(timingAt(0, t), 0, 0);
  near(timingAt(250, t), 0, 0.25);
  near(timingAt(999, t), 0, 0.999);
});

it('по умолчанию до старта и после конца эффекта нет', () => {
  const t = { delay: 100, duration: 1000 };
  expect(timingAt(50, t)).toBeNull();
  expect(timingAt(1100, t)).toBeNull();
});

it('fill: backwards держит первый кадр во время задержки', () => {
  const t = { delay: 100, duration: 1000, fill: 'backwards' };
  near(timingAt(0, t), 0, 0);
  expect(timingAt(1100, t)).toBeNull();
});

it('fill: forwards держит последний кадр: итерация 0, прогресс 1', () => {
  const t = { duration: 1000, fill: 'forwards' };
  near(timingAt(5000, t), 0, 1);
  expect(timingAt(-1, t)).toBeNull();
});

it('fill: both работает в обе стороны', () => {
  const t = { delay: 100, duration: 1000, fill: 'both' };
  near(timingAt(0, t), 0, 0);
  near(timingAt(9999, t), 0, 1);
});

it('несколько итераций: номер и прогресс внутри итерации', () => {
  const t = { duration: 1000, iterations: 3 };
  near(timingAt(500, t), 0, 0.5);
  near(timingAt(1500, t), 1, 0.5);
  near(timingAt(2999, t), 2, 0.999);
});

it('конец многоитерационной анимации с forwards: последняя итерация, прогресс 1', () => {
  const t = { duration: 1000, iterations: 3, fill: 'forwards' };
  near(timingAt(3000, t), 2, 1);
});

it('дробное число итераций заканчивается посередине', () => {
  const t = { duration: 1000, iterations: 1.5, fill: 'forwards' };
  near(timingAt(1400, t), 1, 0.4);
  near(timingAt(1500, t), 1, 0.5);
  near(timingAt(9999, t), 1, 0.5);
});

it('direction: reverse инвертирует прогресс', () => {
  const t = { duration: 1000, direction: 'reverse' };
  near(timingAt(250, t), 0, 0.75);
});

it('direction: alternate — нечётные итерации идут назад', () => {
  const t = { duration: 1000, iterations: 3, direction: 'alternate' };
  near(timingAt(250, t), 0, 0.25);
  near(timingAt(1250, t), 1, 0.75);
  near(timingAt(2250, t), 2, 0.25);
});

it('direction: alternate-reverse — начинает с конца', () => {
  const t = { duration: 1000, iterations: 2, direction: 'alternate-reverse' };
  near(timingAt(250, t), 0, 0.75);
  near(timingAt(1250, t), 1, 0.25);
});

it('alternate с forwards: после чётного числа итераций кадр лежит в начале', () => {
  const t = { duration: 1000, iterations: 2, direction: 'alternate', fill: 'forwards' };
  near(timingAt(5000, t), 1, 0);
});

it('iterationStart сдвигает старт внутрь итерации', () => {
  const t = { duration: 1000, iterationStart: 0.5 };
  near(timingAt(0, t), 0, 0.5);
  near(timingAt(250, t), 0, 0.75);
  near(timingAt(500, t), 1, 0);
});

it('бесконечные итерации не заканчиваются', () => {
  const t = { duration: 100, iterations: Infinity };
  near(timingAt(1050, t), 10, 0.5);
});

it('delay сдвигает все итерации', () => {
  const t = { delay: 500, duration: 1000, iterations: 2 };
  near(timingAt(1000, t), 0, 0.5);
  near(timingAt(2000, t), 1, 0.5);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала — «играет ли эффект»',
        text: 'Фаза определяет, откуда берётся время. В `active` это `time − delay`. В `before` и `after` эффект по умолчанию **отсутствует** (`null`), если его не удерживает `fill`: `backwards` продлевает первый кадр назад, `forwards` — последний вперёд, `both` делает и то и другое.',
        code: `if (time < delay) { if (!backwards) return null; activeTime = 0; }`,
      },
      {
        title: 'Общий прогресс',
        text: '`overall = activeTime / duration + iterationStart` — «сколько итераций прошло», дробное. Целая часть — номер итерации, дробная — положение внутри неё. `iterationStart: 0.5` просто начинает отсчёт с середины итерации.',
        code: `const overall = activeTime / duration + iterationStart;
let simple = overall % 1;
let iteration = Math.floor(overall);`,
      },
      {
        title: 'Край: 1, а не 0',
        text: 'Когда анимация закончена ровно на целой границе (3 итерации, конец), `overall % 1` даёт 0, и мы получили бы «начало четвёртой итерации». Спецификация требует другого: «конец третьей» — прогресс 1, итерация 2. Для дробных (`1.5`) исключения нет: там остаток честный.',
        code: `if (activeTime === activeDuration && iterations > 0 && (iterations + iterationStart) % 1 === 0) {
  simple = 1; iteration -= 1;
}`,
      },
      {
        title: 'Direction',
        text: 'Направление применяется **после** вычисления прогресса: `reverse` всегда отражает его (`1 − simple`), `alternate` отражает нечётные итерации, `alternate-reverse` — чётные. Поэтому `alternate` с двумя итерациями и `forwards` останавливается в начале, а не в конце.',
      },
      {
        title: 'Что осталось за кадром',
        text: 'В браузере к `progress` дальше применяется **easing** (урок 01) и результат подставляется в интерполяцию keyframes. Мы остановились на самой интересной части — на модели времени.',
      },
    ],
    mistakes: [
      'Применять `direction` к общему времени, а не к прогрессу внутри итерации: `alternate` перестаёт чередоваться.',
      'Не обрабатывать исключение на границе: `fill: forwards` после целых итераций показывает начало, а не конец.',
      'Закреплять итог через `fill: forwards`: значение держит сама анимация, а не стиль элемента. `cancel()` его сбросит, а браузер может сам удалить такую анимацию, когда поверх заиграет другая на том же свойстве. Надёжнее `commitStyles()`, затем `cancel()`.',
      'Делить на `duration` до проверки фазы: в `before` без `backwards` можно получить отрицательное время и «эффект» там, где его быть не должно.',
    ],
  },
  hints: [
    'Определите `activeTime` по фазе; если эффект не применяется — верните `null` сразу.',
    '`overall = activeTime / duration + iterationStart`; `iteration = Math.floor(overall)`, `simple = overall % 1`.',
    'Исключение конца: `activeTime === activeDuration`, `iterations > 0`, `(iterations + iterationStart) % 1 === 0` — тогда `simple = 1` и `iteration` на единицу меньше.',
    'Направление накладывается в самом конце, по чётности `iteration`.',
  ],
});

export const waapiDemo = playground({
  id: 'anim-waapi-demo',
  env: 'react',
  title: 'Animation: play, pause, reverse, playbackRate',
  code: `
import { useEffect, useRef, useState } from 'react';

const css = \`
.track { position: relative; height: 44px; border-radius: 22px; background: #ececf3; margin: 12px 0; }
.ball { position: absolute; top: 6px; left: 6px; width: 32px; height: 32px; border-radius: 50%; background: #4f46e5; }
.row { font: 14px system-ui; margin: 6px 0; display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
button { font: 14px system-ui; padding: 6px 12px; }
code { background: #ececf3; padding: 1px 5px; border-radius: 4px; }
\`;

export default function App() {
  const ball = useRef(null);
  const anim = useRef(null);
  const [info, setInfo] = useState({ state: 'idle', time: 0, rate: 1, count: 0 });
  const [rate, setRate] = useState(1);

  useEffect(() => {
    const a = ball.current.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(240px)' }],
      { duration: 2000, easing: 'ease-in-out', fill: 'both' }
    );
    a.pause();
    anim.current = a;
    let id;
    const poll = () => {
      setInfo({
        state: a.playState,
        time: Math.round(a.currentTime ?? 0),
        rate: a.playbackRate,
        count: ball.current.getAnimations().length,
      });
      id = requestAnimationFrame(poll);
    };
    id = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(id);
      a.cancel();
    };
  }, []);

  const run = (fn) => () => fn(anim.current);

  return (
    <>
      <style>{css}</style>
      <div className="track"><div ref={ball} className="ball" /></div>
      <div className="row">
        <button onClick={run((a) => a.play())}>play()</button>
        <button onClick={run((a) => a.pause())}>pause()</button>
        <button onClick={run((a) => a.reverse())}>reverse()</button>
        <button onClick={run((a) => a.finish())}>finish()</button>
        <button onClick={run((a) => { a.currentTime = 0; a.pause(); })}>в начало</button>
      </div>
      <div className="row">
        playbackRate: {rate.toFixed(1)}
        <input
          type="range" min="-2" max="2" step="0.5" value={rate}
          onChange={(e) => { const v = Number(e.target.value); setRate(v); anim.current.updatePlaybackRate(v); }}
        />
      </div>
      <div className="row">
        <code>playState</code> {info.state} · <code>currentTime</code> {info.time} мс ·{' '}
        <code>playbackRate</code> {info.rate} · <code>getAnimations()</code> {info.count}
      </div>
    </>
  );
}
`,
});
