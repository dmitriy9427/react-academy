import { exercise, predict } from '../../src/data/types';

export const traps = predict({
  id: 'traps',
  level: 'M',
  code: `
const target = { name: 'Ann' };
const proxy = new Proxy(target, {
  get(t, key) {
    console.log('get', key);
    return key in t ? t[key] : 'по умолчанию';
  },
  set(t, key, value) {
    console.log('set', key, value);
    t[key] = value;
    return true;
  },
});

proxy.name;
proxy.age = 30;
console.log(proxy.city);
console.log(target.age);
`,
  expected: ['get name', 'set age 30', 'get city', 'по умолчанию', '30'],
});

export const validation = exercise({
  id: 'validation',
  title: 'Объект с валидацией',
  level: 'M',
  starter: `
// withValidation(obj, schema) возвращает прокси над obj.
// schema — { ключ: (value) => boolean }. При записи значения, не прошедшего проверку,
// бросай TypeError с текстом «Некорректное значение для <ключ>».
// Ключи, которых нет в схеме, записываются без проверки.
function withValidation(obj, schema) {
  return obj;
}
`,
  solution: `
function withValidation(obj, schema) {
  return new Proxy(obj, {
    set(target, key, value, receiver) {
      const check = schema[key];
      if (check && !check(value)) {
        throw new TypeError('Некорректное значение для ' + String(key));
      }
      return Reflect.set(target, key, value, receiver);
    },
  });
}
`,
  tests: `
const schema = {
  age: (v) => Number.isInteger(v) && v >= 0,
  email: (v) => typeof v === 'string' && v.includes('@'),
};
describe('withValidation', () => {
  it('пропускает корректные значения', () => {
    const user = withValidation({}, schema);
    user.age = 30;
    user.email = 'a@b.c';
    expect(user).toEqual({ age: 30, email: 'a@b.c' });
  });
  it('отклоняет некорректные', () => {
    const user = withValidation({}, schema);
    expect(() => { user.age = -1; }).toThrow('Некорректное значение для age');
    expect(() => { user.email = 'нет собаки'; }).toThrow(TypeError);
  });
  it('ключи вне схемы — без проверки', () => {
    const user = withValidation({}, schema);
    user.nickname = 42;
    expect(user.nickname).toBe(42);
  });
  it('пишет в исходный объект', () => {
    const raw = {};
    withValidation(raw, schema).age = 5;
    expect(raw.age).toBe(5);
  });
});
`,
  hints: ['Нужна только ловушка `set`. Не забудь вернуть `true` (или результат `Reflect.set`) — в strict mode `false` бросит ошибку.'],
});

export const reactive = exercise({
  id: 'reactive',
  title: 'Реактивность как во Vue',
  level: 'S+',
  starter: `
// reactive(obj) — прокси, который отслеживает чтения и записи.
// effect(fn) — сразу выполняет fn и перезапускает её каждый раз,
// когда меняется любое свойство, прочитанное внутри fn.
// Запись того же значения не должна перезапускать эффекты.
function reactive(obj) {
  return obj;
}
function effect(fn) {
  fn();
}
`,
  solution: `
let activeEffect = null;
const deps = new WeakMap(); // target → Map(key → Set(effect))

function track(target, key) {
  if (!activeEffect) return;
  let byKey = deps.get(target);
  if (!byKey) deps.set(target, (byKey = new Map()));
  let effects = byKey.get(key);
  if (!effects) byKey.set(key, (effects = new Set()));
  effects.add(activeEffect);
}

function trigger(target, key) {
  const effects = deps.get(target)?.get(key);
  if (effects) [...effects].forEach((run) => run());
}

function reactive(obj) {
  return new Proxy(obj, {
    get(target, key, receiver) {
      track(target, key);
      return Reflect.get(target, key, receiver);
    },
    set(target, key, value, receiver) {
      const old = target[key];
      const ok = Reflect.set(target, key, value, receiver);
      if (!Object.is(old, value)) trigger(target, key);
      return ok;
    },
  });
}

function effect(fn) {
  const run = () => {
    const prev = activeEffect;
    activeEffect = run;
    try {
      fn();
    } finally {
      activeEffect = prev;
    }
  };
  run();
}
`,
  tests: `
describe('reactive + effect', () => {
  it('эффект выполняется сразу', () => {
    const spy = vi.fn();
    effect(spy);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('перезапускается при изменении прочитанного свойства', () => {
    const state = reactive({ count: 0 });
    let seen;
    effect(() => { seen = state.count; });
    state.count = 5;
    expect(seen).toBe(5);
  });
  it('не реагирует на непрочитанные свойства', () => {
    const state = reactive({ a: 1, b: 1 });
    const spy = vi.fn(() => state.a);
    effect(spy);
    state.b = 2;
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('не перезапускается при записи того же значения', () => {
    const state = reactive({ a: 1 });
    const spy = vi.fn(() => state.a);
    effect(spy);
    state.a = 1;
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('производное значение', () => {
    const cart = reactive({ price: 100, qty: 2 });
    let total = 0;
    effect(() => { total = cart.price * cart.qty; });
    cart.qty = 3;
    expect(total).toBe(300);
    cart.price = 50;
    expect(total).toBe(150);
  });
});
`,
  hints: [
    'Глобальная переменная `activeEffect`: `effect` выставляет её на время выполнения `fn`.',
    'В ловушке `get` запоминай связь «объект + ключ → activeEffect» (это `track`). Удобна структура `WeakMap → Map → Set`.',
    'В ловушке `set` после записи перезапусти все эффекты этого ключа (`trigger`), если значение изменилось.',
  ],
});
