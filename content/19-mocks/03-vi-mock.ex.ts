import { exercise, quiz } from '../../src/data/types';

export const registry = exercise({
  id: 'module-registry-mocks',
  title: '🔧 Реестр модулей с моками',
  level: 'S+',
  starter: `
// Упрощённая модель того, как Vitest подменяет модули.
// createRegistry() → {
//   define(name, factory)   — factory(require) возвращает объект экспортов модуля
//   require(name)           — экспорты; factory вызывается ОДИН раз, результат кэшируется.
//                             Если на модуль зарегистрирован мок — отдаётся мок (тоже с кэшем)
//   mock(name, factory)     — factory(importOriginal) → экспорты мока; importOriginal() даёт настоящий модуль
//   importActual(name)      — настоящий модуль в обход мока (свой кэш)
//   resetModules()          — очистить кэши (определения и моки остаются)
//   нет модуля → Error('Cannot find module ' + name)
// Важно: мок не «перепрошивает» модули, которые УЖЕ загружены и держат старую ссылку.
function createRegistry() {
  const defs = new Map();
  return {
    define: (name, factory) => defs.set(name, factory),
    require(name) {
      return defs.get(name)((n) => this.require(n));
    },
    mock() {},
    importActual() {},
    resetModules() {},
  };
}
`,
  solution: `
function createRegistry() {
  const defs = new Map();
  const mocks = new Map();
  const cache = new Map();
  const actualCache = new Map();

  const load = (name) => {
    if (actualCache.has(name)) return actualCache.get(name);
    const factory = defs.get(name);
    if (!factory) throw new Error('Cannot find module ' + name);
    const exports = factory(registry.require);
    actualCache.set(name, exports);
    return exports;
  };

  const registry = {
    define: (name, factory) => void defs.set(name, factory),
    require(name) {
      if (cache.has(name)) return cache.get(name);
      const exports = mocks.has(name) ? mocks.get(name)(() => load(name)) : load(name);
      cache.set(name, exports);
      return exports;
    },
    mock: (name, factory) => void mocks.set(name, factory),
    importActual: load,
    resetModules() {
      cache.clear();
      actualCache.clear();
    },
  };
  return registry;
}
`,
  tests: `
const setup = () => {
  const r = createRegistry();
  let apiLoads = 0;
  r.define('api', () => {
    apiLoads++;
    return { getUser: (id) => ({ id, name: 'Real' }), VERSION: 2 };
  });
  r.define('profile', (require) => {
    const api = require('api');
    return { title: (id) => 'Профиль ' + api.getUser(id).name };
  });
  return { r, loads: () => apiLoads };
};

it('кэш: модуль выполняется один раз', () => {
  const { r, loads } = setup();
  expect(r.require('api')).toBe(r.require('api'));
  r.require('profile');
  expect(loads()).toBe(1);
  expect(() => r.require('nope')).toThrow('Cannot find module nope');
});
it('мок подменяет модуль для тех, кто импортирует после', () => {
  const { r } = setup();
  r.mock('api', () => ({ getUser: (id) => ({ id, name: 'Mock' }) }));
  expect(r.require('profile').title(1)).toBe('Профиль Mock');
});
it('частичный мок через importOriginal', () => {
  const { r } = setup();
  r.mock('api', (importOriginal) => ({ ...importOriginal(), getUser: () => ({ name: 'Partial' }) }));
  expect(r.require('api').VERSION).toBe(2);
  expect(r.require('profile').title(1)).toBe('Профиль Partial');
});
it('importActual — в обход мока', () => {
  const { r } = setup();
  r.mock('api', () => ({ getUser: () => ({ name: 'Mock' }) }));
  expect(r.importActual('api').getUser(1).name).toBe('Real');
  expect(r.require('api').getUser(1).name).toBe('Mock');
});
it('мок ПОСЛЕ загрузки не действует, пока не resetModules', () => {
  const { r, loads } = setup();
  const before = r.require('profile');
  r.mock('api', () => ({ getUser: () => ({ name: 'Mock' }) }));
  expect(before.title(1)).toBe('Профиль Real');
  expect(r.require('profile').title(1)).toBe('Профиль Real');
  r.resetModules();
  expect(r.require('profile').title(1)).toBe('Профиль Mock');
  expect(loads()).toBe(1);
});
`,
  hints: [
    'Два кэша: для require (то, что видят модули — мок или оригинал) и для настоящих модулей (importActual).',
    'require: есть в кэше → вернуть; иначе мок ? mockFactory(() => load(name)) : load(name); положить в кэш.',
    'resetModules чистит кэши, но не определения и не моки — как vi.resetModules.',
  ],
});

export const hoistQuiz = quiz({
  id: 'hoist-reference-error',
  question: 'Почему этот тест падает с ReferenceError?',
  code: `import { getUser } from './api';
const mockUser = { name: 'Ann' };
vi.mock('./api', () => ({ getUser: () => mockUser }));`,
  options: [
    { text: 'vi.mock поднимается выше всего файла, и фабрика выполняется при импорте ./api — до объявления const mockUser (TDZ)', correct: true, explain: 'Лечится vi.hoisted(() => ({ mockUser: … })) или созданием значения прямо в фабрике.' },
    { text: 'В фабрике нельзя возвращать объекты', explain: 'Фабрика и должна вернуть объект экспортов.' },
    { text: 'getUser импортирован до мока, поэтому он настоящий', explain: 'Из-за hoisting импорт выполнится уже после регистрации мока. Порядок в тексте не важен.' },
  ],
});

export const defaultQuiz = quiz({
  id: 'mock-default-export',
  question: 'Модуль `./logger` экспортирует `export default function log() {}`. Какая фабрика правильная?',
  options: [
    { text: "vi.mock('./logger', () => ({ default: vi.fn() }))", correct: true, explain: 'Для ESM default — обычное поле default объекта модуля.' },
    { text: "vi.mock('./logger', () => vi.fn())", explain: 'Фабрика должна вернуть объект модуля, а не сам экспорт: получишь «default is not a function» или «No default export defined».' },
    { text: "vi.mock('./logger', () => ({ log: vi.fn() }))", explain: 'Это именованный экспорт log, а код импортирует default.' },
  ],
});
