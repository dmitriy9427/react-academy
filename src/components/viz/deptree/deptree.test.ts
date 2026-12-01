import { describe, expect, it } from 'vitest';
import {
  ACME,
  ACME_GLOBAL,
  CACHE_PACKAGES,
  DEBUG_REGISTRY,
  DIAMOND,
  INSTALL_REGISTRY,
  PEER_REGISTRY,
  affected,
  checkPeers,
  hashOf,
  install,
  installSteps,
  maxSatisfying,
  parseRange,
  pnpmLayout,
  requireFromProject,
  runTasks,
  satisfies,
  topoWaves,
  treeLines,
} from './deptree';

describe('semver — числа урока 23/01', () => {
  it('таблица диапазонов', () => {
    expect(satisfies('2.9.0', '^2.4.7')).toBe(true);
    expect(satisfies('3.0.0', '^2.4.7')).toBe(false);
    expect(satisfies('2.4.6', '^2.4.7')).toBe(false);
    expect(satisfies('2.4.9', '~2.4.7')).toBe(true);
    expect(satisfies('2.5.0', '~2.4.7')).toBe(false);
    expect(satisfies('2.9.9', '2.x')).toBe(true);
    expect(satisfies('2.7.1', '>=2.0.0 <3.0.0')).toBe(true);
    expect(satisfies('3.0.0', '>=2.0.0 <3.0.0')).toBe(false);
    expect(satisfies('1.5.0', '^1.0.0 || ^2.0.0')).toBe(true);
    expect(satisfies('3.0.0', '^1.0.0 || ^2.0.0')).toBe(false);
    expect(satisfies('7.7.7', '*')).toBe(true);
  });

  it('ловушка нулевого major и границы каретки', () => {
    expect(satisfies('0.2.5', '^0.2.3')).toBe(true);
    expect(satisfies('0.3.0', '^0.2.3')).toBe(false);
    expect(satisfies('0.0.4', '^0.0.3')).toBe(false);
    const hi = (r: string) => parseRange(r)[0][0].hi;
    expect([hi('^1.2.3'), hi('^0.2.3'), hi('^0.0.3'), hi('^18'), hi('~1.2.3'), hi('~1'), hi('1.x'), hi('1.2')]).toEqual([
      '2.0.0',
      '0.3.0',
      '0.0.4',
      '19.0.0',
      '1.3.0',
      '2.0.0',
      '2.0.0',
      '1.3.0',
    ]);
  });

  it('наивысшая подходящая и ошибка разбора', () => {
    expect(maxSatisfying(['1.0.0', '1.5.0', '2.0.0'], '^1.0.0')).toBe('1.5.0');
    expect(maxSatisfying(['1.0.0'], '^3.0.0')).toBeNull();
    expect(() => satisfies('1.0.0', '^1.a')).toThrow('Invalid range: ^1.a');
  });
});

describe('install — тесты задачи 23/01', () => {
  it('совпадает с эталоном', () => {
    expect(install(INSTALL_REGISTRY, { a: '^1.0.0', d: '^1.0.0' })).toEqual({ 'node_modules/a': '1.1.0', 'node_modules/d': '1.0.0', 'node_modules/c': '1.5.0' });
    expect(install(INSTALL_REGISTRY, { a: '^1.0.0', b: '^1.0.0' })).toEqual({
      'node_modules/a': '1.1.0',
      'node_modules/b': '1.0.0',
      'node_modules/c': '1.5.0',
      'node_modules/b/node_modules/c': '2.0.0',
    });
    expect(install(INSTALL_REGISTRY, { a: '^1.0.0', c: '^2.0.0' })).toEqual({
      'node_modules/a': '1.1.0',
      'node_modules/c': '2.0.0',
      'node_modules/a/node_modules/c': '1.5.0',
    });
  });

  it('шаги: поиск вверх и три решения', () => {
    const s = installSteps(INSTALL_REGISTRY, { a: '^1.0.0', b: '^1.0.0' });
    expect(s.map((x) => `${x.name}:${x.action}`)).toEqual(['a:hoist', 'b:hoist', 'c:hoist', 'c:nest']);
    expect(s[3].looked).toEqual(['node_modules/b/node_modules/c', 'node_modules/c']);
    expect(s[3].found).toBe('node_modules/c');
    const shared = installSteps(INSTALL_REGISTRY, { a: '^1.0.0', d: '^1.0.0' });
    expect(shared.at(-1)!.action).toBe('reuse');
  });

  it('дерево npm ls: вложенные под родителем', () => {
    const t = install(DEBUG_REGISTRY, { debug: '^4.3.0', ms: '2.0.0' });
    expect(treeLines(t).map((l) => `${'  '.repeat(l.depth)}${l.name}@${l.version}`)).toEqual(['debug@4.4.3', '  ms@2.1.3', 'ms@2.0.0']);
  });
});

describe('pnpm против npm — опыт урока 23/01', () => {
  it('раскладка pnpm как в выводе урока', () => {
    const l = pnpmLayout(DEBUG_REGISTRY, { debug: '^4.3.0', ms: '^2.0.0' });
    expect(l.root).toEqual({ debug: 'debug@4.4.3', ms: 'ms@2.1.3' });
    expect(l.entries.map((e) => [e.id, e.links])).toEqual([
      ['debug@4.4.3', { ms: 'ms@2.1.3' }],
      ['ms@2.1.3', {}],
    ]);
  });

  it('phantom: require(ms) с одним debug — npm находит, pnpm нет', () => {
    expect(requireFromProject('npm', DEBUG_REGISTRY, { debug: '^4.3.0' }, 'ms')).toEqual({ ok: true, target: 'ms@2.1.3' });
    expect(requireFromProject('pnpm', DEBUG_REGISTRY, { debug: '^4.3.0' }, 'ms')).toEqual({ ok: false });
  });
});

describe('checkPeers — пример ERESOLVE урока 23/01', () => {
  it('react 17 + react-dom 18.2.0', () => {
    expect(checkPeers(PEER_REGISTRY, { 'node_modules/react': '17.0.2', 'node_modules/react-dom': '18.2.0' })).toEqual([
      'react-dom@18.2.0 requires peer react@^18.2.0, but found react@17.0.2',
    ]);
  });
  it('ui-kit: react-dom необязателен, react обязателен', () => {
    expect(checkPeers(PEER_REGISTRY, { 'node_modules/react': '17.0.2', 'node_modules/ui-kit': '1.0.0' })).toEqual([]);
    expect(checkPeers(PEER_REGISTRY, { 'node_modules/ui-kit': '1.0.0' })).toEqual([
      'ui-kit@1.0.0 requires peer react@^17.0.0 || ^18.0.0 || ^19.0.0, but it is not installed',
    ]);
  });
});

describe('монорепо 23/03', () => {
  it('волны ромба и цикл', () => {
    expect(topoWaves(DIAMOND)).toEqual({ waves: [['core', 'solo'], ['a', 'b'], ['app']] });
    const cyc = DIAMOND.map((p) => (p.name === 'core' ? { ...p, deps: ['app'] } : p));
    expect(topoWaves(cyc)).toEqual({ waves: [['solo']], cycle: 'a -> core -> app -> a' });
  });

  it('affected — таблица урока', () => {
    const names = (f: string[]) => affected(ACME, f, ACME_GLOBAL).names;
    expect(names(['packages/utils/src/format.ts'])).toEqual(['@acme/ui', '@acme/utils', 'docs', 'web']);
    expect(names(['packages/ui/src/Button.tsx'])).toEqual(['@acme/ui', 'web']);
    expect(names(['apps/web/src/main.tsx'])).toEqual(['web']);
    expect(names(['README.md'])).toEqual([]);
    expect(names(['packages/utils-extra/a.js'])).toEqual([]);
    expect(names(['pnpm-lock.yaml'])).toHaveLength(5);
    expect(affected(ACME, ['packages/utils/src/format.ts']).via).toEqual({ '@acme/utils': null, '@acme/ui': '@acme/utils', docs: '@acme/utils', web: '@acme/ui' });
  });

  it('кеш — хеши из таблицы урока', () => {
    expect(hashOf('["","utils",[["src/a.js","a1"]],[]]')).toBe('2b6b81ab');
    const cache = new Map<string, string>();
    const run = (n: string) => n + ':ok';
    const h = (r: ReturnType<typeof runTasks>) => ['utils', 'ui', 'web'].map((n) => `${r.results[n].hash} ${r.results[n].status}`);
    expect(h(runTasks(CACHE_PACKAGES({ a: 'a1', b: 'b1', c: 'c1' }), cache, run))).toEqual(['2b6b81ab miss', '10d16b3b miss', '0918db30 miss']);
    expect(h(runTasks(CACHE_PACKAGES({ a: 'a1', b: 'b1', c: 'c1' }), cache, run))).toEqual(['2b6b81ab hit', '10d16b3b hit', '0918db30 hit']);
    expect(h(runTasks(CACHE_PACKAGES({ a: 'a2', b: 'b1', c: 'c1' }), cache, run))).toEqual(['c42c7ec0 miss', '9d277b34 miss', '1b0fbb8a miss']);
    expect(h(runTasks(CACHE_PACKAGES({ a: 'a1', b: 'b1', c: 'c2' }), cache, run))).toEqual(['2b6b81ab hit', '10d16b3b hit', 'a6367d7b miss']);
  });

  it('упавшая сборка: зависимые пропущены, посторонние работают', () => {
    const r = runTasks(CACHE_PACKAGES({ a: 'a1', b: 'b1', c: 'c1' }), new Map(), (n) => {
      if (n === 'ui') throw new Error('boom ui');
      return n;
    });
    expect(Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, v.status]))).toEqual({ docs: 'miss', utils: 'miss', ui: 'failed', web: 'skipped' });
    expect(r.order).toEqual([['docs', 'utils'], ['ui'], ['web']]);
  });
});
