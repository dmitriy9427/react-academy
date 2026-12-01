/**
 * Граф модулей для визуализаций модулей 22–23: обход в глубину, tree shaking, чанки, хеши в именах, граница HMR.
 * Правила те же, что в эталонных решениях задач 22/02 (treeShake, splitChunks) и 22/03 (hmrBoundary),
 * хеш — FNV-1a из задачи 22/01.
 */

export type Mod = {
  id: string;
  /** обычные импорты (сплошные стрелки) */
  deps: string[];
  /** динамические import() (пунктир) */
  lazy?: string[];
  /** экспорт → чужие экспорты 'путь#имя', которые использует его тело */
  exports?: Record<string, string[]>;
  /** размер экспорта, КБ (условный, из урока) */
  sizes?: Record<string, number>;
  /** что использует код верхнего уровня */
  top?: string[];
  /** false — «при запуске ничего не делаю» */
  sideEffects?: boolean;
  /** import.meta.hot.accept() */
  accepts?: boolean;
  /** пакет из node_modules */
  pkg?: string;
  /** подпись под именем */
  note?: string;
};

export type Graph = Record<string, Mod>;

export const g = (mods: Mod[]): Graph => Object.fromEntries(mods.map((m) => [m.id, m]));

/* ---------------- обход в глубину (22/02, «Как обходят граф») ---------------- */

export type DfsStep = {
  /** куда пришли */
  path: string;
  /** откуда пришли (нет у точки входа) */
  from?: string;
  /** стрелка была пунктирной */
  lazy?: boolean;
  /** уже был — сразу выходим */
  skip: boolean;
  /** что записано в modules после шага */
  visited: string[];
};

/** Шаги visit(path): сначала записываем, потом идём по deps, затем по lazy */
export function dfsSteps(graph: Graph, entry: string): DfsStep[] {
  const visited: string[] = [];
  const steps: DfsStep[] = [];
  const visit = (path: string, from?: string, lazy?: boolean) => {
    if (visited.includes(path)) {
      steps.push({ path, from, lazy, skip: true, visited: [...visited] });
      return;
    }
    visited.push(path);
    steps.push({ path, from, lazy, skip: false, visited: [...visited] });
    const m = graph[path];
    for (const d of m.deps) visit(d, path, false);
    for (const d of m.lazy ?? []) visit(d, path, true);
  };
  visit(entry);
  return steps;
}

/* ---------------- tree shaking (22/02, 23/02) ---------------- */

export type ShakeResult = {
  /** включённые модули в порядке ключей графа */
  modules: string[];
  /** путь → использованные экспорты в порядке объявления */
  used: Record<string, string[]>;
  /** почему модуль включён: 'вход' | 'путь#имя использован' | 'импортирован из X, побочные эффекты' */
  whyMod: Record<string, string>;
  /** 'путь#имя' → кто использовал: 'путь (верхний уровень)' или 'путь#имя' */
  whyExp: Record<string, string>;
};

export function treeShake(graph: Graph, entry: string): ShakeResult {
  const included = new Set<string>();
  const used: Record<string, Set<string>> = {};
  const whyMod: Record<string, string> = {};
  const whyExp: Record<string, string> = {};

  const include = (path: string, why: string) => {
    if (included.has(path)) return;
    included.add(path);
    whyMod[path] = why;
    used[path] = new Set();
    const m = graph[path];
    for (const ref of m.top ?? []) use(ref, `${path} (верхний уровень)`);
    for (const dep of m.deps) {
      if (graph[dep].sideEffects !== false) include(dep, `импортирован из ${path}, побочные эффекты возможны`);
    }
  };

  const use = (ref: string, by: string) => {
    const cut = ref.indexOf('#');
    const path = ref.slice(0, cut);
    const name = ref.slice(cut + 1);
    include(path, `нужен ${ref}`);
    const exp = graph[path].exports ?? {};
    if (!Object.prototype.hasOwnProperty.call(exp, name)) throw new Error(`'${name}' is not exported by '${path}'`);
    if (used[path].has(name)) return;
    used[path].add(name);
    whyExp[ref] = by;
    for (const next of exp[name]) use(next, ref);
  };

  include(entry, 'точка входа');
  const modules = Object.keys(graph).filter((p) => included.has(p));
  const res: Record<string, string[]> = {};
  for (const p of modules) res[p] = Object.keys(graph[p].exports ?? {}).filter((n) => used[p].has(n));
  return { modules, used: res, whyMod, whyExp };
}

/** Размер бандла с tree shaking и без него (сумма sizes; модуль без экспортов — size[''] ) */
export function shakeSizes(graph: Graph, entry: string): { kept: number; total: number } {
  const r = treeShake(graph, entry);
  const reach = reachable(graph, entry, false);
  let kept = 0;
  let total = 0;
  for (const p of Object.keys(graph)) {
    const s = graph[p].sizes ?? {};
    for (const [name, kb] of Object.entries(s)) {
      if (reach.has(p)) total += kb;
      if (!r.modules.includes(p)) continue;
      if (name === '' || r.used[p].includes(name)) kept += kb;
    }
  }
  return { kept, total };
}

/** Применить поле sideEffects пакета к его модулям: false | список масок | undefined */
export function withPackageSideEffects(graph: Graph, pkg: string, field: false | string[] | undefined): Graph {
  const out: Graph = {};
  for (const [id, m] of Object.entries(graph)) {
    if (m.pkg !== pkg) {
      out[id] = m;
      continue;
    }
    let se: boolean | undefined;
    if (field === false) se = false;
    else if (Array.isArray(field)) se = field.some((mask) => matchMask(mask, id)) ? undefined : false;
    out[id] = { ...m, sideEffects: se };
  }
  return out;
}

const matchMask = (mask: string, path: string) => {
  const base = path.split('/').pop() ?? path;
  const re = new RegExp('^' + mask.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
  return re.test(base);
};

/* ---------------- чанки (22/02, «Code splitting») ---------------- */

export function reachable(graph: Graph, root: string, withLazy: boolean): Set<string> {
  const seen = new Set<string>();
  const stack = [root];
  while (stack.length) {
    const p = stack.pop()!;
    if (seen.has(p)) continue;
    seen.add(p);
    for (const d of graph[p].deps) stack.push(d);
    if (withLazy) for (const d of graph[p].lazy ?? []) stack.push(d);
  }
  return seen;
}

export type Chunks = {
  chunks: Record<string, string[]>;
  loads: Record<string, string[]>;
  /** модуль → имя чанка */
  owner: Record<string, string>;
};

/** То же, что эталон splitChunks; плюс owner. Если задан vendor — пакеты из node_modules уходят в чанк 'vendor' */
export function splitChunks(graph: Graph, entry: string, opts: { vendor?: boolean } = {}): Chunks {
  const main = reachable(graph, entry, false);
  const roots: string[] = [];
  const scan = (members: Set<string>) => {
    for (const p of Object.keys(graph)) {
      if (!members.has(p)) continue;
      for (const l of graph[p].lazy ?? []) if (!main.has(l) && !roots.includes(l)) roots.push(l);
    }
  };
  scan(main);
  const members: Record<string, Set<string>> = {};
  for (let i = 0; i < roots.length; i++) {
    const root = roots[i];
    members[root] = new Set([...reachable(graph, root, false)].filter((p) => !main.has(p)));
    scan(members[root]);
  }
  const owners: Record<string, string[]> = {};
  for (const root of roots) for (const p of members[root]) (owners[p] ??= []).push(root);
  const nameOf = (p: string) => (opts.vendor && graph[p].pkg ? 'vendor' : owners[p].length === 1 ? owners[p][0] : `common(${owners[p].join('+')})`);

  const chunks: Record<string, string[]> = { main: [] };
  const owner: Record<string, string> = {};
  for (const p of Object.keys(graph)) {
    let name: string | undefined;
    if (main.has(p)) name = opts.vendor && graph[p].pkg ? 'vendor' : 'main';
    else if (owners[p]) name = nameOf(p);
    if (!name) continue;
    (chunks[name] ??= []).push(p);
    owner[p] = name;
  }
  const loads: Record<string, string[]> = {};
  for (const root of roots) loads[root] = [...new Set([...members[root]].map(nameOf))].sort();
  return { chunks, loads, owner };
}

/* ---------------- хеши (22/01, 22/02) ---------------- */

/** FNV-1a из задачи 22/01 */
export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Хеш перед последним расширением: app.js → app.3fa9c1d2.js */
export const hashedName = (name: string, hash: string) => (/\.[^./]+$/.test(name) ? name.replace(/(\.[^./]+)$/, `.${hash}$1`) : `${name}.${hash}`);

/** имя файла чанка: 'admin.js' → 'admin', 'common(a.js+b.js)' → 'common' */
const chunkBase = (chunk: string) => (chunk.startsWith('common(') ? 'common' : (chunk.split('/').pop() ?? chunk).replace(/\.[^.]+$/, ''));

export type ChunkFile = {
  chunk: string;
  file: string;
  /** модули внутри */
  modules: string[];
  /** на какие чанки ссылается текст файла (по имени с хешем) */
  refs: string[];
  /** текст, от которого считается хеш (упрощённо) */
  content: string;
};

export type HashBuild = {
  files: ChunkFile[];
  /** манифест «чанк → файл» */
  manifest: Record<string, string>;
  /** что вписано в index.html */
  html: string[];
};

/**
 * Собрать чанки с хешами. versions — номер правки каждого модуля (по умолчанию 1).
 * runtime: имена чанков вынесены в отдельный крошечный файл, в коде чанков — только короткие id.
 */
export function hashBuild(graph: Graph, entry: string, versions: Record<string, number>, opts: { vendor?: boolean; runtime?: boolean } = {}): HashBuild {
  const { chunks, owner } = splitChunks(graph, entry, opts);
  const names = Object.keys(chunks);
  const refsOf: Record<string, string[]> = {};
  for (const c of names) {
    const r = new Set<string>();
    for (const p of chunks[c]) for (const d of [...graph[p].deps, ...(graph[p].lazy ?? [])]) if (owner[d] && owner[d] !== c) r.add(owner[d]);
    refsOf[c] = names.filter((n) => r.has(n));
  }
  const file: Record<string, string> = {};
  const content: Record<string, string> = {};
  const state: Record<string, 'busy' | 'done'> = {};
  const compute = (c: string) => {
    if (state[c] === 'done') return;
    state[c] = 'busy';
    const parts = chunks[c].map((p) => `${p}@${versions[p] ?? 1}`);
    for (const r of refsOf[c]) {
      if (opts.runtime) parts.push(`→ id "${r}"`);
      else {
        if (state[r] !== 'busy') compute(r);
        parts.push(`→ ${state[r] === 'done' ? file[r] : r}`);
      }
    }
    content[c] = parts.join('\n');
    file[c] = hashedName(`${chunkBase(c)}.js`, fnv1a(content[c]));
    state[c] = 'done';
  };
  for (const c of names) compute(c);

  const files: ChunkFile[] = names.map((c) => ({ chunk: c, file: file[c], modules: chunks[c], refs: refsOf[c], content: content[c] }));
  const manifest: Record<string, string> = Object.fromEntries(names.map((c) => [c, file[c]]));
  const html: string[] = [];
  if (opts.runtime) {
    const rtContent = names.map((c) => `"${c}": "${file[c]}"`).join('\n');
    const rt = hashedName('runtime.js', fnv1a(rtContent));
    files.unshift({ chunk: 'runtime', file: rt, modules: [], refs: names, content: rtContent });
    manifest.runtime = rt;
    html.push(rt);
  }
  html.push(file.main);
  if (file.vendor && refsOf.main.includes('vendor')) html.push(file.vendor);
  return { files, manifest, html };
}

/** Какие файлы сменили имя между двумя сборками */
export function changedFiles(before: HashBuild, after: HashBuild): string[] {
  return after.files.filter((f) => before.manifest[f.chunk] !== f.file).map((f) => f.chunk);
}

/* ---------------- граница HMR (22/03) ---------------- */

export type HmrStep = {
  path: string;
  /** кто передал обновление сюда (нет у изменённого) */
  from?: string;
  verdict: 'boundary' | 'up' | 'dead-end';
};

export type HmrResult = {
  reload: boolean;
  boundaries: string[];
  steps: HmrStep[];
  importers: Record<string, string[]>;
};

/** Как эталон hmrBoundary (обход в ширину вверх), плюс журнал шагов для картинки */
export function hmrBoundary(graph: Graph, changed: string): HmrResult {
  if (!Object.prototype.hasOwnProperty.call(graph, changed)) throw new Error(`Unknown module '${changed}'`);
  const importers: Record<string, string[]> = {};
  for (const p of Object.keys(graph)) importers[p] = [];
  for (const p of Object.keys(graph)) for (const d of graph[p].deps) importers[d]?.push(p);

  const boundaries: string[] = [];
  const steps: HmrStep[] = [];
  const seen = new Set([changed]);
  const queue: { path: string; from?: string }[] = [{ path: changed }];
  while (queue.length) {
    const { path, from } = queue.shift()!;
    if (graph[path].accepts) {
      boundaries.push(path);
      steps.push({ path, from, verdict: 'boundary' });
      continue;
    }
    if (importers[path].length === 0) {
      steps.push({ path, from, verdict: 'dead-end' });
      return { reload: true, boundaries: [], steps, importers };
    }
    steps.push({ path, from, verdict: 'up' });
    for (const up of importers[path]) {
      if (!seen.has(up)) {
        seen.add(up);
        queue.push({ path: up, from: path });
      }
    }
  }
  return { reload: false, boundaries, steps, importers };
}

/* ---------------- данные уроков ---------------- */

/** 22/02, «Граф модулей»: проект из таблицы урока */
export const LESSON_PROJECT = g([
  { id: 'src/main.js', deps: ['src/math.js', 'src/ui.js'], lazy: ['src/admin.js'] },
  { id: 'src/math.js', deps: [] },
  { id: 'src/ui.js', deps: ['src/math.js'] },
  { id: 'src/admin.js', deps: ['src/ui.js', 'src/charts.js'] },
  { id: 'src/charts.js', deps: [] },
  { id: 'src/old.js', deps: [], note: 'на него никто не ссылается' },
]);

/** 22/02, «Какие чанки получаются»: main лениво грузит a и b, оба используют shared */
export const SHARED_PROJECT = g([
  { id: 'main.js', deps: [], lazy: ['a.js', 'b.js'] },
  { id: 'a.js', deps: ['shared.js'] },
  { id: 'b.js', deps: ['shared.js'] },
  { id: 'shared.js', deps: [] },
]);

/** 22/02, «Tree shaking»: lib.js (a 2 КБ, b 5, c 40) из таблицы, цепочка a.js → b.js из тестов, полифил */
export const SHAKE_PROJECT = g([
  { id: 'main.js', deps: ['lib.js', 'a.js', 'polyfill.js'], top: ['lib.js#a', 'a.js#f'], sizes: { '': 1 } },
  { id: 'lib.js', deps: [], exports: { a: [], b: [], c: [] }, sizes: { a: 2, b: 5, c: 40 }, sideEffects: false },
  { id: 'a.js', deps: ['b.js'], exports: { f: ['b.js#g'], other: ['b.js#h'] }, sizes: { f: 1, other: 3 }, sideEffects: false },
  { id: 'b.js', deps: [], exports: { g: [], h: [], z: [] }, sizes: { g: 1, h: 2, z: 4 }, sideEffects: false },
  { id: 'polyfill.js', deps: [], note: 'Array.prototype.at = …', sizes: { '': 1 } },
]);

/** 23/02, «sideEffects»: библиотека компонентов со стилями; приложение берёт только Button */
export const UIKIT_PROJECT = g([
  { id: 'src/app.js', deps: ['ui-kit/index.js'], top: ['ui-kit/index.js#Button'], sizes: { '': 2 } },
  { id: 'ui-kit/index.js', pkg: 'ui-kit', deps: ['ui-kit/Button.js', 'ui-kit/Modal.js'], exports: { Button: ['ui-kit/Button.js#Button'], Modal: ['ui-kit/Modal.js#Modal'] }, sizes: { '': 0 } },
  { id: 'ui-kit/Button.js', pkg: 'ui-kit', deps: ['ui-kit/button.css'], exports: { Button: [] }, sizes: { Button: 3 } },
  { id: 'ui-kit/Modal.js', pkg: 'ui-kit', deps: ['ui-kit/modal.css'], exports: { Modal: [] }, sizes: { Modal: 12 } },
  { id: 'ui-kit/button.css', pkg: 'ui-kit', deps: [], note: 'стили кнопки', sizes: { '': 1 } },
  { id: 'ui-kit/modal.css', pkg: 'ui-kit', deps: [], note: 'стили окна', sizes: { '': 2 } },
]);

/** 22/01 и 22/02, «Хеши»: проект урока + react в отдельном чанке vendor */
export const HASH_PROJECT = g([
  { id: 'src/main.js', deps: ['react', 'src/math.js', 'src/ui.js'], lazy: ['src/admin.js'] },
  { id: 'react', deps: [], pkg: 'react', note: 'node_modules' },
  { id: 'src/math.js', deps: [] },
  { id: 'src/ui.js', deps: ['src/math.js'] },
  { id: 'src/admin.js', deps: ['src/charts.js'] },
  { id: 'src/charts.js', deps: [] },
]);

/** 22/03, «Как найти границу»: таблица урока */
export const HMR_PROJECT = g([
  { id: 'main.jsx', deps: ['App.jsx', 'store.js'] },
  { id: 'App.jsx', deps: ['Button.jsx', 'format.js'], accepts: true },
  { id: 'Button.jsx', deps: ['format.js'], accepts: true },
  { id: 'store.js', deps: ['format.js'] },
  { id: 'format.js', deps: [] },
]);
