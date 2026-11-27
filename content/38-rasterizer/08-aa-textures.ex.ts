import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo и песочниц: свой кадр { width, height, data } → настоящий холст.
const SHOW = `
function showFrame(frame) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
function darkFrame(W, H) {
  const f = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) f.data.set([16, 19, 26, 255], i * 4);
  return f;
}
`;

// Точка внутри треугольника: все три функции рёбер одного знака (38/03). Здесь точки — любые, не только центры.
const INSIDE = `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
function insideTriangle(a, b, c, p) {
  const e0 = edge(a, b, p), e1 = edge(b, c, p), e2 = edge(c, a, p);
  return (e0 >= 0 && e1 >= 0 && e2 >= 0) || (e0 <= 0 && e1 <= 0 && e2 <= 0);
}
`;

// Билинейная выборка с зажимом к краю — готовой там, где ученик её уже написал.
const BILINEAR = `
// texel(tex, i, j) — цвет текселя; номера за краем прижимаются к крайним («clamp to edge»)
function texel(tex, i, j) {
  const x = Math.min(tex.width - 1, Math.max(0, i));
  const y = Math.min(tex.height - 1, Math.max(0, j));
  const k = (y * tex.width + x) * 4;
  return [tex.data[k], tex.data[k + 1], tex.data[k + 2], tex.data[k + 3]];
}
function mix(a, b, t) {
  return a.map((value, k) => value + (b[k] - value) * t);
}
// bilinear(tex, u, v) → [r, g, b, a], дробные числа
function bilinear(tex, u, v) {
  const x = u * tex.width - 0.5, y = v * tex.height - 0.5;
  const i = Math.floor(x), j = Math.floor(y);
  const top = mix(texel(tex, i, j), texel(tex, i + 1, j), x - i);
  const bottom = mix(texel(tex, i, j + 1), texel(tex, i + 1, j + 1), x - i);
  return mix(top, bottom, y - j);
}
`;

// Перевод между байтом sRGB (то, что лежит в картинке) и количеством света 0…1.
const SRGB = `
// srgbToLinear(byte) → количество света от 0 до 1
function srgbToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
// linearToSrgb(light) → байт 0…255 (дробный: округли сам)
function linearToSrgb(light) {
  const c = light <= 0.0031308 ? light * 12.92 : 1.055 * Math.pow(light, 1 / 2.4) - 0.055;
  return c * 255;
}
`;

// ---------- Песочницы ----------

export const ssaaDemo = playground({
  id: 'rs-ssaa-demo',
  title: 'Суперсэмплинг: 1, 4 и 16 выборок на пиксель',
  env: 'game',
  size: [96, 32],
  pixelated: true,
  code: INSIDE + `
// Один и тот же узкий треугольник медленно крутится. Слева — одна выборка в центре пикселя,
// посередине — сетка 2 × 2, справа — 4 × 4. Следи за краем и за тонким носом.
// Зажми мышь — вращение остановится. Попробуй: 8 вместо 4.
const COUNTS = [1, 2, 4];
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
let angle = 0.3, last = 0, shown = false;

function frameLoop(now) {
  if (!mouse.down) angle += (now - last) * 0.00012;
  last = now;
  const calls = [];
  COUNTS.forEach((n, panel) => {
    const point = (r, a) => [16 + r * Math.cos(angle + a), 16 + r * Math.sin(angle + a)];
    const a = point(15, 0), b = point(9, 2.7), c = point(9, 3.6);
    let count = 0;
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        let hit = 0;
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++) {
            count++; // здесь выполнился бы фрагментный шейдер
            if (insideTriangle(a, b, c, [x + (i + 0.5) / n, y + (j + 0.5) / n])) hit++;
          }
        const k = hit / (n * n);
        frame.data.set([16 + k * 224, 19 + k * 180, 26 + k * 60, 255], (y * width + x + panel * 32) * 4);
      }
    calls.push(count);
  });
  for (let y = 0; y < height; y++)
    for (const x of [32, 64]) frame.data.set([200, 80, 80, 255], (y * width + x) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  if (!shown) { shown = true; console.log('выборок за кадр в трёх панелях:', calls.join(', ')); }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const msaaDemo = playground({
  id: 'rs-msaa-vs-ssaa-demo',
  title: 'SSAA и MSAA: край одинаков, внутри — нет',
  env: 'game',
  size: [96, 48],
  pixelated: true,
  code: INSIDE + `
// Треугольник с мелкими полосами (шире пикселя они не становятся). Слева SSAA: «шейдер» в каждой из 16 точек.
// Справа MSAA: покрытие в 16 точках, а «шейдер» — один раз на пиксель, в его центре.
// Края одинаково гладкие, а полосы внутри справа рябят крупными ложными узорами.
// Попробуй: STRIPE = 6 — широкие полосы выглядят почти одинаково.
const STRIPE = 1.3; // период полос в пикселях
const N = 4;        // сетка выборок N × N
const BG = [16, 19, 26];
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
let shown = false;

function shade(px, py, shift) {
  const k = (px + 0.35 * py + shift) / STRIPE;
  return k - Math.floor(k) < 0.5 ? [240, 200, 90] : [60, 66, 90];
}

function frameLoop(now) {
  const shift = now * 0.0006;
  const calls = [0, 0];
  [0, 1].forEach((panel) => {
    const a = [3, 5], b = [46, 14], c = [12, 45];
    for (let y = 0; y < height; y++)
      for (let x = 0; x < 48; x++) {
        const sum = [0, 0, 0];
        let color = null; // для MSAA: один цвет на весь пиксель
        for (let j = 0; j < N; j++)
          for (let i = 0; i < N; i++) {
            const p = [x + (i + 0.5) / N, y + (j + 0.5) / N];
            let s = BG;
            if (insideTriangle(a, b, c, p)) {
              if (panel === 0) { s = shade(p[0], p[1], shift); calls[0]++; }
              else {
                if (!color) { color = shade(x + 0.5, y + 0.5, shift); calls[1]++; }
                s = color;
              }
            }
            for (let k = 0; k < 3; k++) sum[k] += s[k] / (N * N);
          }
        frame.data.set([sum[0], sum[1], sum[2], 255], (y * width + x + panel * 48) * 4);
      }
  });
  for (let y = 0; y < height; y++) frame.data.set([200, 80, 80, 255], (y * width + 48) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  if (!shown) { shown = true; console.log('вызовов «шейдера»: SSAA', calls[0], '· MSAA', calls[1]); }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const taaDemo = playground({
  id: 'rs-taa-demo',
  title: 'TAA: дрожание камеры и накопление истории',
  env: 'game',
  size: [64, 32],
  pixelated: true,
  code: INSIDE + `
// Слева — один кадр: одна выборка на пиксель, но каждый кадр в новой точке пикселя (последовательность Халтона).
// Справа — история: 10 % нового кадра + 90 % накопленного. Три секунды треугольник стоит, потом три секунды едет.
// Пока стоит, край справа гладкий. Поехал — за ним тянется шлейф: это старые кадры.
// Зажми мышь и веди по горизонтали: доля нового кадра от 0.02 до 1.
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
const history = new Float32Array(32 * 32);
let n = 0, moved = 0, last = 0, shown = '';

function halton(index, base) {
  let fraction = 1, result = 0;
  while (index > 0) {
    fraction /= base;
    result += fraction * (index % base);
    index = Math.floor(index / base);
  }
  return result;
}

function frameLoop(now) {
  const alpha = mouse.down ? 0.02 + (mouse.x / width) * 0.98 : 0.1;
  const moving = now % 6000 > 3000;
  if (moving) moved += (now - last) * 0.006;
  last = now;
  n = (n % 8) + 1; // 8 точек по кругу
  const jx = halton(n, 2), jy = halton(n, 3);
  const dx = (moved % 24) - 6;
  const a = [9 + dx, 3], b = [27 + dx, 15], c = [7 + dx, 29];
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const current = insideTriangle(a, b, c, [x + jx, y + jy]) ? 1 : 0;
      const i = y * 32 + x;
      history[i] = history[i] * (1 - alpha) + current * alpha;
      [current, history[i]].forEach((k, panel) =>
        frame.data.set([16 + k * 224, 19 + k * 180, 26 + k * 60, 255], (y * width + x + panel * 32) * 4));
    }
  for (let y = 0; y < height; y++) frame.data.set([200, 80, 80, 255], (y * width + 32) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  const note = (moving ? 'едет' : 'стоит') + ', доля нового кадра ' + alpha.toFixed(2);
  if (note !== shown) { shown = note; console.log(note); }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const filterDemo = playground({
  id: 'rs-filter-demo',
  title: 'Увеличение: ближайший тексель и билинейная смесь',
  env: 'game',
  size: [96, 48],
  pixelated: true,
  code: BILINEAR + `
// Текстура 4 × 4 растянута на 48 × 48 пикселей и медленно ездит. Слева — ближайший тексель, справа — билинейно.
// Попробуй: убрать «- 0.5» в bilinear — картинка справа съедет на полтекселя относительно левой.
const R = [240, 90, 80, 255], Y = [250, 200, 80, 255], B = [60, 90, 200, 255], W = [235, 235, 235, 255];
const rows = [[R, R, Y, B], [R, W, B, B], [Y, B, W, R], [B, B, R, R]];
const tex = { width: 4, height: 4, data: new Uint8ClampedArray(rows.flat(2)) };
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };

function frameLoop(now) {
  const shift = 0.08 * Math.sin(now / 900);
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const u = (x + 0.5) / 48 + shift, v = (y + 0.5) / 48;
      const nearest = texel(tex, Math.floor(u * tex.width), Math.floor(v * tex.height));
      frame.data.set(nearest, (y * width + x) * 4);
      frame.data.set(bilinear(tex, u, v), (y * width + x + 48) * 4);
    }
  for (let y = 0; y < height; y++) frame.data.set([16, 19, 26, 255], (y * width + 48) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const mipDemo = playground({
  id: 'rs-mip-demo',
  title: 'Шахматный пол: без mip-уровней, с уровнями и трилинейно',
  env: 'game',
  size: [192, 64],
  pixelated: true,
  code: BILINEAR + `
// Три одинаковых пола, камера едет вперёд. Слева — билинейно по уровню 0: вдали рябь и ложные узоры.
// Посередине — ближайший mip-уровень: спокойно, но видны границы уровней. Справа — смесь двух уровней.
// Зажми мышь — движение остановится. Попробуй: BIAS = -1 (резче и рябит) или BIAS = 1 (мылит).
const BIAS = 0;

// Уровень 0: шахматка 64 × 64 с клеткой 8 текселей; дальше — средние блоков 2 × 2.
const base = { width: 64, height: 64, data: new Uint8ClampedArray(64 * 64 * 4) };
for (let y = 0; y < 64; y++)
  for (let x = 0; x < 64; x++)
    base.data.set(((x >> 3) + (y >> 3)) % 2 ? [40, 44, 60, 255] : [230, 205, 120, 255], (y * 64 + x) * 4);
const mips = [base];
while (mips[mips.length - 1].width > 1) {
  const prev = mips[mips.length - 1], size = prev.width / 2;
  const next = { width: size, height: size, data: new Uint8ClampedArray(size * size * 4) };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const four = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => texel(prev, 2 * x + i, 2 * y + j));
      next.data.set([0, 1, 2, 3].map((k) => (four[0][k] + four[1][k] + four[2][k] + four[3][k]) / 4), (y * size + x) * 4);
    }
  mips.push(next);
}

const wrap = (t) => t - Math.floor(t); // повтор текстуры
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
let travel = 0, last = 0;

// Какая точка пола видна в точке экрана: чем ближе к горизонту (y = 6), тем дальше.
function floorUv(x, y) {
  const depth = 36 / (y - 6);
  return [((x - 32) * depth) / 64, depth / 2 + travel];
}

function frameLoop(now) {
  if (!mouse.down) travel += (now - last) * 0.00025;
  last = now;
  for (let i = 0; i < width * height; i++) frame.data.set([16, 19, 26, 255], i * 4);
  for (let y = 8; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const uv = floorUv(x + 0.5, y + 0.5), right = floorUv(x + 1.5, y + 0.5), down = floorUv(x + 0.5, y + 1.5);
      const rho = Math.max(
        Math.hypot((right[0] - uv[0]) * 64, (right[1] - uv[1]) * 64),
        Math.hypot((down[0] - uv[0]) * 64, (down[1] - uv[1]) * 64),
      );
      const lambda = Math.min(mips.length - 1, Math.max(0, Math.log2(rho) + BIAS));
      // u повторяется: прижимаем в [0, 1) (у самого шва билинейная выборка берёт крайний тексель)
      const u = wrap(uv[0]), v = wrap(uv[1]);
      const lo = Math.floor(lambda), hi = Math.min(mips.length - 1, lo + 1);
      const colors = [
        bilinear(mips[0], u, v),
        bilinear(mips[Math.round(lambda)], u, v),
        mix(bilinear(mips[lo], u, v), bilinear(mips[hi], u, v), lambda - lo),
      ];
      colors.forEach((c, panel) => frame.data.set(c, (y * width + x + panel * 64) * 4));
    }
  for (let y = 0; y < height; y++)
    for (const x of [64, 128]) frame.data.set([200, 80, 80, 255], (y * width + x) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

// ---------- Задачи ----------

const T_FRAME = `
const tPx = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
const tTex = (width, height, colors) => ({ width, height, data: new Uint8ClampedArray(colors.flat()) });
const tClose = (got, want) => {
  expect(got.length).toBe(want.length);
  want.forEach((value, k) => expect(got[k]).toBeCloseTo(value, 6));
};
`;

const SSAA_HEAD = `
// supersample(width, height, n, shade) → кадр { width, height, data: Uint8ClampedArray } (RGBA)
//   shade(x, y) → [r, g, b, a] — цвет в точке с дробными координатами (в пикселях кадра, ось y вниз):
//   пиксель (0, 0) занимает квадрат от (0, 0) до (1, 1).
//   n — сторона сетки выборок: в каждом пикселе n × n точек, в серединах n × n равных клеток.
//   Цвет пикселя — среднее выборок по каждому каналу (и альфа тоже), округлённое Math.round.
`;

export const supersampleTask = exercise({
  id: 'rs-supersample',
  title: 'Суперсэмплинг: n × n выборок на пиксель',
  level: 'M',
  env: 'game',
  size: [48, 24],
  pixelated: true,
  starter: SSAA_HEAD + `
function supersample(width, height, n, shade) {
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  return frame;
}
`,
  solution: SSAA_HEAD + `
function supersample(width, height, n, shade) {
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const color = shade(x + (i + 0.5) / n, y + (j + 0.5) / n);
          for (let k = 0; k < 4; k++) sum[k] += color[k];
        }
      frame.data.set(sum.map((s) => Math.round(s / (n * n))), (y * width + x) * 4);
    }
  return frame;
}
`,
  demo: SHOW + INSIDE + `
{
  // слева одна выборка на пиксель, справа 4 × 4
  const screen = darkFrame(width, height);
  const shade = (x, y) => insideTriangle([2, 3], [22, 8], [6, 22], [x, y]) ? [240, 200, 90, 255] : [16, 19, 26, 255];
  [1, 4].forEach((n, panel) => {
    const part = supersample(24, 24, n, shade);
    if (part.data.every((v) => v === 0)) return;
    for (let y = 0; y < 24; y++)
      screen.data.set(part.data.subarray(y * 96, y * 96 + 96), (y * width + panel * 24) * 4);
  });
  showFrame(screen);
}
`,
  tests: T_FRAME + `
const tWhiteFrom = (limit) => (x, y) => (x >= limit ? [255, 255, 255, 255] : [0, 0, 0, 255]);
it('n = 1: одна выборка точно в центре каждого пикселя', () => {
  const seen = [];
  supersample(3, 2, 1, (x, y) => { seen.push(x + ';' + y); return [0, 0, 0, 255]; });
  expect(seen.sort()).toEqual(['0.5;0.5', '0.5;1.5', '1.5;0.5', '1.5;1.5', '2.5;0.5', '2.5;1.5']);
});
it('n = 2: четыре точки в серединах четвертинок пикселя', () => {
  const seen = [];
  supersample(1, 1, 2, (x, y) => { seen.push(x + ';' + y); return [0, 0, 0, 255]; });
  expect(seen.sort()).toEqual(['0.25;0.25', '0.25;0.75', '0.75;0.25', '0.75;0.75']);
});
it('shade вызывается width · height · n · n раз', () => {
  let calls = 0;
  supersample(5, 3, 3, () => { calls++; return [0, 0, 0, 255]; });
  expect(calls).toBe(135);
});
it('вертикальный край на x = 2,3: три выборки из четырёх по x → 191', () => {
  const f = supersample(4, 2, 4, tWhiteFrom(2.3));
  expect(tPx(f, 1, 0)).toEqual([0, 0, 0, 255]);
  expect(tPx(f, 2, 0)).toEqual([191, 191, 191, 255]);
  expect(tPx(f, 2, 1)).toEqual([191, 191, 191, 255]);
  expect(tPx(f, 3, 1)).toEqual([255, 255, 255, 255]);
});
it('горизонтальный край: половина выборок по y', () => {
  const f = supersample(2, 2, 4, (x, y) => (y < 1.5 ? [200, 100, 40, 255] : [0, 0, 0, 255]));
  expect(tPx(f, 0, 0)).toEqual([200, 100, 40, 255]);
  expect(tPx(f, 1, 1)).toEqual([100, 50, 20, 255]);
});
it('альфа тоже усредняется', () => {
  const f = supersample(1, 1, 2, (x) => (x < 0.5 ? [10, 20, 30, 255] : [10, 20, 30, 0]));
  expect(tPx(f, 0, 0)).toEqual([10, 20, 30, 128]);
});
it('округление к ближайшему: 255 / 9 → 28, а 170 / 9 → 19', () => {
  const f = supersample(1, 1, 3, (x, y) => (x < 0.3 && y < 0.3 ? [255, 170, 0, 255] : [0, 0, 0, 255]));
  expect(tPx(f, 0, 0)).toEqual([28, 19, 0, 255]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два цикла по пикселям, два по выборкам', text: 'Внешняя пара обходит пиксели, внутренняя — `n × n` точек внутри одного пикселя.', code: `for (let j = 0; j < n; j++)\n  for (let i = 0; i < n; i++) { /* выборка */ }` },
      { title: 'Где стоит выборка', text: 'Пиксель делится на `n × n` клеток шириной `1 / n`, точка — в середине клетки: `(i + 0.5) / n`. При `n = 1` получается `0.5` — обычный центр пикселя; при `n = 2` — `0.25` и `0.75`.', code: `const color = shade(x + (i + 0.5) / n, y + (j + 0.5) / n);` },
      { title: 'Копить в обычном массиве', text: 'Складываем в массив чисел, а не в `data`: там байты, и сумма сразу обрежется на 255.', code: `for (let k = 0; k < 4; k++) sum[k] += color[k];` },
      { title: 'Разделить и записать', text: 'Все выборки равноправны, поэтому делим на их число. Это **resolve** — «сведение» выборок в один цвет.', code: `frame.data.set(sum.map((s) => Math.round(s / (n * n))), (y * width + x) * 4);` },
    ],
    mistakes: [
      'Ставить выборки в `i / n` без `+ 0.5`: они сдвинуты к левому верхнему углу, и все края «уезжают».',
      'Складывать цвета прямо в `Uint8ClampedArray`: сумма упирается в 255, а дроби округляются на каждом шаге.',
      'Делить на `n` вместо `n * n`: картинка становится в `n` раз ярче и обрезается.',
    ],
  },
  hints: ['Точка выборки: `x + (i + 0.5) / n`.', 'Накапливай четыре суммы в массиве, делить на `n * n` один раз в конце пикселя.'],
});

const BILINEAR_HEAD = `
// bilinear(texture, u, v) → [r, g, b, a] — дробные числа, без округления
//   texture — { width, height, data } (RGBA, строка 0 — при v = 0, то есть сверху).
//   u и v идут от 0 до 1 по всей текстуре. Центр текселя (i, j) — u = (i + 0.5) / width,
//   v = (j + 0.5) / height. Берутся четыре текселя, центры которых окружают точку, и смешиваются
//   по расстоянию. Если нужного соседа нет (край) — вместо него крайний тексель («clamp to edge»).
//   Точка может лежать и за пределами 0…1.
`;

export const bilinearTask = exercise({
  id: 'rs-bilinear',
  title: 'Билинейная выборка из текстуры',
  level: 'M',
  env: 'game',
  size: [48, 24],
  pixelated: true,
  starter: BILINEAR_HEAD + `
function bilinear(texture, u, v) {
  return [0, 0, 0, 0];
}
`,
  solution: BILINEAR_HEAD + `
function bilinear(texture, u, v) {
  const { width, height, data } = texture;
  const clamp = (i, size) => Math.min(size - 1, Math.max(0, i));
  const x = u * width - 0.5;
  const y = v * height - 0.5;
  const i = Math.floor(x), j = Math.floor(y);
  const tx = x - i, ty = y - j;
  const at = (a, b, k) => data[(clamp(b, height) * width + clamp(a, width)) * 4 + k];
  return [0, 1, 2, 3].map((k) => {
    const top = at(i, j, k) * (1 - tx) + at(i + 1, j, k) * tx;
    const bottom = at(i, j + 1, k) * (1 - tx) + at(i + 1, j + 1, k) * tx;
    return top * (1 - ty) + bottom * ty;
  });
}
`,
  demo: SHOW + `
{
  // текстура 3 × 3, растянутая на два квадрата: билинейно
  const colors = [[240, 90, 80], [250, 200, 80], [60, 90, 200], [235, 235, 235], [60, 90, 200], [240, 90, 80], [60, 180, 120], [235, 235, 235], [250, 200, 80]];
  const tex = { width: 3, height: 3, data: new Uint8ClampedArray(colors.flatMap((c) => [...c, 255])) };
  const screen = darkFrame(width, height);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 48; x++) {
      const c = bilinear(tex, (x + 0.5) / 48, (y + 0.5) / 24);
      if (c[3] > 0) screen.data.set(c, (y * width + x) * 4);
    }
  showFrame(screen);
}
`,
  tests: T_FRAME + `
// сверху красный и зелёный, снизу синий и жёлтый
const tQuad = () => tTex(2, 2, [[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255]]);
it('в центре текселя — ровно его цвет', () => {
  tClose(bilinear(tQuad(), 0.25, 0.25), [255, 0, 0, 255]);
  tClose(bilinear(tQuad(), 0.75, 0.25), [0, 255, 0, 255]);
  tClose(bilinear(tQuad(), 0.25, 0.75), [0, 0, 255, 255]);
  tClose(bilinear(tQuad(), 0.75, 0.75), [255, 255, 0, 255]);
});
it('середина текстуры — по четверти от каждого из четырёх', () => {
  tClose(bilinear(tQuad(), 0.5, 0.5), [127.5, 127.5, 63.75, 255]);
});
it('u = 0,375: три четверти красного и четверть зелёного', () => {
  tClose(bilinear(tQuad(), 0.375, 0.25), [191.25, 63.75, 0, 255]);
});
it('по вертикали: v = 0,375 — три четверти верхнего и четверть нижнего', () => {
  tClose(bilinear(tQuad(), 0.25, 0.375), [191.25, 0, 63.75, 255]);
});
it('у краёв крайний тексель, а не пустота и не другой край', () => {
  tClose(bilinear(tQuad(), 0, 0), [255, 0, 0, 255]);
  tClose(bilinear(tQuad(), 1, 0), [0, 255, 0, 255]);
  tClose(bilinear(tQuad(), 0, 1), [0, 0, 255, 255]);
  tClose(bilinear(tQuad(), 1, 1), [255, 255, 0, 255]);
});
it('далеко за краем — тоже крайний тексель', () => {
  tClose(bilinear(tQuad(), -2, 0.25), [255, 0, 0, 255]);
  tClose(bilinear(tQuad(), 3, 0.75), [255, 255, 0, 255]);
  tClose(bilinear(tQuad(), 0.25, 5), [0, 0, 255, 255]);
});
it('неквадратная текстура 4 × 1: u умножается на ширину, v — на высоту', () => {
  const row = tTex(4, 1, [[0, 0, 0, 0], [40, 0, 0, 40], [80, 0, 0, 80], [200, 0, 0, 200]]);
  tClose(bilinear(row, 0.625, 0.5), [80, 0, 0, 80]);
  tClose(bilinear(row, 0.75, 0.9), [140, 0, 0, 140]);
});
it('неквадратная текстура 1 × 4', () => {
  const column = tTex(1, 4, [[0, 0, 0, 255], [40, 0, 0, 255], [80, 0, 0, 255], [200, 0, 0, 255]]);
  tClose(bilinear(column, 0.2, 0.5), [60, 0, 0, 255]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Перейти в тексели', text: '`u · width` — место в текселях, но центры стоят в половинах: 0,5, 1,5, 2,5… Вычитаем 0,5, и центры становятся целыми числами.', code: `const x = u * width - 0.5;\nconst y = v * height - 0.5;` },
      { title: 'Сосед и доля', text: 'Целая часть — номер левого (верхнего) из двух центров, остаток — насколько близко к следующему. Именно `floor`, а не отбрасывание дроби: `floor(−0.5) = −1`.', code: `const i = Math.floor(x), j = Math.floor(y);\nconst tx = x - i, ty = y - j;` },
      { title: 'Край', text: 'Прижимаем **номера** уже после того, как посчитаны доли. У края оба соседа становятся одним и тем же текселем, и смесь равна ему при любых долях.', code: `const clamp = (i, size) => Math.min(size - 1, Math.max(0, i));` },
      { title: 'Три смешивания', text: 'Две пары по горизонтали, потом результаты по вертикали. Итоговые веса четырёх текселей — произведения долей, в сумме 1.', code: `return top * (1 - ty) + bottom * ty;` },
    ],
    mistakes: [
      'Забыть `− 0.5`: картинка смещается на полтекселя, а в центре текселя получается смесь вместо его цвета.',
      'Прижимать `x` до вычисления долей к `[0, width]`: у правого края выходит несуществующий тексель.',
      'Номер ряда умножать на высоту: `j * height + i` вместо `j * width + i` — на квадратной текстуре ошибка не видна.',
    ],
  },
  hints: ['`x = u * width - 0.5`, дальше `floor` и остаток.', 'Напиши маленькую функцию «цвет текселя с прижатыми номерами» — и смешай четыре раза.'],
});

const MIPS_HEAD = `
// buildMips(texture) → массив уровней: [texture, уровень 1, уровень 2, …, уровень 1 × 1]
//   texture — { width, height, data } (RGBA); стороны — степени двойки (1, 2, 4, 8…), могут различаться.
//   Следующий уровень вдвое меньше по каждой стороне (но не меньше 1). Тексель (x, y) нового уровня —
//   среднее текселей (2x, 2y), (2x+1, 2y), (2x, 2y+1), (2x+1, 2y+1) предыдущего, по каждому каналу,
//   с Math.round. Если сторона уже равна 1, второго текселя по ней нет — берётся тот же самый.
//   Входную текстуру не менять.
`;

export const buildMipsTask = exercise({
  id: 'rs-build-mips',
  title: '🔧 Цепочка mip-уровней',
  level: 'M',
  env: 'game',
  size: [36, 16],
  pixelated: true,
  starter: MIPS_HEAD + `
function buildMips(texture) {
  return [texture];
}
`,
  solution: MIPS_HEAD + `
function downsample(prev) {
  const width = Math.max(1, prev.width >> 1);
  const height = Math.max(1, prev.height >> 1);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const x0 = 2 * x, x1 = Math.min(prev.width - 1, 2 * x + 1);
      const y0 = 2 * y, y1 = Math.min(prev.height - 1, 2 * y + 1);
      for (let k = 0; k < 4; k++) {
        const at = (i, j) => prev.data[(j * prev.width + i) * 4 + k];
        data[(y * width + x) * 4 + k] = Math.round((at(x0, y0) + at(x1, y0) + at(x0, y1) + at(x1, y1)) / 4);
      }
    }
  return { width, height, data };
}

function buildMips(texture) {
  const levels = [texture];
  let last = texture;
  while (last.width > 1 || last.height > 1) {
    last = downsample(last);
    levels.push(last);
  }
  return levels;
}
`,
  demo: SHOW + `
{
  // уровни шахматки 16 × 16 друг за другом, слева направо
  const tex = { width: 16, height: 16, data: new Uint8ClampedArray(16 * 16 * 4) };
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++)
      tex.data.set(((x >> 1) + (y >> 1)) % 2 ? [240, 90, 80, 255] : [250, 200, 80, 255], (y * 16 + x) * 4);
  const screen = darkFrame(width, height);
  let left = 0;
  for (const level of buildMips(tex)) {
    for (let y = 0; y < level.height; y++)
      for (let x = 0; x < level.width; x++)
        if (left + x < width)
          screen.data.set(level.data.subarray((y * level.width + x) * 4, (y * level.width + x) * 4 + 4), (y * width + left + x) * 4);
    left += level.width + 1;
  }
  showFrame(screen);
}
`,
  tests: T_FRAME + `
const tGray = (width, height, values) => tTex(width, height, values.map((v) => [v, v, v, 255]));
const tSizes = (levels) => levels.map((m) => m.width + 'x' + m.height);
it('8 × 8: четыре уровня до 1 × 1', () => {
  const levels = buildMips(tGray(8, 8, Array(64).fill(7)));
  expect(tSizes(levels)).toEqual(['8x8', '4x4', '2x2', '1x1']);
  for (const m of levels) expect(m.data.length).toBe(m.width * m.height * 4);
  expect(tPx(levels[3], 0, 0)).toEqual([7, 7, 7, 255]);
});
it('уровень 0 — переданная текстура, и она не изменилась', () => {
  const tex = tGray(2, 2, [0, 100, 200, 60]);
  const levels = buildMips(tex);
  expect(levels[0].width).toBe(2);
  expect(Array.from(levels[0].data)).toEqual([0, 0, 0, 255, 100, 100, 100, 255, 200, 200, 200, 255, 60, 60, 60, 255]);
});
it('тексель уровня 1 — среднее своего блока 2 × 2', () => {
  const tex = tGray(4, 4, [
     0,  20, 100, 100,
    40,  60, 100, 100,
     8,   8, 200,   0,
     8,   8,   0,   0,
  ]);
  const [, one, two] = buildMips(tex);
  expect(tPx(one, 0, 0)).toEqual([30, 30, 30, 255]);
  expect(tPx(one, 1, 0)).toEqual([100, 100, 100, 255]);
  expect(tPx(one, 0, 1)).toEqual([8, 8, 8, 255]);
  expect(tPx(one, 1, 1)).toEqual([50, 50, 50, 255]);
  expect(tPx(two, 0, 0)).toEqual([47, 47, 47, 255]);
});
it('все четыре канала считаются отдельно', () => {
  const one = buildMips(tTex(2, 2, [[200, 0, 0, 0], [0, 100, 0, 0], [0, 0, 40, 255], [0, 0, 0, 255]]))[1];
  expect(tPx(one, 0, 0)).toEqual([50, 25, 10, 128]);
});
it('прямоугольная 8 × 2: после высоты 1 уменьшается только ширина', () => {
  const levels = buildMips(tGray(8, 2, [0, 0, 40, 40, 80, 80, 120, 120, 0, 0, 40, 40, 80, 80, 120, 120]));
  expect(tSizes(levels)).toEqual(['8x2', '4x1', '2x1', '1x1']);
  expect(tPx(levels[1], 3, 0)).toEqual([120, 120, 120, 255]);
  expect(tPx(levels[2], 0, 0)).toEqual([20, 20, 20, 255]);
  expect(tPx(levels[3], 0, 0)).toEqual([60, 60, 60, 255]);
});
it('узкая 1 × 4', () => {
  const levels = buildMips(tGray(1, 4, [10, 30, 50, 70]));
  expect(tSizes(levels)).toEqual(['1x4', '1x2', '1x1']);
  expect(tPx(levels[1], 0, 1)).toEqual([60, 60, 60, 255]);
  expect(tPx(levels[2], 0, 0)).toEqual([40, 40, 40, 255]);
});
it('текстура 1 × 1 — один уровень', () => {
  expect(tSizes(buildMips(tGray(1, 1, [5])))).toEqual(['1x1']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Один шаг цепочки', text: 'Удобно отдельной функцией: из уровня получить следующий. Стороны делятся пополам, но не опускаются ниже 1.', code: `const width = Math.max(1, prev.width >> 1); // >> 1 — деление на 2 с отбрасыванием дроби` },
      { title: 'Блок 2 × 2', text: 'Тексель `(x, y)` смотрит в блок с углом `(2x, 2y)`. Правый и нижний номера прижимаем: у стороны 1 они совпадут с левым и верхним.', code: `const x1 = Math.min(prev.width - 1, 2 * x + 1);` },
      { title: 'Среднее по каждому каналу', text: 'Номер в `data` считается по ширине **предыдущего** уровня при чтении и по ширине **нового** при записи.', code: `data[(y * width + x) * 4 + k] = Math.round((a + b + c + d) / 4);` },
      { title: 'До самого конца', text: 'Повторяем, пока хотя бы одна сторона больше 1. С условием «обе больше 1» прямоугольная цепочка оборвётся раньше.', code: `while (last.width > 1 || last.height > 1) {\n  last = downsample(last);\n  levels.push(last);\n}` },
    ],
    mistakes: [
      'Условие цикла через `&&`: у текстуры 8 × 2 цепочка кончается на 4 × 1, и видеокарта назвала бы такую «неполной».',
      'Читать предыдущий уровень по ширине нового: на неквадратных и даже квадратных текстурах получается мешанина.',
      'Всегда усреднять один и тот же уровень 0 блоками 2 × 2: уровень 2 должен брать блоки уровня 1.',
    ],
  },
  hints: ['Начни с функции `downsample(prev)`, потом цикл `while`.', 'Индексы соседей: `Math.min(prev.width - 1, 2 * x + 1)` и так же по `y`.'],
});

const LEVEL_HEAD = `
// mipLevel(uv, uvRight, uvDown, width, height, levels) → дробный номер уровня (λ, «лямбда»)
//   uv — [u, v] этого пикселя, uvRight — соседа справа, uvDown — соседа снизу;
//   width, height — размеры уровня 0 в текселях; levels — сколько уровней в цепочке.
//   Шаг вправо на пиксель сдвигает выборку на (du · width, dv · height) текселей; шаг вниз — так же.
//   ρ («ро») — большая из длин этих двух сдвигов, λ = log2(ρ), прижатая к отрезку [0, levels − 1].
//
// sampleTrilinear(mips, u, v, lambda) → [r, g, b, a] без округления
//   билинейные выборки из уровней floor(lambda) и следующего, смешанные по дробной части lambda.
//   lambda уже прижата к [0, mips.length − 1]. Функция bilinear дана ниже.
`;

export const mipLevelTask = exercise({
  id: 'rs-mip-level',
  title: '🔧 Выбор уровня по производным и трилинейная выборка',
  level: 'S',
  env: 'game',
  size: [48, 32],
  pixelated: true,
  starter: LEVEL_HEAD + BILINEAR + `
function mipLevel(uv, uvRight, uvDown, width, height, levels) {
  return 0;
}

function sampleTrilinear(mips, u, v, lambda) {
  return [0, 0, 0, 0];
}
`,
  solution: LEVEL_HEAD + BILINEAR + `
function mipLevel(uv, uvRight, uvDown, width, height, levels) {
  const length = (next) => Math.hypot((next[0] - uv[0]) * width, (next[1] - uv[1]) * height);
  const rho = Math.max(length(uvRight), length(uvDown));
  return Math.min(levels - 1, Math.max(0, Math.log2(rho)));
}

function sampleTrilinear(mips, u, v, lambda) {
  const low = Math.floor(lambda);
  const high = Math.min(mips.length - 1, low + 1);
  return mix(bilinear(mips[low], u, v), bilinear(mips[high], u, v), lambda - low);
}
`,
  demo: SHOW + `
{
  // уровни раскрашены в разные цвета; к правому краю шаг по u растёт, и выбираются всё более дальние
  const colors = [[240, 90, 80], [250, 200, 80], [80, 210, 120], [90, 140, 245], [220, 220, 230]];
  const mips = colors.map((c, i) => {
    const size = 16 >> i;
    return { width: size, height: size, data: new Uint8ClampedArray(Array(size * size).fill([...c, 255]).flat()) };
  });
  const screen = darkFrame(width, height);
  const uvAt = (x, y) => [(x * x) / 150, y / 32];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const lambda = mipLevel(uvAt(x, y), uvAt(x + 1, y), uvAt(x, y + 1), 16, 16, mips.length);
      const c = sampleTrilinear(mips, 0.5, 0.5, lambda);
      if (c[3] > 0) screen.data.set(c, (y * width + x) * 4);
    }
  showFrame(screen);
}
`,
  tests: T_FRAME + `
// уровень, где за пиксель вправо выборка сдвигается на (ax, ay) текселей, вниз — на (bx, by)
const tLevel = (ax, ay, bx, by, w = 64, h = 64, levels = 7) =>
  mipLevel([0.3, 0.6], [0.3 + ax / w, 0.6 + ay / h], [0.3 + bx / w, 0.6 + by / h], w, h, levels);
const tSolid = (size, value) => ({ width: size, height: size, data: new Uint8ClampedArray(size * size * 4).fill(value) });
const tChain = () => [tSolid(4, 0), tSolid(2, 100), tSolid(1, 220)];
it('один тексель на пиксель — уровень 0, четыре — уровень 2', () => {
  expect(tLevel(1, 0, 0, 1)).toBeCloseTo(0, 6);
  expect(tLevel(4, 0, 0, 4)).toBeCloseTo(2, 6);
});
it('уровень дробный: три текселя на пиксель — log2(3)', () => {
  expect(tLevel(3, 0, 0, 3)).toBeCloseTo(Math.log2(3), 6);
});
it('берётся большее из двух направлений', () => {
  expect(tLevel(8, 0, 0, 1)).toBeCloseTo(3, 6);
  expect(tLevel(1, 0, 0, 8)).toBeCloseTo(3, 6);
});
it('повёрнутая текстура: считается длина сдвига, а не отдельная ось', () => {
  expect(tLevel(3, 4, -4, 3)).toBeCloseTo(Math.log2(5), 6);
  expect(tLevel(1, 1, 0, 0.5)).toBeCloseTo(0.5, 6);
});
it('знак производной не важен', () => {
  expect(tLevel(-4, 0, 0, -2)).toBeCloseTo(2, 6);
});
it('текстура 64 × 16: u переводится в тексели шириной, v — высотой', () => {
  expect(mipLevel([0, 0], [4 / 64, 0], [0, 2 / 16], 64, 16, 7)).toBeCloseTo(2, 6);
  expect(mipLevel([0, 0], [1 / 64, 0], [0, 8 / 16], 64, 16, 7)).toBeCloseTo(3, 6);
});
it('увеличение и неподвижные uv — уровень 0', () => {
  expect(tLevel(0.25, 0, 0, 0.25)).toBe(0);
  expect(tLevel(0, 0, 0, 0)).toBe(0);
});
it('дальше последнего уровня не уходит', () => {
  expect(tLevel(1000, 0, 0, 1000)).toBe(6);
  expect(tLevel(16, 0, 0, 16, 64, 64, 3)).toBe(2);
});
it('целая lambda — один уровень', () => {
  tClose(sampleTrilinear(tChain(), 0.5, 0.5, 0), [0, 0, 0, 0]);
  tClose(sampleTrilinear(tChain(), 0.5, 0.5, 1), [100, 100, 100, 100]);
});
it('последний уровень не выходит за цепочку', () => {
  tClose(sampleTrilinear(tChain(), 0.5, 0.5, 2), [220, 220, 220, 220]);
});
it('дробная lambda смешивает два соседних уровня', () => {
  tClose(sampleTrilinear(tChain(), 0.5, 0.5, 0.25), [25, 25, 25, 25]);
  tClose(sampleTrilinear(tChain(), 0.5, 0.5, 1.75), [190, 190, 190, 190]);
});
it('внутри уровня выборка билинейная, в одной и той же точке (u, v)', () => {
  const zero = tTex(2, 1, [[0, 0, 0, 255], [200, 0, 0, 255]]);
  const one = tTex(2, 1, [[40, 0, 0, 255], [80, 0, 0, 255]]);
  tClose(sampleTrilinear([zero, one], 0.5, 0.5, 0), [100, 0, 0, 255]);
  tClose(sampleTrilinear([zero, one], 0.625, 0.5, 0.5), [110, 0, 0, 255]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Производные — это разности соседей', text: 'Насколько изменились `u` и `v` за шаг в один пиксель: вычитаем из соседа значение здесь. Именно так считает видеокарта внутри квадрата 2 × 2.', code: `const du = next[0] - uv[0], dv = next[1] - uv[1];` },
      { title: 'В тексели и в длину', text: 'Доли текстуры переводим в тексели: `u` умножаем на ширину, `v` на высоту. Длина вектора — `Math.hypot`.', code: `const length = (next) => Math.hypot((next[0] - uv[0]) * width, (next[1] - uv[1]) * height);` },
      { title: 'Худшее направление и логарифм', text: 'Берём большее: иначе в этом направлении тексели будут пропускаться и мерцать. Каждый уровень вдвое меньше, поэтому номер — двоичный логарифм. `log2(0)` — минус бесконечность, но прижатие к 0 это чинит.', code: `return Math.min(levels - 1, Math.max(0, Math.log2(rho)));` },
      { title: 'Два уровня и смесь', text: 'Одни и те же `(u, v)` читаем из двух уровней — доли текстуры не зависят от размера. Верхний номер прижимаем, чтобы не выйти за цепочку.', code: `const low = Math.floor(lambda);\nconst high = Math.min(mips.length - 1, low + 1);` },
    ],
    mistakes: [
      'Брать `Math.max` по отдельным компонентам (`|du · width|`, `|dv · height|`): на повёрнутой текстуре уровень занижается.',
      'Забыть умножить на размеры: производные UV крошечные, и логарифм всегда отрицательный — всегда уровень 0.',
      'Пересчитывать `u` и `v` под размер уровня: UV — доли текстуры, они одинаковы на всех уровнях.',
    ],
  },
  hints: ['Сдвиг в текселях по одному направлению: `Math.hypot(du * width, dv * height)`.', 'Трилинейная выборка — это `mix` двух `bilinear` с долей `lambda - Math.floor(lambda)`.'],
});

const SRGB_HEAD = `
// downsample(level) → уровень вдвое меньше: среднее блоков 2 × 2.
//   level — { width, height, data } (RGBA), стороны чётные. Байты R, G, B записаны в sRGB: они НЕ
//   пропорциональны количеству света. Альфа — обычная доля, она пропорциональна.
// Сейчас уменьшенная картинка заметно темнее оригинала: чёрно-белая шахматка вблизи и вдали выглядит
// по-разному. Усреднять надо свет. Результат каждого канала — с Math.round.
`;

export const mipSrgbBug = exercise({
  id: 'rs-mip-srgb-bug',
  title: '🐞 Вдали всё темнеет',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [48, 24],
  pixelated: true,
  starter: SRGB_HEAD + SRGB + `
function downsample(level) {
  const width = level.width / 2, height = level.height / 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let k = 0; k < 4; k++) {
        const at = (i, j) => level.data[((2 * y + j) * level.width + 2 * x + i) * 4 + k];
        data[(y * width + x) * 4 + k] = Math.round((at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4);
      }
  return { width, height, data };
}
`,
  solution: SRGB_HEAD + SRGB + `
function downsample(level) {
  const width = level.width / 2, height = level.height / 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      for (let k = 0; k < 4; k++) {
        const at = (i, j) => level.data[((2 * y + j) * level.width + 2 * x + i) * 4 + k];
        const four = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
        const average = (list) => (list[0] + list[1] + list[2] + list[3]) / 4;
        const value = k === 3 ? average(four) : linearToSrgb(average(four.map(srgbToLinear)));
        data[(y * width + x) * 4 + k] = Math.round(value);
      }
  return { width, height, data };
}
`,
  demo: SHOW + `
{
  // слева шахматка из отдельных пикселей, справа — она же после уменьшения, растянутая в два раза
  const tex = { width: 24, height: 24, data: new Uint8ClampedArray(24 * 24 * 4) };
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) tex.data.set((x + y) % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], (y * 24 + x) * 4);
  const small = downsample(tex);
  const screen = darkFrame(width, height);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      screen.data.set(tex.data.subarray((y * 24 + x) * 4, (y * 24 + x) * 4 + 4), (y * width + x) * 4);
      const k = ((y >> 1) * 12 + (x >> 1)) * 4;
      screen.data.set(small.data.subarray(k, k + 4), (y * width + x + 24) * 4);
    }
  showFrame(screen);
}
`,
  tests: T_FRAME + `
const tChecker = (size, a, b) => {
  const colors = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) colors.push((x + y) % 2 ? b : a);
  return tTex(size, size, colors);
};
it('чёрное с белым пополам — 188, а не 128', () => {
  const small = downsample(tChecker(2, [0, 0, 0, 255], [255, 255, 255, 255]));
  expect(tPx(small, 0, 0)).toEqual([188, 188, 188, 255]);
});
it('вся шахматка 4 × 4 становится ровной', () => {
  const small = downsample(tChecker(4, [0, 0, 0, 255], [255, 255, 255, 255]));
  expect(small.width).toBe(2);
  expect(small.height).toBe(2);
  for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) expect(tPx(small, x, y)).toEqual([188, 188, 188, 255]);
});
it('одноцветный блок не меняется — и светлый, и очень тёмный', () => {
  for (const color of [[100, 150, 200, 90], [3, 7, 12, 255]]) {
    expect(tPx(downsample(tChecker(2, color, color)), 0, 0)).toEqual(color);
  }
});
it('красный с зелёным: каждый канал даёт половину света', () => {
  const small = downsample(tChecker(2, [255, 0, 0, 255], [0, 255, 0, 255]));
  expect(tPx(small, 0, 0)).toEqual([188, 188, 0, 255]);
});
it('три чёрных и один белый — четверть света, 137', () => {
  const small = downsample(tTex(2, 2, [[255, 255, 255, 255], [0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 0, 255]]));
  expect(tPx(small, 0, 0)).toEqual([137, 137, 137, 255]);
});
it('альфа усредняется как есть', () => {
  const small = downsample(tChecker(2, [80, 80, 80, 0], [80, 80, 80, 255]));
  expect(tPx(small, 0, 0)).toEqual([80, 80, 80, 128]);
});
it('прямоугольная 4 × 2: блоки берутся по своим местам', () => {
  const k = [0, 0, 0, 255], w = [255, 255, 255, 255];
  const small = downsample(tTex(4, 2, [k, k, w, w, k, k, w, w]));
  expect(tPx(small, 0, 0)).toEqual(k);
  expect(tPx(small, 1, 0)).toEqual(w);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему темнеет', text: 'Байт 128 в sRGB — это около **22 %** света белого, а не половина. Среднее байтов 0 и 255 даёт 128, и вдали шахматка светит вдвое слабее, чем вблизи, где глаз смешивает настоящий свет чёрных и белых пикселей.' },
      { title: 'Туда, среднее, обратно', text: 'Каждый из четырёх байтов переводим в свет, усредняем, результат переводим обратно в байт.', code: `linearToSrgb(average(four.map(srgbToLinear)))` },
      { title: 'Альфу не трогать', text: 'Альфа — доля непрозрачности, она записана без кривой. Для четвёртого канала остаётся простое среднее.', code: `const value = k === 3 ? average(four) : linearToSrgb(average(four.map(srgbToLinear)));` },
      { title: 'Округлить один раз', text: '`Math.round` — в самом конце. Округление промежуточных значений теряет тёмные оттенки.', code: `data[(y * width + x) * 4 + k] = Math.round(value);` },
    ],
    mistakes: [
      'Перевести в свет все четыре канала: полупрозрачность искажается.',
      'Заменить формулу на «прибавить 60»: на одноцветных и крайних значениях картинка меняется.',
      'Сначала усреднить байты, а потом прогнать среднее через `srgbToLinear` и обратно: переводы взаимно уничтожаются, и снова 128.',
    ],
  },
  hints: ['Какой байт соответствует половине света белого? Проверь `linearToSrgb(0.5)`.', 'Альфа — канал с номером 3: для него оставь старое среднее.'],
});

export const haltonPredict = predict({
  id: 'rs-halton-predict',
  level: 'M',
  code: `function halton(index, base) {
  let fraction = 1, result = 0;
  while (index > 0) {
    fraction /= base;
    result += fraction * (index % base);
    index = Math.floor(index / base);
  }
  return result;
}

console.log([1, 2, 3, 4, 5].map((i) => halton(i, 2)).join(' '));`,
  expected: ['0.5 0.25 0.75 0.125 0.625'],
});

export const msaaQuiz = quiz({
  id: 'rs-msaa-quiz',
  level: 'M',
  question: 'Включён MSAA с 4 выборками, обычными настройками. Что он сгладит?',
  options: [
    { text: 'Наклонные края самих треугольников', correct: true, explain: 'Покрытие проверяется в четырёх точках пикселя, и край получает промежуточные цвета.' },
    { text: 'Рябь мелкого узора текстуры внутри треугольника', explain: 'Все четыре выборки внутри треугольника получают один цвет, посчитанный один раз. Здесь помогают mip-уровни.' },
    { text: 'Рваный край дырки, вырезанной в шейдере через `discard`', explain: '`discard` решает судьбу пикселя целиком: один запуск шейдера — все выборки.' },
    { text: 'Мерцающий яркий блик, меньший пикселя', explain: 'Блик считается шейдером в одной точке пикселя: попал или нет.' },
  ],
});

export const taaQuiz = quiz({
  id: 'rs-taa-quiz',
  level: 'S',
  question: 'После включения TAA за бегущим персонажем тянется полупрозрачный «призрак». Что это и что с этим делают?',
  options: [
    { text: 'Это старые кадры в истории: пиксель надо брать из того места, где точка была кадр назад, а неподходящую историю подрезать по цветам соседей', correct: true, explain: 'Репроекция по векторам движения и ограничение истории диапазоном соседей текущего кадра.' },
    { text: 'Мало выборок в последовательности Халтона — надо взять 64 вместо 8', explain: 'Длина последовательности меняет качество краёв неподвижной картинки, а не шлейф.' },
    { text: 'Кадр не успевает очиститься: нужен `gl.clear`', explain: 'Цель рисования очищается; шлейф берётся из отдельного буфера истории, который хранят намеренно.' },
    { text: 'Надо уменьшить долю нового кадра до 0,01', explain: 'Наоборот: чем меньше доля нового, тем дольше живёт старое.' },
  ],
});

export const anisoQuiz = quiz({
  id: 'rs-aniso-quiz',
  level: 'S',
  question: 'Пиксель дальнего пола сдвигается по текстуре на 16 текселей по глубине и на 2 — по ширине. Анизотропия выключена, потом включена с пределом 16. Какие уровни выберет видеокарта?',
  options: [
    { text: 'Без неё — 4, с ней — 1 и до 8 выборок вдоль длинной стороны', correct: true, explain: 'Без неё λ = log2(16) = 4. Отношение сторон 8 меньше предела, значит уровень берётся по короткой: log2(16 / 8) = 1.' },
    { text: 'В обоих случаях 4, но с анизотропией выборок больше', explain: 'Тогда картинка осталась бы такой же размытой: уровень 4 уже усреднил всё по ширине.' },
    { text: 'Без неё — 1, с ней — 4', explain: 'Обычное правило берёт большую сторону, а не меньшую.' },
    { text: 'Без неё — 4, с ней — 0: предел 16 означает 16 выборок', explain: '16 — предел отношения сторон. Здесь отношение всего 8, поэтому уровень 1.' },
  ],
});
