import { useMemo, useState, type CSSProperties } from 'react';

type Theme = 'light' | 'dark';
type Tier = 'primitive' | 'semantic' | 'component';

// ---------- Слой 1: примитивы (сырые значения палитры и шкал) ----------
const PALETTES: Record<string, Record<string, string>> = {
  blue: { '100': '#dbeafe', '400': '#60a5fa', '600': '#2563eb', '900': '#1e3a8a' },
  violet: { '100': '#ede9fe', '400': '#a78bfa', '600': '#7c3aed', '900': '#4c1d95' },
  green: { '100': '#dcfce7', '400': '#4ade80', '600': '#16a34a', '900': '#14532d' },
};
const PALETTE_LABEL: Record<string, string> = { blue: 'синяя', violet: 'фиолетовая', green: 'зелёная' };

const GRAY: Record<string, string> = {
  '0': '#ffffff',
  '50': '#f8fafc',
  '200': '#e2e8f0',
  '400': '#94a3b8',
  '600': '#475569',
  '800': '#1e293b',
  '900': '#0f172a',
  '950': '#020617',
};
const RED: Record<string, string> = { '400': '#f87171', '600': '#dc2626' };

// ---------- Слой 2: семантика (роль → примитив), своя для каждой темы ----------
const SEMANTIC: Record<Theme, [string, string][]> = {
  light: [
    ['color.bg', 'gray.50'],
    ['color.surface', 'gray.0'],
    ['color.fg', 'gray.900'],
    ['color.muted', 'gray.600'],
    ['color.border', 'gray.200'],
    ['color.primary', 'brand.600'],
    ['color.on-primary', 'gray.0'],
    ['color.primary-soft', 'brand.100'],
    ['color.danger', 'red.600'],
    ['radius.control', 'radius.md'],
    ['radius.container', 'radius.lg'],
    ['space.inset', 'space.4'],
  ],
  dark: [
    ['color.bg', 'gray.950'],
    ['color.surface', 'gray.900'],
    ['color.fg', 'gray.50'],
    ['color.muted', 'gray.400'],
    ['color.border', 'gray.800'],
    ['color.primary', 'brand.400'],
    ['color.on-primary', 'gray.950'],
    ['color.primary-soft', 'brand.900'],
    ['color.danger', 'red.400'],
    ['radius.control', 'radius.md'],
    ['radius.container', 'radius.lg'],
    ['space.inset', 'space.4'],
  ],
};

// ---------- Слой 3: компонентные токены (ссылаются только на семантику) ----------
const COMPONENT: [string, string][] = [
  ['button.bg', 'color.primary'],
  ['button.fg', 'color.on-primary'],
  ['button.radius', 'radius.control'],
  ['button.px', 'space.inset'],
  ['card.bg', 'color.surface'],
  ['card.fg', 'color.fg'],
  ['card.border', 'color.border'],
  ['card.radius', 'radius.container'],
  ['input.bg', 'color.bg'],
  ['input.border', 'color.border'],
  ['input.focus', 'color.primary'],
  ['input.radius', 'radius.control'],
];

const cssVar = (name: string) => `--${name.replace(/\./g, '-')}`;
const isColor = (v: string) => v.startsWith('#');

// ---------- cva-конфиг кнопки и мини-twMerge ----------
type VariantName = 'intent' | 'size' | 'fullWidth';
const BASE = 'inline-flex items-center justify-center font-medium rounded-md px-4';
const VARIANTS: Record<VariantName, Record<string, string>> = {
  intent: {
    primary: 'bg-primary text-on-primary',
    secondary: 'bg-surface text-fg border border-border',
    danger: 'bg-danger text-white',
    ghost: 'bg-transparent text-primary',
  },
  size: { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-base', lg: 'h-12 px-6 text-lg' },
  fullWidth: { true: 'w-full', false: '' },
};
const COMPOUND: { when: Partial<Record<VariantName, string>>; cls: string }[] = [
  { when: { intent: 'danger', size: 'lg' }, cls: 'uppercase font-bold' },
  { when: { intent: 'ghost', fullWidth: 'true' }, cls: 'justify-start' },
];
const DEFAULTS: Record<VariantName, string> = { intent: 'primary', size: 'md', fullWidth: 'false' };

const CVA_CODE = `const button = cva('${BASE}', {
  variants: {
    intent: { primary: '…', secondary: '…', danger: '…', ghost: '…' },
    size: { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-base', lg: 'h-12 px-6 text-lg' },
    fullWidth: { true: 'w-full', false: '' },
  },
  compoundVariants: [
    { intent: 'danger', size: 'lg', class: 'uppercase font-bold' },
    { intent: 'ghost', fullWidth: true, class: 'justify-start' },
  ],
  defaultVariants: { intent: 'primary', size: 'md', fullWidth: false },
});`;

const GROUPS: [RegExp, string][] = [
  [/^px-/, 'px'],
  [/^py-/, 'py'],
  [/^p-/, 'p'],
  [/^h-/, 'h'],
  [/^w-/, 'w'],
  [/^text-(xs|sm|base|lg|xl)$/, 'text-size'],
  [/^text-/, 'text-color'],
  [/^bg-/, 'bg'],
  [/^rounded/, 'rounded'],
  [/^font-/, 'font-weight'],
  [/^justify-/, 'justify'],
  [/^border$/, 'border-width'],
  [/^border-/, 'border-color'],
  [/^(flex|inline-flex|block|grid|hidden)$/, 'display'],
];
const groupOf = (cls: string) => {
  const i = cls.lastIndexOf(':');
  const mod = cls.slice(0, i + 1);
  const base = cls.slice(i + 1);
  const g = GROUPS.find(([re]) => re.test(base));
  return g ? mod + g[1] : null;
};

interface ClassItem {
  cls: string;
  source: string;
  removedBy?: string;
}

const CLASS_PRESETS = ['', 'px-8', 'rounded-none', 'bg-danger w-full'];

/** Токены по слоям, темы и варианты: правишь примитив или тему — видно, как значение доходит до компонента. */
export function TokenPlayground() {
  const [theme, setTheme] = useState<Theme>('light');
  const [palette, setPalette] = useState('blue');
  const [brand, setBrand] = useState(PALETTES.blue);
  const [radius, setRadius] = useState(6);
  const [unit, setUnit] = useState(4);
  const [selected, setSelected] = useState('button.bg');
  const [view, setView] = useState<'chain' | 'css'>('chain');

  const [variant, setVariant] = useState<Record<VariantName, string | undefined>>({
    intent: undefined,
    size: undefined,
    fullWidth: undefined,
  });
  const [extra, setExtra] = useState('px-8');

  // Примитивы под текущие настройки
  const primitives = useMemo(() => {
    const list: [string, string][] = [];
    for (const [k, v] of Object.entries(brand)) list.push([`brand.${k}`, v]);
    for (const [k, v] of Object.entries(GRAY)) list.push([`gray.${k}`, v]);
    for (const [k, v] of Object.entries(RED)) list.push([`red.${k}`, v]);
    list.push(['radius.md', `${radius}px`], ['radius.lg', `${radius * 2}px`]);
    list.push(['space.3', `${unit * 3}px`], ['space.4', `${unit * 4}px`]);
    return list;
  }, [brand, radius, unit]);

  const semantic = SEMANTIC[theme];
  const table = useMemo(() => {
    const m = new Map<string, { tier: Tier; value: string }>();
    for (const [n, v] of primitives) m.set(n, { tier: 'primitive', value: v });
    for (const [n, v] of semantic) m.set(n, { tier: 'semantic', value: v });
    for (const [n, v] of COMPONENT) m.set(n, { tier: 'component', value: v });
    return m;
  }, [primitives, semantic]);

  const chainOf = (name: string) => {
    const chain = [name];
    let cur = table.get(name);
    while (cur && cur.tier !== 'primitive') {
      chain.push(cur.value);
      cur = table.get(cur.value);
    }
    return { chain, value: cur?.value ?? '?' };
  };
  const { chain, value: finalValue } = chainOf(selected);
  const usedPrimitives = new Set(semantic.map(([, v]) => v));

  // CSS-переменные для превью: браузер сам разрешает var() по цепочке
  const vars: Record<string, string> = {};
  for (const [n, v] of primitives) vars[cssVar(n)] = v;
  for (const [n, v] of semantic) vars[cssVar(n)] = `var(${cssVar(v)})`;
  for (const [n, v] of COMPONENT) vars[cssVar(n)] = `var(${cssVar(v)})`;
  const previewStyle = { ...vars, background: 'var(--color-bg)', color: 'var(--color-fg)' } as CSSProperties;

  const css = [
    ':root {',
    ...primitives.map(([n, v]) => `  ${cssVar(n)}: ${v};`),
    ...SEMANTIC.light.map(([n, v]) => `  ${cssVar(n)}: var(${cssVar(v)});`),
    ...COMPONENT.map(([n, v]) => `  ${cssVar(n)}: var(${cssVar(v)});`),
    '}',
    "[data-theme='dark'] {",
    '  /* меняется только семантический слой */',
    ...SEMANTIC.dark
      .filter(([n, v]) => SEMANTIC.light.find(([ln]) => ln === n)?.[1] !== v)
      .map(([n, v]) => `  ${cssVar(n)}: var(${cssVar(v)});`),
    '}',
  ].join('\n');

  // ---------- cva ----------
  const resolved: Record<VariantName, string> = {
    intent: variant.intent ?? DEFAULTS.intent,
    size: variant.size ?? DEFAULTS.size,
    fullWidth: variant.fullWidth ?? DEFAULTS.fullWidth,
  };
  const items: ClassItem[] = [];
  const push = (str: string, source: string) => {
    for (const cls of str.split(/\s+/).filter(Boolean)) items.push({ cls, source });
  };
  push(BASE, 'base');
  for (const name of Object.keys(VARIANTS) as VariantName[]) {
    push(VARIANTS[name][resolved[name]], `${name}=${resolved[name]}${variant[name] === undefined ? ' (default)' : ''}`);
  }
  for (const c of COMPOUND) {
    if (Object.entries(c.when).every(([k, v]) => resolved[k as VariantName] === v)) push(c.cls, 'compound');
  }
  push(extra, 'className');
  // twMerge: идём с конца, первый встреченный класс группы остаётся, более ранние — перекрыты
  const taken = new Map<string, string>();
  for (let i = items.length - 1; i >= 0; i--) {
    const g = groupOf(items[i].cls);
    if (!g) continue;
    const winner = taken.get(g);
    if (winner) {
      items[i].removedBy = winner;
      continue;
    }
    taken.set(g, items[i].cls);
    if (g.endsWith('p')) {
      const mod = g.slice(0, -1);
      if (!taken.has(`${mod}px`)) taken.set(`${mod}px`, items[i].cls);
      if (!taken.has(`${mod}py`)) taken.set(`${mod}py`, items[i].cls);
    }
  }
  const finalClasses = items.filter((it) => !it.removedBy).map((it) => it.cls);
  const naive = items.map((it) => it.cls).join(' ');

  // Перевод итоговых классов в стили превью
  const has = (c: string) => finalClasses.includes(c);
  const find = (re: RegExp) => finalClasses.find((c) => re.test(c));
  const btn: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: has('justify-start') ? 'flex-start' : 'center',
    border: '1px solid transparent',
    fontWeight: has('font-bold') ? 700 : 500,
    textTransform: has('uppercase') ? 'uppercase' : undefined,
    borderRadius: has('rounded-none') ? 0 : 'var(--button-radius)',
    width: has('w-full') ? '100%' : undefined,
    font: 'inherit',
    cursor: 'pointer',
  };
  const bg = find(/^bg-/);
  if (bg === 'bg-primary') Object.assign(btn, { background: 'var(--button-bg)' });
  if (bg === 'bg-surface') Object.assign(btn, { background: 'var(--card-bg)' });
  if (bg === 'bg-danger') Object.assign(btn, { background: 'var(--color-danger)' });
  if (bg === 'bg-transparent') Object.assign(btn, { background: 'transparent' });
  const tc = find(/^text-(?!xs$|sm$|base$|lg$|xl$)/);
  btn.color =
    tc === 'text-on-primary' ? 'var(--button-fg)' : tc === 'text-white' ? '#fff' : tc === 'text-primary' ? 'var(--color-primary)' : 'var(--color-fg)';
  if (has('border')) btn.borderColor = 'var(--color-border)';
  const h = find(/^h-\d+$/);
  if (h) btn.height = Number(h.slice(2)) * unit;
  const px = find(/^px-\d+$/);
  if (px) btn.paddingInline = Number(px.slice(3)) * unit;
  const ts = find(/^text-(xs|sm|base|lg|xl)$/);
  btn.fontSize = { 'text-sm': 13, 'text-base': 15, 'text-lg': 17 }[ts ?? 'text-base'] ?? 15;

  const pick = (name: VariantName, value: string | undefined) => setVariant((v) => ({ ...v, [name]: value }));

  const tierCol = (tier: Tier, title: string, rows: [string, string][]) => (
    <div className="tkp-col">
      <div className="ma-h">{title}</div>
      {rows.map(([n, v]) => {
        const inChain = chain.includes(n);
        const unused = tier === 'primitive' && !usedPrimitives.has(n) && !n.startsWith('radius') && !n.startsWith('space');
        return (
          <button
            key={n}
            type="button"
            className={`tkp-row ${inChain ? 'on' : ''} ${n === selected ? 'sel' : ''} ${unused ? 'dim' : ''}`}
            onClick={() => setSelected(n)}
          >
            <span className="tkp-name">{n}</span>
            <span className="tkp-val">
              {tier === 'primitive' ? (
                <>
                  {isColor(v) && <i className="tkp-sw" style={{ background: v }} />}
                  {v}
                </>
              ) : (
                `{${v}}`
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <figure className="viz tkp">
      <figcaption className="viz-title">Токены: примитивы → семантика → компоненты</figcaption>

      <div className="tkp-controls">
        <div className="viz-controls tkp-group">
          <span className="muted small">тема</span>
          {(['light', 'dark'] as Theme[]).map((t) => (
            <button key={t} className={`chip ${theme === t ? 'active' : ''}`} onClick={() => setTheme(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="viz-controls tkp-group">
          <span className="muted small">палитра бренда</span>
          {Object.keys(PALETTES).map((p) => (
            <button
              key={p}
              className={`chip ${palette === p ? 'active' : ''}`}
              onClick={() => {
                setPalette(p);
                setBrand(PALETTES[p]);
              }}
            >
              {PALETTE_LABEL[p]}
            </button>
          ))}
        </div>
        <div className="viz-controls tkp-group">
          {(['400', '600'] as const).map((k) => (
            <label key={k} className="tkp-color">
              <input
                type="color"
                value={brand[k]}
                onChange={(e) => setBrand((b) => ({ ...b, [k]: e.target.value }))}
                aria-label={`brand.${k}`}
              />
              <code>brand.{k}</code>
            </label>
          ))}
        </div>
        <div className="viz-controls tkp-group">
          <label className="tkp-range">
            <code>radius.md = {radius}px</code>
            <input type="range" min={0} max={14} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
          </label>
          <label className="tkp-range">
            <code>шаг сетки = {unit}px</code>
            <input type="range" min={2} max={6} value={unit} onChange={(e) => setUnit(Number(e.target.value))} />
          </label>
        </div>
      </div>

      <div className="tkp-tiers">
        {tierCol('primitive', '1 · примитивы', primitives)}
        {tierCol('semantic', `2 · семантика (${theme})`, semantic)}
        {tierCol('component', '3 · компоненты', COMPONENT)}
      </div>

      <div className="viz-controls tkp-tabs">
        <button className={`chip ${view === 'chain' ? 'active' : ''}`} onClick={() => setView('chain')}>
          цепочка
        </button>
        <button className={`chip ${view === 'css' ? 'active' : ''}`} onClick={() => setView('css')}>
          итоговый CSS
        </button>
      </div>
      {view === 'chain' ? (
        <div className="tkp-chain" aria-live="polite">
          {chain.map((n, i) => (
            <span key={n}>
              <code>{cssVar(n)}</code>
              <span className="tkp-arrow">→</span>
              {i === chain.length - 1 && (
                <code className="tkp-final">
                  {isColor(finalValue) && <i className="tkp-sw" style={{ background: finalValue }} />}
                  {finalValue}
                </code>
              )}
            </span>
          ))}
        </div>
      ) : (
        <pre className="sm-pre tkp-css">{css}</pre>
      )}

      <div className="tkp-preview" style={previewStyle}>
        <div
          style={{
            background: 'var(--card-bg)',
            color: 'var(--card-fg)',
            border: '1px solid var(--card-border)',
            borderRadius: 'var(--card-radius)',
            padding: 'var(--space-inset)',
            display: 'grid',
            gap: 'var(--space-3)',
          }}
        >
          <strong>Подписка на рассылку</strong>
          <span style={{ color: 'var(--color-muted)', fontSize: '0.85rem' }}>Карточка, поле и кнопка читают только свои токены.</span>
          <input
            className="tkp-input"
            placeholder="you@example.com"
            style={{
              background: 'var(--input-bg)',
              color: 'var(--color-fg)',
              border: '1px solid var(--input-border)',
              borderRadius: 'var(--input-radius)',
              padding: '8px var(--space-3)',
              font: 'inherit',
              outlineColor: 'var(--input-focus)',
            }}
          />
          <div>
            <button
              type="button"
              style={{
                background: 'var(--button-bg)',
                color: 'var(--button-fg)',
                border: 0,
                borderRadius: 'var(--button-radius)',
                padding: '8px var(--button-px)',
                font: 'inherit',
                fontWeight: 600,
              }}
            >
              Подписаться
            </button>
          </div>
        </div>
      </div>

      <div className="ma-h tkp-sub">Варианты: cva → список классов → tailwind-merge</div>
      <details className="tkp-details">
        <summary className="muted small">конфиг cva</summary>
        <pre className="sm-pre">{CVA_CODE}</pre>
      </details>
      <div className="tkp-variants">
        {(Object.keys(VARIANTS) as VariantName[]).map((name) => (
          <div key={name} className="viz-controls tkp-group">
            <code className="tkp-vname">{name}</code>
            <button className={`chip ${variant[name] === undefined ? 'active' : ''}`} onClick={() => pick(name, undefined)}>
              —
            </button>
            {Object.keys(VARIANTS[name]).map((v) => (
              <button key={v} className={`chip ${variant[name] === v ? 'active' : ''}`} onClick={() => pick(name, v)}>
                {v}
              </button>
            ))}
          </div>
        ))}
        <div className="viz-controls tkp-group">
          <code className="tkp-vname">className</code>
          <input className="viz-input small-input" value={extra} onChange={(e) => setExtra(e.target.value)} aria-label="className" />
          {CLASS_PRESETS.map((p) => (
            <button key={p || 'empty'} className={`chip ${extra === p ? 'active' : ''}`} onClick={() => setExtra(p)}>
              {p || '""'}
            </button>
          ))}
        </div>
      </div>

      <div className="tkp-classes">
        {items.map((it, i) => (
          <span
            key={i}
            className={`tkp-cls src-${it.source.split(/[=\s]/)[0]} ${it.removedBy ? 'gone' : ''}`}
            title={it.removedBy ? `${it.source}; перекрыт классом ${it.removedBy}` : it.source}
          >
            {it.cls}
          </span>
        ))}
      </div>
      <div className="tkp-legend muted small">
        <span className="tkp-cls src-base">base</span>
        <span className="tkp-cls src-intent">intent</span>
        <span className="tkp-cls src-size">size</span>
        <span className="tkp-cls src-fullWidth">fullWidth</span>
        <span className="tkp-cls src-compound">compound</span>
        <span className="tkp-cls src-className">className</span>
        <span className="tkp-cls gone">перекрыт</span>
      </div>

      <div className="tkp-preview tkp-btn-stage" style={previewStyle}>
        <button type="button" style={btn}>
          Отправить
        </button>
      </div>

      <div className="viz-foot">
        <div className="viz-note">
          {items.some((it) => it.removedBy) ? (
            <>
              Простая склейка дала бы <code>{naive}</code> — в CSS победил бы не последний класс, а тот, что ниже в
              таблице стилей. tailwind-merge оставляет последний класс каждой группы:{' '}
              {items
                .filter((it) => it.removedBy)
                .map((it) => `${it.cls} → ${it.removedBy}`)
                .join(', ')}
              .
            </>
          ) : (
            <>Конфликтов нет: каждый класс отвечает за своё свойство. Добавь <code>px-8</code> или <code>rounded-none</code>.</>
          )}
        </div>
      </div>
    </figure>
  );
}
