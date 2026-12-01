import { useMemo, useState, type ChangeEvent } from 'react';
import {
  BASIC_INFO,
  CACHE_INFO,
  CTX_FILES,
  DF_BAD,
  DF_BASIC,
  DF_GOOD,
  DF_MULTI,
  DF_SEC_BAD,
  DF_SEC_GOOD,
  DF_SEC_RM,
  DF_SINGLE,
  MULTI_INFO,
  SEC_CTX,
  SEC_INFO,
  WHEN,
  build,
  buildLog,
  effectiveCommand,
  history,
  showArgv,
  type BuildResult,
  type Layer,
  type LayerInfo,
} from './docker';

const ruSize = (mb: number) => {
  if (mb === 0) return '0 Б';
  if (mb < 1) return `${+(mb * 1000).toFixed(1)} КБ`.replace('.', ',');
  if (mb < 1000) return `${+mb.toFixed(1)} МБ`.replace('.', ',');
  return `${+(mb / 1000).toFixed(2)} ГБ`.replace('.', ',');
};
const ruSec = (s: number) => `${+s.toFixed(1)} с`.replace('.', ',');

const STATUS: Record<Layer['status'], string> = { built: '✗ выполнен', cached: '✓ CACHED', skipped: 'пропущен' };

/** Строки Dockerfile со статусом слоя: номер строки, инструкция, размер, статус, причина */
function LayerRows({ res, src, selected, onSelect, showWhen, showStatus = true, showImage }: { res: BuildResult; src: string; selected?: number; onSelect?: (line: number) => void; showWhen?: boolean; showStatus?: boolean; showImage?: boolean }) {
  const byLine = new Map(res.layers.map((l) => [l.instr.line, l]));
  const lines = src.split('\n');
  return (
    <div className="dk-file" role="list" aria-label="Dockerfile и слои">
      {lines.map((text, i) => {
        const l = byLine.get(i + 1);
        if (!l) {
          return (
            <div key={i} className="dk-row dk-row-plain" role="listitem">
              <span className="dk-ln">{i + 1}</span>
              <code className="dk-code dk-comment">{text || ' '}</code>
            </div>
          );
        }
        const cls = ['dk-row', showStatus || l.status === 'skipped' ? `dk-${l.status}` : '', l.fs ? 'dk-fs' : 'dk-meta', l.inImage ? 'dk-in' : 'dk-out', selected === l.instr.line ? 'dk-sel' : ''].join(' ');
        const body = (
          <>
            <span className="dk-ln">{i + 1}</span>
            <code className="dk-code">{text}</code>
            <span className="dk-size">{l.status === 'skipped' ? '' : l.fs ? ruSize(l.mb) : 'пометка, 0 Б'}</span>
            {showWhen && <span className="dk-when">{WHEN[l.instr.op] ?? ''}</span>}
            {showStatus && (
              <span className="dk-status" title={l.why}>
                {STATUS[l.status]}
                {l.status === 'built' && l.sec > 0 && <small> {ruSec(l.sec)}</small>}
              </span>
            )}
            {showStatus && l.status === 'built' && l.why && <span className="dk-why">{l.why}</span>}
            {showImage && <span className="dk-status dk-img">{l.status === 'skipped' ? 'пропущен' : l.inImage ? '● в образе' : '○ не в образе'}</span>}
          </>
        );
        return onSelect ? (
          <button key={i} type="button" className={cls} role="listitem" aria-pressed={selected === l.instr.line} onClick={() => onSelect(l.instr.line)}>
            {body}
          </button>
        ) : (
          <div key={i} className={cls} role="listitem">
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** Полоса «из чего состоит размер образа»: доля каждого слоя с файлами */
function SizeBar({ res, info }: { res: BuildResult; info: Record<string, LayerInfo> }) {
  const parts = res.layers.filter((l) => l.inImage && l.fs && l.status !== 'skipped' && l.mb > 0);
  const total = res.imageMb;
  return (
    <div className="dk-sizebar-wrap">
      <div className="dk-sizebar" role="img" aria-label={`Образ ${ruSize(total)}: ${parts.map((p) => `${p.instr.op} ${ruSize(p.mb)}`).join(', ')}`}>
        {parts.map((p, i) => (
          <span key={p.instr.line} className={`dk-seg dk-seg-${i % 5}`} style={{ flexGrow: p.mb }} title={`${p.instr.text}: ${ruSize(p.mb)}`} />
        ))}
      </div>
      <div className="dk-legend">
        {parts.map((p, i) => (
          <span key={p.instr.line}>
            <i className={`dk-seg-${i % 5}`} />
            {info[p.instr.text]?.adds ?? p.instr.op} — {ruSize(p.mb)}
          </span>
        ))}
      </div>
    </div>
  );
}

function Log({ lines }: { lines: string[] }) {
  return (
    <div className="term-window dk-term">
      <div className="term-body" tabIndex={0} aria-label="Журнал сборки">
        {lines.map((l, i) => (
          <div key={i} className={l.startsWith('$') ? 'term-cmd' : `term-out ${/CACHED$/.test(l) ? 'dk-log-cached' : /DONE/.test(l) ? 'dk-log-done' : ''}`}>
            {l}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================= Режим «кэш» (26/03) ================= */

type Edit = 'src/index.js' | 'package.json' | 'README.md';

function CacheMode() {
  const [order, setOrder] = useState<'good' | 'bad'>('good');
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [cache, setCache] = useState<string[]>([]);
  const [runs, setRuns] = useState<{ res: BuildResult; what: string; noCache: boolean }[]>([]);
  const [noCache, setNoCache] = useState(false);
  const src = order === 'good' ? DF_GOOD : DF_BAD;
  const ctxOf = (v: Record<string, number>) => Object.fromEntries(CTX_FILES.map((f) => [f, `v${v[f] ?? 1}`]));

  const doBuild = (v: Record<string, number>, what: string, df = src) => {
    const res = build(df, ctxOf(v), cache, CACHE_INFO, { noCache });
    setCache(res.cache);
    setVersions(v);
    setRuns((r) => [...r, { res, what, noCache }]);
  };
  const edit = (f: Edit) => doBuild({ ...versions, [f]: (versions[f] ?? 1) + 1 }, `правка ${f}`);
  const last = runs.at(-1);
  const shown = last ?? { res: build(src, ctxOf(versions), [], CACHE_INFO), what: '', noCache: false };
  const cached = shown.res.layers.filter((l) => l.status === 'cached').length;
  const changed = CTX_FILES.filter((f) => (versions[f] ?? 1) > 1);

  return (
    <>
      <div className="dk-chips" role="group" aria-label="Порядок инструкций">
        {(['good', 'bad'] as const).map((o) => (
          <button
            key={o}
            className={`chip ${order === o ? 'active' : ''}`}
            aria-pressed={order === o}
            onClick={() => {
              setOrder(o);
              setRuns([]);
            }}
          >
            {o === 'good' ? 'Удачный порядок: зависимости до исходников' : 'Неудачный: COPY . . в начале'}
          </button>
        ))}
      </div>
      <div className="term-controls dk-actions">
        <button className="btn btn-primary" onClick={() => doBuild(versions, runs.length ? 'без изменений' : cache.length ? 'другой Dockerfile, кэш тот же' : 'первая сборка')}>
          ▶ docker build{runs.length ? ' (ничего не меняя)' : ''}
        </button>
        {runs.length > 0 && (
          <>
            {(['src/index.js', 'package.json', 'README.md'] as Edit[]).map((f) => (
              <button key={f} className="btn" onClick={() => edit(f)}>
                ✎ {f} → build
              </button>
            ))}
            <button className="btn" onClick={() => doBuild({}, 'файлы вернули как было')} disabled={!changed.length}>
              ↶ вернуть файлы → build
            </button>
          </>
        )}
      </div>
      <div className="term-controls dk-actions">
        <label className="dk-check">
          <input type="checkbox" checked={noCache} onChange={(e) => setNoCache(e.target.checked)} /> <code>--no-cache</code>
        </label>
        <button
          className="btn btn-ghost"
          onClick={() => {
            setCache([]);
            setRuns([]);
            setVersions({});
          }}
          disabled={!cache.length}
        >
          docker builder prune (очистить кэш)
        </button>
        <span className="term-progress" aria-live="polite">
          {last ? `сборка № ${runs.length} (${last.what}): ${ruSec(last.res.buildSec)}, из кэша ${cached} из ${shown.res.layers.length}` : 'кэш пуст — нажмите «docker build»'}
        </span>
      </div>
      <div className="dk-ctx" aria-label="Контекст сборки">
        <span className="dk-ctx-title">контекст:</span>
        {CTX_FILES.map((f) => (
          <code key={f} className={(versions[f] ?? 1) > 1 ? 'dk-ctx-changed' : ''}>
            {f}
            {(versions[f] ?? 1) > 1 && ` v${versions[f]}`}
          </code>
        ))}
      </div>
      {last ? <LayerRows res={last.res} src={src} /> : <LayerRows res={shown.res} src={src} showStatus={false} />}
      {last && <Log lines={[`$ docker build --progress=plain${last.noCache ? ' --no-cache' : ''} -t app .`, ...buildLog(last.res)]} />}
      {runs.length > 1 && (
        <div className="dk-runs" aria-label="Время сборок">
          {runs.map((r, i) => (
            <span key={i} className="dk-run" title={r.what}>
              <i style={{ height: `${Math.max(4, (r.res.buildSec / 70) * 48)}px` }} />№{i + 1} {ruSec(r.res.buildSec)}
            </span>
          ))}
        </div>
      )}
      <p className="viz-note">
        {!last
          ? 'Первая сборка выполнит все шаги: кэш пуст. Потом правьте файлы и смотрите, какие слои возьмутся из кэша.'
          : last.what === 'первая сборка'
            ? 'Все слои построены и запомнены: ключ каждого — хеш от ключа слоя выше, текста инструкции и содержимого копируемых файлов.'
            : last.noCache
              ? '--no-cache: ключи те же, но сборщик их не ищет и выполняет всё заново.'
              : cached === shown.res.layers.length
                ? last.what.startsWith('файлы вернули')
                  ? 'Содержимое снова такое же, как в первой сборке, — ключи совпали с запомненными, всё из кэша.'
                  : 'Ничего не изменилось — все ключи найдены в кэше.'
                : `Первый слой с изменившимся ключом — строка ${shown.res.layers.find((l) => l.status === 'built')!.instr.line}; всё ниже пересобрано, хотя их инструкции не менялись: ключи считаются от ключа слоя выше.`}
      </p>
    </>
  );
}

/* ================= Базовый режим (26/02) ================= */

function BasicMode() {
  const res = useMemo(() => build(DF_BASIC, Object.fromEntries(['package.json', 'package-lock.json', 'server.js'].map((f) => [f, 'v1'])), [], BASIC_INFO), []);
  const [sel, setSel] = useState(4);
  const l = res.layers.find((x) => x.instr.line === sel)!;
  return (
    <>
      <LayerRows res={res} src={DF_BASIC} selected={sel} onSelect={setSel} showWhen showStatus={false} />
      <p className="viz-note dk-detail" aria-live="polite">
        <b>
          Строка {sel}, <code>{l.instr.op}</code>
        </b>{' '}
        — {l.fs ? `слой ${ruSize(l.mb)}: ` : 'слоя с файлами нет, '}
        {BASIC_INFO[l.instr.text]?.adds}. Когда работает: {WHEN[l.instr.op]}.
        {l.files.length > 0 && ` Файлы из контекста: ${l.files.join(', ')}.`}
      </p>
      <SizeBar res={res} info={BASIC_INFO} />
      <p className="viz-note">
        Образ — стопка из пяти слоёв с файлами (<code>FROM</code>, <code>WORKDIR</code>, двух <code>COPY</code> и <code>RUN</code>) и четырёх пометок в настройках: <code>ENV</code>, <code>EXPOSE</code>,{' '}
        <code>USER</code>, <code>CMD</code> файлов не добавляют. Больше всего весят база и <code>node_modules</code>.
      </p>
    </>
  );
}

/* ================= Multi-stage (26/04) ================= */

function MultiMode() {
  const [variant, setVariant] = useState<'single' | 'multi'>('multi');
  const [target, setTarget] = useState(false);
  const src = variant === 'single' ? DF_SINGLE : DF_MULTI;
  const ctx = Object.fromEntries(CTX_FILES.map((f) => [f, 'v1']));
  const res = build(src, ctx, [], MULTI_INFO, { target: variant === 'multi' && target ? 'build' : undefined });
  const single = build(DF_SINGLE, ctx, [], MULTI_INFO).imageMb;
  const multi = build(DF_MULTI, ctx, [], MULTI_INFO).imageMb;
  return (
    <>
      <div className="dk-chips" role="group" aria-label="Вариант Dockerfile">
        <button className={`chip ${variant === 'single' ? 'active' : ''}`} aria-pressed={variant === 'single'} onClick={() => setVariant('single')}>
          Одна стадия на node
        </button>
        <button className={`chip ${variant === 'multi' ? 'active' : ''}`} aria-pressed={variant === 'multi'} onClick={() => setVariant('multi')}>
          Две стадии: build → nginx
        </button>
        {variant === 'multi' && (
          <label className="dk-check">
            <input type="checkbox" checked={target} onChange={(e) => setTarget(e.target.checked)} /> <code>--target build</code>
          </label>
        )}
      </div>
      <LayerRows res={res} src={src} showStatus={false} showImage />
      <SizeBar res={res} info={MULTI_INFO} />
      <div className="dk-compare">
        <span className={variant === 'single' ? 'dk-cur' : ''}>
          одна стадия: <b>{ruSize(single)}</b>
        </span>
        <span className={variant === 'multi' && !target ? 'dk-cur' : ''}>
          две стадии: <b>{ruSize(multi)}</b>
        </span>
        {variant === 'multi' && target && (
          <span className="dk-cur">
            <code>--target build</code>: <b>{ruSize(res.imageMb)}</b>
          </span>
        )}
      </div>
      <p className="viz-note">
        {variant === 'single'
          ? 'Всё, что понадобилось для сборки, осталось в образе: полный Debian с Node, node_modules, исходники. Отдельный RUN rm не поможет — слой с файлами уже в стопке.'
          : target
            ? 'С --target build образом становится мастерская: стадия nginx не нужна, и BuildKit её пропускает (серые строки).'
            : 'Яркие строки — слои итогового образа: база nginx и одна папка dist, скопированная из стадии build. Слои мастерской (бледные) выполнились, но в образ не вошли — они остаются только в кэше сборщика.'}
      </p>
    </>
  );
}

/* ================= История и секреты (26/08) ================= */

const SEC_VARIANTS = {
  bad: { title: 'Плохой: ARG NPM_TOKEN', src: DF_SEC_BAD },
  rm: { title: 'Секрет файлом, потом rm', src: DF_SEC_RM },
  good: { title: 'Хороший', src: DF_SEC_GOOD },
} as const;

function HistoryMode() {
  const [v, setV] = useState<keyof typeof SEC_VARIANTS>('bad');
  const { src } = SEC_VARIANTS[v];
  const res = build(src, SEC_CTX, [], SEC_INFO);
  const rows = history(res);
  const leaked = rows.filter((r) => r.secret);
  return (
    <>
      <div className="dk-chips" role="group" aria-label="Вариант Dockerfile">
        {(Object.keys(SEC_VARIANTS) as (keyof typeof SEC_VARIANTS)[]).map((k) => (
          <button key={k} className={`chip ${v === k ? 'active' : ''}`} aria-pressed={v === k} onClick={() => setV(k)}>
            {SEC_VARIANTS[k].title}
          </button>
        ))}
      </div>
      <LayerRows res={res} src={src} showStatus={false} />
      <div className="term-window dk-term">
        <div className="term-body" tabIndex={0} aria-label="Вывод docker history">
          <div className="term-cmd">
            <span className="term-prompt">$ </span>docker history --no-trunc app
          </div>
          <div className="term-out dk-hist-head">
            <span>CREATED BY</span>
            <span>SIZE</span>
          </div>
          {rows.map((r, i) => (
            <div key={i} className={`term-out dk-hist ${r.secret ? 'dk-hist-secret' : ''} ${r.base ? 'dk-hist-base' : ''}`}>
              <span>{r.createdBy}</span>
              <span>{r.size}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="viz-note">
        {v === 'bad'
          ? 'Значение ARG записано в историю образа: строку ARG NPM_TOKEN=abc123 прочитает любой, кто скачал образ. Размер у неё 0B — это пометка, но не тайна.'
          : v === 'rm'
            ? (
                <>
                  <code>.npmrc</code> — файл настроек npm, в нём токен реестра. <code>RUN rm .npmrc</code> весит 0B и лишь прячет файл: сам файл остался в слое <code>COPY</code> выше, и его
                  достанет любой, кто распакует слои образа (<code>docker save</code> выгружает их архивами). Удалять нужно в той же <code>RUN</code> — а секрет лучше вовсе не копировать, а
                  монтировать: <code className="dk-nowrap">RUN --mount=type=secret</code>.
                </>
              )
            : 'Ни секретов, ни root: история показывает только копирование app.js, USER node и CMD. Вдобавок база alpine в разы меньше node:22.'}{' '}
        {leaked.length > 0 && <b>Найдено строк с секретом: {leaked.length}.</b>} Размер образа: {ruSize(res.imageMb)}.
      </p>
    </>
  );
}

const TITLES = {
  basic: 'Dockerfile → слои образа',
  cache: 'Кэш слоёв: правка файла → что пересоберётся',
  multistage: 'Multi-stage: что попадает в итоговый образ',
  history: 'docker history: что видно в слоях образа',
};

/**
 * Слои образа по строкам Dockerfile. Режимы: basic (26/02), cache (26/03), multistage (26/04), history (26/08).
 * Схема, а не настоящий Docker: размеры и время — условные, журнал упрощён.
 */
export function DockerLayersViz({ mode, title }: { mode: keyof typeof TITLES; title?: string }) {
  return (
    <figure className="viz dk-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'basic' && <BasicMode />}
      {mode === 'cache' && <CacheMode />}
      {mode === 'multistage' && <MultiMode />}
      {mode === 'history' && <HistoryMode />}
      <p className="dk-disclaimer">Схема по документации Docker, а не снимок экрана: размеры и время условные, журнал сборки упрощён, ключ кэша — короткий хеш вместо sha256.</p>
    </figure>
  );
}

/* ================= CMD и ENTRYPOINT (26/02) ================= */

const CMD_PRESETS: { ep: string; cmd: string; args: string; runEp?: string }[] = [
  { ep: '', cmd: '["node", "server.js"]', args: '' },
  { ep: '', cmd: '["node", "server.js"]', args: 'node -v' },
  { ep: '', cmd: 'node server.js', args: '' },
  { ep: '["node"]', cmd: '["server.js"]', args: '' },
  { ep: '["node"]', cmd: '["server.js"]', args: 'other.js' },
  { ep: '["curl", "-s"]', cmd: '', args: 'example.com' },
  { ep: 'node server.js', cmd: '["--x"]', args: '--y' },
  { ep: '["node"]', cmd: '["server.js"]', args: '-c "ls"', runEp: 'sh' },
];

/** Что выполнится в контейнере: ENTRYPOINT, CMD, аргументы и --entrypoint из docker run */
export function CmdEntrypointViz() {
  const [s, setS] = useState(CMD_PRESETS[3]);
  const r = effectiveCommand(s.ep, s.cmd, s.args, s.runEp ?? '');
  const shell = r.pid1 === '/bin/sh';
  const set = (k: keyof typeof s) => (e: ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: e.target.value });
  const cmdLine = `docker run${s.runEp ? ` --entrypoint ${s.runEp}` : ''} myimage${s.args ? ` ${s.args}` : ''}`;
  return (
    <figure className="viz dk-viz">
      <figcaption className="viz-title">Что запустится в контейнере</figcaption>
      <div className="dk-chips" role="group" aria-label="Строки таблицы урока">
        {CMD_PRESETS.map((p, i) => (
          <button key={i} className={`chip ${p === s ? 'active' : ''}`} aria-pressed={p === s} onClick={() => setS(p)}>
            {i + 1}
          </button>
        ))}
        <span className="dk-chips-note">строки таблицы урока</span>
      </div>
      <div className="dk-cmd-grid">
        <label>
          <span>
            Dockerfile: <code>ENTRYPOINT</code>
          </span>
          <input className="viz-input" value={s.ep} onChange={set('ep')} placeholder="пусто" spellCheck={false} />
        </label>
        <label>
          <span>
            Dockerfile: <code>CMD</code>
          </span>
          <input className="viz-input" value={s.cmd} onChange={set('cmd')} placeholder="пусто" spellCheck={false} />
        </label>
        <label>
          <span>
            <code>docker run --entrypoint</code>
          </span>
          <input className="viz-input" value={s.runEp ?? ''} onChange={set('runEp')} placeholder="не задан" spellCheck={false} />
        </label>
        <label>
          <span>слова после имени образа</span>
          <input className="viz-input" value={s.args} onChange={set('args')} placeholder="нет" spellCheck={false} />
        </label>
      </div>
      <div className="term-window dk-term">
        <div className="term-body">
          <div className="term-cmd">
            <span className="term-prompt">$ </span>
            {cmdLine}
          </div>
          <div className="term-comment"># в контейнере запускается:</div>
          <div className={`term-out ${r.argv.length ? 'dk-log-done' : 'git-term-error'}`}>{r.argv.length ? showArgv(r.argv) : '(нечего запускать)'}</div>
        </div>
      </div>
      <p className="viz-note" aria-live="polite">
        Откуда: {r.source}.{' '}
        {r.argv.length > 0 &&
          (shell ? (
            <>
              Процесс номер 1 — оболочка <code>/bin/sh</code>: сигнал <code>docker stop</code> до приложения не дойдёт, контейнер остановится через 10 секунд принудительно.
            </>
          ) : (
            <>
              Процесс номер 1 — <code>{r.pid1}</code>: сигнал остановки получит само приложение.
            </>
          ))}
      </p>
    </figure>
  );
}
