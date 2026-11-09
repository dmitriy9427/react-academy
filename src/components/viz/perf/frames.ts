/** Модель «кадр по потокам»: анимация `left` против `transform` при длинной задаче в главном потоке. */

export type AnimProp = 'left' | 'transform';

export interface FrameOptions {
  hz: number;
  prop: AnimProp;
  /** Когда приходит задача JS, мс от начала анимации. */
  taskStart: number;
  /** Сколько она занимает главный поток, мс. */
  taskLen: number;
  /** Длительность анимации, мс. */
  anim?: number;
  /** На сколько пикселей уезжает элемент. */
  distance?: number;
  /** Сколько главный поток тратит на style → layout → paint одного кадра `left`, мс. */
  work?: number;
}

export interface Frame {
  /** Момент смены кадра на экране (vsync), мс. */
  vsync: number;
  /** Новый кадр готов к этому vsync или на экране остался прежний. */
  fresh: boolean;
  /** Где элемент должен быть по времени, px. */
  target: number;
  /** Где он на экране на самом деле, px. */
  shown: number;
}

export interface FrameResult {
  budget: number;
  frames: Frame[];
  dropped: number;
  /** Самый большой скачок элемента между соседними кадрами, px. */
  maxJump: number;
  /** Отрезки работы главного потока над кадрами (только для `left`). */
  mainWork: { start: number; end: number }[];
}

export function frameTimeline(o: FrameOptions): FrameResult {
  const anim = o.anim ?? 300;
  const distance = o.distance ?? 240;
  const work = o.work ?? 3;
  const budget = 1000 / o.hz;
  const count = Math.round((anim * o.hz) / 1000);
  const taskEnd = o.taskStart + o.taskLen;

  const frames: Frame[] = [];
  const mainWork: { start: number; end: number }[] = [];
  let shown = 0;
  let maxJump = 0;
  for (let k = 1; k <= count; k++) {
    const vsync = k * budget;
    const target = Math.round(Math.min(1, vsync / anim) * distance * 10) / 10;
    // Кадр `left` главный поток должен посчитать в последние `work` мс перед vsync.
    // Если в этот момент он занят задачей — кадр не успевает, на экране остаётся прежний.
    const busy = o.taskLen > 0 && o.taskStart <= vsync - work && vsync - work < taskEnd;
    const fresh = o.prop === 'transform' || !busy;
    if (fresh) {
      maxJump = Math.max(maxJump, Math.round((target - shown) * 10) / 10);
      shown = target;
      if (o.prop === 'left') mainWork.push({ start: vsync - work, end: vsync });
    }
    frames.push({ vsync, fresh, target, shown });
  }
  return { budget, frames, dropped: frames.filter((f) => !f.fresh).length, maxJump, mainWork };
}

/** Что на экране в момент t: последний кадр, показанный к этому времени. */
export function shownAt(frames: Frame[], t: number): number {
  let x = 0;
  for (const f of frames) {
    if (f.vsync > t) break;
    x = f.shown;
  }
  return x;
}
