import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const bloomLive = playground({
  id: 'r3f-post-bloom',
  env: 'react',
  title: 'EffectComposer: Bloom, Vignette и ToneMapping — ползунки порога и силы',
  code: `
import { useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useRef } from 'react';

// Три шара. У двух цвет ярче единицы (HDR): значения в массиве [r, g, b] — это не «255», а доли яркости,
// и они могут быть больше 1. toneMapped={false} запрещает материалу «сжимать» цвет в диапазон 0…1.
// У третьего — обычный оранжевый #ff8800 (яркость около 0,6): при пороге 1 он светиться не будет.
function Ball({ x, color, hdr }) {
  const ref = useRef();
  useFrame((_, dt) => { ref.current.rotation.y += dt * 0.5; });
  return (
    <mesh ref={ref} position={[x, 0, 0]}>
      <sphereGeometry args={[0.7, 48, 48]} />
      {hdr
        ? <meshBasicMaterial color={color} toneMapped={false} />
        : <meshStandardMaterial color={color} />}
    </mesh>
  );
}

export default function App() {
  const [threshold, setThreshold] = useState(1);
  const [intensity, setIntensity] = useState(1.5);
  const [bloomOn, setBloomOn] = useState(true);
  return (
    <div style={{ position: 'relative', height: 360, background: '#05060a', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 4, 2]} intensity={2} />
        <Ball x={-2.2} color={[4, 1.4, 0.3]} hdr />
        <Ball x={0} color="#ff8800" />
        <Ball x={2.2} color={[0.4, 2, 4]} hdr />
        {/* Дети EffectComposer — эффекты. Слева направо, как в JSX. ToneMapping — в конце: после него яркость уже в 0…1 */}
        <EffectComposer>
          {bloomOn && <Bloom luminanceThreshold={threshold} luminanceSmoothing={0.03} intensity={intensity} mipmapBlur />}
          <Vignette offset={0.3} darkness={0.7} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, background: '#000a', padding: 8, borderRadius: 6 }}>
        <label><input type="checkbox" checked={bloomOn} onChange={(e) => setBloomOn(e.target.checked)} /> Bloom</label><br />
        порог яркости <b>{threshold.toFixed(2)}</b>{' '}
        <input type="range" min="0" max="3" step="0.05" value={threshold} onChange={(e) => setThreshold(+e.target.value)} /><br />
        сила <b>{intensity.toFixed(1)}</b>{' '}
        <input type="range" min="0" max="5" step="0.1" value={intensity} onChange={(e) => setIntensity(+e.target.value)} />
      </div>
      <div style={{ position: 'absolute', left: 8, bottom: 8, maxWidth: 520 }}>
        Порог 1: светятся только шары с цветом ярче 1 (слева и справа), средний оранжевый — нет. Порог 0,3: засветится и он.
        Выключите Bloom: свечение пропадёт, виньетка останется.
      </div>
    </div>
  );
}
`,
});

export const customEffectLive = playground({
  id: 'r3f-post-custom-effect',
  env: 'react',
  title: 'Свой эффект: Effect с mainImage, подключённый через primitive',
  code: `
import { useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { Effect, BlendFunction } from 'postprocessing';
import { Uniform, Color } from 'three';

// Свой эффект — это класс, наследующий Effect, и кусок GLSL с функцией mainImage.
// mainImage получает цвет, который пришёл от предыдущего эффекта (inputColor), и uv — координату пикселя 0…1,
// а результат кладёт в outputColor. Всё остальное (текстуры, полноэкранный треугольник, склейка) делает EffectPass.
const FRAG = \`
uniform vec3 tint;
uniform float strength;
uniform float time;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // «дыхание»: сила качается от 0 до strength
  float k = strength * (0.5 + 0.5 * sin(time * 2.0));
  outputColor = vec4(mix(inputColor.rgb, inputColor.rgb * tint, k), inputColor.a);
}
\`;

class PulseTintEffect extends Effect {
  constructor({ tint = new Color('#ff5522'), strength = 1 } = {}) {
    super('PulseTintEffect', FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['tint', new Uniform(tint)],
        ['strength', new Uniform(strength)],
        ['time', new Uniform(0)],
      ]),
    });
  }
  get strength() { return this.uniforms.get('strength').value; }
  set strength(v) { this.uniforms.get('strength').value = v; }
  // update вызывается EffectPass каждый кадр, до отрисовки: сюда удобно класть время
  update(renderer, inputBuffer, deltaTime) {
    this.uniforms.get('time').value += deltaTime;
  }
}

function Cubes() {
  return [-1.6, 0, 1.6].map((x, i) => (
    <mesh key={x} position={[x, 0, 0]} rotation={[0.4 * i, 0.6, 0]}>
      <boxGeometry />
      <meshStandardMaterial color={['#88aaff', '#ffffff', '#88ffaa'][i]} />
    </mesh>
  ));
}

export default function App() {
  const [strength, setStrength] = useState(0.8);
  // Один экземпляр на всё время жизни: его не пересоздают при смене силы, а меняют свойство
  const effect = useMemo(() => new PulseTintEffect({ strength: 0.8 }), []);
  useEffect(() => { effect.strength = strength; }, [effect, strength]);
  return (
    <div style={{ position: 'relative', height: 320, background: '#0f1115', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 4, 2]} intensity={2} />
        <Cubes />
        <EffectComposer>
          <Bloom luminanceThreshold={1} intensity={1} />
          <primitive object={effect} />
        </EffectComposer>
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, background: '#000a', padding: 8, borderRadius: 6 }}>
        сила <b>{strength.toFixed(2)}</b>{' '}
        <input type="range" min="0" max="1" step="0.05" value={strength} onChange={(e) => setStrength(+e.target.value)} />
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const bloomMask = exercise({
  id: 'r3f-post-bloom-mask',
  title: 'Что засветится: яркость и порог Bloom на числах',
  level: 'J',
  env: 'react',
  starter: `
// Bloom берёт из кадра только «яркие» пиксели. Как он решает, какие, — считаем по шагам.
//
// luminance([r, g, b]) — яркость цвета: 0.2126·r + 0.7152·g + 0.0722·b
//   (зелёный глаз видит ярче всего, синий — слабее; веса — стандартные Rec. 709, их использует three).
//   Цвета в HDR могут быть больше 1, тогда и яркость больше 1.
//
// smoothstep(e0, e1, x) — «плавная ступенька»: 0 при x ≤ e0, 1 при x ≥ e1, между ними плавный S-образный переход:
//     t = (x − e0) / (e1 − e0), зажатое в [0, 1];   результат = t·t·(3 − 2t)
//   Если e0 === e1 (ширины нет), это обычная ступенька: x >= e0 → 1, иначе 0.
//
// bloomMask(rgb, threshold, smoothing) — доля пикселя, которая попадёт в свечение (число от 0 до 1):
//   smoothstep(threshold, threshold + smoothing, luminance(rgb)).
//   (В библиотеке postprocessing это luminanceThreshold и luminanceSmoothing, по умолчанию 1 и 0.03.)
//
// brightPart(rgb, threshold, smoothing) — «яркая часть» пикселя: каждый канал умножить на маску. Верни новый массив.
function luminance(rgb) {
  return 0;
}

function smoothstep(e0, e1, x) {
  return 0;
}

function bloomMask(rgb, threshold, smoothing) {
  return 0;
}

function brightPart(rgb, threshold, smoothing) {
  return [0, 0, 0];
}
`,
  solution: `
function luminance(rgb) {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function smoothstep(e0, e1, x) {
  if (e0 === e1) return x >= e0 ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function bloomMask(rgb, threshold, smoothing) {
  return smoothstep(threshold, threshold + smoothing, luminance(rgb));
}

function brightPart(rgb, threshold, smoothing) {
  const m = bloomMask(rgb, threshold, smoothing);
  return rgb.map((c) => c * m);
}
`,
  tests: `
it('яркость: веса каналов', () => {
  expect(luminance([1, 0, 0])).toBeCloseTo(0.2126, 4);
  expect(luminance([0, 1, 0])).toBeCloseTo(0.7152, 4);
  expect(luminance([0, 0, 1])).toBeCloseTo(0.0722, 4);
  expect(luminance([1, 1, 1])).toBeCloseTo(1, 4);
  expect(luminance([4, 2, 0.5])).toBeCloseTo(2.3169, 4);
});

it('smoothstep: края, середина и вырожденный случай', () => {
  expect(smoothstep(1, 2, 0)).toBe(0);
  expect(smoothstep(1, 2, 3)).toBe(1);
  expect(smoothstep(1, 2, 1.5)).toBeCloseTo(0.5, 6);
  expect(smoothstep(1, 2, 1.25)).toBeCloseTo(0.15625, 6);
  expect(smoothstep(1, 1, 0.99)).toBe(0);
  expect(smoothstep(1, 1, 1)).toBe(1);
});

it('оранжевый #ff8800 (1; 0,5; 0) при пороге 1 не светится', () => {
  expect(bloomMask([1, 0.5, 0], 1, 0.03)).toBe(0);
  expect(brightPart([1, 0.5, 0], 1, 0.03)).toEqual([0, 0, 0]);
});

it('HDR-цвет (4; 2; 0,5) при пороге 1 светится целиком', () => {
  expect(bloomMask([4, 2, 0.5], 1, 0.03)).toBe(1);
  expect(brightPart([4, 2, 0.5], 1, 0.03)).toEqual([4, 2, 0.5]);
});

it('чистый белый (1; 1; 1) на пороге 1 ещё не светится, а 1,01 — уже немного', () => {
  expect(bloomMask([1, 1, 1], 1, 0.03)).toBe(0);
  expect(bloomMask([1.01, 1.01, 1.01], 1, 0.03)).toBeCloseTo(0.25926, 4);
});

it('порог ниже яркости — оранжевый светится; зелёный на пороге 0,7 — наполовину', () => {
  expect(brightPart([1, 0.5, 0], 0.5, 0.03)).toEqual([1, 0.5, 0]);
  expect(bloomMask([0, 1, 0], 0.7, 0.03)).toBeCloseTo(0.51, 4);
  const p = brightPart([0, 1, 0], 0.7, 0.03);
  expect(p[1]).toBeCloseTo(0.51, 4);
});

it('порог 0 и сглаживание 0 — светится всё', () => {
  expect(bloomMask([0.3, 0.3, 0.3], 0, 0)).toBe(1);
});

it('исходный массив не меняется', () => {
  const c = [4, 2, 0.5];
  brightPart(c, 1, 0.03);
  expect(c).toEqual([4, 2, 0.5]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Яркость — одно число из трёх', text: 'Цвет — тройка `(r, g, b)`, а решить «светлый пиксель или нет» нужно одним числом. Берём взвешенную сумму: `0.2126·r + 0.7152·g + 0.0722·b`. Веса разные, потому что глаз сильнее всего чувствует зелёный. Для `(1; 0,5; 0)`: `0.2126 + 0.3576 + 0 = 0.5702`. Для `(4; 2; 0,5)`: `0.8504 + 1.4304 + 0.0361 = 2.3169`.', code: "function luminance(rgb) {\n  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];\n}" },
      { title: 'smoothstep: мягкая ступенька', text: 'Порог «светится / не светится» с резким краем дал бы мерцающие края. `smoothstep(e0, e1, x)` — плавный переход от 0 к 1 на промежутке от `e0` до `e1`: сначала доля пути `t = (x − e0)/(e1 − e0)`, зажатая в диапазон 0…1, потом `t·t·(3 − 2t)`. Для `x = 1,01`, `e0 = 1`, `e1 = 1,03`: `t = 0,333`, `t² = 0,111`, `3 − 2t = 2,333`, результат `0,259`. Если `e0 === e1`, делить на ноль нельзя — это обычная ступенька.' },
      { title: 'Маска и яркая часть', text: '`bloomMask` — это `smoothstep(порог, порог + сглаживание, яркость)`. Пиксель ярче порога на ширину сглаживания и больше — полностью в свечении (1), темнее порога — вообще нет (0). `brightPart` умножает каждый канал на маску: оттенок сохраняется, тусклые пиксели обнуляются. Именно этот «слой ярких пикселей» Bloom потом размывает.', code: "function bloomMask(rgb, threshold, smoothing) {\n  return smoothstep(threshold, threshold + smoothing, luminance(rgb));\n}\nfunction brightPart(rgb, threshold, smoothing) {\n  const m = bloomMask(rgb, threshold, smoothing);\n  return rgb.map((c) => c * m);\n}" },
      { title: 'Вывод про «не светится»', text: 'Обычный оранжевый `#ff8800` имеет яркость около 0,57 — ниже порога 1. Чтобы засветился, нужно либо опустить порог, либо сделать цвет **ярче единицы** (HDR: `color={[4, 2, 0.5]}` с `toneMapped={false}`). Это самый частый вопрос про Bloom.' },
    ],
    mistakes: [
      'Считать яркость как среднее `(r + g + b) / 3`: зелёный и синий получат один и тот же вес; для `(0; 1; 0)` выйдет 0,333 вместо 0,715.',
      'Не обработать `e0 === e1` в `smoothstep`: деление на ноль даёт `NaN`, а он испортит всю маску.',
      'Забыть зажать `t` в диапазон 0…1: за краями формула `t·t·(3 − 2t)` уходит за 1 и в отрицательные числа.',
      'Менять входной массив на месте (`rgb[0] *= m`): `brightPart` должна вернуть новый массив.',
    ],
  },
  hints: [
    'Яркость — это просто сумма трёх произведений, веса даны в заготовке.',
    'В smoothstep сначала посчитай t = (x − e0) / (e1 − e0), потом ограничь её между 0 и 1 (Math.min / Math.max).',
    'bloomMask — одна строка: smoothstep от порога до порога + сглаживание по яркости.',
  ],
});

export const clampedHdr = exercise({
  id: 'r3f-post-clamped-hdr',
  title: '🐞 Bloom «не работает»: яркость обрезали раньше, чем он её увидел',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
// Модель конвейера в одну строку из трёх пикселей. Пиксели — HDR: цвет может быть больше 1.
// Шаги (в таком порядке должен работать композер):
//   1. brightPart — вырезать яркие пиксели (как в прошлой задаче);
//   2. blur — размыть: новый пиксель i = среднее трёх (i − 1, i, i + 1) по каждому каналу; за краями строки берётся крайний пиксель;
//   3. screen — добавить свечение к исходному: a + b·intensity − min(a·b·intensity, 1)  (формула Screen из postprocessing);
//   4. toneMap — сжать в 0…1: c / (1 + c) (упрощённый тонмаппинг Рейнхарда).
//
// Баг: после запуска вокруг яркого пикселя нет свечения — соседи остались такими же тусклыми, какими были.
// Нужно: не менять ничего, кроме порядка шагов в glowRow. Помощники ниже — рабочие.
function luminance(rgb) { return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; }
function smoothstep(e0, e1, x) {
  if (e0 === e1) return x >= e0 ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function brightPart(rgb, threshold, smoothing) {
  const m = smoothstep(threshold, threshold + smoothing, luminance(rgb));
  return rgb.map((c) => c * m);
}
function blur(row) {
  const n = row.length;
  return row.map((_, i) =>
    [0, 1, 2].map((k) => (row[Math.max(0, i - 1)][k] + row[i][k] + row[Math.min(n - 1, i + 1)][k]) / 3)
  );
}
function screen(a, b, intensity) {
  const s = b * intensity;
  return a + s - Math.min(a * s, 1);
}
function toneMap(c) {
  return Math.min(1, Math.max(0, c / (1 + c)));
}

function glowRow(row, { threshold, smoothing, intensity }) {
  // сначала сжимаем яркость в 0…1 (как будто материал tone-mapped, а буфер 8-битный)…
  const ldr = row.map((rgb) => rgb.map(toneMap));
  // …и только потом ищем яркое
  const glow = blur(ldr.map((rgb) => brightPart(rgb, threshold, smoothing)));
  return ldr.map((rgb, i) => rgb.map((c, k) => screen(c, glow[i][k], intensity)));
}
`,
  solution: `
function luminance(rgb) { return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; }
function smoothstep(e0, e1, x) {
  if (e0 === e1) return x >= e0 ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}
function brightPart(rgb, threshold, smoothing) {
  const m = smoothstep(threshold, threshold + smoothing, luminance(rgb));
  return rgb.map((c) => c * m);
}
function blur(row) {
  const n = row.length;
  return row.map((_, i) =>
    [0, 1, 2].map((k) => (row[Math.max(0, i - 1)][k] + row[i][k] + row[Math.min(n - 1, i + 1)][k]) / 3)
  );
}
function screen(a, b, intensity) {
  const s = b * intensity;
  return a + s - Math.min(a * s, 1);
}
function toneMap(c) {
  return Math.min(1, Math.max(0, c / (1 + c)));
}

function glowRow(row, { threshold, smoothing, intensity }) {
  const glow = blur(row.map((rgb) => brightPart(rgb, threshold, smoothing)));
  return row.map((rgb, i) => rgb.map((c, k) => toneMap(screen(c, glow[i][k], intensity))));
}
`,
  tests: `
const ROW = [[0.1, 0.1, 0.1], [4, 2, 0.5], [0.1, 0.1, 0.1]];
const O = { threshold: 1, smoothing: 0.03, intensity: 1 };

it('яркий пиксель светит на соседей: их значения выше, чем без свечения', () => {
  const out = glowRow(ROW, O);
  const plain = 0.1 / 1.1; // тусклый пиксель после тонмаппинга, без свечения
  expect(out[0][0]).toBeGreaterThan(plain + 0.3);
  expect(out[2][0]).toBeGreaterThan(plain + 0.3);
});

it('точные значения: соседи и сам яркий пиксель', () => {
  const out = glowRow(ROW, O);
  // сосед: 0,1 + 1,333 − min(0,133; 1) = 1,3 → 1,3 / 2,3
  expect(out[0][0]).toBeCloseTo(0.56522, 4);
  expect(out[0][1]).toBeCloseTo(0.41176, 4);
  expect(out[0][2]).toBeCloseTo(0.2, 4);
  // яркий пиксель: 4 + 1,333 − 1 = 4,333 → 0,8125
  expect(out[1][0]).toBeCloseTo(0.8125, 4);
  expect(out[1][1]).toBeCloseTo(0.625, 4);
  expect(out[1][2]).toBeCloseTo(0.36842, 4);
});

it('сила свечения intensity работает', () => {
  const out = glowRow(ROW, { threshold: 1, smoothing: 0.03, intensity: 0.5 });
  expect(out[0][0]).toBeCloseTo(0.41176, 4);
  expect(out[1][0]).toBeCloseTo(0.78571, 4);
});

it('порог выше любой яркости — свечения нет, остаётся только тонмаппинг', () => {
  const out = glowRow(ROW, { threshold: 3, smoothing: 0.03, intensity: 1 });
  expect(out[0][0]).toBeCloseTo(0.1 / 1.1, 6);
  expect(out[1][0]).toBeCloseTo(0.8, 6);
});

it('итог всегда в диапазоне 0…1', () => {
  const out = glowRow([[50, 50, 50], [0, 0, 0]], { threshold: 0.5, smoothing: 0.03, intensity: 3 });
  for (const px of out) for (const c of px) { expect(c).toBeGreaterThanOrEqual(0); expect(c).toBeLessThanOrEqual(1); }
});

it('исходная строка не меняется', () => {
  const copy = JSON.stringify(ROW);
  glowRow(ROW, O);
  expect(JSON.stringify(ROW)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит brightPart в заготовке', text: 'Заготовка сначала применяет `toneMap` ко всей строке: пиксель `(4; 2; 0,5)` превращается в `(0,8; 0,667; 0,333)`. Его яркость — `0,17 + 0,477 + 0,024`, около 0,67, то есть **ниже порога 1**. Маска равна нулю, яркого слоя нет, свечения нет. Так и работает реальная ошибка «Bloom не светится»: к моменту, когда эффект смотрит на кадр, всё уже обрезано до 1 (материал tone-mapped, или буфер 8-битный, или тонмаппинг стоит раньше Bloom).' },
      { title: 'Правильный порядок', text: '`brightPart` → `blur` → `screen` → `toneMap`. Тонмаппинг — **последним**: пока числа живут в HDR (больше 1), порог «ярче единицы» имеет смысл. Сжимать в 0…1 нужно в самом конце, когда кадр готов к показу. (В `EffectComposer` это значит: `<ToneMapping />` — последний ребёнок, а у ярких материалов `toneMapped={false}`.)' },
      { title: 'Числа для проверки', text: 'Строка `[0,1; 0,1; 0,1] [4; 2; 0,5] [0,1; 0,1; 0,1]`. Яркий слой: `[0] [4; 2; 0,5] [0]`. Размытие: каждый пиксель — среднее с соседями, получается `(1,333; 0,667; 0,167)` у **всех трёх** (за краем берётся крайний пиксель, поэтому и у крайних так же). Screen для соседа, канал R: `0,1 + 1,333 − min(0,133; 1) = 1,3`. Тонмаппинг: `1,3 / 2,3 = 0,565`. Без свечения было бы `0,1 / 1,1 = 0,091` — сосед стал ярче в шесть раз.' },
      { title: 'Что поменять в коде', text: 'Убрать первую строку с `ldr`, искать яркое в исходной строке и применить `toneMap` в самом конце к результату `screen`.', code: "function glowRow(row, { threshold, smoothing, intensity }) {\n  const glow = blur(row.map((rgb) => brightPart(rgb, threshold, smoothing)));\n  return row.map((rgb, i) =>\n    rgb.map((c, k) => toneMap(screen(c, glow[i][k], intensity)))\n  );\n}" },
    ],
    mistakes: [
      'Поставить `toneMap` внутрь `brightPart` или `blur`: яркость сожмётся до того, как порог на неё посмотрит.',
      'Решить «проблему» понижением порога до 0,5: свечение появится, но засветятся и обычные пиксели; а настоящий смысл порога — отделить источники света от остального.',
      'Применить `toneMap` дважды: один раз в начале (бесполезно), второй в конце — результат будет бледнее ожидаемого.',
      'Забыть, что `screen` ограничивает произведение единицей (`min(a·s, 1)`): без этого яркие пиксели получат яркость больше суммы.',
    ],
  },
  hints: [
    'Что должен видеть brightPart: яркость 4 или уже сжатую 0,8? Пороги сравниваются с яркостью в HDR.',
    'Строка с ldr лишняя: ищи яркое в row, а не в ldr.',
    'toneMap нужен ровно один раз — на самом выходе, вокруг результата screen.',
  ],
});

export const vignetteFactor = exercise({
  id: 'r3f-post-vignette',
  title: 'Виньетка: формула эффекта Vignette из postprocessing',
  level: 'M',
  env: 'react',
  starter: `
// Эффект Vignette затемняет углы кадра. В библиотеке postprocessing (технический режим по умолчанию) это одна строка шейдера:
//     d = расстояние от точки uv до центра кадра (0.5, 0.5)
//     коэффициент = smoothstep(0.8, offset · 0.799, d · (darkness + offset))
//     цвет = цвет · коэффициент
// uv — координата пикселя от 0 до 1: (0, 0) — левый нижний угол кадра, (1, 1) — правый верхний, (0.5, 0.5) — центр.
// offset (по умолчанию 0.5) — «как далеко от центра начинается затемнение», darkness (по умолчанию 0.5) — «насколько темнеют углы».
//
// smoothstep(e0, e1, x): t = (x − e0) / (e1 − e0), зажатое в [0, 1]; результат t·t·(3 − 2t).
// ВНИМАНИЕ: здесь e0 = 0.8 БОЛЬШЕ e1 = offset · 0.799. Ступенька перевёрнута: большое x даёт 0, малое — 1.
// Формула с t работает и так: (x − 0.8) / (меньшее − 0.8) = отрицательное / отрицательное = положительное.
//
// vignetteFactor(uv, offset = 0.5, darkness = 0.5) → число 0…1 (1 — не затемнять).
// vignette(rgb, uv, opts) → новый цвет: rgb, умноженный на коэффициент; opts = { offset, darkness } (оба необязательные).
function smoothstep(e0, e1, x) {
  return 0;
}

function vignetteFactor(uv, offset = 0.5, darkness = 0.5) {
  return 0;
}

function vignette(rgb, uv, opts = {}) {
  return [0, 0, 0];
}
`,
  solution: `
function smoothstep(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function vignetteFactor(uv, offset = 0.5, darkness = 0.5) {
  const d = Math.hypot(uv[0] - 0.5, uv[1] - 0.5);
  return smoothstep(0.8, offset * 0.799, d * (darkness + offset));
}

function vignette(rgb, uv, opts = {}) {
  const k = vignetteFactor(uv, opts.offset, opts.darkness);
  return rgb.map((c) => c * k);
}
`,
  tests: `
it('центр кадра не затемняется', () => {
  expect(vignetteFactor([0.5, 0.5])).toBe(1);
});

it('значения по умолчанию: серединка стороны и угол', () => {
  // середина нижней стороны: d = 0,5; x = 0,5; t = (0,5 − 0,8)/(0,3995 − 0,8) = 0,749 → 0,8427
  expect(vignetteFactor([0.5, 0])).toBeCloseTo(0.8427, 3);
  // угол: d = 0,7071; t = 0,2319 → 0,1364
  expect(vignetteFactor([0, 0])).toBeCloseTo(0.1364, 3);
  expect(vignetteFactor([1, 1])).toBeCloseTo(0.1364, 3);
});

it('симметрия: зеркальные точки дают одно и то же', () => {
  expect(vignetteFactor([0.2, 0.3])).toBeCloseTo(vignetteFactor([0.8, 0.7]), 10);
  expect(vignetteFactor([0.2, 0.3])).toBeCloseTo(vignetteFactor([0.2, 0.7]), 10);
});

it('чем дальше от центра, тем темнее (не светлее)', () => {
  let prev = 1;
  for (let x = 0.5; x <= 1.0001; x += 0.05) {
    const k = vignetteFactor([x, 0.5]);
    expect(k).toBeLessThanOrEqual(prev + 1e-12);
    prev = k;
  }
});

it('параметры: offset 0,3 и darkness 0,8', () => {
  // x = d · 1,1; для (0,5; 0) d = 0,5 → 0,55; e0 = 0,8, e1 = 0,2397 → t = 0,4460 → 0,4196
  expect(vignetteFactor([0.5, 0], 0.3, 0.8)).toBeCloseTo(0.4196, 3);
  expect(vignetteFactor([0, 0], 0.3, 0.8)).toBeCloseTo(0.00458, 4);
  // (0,8; 0,5): d = 0,3; x = 0,33 → 0,9304
  expect(vignetteFactor([0.8, 0.5], 0.3, 0.8)).toBeCloseTo(0.93045, 3);
});

it('vignette умножает цвет на коэффициент и не меняет вход', () => {
  const c = [1, 0.5, 0.2];
  const out = vignette(c, [0, 0]);
  expect(out[0]).toBeCloseTo(0.1364, 3);
  expect(out[1]).toBeCloseTo(0.0682, 3);
  expect(out[2]).toBeCloseTo(0.02729, 3);
  expect(c).toEqual([1, 0.5, 0.2]);
  expect(vignette([1, 0.5, 0.2], [0.5, 0.5])).toEqual([1, 0.5, 0.2]);
  expect(vignette([1, 1, 1], [0.5, 0], { offset: 0.3, darkness: 0.8 })[0]).toBeCloseTo(0.4196, 3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Расстояние до центра', text: 'Точка `uv` — пара чисел от 0 до 1. Расстояние до центра `(0,5; 0,5)` по теореме Пифагора: `√((u − 0,5)² + (v − 0,5)²)` — в JS это `Math.hypot(du, dv)`. Центр даёт 0, середина стороны — 0,5, угол — `√0,5 = 0,7071`.' },
      { title: 'Растягиваем на настройки', text: 'Расстояние умножается на `darkness + offset` (по умолчанию `0,5 + 0,5 = 1`). Чем больше сумма, тем «быстрее» точка добегает до затемнения: тот же угол при `darkness 0,8` и `offset 0,3` попадёт в `0,7071 · 1,1 = 0,778` вместо `0,7071`.' },
      { title: 'Перевёрнутый smoothstep', text: 'Граница `e0 = 0,8`, а `e1 = offset · 0,799 = 0,3995` — меньше. Формула `t = (x − e0)/(e1 − e0)` всё равно работает: для `x = 0,5`: `(0,5 − 0,8)/(0,3995 − 0,8) = (−0,3)/(−0,4005) = 0,749`; `t·t·(3 − 2t) = 0,561 · 1,502 = 0,8427`. Для `x = 0` получится `t = 2`, и после зажатия — 1: центр не затемняется. А для `x = 0,7071` — `t = 0,2319` и коэффициент `0,1364`: угол почти чёрный. Важно **не** менять местами `e0` и `e1` и не делать `if (e0 > e1)`.', code: "function vignetteFactor(uv, offset = 0.5, darkness = 0.5) {\n  const d = Math.hypot(uv[0] - 0.5, uv[1] - 0.5);\n  return smoothstep(0.8, offset * 0.799, d * (darkness + offset));\n}" },
      { title: 'Применяем к цвету', text: 'Коэффициент 1 оставляет цвет как есть, 0 даёт чёрный. `vignette` умножает все три канала. В реальном эффекте это делается в `mainImage` — функции, которую `EffectPass` вызывает для каждого пикселя.' },
    ],
    mistakes: [
      'Поменять аргументы smoothstep местами, чтобы «e0 < e1»: тогда виньетка станет светлой по краям и тёмной в центре.',
      'Измерять расстояние от угла `(0, 0)`, а не от центра `(0,5; 0,5)`.',
      'Забыть зажать `t` в 0…1: в центре (`t = 2`) формула `t·t·(3 − 2t)` даёт −4, цвет станет отрицательным.',
      'Умножить на коэффициент ещё и альфа-канал: в задаче цвет — только `r, g, b`.',
    ],
  },
  hints: [
    'Расстояние до центра: Math.hypot(uv[0] − 0.5, uv[1] − 0.5).',
    'smoothstep — прежняя формула с зажатым t; ничего менять для e0 > e1 не нужно.',
    'vignette = vignetteFactor + умножение каждого канала.',
  ],
});

export const mergePlan = exercise({
  id: 'r3f-post-merge-plan',
  title: 'Сколько проходов: правило слияния эффектов в EffectComposer',
  level: 'M',
  env: 'react',
  starter: `
import * as PP from 'postprocessing'; // настоящая библиотека — только для сверки в тестах
import * as THREE from 'three';

// <EffectComposer> получает список эффектов (детей) и склеивает соседей в общие проходы (EffectPass): один проход —
// один полноэкранный шейдер, в котором эффекты идут друг за другом. Чем меньше проходов, тем дешевле кадр.
// Не всё можно склеить. У каждого эффекта есть два признака:
//   convolution — он смотрит на соседние пиксели (размытие, сглаживание SMAA, хроматическая аберрация);
//   mainUv      — он двигает координаты, откуда читать цвет (пикселизация, глитч): в шейдере у него есть функция mainUv.
// Правило режима mergeMode = 'auto' — идём по списку слева направо и держим «текущую группу»:
//   • группа начинается с первого эффекта; у неё два флага hasConvolution и hasMainUv — «есть ли в ней такой эффект»;
//   • следующий эффект (next) НЕ присоединяется (начинает новую группу), если
//        hasConvolution && next.convolution   — два «соседских» подряд нельзя,
//     или hasConvolution && next.mainUv       — сначала сдвинули координаты, потом смотрим на соседей — нельзя,
//     или hasMainUv && next.convolution       — наоборот тоже нельзя;
//   • иначе next присоединяется, флаги группы обновляются (flag ||= признак next);
//   режим 'none' — каждый эффект в своём проходе; режим 'all' — всё в одной группе (даже если библиотека потом не соберёт).
//
// planPasses(nodes, mergeMode = 'auto') — nodes: [{ name, convolution, mainUv }]; верни массив групп, каждая группа — массив имён:
//   [['Bloom', 'Vignette'], ['SMAA', 'ToneMapping']]. Порядок имён — тот же, что во входе. Пустой список → [].
function planPasses(nodes, mergeMode = 'auto') {
  return [];
}
`,
  solution: `
import * as PP from 'postprocessing';
import * as THREE from 'three';

function planPasses(nodes, mergeMode = 'auto') {
  const passes = [];
  for (let i = 0; i < nodes.length; i++) {
    const group = [nodes[i].name];
    let hasConvolution = nodes[i].convolution;
    let hasMainUv = nodes[i].mainUv;
    if (mergeMode !== 'none') {
      while (i + 1 < nodes.length) {
        const next = nodes[i + 1];
        if (mergeMode === 'auto' && ((hasConvolution && next.convolution) || (hasConvolution && next.mainUv) || (hasMainUv && next.convolution))) break;
        group.push(next.name);
        hasConvolution = hasConvolution || next.convolution;
        hasMainUv = hasMainUv || next.mainUv;
        i++;
      }
    }
    passes.push(group);
  }
  return passes;
}
`,
  tests: `
const KINDS = {
  Bloom: () => new PP.BloomEffect(),
  Vignette: () => new PP.VignetteEffect(),
  ToneMapping: () => new PP.ToneMappingEffect(),
  Sepia: () => new PP.SepiaEffect(),
  Chromatic: () => new PP.ChromaticAberrationEffect(),
  SMAA: () => new PP.SMAAEffect(),
  Pixelation: () => new PP.PixelationEffect(),
  Glitch: () => new PP.GlitchEffect(),
};
// признаки берём у настоящих эффектов — так же, как это делает @react-three/postprocessing
const info = (name) => {
  const e = KINDS[name]();
  return { name, convolution: (e.getAttributes() & PP.EffectAttribute.CONVOLUTION) !== 0, mainUv: /mainUv/.test(e.getFragmentShader() ?? '') };
};
const nodes = (...names) => names.map(info);
const camera = new THREE.PerspectiveCamera();
// настоящий EffectPass: собирает шейдер из группы (recompile) и бросает ошибку, если группу склеить нельзя
const compiles = (group) => {
  const pass = new PP.EffectPass(camera, ...group.map((n) => KINDS[n]()));
  pass.recompile();
  return pass;
};

it('признаки настоящих эффектов (проверка среды)', () => {
  expect(info('Bloom')).toMatchObject({ convolution: false, mainUv: false });
  expect(info('Chromatic')).toMatchObject({ convolution: true, mainUv: false });
  expect(info('SMAA')).toMatchObject({ convolution: true });
  expect(info('Pixelation')).toMatchObject({ convolution: false, mainUv: true });
});

it('простые эффекты склеиваются в один проход', () => {
  expect(planPasses(nodes('Bloom', 'Vignette', 'ToneMapping'))).toEqual([['Bloom', 'Vignette', 'ToneMapping']]);
});

it('пустой список и один эффект', () => {
  expect(planPasses([])).toEqual([]);
  expect(planPasses(nodes('Sepia'))).toEqual([['Sepia']]);
});

it('два «соседских» подряд — новый проход', () => {
  expect(planPasses(nodes('Chromatic', 'SMAA'))).toEqual([['Chromatic'], ['SMAA']]);
});

it('«соседский» эффект с простыми вокруг: второй «соседский» открывает новый проход', () => {
  expect(planPasses(nodes('Bloom', 'Chromatic', 'Vignette', 'SMAA', 'ToneMapping'))).toEqual([
    ['Bloom', 'Chromatic', 'Vignette'],
    ['SMAA', 'ToneMapping'],
  ]);
});

it('mainUv и convolution в любом порядке не склеиваются', () => {
  expect(planPasses(nodes('Chromatic', 'Pixelation'))).toEqual([['Chromatic'], ['Pixelation']]);
  expect(planPasses(nodes('Pixelation', 'Chromatic'))).toEqual([['Pixelation'], ['Chromatic']]);
});

it('флаги группы помнят «прошлое»: mainUv в начале, простой в середине, convolution в конце', () => {
  expect(planPasses(nodes('Pixelation', 'Vignette', 'Chromatic'))).toEqual([['Pixelation', 'Vignette'], ['Chromatic']]);
  expect(planPasses(nodes('Chromatic', 'Vignette', 'Glitch'))).toEqual([['Chromatic', 'Vignette'], ['Glitch']]);
});

it('флаги обновляются при присоединении: mainUv пришёл в середине группы — convolution после него уходит в новый проход', () => {
  expect(planPasses(nodes('Vignette', 'Pixelation', 'Chromatic'))).toEqual([['Vignette', 'Pixelation'], ['Chromatic']]);
  expect(planPasses(nodes('Vignette', 'Chromatic', 'Pixelation'))).toEqual([['Vignette', 'Chromatic'], ['Pixelation']]);
});

it('два mainUv подряд — можно: правило запрещает только их смесь с convolution', () => {
  expect(planPasses(nodes('Pixelation', 'Glitch'))).toEqual([['Pixelation', 'Glitch']]);
});

it('режим none — каждый в своём проходе, all — всё вместе', () => {
  const list = nodes('Bloom', 'Chromatic', 'SMAA');
  expect(planPasses(list, 'none')).toEqual([['Bloom'], ['Chromatic'], ['SMAA']]);
  expect(planPasses(list, 'all')).toEqual([['Bloom', 'Chromatic', 'SMAA']]);
});

it('сверка с настоящим EffectPass: каждая группа режима auto собирается', () => {
  const lists = [
    ['Bloom', 'Vignette', 'ToneMapping'],
    ['Bloom', 'Chromatic', 'Vignette', 'SMAA', 'ToneMapping'],
    ['Chromatic', 'Pixelation', 'Sepia', 'SMAA'],
    ['Pixelation', 'Glitch', 'Vignette', 'Chromatic', 'Bloom'],
  ];
  for (const names of lists) {
    const plan = planPasses(nodes(...names));
    expect(plan.flat()).toEqual(names);
    for (const group of plan) expect(() => compiles(group)).not.toThrow();
  }
});

it('сверка: режим all для двух «соседских» библиотека не соберёт — именно поэтому auto их разделяет', () => {
  const plan = planPasses(nodes('Chromatic', 'SMAA'), 'all');
  expect(plan).toEqual([['Chromatic', 'SMAA']]);
  expect(() => compiles(plan[0])).toThrow(/Convolution effects cannot be merged/);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем склеивать', text: 'Каждый `EffectPass` — отдельный полноэкранный прогон: прочитать весь кадр как текстуру, посчитать, записать в другой буфер. Три простых эффекта (Bloom-слой, Vignette, ToneMapping) в одном проходе — это один прогон и три функции `mainImage` одна за другой в одном шейдере. В трёх проходах это три прогона и три записи кадра. Склейка экономит память и время.' },
      { title: 'Почему не всё склеивается', text: 'Склеенные эффекты передают друг другу **цвет текущего пикселя**. Эффект-«сосед» (размытие, SMAA) должен прочитать цвета **соседних** пикселей уже после предыдущих эффектов, а в склейке этих цветов ещё нет — они считаются прямо сейчас, пиксель за пикселем. Поэтому такому эффекту нужен готовый кадр на входе, то есть новый проход. Похожая беда у эффектов, двигающих `uv`: прочитать цвет «в другом месте» тоже нельзя после того, как другой эффект что-то изменил.' },
      { title: 'Две переменные-флага', text: 'Идём слева направо. Группа помнит, был ли в ней convolution и был ли mainUv (`hasConvolution`, `hasMainUv`). Следующий эффект присоединяется, если не выполняется ни одно из трёх условий из заготовки. После присоединения флаги обновляются через «или».', code: "const blocks =\n  (hasConvolution && next.convolution) ||\n  (hasConvolution && next.mainUv) ||\n  (hasMainUv && next.convolution);\nif (mode === 'auto' && blocks) break;" },
      { title: 'Разбор строки Bloom, Chromatic, Vignette, SMAA, ToneMapping', text: 'Bloom — группа 1 (флаги пустые). Chromatic: `convolution`, но в группе его ещё не было — присоединён, `hasConvolution = true`. Vignette: простой — присоединён. SMAA: `hasConvolution && next.convolution` — стоп. Группа 1: `[Bloom, Chromatic, Vignette]`. Группа 2 начинается с SMAA; ToneMapping присоединяется — итого два прохода вместо пяти.' },
    ],
    mistakes: [
      'Сбрасывать флаги `hasConvolution` / `hasMainUv` при присоединении простого эффекта: после Chromatic и Vignette группа всё ещё содержит convolution, и SMAA должен начать новую.',
      'Решить, что два `mainUv` тоже нельзя склеивать: запрещена только смесь `mainUv` и `convolution`.',
      'Проверять только соседа слева, а не всю группу: `[Chromatic, Vignette, Glitch]` — Glitch нельзя присоединять, потому что в группе есть convolution, хотя прямо перед ним стоит простой Vignette.',
      'В режиме `all` ставить `break`: режим `all` намеренно склеивает всё (и сам упадёт на двух convolution).',
    ],
  },
  hints: [
    'Нужен внешний цикл по эффектам и внутренний while: пока следующий можно присоединить, добавляем и двигаем индекс.',
    'Условие «нельзя» — три пары: (convolution, convolution), (convolution, mainUv), (mainUv, convolution) — по флагам группы и признакам next.',
    'Не забудь обновить флаги группы после присоединения: hasConvolution ||= next.convolution, hasMainUv ||= next.mainUv.',
  ],
});

export const tintEffect = exercise({
  id: 'r3f-post-tint-effect',
  title: '🔧 Свой эффект: класс Effect с mainImage и uniform-ами',
  level: 'S',
  env: 'react',
  starter: `
import * as PP from 'postprocessing';
import * as THREE from 'three';

// Свой эффект — класс, наследующий PP.Effect. Конструктор Effect: (имя, фрагментныйШейдер, { blendFunction, uniforms }),
// uniforms — Map «имя → new THREE.Uniform(значение)». Шейдер — только функция mainImage, остальное строит EffectPass:
//     uniform vec3 tint; uniform float strength;
//     void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) { … }
// inputColor — цвет, пришедший от предыдущего эффекта; uv — координата пикселя 0…1; результат кладётся в outputColor.
//
// Нужен TintEffect({ tint, strength, blendFunction }) — «подкрашивание»: цвет умножается на tint, а strength решает, сколько
// от подкраски оставить:  outputColor = vec4(mix(inputColor.rgb, inputColor.rgb * tint, strength), inputColor.a)
//   • имя эффекта 'TintEffect';
//   • uniform-ы 'tint' (THREE.Color, по умолчанию #ff8844) и 'strength' (число, по умолчанию 1);
//   • blendFunction по умолчанию PP.BlendFunction.NORMAL;
//   • свойство effect.strength (геттер и сеттер) читает и пишет uniform 'strength' — так силу меняют без пересоздания эффекта;
//   • свойство effect.tint возвращает Color из uniform-а (его можно менять через effect.tint.set('#00ff00')).
export class TintEffect extends PP.Effect {
  constructor() {
    super('TintEffect', '', {});
  }
}
`,
  solution: `
import * as PP from 'postprocessing';
import * as THREE from 'three';

const FRAGMENT = \`
uniform vec3 tint;
uniform float strength;

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(mix(inputColor.rgb, inputColor.rgb * tint, strength), inputColor.a);
}
\`;

export class TintEffect extends PP.Effect {
  constructor({ tint = new THREE.Color('#ff8844'), strength = 1, blendFunction = PP.BlendFunction.NORMAL } = {}) {
    super('TintEffect', FRAGMENT, {
      blendFunction,
      uniforms: new Map([
        ['tint', new THREE.Uniform(tint)],
        ['strength', new THREE.Uniform(strength)],
      ]),
    });
  }

  get strength() {
    return this.uniforms.get('strength').value;
  }

  set strength(value) {
    this.uniforms.get('strength').value = value;
  }

  get tint() {
    return this.uniforms.get('tint').value;
  }
}
`,
  tests: `
const camera = new THREE.PerspectiveCamera();
const compile = (...effects) => {
  const pass = new PP.EffectPass(camera, ...effects);
  pass.recompile();
  return pass;
};

it('имя, значения по умолчанию и режим смешивания', () => {
  const e = new TintEffect();
  expect(e.name).toBe('TintEffect');
  expect(e.strength).toBe(1);
  expect(e.tint).toBeInstanceOf(THREE.Color);
  expect(e.tint.getHexString()).toBe('ff8844');
  expect(e.blendMode.blendFunction).toBe(PP.BlendFunction.NORMAL);
});

it('параметры конструктора доходят до uniform-ов', () => {
  const e = new TintEffect({ tint: new THREE.Color('#00ff00'), strength: 0.25, blendFunction: PP.BlendFunction.SCREEN });
  expect(e.uniforms.get('strength').value).toBe(0.25);
  expect(e.uniforms.get('tint').value.getHexString()).toBe('00ff00');
  expect(e.blendMode.blendFunction).toBe(PP.BlendFunction.SCREEN);
});

it('strength пишет в uniform, tint можно менять на месте', () => {
  const e = new TintEffect();
  e.strength = 0.4;
  expect(e.uniforms.get('strength').value).toBe(0.4);
  e.tint.set('#112233');
  expect(e.uniforms.get('tint').value.getHexString()).toBe('112233');
});

it('шейдер: функция mainImage и объявленные uniform-ы', () => {
  const src = new TintEffect().getFragmentShader();
  expect(src).toMatch(/void\\s+mainImage\\s*\\(/);
  expect(src).toMatch(/uniform\\s+vec3\\s+tint\\s*;/);
  expect(src).toMatch(/uniform\\s+float\\s+strength\\s*;/);
  expect(src).toMatch(/outputColor/);
  // формула из условия: цвет умножается на tint, strength — доля подкраски
  expect(src.replace(/\\s+/g, '')).toContain('mix(inputColor.rgb,inputColor.rgb*tint,strength)');
  expect(src).toMatch(/mix\\s*\\(/);
});

it('EffectPass собирает общий шейдер: эффект получает номер и префикс у uniform-ов', () => {
  const tint = new TintEffect();
  const pass = compile(new PP.BloomEffect(), tint);
  const fs = pass.fullscreenMaterial.fragmentShader;
  const uniforms = Object.keys(pass.fullscreenMaterial.uniforms);
  expect(pass.skipRendering).toBe(false);
  expect(fs).toContain('e1MainImage(');
  expect(uniforms).toContain('e1Tint');
  expect(uniforms).toContain('e1Strength');
});

it('склеенный проход видит изменение strength без перекомпиляции', () => {
  const tint = new TintEffect({ strength: 1 });
  const pass = compile(tint);
  expect(pass.fullscreenMaterial.uniforms.e0Strength.value).toBe(1);
  tint.strength = 0.3;
  expect(pass.fullscreenMaterial.uniforms.e0Strength.value).toBe(0.3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Из чего состоит эффект', text: 'Эффект — это (1) имя, (2) кусок GLSL с функцией `mainImage`, (3) таблица uniform-ов (параметры, которые передаются в шейдер, как `strength`) и (4) режим смешивания `blendFunction` (как результат эффекта накладывается на вход: `NORMAL` — заменяет, `SCREEN` — добавляет свет). Всё остальное — текстуры, полноэкранный треугольник, порядок — делает `EffectPass`.' },
      { title: 'mainImage: что получает и что отдаёт', text: '`inputColor` — цвет текущего пикселя после предыдущих эффектов, `uv` — его координата 0…1, `outputColor` — то, что вы вернёте (через `out`, а не `return`). `mix(a, b, k)` — смесь: `a·(1 − k) + b·k`; при `strength = 0` цвет не меняется, при `1` — полностью умножен на `tint`.', code: "uniform vec3 tint;\nuniform float strength;\n\nvoid mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {\n  outputColor = vec4(mix(inputColor.rgb, inputColor.rgb * tint, strength), inputColor.a);\n}" },
      { title: 'uniforms — Map из Uniform-ов', text: 'Каждому `uniform` в шейдере соответствует запись `[имя, new THREE.Uniform(значение)]`. Имя в `Map` и в шейдере — одно и то же. Для `vec3` кладём `THREE.Color` (его цвет доходит до GPU как три числа). Когда эффект попадает в проход, `EffectPass` **переименовывает** uniform-ы с префиксом номера эффекта (`e1Tint`), чтобы два одинаковых эффекта в одном шейдере не спорили за имена — но значение берёт из того же объекта `Uniform`.' },
      { title: 'Сеттер вместо пересоздания', text: 'Свойство `strength` читает и пишет `this.uniforms.get("strength").value`. Менять число прямо в uniform можно на лету; **пересоздавать** эффект (`new TintEffect(...)`) на каждый кадр или шаг ползунка не нужно — это заставляет композер заново собрать проходы и шейдер.', code: "get strength() { return this.uniforms.get('strength').value; }\nset strength(v) { this.uniforms.get('strength').value = v; }" },
    ],
    mistakes: [
      'Вернуть значение через `return` вместо записи в `outputColor`: GLSL-функция `mainImage` ничего не возвращает (`void`).',
      'Назвать uniform в `Map` одним именем, а в шейдере другим: значение просто не дойдёт, ошибки не будет.',
      'Положить в uniform `strength` не число, а `Uniform`: в `Map` лежит `new Uniform(значение)`, а геттер читает `.value`.',
      'Хранить `strength` в поле `this._strength` и забыть записать в uniform: тест «видит изменение без перекомпиляции» упадёт.',
    ],
  },
  hints: [
    'Вызов super: имя, строка шейдера и объект { blendFunction, uniforms: new Map([...]) }.',
    'Для tint положи THREE.Uniform со значением-цветом; для strength — Uniform с числом.',
    'Геттеры и сеттеры работают с this.uniforms.get(имя).value.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const mergeQuiz = quiz({
  id: 'r3f-post-merge-quiz',
  level: 'M',
  question: 'Внутри <EffectComposer> стоят: Bloom, Vignette, ChromaticAberration, SMAA, ToneMapping (по порядку). Сколько проходов построит режим mergeMode="auto" и почему?',
  options: [
    { text: 'Два: Bloom + Vignette + ChromaticAberration, затем SMAA + ToneMapping — второй «соседский» эффект (SMAA) начинает новый проход', correct: true, explain: 'Правило из исходника: после ChromaticAberration в группе есть convolution, а SMAA — тоже convolution, значит, склеивать нельзя. Проверено на настоящем EffectPass: recompile() группы из двух convolution бросает «Convolution effects cannot be merged».' },
    { text: 'Один: библиотека умеет склеить любые эффекты', explain: 'Не любые. Два эффекта, которым нужны соседние пиксели, в одном шейдере не уживаются, и EffectPass бросает ошибку; поэтому auto их разделяет (и только mergeMode="all" сломает сборку).' },
    { text: 'Пять: каждый эффект — отдельный проход', explain: 'Так работает mergeMode="none". В режиме по умолчанию соседи склеиваются, когда это безопасно.' },
    { text: 'Три: Bloom отдельно (у него свои внутренние размытия), Vignette + Chromatic, SMAA + ToneMapping', explain: 'Внутренние проходы размытия Bloom выполняются внутри его update, а в общий шейдер он добавляется как обычный эффект (его атрибут — NONE, не convolution). Поэтому Bloom склеивается с соседями.' },
  ],
});

export const glowQuiz = quiz({
  id: 'r3f-post-glow-quiz',
  level: 'M',
  question: 'Шар с color="#ff8800" и <Bloom /> с настройками по умолчанию не светится. Что из этого поможет?',
  options: [
    { text: 'Понизить luminanceThreshold до 0,5 или сделать цвет материала ярче единицы: color={[4, 2, 0.5]} вместе с toneMapped={false}', correct: true, explain: 'Яркость #ff8800 — около 0,57, а порог по умолчанию — 1: маска 0. Либо опускаем порог (засветятся и другие пиксели), либо делаем HDR-источник (яркость 2,3).' },
    { text: 'Увеличить intensity до 10', explain: 'Сила умножает уже вырезанный слой. Если слой пуст (маска 0), умножать нечего: 0 × 10 = 0.' },
    { text: 'Добавить ещё один Bloom', explain: 'Второй Bloom с тем же порогом вырежет тот же пустой слой.' },
    { text: 'Включить mipmapBlur', explain: 'Это способ размытия и по умолчанию он уже включён. Он меняет вид свечения, а не то, какие пиксели в него попадут.' },
  ],
});

export const toneQuiz = quiz({
  id: 'r3f-post-tone-quiz',
  level: 'M',
  question: 'После добавления <EffectComposer> с одним <Bloom /> цвета на сцене стали «пересвеченными»: яркие места стали белыми, а раньше плавно переходили. Почему и что делать?',
  options: [
    { text: 'EffectComposer ставит gl.toneMapping = NoToneMapping (по исходнику @react-three/postprocessing), и нужно вернуть тонмаппинг эффектом <ToneMapping /> в конце списка', correct: true, explain: 'Без тонмаппинга числа больше 1 в итоге просто обрезаются до белого. Эффект <ToneMapping mode={…} /> последним ребёнком возвращает плавное сжатие.' },
    { text: 'Нужно увеличить multisampling', explain: 'multisampling — число выборок сглаживания краёв (по умолчанию 4); к яркости и цвету оно не относится.' },
    { text: 'Нужно поставить toneMapped={false} у всех материалов', explain: 'Это выключает тонмаппинг у материала, а не возвращает его: цвета ещё меньше «сжимаются». toneMapped={false} ставят точечно, на светящиеся материалы, которым нужна яркость больше 1.' },
    { text: 'Нужно включить frameloop="demand"', explain: 'Режим цикла кадров (когда рисовать) не влияет на цвета.' },
  ],
});

export const priorityQuiz = quiz({
  id: 'r3f-post-priority-quiz',
  level: 'S',
  question: 'Почему <EffectComposer> сам рисует кадр, и обычный gl.render(scene, camera) от R3F при этом не вызывается?',
  options: [
    { text: 'Его useFrame зарегистрирован с приоритетом renderPriority = 1 (больше нуля): R3F считает такие подписчики «берущими рендер на себя» и свой gl.render пропускает', correct: true, explain: 'Из исходников R3F: счётчик internal.priority растёт на 1 за каждого подписчика с priority > 0; если он не нуль, цикл не вызывает gl.render. Поэтому и ваш useFrame с приоритетом > 0 отключает стандартный рендер.' },
    { text: 'Потому что EffectComposer заменяет gl на свой объект', explain: 'Объект gl остаётся тем же. Композер рисует в свои буферы через тот же рендерер.' },
    { text: 'Потому что R3F видит в дереве EffectComposer и выключает рендер при монтировании', explain: 'R3F ничего не знает про композер: он смотрит только на приоритеты подписчиков useFrame.' },
    { text: 'Потому что у Canvas появляется frameloop="never"', explain: 'Режим цикла остаётся прежним (always по умолчанию).' },
  ],
});

export const costQuiz = quiz({
  id: 'r3f-post-cost-quiz',
  level: 'M',
  question: 'Карточка товара на телефоне тормозит: Canvas с dpr 3, пять эффектов и SSAO. Что даст самый большой выигрыш первым шагом?',
  options: [
    { text: 'Снизить dpr (например, до [1, 1.5]) и убрать SSAO', correct: true, explain: 'Все постэффекты стоят «за пиксель». dpr 3 — это в 9 раз больше пикселей, чем dpr 1; SSAO — один из самых дорогих эффектов (ему ещё нужен проход нормалей). Эти два шага снимают основную нагрузку.' },
    { text: 'Поменять порядок эффектов в JSX', explain: 'Порядок влияет на вид, а не на стоимость: проходов от перестановки не становится меньше (если только перестановка не позволит склеить соседей).' },
    { text: 'Включить multisampling={8}', explain: 'Больше выборок сглаживания — больше работы и памяти, а не меньше.' },
    { text: 'Перенести эффекты в CSS', explain: 'CSS-фильтры не знают про глубину и HDR; Bloom и SSAO так не воспроизвести.' },
  ],
});
