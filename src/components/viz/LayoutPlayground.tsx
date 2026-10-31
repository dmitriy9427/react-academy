import { useState, type CSSProperties } from 'react';

type Option = { prop: string; values: string[] };

const FLEX: Option[] = [
  { prop: 'flex-direction', values: ['row', 'column', 'row-reverse'] },
  { prop: 'justify-content', values: ['flex-start', 'center', 'space-between', 'space-around', 'space-evenly', 'flex-end'] },
  { prop: 'align-items', values: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'] },
  { prop: 'flex-wrap', values: ['nowrap', 'wrap'] },
  { prop: 'gap', values: ['0', '8px', '16px'] },
];

const GRID: Option[] = [
  { prop: 'grid-template-columns', values: ['repeat(3, 1fr)', '200px 1fr', '1fr 2fr 1fr', 'repeat(auto-fill, minmax(90px, 1fr))'] },
  { prop: 'grid-auto-rows', values: ['auto', '60px', 'minmax(50px, auto)'] },
  { prop: 'justify-items', values: ['stretch', 'start', 'center', 'end'] },
  { prop: 'align-items', values: ['stretch', 'start', 'center', 'end'] },
  { prop: 'gap', values: ['8px', '16px', '0'] },
];

const camel = (p: string) => p.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

/** Живая песочница flex/grid: переключаешь свойства — элементы перестраиваются. */
export function LayoutPlayground({ mode = 'flex', items = 5 }: { mode?: 'flex' | 'grid'; items?: number }) {
  const options = mode === 'flex' ? FLEX : GRID;
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(options.map((o) => [o.prop, o.values[o.prop === 'gap' && mode === 'flex' ? 1 : 0]])),
  );
  const [spanFirst, setSpanFirst] = useState(false);

  const style: CSSProperties = { display: mode, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [camel(k), v])) };
  const css = [`display: ${mode};`, ...Object.entries(values).map(([k, v]) => `${k}: ${v};`)].join('\n');

  return (
    <figure className="viz layout-playground">
      <figcaption className="viz-title">{mode === 'flex' ? 'Flexbox' : 'CSS Grid'} — меняй и смотри</figcaption>
      <div className="lp-controls">
        {options.map((o) => (
          <label key={o.prop} className="lp-control">
            <code>{o.prop}</code>
            <select value={values[o.prop]} onChange={(e) => setValues((v) => ({ ...v, [o.prop]: e.target.value }))}>
              {o.values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {mode === 'grid' && (
          <label className="lp-control lp-check">
            <input type="checkbox" checked={spanFirst} onChange={(e) => setSpanFirst(e.target.checked)} />
            <code>.item-1 {'{ grid-column: span 2 }'}</code>
          </label>
        )}
      </div>
      <div className="lp-stage" style={style}>
        {Array.from({ length: items }, (_, i) => (
          <div
            key={i}
            className={`lp-item lp-c${i % 4}`}
            style={{
              ...(mode === 'flex' ? { padding: `${8 + (i % 3) * 8}px ${10 + (i % 2) * 14}px` } : {}),
              ...(mode === 'grid' && spanFirst && i === 0 ? { gridColumn: 'span 2' } : {}),
            }}
          >
            {i + 1}
          </div>
        ))}
      </div>
      <pre className="lp-css">{`.container {\n${css.replace(/^/gm, '  ')}\n}`}</pre>
    </figure>
  );
}
