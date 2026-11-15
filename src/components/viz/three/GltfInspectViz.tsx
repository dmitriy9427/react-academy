import { useMemo, useState } from 'react';
import { COMPONENT, COMPONENTS, SAMPLES, elements, layout, owner, viewOf, type Preset } from './gltfinspect';

// glTF изнутри: слева JSON (bufferViews и accessors), справа настоящие байты буфера. Клик по accessor — его байты
// подсвечены, внизу прочитанные числа и формула адреса; клик по байту — чей он. Модель — gltfinspect.ts (с тестом).

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'triangle', label: 'Треугольник (42 байта)' },
  { id: 'tight', label: 'Позиция и uv плотно' },
  { id: 'stride', label: 'Позиция и uv, byteStride 16' },
];

const hex = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');
const num = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toFixed(4))));

export function GltfInspectViz({ title }: { title?: string }) {
  const [preset, setPreset] = useState<Preset>('triangle');
  const [acc, setAcc] = useState(0);
  const [el, setEl] = useState(1);
  const sample = SAMPLES[preset];
  const a = sample.json.accessors[acc];
  const l = useMemo(() => layout(sample, acc), [sample, acc]);
  const vals = elements(l, a.count);
  const ct = COMPONENT[a.componentType];
  const n = COMPONENTS[a.type];
  const cols = preset === 'triangle' ? 12 : 16;
  const elStart = l.base + el * l.stride;

  const choose = (p: Preset) => {
    setPreset(p);
    setAcc(0);
    setEl(p === 'triangle' ? 1 : 0);
  };
  const pick = (i: number) => {
    setAcc(i);
    setEl(Math.min(el, sample.json.accessors[i].count - 1));
  };

  const inAcc = new Set<number>();
  const inEl = new Set<number>();
  const compStart = new Set<number>();
  for (const s of l.slots) {
    for (let b = s.start; b < s.start + s.size; b++) {
      inAcc.add(b);
      if (s.element === el) inEl.add(b);
    }
    compStart.add(s.start);
  }

  const view = sample.json.bufferViews[a.bufferView];
  const strideText = l.strideFromView
    ? `byteStride ${l.stride} из bufferView`
    : `${n} · ${ct.size} = ${l.elementSize} (${a.type} × ${ct.name}, byteStride нет)`;

  const note = {
    triangle:
      acc === 0
        ? 'POSITION: 3 вершины по 3 float — 36 байт подряд, шаг 12. Число 1.0 в памяти — 00 00 80 3F: float32 в формате IEEE 754, младший байт первым (little-endian). Нажмите на accessor 1 — индексы лежат сразу за позициями, с байта 36.'
        : 'indices: Uint16, по 2 байта на число. bufferView 1 начинается с байта 36, поэтому индекс 2 — с байта 36 + 2 · 2 = 40. Байты 01 00 читаются как 1: младший байт первым.',
    tight:
      'Плотно: у позиций и uv свои bufferView, каждый — 16 байт подряд, byteStride не нужен (шаг = размер элемента, 8 байт). Переключитесь на byteStride 16: числа те же, а байты переставлены.',
    stride:
      'Перемежённо: один bufferView, вершина за вершиной — [x y u v] по 16 байт. Оба accessor идут с шагом 16, а uv сдвинут на byteOffset 8 внутри элемента. Видеокарте так удобнее: всё про одну вершину лежит рядом. В three это InterleavedBuffer.',
  }[preset];

  return (
    <figure className="viz gltf-viz">
      <figcaption className="viz-title">{title ?? 'glTF изнутри: от JSON к байтам'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {PRESETS.map((p) => (
          <button key={p.id} role="tab" aria-selected={preset === p.id} className={`btn btn-ghost ${preset === p.id ? 'active' : ''}`} onClick={() => choose(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="gi-body">
        <div className="gi-json" aria-label="JSON файла">
          <div>{'"buffers": [{ "byteLength": ' + sample.bytes.length + ' }],'}</div>
          <div>{'"bufferViews": ['}</div>
          {sample.json.bufferViews.map((v, i) => (
            <div key={i} className={`gi-line gi-v${i} ${i === a.bufferView ? 'gi-used' : ''}`}>
              <span className="gi-sw" />
              {`{ "byteOffset": ${v.byteOffset}, "byteLength": ${v.byteLength}${v.byteStride ? `, "byteStride": ${v.byteStride}` : ''} }`}
              <span className="gi-cm"> // {i}</span>
            </div>
          ))}
          <div>{'],'}</div>
          <div>{'"accessors": ['}</div>
          {sample.json.accessors.map((x, i) => (
            <button key={i} className={`gi-line gi-acc ${i === acc ? 'gi-sel' : ''}`} onClick={() => pick(i)} aria-pressed={i === acc}>
              {`{ "bufferView": ${x.bufferView}${x.byteOffset ? `, "byteOffset": ${x.byteOffset}` : ''}, "componentType": ${x.componentType}, "count": ${x.count}, "type": "${x.type}" }`}
              <span className="gi-cm">
                {' '}
                // {i}: {x.name}
              </span>
            </button>
          ))}
          <div>{']'}</div>
        </div>
        <div className="gi-side">
          <div className="gi-bytes" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="group" aria-label="Байты буфера">
            {Array.from(sample.bytes, (b, i) => {
              const v = viewOf(sample, i);
              const cls = ['gi-byte', v >= 0 ? `gi-v${v}` : 'gi-pad', inAcc.has(i) ? 'gi-in' : '', inEl.has(i) ? 'gi-el' : '', compStart.has(i) ? 'gi-cs' : ''].join(' ');
              return (
                <button
                  key={i}
                  className={cls}
                  title={`байт ${i}`}
                  onClick={() => {
                    const o = owner(sample, i);
                    if (o) {
                      setAcc(o.accessor);
                      setEl(o.slot.element);
                    }
                  }}
                >
                  <span className="gi-off">{i}</span>
                  {hex(b)}
                </button>
              );
            })}
          </div>
          <div className="gi-formula">
            <div>
              элемент {el}: <code>{view.byteOffset}</code> <span className="gi-cm">(bufferView.byteOffset)</span> + <code>{l.accOffset}</code>{' '}
              <span className="gi-cm">(accessor.byteOffset)</span> + <code>{el}</code> · <code>{l.stride}</code> <span className="gi-cm">(шаг)</span> ={' '}
              <b>байт {elStart}</b>
            </div>
            <div className="gi-cm">шаг = {strideText}</div>
          </div>
          <table className="sg-table gi-table">
            <thead>
              <tr>
                <th>i</th>
                <th>байты</th>
                <th>{ct.name}</th>
              </tr>
            </thead>
            <tbody>
              {vals.map((v, i) => {
                const start = l.base + i * l.stride;
                return (
                  <tr key={i} className={i === el ? 'sg-hot' : ''} onClick={() => setEl(i)}>
                    <td>{i}</td>
                    <td>
                      {start}–{start + l.elementSize - 1}
                    </td>
                    <td>{v.length === 1 ? num(v[0]) : `(${v.map(num).join(', ')})`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="viz-note">{note}</div>
    </figure>
  );
}
