// Шейдерная песочница: редактор GLSL + живое превью + слайдеры своих uniforms + ошибки компилятора по строкам.
// Перекомпиляция — через 300 мс после последней правки; при ошибке на холсте остаётся последняя рабочая версия.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  TEXTURE_IMAGES,
  gpuKit,
  isVertexShader,
  parseUniformControls,
  resolveTextures,
  usedTextures,
  type CustomTextureImage,
  type MeshOptions,
  type TextureConfig,
  type TextureFilter,
  type TextureImageName,
  type TextureSettings,
  type TextureUniform,
  type TextureWrap,
  type UniformControl,
  type UniformValue,
} from '../../engine/glsl';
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

/** Текстуры шейдера: какие объявлены (uTexture/uTexture2) и что в них лежит; общее для «Твой шейдер» и «Цель». */
export function useTextureState(source: string, config?: TextureConfig) {
  const used = useMemo(() => usedTextures(source), [source]);
  const initial = useMemo(() => resolveTextures(config), [config]);
  const [settings, setSettings] = useState(initial);
  const set = (name: TextureUniform, patch: Partial<TextureSettings>) => setSettings((s) => ({ ...s, [name]: { ...s[name], ...patch } }));
  const reset = () => setSettings(initial);
  const active = useMemo(
    () => (used.length ? Object.fromEntries(used.map((n) => [n, settings[n]])) : undefined) as Partial<Record<TextureUniform, TextureSettings>> | undefined,
    [used, settings],
  );
  return { used, settings, initial, active, set, reset, changed: settings !== initial };
}

const FILTERS: [TextureFilter, string][] = [
  ['nearest', 'NEAREST — ближайший texel'],
  ['linear', 'LINEAR — смесь четырёх'],
  ['mipmap', 'LINEAR_MIPMAP_LINEAR — с mipmaps'],
];
const WRAPS: [TextureWrap, string][] = [
  ['repeat', 'REPEAT — повторять'],
  ['clamp', 'CLAMP_TO_EDGE — крайний texel'],
  ['mirror', 'MIRRORED_REPEAT — зеркально'],
];

/** Миниатюра встроенной картинки (2D-канвас, строка 0 картинки — низ). */
function TextureThumb({ image }: { image: TextureImageName | CustomTextureImage }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const { width, height, data } =
      typeof image === 'string' ? gpuKit().textureImage(image) : { ...image, data: Uint8Array.from(image.pixels, (c) => Math.round(Math.min(1, Math.max(0, c)) * 255)) };
    c.width = width;
    c.height = height;
    const out = ctx.createImageData(width, height);
    for (let y = 0; y < height; y++) out.data.set(data.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
    ctx.putImageData(out, 0, 0);
  }, [image]);
  return <canvas ref={ref} width={256} height={256} className={`shader-tex-thumb${typeof image === 'string' ? '' : ' shader-pixelated'}`} aria-hidden="true" />;
}

export function TextureControls({ state }: { state: ReturnType<typeof useTextureState> }) {
  if (state.used.length === 0) return null;
  return (
    <div className="shader-textures">
      {state.used.map((name) => {
        const t = state.settings[name];
        const custom = typeof t.image === 'string' ? null : t.image;
        const own = state.initial[name].image;
        return (
          <div key={name} className="shader-texture">
            <TextureThumb image={t.image} />
            <div className="shader-texture-fields">
              <code>{name}</code>
              <select
                aria-label={`${name}: картинка`}
                value={custom ? 'custom' : (t.image as string)}
                onChange={(e) => state.set(name, { image: e.target.value === 'custom' ? own : (e.target.value as TextureImageName) })}
              >
                {typeof own !== 'string' && <option value="custom">своя картинка {own.width}×{own.height}</option>}
                {(Object.keys(TEXTURE_IMAGES) as TextureImageName[]).map((k) => (
                  <option key={k} value={k}>
                    {TEXTURE_IMAGES[k]}
                  </option>
                ))}
              </select>
              <select aria-label={`${name}: фильтрация`} value={t.filter} onChange={(e) => state.set(name, { filter: e.target.value as TextureFilter })}>
                {FILTERS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <select aria-label={`${name}: wrap`} value={t.wrap} onChange={(e) => state.set(name, { wrap: e.target.value as TextureWrap })}>
                {WRAPS.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
  textures?: TextureConfig;
  mesh?: MeshOptions;
  fragment?: string;
  wireframe?: boolean;
}

export function ShaderPlayground({ code: initialRaw, title, pixels, aspect, state, display, steps, scene, passes, textures, mesh, fragment, wireframe }: Props) {
  const initial = initialRaw.trim();
  const [code, setCode] = useState(initial);
  const source = useDebounced(code);
  const [status, setStatus] = useState<ShaderStatus | null>(null);
  // слайдеры — и для uniforms шейдера показа, своего фрагментного или сцены
  const uniforms = useUniformState([source, display !== 'points' && display, fragment, scene].filter(Boolean).join('\n'));
  // вершинный режим определяется по исходному коду: пока ученик правит, холст не переключается туда-сюда
  const vertexMode = isVertexShader(initial);
  const tex = useTextureState([source, display !== 'points' && display, scene].filter(Boolean).join('\n'), textures);

  const reset = () => {
    setCode(initial);
    uniforms.reset();
    tex.reset();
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
            <ShaderCanvas source={source} uniforms={uniforms.values} pixels={pixels} aspect={aspect} state={state} display={display} steps={steps} scene={scene} passes={passes} textures={tex.active} onStatus={setStatus} />
          )}
          {!vertexMode && <TextureControls state={tex} />}
          <UniformControls controls={uniforms.controls} values={uniforms.values} onChange={uniforms.set} />
        </div>
      </div>
      <ShaderErrors status={status} />
      <div className="toolbar">
        <span className="shader-note">Код перекомпилируется сам, через долю секунды после правки</span>
        <button className="btn btn-ghost" onClick={reset} disabled={code === initial && !tex.changed}>
          Сбросить
        </button>
      </div>
    </section>
  );
}
