import { describe, expect, it } from 'vitest';
import {
  HASH_PROJECT,
  HMR_PROJECT,
  LESSON_PROJECT,
  SHAKE_PROJECT,
  SHARED_PROJECT,
  UIKIT_PROJECT,
  changedFiles,
  dfsSteps,
  fnv1a,
  g,
  hashBuild,
  hashedName,
  hmrBoundary,
  shakeSizes,
  splitChunks,
  treeShake,
  withPackageSideEffects,
} from './modgraph';

describe('dfsSteps — CodeSteps «visit(path)» (22/02)', () => {
  it('порядок записи как в уроке, old.js не достигнут', () => {
    const steps = dfsSteps(LESSON_PROJECT, 'src/main.js');
    expect(steps.at(-1)!.visited).toEqual(['src/main.js', 'src/math.js', 'src/ui.js', 'src/admin.js', 'src/charts.js']);
    expect(steps.filter((s) => s.skip).map((s) => `${s.from}→${s.path}`)).toEqual(['src/ui.js→src/math.js', 'src/admin.js→src/ui.js']);
    expect(steps.find((s) => s.path === 'src/admin.js')!.lazy).toBe(true);
  });
  it('цикл не зацикливает', () => {
    const steps = dfsSteps(g([{ id: 'a', deps: ['b'] }, { id: 'b', deps: ['a'] }]), 'a');
    expect(steps.map((s) => (s.skip ? `(${s.path})` : s.path))).toEqual(['a', 'b', '(a)']);
  });
});

describe('treeShake — пример из тестов и таблица lib.js (22/02)', () => {
  it('цепочка: a.js [f], b.js [g]; h не нужен, потому что other выброшен', () => {
    const r = treeShake(SHAKE_PROJECT, 'main.js');
    expect(r.used['a.js']).toEqual(['f']);
    expect(r.used['b.js']).toEqual(['g']);
    expect(r.used['lib.js']).toEqual(['a']);
    expect(r.whyExp['b.js#g']).toBe('a.js#f');
    expect(r.modules).toContain('polyfill.js');
  });
  it('lib.js: 2 КБ из 47', () => {
    const lib = g([
      { id: 'main.js', deps: ['lib.js'], top: ['lib.js#a'] },
      { id: 'lib.js', deps: [], exports: { a: [], b: [], c: [] }, sizes: { a: 2, b: 5, c: 40 }, sideEffects: false },
    ]);
    expect(shakeSizes(lib, 'main.js')).toEqual({ kept: 2, total: 47 });
  });
  it('полифил с sideEffects: false выбрасывается', () => {
    const m = { ...SHAKE_PROJECT, 'polyfill.js': { ...SHAKE_PROJECT['polyfill.js'], sideEffects: false } };
    expect(treeShake(m, 'main.js').modules).not.toContain('polyfill.js');
  });
  it('несуществующий экспорт — ошибка', () => {
    const m = g([{ id: 'm', deps: [], top: ['l#x'] }, { id: 'l', deps: [], exports: {} }]);
    expect(() => treeShake(m, 'm')).toThrow("'x' is not exported by 'l'");
  });
});

describe('sideEffects пакета — урок 23/02', () => {
  const mods = (field: false | string[] | undefined) => treeShake(withPackageSideEffects(UIKIT_PROJECT, 'ui-kit', field), 'src/app.js').modules;
  it('не указано: остаётся всё, даже Modal', () => {
    expect(mods(undefined)).toEqual(Object.keys(UIKIT_PROJECT));
  });
  it('false: стили кнопки пропали', () => {
    expect(mods(false)).toEqual(['src/app.js', 'ui-kit/index.js', 'ui-kit/Button.js']);
  });
  it('["*.css"]: стили кнопки на месте, Modal и его стили выброшены', () => {
    expect(mods(['*.css'])).toEqual(['src/app.js', 'ui-kit/index.js', 'ui-kit/Button.js', 'ui-kit/button.css']);
  });
});

describe('splitChunks — «Какие чанки получаются» (22/02)', () => {
  it('проект урока: admin и charts в ленивом чанке', () => {
    const r = splitChunks(LESSON_PROJECT, 'src/main.js');
    expect(r.chunks).toEqual({ main: ['src/main.js', 'src/math.js', 'src/ui.js'], 'src/admin.js': ['src/admin.js', 'src/charts.js'] });
    expect(r.loads).toEqual({ 'src/admin.js': ['src/admin.js'] });
  });
  it('a и b делят shared — общий чанк', () => {
    const r = splitChunks(SHARED_PROJECT, 'main.js');
    expect(r.chunks).toEqual({ main: ['main.js'], 'a.js': ['a.js'], 'b.js': ['b.js'], 'common(a.js+b.js)': ['shared.js'] });
    expect(r.loads).toEqual({ 'a.js': ['a.js', 'common(a.js+b.js)'], 'b.js': ['b.js', 'common(a.js+b.js)'] });
  });
});

describe('хеши — 22/01 и «Хеши чанков» (22/02)', () => {
  it('FNV-1a: числа из таблицы урока 22/01', () => {
    expect(fnv1a('a')).toBe('e40c292c');
    expect(fnv1a('b')).toBe('e70c2de5');
    expect(fnv1a('ab')).toBe('4d2505ca');
  });
  it('хеш перед последним расширением', () => {
    expect(hashedName('app.js', '3fa9c1d2')).toBe('app.3fa9c1d2.js');
    expect(hashedName('vendor.min.js', '3fa9c1d2')).toBe('vendor.min.3fa9c1d2.js');
  });
  const opts = { vendor: true };
  const before = hashBuild(HASH_PROJECT, 'src/main.js', {}, opts);
  it('три чанка: main, vendor, admin', () => {
    expect(before.files.map((f) => f.chunk)).toEqual(['main', 'vendor', 'src/admin.js']);
    expect(before.files.map((f) => f.file.replace(/\.[0-9a-f]{8}\./, '.#.'))).toEqual(['main.#.js', 'vendor.#.js', 'admin.#.js']);
  });
  it('правка charts.js: меняются admin и main, vendor — нет', () => {
    const after = hashBuild(HASH_PROJECT, 'src/main.js', { 'src/charts.js': 2 }, opts);
    expect(changedFiles(before, after)).toEqual(['main', 'src/admin.js']);
  });
  it('с рантаймом: меняются admin и runtime, main — нет', () => {
    const b = hashBuild(HASH_PROJECT, 'src/main.js', {}, { ...opts, runtime: true });
    const a = hashBuild(HASH_PROJECT, 'src/main.js', { 'src/charts.js': 2 }, { ...opts, runtime: true });
    expect(changedFiles(b, a)).toEqual(['runtime', 'src/admin.js']);
    expect(a.html[0]).toBe(a.manifest.runtime);
  });
  it('обновили react: меняются vendor и main', () => {
    const after = hashBuild(HASH_PROJECT, 'src/main.js', { react: 2 }, opts);
    expect(changedFiles(before, after)).toEqual(['main', 'vendor']);
  });
});

describe('hmrBoundary — таблица «Правим» (22/03)', () => {
  it.each([
    ['Button.jsx', false, ['Button.jsx']],
    ['App.jsx', false, ['App.jsx']],
    ['format.js', true, []],
    ['store.js', true, []],
  ])('%s', (file, reload, boundaries) => {
    const r = hmrBoundary(HMR_PROJECT, file);
    expect(r.reload).toBe(reload);
    expect(r.boundaries).toEqual(boundaries);
  });
  it('format.js: журнал доходит до main.jsx', () => {
    const r = hmrBoundary(HMR_PROJECT, 'format.js');
    expect(r.steps.map((s) => `${s.path}:${s.verdict}`)).toEqual(['format.js:up', 'App.jsx:boundary', 'Button.jsx:boundary', 'store.js:up', 'main.jsx:dead-end']);
  });
  it('если store.js принимает — три границы без перезагрузки', () => {
    const m = { ...HMR_PROJECT, 'store.js': { ...HMR_PROJECT['store.js'], accepts: true } };
    expect(hmrBoundary(m, 'format.js')).toMatchObject({ reload: false, boundaries: ['App.jsx', 'Button.jsx', 'store.js'] });
  });
});
