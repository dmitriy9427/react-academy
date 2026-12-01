import { describe, expect, it } from 'vitest';
import {
  CACHE_INFO,
  CTX_FILES,
  DF_BAD,
  DF_GOOD,
  DF_MULTI,
  DF_SEC_BAD,
  DF_SEC_GOOD,
  DF_SEC_RM,
  DF_SINGLE,
  MULTI_INFO,
  SEC_CTX,
  SEC_INFO,
  build,
  buildLog,
  copiedFiles,
  effectiveCommand,
  fmtSize,
  history,
  parseDockerfile,
  showArgv,
} from './docker';

const ctx = (edits: Record<string, string> = {}) => Object.fromEntries(CTX_FILES.map((f) => [f, edits[f] ?? 'v1']));
const marks = (r: ReturnType<typeof build>) => r.layers.map((l) => (l.status === 'cached' ? '✓' : '✗')).join('');

describe('copiedFiles — таблица «Какие файлы берёт COPY» (26/03)', () => {
  it.each([
    ['. .', CTX_FILES.slice().sort()],
    ['package*.json ./', ['package-lock.json', 'package.json']],
    ['src ./src', ['src/index.js', 'src/lib/util.js']],
    ['src/ ./src/', ['src/index.js', 'src/lib/util.js']],
    ['*.json .', ['package-lock.json', 'package.json']],
    ['src/index.js .', ['src/index.js']],
    ['--from=build /app/dist ./', []],
    ['--chown=node:node src/index.js .', ['src/index.js']],
  ])('COPY %s', (args, files) => {
    expect(copiedFiles(args, CTX_FILES)).toEqual(files);
  });
});

describe('кэш слоёв — таблица ✓/✗ из 26/03', () => {
  it('удачный порядок: правка исходника и правка package.json', () => {
    const first = build(DF_GOOD, ctx(), [], CACHE_INFO);
    expect(marks(first)).toBe('✗✗✗✗✗✗✗');
    const src = build(DF_GOOD, ctx({ 'src/index.js': 'v2' }), first.cache, CACHE_INFO);
    expect(marks(src)).toBe('✓✓✓✓✗✗✗');
    const pkg = build(DF_GOOD, ctx({ 'package.json': 'v2' }), first.cache, CACHE_INFO);
    expect(marks(pkg)).toBe('✓✓✗✗✗✗✗');
  });
  it('неудачный порядок: любая правка ломает npm ci', () => {
    const first = build(DF_BAD, ctx(), [], CACHE_INFO);
    const src = build(DF_BAD, ctx({ 'src/index.js': 'v2' }), first.cache, CACHE_INFO);
    expect(marks(src)).toBe('✓✓✗✗✗✗');
    expect(src.layers[3].why).toBe('пересобран слой выше');
    expect(src.buildSec).toBeGreaterThan(50);
  });
  it('без изменений — всё из кэша; возврат к прежнему содержимому снова попадает в кэш', () => {
    const first = build(DF_GOOD, ctx(), [], CACHE_INFO);
    expect(marks(build(DF_GOOD, ctx(), first.cache, CACHE_INFO))).toBe('✓✓✓✓✓✓✓');
    const v2 = build(DF_GOOD, ctx({ 'src/index.js': 'v2' }), first.cache, CACHE_INFO);
    expect(marks(build(DF_GOOD, ctx(), v2.cache, CACHE_INFO))).toBe('✓✓✓✓✓✓✓');
  });
  it('--no-cache пересобирает всё; README.md тоже входит в COPY . .', () => {
    const first = build(DF_GOOD, ctx(), [], CACHE_INFO);
    expect(marks(build(DF_GOOD, ctx(), first.cache, CACHE_INFO, { noCache: true }))).toBe('✗✗✗✗✗✗✗');
    expect(marks(build(DF_GOOD, ctx({ 'README.md': 'v2' }), first.cache, CACHE_INFO))).toBe('✓✓✓✓✗✗✗');
  });
  it('лаба cacheLab: шесть строк CACHED во второй сборке, одна «building» после правки src', () => {
    const df = `FROM alpine:3.20
WORKDIR /app
COPY deps.txt .
RUN echo "installing deps" && sleep 3 && cat deps.txt
COPY src ./src
RUN echo "building" && ls src`;
    const c = { 'deps.txt': 'react@18', 'src/app.js': 'v1' };
    const first = build(df, c, []);
    const second = build(df, c, first.cache);
    // шесть шагов с файлами — шесть строк CACHED, как в sample лабы
    expect(buildLog(second).filter((l) => l.endsWith('CACHED'))).toHaveLength(6);
    const third = build(df, { ...c, 'src/app.js': 'v2' }, first.cache);
    expect(third.layers.filter((l) => l.status === 'built').map((l) => l.instr.op)).toEqual(['COPY', 'RUN']);
  });
  it('время и размер считаются по условным числам', () => {
    const first = build(DF_GOOD, ctx(), [], CACHE_INFO);
    expect(first.imageMb).toBeCloseTo(374.5);
    expect(build(DF_GOOD, ctx({ 'src/index.js': 'v2' }), first.cache, CACHE_INFO).buildSec).toBeCloseTo(9.3);
  });
});

describe('стадии — 26/04', () => {
  it('разбор: две стадии, имя build, номера строк по файлу', () => {
    const { stages, instrs } = parseDockerfile(DF_MULTI);
    expect(stages.map((s) => [s.name, s.base])).toEqual([
      ['build', 'node:22-alpine'],
      [null, 'nginx:alpine'],
    ]);
    expect(instrs[0].line).toBe(2);
    expect(instrs.at(-1)!.line).toBe(11);
  });
  it('в образ входит только последняя стадия: nginx + dist', () => {
    const r = build(DF_MULTI, ctx(), [], MULTI_INFO);
    expect(r.layers.filter((l) => l.inImage).map((l) => l.instr.op)).toEqual(['FROM', 'COPY']);
    expect(r.imageMb).toBe(53);
    expect(build(DF_SINGLE, ctx(), [], MULTI_INFO).imageMb).toBeCloseTo(1214.2);
  });
  it('--target build: итоговая стадия пропущена, образ — мастерская', () => {
    const r = build(DF_MULTI, ctx(), [], MULTI_INFO, { target: 'build' });
    expect(r.finalStage).toBe(0);
    expect(r.layers.filter((l) => l.status === 'skipped').map((l) => l.instr.op)).toEqual(['FROM', 'COPY']);
    expect(r.imageMb).toBeCloseTo(374.5);
    expect(() => build(DF_MULTI, ctx(), [], MULTI_INFO, { target: 'prod' })).toThrow(/could not be found/);
  });
  it('правка исходника пересобирает COPY --from в итоговой стадии, но не FROM nginx', () => {
    const first = build(DF_MULTI, ctx(), [], MULTI_INFO);
    const r = build(DF_MULTI, ctx({ 'src/index.js': 'v2' }), first.cache, MULTI_INFO);
    expect(marks(r)).toBe('✓✓✓✓✗✗✓✗');
    expect(r.layers.at(-1)!.why).toBe('пересобрана стадия-источник');
  });
});

describe('docker history — 26/08', () => {
  it('ARG NPM_TOKEN=abc123 виден в истории плохого образа (sample лабы)', () => {
    const rows = history(build(DF_SEC_BAD, SEC_CTX, [], SEC_INFO));
    expect(rows.map((r) => r.createdBy)).toEqual([
      'CMD ["node" "app.js"]',
      'COPY app.js . # buildkit',
      'WORKDIR /app',
      'ARG NPM_TOKEN=abc123',
      '… ещё 9 строк: слои базового образа node:22',
    ]);
    expect(rows.filter((r) => r.secret).map((r) => r.size)).toEqual(['0B']);
  });
  it('RUN после ARG получает приставку |1 ИМЯ=значение', () => {
    const r = build('FROM alpine:3.20\nARG NPM_TOKEN=abc123\nRUN npm ci', {}, []);
    expect(history(r)[0].createdBy).toBe('RUN |1 NPM_TOKEN=abc123 /bin/sh -c npm ci # buildkit');
    expect(history(r)[0].secret).toBe(true);
  });
  it('rm в следующем слое: .npmrc остаётся в слое COPY', () => {
    const rows = history(build(DF_SEC_RM, SEC_CTX, [], SEC_INFO));
    expect(rows.find((r) => r.secret)?.createdBy).toBe('COPY .npmrc package*.json ./ # buildkit');
  });
  it('хороший образ — без секретов', () => {
    expect(history(build(DF_SEC_GOOD, SEC_CTX, [], SEC_INFO)).some((r) => r.secret)).toBe(false);
  });
  it('fmtSize', () => {
    expect([0, 0.0001, 0.3, 53, 1214.2].map(fmtSize)).toEqual(['0B', '0.1kB', '300kB', '53MB', '1.21GB']);
  });
});

describe('effectiveCommand — таблица из 26/02', () => {
  it.each([
    ['', '["node", "server.js"]', '', '', 'node server.js'],
    ['', '["node", "server.js"]', 'node -v', '', 'node -v'],
    ['', 'node server.js', '', '', '/bin/sh -c "node server.js"'],
    ['["node"]', '["server.js"]', '', '', 'node server.js'],
    ['["node"]', '["server.js"]', 'other.js', '', 'node other.js'],
    ['["curl", "-s"]', '', 'example.com', '', 'curl -s example.com'],
    ['node server.js', '["--x"]', '--y', '', '/bin/sh -c "node server.js"'],
    ['["node"]', '["server.js"]', '-c "ls"', 'sh', 'sh -c ls'],
  ])('ENTRYPOINT %s, CMD %s, run %s %s', (ep, cmd, args, runEp, want) => {
    expect(showArgv(effectiveCommand(ep, cmd, args, runEp).argv)).toBe(want);
  });
  it('процесс номер 1 в shell-форме — оболочка', () => {
    expect(effectiveCommand('', 'npm start', '').pid1).toBe('/bin/sh');
    expect(effectiveCommand('', '["node", "server.js"]', '').pid1).toBe('node');
  });
});
