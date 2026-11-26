// Сверка модели UniformLayoutViz с настоящим WebGPU (Chrome без окна, защищённая страница https://example.test/ через
// page.route — navigator.gpu есть только в защищённом контексте). Для каждой структуры: шейдер с var<uniform>, конвейер
// с layout 'auto', и createBindGroup с буферами 4, 8, 12… байт — минимальный размер, который принят, и есть размер
// структуры (меньший буфер даёт ошибку «Binding size … is smaller than the minimum binding size»).

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright-core';
import {
  LESSON_TABLE,
  PRESETS,
  SCENE_BUG,
  TYPE_NAMES,
  cells,
  demoValues,
  layoutStruct,
  layoutTight,
  pack,
  readAs,
  type Field,
} from './uniformlayout';

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
  page = await browser.newPage();
  await page.route('https://example.test/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>gpu</title>' }));
  await page.goto('https://example.test/');
}, 30000);
afterAll(() => browser?.close());

/** Минимальный размер буфера, который принимает createBindGroup, для каждой структуры (или текст ошибки). */
async function measure(structs: Field[][]): Promise<(number | string)[]> {
  return page.evaluate(async (list) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- типов WebGPU в проекте нет
    const gpu = (navigator as any).gpu;
    const adapter = await gpu?.requestAdapter();
    if (!adapter) return list.map(() => 'нет WebGPU');
    const device = await adapter.requestDevice();
    const out: (number | string)[] = [];
    for (const fields of list) {
      const code = `struct S { ${fields.map((f) => `${f.name}: ${f.type},`).join(' ')} }
@group(0) @binding(0) var<uniform> u: S;
@vertex fn vs() -> @builtin(position) vec4f { _ = u; return vec4f(0.0); }
@fragment fn fs() -> @location(0) vec4f { return vec4f(1.0); }`;
      device.pushErrorScope('validation');
      const module = device.createShaderModule({ code });
      const pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] },
      });
      const err = await device.popErrorScope();
      if (err) {
        out.push('шейдер: ' + err.message);
        continue;
      }
      const layout = pipeline.getBindGroupLayout(0);
      let found: number | string = 'не принят до 512';
      for (let n = 4; n <= 512; n += 4) {
        const buffer = device.createBuffer({ size: n, usage: 0x40 /* GPUBufferUsage.UNIFORM */ });
        device.pushErrorScope('validation');
        device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer } }] });
        const e = await device.popErrorScope();
        buffer.destroy();
        if (!e) {
          found = n;
          break;
        }
      }
      out.push(found);
    }
    device.destroy();
    return out;
  }, structs);
}

let seed = 11;
const rnd = (k: number) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * k);

describe('uniformlayout: размер совпадает с WebGPU в Chrome', () => {
  it('таблица урока и sceneBug', async () => {
    const structs = [...LESSON_TABLE.map((p) => p.fields), SCENE_BUG];
    expect(await measure(structs)).toEqual(structs.map((s) => layoutStruct(s).size));
  }, 60000);

  it('30 случайных структур из 1–5 полей', async () => {
    const structs: Field[][] = Array.from({ length: 30 }, () =>
      Array.from({ length: 1 + rnd(5) }, (_, i) => ({ name: 'abcde'[i], type: TYPE_NAMES[rnd(TYPE_NAMES.length)] })),
    );
    expect(await measure(structs)).toEqual(structs.map((s) => layoutStruct(s).size));
  }, 60000);
});

describe('uniformlayout: числа из урока', () => {
  for (const p of [...LESSON_TABLE, ...PRESETS])
    it(p.label, () => {
      const l = layoutStruct(p.fields);
      expect(l.fields.map((f) => f.offset)).toEqual(p.offsets);
      expect(l.size).toBe(p.size);
    });

  it('sceneBug: шейдер ждёт 48 байт, вплотную — 40; шейдер читает lightPos = (5, 6, 7)', () => {
    const want = layoutStruct(SCENE_BUG);
    const tight = layoutTight(SCENE_BUG);
    expect([want.size, tight.size]).toEqual([48, 40]);
    const values = demoValues(SCENE_BUG);
    expect(Array.from(pack(want, values))).toEqual([1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 10]);
    const read = readAs(want, pack(tight, values));
    expect(read[1]).toEqual([[5, 6, 7]]);
    expect(read[3]).toEqual([[null]]);                   // time на 44 — за концом 40-байтного буфера
  });

  it('ячейки mat3x3f: в каждом столбце 4-я пустая', () => {
    const c = cells(layoutStruct([{ name: 'm', type: 'mat3x3f' }]));
    expect(c.map((x) => (x.innerPad ? '_' : x.label)).join(' ')).toBe('0x 0y 0z _ 1x 1y 1z _ 2x 2y 2z _');
  });
});
