// Шейдерная песочница: редактор GLSL + живое превью + слайдеры своих uniforms + ошибки компилятора по строкам.
// Перекомпиляция — через 300 мс после последней правки; при ошибке на холсте остаётся последняя рабочая версия.

import { useEffect, useMemo, useState } from 'react';
import { isVertexShader, parseUniformControls, type MeshOptions, type UniformControl, type UniformValue } from '../../engine/glsl';
import { CodeEditor } from '../CodeEditor';
import { MeshCanvas } from './MeshCanvas';
import { ShaderCanvas, type ShaderStatus } from './ShaderCanvas';

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')}`;
const fromHex = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export function UniformControls({
  controls,
  values,
  onChange,
}: {
  controls: UniformControl[];
  values: Record<string, UniformValue>;
  onChange: (name: string, value: UniformValue) => void;
}) {
  if (controls.length === 0) return null;
  return (
    <div className="shader-controls">
      {controls.map((c) => {
        const v = values[c.name] ?? c.value;
        if (c.kind === 'toggle')
          return (
            <label key={c.name} className="shader-control">
              <input type="checkbox" checked={Boolean(v)} onChange={(e) => onChange(c.name, e.target.checked)} />
              <code>{c.name}</code>
            </label>
          );
        if (c.kind === 'color')
          return (
            <label key={c.name} className="shader-control">
              <code>{c.name}</code>
              <input type="color" value={toHex(v as number[])} onChange={(e) => onChange(c.name, fromHex(e.target.value))} />
              <code className="shader-control-value">vec3({(v as number[]).map((x) => x.toFixed(2)).join(', ')})</code>
            </label>
          );
        if (c.kind === 'vec2') {
          const arr = v as number[];
          return (
            <div key={c.name} className="shader-control">
              <code>{c.name}</code>
              {[0, 1].map((i) => (
                <input
                  key={i}
                  type="range"
                  min={c.min}
                  max={c.max}
                  step={c.step}
                  value={arr[i]}
                  aria-label={`${c.name}.${'xy'[i]}`}
                  onChange={(e) => onChange(c.name, i === 0 ? [Number(e.target.value), arr[1]] : [arr[0], Number(e.target.value)])}
                />
              ))}
              <code className="shader-control-value">({arr.map((x) => x.toFixed(2)).join(', ')})</code>
            </div>
          );
        }
        return (
          <label key={c.name} className="shader-control">
            <code>{c.name}</code>
            <input
              type="range"
              min={c.min}
              max={c.max}
              step={c.step}
              value={v as number}
              onChange={(e) => onChange(c.name, Number(e.target.value))}
            />
            <code className="shader-control-value">{c.int ? String(v) : (v as number).toFixed(3)}</code>
          </label>
        );
      })}
    </div>
  );
}

export function ShaderErrors({ status }: { status: ShaderStatus | null }) {
  if (!status || status.errors.length === 0) return null;
  return (
    <div className="shader-errors" role="alert">
      <div className="shader-errors-head">
        Не компилируется{status.stage === 'link' ? ' (линковка)' : ''} — на холсте последняя рабочая версия
      </div>
      <ul>
        {status.errors.map((e, i) => (
          <li key={i}>
            {e.line && <span className="shader-err-line">строка {e.line}</span>} <code>{e.message}</code>
            {e.hint && <div className="shader-err-hint">{e.hint}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Значения слайдеров: при правке кода сохраняются те, что ученик уже подвигал. */
export function useUniformState(source: string) {
  const controls = useMemo(() => parseUniformControls(source), [source]);
  const [touched, setTouched] = useState<Record<string, UniformValue>>({});
  const values = useMemo(
    () => Object.fromEntries(controls.map((c) => [c.name, touched[c.name] ?? c.value])),
    [controls, touched],
  );
  const set = (name: string, value: UniformValue) => setTouched((t) => ({ ...t, [name]: value }));
  const reset = () => setTouched({});
  return { controls, values, set, reset };
}

interface Props {
  code: string;
  title?: string;
  pixels?: [number, number];
  aspect?: number;
  state?: [number, number];
  display?: string;
  steps?: number;
  scene?: string;
  passes?: number;
  mesh?: MeshOptions;
  fragment?: string;
  wireframe?: boolean;
}

export function ShaderPlayground({ code: initialRaw, title, pixels, aspect, state, display, steps, scene, passes, mesh, fragment, wireframe }: Props) {
  const initial = initialRaw.trim();
  const [code, setCode] = useState(initial);
  const source = useDebounced(code);
  const [status, setStatus] = useState<ShaderStatus | null>(null);
  // слайдеры — и для uniforms шейдера показа, своего фрагментного или сцены
  const uniforms = useUniformState([source, display !== 'points' && display, fragment, scene].filter(Boolean).join('\n'));
  // вершинный режим определяется по исходному коду: пока ученик правит, холст не переключается туда-сюда
  const vertexMode = isVertexShader(initial);

  const reset = () => {
    setCode(initial);
    uniforms.reset();
  };

  return (
    <section className="block playground shader-playground">
      <header className="block-head">
        <span className="block-tag tag-play">Шейдер</span>
        <span className="block-title">{title ?? 'Попробуй сам'}</span>
      </header>
      <div className="shader-layout">
        <div className="shader-editor">
          <CodeEditor
            value={code}
            onChange={setCode}
            lang="glsl"
            ariaLabel="Редактор шейдера GLSL"
            diagnostics={status?.errors.filter((e) => e.line).map((e) => ({ line: e.line!, message: e.hint ? `${e.message}\n${e.hint}` : e.message }))}
          />
        </div>
        <div className="shader-side">
          {vertexMode ? (
            <MeshCanvas source={source} uniforms={uniforms.values} mesh={mesh} fragment={fragment} wireframe={wireframe} aspect={aspect} onStatus={setStatus} />
          ) : (
            <ShaderCanvas source={source} uniforms={uniforms.values} pixels={pixels} aspect={aspect} state={state} display={display} steps={steps} scene={scene} passes={passes} onStatus={setStatus} />
          )}
          <UniformControls controls={uniforms.controls} values={uniforms.values} onChange={uniforms.set} />
        </div>
      </div>
      <ShaderErrors status={status} />
      <div className="toolbar">
        <span className="shader-note">Код перекомпилируется сам, через долю секунды после правки</span>
        <button className="btn btn-ghost" onClick={reset} disabled={code === initial}>
          Сбросить
        </button>
      </div>
    </section>
  );
}
