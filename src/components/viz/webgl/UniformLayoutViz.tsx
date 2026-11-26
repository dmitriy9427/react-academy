// Раскладка структуры WGSL в uniform-буфере (урок 39/14). Слева — поля структуры: тип из таблицы урока, добавить,
// удалить, поменять местами. Справа — «линейка байт»: ячейки по 4 байта, строка — 16 байт; занятые ячейки цветом поля,
// пропуски заштрихованы, у строк — смещения. Ниже — расчёт по шагам, Float32Array по раскладке и минимальный размер
// привязки. Переключатель «шейдер ждёт / вплотную» показывает 🐞 sceneBug: что прочитает шейдер из буфера, собранного
// без выравнивания. Модель — uniformlayout.ts, размеры сверены с WebGPU в Chrome (uniformlayout.test.ts).

import { useState } from 'react';
import {
  PRESETS,
  TYPES,
  TYPE_NAMES,
  cells,
  demoValues,
  layoutStruct,
  layoutTight,
  pack,
  readAs,
  type Field,
  type Layout,
  type WgslType,
} from './uniformlayout';

const COLORS = ['#4f8cff', '#ff9f1c', '#2e9d5b', '#c2410c', '#9b5de5', '#0891b2', '#d6336c', '#7c8a00'];
const NAMES = 'abcdefgh';
const vec = (xs: (number | null)[]) => (xs.length === 1 ? fmt(xs[0]) : `(${xs.map(fmt).join(', ')})`);
const fmt = (x: number | null) => (x === null ? 'за концом буфера' : String(x));

function Ruler({ layout, fields }: { layout: Layout; fields: Field[] }) {
  const cs = cells(layout);
  const rows = Math.ceil(cs.length / 4);
  return (
    <div className="ul-ruler" role="img" aria-label={`Раскладка: ${layout.size} Б`}>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="ul-row">
          <span className="ul-off">{row * 16}</span>
          {Array.from({ length: 4 }, (_, k) => {
            const i = row * 4 + k;
            const c = cs[i];
            if (!c) return <span key={k} className="ul-cell ul-none" />;
            const color = c.field === null ? undefined : COLORS[c.field % COLORS.length];
            const name = c.field === null ? '' : fields[c.field].name;
            return (
              <span
                key={k}
                className={`ul-cell ${c.field === null ? 'ul-pad' : c.innerPad ? 'ul-pad ul-inner' : ''}`}
                style={color ? ({ '--c': color } as React.CSSProperties) : undefined}
                title={`байты ${i * 4}..${i * 4 + 4}`}
              >
                <span className="ul-cell-off">{i * 4}</span>
                {c.field !== null && !c.innerPad ? (
                  <span className="ul-cell-l">
                    {name.length > 6 ? name.slice(0, 5) + '…' : name}.{c.label}
                  </span>
                ) : (
                  <span className="ul-cell-l ul-dim">{c.innerPad ? `${name} пусто` : 'пропуск'}</span>
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function UniformLayoutViz({ title }: { title?: string }) {
  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [fields, setFields] = useState<Field[]>(PRESETS[0].fields);
  const [tight, setTight] = useState(false);
  const [newType, setNewType] = useState<WgslType>('f32');
  const set = (next: Field[]) => {
    setPresetId('');
    setFields(next);
  };
  const swap = (i: number, j: number) => {
    const next = fields.slice();
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  const add = () => {
    const name = [...NAMES].find((n) => !fields.some((f) => f.name === n)) ?? `f${fields.length}`;
    set([...fields, { name, type: newType }]);
  };

  const want = layoutStruct(fields);
  const packed = layoutTight(fields);
  const shown = tight ? packed : want;
  const values = demoValues(fields);
  const buffer = pack(shown, values);
  const read = readAs(want, pack(packed, values));
  const cellsOfShown = cells(shown);
  const isScene = presetId === 'scene';

  return (
    <figure className="viz ul-viz">
      <figcaption className="viz-title">{title ?? 'Раскладка структуры WGSL в uniform-буфере'}</figcaption>
      <div className="mp-tabs ul-tabs">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={p.id === presetId}
            className={`btn btn-ghost btn-sm ${p.id === presetId ? 'active' : ''}`}
            onClick={() => {
              setPresetId(p.id);
              setFields(p.fields);
              setTight(false);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="ul-body">
        <div className="ul-col">
          <pre className="bl-code ul-wgsl">
            <code>{`struct S {\n${fields.map((f) => `  ${f.name}: ${f.type},`).join('\n')}\n}`}</code>
          </pre>
          <ol className="ul-fields">
            {fields.map((f, i) => (
              <li key={f.name} className="ul-field">
                <span className="bl-sw" style={{ background: COLORS[i % COLORS.length] }} />
                <code className="ul-name">{f.name}</code>
                <select
                  value={f.type}
                  aria-label={`Тип поля ${f.name}`}
                  onChange={(e) => set(fields.map((x, k) => (k === i ? { ...x, type: e.target.value as WgslType } : x)))}
                >
                  {TYPE_NAMES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <span className="ts-dim ul-sa">
                  size {TYPES[f.type].size}, align {TYPES[f.type].align}
                </span>
                <span className="ul-btns">
                  <button className="btn btn-ghost btn-sm" disabled={i === 0} aria-label={`${f.name} выше`} onClick={() => swap(i, i - 1)}>
                    ↑
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={i === fields.length - 1}
                    aria-label={`${f.name} ниже`}
                    onClick={() => swap(i, i + 1)}
                  >
                    ↓
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    disabled={fields.length === 1}
                    aria-label={`Удалить ${f.name}`}
                    onClick={() => set(fields.filter((_, k) => k !== i))}
                  >
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <div className="ul-add">
            <select value={newType} aria-label="Тип нового поля" onChange={(e) => setNewType(e.target.value as WgslType)}>
              {TYPE_NAMES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <button className="btn btn-sm" disabled={fields.length >= NAMES.length} onClick={add}>
              + поле
            </button>
          </div>
          <ol className="ul-steps">
            {want.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>

        <div className="ul-col">
          <div className="ts-toggle" role="radiogroup" aria-label="Какая раскладка">
            <span className="ts-toggle-l">буфер</span>
            {[false, true].map((v) => (
              <button
                key={String(v)}
                role="radio"
                aria-checked={tight === v}
                className={`btn btn-ghost btn-sm ${tight === v ? 'active' : ''}`}
                onClick={() => setTight(v)}
              >
                {v ? 'вплотную' : 'шейдер ждёт'}
              </button>
            ))}
          </div>
          <div className="ts-dim">ячейка — 4 байта (одно число f32), строка — 16 байт; слева смещение строки</div>
          <Ruler layout={shown} fields={fields} />
          <div className="ul-line">
            {tight ? (
              <>
                вплотную: <b>{packed.size} Б</b> — так собирают буфер вершин, без выравнивания
              </>
            ) : (
              <>
                размер структуры: <b>{want.size} Б</b>; минимальный размер привязки — {want.size} Б: буфер меньше
                createBindGroup не примет
              </>
            )}
          </div>
          <div className="ul-line ul-mono">
            new Float32Array([
            {Array.from(buffer).map((x, i) => (
              <span key={i} className={cellsOfShown[i]?.field === null || cellsOfShown[i]?.innerPad ? 'ul-zero' : ''}>
                {i ? ', ' : ''}
                {x}
              </span>
            ))}
            ])
          </div>
          <div className="ts-dim">значения — номера компонентов по порядку: 1, 2, 3…; серые нули — пропуски</div>
        </div>
      </div>

      {tight && (
        <div className="ul-diff">
          <div className="ts-dim">что прочитает шейдер из буфера «вплотную» — по своим смещениям</div>
          <table className="ts-table ul-table">
            <thead>
              <tr>
                <th>поле</th>
                <th>шейдер читает с</th>
                <th>прочитает</th>
                <th>должно быть</th>
              </tr>
            </thead>
            <tbody>
              {want.fields.map((f, k) => {
                const got = read[k].flat();
                const ok = got.every((x, j) => x === values[k].flat()[j]);
                return (
                  <tr key={f.name} className={ok ? '' : 'ul-bad'}>
                    <td>
                      <span className="bl-sw" style={{ background: COLORS[k % COLORS.length] }} /> {f.name}
                    </td>
                    <td>{f.offset}</td>
                    <td>{vec(got)}</td>
                    <td>{vec(values[k].flat())}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {packed.size < want.size ? (
            <div className="ul-line ts-bad">
              createBindGroup: «Binding size ({packed.size}) … is smaller than the minimum binding size ({want.size}).»
            </div>
          ) : packed.size === want.size ? (
            <div className="ul-line">размеры совпали — ошибки не будет, но поля всё равно могут съехать</div>
          ) : null}
        </div>
      )}
      <div className="viz-foot">
        <div className="viz-note">
          {isScene
            ? 'Три vec3f и f32: шейдер ждёт lightPos на 16 и lightColor на 32, итог 48 байт. Нажми «вплотную» — буфер 40 байт: lightPos прочитается как (5, 6, 7), а WebGPU откажет в привязке.'
            : 'Поменяй порядок полей — размер может измениться. vec3f занимает 12 байт, но начинается только с кратного 16; f32 после него ложится «в дырку».'}
        </div>
      </div>
    </figure>
  );
}
