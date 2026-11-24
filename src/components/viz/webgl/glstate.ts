// Модель маленькой части машины состояний WebGL для GlStateViz (урок 39/01): clearColor, clear, enable/disable
// SCISSOR_TEST, scissor, viewport. Буфер кадра — W×H пикселей, строка 0 — НИЖНЯЯ (как в WebGL).
// Сверена с настоящим WebGL2 в Chrome: glstate.test.ts выполняет те же вызовы и сравнивает каждый пиксель.

export type Rect = [number, number, number, number];
export type RGBA = [number, number, number, number];

export type GlStateCall =
  | { op: 'clearColor'; color: RGBA }
  | { op: 'clear' }
  | { op: 'enable' | 'disable'; cap: 'SCISSOR_TEST' }
  | { op: 'scissor'; rect: Rect }
  | { op: 'viewport'; rect: Rect }
  /** Граница кадра: браузер показал картинку; дальше — следующий колбэк requestAnimationFrame. */
  | { op: 'frame' };

export interface GlStateSnapshot {
  clearColor: RGBA;
  scissorTest: boolean;
  scissor: Rect;
  viewport: Rect;
  /** Байты RGBA, W·H·4, строки снизу вверх. */
  pixels: Uint8Array;
  /** Что изменил последний вызов: имя поля состояния или 'pixels'. */
  changed: 'clearColor' | 'scissorTest' | 'scissor' | 'viewport' | 'pixels' | 'frame' | null;
  /** Сколько пикселей перекрасил последний clear. */
  painted: number;
}

// Цвет очистки хранится во float32: 0.9 → 0.89999998 → 229.49999… → 229 (а не 230, как дало бы double)
const toByte = (c: number) => Math.round(Math.fround(Math.min(1, Math.max(0, c))) * 255);

/** Начальное состояние нового контекста: всё прозрачно-чёрное, ножницы выключены, scissor и viewport — весь холст. */
export function initialState(w: number, h: number): GlStateSnapshot {
  return {
    clearColor: [0, 0, 0, 0],
    scissorTest: false,
    scissor: [0, 0, w, h],
    viewport: [0, 0, w, h],
    pixels: new Uint8Array(w * h * 4),
    changed: null,
    painted: 0,
  };
}

/** Один вызов: новое состояние (старое не меняется). */
export function step(s: GlStateSnapshot, call: GlStateCall, w: number, h: number): GlStateSnapshot {
  const next: GlStateSnapshot = { ...s, changed: null, painted: 0 };
  switch (call.op) {
    case 'clearColor':
      next.clearColor = call.color.slice() as RGBA;
      next.changed = 'clearColor';
      break;
    case 'enable':
    case 'disable':
      next.scissorTest = call.op === 'enable';
      next.changed = 'scissorTest';
      break;
    case 'scissor':
      next.scissor = call.rect.slice() as Rect;
      next.changed = 'scissor';
      break;
    case 'viewport':
      next.viewport = call.rect.slice() as Rect;
      next.changed = 'viewport';
      break;
    case 'frame':
      next.changed = 'frame';
      break;
    case 'clear': {
      // clear не смотрит на viewport — только на ножницы
      const [x0, y0, x1, y1] = s.scissorTest
        ? [s.scissor[0], s.scissor[1], s.scissor[0] + s.scissor[2], s.scissor[1] + s.scissor[3]]
        : [0, 0, w, h];
      const px = s.pixels.slice();
      const bytes = s.clearColor.map(toByte);
      let painted = 0;
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++)
        for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
          px.set(bytes, (y * w + x) * 4);
          painted++;
        }
      next.pixels = px;
      next.changed = 'pixels';
      next.painted = painted;
      break;
    }
  }
  return next;
}

/** Все состояния: [начальное, после 1-го вызова, …]. */
export function simulate(calls: GlStateCall[], w: number, h: number): GlStateSnapshot[] {
  const out = [initialState(w, h)];
  for (const c of calls) out.push(step(out[out.length - 1], c, w, h));
  return out;
}

const num = (n: number) => String(Math.round(n * 100) / 100);

/** Вызов как строка кода JavaScript. */
export function callToCode(c: GlStateCall): string {
  switch (c.op) {
    case 'clearColor':
      return `gl.clearColor(${c.color.map(num).join(', ')});`;
    case 'clear':
      return 'gl.clear(gl.COLOR_BUFFER_BIT);';
    case 'enable':
    case 'disable':
      return `gl.${c.op}(gl.${c.cap});`;
    case 'scissor':
    case 'viewport':
      return `gl.${c.op}(${c.rect.join(', ')});`;
    case 'frame':
      return '// — кадр показан, следующий кадр —';
  }
}

export interface GlStateScenario {
  id: string;
  label: string;
  /** Пояснения к шагам: номер вызова (0 — до первого) → текст. */
  notes: Record<number, string>;
  calls: GlStateCall[];
}

export const VIZ_W = 16;
export const VIZ_H = 10;

const BG: RGBA = [0.16, 0.22, 0.38, 1];
const ORANGE: RGBA = [0.95, 0.55, 0.15, 1];
const BLUE: RGBA = [0.2, 0.45, 0.9, 1];
const GREEN: RGBA = [0.3, 0.75, 0.4, 1];

export const SCENARIOS: GlStateScenario[] = [
  {
    id: 'order',
    label: 'Установщик и действие',
    calls: [
      { op: 'clearColor', color: ORANGE },
      { op: 'clear' },
      { op: 'clearColor', color: BLUE },
    ],
    notes: {
      0: 'Новый контекст: буфер кадра прозрачно-чёрный (0, 0, 0, 0), цвет очистки тоже (0, 0, 0, 0). Шагай вперёд и смотри, что меняется — таблица состояния или пиксели.',
      1: 'clearColor ничего не рисует. Он только записывает число в состояние контекста — строка «clearColor» подсвечена, пиксели те же.',
      2: 'clear — действие: «залей буфер текущим цветом очистки». Какой цвет текущий? Тот, что записан в состоянии, — оранжевый. Все 160 пикселей перекрашены.',
      3: 'Новый clearColor снова меняет только состояние: экран остаётся оранжевым. Синий появится только при следующем clear — может быть, через много строк кода или в следующем кадре.',
    },
  },
  {
    id: 'scissor',
    label: 'Ножницы',
    calls: [
      { op: 'clearColor', color: BG },
      { op: 'clear' },
      { op: 'enable', cap: 'SCISSOR_TEST' },
      { op: 'scissor', rect: [2, 2, 6, 4] },
      { op: 'clearColor', color: ORANGE },
      { op: 'clear' },
      { op: 'scissor', rect: [9, 5, 5, 3] },
      { op: 'clearColor', color: GREEN },
      { op: 'clear' },
      { op: 'disable', cap: 'SCISSOR_TEST' },
    ],
    notes: {
      2: 'Фон залит целиком: ножницы пока выключены.',
      3: 'enable(SCISSOR_TEST) — включили тест ножниц. Прямоугольник ножниц по умолчанию — весь холст, поэтому пока ничего не изменилось бы.',
      4: 'scissor(2, 2, 6, 4): x = 2, y = 2 — левый НИЖНИЙ угол прямоугольника (ось y в WebGL идёт вверх), ширина 6, высота 4. Пунктир на картинке.',
      6: 'clear покрасил только пиксели внутри ножниц: 6 · 4 = 24 пикселя. Остальные не тронуты.',
      9: 'Второй прямоугольник: 5 · 3 = 15 пикселей. Каждый clear работает с тем состоянием, которое действует в момент вызова.',
      10: 'disable(SCISSOR_TEST) — вернули как было. Хорошая привычка: включил что-то для своего куска кода — выключи после, иначе следующий код получит сюрприз (см. «Забытые ножницы»).',
    },
  },
  {
    id: 'viewport',
    label: 'viewport ≠ ножницы',
    calls: [
      { op: 'clearColor', color: BG },
      { op: 'clear' },
      { op: 'viewport', rect: [0, 0, 8, 5] },
      { op: 'clearColor', color: BLUE },
      { op: 'clear' },
    ],
    notes: {
      3: 'viewport(0, 0, 8, 5) — левая нижняя четверть (точечная рамка). viewport говорит, куда растягивать треугольники из clip space (−1…1) при рисовании.',
      5: 'А clear залил ВЕСЬ буфер: viewport на очистку не влияет — это частая ловушка. Ограничить clear может только тест ножниц.',
    },
  },
  {
    id: 'leak',
    label: 'Забытые ножницы',
    calls: [
      { op: 'clearColor', color: BG },
      { op: 'clear' },
      { op: 'enable', cap: 'SCISSOR_TEST' },
      { op: 'scissor', rect: [10, 1, 4, 3] },
      { op: 'clearColor', color: ORANGE },
      { op: 'clear' },
      { op: 'frame' },
      { op: 'clearColor', color: BLUE },
      { op: 'clear' },
    ],
    notes: {
      6: 'Кадр 1: фон и оранжевая «кнопка» ножницами. Ножницы НЕ выключили.',
      7: 'Состояние контекста живёт между кадрами: всё, что было включено, остаётся включённым, пока его не выключат.',
      9: 'Кадр 2 хочет залить фон синим, но ножницы всё ещё включены: перекрашено 4 · 3 = 12 пикселей. Остальное — прошлый кадр (здесь как при preserveDrawingBuffer: true; по умолчанию там была бы прозрачная пустота). Так выглядит «мусор на экране» из-за утёкшего состояния.',
    },
  },
];

/** Код сценария целиком — для сверки с настоящим WebGL. */
export function scenarioCode(s: GlStateScenario): string {
  return s.calls
    .filter((c) => c.op !== 'frame')
    .map(callToCode)
    .join('\n');
}
