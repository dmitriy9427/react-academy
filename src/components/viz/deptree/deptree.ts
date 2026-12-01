/**
 * Модель для DepTreeViz (модуль 23): semver-диапазоны, раскладка node_modules в npm и pnpm, peer-проверка,
 * волны сборки монорепо, affected и кеш задач по хешу. Правила — те же, что в эталонных решениях задач
 * 23/01 (compareVersions, satisfies, install, checkPeers) и 23/03 (topoOrder, affected, createTaskRunner).
 */

/* ---------------- semver (23/01) ---------------- */

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  return 0;
}

/** Одно слово диапазона в виде границ: lo (включительно) и hi (не включая, кроме <=). */
export type WordBounds = {
  word: string;
  lo?: string;
  loInc: boolean;
  hi?: string;
  hiInc: boolean;
  /** как получили верхнюю границу — подпись для ученика */
  how: string;
};

/** Границы одного слова по правилам задачи satisfies. Ошибка — как в эталоне: 'Invalid range: …'. */
export function wordBounds(word: string, range = word): WordBounds {
  const m = /^(>=|<=|>|<|=|\^|~)?v?(.*)$/.exec(word)!;
  const op = m[1] || '';
  const parts: number[] = [];
  for (const t of m[2].split('.')) {
    if (t === 'x' || t === 'X' || t === '*') break;
    if (!/^\d+$/.test(t)) throw new Error('Invalid range: ' + range);
    parts.push(Number(t));
  }
  if (parts.length > 3 || (m[2] === '' && word !== '')) throw new Error('Invalid range: ' + range);
  const n = parts.length;
  if (n === 0) return { word, loInc: true, hiInc: false, how: 'любая версия' };
  const fill = (p: number[]) => [p[0] || 0, p[1] || 0, p[2] || 0].join('.');
  const bump = (idx: number) => {
    const p = parts.slice(0, idx + 1);
    p[idx] += 1;
    return fill(p);
  };
  const low = fill(parts);
  if (op === '>=' || op === '<=' || op === '>' || op === '<') {
    if (n < 3) throw new Error('Invalid range: ' + range);
    if (op === '>=') return { word, lo: low, loInc: true, hiInc: false, how: 'только нижняя граница' };
    if (op === '>') return { word, lo: low, loInc: false, hiInc: false, how: 'только нижняя граница, сама не входит' };
    if (op === '<=') return { word, hi: low, loInc: true, hiInc: true, how: 'только верхняя граница, сама входит' };
    return { word, hi: low, loInc: true, hiInc: false, how: 'только верхняя граница' };
  }
  if ((op === '' || op === '=') && n === 3) return { word, lo: low, loInc: true, hi: low, hiInc: true, how: 'ровно эта версия' };
  const PART = ['major', 'minor', 'patch'];
  let idx: number;
  let how: string;
  if (op === '^') {
    idx = parts.findIndex((x) => x !== 0);
    if (idx === -1) idx = n - 1;
    how = `каретка: первая ненулевая часть — ${PART[idx]}, её +1`;
  } else if (op === '~') {
    idx = n === 1 ? 0 : 1;
    how = n === 1 ? 'тильда без minor: +1 к major' : 'тильда: +1 к minor';
  } else {
    idx = n - 1;
    how = `+1 к последней написанной части (${PART[idx]})`;
  }
  return { word, lo: low, loInc: true, hi: bump(idx), hiInc: false, how };
}

/** Диапазон → альтернативы (через ||) → слова с границами */
export function parseRange(range: string): WordBounds[][] {
  return range.split('||').map((alt) =>
    alt
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => wordBounds(w, range)),
  ).map((ws) => (ws.length ? ws : [{ word: '*', loInc: true, hiInc: false, how: 'любая версия' }]));
}

function inWord(v: string, b: WordBounds): boolean {
  if (b.lo != null) {
    const c = compareVersions(v, b.lo);
    if (b.loInc ? c < 0 : c <= 0) return false;
  }
  if (b.hi != null) {
    const c = compareVersions(v, b.hi);
    if (b.hiInc ? c > 0 : c >= 0) return false;
  }
  return true;
}

export function satisfies(version: string, range: string): boolean {
  return parseRange(range).some((alt) => alt.every((b) => inWord(version, b)));
}

/** Наивысшая подходящая версия или null */
export function maxSatisfying(versions: string[], range: string): string | null {
  const ok = versions.filter((v) => satisfies(v, range)).sort(compareVersions);
  return ok.length ? ok[ok.length - 1] : null;
}

/* ---------------- npm: install по шагам (23/01) ---------------- */

export type Registry = Record<
  string,
  Record<string, { dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; peerDependenciesMeta?: Record<string, { optional?: boolean }> }>
>;
/** «путь → версия», как в задаче install */
export type Tree = Record<string, string>;

export function parentDir(dir: string): string {
  const i = dir.lastIndexOf('/node_modules/');
  return i === -1 ? '' : dir.slice(0, i);
}

/** findNearest с записью всех проверенных путей */
export function findNearestTrace(tree: Tree, from: string, name: string): { found: string | null; looked: string[] } {
  const looked: string[] = [];
  let dir = from;
  for (;;) {
    const path = (dir ? dir + '/' : '') + 'node_modules/' + name;
    looked.push(path);
    if (path in tree) return { found: path, looked };
    if (dir === '') return { found: null, looked };
    dir = parentDir(dir);
  }
}

export type InstallStep = {
  from: string;
  name: string;
  range: string;
  version: string;
  looked: string[];
  found: string | null;
  action: 'reuse' | 'nest' | 'hoist';
  /** куда положили (нет у reuse) */
  path?: string;
  /** дерево после шага */
  tree: Tree;
  /** очередь после шага */
  queue: { from: string; name: string; range: string }[];
};

export function installSteps(registry: Registry, rootDeps: Record<string, string>): InstallStep[] {
  const tree: Tree = {};
  const queue = Object.keys(rootDeps).map((name) => ({ from: '', name, range: rootDeps[name] }));
  const steps: InstallStep[] = [];
  while (queue.length > 0) {
    const { from, name, range } = queue.shift()!;
    const versions = registry[name];
    if (!versions) throw new Error('Package not found: ' + name);
    const version = maxSatisfying(Object.keys(versions), range);
    if (version == null) throw new Error('No version of ' + name + ' satisfies ' + range);
    const { found, looked } = findNearestTrace(tree, from, name);
    let path: string | undefined;
    let action: InstallStep['action'];
    if (found === null) {
      path = 'node_modules/' + name;
      action = 'hoist';
    } else if (satisfies(tree[found], range)) {
      action = 'reuse';
    } else {
      path = (from ? from + '/' : '') + 'node_modules/' + name;
      action = 'nest';
    }
    if (path) {
      tree[path] = version;
      const deps = versions[version].dependencies ?? {};
      for (const dep of Object.keys(deps)) queue.push({ from: path, name: dep, range: deps[dep] });
    }
    steps.push({ from, name, range, version, looked, found, action, path, tree: { ...tree }, queue: queue.map((q) => ({ ...q })) });
  }
  return steps;
}

export function install(registry: Registry, rootDeps: Record<string, string>): Tree {
  const s = installSteps(registry, rootDeps);
  return s.length ? s[s.length - 1].tree : {};
}

/** Имя пакета по пути: 'node_modules/b/node_modules/@s/c' → '@s/c' */
export const nameOf = (path: string) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);

/** Строки дерева в духе `npm ls`: пути отсортированы так, что вложенные идут под родителем */
export function treeLines(tree: Tree): { path: string; name: string; version: string; depth: number }[] {
  const paths = Object.keys(tree).sort((a, b) => {
    const pa = a.split('/node_modules/');
    const pb = b.split('/node_modules/');
    for (let i = 0; i < Math.min(pa.length, pb.length); i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
    return pa.length - pb.length;
  });
  return paths.map((path) => ({ path, name: nameOf(path), version: tree[path], depth: path.split('/node_modules/').length - 1 }));
}

/* ---------------- pnpm: хранилище + ссылки (23/01) ---------------- */

export type PnpmEntry = {
  /** 'debug@4.4.3' — папка .pnpm/debug@4.4.3/node_modules/ */
  id: string;
  name: string;
  version: string;
  /** зависимости: имя → id, ссылки рядом с пакетом */
  links: Record<string, string>;
};

/** Раскладка pnpm: в корне ссылки только на объявленное, остальное — в .pnpm, у каждого пакета свои ссылки. */
export function pnpmLayout(registry: Registry, rootDeps: Record<string, string>): { root: Record<string, string>; entries: PnpmEntry[] } {
  const entries = new Map<string, PnpmEntry>();
  const resolve = (name: string, range: string): string => {
    const versions = registry[name];
    if (!versions) throw new Error('Package not found: ' + name);
    const version = maxSatisfying(Object.keys(versions), range);
    if (version == null) throw new Error('No version of ' + name + ' satisfies ' + range);
    const id = `${name}@${version}`;
    if (!entries.has(id)) {
      const e: PnpmEntry = { id, name, version, links: {} };
      entries.set(id, e);
      const deps = versions[version].dependencies ?? {};
      for (const d of Object.keys(deps)) e.links[d] = resolve(d, deps[d]);
    }
    return id;
  };
  const root: Record<string, string> = {};
  for (const n of Object.keys(rootDeps)) root[n] = resolve(n, rootDeps[n]);
  return { root, entries: [...entries.values()].sort((a, b) => (a.id < b.id ? -1 : 1)) };
}

/** require(name) из кода проекта: что найдёт Node в каждой раскладке */
export function requireFromProject(manager: 'npm' | 'pnpm', registry: Registry, rootDeps: Record<string, string>, name: string): { ok: true; target: string } | { ok: false } {
  if (manager === 'npm') {
    const tree = install(registry, rootDeps);
    const path = 'node_modules/' + name;
    return path in tree ? { ok: true, target: `${name}@${tree[path]}` } : { ok: false };
  }
  const { root } = pnpmLayout(registry, rootDeps);
  return name in root ? { ok: true, target: root[name] } : { ok: false };
}

/* ---------------- peerDependencies (23/01) ---------------- */

export function checkPeers(registry: Registry, tree: Tree): string[] {
  const problems: string[] = [];
  for (const path of Object.keys(tree).sort()) {
    const name = nameOf(path);
    const version = tree[path];
    const meta = registry[name][version];
    const peers = meta.peerDependencies ?? {};
    const optional = meta.peerDependenciesMeta ?? {};
    for (const peer of Object.keys(peers)) {
      const range = peers[peer];
      const where = findNearestTrace(tree, path, peer).found;
      const head = `${name}@${version} requires peer ${peer}@${range}, but `;
      if (where === null) {
        if (!optional[peer]?.optional) problems.push(head + 'it is not installed');
      } else if (!satisfies(tree[where], range)) {
        problems.push(head + `found ${peer}@${tree[where]}`);
      }
    }
  }
  return problems;
}

/* ---------------- монорепо: волны (23/03) ---------------- */

export type WsPackage = { name: string; deps: string[]; dir?: string };

/** Волны как в topoOrder; при цикле — сам цикл 'a -> b -> a' */
export function topoWaves(packages: WsPackage[]): { waves: string[][]; cycle?: string } {
  const names = new Set(packages.map((p) => p.name));
  const deps = new Map(packages.map((p) => [p.name, [...new Set(p.deps.filter((d) => names.has(d)))].sort()]));
  const done = new Set<string>();
  let left = packages.map((p) => p.name);
  const waves: string[][] = [];
  while (left.length > 0) {
    const wave = left.filter((n) => deps.get(n)!.every((d) => done.has(d))).sort();
    if (wave.length === 0) {
      const rest = new Set(left);
      const path = [left.slice().sort()[0]];
      for (;;) {
        const next = deps.get(path[path.length - 1])!.filter((d) => rest.has(d))[0];
        const at = path.indexOf(next);
        if (at !== -1) return { waves, cycle: path.slice(at).concat(next).join(' -> ') };
        path.push(next);
      }
    }
    for (const n of wave) done.add(n);
    left = left.filter((n) => !done.has(n));
    waves.push(wave);
  }
  return { waves };
}

/* ---------------- affected (23/03) ---------------- */

export type AffectedResult = {
  /** все затронутые по алфавиту */
  names: string[];
  /** файл → пакет-владелец или null */
  owners: Record<string, string | null>;
  /** пакет → кто привёл (null — изменён сам, '*' — глобальный файл) */
  via: Record<string, string | null>;
  global: boolean;
};

export function affected(packages: WsPackage[], changedFiles: string[], globalFiles: string[] = []): AffectedResult {
  const owners: Record<string, string | null> = {};
  const dirs = packages.filter((p) => p.dir).sort((a, b) => b.dir!.length - a.dir!.length);
  for (const f of changedFiles) owners[f] = dirs.find((p) => f.startsWith(p.dir + '/'))?.name ?? null;
  if (changedFiles.some((f) => globalFiles.includes(f))) {
    const via = Object.fromEntries(packages.map((p) => [p.name, '*']));
    return { names: packages.map((p) => p.name).sort(), owners, via, global: true };
  }
  const names = new Set(packages.map((p) => p.name));
  const dependents = new Map(packages.map((p) => [p.name, new Set<string>()]));
  for (const p of packages) for (const d of p.deps) if (names.has(d)) dependents.get(d)!.add(p.name);
  const via: Record<string, string | null> = {};
  const queue: string[] = [];
  for (const f of changedFiles) {
    const o = owners[f];
    if (o && !(o in via)) {
      via[o] = null;
      queue.push(o);
    }
  }
  while (queue.length) {
    const n = queue.shift()!;
    for (const u of dependents.get(n)!) {
      if (!(u in via)) {
        via[u] = n;
        queue.push(u);
      }
    }
  }
  return { names: Object.keys(via).sort(), owners, via, global: false };
}

/* ---------------- кеш задач (23/03) ---------------- */

export function hashOf(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export type TaskPackage = { name: string; deps: string[]; files: Record<string, string> };
export type TaskResult = { status: 'hit' | 'miss' | 'failed' | 'skipped'; hash?: string; input?: string; output?: string; error?: string };

/** Один execute из createTaskRunner: cache мутируется (живёт между запусками) */
export function runTasks(
  packages: TaskPackage[],
  cache: Map<string, string>,
  run: (name: string, files: Record<string, string>) => string,
  globalInput = '',
): { order: string[][]; results: Record<string, TaskResult> } {
  const byName = new Map(packages.map((p) => [p.name, p]));
  const { waves, cycle } = topoWaves(packages);
  if (cycle) throw new Error('Cycle: ' + cycle);
  const results: Record<string, TaskResult> = {};
  for (const wave of waves) {
    for (const name of wave) {
      const pkg = byName.get(name)!;
      const internal = pkg.deps.filter((d) => byName.has(d));
      if (internal.some((d) => results[d].status === 'failed' || results[d].status === 'skipped')) {
        results[name] = { status: 'skipped' };
        continue;
      }
      const files = Object.keys(pkg.files)
        .sort()
        .map((p) => [p, pkg.files[p]]);
      const deps = internal
        .slice()
        .sort()
        .map((d) => [d, results[d].hash]);
      const input = JSON.stringify([globalInput, name, files, deps]);
      const hash = hashOf(input);
      if (cache.has(hash)) {
        results[name] = { status: 'hit', hash, input, output: cache.get(hash) };
        continue;
      }
      try {
        const output = run(name, pkg.files);
        cache.set(hash, output);
        results[name] = { status: 'miss', hash, input, output };
      } catch (e) {
        results[name] = { status: 'failed', hash, input, error: (e as Error).message };
      }
    }
  }
  return { order: waves, results };
}

/* ---------------- данные уроков ---------------- */

/** Реестр из тестов задачи install (23/01) */
export const INSTALL_REGISTRY: Registry = {
  a: { '1.0.0': { dependencies: { c: '^1.0.0' } }, '1.1.0': { dependencies: { c: '^1.0.0' } } },
  b: { '1.0.0': { dependencies: { c: '^2.0.0' } } },
  d: { '1.0.0': { dependencies: { c: '^1.0.0' } } },
  c: { '1.0.0': {}, '1.5.0': {}, '2.0.0': {} },
};

/** debug и ms из лабы 23/01 (версии — как в выводе npm ls) */
export const DEBUG_REGISTRY: Registry = {
  debug: { '4.4.3': { dependencies: { ms: '^2.1.3' } } },
  ms: { '2.0.0': {}, '2.1.2': {}, '2.1.3': {} },
};

/** react / react-dom / ui-kit из раздела про peerDependencies (23/01) */
export const PEER_REGISTRY: Registry = {
  react: { '17.0.2': {}, '18.2.0': {}, '19.0.0': {} },
  'react-dom': {
    '17.0.2': { peerDependencies: { react: '17.0.2' } },
    '18.2.0': { peerDependencies: { react: '^18.2.0' } },
    '19.0.0': { peerDependencies: { react: '^19.0.0' } },
  },
  'ui-kit': {
    '1.0.0': {
      peerDependencies: { react: '^17.0.0 || ^18.0.0 || ^19.0.0', 'react-dom': '^17.0.0 || ^18.0.0 || ^19.0.0' },
      peerDependenciesMeta: { 'react-dom': { optional: true } },
    },
  },
};

/** «Ромб» из раздела «Зачем порядок» (23/03) */
export const DIAMOND: WsPackage[] = [
  { name: 'app', deps: ['a', 'b', 'core'] },
  { name: 'a', deps: ['core'] },
  { name: 'b', deps: ['core'] },
  { name: 'core', deps: [] },
  { name: 'solo', deps: [] },
];

/** Граф из тестов affected (23/03): поля dependencies/devDependencies сведены в deps */
export const ACME: (WsPackage & { field?: string })[] = [
  { name: '@acme/utils', dir: 'packages/utils', deps: [] },
  { name: '@acme/ui', dir: 'packages/ui', deps: ['@acme/utils'] },
  { name: 'web', dir: 'apps/web', deps: ['@acme/ui'] },
  { name: 'docs', dir: 'apps/docs', deps: ['@acme/utils'], field: 'devDependencies' },
  { name: 'tools', dir: 'tools', deps: [] },
];
export const ACME_GLOBAL = ['pnpm-lock.yaml', 'tsconfig.base.json'];

/** Пакеты из примера кеша (23/03): utils, ui, web — как в таблице хешей, docs — из примера задачи */
export const CACHE_PACKAGES = (files: { a: string; b: string; c: string }): TaskPackage[] => [
  { name: 'web', deps: ['ui', 'utils'], files: { 'src/c.js': files.c } },
  { name: 'ui', deps: ['utils'], files: { 'src/b.js': files.b } },
  { name: 'utils', deps: [], files: { 'src/a.js': files.a } },
  { name: 'docs', deps: [], files: { 'README.md': 'x' } },
];
