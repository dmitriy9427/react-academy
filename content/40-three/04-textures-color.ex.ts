import { exercise, playground, predict, quiz } from '../../src/data/types';

// ───────────────────────── квизы и предсказание ─────────────────────────

export const grayQuiz = quiz({
  id: 'three-tex-gray-quiz',
  level: 'J',
  question: 'Один пиксель чёрный (0), другой белый (1). Нужно физически верно смешать их 50/50 (так складывается свет от двух половинок пикселя). Какое значение получится **в sRGB** (то, что лежит в файле картинки)?',
  options: [
    { text: 'Примерно 0.735 (около #bc в hex): смешивать надо в линейном пространстве, а потом кодировать обратно в sRGB', correct: true, explain: 'Свет складывается в линейных единицах: (0 + 1) / 2 = 0.5 линейных. Кодируем в sRGB: 1.055 · 0.5^(1/2.4) − 0.055 ≈ 0.735. Серый «пополам по яркости» заметно светлее, чем «пополам по числу в файле».' },
    { text: '0.5 (#80): среднее арифметическое чисел из файла', explain: 'Это среднее **кодов**, а не света. Число 0.5 в sRGB — это линейных всего 0.214, то есть серый, который светит в 4–5 раз слабее белого, а не вдвое.' },
    { text: '0.214: линейное значение для серого 0.5', explain: '0.214 — это линейный свет для sRGB-серого 0.5, обратная задача. Здесь смешивают линейные 0 и 1, получают 0.5 линейных, а в sRGB это 0.735.' },
    { text: '0.25: четверть, потому что у экрана гамма 2', explain: 'Гамма даёт обратное: sRGB-код выше линейного значения (0.735 > 0.5). Степень применяют так: линейное = код^2.2 (примерно), а не наоборот.' },
  ],
});

export const mapSlotsQuiz = quiz({
  id: 'three-tex-slots-quiz',
  level: 'M',
  question: 'Какие карты материала `MeshStandardMaterial` должны иметь `colorSpace = THREE.SRGBColorSpace`? (несколько ответов)',
  options: [
    { text: '`map` (основной цвет)', correct: true, explain: 'Это картина, которую рисовал или фотографировал человек, в файле её пиксели в sRGB. Three превращает их в линейные перед расчётом света.' },
    { text: '`emissiveMap` (свечение)', correct: true, explain: 'Свечение — тоже цвет, нарисованный человеком; хранится в sRGB, поэтому его надо декодировать.' },
    { text: '`normalMap` (карта нормалей)', explain: 'В ней нет цвета: три канала — это компоненты вектора (x, y, z), записанные в диапазон 0–1. Превращать их по кривой sRGB нельзя — векторы «поплывут» и свет начнёт путаться.' },
    { text: '`roughnessMap` и `metalnessMap`', explain: 'Это числа (шероховатость и металличность от 0 до 1), а не цвета. Кривая sRGB исказила бы их: гладкость на половине значения стала бы совсем другой. Для них оставляют цветовое пространство по умолчанию (`NoColorSpace`).' },
  ],
});

export const mipQuiz = quiz({
  id: 'three-tex-mip-quiz',
  level: 'M',
  question: 'Пол из мелкой шахматной текстуры вдали «рябит» и мерцает при движении камеры. Что исправит это дешевле всего?',
  options: [
    { text: 'Оставить мипмапы (`minFilter = LinearMipmapLinearFilter`, по умолчанию) и поднять `anisotropy`', correct: true, explain: 'Мипмап — уменьшенные копии текстуры: вдали берётся копия, где одному пикселю экрана соответствует примерно один тексель, поэтому мерцания нет. Анизотропия добавляет резкости на поверхности, которую видно под острым углом (пол у горизонта).' },
    { text: 'Увеличить разрешение текстуры в 4 раза', explain: 'Мерцание усилится: пикселей экрана на единицу текстуры всё так же мало, и теперь вдали в один пиксель попадает ещё больше текселей. К тому же памяти уйдёт в 16 раз больше.' },
    { text: 'Поставить `minFilter = NearestFilter`', explain: 'Nearest берёт ближайший тексель без усреднения: мерцает сильнее всего (вдали выбирается «случайный» тексель из многих). Это фильтр для пиксель-арта вблизи, не для пола.' },
    { text: 'Поставить `wrapS = wrapT = RepeatWrapping`', explain: 'Повтор определяет, что происходит за краем (0–1) текстуры. К мерцанию вдали он отношения не имеет.' },
  ],
});

export const lerpPredict = predict({
  id: 'three-tex-predict-lin',
  level: 'M',
  code: `// формула sRGB → linear для одного канала от 0 до 1
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const half = toLinear(0.5);
console.log(+half.toFixed(4));          // 1) серый 0.5 из файла: сколько это линейного света
console.log(half < 0.5);                // 2) меньше ли он половины
console.log(toLinear(0.02) * 12.92);    // 3) тёмный участок: чему равно это произведение`,
  expected: ['0.214', 'true', '0.02'],
});

// ───────────────────────── песочница ─────────────────────────

export const textureDemo = playground({
  id: 'three-tex-demo',
  env: 'react',
  title: 'Текстура из canvas: повтор, фильтры, анизотропия, цветовое пространство, тон-маппинг',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Картинку рисуем в canvas: шахматка 8×8, в правом нижнем углу очень мелкая шахматка (она мерцает вдали),
// сверху градиент чёрный → белый и плашка серого #808080.
function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle = (x + y) % 2 ? '#f0f0f0' : '#202020';
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      g.fillStyle = (x + y) % 2 ? '#ffffff' : '#000000';
      g.fillRect(128 + x * 2, 128 + y * 2, 2, 2);
    }
  }
  const ramp = g.createLinearGradient(0, 0, 256, 0);
  ramp.addColorStop(0, '#000000');
  ramp.addColorStop(1, '#ffffff');
  g.fillStyle = ramp;
  g.fillRect(0, 0, 256, 20);
  g.fillStyle = '#808080';
  g.fillRect(0, 20, 64, 20);
  return c;
}

const WRAP = { clamp: THREE.ClampToEdgeWrapping, repeat: THREE.RepeatWrapping, mirror: THREE.MirroredRepeatWrapping };
const FILTER = { nearest: THREE.NearestFilter, linear: THREE.LinearFilter, mipmap: THREE.LinearMipmapLinearFilter };
const TONE = { none: THREE.NoToneMapping, aces: THREE.ACESFilmicToneMapping, agx: THREE.AgXToneMapping, neutral: THREE.NeutralToneMapping };

export default function App() {
  const host = useRef(null);
  const api = useRef({});
  const [p, setP] = useState({ repeat: 4, wrap: 'repeat', filter: 'mipmap', aniso: 1, srgb: true, tone: 'none' });
  const [info, setInfo] = useState('');

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    camera.position.set(0, 0.6, 2);
    camera.lookAt(0, -0.4, -10);

    const tex = new THREE.CanvasTexture(makeCanvas());
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 40), mat);
    floor.rotation.x = -Math.PI / 2;   // плоскость лежит, v текстуры уходит вдаль
    floor.position.set(0, -1, -18);
    scene.add(floor);

    api.current.apply = (q) => {
      tex.repeat.set(q.repeat, q.repeat);
      tex.wrapS = tex.wrapT = WRAP[q.wrap];
      tex.minFilter = FILTER[q.filter];
      tex.anisotropy = q.aniso === 1 ? 1 : renderer.capabilities.getMaxAnisotropy();
      tex.colorSpace = q.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.needsUpdate = true;                 // фильтры, повтор и цветовое пространство применяются при повторной загрузке
      renderer.toneMapping = TONE[q.tone];
      setInfo('anisotropy = ' + tex.anisotropy + ' (максимум видеокарты — ' + renderer.capabilities.getMaxAnisotropy() + ')');
    };
    api.current.apply(p);

    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    renderer.setAnimationLoop((t) => {
      tex.offset.y = -(t / 3000) % 1;         // текстура «едет» к камере — так мерцание видно лучше
      renderer.render(scene, camera);
    });
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      tex.dispose();
      mat.dispose();
      floor.geometry.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  const set = (k, v) => {
    const q = { ...p, [k]: v };
    setP(q);
    api.current.apply(q);
  };
  const row = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6, fontSize: 14 };

  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <div ref={host} style={{ height: 320 }} />
      <div style={row}>
        <label>repeat {p.repeat}{' '}
          <input type="range" min="1" max="12" step="1" value={p.repeat} onChange={(e) => set('repeat', +e.target.value)} />
        </label>
        <label>wrap{' '}
          <select value={p.wrap} onChange={(e) => set('wrap', e.target.value)}>
            <option value="clamp">ClampToEdge</option>
            <option value="repeat">Repeat</option>
            <option value="mirror">MirroredRepeat</option>
          </select>
        </label>
        <label>minFilter{' '}
          <select value={p.filter} onChange={(e) => set('filter', e.target.value)}>
            <option value="nearest">Nearest</option>
            <option value="linear">Linear (без мипмапов)</option>
            <option value="mipmap">LinearMipmapLinear</option>
          </select>
        </label>
      </div>
      <div style={row}>
        <label>anisotropy{' '}
          <select value={p.aniso} onChange={(e) => set('aniso', e.target.value === '1' ? 1 : 'max')}>
            <option value="1">1 (выкл.)</option>
            <option value="max">максимум</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={p.srgb} onChange={(e) => set('srgb', e.target.checked)} />{' '}
          colorSpace = SRGBColorSpace
        </label>
        <label>toneMapping{' '}
          <select value={p.tone} onChange={(e) => set('tone', e.target.value)}>
            <option value="none">нет</option>
            <option value="aces">ACESFilmic</option>
            <option value="agx">AgX</option>
            <option value="neutral">Neutral</option>
          </select>
        </label>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 14 }}>{info}</p>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const srgbConvert = exercise({
  id: 'three-tex-srgb',
  title: 'sRGB ↔ линейный свет',
  level: 'J',
  starter: `
// Один канал цвета, число от 0 до 1.
//
// srgbToLinear(c)  — из числа в файле (sRGB) в линейное количество света:
//   если c <= 0.04045:  c / 12.92
//   иначе:              ((c + 0.055) / 1.055) ** 2.4
//
// linearToSrgb(c)  — обратно:
//   если c <= 0.0031308:  c * 12.92
//   иначе:                1.055 * c ** (1 / 2.4) - 0.055
//
// mixInLinear(a, b, t) — смешать два sRGB-значения в пропорции t (0 — только a, 1 — только b)
//   как смешивается свет: перевести оба в линейное, смешать, перевести назад.
function srgbToLinear(c) {
  return null;
}
function linearToSrgb(c) {
  return null;
}
function mixInLinear(a, b, t) {
  return null;
}
`,
  solution: `
function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function linearToSrgb(c) {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}
function mixInLinear(a, b, t) {
  const la = srgbToLinear(a);
  const lb = srgbToLinear(b);
  return linearToSrgb(la + (lb - la) * t);
}
`,
  tests: `
it('концы отрезка: 0 и 1 остаются на месте', () => {
  expect(srgbToLinear(0)).toBeCloseTo(0, 10);
  expect(srgbToLinear(1)).toBeCloseTo(1, 10);
  expect(linearToSrgb(0)).toBeCloseTo(0, 10);
  expect(linearToSrgb(1)).toBeCloseTo(1, 10);
});
it('серый 0.5 из файла — это 0.214 линейного света', () => {
  expect(srgbToLinear(0.5)).toBeCloseTo(0.214041, 5);
  expect(srgbToLinear(0.75)).toBeCloseTo(0.522522, 5);
});
it('тёмный участок — линейная часть кривой, делим на 12.92', () => {
  expect(srgbToLinear(0.02)).toBeCloseTo(0.02 / 12.92, 8);
  expect(srgbToLinear(0.04)).toBeCloseTo(0.04 / 12.92, 8);
});
it('граница между ветками стыкуется без скачка', () => {
  expect(Math.abs(srgbToLinear(0.04045) - srgbToLinear(0.0405))).toBeLessThan(1e-4);
  expect(Math.abs(linearToSrgb(0.0031308) - linearToSrgb(0.0031309))).toBeLessThan(1e-4);
});
it('linearToSrgb: обе ветки', () => {
  expect(linearToSrgb(0.214041)).toBeCloseTo(0.5, 4);
  expect(linearToSrgb(0.002)).toBeCloseTo(0.02584, 5);
  expect(linearToSrgb(0.5)).toBeCloseTo(0.735357, 5);
});
it('туда и обратно возвращает исходное число', () => {
  for (let i = 0; i <= 20; i++) {
    const c = i / 20;
    expect(linearToSrgb(srgbToLinear(c))).toBeCloseTo(c, 6);
  }
});
it('mixInLinear: чёрный и белый пополам — 0.735, а не 0.5', () => {
  expect(mixInLinear(0, 1, 0.5)).toBeCloseTo(0.735357, 5);
});
it('mixInLinear: t = 0 и t = 1 дают исходные цвета; одинаковые цвета не меняются', () => {
  expect(mixInLinear(0.2, 0.9, 0)).toBeCloseTo(0.2, 6);
  expect(mixInLinear(0.2, 0.9, 1)).toBeCloseTo(0.9, 6);
  expect(mixInLinear(0.6, 0.6, 0.3)).toBeCloseTo(0.6, 6);
});
it('mixInLinear: четверть пути между чёрным и белым', () => {
  // линейное 0.25 → sRGB 0.537099
  expect(mixInLinear(0, 1, 0.25)).toBeCloseTo(0.537099, 5);
});
`,
  hints: [
    'У каждой функции две ветки: для самых тёмных значений прямая (делим или умножаем на 12.92), для остальных — степень.',
    'В `srgbToLinear` степень `2.4`, а в `linearToSrgb` — обратная ей, `1 / 2.4`. Скобки: `((c + 0.055) / 1.055) ** 2.4`.',
    '`mixInLinear`: `srgbToLinear` для `a` и `b` → обычная смесь `la + (lb - la) * t` → `linearToSrgb`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Зачем две кривые',
        text: 'Глаз различает тёмное тоньше, чем светлое, поэтому в файле картинки числа хранят **неравномерно**: тёмным тонам отдают больше значений. Это и есть sRGB. А свет складывается честно только в **линейных** числах: два одинаковых фонаря светят вдвое сильнее одного. Поэтому перед любым расчётом света картинку переводят из sRGB в линейное пространство, а на экран выводят обратно в sRGB.',
      },
      {
        title: 'Одна формула на числах',
        text: 'Серый 0.5 из файла: больше порога 0.04045, значит степень. (0.5 + 0.055) / 1.055 = 0.5261; 0.5261 в степени 2.4 = 0.214. Серый «посередине» в файле светит примерно как одна пятая белого — в физике так и есть.',
        code: `((0.5 + 0.055) / 1.055) ** 2.4   // 0.2140`,
      },
      {
        title: 'Тёмная ветка',
        text: 'У степенной кривой около нуля наклон бесконечный, поэтому для очень тёмных значений стандарт заменяет её прямой: `c / 12.92`. Обе ветки сходятся в точке 0.04045 (линейное 0.0031308), так что скачка нет — тест проверяет именно это.',
        code: `if (c <= 0.04045) return c / 12.92;`,
      },
      {
        title: 'Смешивание',
        text: 'Смешивать надо **свет**, а не коды. Чёрный (0) и белый (1) пополам: в линейных это (0 + 1) / 2 = 0.5, в sRGB это 0.735, то есть заметно светлее, чем арифметическая середина кодов 0.5. Так же работает размытие и мипмапы: усреднять пиксели правильно — в линейном пространстве.',
        code: `return linearToSrgb(la + (lb - la) * t);`,
      },
    ],
    mistakes: [
      'Использовать одну формулу `c ** 2.2` везде: это приближение, и оно расходится с настоящей кривой в тёмных тонах (тест на тёмный участок это ловит).',
      'Перепутать направления: в `srgbToLinear` степень 2.4, в `linearToSrgb` — `1 / 2.4`.',
      'Смешивать значения прямо из файла: градиент выходит «тёмным и грязным» посередине.',
    ],
  },
});

export const atlasFrame = exercise({
  id: 'three-tex-atlas',
  title: 'Кадр из атласа: repeat и offset',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Атлас — одна картинка из cols × rows одинаковых клеток (спрайты, иконки). Один материал, один запрос, много кадров.
// Кадры нумеруются как текст: слева направо, потом следующая строка сверху вниз; кадр 0 — левый верхний.
//
// atlasFrame(texture, index, cols, rows) должна задать texture.repeat и texture.offset так, чтобы
// uv (0..1) меша растянулось на ОДНУ клетку атласа.
// Напоминание: u растёт вправо, v — ВВЕРХ (начало в левом нижнем углу), а строки нумеруются сверху.
// Формула текстуры: uv_в_текстуре = uv * repeat + offset.
export function atlasFrame(texture, index, cols, rows) {
  return texture;
}
`,
  solution: `
import * as THREE from 'three';

export function atlasFrame(texture, index, cols, rows) {
  const col = index % cols;
  const row = Math.floor(index / cols);
  texture.repeat.set(1 / cols, 1 / rows);
  texture.offset.set(col / cols, 1 - (row + 1) / rows);
  return texture;
}
`,
  tests: `
const tex = () => new THREE.Texture();
// то, что получает шейдер: uv меша → uv в атласе
const map = (t, u, v) => {
  t.updateMatrix();
  const r = new THREE.Vector2(u, v).applyMatrix3(t.matrix);
  return [Math.round(r.x * 1e6) / 1e6, Math.round(r.y * 1e6) / 1e6];
};

it('сетка 1×1: кадр — вся картинка', () => {
  const t = atlasFrame(tex(), 0, 1, 1);
  expect(map(t, 0, 0)).toEqual([0, 0]);
  expect(map(t, 1, 1)).toEqual([1, 1]);
});
it('кадр 0 в сетке 4×2 — левый верхний угол атласа', () => {
  const t = atlasFrame(tex(), 0, 4, 2);
  expect(map(t, 0, 0)).toEqual([0, 0.5]);
  expect(map(t, 1, 1)).toEqual([0.25, 1]);
});
it('кадр 1 в сетке 4×2 — сдвиг вправо на клетку', () => {
  const t = atlasFrame(tex(), 1, 4, 2);
  expect(map(t, 0, 0)).toEqual([0.25, 0.5]);
  expect(map(t, 1, 1)).toEqual([0.5, 1]);
});
it('кадр 4 в сетке 4×2 — начало второй строки, она НИЖЕ первой', () => {
  const t = atlasFrame(tex(), 4, 4, 2);
  expect(map(t, 0, 0)).toEqual([0, 0]);
  expect(map(t, 1, 1)).toEqual([0.25, 0.5]);
});
it('последний кадр 3×3 — правый нижний', () => {
  const t = atlasFrame(tex(), 8, 3, 3);
  expect(map(t, 0, 0)[0]).toBeCloseTo(2 / 3, 5);
  expect(map(t, 0, 0)[1]).toBeCloseTo(0, 5);
  expect(map(t, 1, 1)[0]).toBeCloseTo(1, 5);
  expect(map(t, 1, 1)[1]).toBeCloseTo(1 / 3, 5);
});
it('середина меша попадает в середину клетки (кадр 6 в 4×3)', () => {
  const t = atlasFrame(tex(), 6, 4, 3);
  // кадр 6: колонка 2, строка 1 → клетка u 0.5..0.75, v 1/3..2/3
  const [u, v] = map(t, 0.5, 0.5);
  expect(u).toBeCloseTo(0.625, 5);
  expect(v).toBeCloseTo(0.5, 5);
});
it('функция возвращает ту же текстуру и повторный вызов меняет кадр', () => {
  const t0 = tex();
  const t1 = atlasFrame(t0, 3, 4, 2);
  expect(t1).toBe(t0);
  atlasFrame(t0, 0, 4, 2);
  expect(map(t0, 0, 0)).toEqual([0, 0.5]);
});
`,
  hints: [
    'Клетка в долях атласа: ширина `1 / cols`, высота `1 / rows` — это и есть `repeat`.',
    'Колонка и строка кадра: `index % cols` и `Math.floor(index / cols)`. Сдвиг по `u`: `col / cols`.',
    'Строки считают сверху, а `v` растёт снизу вверх. Низ клетки: `1 - (row + 1) / rows`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делают repeat и offset',
        text: 'Для каждой точки меша three берёт её `uv` (числа 0–1), умножает на `repeat`, прибавляет `offset` и ищет это место в картинке. Если `repeat = (0.25, 0.5)`, весь меш видит только четверть картинки по ширине и половину по высоте — одну клетку атласа 4 × 2.',
      },
      {
        title: 'Какая клетка',
        text: 'Кадр 6 при 4 колонках: колонка `6 % 4 = 2`, строка `⌊6 / 4⌋ = 1`. Значит клетка стоит на второй колонке слева (от `u = 0.5` до `0.75`) и во второй строке сверху.',
        code: `const col = index % cols;
const row = Math.floor(index / cols);`,
      },
      {
        title: 'Ловушка с осью v',
        text: 'В uv-пространстве начало — в левом **нижнем** углу, `v` растёт вверх, а кадры мы считаем сверху. Верхняя строка (row 0) начинается на `v = 1 − 1/rows`, строка с номером `row` — на `1 − (row + 1) / rows`. Для сетки 4 × 2 и row 1 это `1 − 2/2 = 0` — самый низ, как и ожидается.',
        code: `texture.offset.set(col / cols, 1 - (row + 1) / rows);`,
      },
      {
        title: 'Проверка на числах',
        text: 'Кадр 4 в сетке 4 × 2: col 0, row 1, offset `(0, 0)`, repeat `(0.25, 0.5)`. Угол меша `uv (1, 1)` превращается в `(0.25, 0.5)` — правый верхний угол нижней-левой клетки. Так тест и проверяет: две угловые точки каждой клетки.',
      },
    ],
    mistakes: [
      'Посчитать `offset.y = row / rows`: выбирается клетка из зеркальной строки (первый кадр окажется внизу).',
      'Поменять местами `cols` и `rows` в `repeat`: клетки получаются неквадратными.',
      'Забыть вернуть текстуру: вызывающий код цепляет вызовы друг за другом.',
    ],
  },
});

export const textureMemory = exercise({
  id: 'three-tex-memory',
  title: 'Сколько памяти занимает текстура',
  level: 'M',
  starter: `
// textureMemory(width, height, { bytesPerPixel = 4, mipmaps = true }) -> число байт в видеопамяти.
//
// Без мипмапов: width * height * bytesPerPixel.
// С мипмапами видеокарта хранит ещё и уменьшенные копии: каждая следующая вдвое меньше по каждой стороне
// (делим нацело вниз, но не меньше 1), пока не получится 1 × 1. Складываем ВСЕ уровни, включая исходный.
// Пример: 4 × 4 → уровни 4×4, 2×2, 1×1 → (16 + 4 + 1) * bytesPerPixel.
// Прямоугольная текстура: 4 × 1 → 4×1, 2×1, 1×1 (одна сторона уже 1 и дальше не уменьшается).
function textureMemory(width, height, options) {
  return 0;
}

// formatBytes(n) -> строка: 'B' до 1024, затем 'KiB', 'MiB' с одним знаком после запятой, например '5.3 MiB'.
// 1 KiB = 1024 байта, 1 MiB = 1024 КиБ.
function formatBytes(n) {
  return '';
}
`,
  solution: `
function textureMemory(width, height, options) {
  const bpp = options && options.bytesPerPixel !== undefined ? options.bytesPerPixel : 4;
  const mip = options && options.mipmaps !== undefined ? options.mipmaps : true;
  let w = width;
  let h = height;
  let total = w * h * bpp;
  if (!mip) return total;
  while (w > 1 || h > 1) {
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
    total += w * h * bpp;
  }
  return total;
}

function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KiB';
  return (n / (1024 * 1024)).toFixed(1) + ' MiB';
}
`,
  tests: `
it('без мипмапов: ширина × высота × байт на пиксель', () => {
  expect(textureMemory(1024, 1024, { mipmaps: false })).toBe(4194304);
  expect(textureMemory(256, 128, { mipmaps: false, bytesPerPixel: 1 })).toBe(32768);
});
it('по умолчанию — RGBA (4 байта) и с мипмапами', () => {
  expect(textureMemory(4, 4)).toBe((16 + 4 + 1) * 4);
  expect(textureMemory(1, 1)).toBe(4);
});
it('1024 × 1024 с мипмапами — 5 592 404 байта (чуть больше 4/3 от исходного)', () => {
  expect(textureMemory(1024, 1024)).toBe(5592404);
  expect(textureMemory(2048, 2048)).toBe(22369620);
});
it('прямоугольная: сторона не опускается ниже 1', () => {
  expect(textureMemory(4, 1)).toBe((4 + 2 + 1) * 4);
  expect(textureMemory(1, 4)).toBe((4 + 2 + 1) * 4);
  expect(textureMemory(512, 256)).toBe(699052);
});
it('не степень двойки: делим нацело вниз', () => {
  // 300×100, 150×50, 75×25, 37×12, 18×6, 9×3, 4×1, 2×1, 1×1
  expect(textureMemory(300, 100)).toBe(159844);
});
it('байтов на пиксель можно задать: сжатый формат 1 байт на пиксель', () => {
  expect(textureMemory(1024, 1024, { bytesPerPixel: 1 })).toBe(1398101);
});
it('formatBytes', () => {
  expect(formatBytes(512)).toBe('512 B');
  expect(formatBytes(2048)).toBe('2.0 KiB');
  expect(formatBytes(5592404)).toBe('5.3 MiB');
  expect(formatBytes(1023)).toBe('1023 B');
  expect(formatBytes(1024)).toBe('1.0 KiB');
  expect(formatBytes(1048576)).toBe('1.0 MiB');
  expect(formatBytes(10240)).toBe('10.0 KiB');
  expect(formatBytes(1000000)).toBe('976.6 KiB');
  expect(formatBytes(1047552)).toBe('1023.0 KiB');
});
`,
  hints: [
    'Цикл: пока одна из сторон больше 1, делим обе на 2 (`>> 1` — деление нацело вниз), не опуская ниже 1, и добавляем `w * h * bpp`.',
    'Параметры по умолчанию: `bytesPerPixel` — 4, `mipmaps` — `true`. Объект `options` может вообще не прийти.',
    '`formatBytes`: порог `1024` для килобайтов и `1024 * 1024` для мегабайтов; `toFixed(1)` даёт один знак.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что хранит видеокарта',
        text: 'Декодированная текстура — это сетка пикселей, а не PNG-файл. Картинка 1024 × 1024 в формате RGBA (по байту на красный, зелёный, синий и прозрачность) занимает `1024 · 1024 · 4 = 4 194 304` байта — 4 МиБ, сколько бы ни весил PNG на диске.',
      },
      {
        title: 'Мипмапы',
        text: 'Для каждой текстуры видеокарта строит цепочку уменьшенных копий: 1024², 512², 256², … 1². Площадь каждой следующей — четверть предыдущей, сумма ряда `1 + 1/4 + 1/16 + …` стремится к 4/3. Поэтому правило «мипмапы добавляют треть» верно, но точное число — только честным суммированием уровней.',
        code: `let total = w * h * bpp;
while (w > 1 || h > 1) {
  w = Math.max(1, w >> 1);
  h = Math.max(1, h >> 1);
  total += w * h * bpp;
}`,
      },
      {
        title: 'Проверка',
        text: 'Для 4 × 4: 16 + 4 + 1 = 21 пиксель, ×4 байта = 84. Для 4 × 1: 4 + 2 + 1 = 7 пикселей. Здесь видно, зачем `Math.max(1, …)`: высота уже 1 и дальше не уменьшается.',
      },
      {
        title: 'Сжатие',
        text: 'Форматы GPU-сжатия (KTX2 с форматами вроде BC7 или ASTC) хранят около 1 байта на пиксель — в 4 раза меньше RGBA, и видеокарта читает их без распаковки. `bytesPerPixel` в нашей функции — это и есть место, где такая экономия видна на числах (1024² с мипмапами — 1,4 МБ вместо 5,6).',
      },
    ],
    mistakes: [
      'Считать по размеру файла (PNG/JPEG): видеокарте нужны разжатые пиксели.',
      'Умножить на 4/3 и округлить: для маленьких и непрямоугольных текстур выйдет неточно.',
      'Остановить цикл при `w > 1 && h > 1`: прямоугольная текстура недосчитает уровней.',
    ],
  },
});

export const auditColors = exercise({
  id: 'three-tex-audit',
  title: '🔧 Аудит цветовых пространств материала',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// auditColorSpaces(material) -> массив имён слотов материала, где у текстуры неверный colorSpace, отсортированный по алфавиту.
//
// Правила:
//   слоты с ЦВЕТОМ: map, emissiveMap, sheenColorMap, specularColorMap — texture.colorSpace должен быть THREE.SRGBColorSpace;
//   все остальные слоты, где лежит текстура (normalMap, roughnessMap, metalnessMap, aoMap, bumpMap, displacementMap,
//     alphaMap, clearcoatMap и т. д.) — ДАННЫЕ: SRGBColorSpace там быть не должно (подходит NoColorSpace или LinearSRGBColorSpace);
//   слоты envMap и lightMap не проверяем; пустые слоты (null) пропускаем.
// Одну текстуру могут подсунуть в два слота (например, в map и в roughnessMap): тогда ошибка в слоте-данных,
// её надо показать, хотя для map всё верно.
//
// Подсказка: все текстуры материала — свойства объекта материала; \`texture.isTexture\` отличает их от чисел и цветов.
export function auditColorSpaces(material) {
  return [];
}
`,
  solution: `
import * as THREE from 'three';

const COLOR_SLOTS = new Set(['map', 'emissiveMap', 'sheenColorMap', 'specularColorMap']);
const SKIP = new Set(['envMap', 'lightMap']);

export function auditColorSpaces(material) {
  const bad = [];
  for (const slot of Object.keys(material)) {
    const t = material[slot];
    if (!t || !t.isTexture || SKIP.has(slot)) continue;
    const isSrgb = t.colorSpace === THREE.SRGBColorSpace;
    const wantSrgb = COLOR_SLOTS.has(slot);
    if (isSrgb !== wantSrgb) bad.push(slot);
  }
  return bad.sort();
}
`,
  tests: `
const tex = (cs) => {
  const t = new THREE.Texture();
  if (cs) t.colorSpace = cs;
  return t;
};
const S = THREE.SRGBColorSpace;
const L = THREE.LinearSRGBColorSpace;

it('материал без текстур — пустой список', () => {
  expect(auditColorSpaces(new THREE.MeshStandardMaterial({ color: '#ff0000' }))).toEqual([]);
});
it('всё верно — пусто', () => {
  const m = new THREE.MeshStandardMaterial({
    map: tex(S),
    emissiveMap: tex(S),
    normalMap: tex(),
    roughnessMap: tex(),
    metalnessMap: tex(L),
    aoMap: tex(),
  });
  expect(auditColorSpaces(m)).toEqual([]);
});
it('цветовая карта без sRGB — ошибка', () => {
  const m = new THREE.MeshStandardMaterial({ map: tex(), normalMap: tex() });
  expect(auditColorSpaces(m)).toEqual(['map']);
});
it('карта данных с sRGB — ошибка (нормали, шероховатость)', () => {
  const m = new THREE.MeshStandardMaterial({ map: tex(S), normalMap: tex(S), roughnessMap: tex(S) });
  expect(auditColorSpaces(m)).toEqual(['normalMap', 'roughnessMap']);
});
it('результат отсортирован по алфавиту, а не по порядку слотов', () => {
  const m = new THREE.MeshStandardMaterial();
  m.roughnessMap = tex(S);
  m.map = tex();
  m.aoMap = tex(S);
  expect(auditColorSpaces(m)).toEqual(['aoMap', 'map', 'roughnessMap']);
});
it('свечение — цвет, значит ему нужен sRGB', () => {
  const m = new THREE.MeshStandardMaterial({ emissiveMap: tex() });
  expect(auditColorSpaces(m)).toEqual(['emissiveMap']);
});
it('слоты MeshPhysicalMaterial: sheenColorMap, specularColorMap — цвет; clearcoatMap — данные', () => {
  const m = new THREE.MeshPhysicalMaterial({
    sheenColorMap: tex(),
    specularColorMap: tex(S),
    clearcoatMap: tex(S),
    transmissionMap: tex(),
  });
  expect(auditColorSpaces(m)).toEqual(['clearcoatMap', 'sheenColorMap']);
});
it('envMap и lightMap не проверяются, пустые слоты пропускаются', () => {
  const m = new THREE.MeshStandardMaterial({ envMap: tex(S), lightMap: tex(S), map: null });
  expect(auditColorSpaces(m)).toEqual([]);
});
it('одна текстура в двух слотах: map верен, roughnessMap — ошибка', () => {
  const shared = tex(S);
  const m = new THREE.MeshStandardMaterial({ map: shared, roughnessMap: shared });
  expect(auditColorSpaces(m)).toEqual(['roughnessMap']);
});
it('не меняет материал', () => {
  const m = new THREE.MeshStandardMaterial({ map: tex(), normalMap: tex(S) });
  auditColorSpaces(m);
  expect(m.map.colorSpace).toBe('');
  expect(m.normalMap.colorSpace).toBe(S);
});
`,
  hints: [
    'Обойди `Object.keys(material)` и оставь только те значения, у которых `value && value.isTexture`.',
    'Заведи множество слотов с цветом: `map`, `emissiveMap`, `sheenColorMap`, `specularColorMap`. Остальные текстуры — данные.',
    'Для слота ошибка — когда «sRGB ли текстура» не совпадает с «нужен ли слоту sRGB»: `isSrgb !== wantSrgb`. В конце `sort()`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что такое «неверное пространство»',
        text: 'Three переводит цветовые карты из sRGB в линейное пространство (это нужно для света), а на карты данных кривую не накладывает. Поэтому цветовой карте **нужно** сказать `colorSpace = SRGBColorSpace`, а карте данных — нет. Забытая метка на цвете даёт «выцветшую» картинку, лишняя метка на карте нормалей — кривой свет.',
      },
      {
        title: 'Где у материала текстуры',
        text: 'Все слоты — обычные поля объекта материала: `material.map`, `material.normalMap`, … Пустые равны `null`. Обходим `Object.keys(material)` и выбираем значения с `isTexture === true`: так же, как это сделал бы любой инспектор, без жёсткого списка всех слотов (у `MeshPhysicalMaterial` их больше двадцати).',
        code: `for (const slot of Object.keys(material)) {
  const t = material[slot];
  if (!t || !t.isTexture) continue;
}`,
      },
      {
        title: 'Сравнение «есть» и «нужно»',
        text: 'Для каждого слота получаем два булевых значения: стоит ли sRGB (`isSrgb`) и нужно ли оно (`wantSrgb`). Если они различаются — слот в списке ошибок. Это покрывает оба вида ошибок: «забыли поставить» на цвете и «поставили лишнее» на данных. Подсказка про общую текстуру: проверяем слот, а не текстуру, поэтому одна и та же текстура может быть верна в `map` и неверна в `roughnessMap`.',
        code: `if (isSrgb !== wantSrgb) bad.push(slot);`,
      },
    ],
    mistakes: [
      'Проверять только цветовые слоты: лишняя метка sRGB на карте нормалей остаётся незамеченной.',
      'Сравнивать `colorSpace === ""` для данных: подходит ещё и `LinearSRGBColorSpace`, а ошибка — именно sRGB.',
      'Не пропустить `null` и не-текстуры (`color`, `roughness`): обращение к `.isTexture` у `null` падает.',
    ],
  },
});

export const tileBug = exercise({
  id: 'three-tex-tile-bug',
  title: '🐞 Плитка, которая не повторяется',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Разработчик хочет пол из повторяющейся цветной плитки: картинка size × size пикселей RGBA
// (Uint8Array, как её нарисовал художник — значения в sRGB) должна повториться tiles × tiles раз.
// На экране вместо плитки — одна клетка и растянутый край. Найди три ошибки.
export function makeTileTexture(pixels, size, tiles) {
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.repeat.set(tiles, tiles);
  return texture;
}
`,
  solution: `
import * as THREE from 'three';

export function makeTileTexture(pixels, size, tiles) {
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(tiles, tiles);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
`,
  tests: `
const px = (size) => {
  const a = new Uint8Array(size * size * 4);
  for (let i = 0; i < a.length; i++) a[i] = (i * 37) % 256;
  return a;
};

it('повтор включён: wrapS и wrapT — RepeatWrapping', () => {
  const t = makeTileTexture(px(4), 4, 3);
  expect(t.wrapS).toBe(THREE.RepeatWrapping);
  expect(t.wrapT).toBe(THREE.RepeatWrapping);
});
it('точка (0.9, 0.9) при repeat 4 попадает в 0.6 (3.6 − 3), а не залипает на краю', () => {
  const t = makeTileTexture(px(4), 4, 4);
  t.updateMatrix();
  const uv = t.transformUv(new THREE.Vector2(0.9, 0.9));
  expect(uv.x).toBeCloseTo(0.6, 5);
  expect(uv.y).toBeCloseTo(0.6, 5);
});
it('цветовая картинка — sRGB', () => {
  expect(makeTileTexture(px(4), 4, 2).colorSpace).toBe(THREE.SRGBColorSpace);
});
it('текстура помечена к загрузке: version больше нуля', () => {
  expect(makeTileTexture(px(4), 4, 2).version).toBeGreaterThan(0);
});
it('repeat и данные не потеряны', () => {
  const data = px(2);
  const t = makeTileTexture(data, 2, 5);
  expect(t.repeat.x).toBe(5);
  expect(t.repeat.y).toBe(5);
  expect(t.image.data).toBe(data);
  expect(t.image.width).toBe(2);
});
`,
  hints: [
    '`repeat` сам по себе только масштабирует `uv`: что происходит за краем 0–1, решает `wrapS`/`wrapT`. По умолчанию это `ClampToEdgeWrapping` — край растягивается.',
    'У обычной картинки `colorSpace` по умолчанию пустой — three не знает, что пиксели в sRGB. Цветовым картам его выставляют явно.',
    '`DataTexture` загружается в видеопамять, только когда выставлено `needsUpdate = true`: до этого `version` равен 0.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Как воспроизвести',
        text: 'В тесте точка `uv = (0.9, 0.9)` при `repeat = 4` превращается в `3.6`. Дальше решает режим повтора: `ClampToEdge` обрезает до 1 (отсюда растянутый край), `Repeat` берёт дробную часть: 3.6 − 3 = 0.6 — то есть точку внутри следующей плитки.',
        code: `texture.wrapS = texture.wrapT = THREE.RepeatWrapping;`,
      },
      {
        title: 'Вторая ошибка — цвет',
        text: 'Пиксели нарисованы художником, значит лежат в sRGB. Без `colorSpace = SRGBColorSpace` three считает их линейными и ещё раз кодирует при выводе на экран, поэтому плитка выглядит выцветшей.',
        code: `texture.colorSpace = THREE.SRGBColorSpace;`,
      },
      {
        title: 'Третья — загрузка',
        text: 'Объект текстуры — лишь описание. Чтобы three отправил пиксели в видеопамять, надо поднять флаг `needsUpdate` (он увеличивает `version`). Для `CanvasTexture` и текстур из загрузчиков это делается само, для `DataTexture` — нет.',
        code: `texture.needsUpdate = true;`,
      },
    ],
    mistakes: [
      'Выставить только `wrapS`: по вертикали край всё равно растягивается — нужны оба.',
      'Повторять через `texture.repeat` и забыть про `needsUpdate` после смены `wrapS/T`: уже загруженная текстура продолжит работать со старыми настройками.',
      'Включить sRGB для карты нормалей или шероховатости (это данные!): цвет и данные настраивают по-разному.',
    ],
  },
});
