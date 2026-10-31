import { exercise, quiz } from '../../src/data/types';

export const whichOne = quiz({
  id: 'which-one',
  question: 'Подбери технику: **поиск с подсказками** при вводе и **обновление позиции** при скролле.',
  options: [
    { text: 'Поиск — debounce, скролл — throttle', correct: true, explain: 'Запрос нужен, когда пользователь перестал печатать. А позицию при скролле нужно обновлять регулярно, пока он идёт (или через rAF).' },
    { text: 'Поиск — throttle, скролл — debounce', explain: 'Debounce на скролле обновит позицию только после остановки — интерфейс будет «догонять».' },
    { text: 'Оба — debounce', explain: 'Для скролла это даст рывок в конце вместо плавного обновления.' },
  ],
});

export const debounce = exercise({
  id: 'debounce',
  title: 'debounce',
  level: 'M',
  starter: `
// debounce(fn, wait) — откладывает вызов fn, пока вызовы не прекратятся на wait мс.
// fn вызывается с аргументами и this ПОСЛЕДНЕГО вызова.
// У возвращённой функции есть cancel() — отменить отложенный вызов.
function debounce(fn, wait) {
  // твой код
}
`,
  solution: `
function debounce(fn, wait) {
  let timer = null;
  function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, wait);
  }
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}
`,
  tests: `
describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers());

  it('вызывает один раз после паузы', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d();
    d();
    d();
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('каждый вызов сбрасывает ожидание', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d();
    vi.advanceTimersByTime(90);
    d();
    vi.advanceTimersByTime(90);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('использует последние аргументы', () => {
    const fn = vi.fn();
    const d = debounce(fn, 50);
    d('r');
    d('re');
    d('rea');
    vi.advanceTimersByTime(50);
    expect(fn).toHaveBeenCalledWith('rea');
  });
  it('сохраняет this', () => {
    const obj = { v: 42, f: debounce(function () { this.got = this.v; }, 10) };
    obj.f();
    vi.advanceTimersByTime(10);
    expect(obj.got).toBe(42);
  });
  it('cancel', () => {
    const fn = vi.fn();
    const d = debounce(fn, 50);
    d();
    d.cancel();
    vi.advanceTimersByTime(100);
    expect(fn).not.toHaveBeenCalled();
  });
});
`,
  hints: [
    'В замыкании храни id таймера. Каждый вызов: `clearTimeout(timer)` и новый `setTimeout`.',
    'Чтобы сохранить `this`, возвращай обычную `function` и вызывай `fn.apply(this, args)` внутри стрелки в setTimeout.',
  ],
});

export const throttle = exercise({
  id: 'throttle',
  title: 'throttle (leading + trailing)',
  level: 'S',
  starter: `
// throttle(fn, wait) — вызывает fn не чаще раза в wait мс:
// - первый вызов выполняется сразу (leading)
// - вызовы внутри окна не теряются: последний из них выполнится в конце окна (trailing)
function throttle(fn, wait) {
  // твой код
}
`,
  solution: `
function throttle(fn, wait) {
  let last = -Infinity;
  let timer = null;
  let pendingArgs = null;
  let pendingThis = null;

  function invoke(ctx, args) {
    last = Date.now();
    fn.apply(ctx, args);
  }

  return function (...args) {
    const remaining = wait - (Date.now() - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      invoke(this, args);
      return;
    }
    pendingArgs = args;
    pendingThis = this;
    if (!timer) {
      timer = setTimeout(() => {
        timer = null;
        invoke(pendingThis, pendingArgs);
      }, remaining);
    }
  };
}
`,
  tests: `
describe('throttle', () => {
  beforeEach(() => vi.useFakeTimers());

  it('первый вызов — сразу', () => {
    const fn = vi.fn();
    throttle(fn, 100)('a');
    expect(fn).toHaveBeenCalledWith('a');
  });
  it('вызовы внутри окна схлопываются в один trailing с последними аргументами', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t(1);
    vi.advanceTimersByTime(20);
    t(2);
    vi.advanceTimersByTime(20);
    t(3);
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(3);
  });
  it('при постоянных вызовах — не чаще раза в окно', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    for (let i = 0; i < 50; i++) {
      t(i);
      vi.advanceTimersByTime(10);
    }
    vi.advanceTimersByTime(100);
    expect(fn.mock.calls.length).toBeGreaterThanOrEqual(5);
    expect(fn.mock.calls.length).toBeLessThanOrEqual(6);
  });
  it('после паузы снова срабатывает сразу', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t();
    vi.advanceTimersByTime(500);
    t();
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
`,
  hints: [
    'Храни время последнего вызова. Если окно прошло — вызывай сразу.',
    'Если окно ещё не прошло — запомни аргументы и, если таймера нет, поставь его на оставшееся время.',
    'Время берётся из `Date.now()` — фейковые таймеры в тестах сдвигают и его.',
  ],
});
