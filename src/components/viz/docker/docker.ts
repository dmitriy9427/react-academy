/**
 * Модель сборки Docker-образа для визуализаций модуля 26: разбор Dockerfile, файлы для COPY,
 * ключи кэша цепочкой (как в 26/03), стадии и COPY --from (26/04), docker history (26/08),
 * итоговая команда по ENTRYPOINT и CMD (26/02).
 *
 * Это схема, а не BuildKit: размеры и время слоёв — условные числа из сценариев, ключ — короткий хеш строки.
 */

export type Instr = {
  /** Номер строки в файле, с 1 */
  line: number;
  op: string;
  args: string;
  text: string;
  /** Номер стадии, с 0 */
  stage: number;
};

export type Stage = { index: number; name: string | null; base: string; instrs: Instr[] };

/** Инструкции, которые меняют файлы и дают настоящий слой. Остальные — пометки в настройках образа (0 B). */
export const FS_OPS = new Set(['FROM', 'RUN', 'COPY', 'ADD', 'WORKDIR']);

export function parseDockerfile(src: string): { instrs: Instr[]; stages: Stage[] } {
  const instrs: Instr[] = [];
  const stages: Stage[] = [];
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const startLine = i + 1;
    let text = lines[i].trim();
    if (!text || text.startsWith('#')) continue;
    while (text.endsWith('\\') && i + 1 < lines.length) {
      i++;
      text = `${text.slice(0, -1).trim()} ${lines[i].trim()}`;
    }
    const m = /^(\S+)\s*(.*)$/.exec(text)!;
    const op = m[1].toUpperCase();
    const args = m[2];
    if (op === 'FROM') {
      const fm = /^(?:--\S+\s+)*(\S+)(?:\s+as\s+(\S+))?/i.exec(args)!;
      stages.push({ index: stages.length, name: fm[2]?.toLowerCase() ?? null, base: fm[1], instrs: [] });
    }
    const ins: Instr = { line: startLine, op, args, text, stage: Math.max(stages.length - 1, 0) };
    instrs.push(ins);
    stages.at(-1)?.instrs.push(ins);
  }
  return { instrs, stages };
}

/** Ссылка --from / FROM на стадию: по имени или номеру; иначе это образ из реестра */
export function stageRef(stages: Stage[], ref: string, before: number): number | null {
  const low = ref.toLowerCase();
  for (let i = 0; i < before; i++) if (stages[i].name === low) return i;
  if (/^\d+$/.test(ref) && Number(ref) < before) return Number(ref);
  return null;
}

/** Флаги инструкции COPY (--from=…, --chown=…) и пути: последний — назначение */
export function copyParts(args: string): { flags: Record<string, string>; sources: string[]; dest: string } {
  const words = args.split(/\s+/).filter(Boolean);
  const flags: Record<string, string> = {};
  while (words[0]?.startsWith('--')) {
    const [k, v = ''] = words.shift()!.slice(2).split('=');
    flags[k] = v;
  }
  return { flags, sources: words.slice(0, -1), dest: words.at(-1) ?? '' };
}

function globToRe(p: string): RegExp {
  const body = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`^${body}$`);
}

/** Какие файлы контекста берёт COPY (правила из 26/03: «.», файл, папка, шаблон со звёздочкой) */
export function copiedFiles(args: string, ctx: string[]): string[] {
  const { flags, sources } = copyParts(args);
  if ('from' in flags) return [];
  const out = new Set<string>();
  for (let s of sources) {
    s = s.replace(/^\.\//, '').replace(/\/$/, '');
    for (const f of ctx) {
      if (s === '.' || s === '' || f === s || f.startsWith(`${s}/`) || (/[*?]/.test(s) && globToRe(s).test(f))) out.add(f);
    }
  }
  return [...out].sort();
}

/** Короткий хеш строки (FNV-1a), показываем 8 знаков — как начало sha256 у Docker */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export type LayerInfo = {
  /** Размер слоя, МБ (условно). У FROM — размер базового образа */
  mb?: number;
  /** Время выполнения, с (условно). У FROM — время скачивания базы */
  sec?: number;
  /** Что появилось в файловой системе — для подписи слоя */
  adds?: string;
};

export type LayerStatus = 'built' | 'cached' | 'skipped';

export type Layer = {
  instr: Instr;
  /** Ключ кэша (у пометок тоже есть: они меняют настройки образа) */
  key: string;
  status: LayerStatus;
  /** Слой с файлами (FROM/RUN/COPY/ADD/WORKDIR) или пометка в настройках */
  fs: boolean;
  /** Файлы контекста, вошедшие в ключ COPY/ADD */
  files: string[];
  mb: number;
  sec: number;
  /** Слой входит в итоговый образ */
  inImage: boolean;
  /** Почему пересобран: «изменился файл …», «пересобран слой выше», «нет в кэше», «--no-cache» */
  why: string;
};

export type BuildOptions = {
  noCache?: boolean;
  /** --target: имя или номер стадии */
  target?: string;
  /** --build-arg */
  args?: Record<string, string>;
};

export type BuildResult = {
  layers: Layer[];
  /** Номер стадии, ставшей образом */
  finalStage: number;
  /** Все ключи, известные кэшу после сборки */
  cache: string[];
  imageMb: number;
  buildSec: number;
};

/**
 * Сборка по алгоритму из 26/03: ключ слоя = хеш(ключ предыдущего + текст + содержимое файлов COPY);
 * слой из кэша, если ключ уже встречался. Стадии, от которых итоговая не зависит, пропускаются (26/04).
 */
export function build(
  src: string,
  ctx: Record<string, string>,
  cache: readonly string[],
  info: Record<string, LayerInfo> = {},
  opts: BuildOptions = {},
): BuildResult {
  const { stages } = parseDockerfile(src);
  const known = new Set(cache);
  const names = Object.keys(ctx).sort();
  let finalStage = stages.length - 1;
  if (opts.target !== undefined) {
    const t = stageRef(stages, opts.target, stages.length);
    if (t === null) throw new Error(`target stage "${opts.target}" could not be found`);
    finalStage = t;
  }

  // Какие стадии нужны: итоговая и всё, на что она ссылается (FROM стадия, COPY --from=стадия)
  const deps = (s: Stage): number[] => {
    const out: number[] = [];
    const fromStage = stageRef(stages, s.base, s.index);
    if (fromStage !== null) out.push(fromStage);
    for (const ins of s.instrs) {
      if (ins.op !== 'COPY' && ins.op !== 'ADD') continue;
      const from = copyParts(ins.args).flags.from;
      const ref = from !== undefined ? stageRef(stages, from, s.index) : null;
      if (ref !== null) out.push(ref);
    }
    return out;
  };
  const needed = new Set<number>();
  const visit = (i: number) => {
    if (needed.has(i)) return;
    needed.add(i);
    deps(stages[i]).forEach(visit);
  };
  visit(finalStage);
  // Слои, которые попадут в образ: итоговая стадия и стадии, от которых она унаследована через FROM
  const inImageStages = new Set<number>();
  for (let s: number | null = finalStage; s !== null; s = stageRef(stages, stages[s].base, s)) inImageStages.add(s);

  const stageKey: string[] = [];
  const layers: Layer[] = [];
  for (const st of stages) {
    let prev = '';
    let prevBuilt = false;
    const argv: Record<string, string> = {};
    for (const ins of st.instrs) {
      const inf = info[ins.text] ?? {};
      const fs = FS_OPS.has(ins.op);
      const base: Omit<Layer, 'key' | 'status' | 'why'> = { instr: ins, fs, files: [], mb: inf.mb ?? 0, sec: inf.sec ?? 0, inImage: inImageStages.has(st.index) };
      if (!needed.has(st.index)) {
        layers.push({ ...base, key: '', status: 'skipped', why: 'стадия не нужна итоговой' });
        continue;
      }
      let material = ins.text;
      let parentChanged = false;
      if (ins.op === 'FROM') {
        const ref = stageRef(stages, st.base, st.index);
        material = ref !== null ? `stage:${stageKey[ref]}` : `image:${st.base}`;
        if (ref !== null) {
          const parentLayers = layers.filter((l) => l.instr.stage === ref);
          parentChanged = parentLayers.some((l) => l.status === 'built');
          base.mb = 0;
        }
      } else if (ins.op === 'COPY' || ins.op === 'ADD') {
        const { flags } = copyParts(ins.args);
        const ref = flags.from !== undefined ? stageRef(stages, flags.from, st.index) : null;
        if (ref !== null) {
          material += `\0stage:${stageKey[ref]}`;
          parentChanged = layers.some((l) => l.instr.stage === ref && l.status === 'built');
        } else {
          base.files = copiedFiles(ins.args, names);
          material += base.files.map((f) => `\0${f}\0${ctx[f]}`).join('');
        }
      } else if (ins.op === 'ARG') {
        const [k, def = ''] = ins.args.split('=');
        argv[k] = opts.args?.[k] ?? def;
        material += `\0${argv[k]}`;
      } else if (ins.op === 'RUN') {
        material += Object.entries(argv)
          .map(([k, v]) => `\0${k}=${v}`)
          .join('');
      }
      const key = hash(`${prev}\n${material}`);
      const hit = known.has(key) && !opts.noCache;
      let why = '';
      if (!hit) {
        if (opts.noCache) why = '--no-cache';
        else if (prevBuilt) why = 'пересобран слой выше';
        else if (parentChanged) why = 'пересобрана стадия-источник';
        else if (!cache.length) why = 'первая сборка';
        else if (base.files.length) why = 'изменились копируемые файлы';
        else if (ins.op === 'ARG') why = `другое значение ${ins.args.split('=')[0]}`;
        else why = 'нет в кэше';
      }
      layers.push({ ...base, key, status: hit ? 'cached' : 'built', why, sec: hit ? 0 : base.sec });
      known.add(key);
      prevBuilt = !hit;
      prev = key;
    }
    stageKey[st.index] = prev;
  }
  const imageMb = layers.filter((l) => l.inImage && l.status !== 'skipped').reduce((s, l) => s + l.mb, 0);
  const buildSec = layers.reduce((s, l) => s + l.sec, 0);
  return { layers, finalStage, cache: [...known], imageMb, buildSec };
}

/** Строки журнала `docker build --progress=plain` (упрощённо: номер шага, [n/m], CACHED или DONE) */
export function buildLog(res: BuildResult): string[] {
  const out: string[] = [];
  const steps = res.layers.filter((l) => l.fs && l.status !== 'skipped');
  const total = new Map<number, number>();
  for (const l of steps) total.set(l.instr.stage, (total.get(l.instr.stage) ?? 0) + 1);
  const multi = new Set(steps.map((l) => l.instr.stage)).size > 1;
  const n = new Map<number, number>();
  let id = 1;
  for (const l of steps) {
    const k = (n.get(l.instr.stage) ?? 0) + 1;
    n.set(l.instr.stage, k);
    id++;
    const st = multi ? `stage-${l.instr.stage} ` : '';
    const text = l.instr.op === 'FROM' ? `FROM docker.io/library/${l.instr.args.split(/\s+/)[0]}` : l.instr.text;
    out.push(`#${id} [${st}${k}/${total.get(l.instr.stage)}] ${text}`);
    out.push(l.status === 'cached' ? `#${id} CACHED` : `#${id} DONE ${l.sec.toFixed(1)}s`);
  }
  return out;
}

const BASE_HISTORY: Record<string, { mb: number; rows: number }> = {
  'node:22': { mb: 1100, rows: 9 },
  'node:22-alpine': { mb: 160, rows: 7 },
  'nginx:alpine': { mb: 50, rows: 12 },
  'alpine:3.20': { mb: 8, rows: 2 },
};

export type HistoryRow = { createdBy: string; size: string; secret: boolean; base: boolean };

/** Формат размера как у docker: 0B, 12.3kB, 45.6MB, 1.1GB */
export function fmtSize(mb: number): string {
  if (mb === 0) return '0B';
  if (mb < 1) return `${+(mb * 1000).toFixed(1)}kB`;
  if (mb < 1000) return `${+mb.toFixed(1)}MB`;
  return `${+(mb / 1000).toFixed(2)}GB`;
}

/**
 * `docker history --no-trunc` итогового образа: сверху самый новый слой. Значения ARG видны:
 * в строке самой ARG и приставкой `|N ИМЯ=значение` у каждой RUN после неё (так пишет BuildKit).
 */
export function history(res: BuildResult): HistoryRow[] {
  const rows: HistoryRow[] = [];
  const own = res.layers.filter((l) => l.inImage && l.status !== 'skipped');
  const args: string[] = [];
  for (const l of own) {
    const { op, args: a } = l.instr;
    if (op === 'FROM') continue;
    let createdBy: string;
    if (op === 'ARG') {
      args.push(a);
      createdBy = `ARG ${a}`;
    } else if (op === 'RUN') {
      const pre = args.length ? `|${args.length} ${args.join(' ')} ` : '';
      createdBy = `RUN ${pre}/bin/sh -c ${a} # buildkit`;
    } else if (op === 'COPY' || op === 'ADD') createdBy = `${op} ${a} # buildkit`;
    else if (op === 'CMD' || op === 'ENTRYPOINT') createdBy = `${op} ${a.replace(/",\s*"/g, '" "')}`;
    else createdBy = `${op} ${a}`;
    rows.push({ createdBy, size: fmtSize(l.fs ? l.mb : 0), secret: /(TOKEN|PASSWORD|SECRET)\w*=\S/i.test(createdBy) || (op === 'COPY' && /\.npmrc/.test(a)), base: false });
  }
  rows.reverse();
  const from = own.find((l) => l.instr.op === 'FROM');
  if (from) {
    const img = from.instr.args.split(/\s+/)[0];
    const b = BASE_HISTORY[img];
    rows.push({ createdBy: `… ещё ${b?.rows ?? 'несколько'} строк: слои базового образа ${img}`, size: fmtSize(b?.mb ?? from.mb), secret: false, base: true });
  }
  return rows;
}

/** CMD / ENTRYPOINT: exec-форма (массив JSON) или shell-форма (текст → /bin/sh -c "…") */
export function parseCmd(v: string): { form: 'exec' | 'shell' | 'none'; argv: string[] } {
  const s = v.trim();
  if (!s) return { form: 'none', argv: [] };
  if (s.startsWith('[')) {
    try {
      const a = JSON.parse(s);
      if (Array.isArray(a) && a.every((x) => typeof x === 'string')) return { form: 'exec', argv: a };
    } catch {
      /* не JSON — значит shell-форма, как у Docker */
    }
  }
  return { form: 'shell', argv: ['/bin/sh', '-c', s] };
}

/** Слова командной строки с учётом кавычек: `-c "ls -l"` → ['-c', 'ls -l'] */
export function splitArgs(s: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

export type EffectiveCommand = { argv: string[]; pid1: string; source: string };

/**
 * Итоговая команда контейнера (таблица из 26/02): аргументы `docker run` заменяют CMD, `--entrypoint` заменяет
 * ENTRYPOINT и сбрасывает CMD образа; ENTRYPOINT в shell-форме игнорирует и CMD, и аргументы.
 */
export function effectiveCommand(entrypoint: string, cmd: string, runArgs: string, runEntrypoint = ''): EffectiveCommand {
  const args = splitArgs(runArgs);
  const ep = runEntrypoint.trim() ? { form: 'exec' as const, argv: splitArgs(runEntrypoint) } : parseCmd(entrypoint);
  const c = runEntrypoint.trim() ? { form: 'none' as const, argv: [] } : parseCmd(cmd);
  let argv: string[];
  let source: string;
  if (ep.form === 'shell') {
    argv = ep.argv;
    source = 'ENTRYPOINT в shell-форме: CMD и аргументы docker run игнорируются';
  } else if (ep.form === 'exec') {
    const tail = args.length ? args : c.argv;
    argv = [...ep.argv, ...tail];
    const epFrom = runEntrypoint.trim() ? 'ENTRYPOINT из флага --entrypoint (CMD образа сброшен)' : 'ENTRYPOINT';
    source = `${epFrom} + ${args.length ? 'аргументы docker run (заменили CMD)' : c.form === 'none' ? 'ничего' : 'CMD'}`;
  } else if (args.length) {
    argv = args;
    source = 'аргументы docker run (заменили CMD целиком)';
  } else {
    argv = c.argv;
    source = c.form === 'none' ? 'ни ENTRYPOINT, ни CMD: контейнер не запустится' : `CMD в ${c.form === 'exec' ? 'exec' : 'shell'}-форме`;
  }
  return { argv, pid1: argv[0] ?? '', source };
}

/** Команда для показа: слова с пробелами — в кавычках */
export function showArgv(argv: string[]): string {
  return argv.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
}

/* ================= Сценарии уроков ================= */

/** Контекст 26/03: шесть файлов, у каждого «версия содержимого» */
export const CTX_FILES = ['package.json', 'package-lock.json', 'src/index.js', 'src/lib/util.js', 'README.md', 'public/logo.png'];

export const DF_GOOD = `FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["node", "dist/index.js"]`;

export const DF_BAD = `FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build
CMD ["node", "dist/index.js"]`;

/** Условные размеры и время: скачать node:22-alpine, поставить зависимости, собрать */
export const CACHE_INFO: Record<string, LayerInfo> = {
  'FROM node:22-alpine': { mb: 160, sec: 12, adds: 'Alpine + Node' },
  'WORKDIR /app': { mb: 0, sec: 0.1, adds: 'папка /app' },
  'COPY package*.json ./': { mb: 0.3, sec: 0.1, adds: 'package.json, package-lock.json' },
  'RUN npm ci': { mb: 210, sec: 45, adds: 'node_modules' },
  'COPY . .': { mb: 1.2, sec: 0.3, adds: 'исходники' },
  'RUN npm run build': { mb: 3, sec: 9, adds: 'dist' },
};

/** 26/02: Dockerfile маленького сервера */
export const DF_BASIC = `FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ENV PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server.js"]`;

export const BASIC_INFO: Record<string, LayerInfo> = {
  'FROM node:22-alpine': { mb: 160, adds: 'файлы базового образа: Alpine Linux и Node' },
  'WORKDIR /app': { mb: 0, adds: 'пустая папка /app; она же текущая для следующих инструкций и для запуска' },
  'COPY package*.json ./': { mb: 0.3, adds: 'package.json и package-lock.json из контекста' },
  'RUN npm ci': { mb: 210, adds: 'папка node_modules, которую создала команда' },
  'COPY . .': { mb: 1.2, adds: 'весь контекст сборки: server.js и остальные исходники' },
  'ENV PORT=3000': { adds: 'переменная PORT=3000 в настройках образа: её увидят и следующие инструкции, и запущенный процесс' },
  'EXPOSE 3000': { adds: 'пометка «слушает порт 3000» — только документация, наружу порт не открывается' },
  'USER node': { adds: 'пользователь node для следующих инструкций и для процесса в контейнере' },
  'CMD ["node", "server.js"]': { adds: 'команда по умолчанию для docker run: node server.js' },
};

/** Когда работает инструкция — столбец таблицы из 26/02 */
export const WHEN: Record<string, string> = {
  FROM: 'при сборке',
  WORKDIR: 'при сборке, и влияет на запуск',
  COPY: 'при сборке',
  ADD: 'при сборке',
  RUN: 'при сборке',
  ENV: 'сборка + запуск',
  ARG: 'только при сборке',
  EXPOSE: 'ни при сборке, ни при запуске',
  USER: 'сборка + запуск',
  CMD: 'при запуске',
  ENTRYPOINT: 'при запуске',
};

/** 26/04: одна стадия против двух */
export const DF_SINGLE = `FROM node:22
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build
CMD ["npx", "serve", "dist"]`;

export const DF_MULTI = `# стадия 0: мастерская
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# стадия 1: итоговый образ
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html`;

export const MULTI_INFO: Record<string, LayerInfo> = {
  'FROM node:22': { mb: 1000, sec: 40, adds: 'полный Debian и Node' },
  'FROM node:22-alpine AS build': { mb: 160, sec: 12, adds: 'Alpine и Node' },
  'FROM nginx:alpine': { mb: 50, sec: 5, adds: 'Alpine и nginx' },
  'WORKDIR /app': { mb: 0, sec: 0.1, adds: 'папка /app' },
  'COPY package*.json ./': { mb: 0.3, sec: 0.1, adds: 'package.json, package-lock.json' },
  'COPY . .': { mb: 1.2, sec: 0.3, adds: 'исходники' },
  'RUN npm ci': { mb: 210, sec: 45, adds: 'node_modules' },
  'RUN npm run build': { mb: 3, sec: 9, adds: 'dist' },
  'COPY --from=build /app/dist /usr/share/nginx/html': { mb: 3, sec: 0.2, adds: 'только dist из стадии build' },
};

/** 26/08: Dockerfile из лабы securityLab и вариант «секрет файлом, потом rm» */
export const DF_SEC_BAD = `FROM node:22
ARG NPM_TOKEN=abc123
WORKDIR /app
COPY app.js .
CMD ["node", "app.js"]`;

export const DF_SEC_RM = `FROM node:22-alpine
WORKDIR /app
COPY .npmrc package*.json ./
RUN npm ci --omit=dev
RUN rm .npmrc
COPY app.js .
CMD ["node", "app.js"]`;

export const DF_SEC_GOOD = `FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node app.js .
USER node
CMD ["node", "app.js"]`;

export const SEC_INFO: Record<string, LayerInfo> = {
  'FROM node:22': { mb: 1100 },
  'FROM node:22-alpine': { mb: 160 },
  'WORKDIR /app': { mb: 0 },
  'COPY app.js .': { mb: 0.0001 },
  'COPY --chown=node:node app.js .': { mb: 0.0001 },
  'COPY .npmrc package*.json ./': { mb: 0.0004 },
  'RUN npm ci --omit=dev': { mb: 40 },
  'RUN rm .npmrc': { mb: 0 },
};

export const SEC_CTX: Record<string, string> = {
  'app.js': "console.log('hello, uid=' + process.getuid());",
  '.npmrc': '//registry.npmjs.org/:_authToken=abc123',
  'package.json': '{"dependencies":{}}',
  'package-lock.json': '{}',
};
