// Модель визуализации FixedStepViz (урок 43/01): цикл с фиксированным шагом и аккумулятором, кадр за кадром.
// Те же формулы, что в runGame (src/engine/game.ts) и в решении задачи урока, только время — в миллисекундах.
//
// Кадры экрана приходят по vsync: раз в 1000/displayHz мс. Если update дорогой и кадр не успел за интервал,
// следующий кадр ждёт ближайшего vsync после окончания работы — так растёт dt и возникает «спираль смерти».

export interface StepParams {
  /** Частота экрана, Гц. */
  displayHz: number;
  /** Неровный экран: часть кадров пропускается (интервал ×2), как при занятом главном потоке. */
  jitter: boolean;
  /** Частота симуляции, Гц: шаг = 1000 / stepHz мс. */
  stepHz: number;
  /** На кадре spikeAt придёт рывок +300 мс (вкладка подвисла). */
  spike: boolean;
  /** Ограничивать кадр значением maxFrame (по умолчанию 250 мс, как в runGame). */
  clamp: boolean;
  maxFrame?: number;
  /** Сколько миллисекунд реального времени съедает один update. */
  updateCost: number;
  /** Сколько кадров считать. */
  frames: number;
}

export interface FrameInfo {
  index: number;
  /** Реальное время кадра (timestamp rAF), мс. */
  t: number;
  /** Реальный промежуток с прошлого кадра, мс. */
  dt: number;
  /** Сколько из dt учтено после ограничения maxFrame. */
  counted: number;
  /** Аккумулятор до кадра и после добавления counted. */
  accBefore: number;
  accAdded: number;
  updates: number;
  accAfter: number;
  /** accAfter / step — доля шага для интерполяции. */
  alpha: number;
  /** Сколько реального времени заняли update этого кадра. */
  busy: number;
  /** Время симуляции после кадра (updates × step с начала), мс. */
  simTime: number;
}

export const SPIKE_AT = 6;
export const SPIKE_MS = 300;
export const DEFAULT_MAX_FRAME = 250;
/** Защита модели от бесконечной спирали: больше этого update за кадр не считаем. */
export const UPDATE_CAP = 240;
const EPS = 1e-9;
const JITTER = [1, 1, 2, 1, 1, 1, 2, 1, 2, 1];

export function simulateFixedStep(p: StepParams) {
  const step = 1000 / p.stepHz;
  const interval = 1000 / p.displayHz;
  const maxFrame = p.maxFrame ?? DEFAULT_MAX_FRAME;
  const frames: FrameInfo[] = [];
  let t = 0;
  let acc = 0;
  let sim = 0;
  let prevBusy = 0;
  let spiral = false;
  for (let i = 0; i < p.frames; i++) {
    let dt = 0;
    if (i > 0) {
      const vsyncs = p.jitter ? JITTER[i % JITTER.length] : 1;
      // Кадр не может прийти, пока не закончилась работа прошлого: ждём ближайший vsync после неё
      const need = Math.max(vsyncs, Math.ceil(prevBusy / interval - EPS));
      dt = need * interval + (p.spike && i === SPIKE_AT ? SPIKE_MS : 0);
      t += dt;
    }
    const counted = p.clamp ? Math.min(dt, maxFrame) : dt;
    const accBefore = acc;
    acc += counted;
    const accAdded = acc;
    let updates = 0;
    while (acc >= step - EPS && updates < UPDATE_CAP) {
      acc -= step;
      updates++;
      sim += step;
    }
    if (updates >= UPDATE_CAP) spiral = true;
    if (acc < 0) acc = 0;
    const busy = updates * p.updateCost;
    prevBusy = busy;
    frames.push({ index: i, t, dt, counted, accBefore, accAdded, updates, accAfter: acc, alpha: acc / step, busy, simTime: sim });
  }
  const last = frames[frames.length - 1];
  // Отставание симуляции от реального времени: растёт без конца — спираль; ровно — игра идёт в реальном темпе
  const lag = last.t - last.simTime;
  return { frames, step, interval, spiral, lag };
}

/** Пояснение к кадру одной строкой (числа как в тексте урока). */
export function explainFrame(f: FrameInfo, step: number, clamp: boolean, maxFrame = DEFAULT_MAX_FRAME): string {
  const n = (x: number) => x.toFixed(1).replace('.', ',');
  if (f.index === 0) return `Кадр 0: первый вызов — прошлого кадра нет, dt = 0. Аккумулятор 0, update не вызывается, рисуем начальное состояние.`;
  const clampNote = clamp && f.dt > maxFrame ? ` (обрезано с ${n(f.dt)} до maxFrame = ${n(maxFrame)})` : '';
  const upd =
    f.updates === 0
      ? `меньше шага ${n(step)} — update не вызывается`
      : `${f.updates} × update по ${n(step)} мс (−${n(f.updates * step)})`;
  return `Кадр ${f.index}: t = ${n(f.t)} мс, dt = ${n(f.dt)} мс${clampNote}. Аккумулятор ${n(f.accBefore)} + ${n(f.counted)} = ${n(f.accAdded)} мс → ${upd} → осталось ${n(f.accAfter)} мс, alpha = ${f.alpha.toFixed(2).replace('.', ',')}.`;
}
