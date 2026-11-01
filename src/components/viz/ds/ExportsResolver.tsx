import { useState, type ReactNode } from 'react';

type Target = string | null | { [key: string]: Target };

// Порядок ключей важен: Node идёт по объекту условий сверху вниз и берёт первое подходящее.
const EXPORTS: Record<string, Target> = {
  '.': {
    types: './dist/index.d.ts',
    browser: './dist/index.browser.mjs',
    node: {
      import: './dist/index.node.mjs',
      require: './dist/index.node.cjs',
    },
    default: './dist/index.mjs',
  },
  './button': {
    types: './dist/button.d.ts',
    import: './dist/button.mjs',
    require: './dist/button.cjs',
  },
  './icons/*': {
    types: './dist/icons/*.d.ts',
    import: './dist/icons/*.mjs',
    require: './dist/icons/*.cjs',
  },
  './styles.css': './dist/styles.css',
  './internal/*': null,
};

const PKG = '@acme/ui';
const SPECIFIERS = [PKG, `${PKG}/button`, `${PKG}/icons/arrow`, `${PKG}/styles.css`, `${PKG}/internal/utils`, `${PKG}/dist/index.mjs`];
const ALL_CONDITIONS = ['types', 'browser', 'node', 'import', 'require', 'development'];

const PRESETS: { label: string; conditions: string[]; note: string }[] = [
  { label: 'Node: import', conditions: ['node', 'import'], note: 'Node добавляет `node` и `import` (для `import`) или `require` (для `require()`), плюс `default` всегда.' },
  { label: 'Node: require()', conditions: ['node', 'require'], note: 'CommonJS-потребитель: `require("@acme/ui")`.' },
  { label: 'Vite: браузер', conditions: ['browser', 'import', 'development'], note: 'Сборщик для клиента: `browser`, `import`, `module`, `development|production`.' },
  { label: 'TS: bundler', conditions: ['types', 'import'], note: 'TypeScript с `moduleResolution: "bundler"` ищет `types`, затем условия импорта.' },
  { label: 'Jest (CJS, jsdom)', conditions: ['browser', 'require'], note: 'jsdom-окружение Jest включает `browser` и `require`.' },
];

interface Trace {
  text: ReactNode;
  tone?: 'ok' | 'fail' | 'skip';
}

type Mark = 'skip' | 'enter' | 'hit' | 'null';

function resolve(spec: string, conditions: string[]) {
  const trace: Trace[] = [];
  const marks = new Map<string, Mark>();
  const subpath = spec === PKG ? '.' : `.${spec.slice(PKG.length)}`;
  trace.push({ text: <>Спецификатор → подпуть <code>{subpath}</code></> });

  let key: string | undefined;
  let star = '';
  if (subpath in EXPORTS && !subpath.includes('*')) {
    key = subpath;
    trace.push({ text: <>Точное совпадение ключа <code>"{key}"</code></> });
  } else {
    const patterns = Object.keys(EXPORTS)
      .filter((k) => k.includes('*'))
      .sort((a, b) => b.indexOf('*') - a.indexOf('*'));
    for (const p of patterns) {
      const [pre, post] = p.split('*');
      if (subpath.startsWith(pre) && subpath.endsWith(post) && subpath.length >= p.length) {
        key = p;
        star = subpath.slice(pre.length, subpath.length - post.length);
        trace.push({ text: <>Шаблон <code>"{p}"</code>: <code>*</code> = <code>{star}</code></> });
        break;
      }
    }
  }
  if (!key) {
    trace.push({ text: <>Ключа <code>"{subpath}"</code> нет в exports → <code>ERR_PACKAGE_PATH_NOT_EXPORTED</code>. Файл на диске есть, но снаружи он закрыт.</>, tone: 'fail' });
    return { trace, marks, result: null as string | null, key };
  }

  const active = new Set([...conditions, 'default']);
  const walk = (t: Target, path: string): string | null | undefined => {
    if (t === null) {
      marks.set(path, 'null');
      trace.push({ text: <>Цель <code>null</code> — путь явно закрыт</>, tone: 'fail' });
      return null;
    }
    if (typeof t === 'string') {
      const file = t.replace(/\*/g, star);
      marks.set(path, 'hit');
      trace.push({ text: <>Строка → <code>{file}</code></>, tone: 'ok' });
      return file;
    }
    for (const [cond, sub] of Object.entries(t)) {
      const p = `${path}>${cond}`;
      if (!active.has(cond)) {
        marks.set(p, 'skip');
        trace.push({ text: <><code>{cond}</code> — нет среди условий, пропускаем</>, tone: 'skip' });
        continue;
      }
      marks.set(p, 'enter');
      trace.push({ text: <><code>{cond}</code> — подходит, заходим</> });
      const r = walk(sub, p);
      if (r !== undefined) return r;
      trace.push({ text: <>внутри <code>{cond}</code> ничего не подошло — идём к следующему ключу</>, tone: 'skip' });
    }
    return undefined;
  };
  const r = walk(EXPORTS[key], key);
  if (r === undefined) trace.push({ text: <>Ни одно условие не подошло → <code>ERR_PACKAGE_PATH_NOT_EXPORTED</code></>, tone: 'fail' });
  if (r === null) trace.push({ text: <>Итог: <code>ERR_PACKAGE_PATH_NOT_EXPORTED</code></>, tone: 'fail' });
  return { trace, marks, result: r ?? null, key };
}

/** Как Node и сборщики выбирают файл по полю exports: подпуть → шаблон → условия по порядку. */
export function ExportsResolver() {
  const [spec, setSpec] = useState(PKG);
  const [conditions, setConditions] = useState<string[]>(PRESETS[0].conditions);
  const [preset, setPreset] = useState(0);
  const { trace, marks, result, key } = resolve(spec, conditions);

  const toggle = (c: string) => {
    setPreset(-1);
    setConditions((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));
  };

  const renderTarget = (t: Target, path: string, depth: number): ReactNode => {
    if (t === null || typeof t === 'string') {
      return <span className={`exr-str ${marks.get(path) ?? ''}`}>{t === null ? 'null' : `"${t}"`}</span>;
    }
    return (
      <>
        {'{'}
        {Object.entries(t).map(([k, v]) => {
          const p = `${path}>${k}`;
          return (
            <div key={k} className={`exr-line ${marks.get(p) ?? ''}`} style={{ paddingLeft: (depth + 1) * 14 }}>
              <span className="exr-key">"{k}"</span>: {renderTarget(v, p, depth + 1)}
            </div>
          );
        })}
        <span style={{ paddingLeft: depth * 14 }}>{'}'}</span>
      </>
    );
  };

  return (
    <figure className="viz exr">
      <figcaption className="viz-title">Разрешение поля exports</figcaption>
      <div className="exr-controls">
        <div className="viz-controls exr-wrap">
          <span className="muted small">импорт</span>
          {SPECIFIERS.map((s) => (
            <button key={s} className={`chip ${spec === s ? 'active' : ''}`} onClick={() => setSpec(s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="viz-controls exr-wrap">
          <span className="muted small">окружение</span>
          {PRESETS.map((p, i) => (
            <button
              key={p.label}
              className={`chip ${preset === i ? 'active' : ''}`}
              onClick={() => {
                setPreset(i);
                setConditions(p.conditions);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="viz-controls exr-wrap">
          <span className="muted small">условия</span>
          {ALL_CONDITIONS.map((c) => (
            <label key={c} className="cm-check">
              <input type="checkbox" checked={conditions.includes(c)} onChange={() => toggle(c)} />
              <code>{c}</code>
            </label>
          ))}
          <label className="cm-check">
            <input type="checkbox" checked disabled />
            <code>default</code>
          </label>
        </div>
      </div>

      <div className="exr-grid">
        <div className="exr-json">
          <div className="ma-h">package.json → exports</div>
          <pre className="sm-pre exr-pre">
            {'"exports": {'}
            {Object.entries(EXPORTS).map(([k, v]) => (
              <div key={k} className={`exr-line exr-top ${k === key ? 'match' : ''}`} style={{ paddingLeft: 14 }}>
                <span className="exr-key">"{k}"</span>: {renderTarget(v, k, 1)}
              </div>
            ))}
            {'}'}
          </pre>
        </div>
        <div className="exr-trace">
          <div className="ma-h">шаги</div>
          <ol>
            {trace.map((t, i) => (
              <li key={i} className={t.tone ?? ''}>
                {t.text}
              </li>
            ))}
          </ol>
          <div className={`exr-result ${result ? 'ok' : 'fail'}`}>{result ? `→ ${result}` : '✗ не экспортируется'}</div>
        </div>
      </div>
      <div className="viz-foot">
        <div className="viz-note">
          {preset >= 0 ? PRESETS[preset].note : 'Свой набор условий. '} Порядок ключей решает всё: <code>types</code> должен идти
          первым, <code>default</code> — последним.
        </div>
      </div>
    </figure>
  );
}
