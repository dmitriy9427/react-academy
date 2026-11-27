import { exercise, playground, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const animDemo = playground({
  id: 'sv-anim-demo',
  title: 'Три способа анимировать SVG и ловушка transform-origin',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

export default function App() {
  const svgRef = useRef(null);
  const jsRef = useRef(null);
  const [paused, setPaused] = useState(false);
  const [fixed, setFixed] = useState(false); // исправить transform-origin у CSS-квадрата

  // JS: сами считаем положение каждый кадр и пишем атрибут (мимо рендера React)
  useEffect(() => {
    if (paused) return;
    let id;
    const frame = (now) => {
      const t = (now % 2000) / 2000;            // 0…1 за 2 секунды
      const x = 40 + 200 * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI));
      jsRef.current.setAttribute('cx', String(x));
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [paused]);

  // SMIL: паузой управляет сам <svg>
  useEffect(() => {
    if (paused) svgRef.current.pauseAnimations?.();
    else svgRef.current.unpauseAnimations?.();
  }, [paused]);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
      <style>{
        '@keyframes spin { to { transform: rotate(360deg) } }' +
        '@keyframes draw { from { stroke-dashoffset: 1 } to { stroke-dashoffset: 0 } }' +
        '.spin { animation: spin 3s linear infinite }' +
        '.fixed { transform-box: fill-box; transform-origin: center }' +
        '.draw { stroke-dasharray: 1; animation: draw 2s ease-in-out infinite alternate }' +
        (paused ? '.spin, .draw { animation-play-state: paused }' : '')
      }</style>
      <button onClick={() => setPaused(!paused)}>{paused ? 'Продолжить' : 'Пауза'}</button>{' '}
      <label>
        <input type="checkbox" checked={fixed} onChange={(e) => setFixed(e.target.checked)} />{' '}
        transform-box: fill-box; transform-origin: center
      </label>
      <svg ref={svgRef} viewBox="0 0 280 230" width="100%" style={{ maxWidth: 420, display: 'block', border: '1px solid #ccc', background: '#fff' }}>
        <g fontSize="11" fill="#666">
          <text x="8" y="14">SMIL: тег &lt;animate&gt; внутри фигуры</text>
          <text x="8" y="62">JS: requestAnimationFrame + setAttribute</text>
          <text x="8" y="110">CSS: @keyframes rotate</text>
          <text x="150" y="110">CSS: рисование линии</text>
        </g>
        <circle cx="40" cy="32" r="12" fill="#f97316">
          <animate attributeName="cx" values="40;240;40" dur="2s" repeatCount="indefinite" />
        </circle>
        <circle ref={jsRef} cx="40" cy="80" r="12" fill="#2563eb" />
        <rect className={'spin' + (fixed ? ' fixed' : '')} x="45" y="140" width="40" height="40" fill="#16a34a" />
        <circle cx="65" cy="160" r="2" fill="#000" />
        {/* pathLength="1": считай длину пути за 1, тогда штрих и сдвиг — доли пути */}
        <path className="draw" pathLength="1" d="M150 190 C170 100, 210 240, 265 140" fill="none" stroke="#9333ea" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <p style={{ fontSize: 13, color: '#666' }}>
        Без галочки квадрат летает вокруг левого верхнего угла всего SVG и пропадает из виду. Чёрная точка — его центр.
      </p>
    </div>
  );
}
`,
});

export const clipMaskDemo = playground({
  id: 'sv-clip-mask-demo',
  title: 'clipPath и mask: край, яркость и щелчки',
  env: 'react',
  code: `
import { useState } from 'react';

function Picture(props) {
  return (
    <g {...props}>
      <rect width="100" height="100" fill="#2563eb" />
      <circle cx="30" cy="35" r="18" fill="#facc15" />
      <path d="M0 100 L40 55 L62 78 L78 62 L100 100 Z" fill="#16a34a" />
    </g>
  );
}

export default function App() {
  const [last, setLast] = useState('щёлкни по картинке или по пустому углу');
  const [inner, setInner] = useState('#ffffff');
  const [outer, setOuter] = useState('#000000');
  const hit = (name) => () => setLast('щелчок принят: ' + name);
  const box = { background: 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px' };

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <clipPath id="cm-clip"><circle cx="50" cy="50" r="45" /></clipPath>
        <radialGradient id="cm-grad">
          <stop offset="0.4" stopColor={inner} />
          <stop offset="1" stopColor={outer} />
        </radialGradient>
        <mask id="cm-mask"><circle cx="50" cy="50" r="45" fill="url(#cm-grad)" /></mask>
      </svg>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <figure style={{ margin: 0 }}>
          <svg viewBox="0 0 100 100" width="150" height="150" style={box} onClick={() => setLast('щелчок мимо фигуры (сам svg)')}>
            <Picture clipPath="url(#cm-clip)" onClick={(e) => { e.stopPropagation(); hit('clipPath')(); }} />
          </svg>
          <figcaption>clipPath</figcaption>
        </figure>
        <figure style={{ margin: 0 }}>
          <svg viewBox="0 0 100 100" width="150" height="150" style={box} onClick={() => setLast('щелчок мимо фигуры (сам svg)')}>
            <Picture mask="url(#cm-mask)" onClick={(e) => { e.stopPropagation(); hit('mask')(); }} />
          </svg>
          <figcaption>mask</figcaption>
        </figure>
      </div>
      <p>
        цвет маски в середине <input type="color" value={inner} onChange={(e) => setInner(e.target.value)} />{' '}
        по краю <input type="color" value={outer} onChange={(e) => setOuter(e.target.value)} />
      </p>
      <p><b>{last}</b></p>
    </div>
  );
}
`,
});

export const gooDemo = playground({
  id: 'sv-goo-demo',
  title: '«Липкие» капли: фильтр по шагам',
  env: 'react',
  code: `
import { useState } from 'react';

const STAGES = [
  ['source', '1. исходные круги'],
  ['blur', '2. размытие'],
  ['matrix', '3. + порог по альфе'],
  ['atop', '4. + чёткий оригинал сверху'],
];

export default function App() {
  const [stage, setStage] = useState('matrix');
  const [x, setX] = useState(168);
  const [sigma, setSigma] = useState(10);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
      {STAGES.map(([id, name]) => (
        <label key={id} style={{ marginRight: 10, whiteSpace: 'nowrap' }}>
          <input type="radio" checked={stage === id} onChange={() => setStage(id)} /> {name}
        </label>
      ))}
      <svg viewBox="0 0 300 120" width="100%" style={{ maxWidth: 450, display: 'block', border: '1px solid #ccc', background: '#fff', touchAction: 'none' }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setX(Math.round(((e.clientX - r.left) / r.width) * 300));
        }}>
        <filter id="goo" x="-20%" y="-50%" width="140%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={sigma} result="blur" />
          {(stage === 'matrix' || stage === 'atop') && (
            <feColorMatrix in="blur" type="matrix" result="goo"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />
          )}
          {stage === 'atop' && <feComposite in="SourceGraphic" in2="goo" operator="atop" />}
        </filter>
        <g filter={stage === 'source' ? undefined : 'url(#goo)'} fill="#e11d48">
          <circle cx="110" cy="60" r="30" />
          <circle cx={x} cy="60" r="20" />
        </g>
      </svg>
      <p>
        stdDeviation {sigma}{' '}
        <input type="range" min="0" max="20" value={sigma} onChange={(e) => setSigma(+e.target.value)} />
      </p>
      <p style={{ fontSize: 13, color: '#666' }}>
        Веди мышь (или палец) по картинке — маленький круг ездит за ней. Зазор между кругами: {Math.max(0, x - 160)}.
      </p>
    </div>
  );
}
`,
});

export const waveDemo = playground({
  id: 'sv-wave-demo',
  title: 'Шум и смещение: волна, стекло, ловушка с серым',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

export default function App() {
  const [scale, setScale] = useState(20);
  const [type, setType] = useState('fractalNoise');
  const [space, setSpace] = useState('sRGB');
  const [run, setRun] = useState(false);
  const noise = useRef(null);

  useEffect(() => {
    if (!run) return;
    let id;
    const frame = (now) => {
      const f = 0.03 + 0.01 * Math.sin(now / 600);
      noise.current.setAttribute('baseFrequency', '0.01 ' + f.toFixed(4));
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [run]);

  const art = (
    <>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={i * 40} width="20" height="120" fill="#0ea5e9" />
      ))}
      <text x="160" y="72" textAnchor="middle" fontSize="42" fontWeight="bold" fill="#111">СТЕКЛО</text>
    </>
  );

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 8 }}>
      <svg viewBox="0 0 320 120" width="100%" style={{ maxWidth: 480, display: 'block', border: '1px solid #ccc', background: '#fff' }}>
        <filter id="wave" x="-10%" y="-20%" width="120%" height="140%" colorInterpolationFilters={space}>
          {type === 'grey' ? (
            // «нейтральная» карта: сплошной серый #808080
            <feFlood floodColor="#808080" result="map" />
          ) : (
            <feTurbulence ref={noise} type={type} baseFrequency="0.01 0.03" numOctaves="2" seed="4" result="map" />
          )}
          <feDisplacementMap in="SourceGraphic" in2="map" scale={scale} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <g filter="url(#wave)">{art}</g>
      </svg>
      <p>
        scale {scale} <input type="range" min="0" max="60" value={scale} onChange={(e) => setScale(+e.target.value)} />{' '}
        <button onClick={() => setRun(!run)} disabled={type === 'grey'}>{run ? 'Стоп' : 'Анимировать'}</button>
      </p>
      <p>
        карта:{' '}
        <select value={type} onChange={(e) => { setType(e.target.value); setRun(false); }}>
          <option value="fractalNoise">шум fractalNoise (в среднем 0,5)</option>
          <option value="turbulence">шум turbulence (в среднем 0,25)</option>
          <option value="grey">сплошной серый #808080</option>
        </select>{' '}
        пространство цвета:{' '}
        <select value={space} onChange={(e) => setSpace(e.target.value)}>
          <option value="sRGB">sRGB</option>
          <option value="linearRGB">linearRGB (по умолчанию в SVG)</option>
        </select>
      </p>
    </div>
  );
}
`,
});

// ---------- Квизы ----------

export const originQuiz = quiz({
  id: 'sv-origin-quiz',
  level: 'M',
  question:
    'Квадрат <rect x="100" y="100" width="40" height="40"> внутри SVG 200×200 получил CSS transform: rotate(90deg), больше ничего. Где он окажется?',
  options: [
    {
      text: 'За левым краем SVG: поворот идёт вокруг точки (0, 0) всего рисунка, x станет от −140 до −100',
      correct: true,
      explain: 'У элементов внутри SVG начальное значение transform-origin — 0 0 области viewBox, а не центр фигуры. Поворот на 90° переносит точку (x, y) в (−y, x).',
    },
    { text: 'На месте, повернётся вокруг своего центра', explain: 'Так ведут себя HTML-блоки. Внутри SVG нужны transform-box: fill-box и transform-origin: center.' },
    { text: 'Повернётся вокруг своего левого верхнего угла', explain: 'Точка (100, 100) тут ни при чём: начало координат — угол всего рисунка.' },
    { text: 'Ничего не изменится: CSS transform на SVG-элементы не действует', explain: 'Действует во всех современных браузерах — только центр поворота непривычный.' },
  ],
});

export const clipEventsQuiz = quiz({
  id: 'sv-clip-events-quiz',
  level: 'M',
  question: 'Квадрат 100×100 обрезан до круга. Пользователь щёлкает в самый угол квадрата, за кругом. Что верно?',
  options: [
    {
      text: 'С clip-path щелчок проходит насквозь: квадрат его не получает',
      correct: true,
      explain: 'Обрезка меняет саму фигуру — и картинку, и область попадания.',
    },
    {
      text: 'С mask квадрат получает щелчок, хотя в этом месте он невидим',
      correct: true,
      explain: 'Маска меняет только прозрачность пикселей. Попадание считается по геометрии фигуры.',
    },
    { text: 'В обоих случаях щелчок достаётся квадрату', explain: 'При clip-path — нет.' },
    { text: 'В обоих случаях щелчок проходит насквозь', explain: 'При mask квадрат щелчок получает, даже если маска прячет его целиком.' },
  ],
});

export const regionQuiz = quiz({
  id: 'sv-filter-region-quiz',
  level: 'M',
  question:
    'Квадрат 100×100 с фильтром <feGaussianBlur stdDeviation="10">, у самого <filter> атрибутов x/y/width/height нет. Размытый край выглядит обрубленным по прямой. Почему?',
  options: [
    {
      text: 'Область фильтра по умолчанию выступает за фигуру на 10 % (здесь 10), а размытию нужно около трёх σ, то есть 30',
      correct: true,
      explain: 'Всё за областью фильтра отрезается. Решение: x="-50%" y="-50%" width="200%" height="200%".',
    },
    { text: 'stdDeviation слишком велик для браузера', explain: 'Ограничения тут нет: дело в области, в которой фильтр считает пиксели.' },
    { text: 'viewBox обрезает всё, что вышло за фигуру', explain: 'viewBox не обрезает рисунок, и фигура может стоять в середине холста.' },
    { text: 'Нужен color-interpolation-filters="sRGB"', explain: 'Этот атрибут влияет на цвета, а не на размер области.' },
  ],
});

export const greyShiftQuiz = quiz({
  id: 'sv-grey-shift-quiz',
  level: 'S',
  question:
    'feDisplacementMap с scale="20", картой служит feFlood flood-color="#808080" (середина, «не сдвигать»). Атрибут color-interpolation-filters не задан. Что будет?',
  options: [
    {
      text: 'Картинка съедет примерно на 6 единиц: фильтр считает в linearRGB, где #808080 — это 0,216, а не 0,5',
      correct: true,
      explain: '20 · (0,216 − 0,5) ≈ −5,7. С color-interpolation-filters="sRGB" значение остаётся 0,502 и сдвига нет (0,04).',
    },
    { text: 'Ничего: серый — ровно середина', explain: 'Середина — только в sRGB. По умолчанию значения карты сначала переводятся в линейные.' },
    { text: 'Картинка сдвинется на 10 — половину scale', explain: 'Так было бы при значении канала 0 или 1.' },
    { text: 'Картинка исчезнет', explain: 'Смещение конечно и мало.' },
  ],
});

export const techQuiz = quiz({
  id: 'sv-tech-choice-quiz',
  level: 'M',
  question: 'В каких из этих задач разумно начинать с SVG (а не с Canvas 2D или WebGL)?',
  options: [
    {
      text: 'Набор из 40 иконок, которые меняют цвет и размер вместе с текстом',
      correct: true,
      explain: 'Вектор, currentColor, элементы в DOM.',
    },
    {
      text: 'Схема офиса: 60 столов, на каждый можно навести мышь, нажать и дойти до него с клавиатуры',
      correct: true,
      explain: 'Объектов мало, а события, фокус и подписи для читалки каждый элемент получает сам.',
    },
    {
      text: 'Столбчатая диаграмма на 12 значений, которую печатают в отчёте',
      correct: true,
      explain: 'Мало элементов, на печати вектор остаётся резким.',
    },
    {
      text: '30 000 движущихся точек на карте',
      explain: 'Столько узлов DOM не успеть обновить за кадр. Canvas 2D, а при сотнях тысяч — WebGL.',
    },
    {
      text: 'Фоторедактор: фильтры по пикселям картинки 4000×3000',
      explain: 'Нужен доступ к пикселям (ImageData) или шейдеры: Canvas или WebGL.',
    },
    {
      text: 'Игра с сотнями спрайтов и эффектами на весь экран',
      explain: 'Растровые спрайты каждый кадр — Canvas или WebGL (PixiJS).',
    },
  ],
});

// ---------- Задачи ----------

export const maskValue = exercise({
  id: 'sv-mask-value',
  title: 'Насколько видно сквозь маску',
  level: 'J',
  starter: `
// Пиксель маски: fill = { r, g, b, a }; r, g, b — 0…255, a (непрозрачность) — 0…1.
// Верни число 0…1: насколько виден объект в этом месте.
// type 'luminance' (по умолчанию): яркость цвета, умноженная на a.
//   яркость = (0.2126 · r + 0.7152 · g + 0.0722 · b) / 255
// type 'alpha': только a, цвет не важен.
function maskValue(fill, type = 'luminance') {
  return 1;
}
`,
  solution: `
function maskValue(fill, type = 'luminance') {
  if (type === 'alpha') return fill.a;
  const luminance = (0.2126 * fill.r + 0.7152 * fill.g + 0.0722 * fill.b) / 255;
  return luminance * fill.a;
}
`,
  tests: `
const tPx = (r, g, b, a = 1) => ({ r, g, b, a });
it('белый показывает всё, чёрный прячет', () => {
  expect(maskValue(tPx(255, 255, 255))).toBeCloseTo(1, 6);
  expect(maskValue(tPx(0, 0, 0))).toBeCloseTo(0, 6);
});
it('серый #808080 — чуть больше половины', () => {
  expect(maskValue(tPx(128, 128, 128))).toBeCloseTo(0.502, 3);
});
it('зелёный «ярче» красного, а красный — синего', () => {
  expect(maskValue(tPx(255, 0, 0))).toBeCloseTo(0.2126, 4);
  expect(maskValue(tPx(0, 255, 0))).toBeCloseTo(0.7152, 4);
  expect(maskValue(tPx(0, 0, 255))).toBeCloseTo(0.0722, 4);
});
it('прозрачность умножается на яркость', () => {
  expect(maskValue(tPx(255, 255, 255, 0.5))).toBeCloseTo(0.5, 6);
  expect(maskValue(tPx(128, 128, 128, 0.5))).toBeCloseTo(0.251, 3);
});
it('тип alpha: цвет не важен', () => {
  expect(maskValue(tPx(0, 0, 0, 0.25), 'alpha')).toBe(0.25);
  expect(maskValue(tPx(0, 0, 0), 'alpha')).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два режима', text: 'У `<mask>` по умолчанию режим `luminance` (по яркости); режим `alpha` берёт только непрозрачность. Начни с короткой ветки.', code: `if (type === 'alpha') return fill.a;` },
      { title: 'Яркость', text: 'Три канала берутся с разными весами: глаз сильнее всего чувствует зелёный, слабее всего синий. Сумма весов равна 1, поэтому белый даёт ровно 255, а после деления — 1.', code: `const luminance = (0.2126 * fill.r + 0.7152 * fill.g + 0.0722 * fill.b) / 255;` },
      { title: 'Прозрачность', text: 'Полупрозрачный белый пропускает наполовину: яркость умножается на `a`.', code: `return luminance * fill.a;` },
    ],
    mistakes: [
      'Среднее `(r + g + b) / 3` — красный, зелёный и синий получат одинаковую видимость, а в браузере она различается в десять раз.',
      'Забыть `a`: `fill-opacity` у фигуры маски перестанет действовать.',
      'Забыть деление на 255 — вместо доли получится число до 255.',
    ],
  },
  hints: ['Режим `alpha` — одна строка.', 'Веса: 0.2126, 0.7152, 0.0722.'],
});

export const gooMatrix = exercise({
  id: 'sv-goo-matrix',
  title: 'Матрица «липкого» эффекта',
  level: 'M',
  starter: `
// feColorMatrix type="matrix" — 20 чисел, 4 строки по 5. Строка даёт один новый канал:
//   R' = m0·R + m1·G + m2·B + m3·A + m4
//   G' = m5·R + … + m9      B' = m10·R + … + m14      A' = m15·R + … + m19
// Все каналы — от 0 до 1; результат обрезается до 0…1.

// 1) gooMatrix(low, high): массив из 20 чисел. Цвет не меняется. Альфа A (непрозрачность):
//    при A ≤ low → 0, при A ≥ high → 1, между ними — по прямой.
//    A' = k · A + b; найди k и b из условий A' = 0 при A = low и A' = 1 при A = high.
function gooMatrix(low, high) {
  return [];
}

// 2) applyColorMatrix(m, [r, g, b, a]) → новый массив [r', g', b', a'], каждый обрезан до 0…1.
function applyColorMatrix(m, rgba) {
  return rgba;
}
`,
  solution: `
function gooMatrix(low, high) {
  const k = 1 / (high - low);
  const b = -low * k;
  return [
    1, 0, 0, 0, 0,
    0, 1, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, k, b,
  ];
}

function applyColorMatrix(m, rgba) {
  const [r, g, b, a] = rgba;
  return [0, 1, 2, 3].map((row) => {
    const i = row * 5;
    const v = m[i] * r + m[i + 1] * g + m[i + 2] * b + m[i + 3] * a + m[i + 4];
    return Math.min(1, Math.max(0, v));
  });
}
`,
  tests: `
const tClose = (a, b) => {
  expect(a.length).toBe(b.length);
  a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
};
it('пороги 7/18 и 8/18 дают знаменитые 18 и −7', () => {
  tClose(gooMatrix(7 / 18, 8 / 18), [1,0,0,0,0, 0,1,0,0,0, 0,0,1,0,0, 0,0,0,18,-7]);
});
it('другие пороги: 0,25 и 0,75 → 2 и −0,5', () => {
  tClose(gooMatrix(0.25, 0.75).slice(15), [0, 0, 0, 2, -0.5]);
});
it('матрица применяется построчно, свободный член прибавляется', () => {
  const m = [0,1,0,0,0, 0,0,1,0,0, 1,0,0,0,0, 0,0,0,0.5,0.25];
  tClose(applyColorMatrix(m, [0.1, 0.2, 0.3, 0.4]), [0.2, 0.3, 0.1, 0.45]);
});
it('каждая строка видит все четыре канала', () => {
  const m = [0.1,0.1,0.1,0.1,0, 0,0,0,1,0, 0,0,0,0,1, 1,1,0,0,0];
  tClose(applyColorMatrix(m, [0.1, 0.2, 0.3, 0.4]), [0.1, 0.4, 1, 0.3]);
});
it('результат обрезается до 0…1', () => {
  const m = gooMatrix(7 / 18, 8 / 18);
  tClose(applyColorMatrix(m, [0.9, 0.1, 0.3, 0.2]), [0.9, 0.1, 0.3, 0]);
  tClose(applyColorMatrix(m, [0.9, 0.1, 0.3, 0.8]), [0.9, 0.1, 0.3, 1]);
  tClose(applyColorMatrix(m, [0, 0, 0, 0.42]), [0, 0, 0, 0.56]);
});
it('входной массив не меняется', () => {
  const src = [0.5, 0.5, 0.5, 0.5];
  applyColorMatrix([2,0,0,0,0, 0,2,0,0,0, 0,0,2,0,0, 0,0,0,2,0], src);
  expect(src).toEqual([0.5, 0.5, 0.5, 0.5]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Прямая по двум точкам', text: 'Нужно `k · low + b = 0` и `k · high + b = 1`. Вычти первое из второго: `k · (high − low) = 1`.', code: `const k = 1 / (high - low);
const b = -low * k;` },
      { title: 'Цвет не трогаем', text: 'Первые три строки — «единичные»: единица стоит у своего канала. Меняется только четвёртая: `k` в столбце A, `b` в столбце свободного члена.' },
      { title: 'Применение', text: 'Строка `row` начинается с индекса `row * 5`. Четыре произведения плюс пятое число.', code: `const v = m[i] * r + m[i+1] * g + m[i+2] * b + m[i+3] * a + m[i+4];` },
      { title: 'Обрезка', text: 'Непрозрачность не бывает меньше 0 и больше 1. Без обрезки порог не работает: всё, что ниже `low`, должно стать ровно нулём.', code: `return Math.min(1, Math.max(0, v));` },
    ],
    mistakes: [
      'Поставить `k` в пятый столбец, а `b` в четвёртый — альфа перестаёт зависеть от размытия.',
      'Индекс `row * 4 + col`: в строке пять чисел, а не четыре.',
      'Не обрезать результат.',
    ],
  },
  hints: ['`k = 1 / (high − low)`.', '`b = −low · k`.'],
});

export const maskVsClipBug = exercise({
  id: 'sv-mask-vs-clip-bug',
  title: 'Перепутали clipPath и mask',
  kind: 'bug',
  level: 'M',
  env: 'react',
  starter: `
// Два компонента, оба ведут себя не так.
// 1) FadeImage: картинка должна плавно исчезать сверху вниз (вверху видна, внизу нет).
//    Сейчас никакого затухания: градиент ни на что не влияет.
// 2) RoundButton: круглая кнопка в квадрате 100×100. Выглядит верно, но щелчки по пустым углам
//    тоже нажимают её.
// Используй атрибуты clipPath / mask (в разметке — clip-path и mask). Градиенты и id оставь на useId.
import { useId } from 'react';

export function FadeImage() {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" width="120" height="120">
      <linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </linearGradient>
      <clipPath id={id + 'c'}>
        <rect width="100" height="100" fill={\`url(#\${id}g)\`} />
      </clipPath>
      <g data-testid="fade" clipPath={\`url(#\${id}c)\`}>
        <rect width="100" height="100" fill="#2563eb" />
        <circle cx="50" cy="50" r="30" fill="#facc15" />
      </g>
    </svg>
  );
}

export function RoundButton({ onPress }) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" width="120" height="120">
      <mask id={id + 'm'}>
        <circle cx="50" cy="50" r="50" fill="white" />
      </mask>
      <g data-testid="button" mask={\`url(#\${id}m)\`} onClick={onPress}>
        <rect width="100" height="100" fill="#e11d48" />
        <text x="50" y="56" textAnchor="middle" fill="white">Пуск</text>
      </g>
    </svg>
  );
}

export default function App() {
  return (
    <div>
      <FadeImage />
      <RoundButton onPress={() => console.log('нажали')} />
    </div>
  );
}
`,
  solution: `
import { useId } from 'react';

export function FadeImage() {
  const id = useId();
  // clipPath берёт только геометрию фигур, цвет и градиент ему безразличны.
  // Плавность даёт маска: яркость маски становится непрозрачностью.
  return (
    <svg viewBox="0 0 100 100" width="120" height="120">
      <linearGradient id={id + 'g'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="white" />
        <stop offset="1" stopColor="black" />
      </linearGradient>
      <mask id={id + 'm'}>
        <rect width="100" height="100" fill={\`url(#\${id}g)\`} />
      </mask>
      <g data-testid="fade" mask={\`url(#\${id}m)\`}>
        <rect width="100" height="100" fill="#2563eb" />
        <circle cx="50" cy="50" r="30" fill="#facc15" />
      </g>
    </svg>
  );
}

export function RoundButton({ onPress }) {
  const id = useId();
  // Маска только прячет пиксели; обрезка меняет и область попадания мыши.
  return (
    <svg viewBox="0 0 100 100" width="120" height="120">
      <clipPath id={id + 'c'}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>
      <g data-testid="button" clipPath={\`url(#\${id}c)\`} onClick={onPress}>
        <rect width="100" height="100" fill="#e11d48" />
        <text x="50" y="56" textAnchor="middle" fill="white">Пуск</text>
      </g>
    </svg>
  );
}

export default function App() {
  return (
    <div>
      <FadeImage />
      <RoundButton onPress={() => console.log('нажали')} />
    </div>
  );
}
`,
  tests: `
// Элемент по ссылке url(#id) — первый в документе с таким id
const tRef = (value) => {
  const m = /^url\\(["']?#(.+?)["']?\\)$/.exec(value || '');
  if (!m) return null;
  return [...document.querySelectorAll('[id]')].find((el) => el.id === m[1]) || null;
};
// Видимость, которую даёт стоп градиента: яркость × непрозрачность
const tStop = (stop) => {
  const c = (stop.getAttribute('stop-color') || 'black').trim().toLowerCase();
  const named = { white: '#ffffff', black: '#000000' };
  let hex = (named[c] || c).replace('#', '');
  if (hex.length === 3) hex = [...hex].map((h) => h + h).join('');
  expect(/^[0-9a-f]{6}$/.test(hex)).toBe(true);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const op = Number(stop.getAttribute('stop-opacity') ?? 1);
  return ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255) * op;
};
it('затухание: у картинки маска вместо обрезки', () => {
  render(<FadeImage />);
  const g = screen.getByTestId('fade');
  expect(g.getAttribute('clip-path')).toBe(null);
  const mask = tRef(g.getAttribute('mask'));
  expect(mask).not.toBe(null);
  expect(mask.tagName.toLowerCase()).toBe('mask');
});
it('затухание: в маске вертикальный градиент, вверху виден, внизу нет', () => {
  render(<FadeImage />);
  const mask = tRef(screen.getByTestId('fade').getAttribute('mask'));
  expect(mask).not.toBe(null);
  const shape = mask.querySelector('rect');
  const grad = tRef(shape.getAttribute('fill'));
  expect(grad).not.toBe(null);
  expect(grad.getAttribute('x2')).toBe('0');
  expect(grad.getAttribute('y2')).toBe('1');
  const stops = grad.querySelectorAll('stop');
  expect(tStop(stops[0])).toBeCloseTo(1, 2);
  expect(tStop(stops[stops.length - 1])).toBeCloseTo(0, 2);
});
it('кнопка: обрезана кругом, а не замаскирована', () => {
  render(<RoundButton onPress={() => {}} />);
  const g = screen.getByTestId('button');
  expect(g.getAttribute('mask')).toBe(null);
  const clip = tRef(g.getAttribute('clip-path'));
  expect(clip).not.toBe(null);
  expect(clip.tagName.toLowerCase()).toBe('clippath');
  const c = clip.querySelector('circle');
  expect([c.getAttribute('cx'), c.getAttribute('cy'), c.getAttribute('r')]).toEqual(['50', '50', '50']);
});
it('кнопка по-прежнему нажимается', () => {
  let n = 0;
  render(<RoundButton onPress={() => { n++; }} />);
  fireEvent.click(screen.getByText('Пуск'));
  expect(n).toBe(1);
});
it('два экземпляра на странице не делят id', () => {
  render(<div><FadeImage /><FadeImage /><RoundButton /><RoundButton /></div>);
  const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
  screen.getAllByTestId('fade').forEach((g) => {
    const mask = tRef(g.getAttribute('mask'));
    expect(mask).not.toBe(null);
    expect(g.parentElement.contains(mask)).toBe(true);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему нет затухания', text: '`clipPath` смотрит только на контур фигур: точка внутри — видна, снаружи — нет. Заливка, градиент и прозрачность внутри `<clipPath>` не читаются, поэтому прямоугольник 100×100 просто не обрезает ничего.' },
      { title: 'Маска с градиентом', text: 'Замени `<clipPath>` на `<mask>` и атрибут `clipPath` на `mask`. Белый верх градиента даёт видимость 1, чёрный низ — 0.', code: `<mask id={id + 'm'}>
  <rect width="100" height="100" fill={\`url(#\${id}g)\`} />
</mask>
<g mask={\`url(#\${id}m)\`}>…</g>` },
      { title: 'Почему нажимаются углы', text: 'Маска меняет только прозрачность пикселей: невидимый угол квадрата всё ещё часть фигуры и получает щелчок.' },
      { title: 'Обрезка для кнопки', text: '`clipPath` с кругом убирает углы и из картинки, и из области попадания.', code: `<clipPath id={id + 'c'}>
  <circle cx="50" cy="50" r="50" />
</clipPath>
<g clipPath={\`url(#\${id}c)\`} onClick={onPress}>…</g>` },
    ],
    mistakes: [
      'Оставить и `clipPath`, и `mask` на одном элементе «на всякий случай».',
      'Инвертировать градиент: чёрный сверху прячет верх.',
      'Заменить `useId` на строку `"fade-mask"` — второй экземпляр возьмёт чужую маску.',
    ],
  },
  hints: ['Что из двух умеет полутона?', 'Что из двух меняет область щелчка?'],
});

export const displaceTask = exercise({
  id: 'sv-displacement',
  title: '🔧 Свой feDisplacementMap',
  level: 'S',
  starter: `
// image и map — картинки одного размера: { width, height, data }, data — Uint8ClampedArray,
// 4 байта на пиксель (R, G, B, A), пиксель (x, y) начинается с (y · width + x) · 4.
// Верни НОВУЮ картинку того же размера. Для каждого пикселя (x, y):
//   cx = байт канала xChannel карты в точке (x, y), делённый на 255   (0…1)
//   cy = то же для канала yChannel
//   dx = scale · (cx − 0.5),   dy = scale · (cy − 0.5)
//   sx = Math.floor(x + 0.5 + dx),   sy = Math.floor(y + 0.5 + dy)
// и копируем в (x, y) пиксель image из точки (sx, sy). Если она за краем — пиксель прозрачный (0, 0, 0, 0).
// Каналы называются 'R', 'G', 'B', 'A'; по умолчанию оба — 'A', как в SVG.
function displace(image, map, scale, xChannel = 'A', yChannel = 'A') {
  return image;
}
`,
  solution: `
function displace(image, map, scale, xChannel = 'A', yChannel = 'A') {
  const CHANNEL = { R: 0, G: 1, B: 2, A: 3 };
  const { width, height } = image;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const dx = scale * (map.data[i + CHANNEL[xChannel]] / 255 - 0.5);
      const dy = scale * (map.data[i + CHANNEL[yChannel]] / 255 - 0.5);
      const sx = Math.floor(x + 0.5 + dx);
      const sy = Math.floor(y + 0.5 + dy);
      if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
      const s = (sy * width + sx) * 4;
      for (let c = 0; c < 4; c++) data[i + c] = image.data[s + c];
    }
  }
  return { width, height, data };
}
`,
  tests: `
// Картинка w×h: в пикселе (x, y) лежат (x, y, 7, 255) — по цвету видно, откуда он взят
const tImage = (w, h) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([x, y, 7, 255], (y * w + x) * 4);
  return { width: w, height: h, data };
};
// Карта: цвет пикселя задаёт функция
const tMap = (w, h, f) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(f(x, y), (y * w + x) * 4);
  return { width: w, height: h, data };
};
const tPx = (img, x, y) => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));
it('scale 0 — копия, новый объект и новый массив', () => {
  const img = tImage(4, 3);
  const out = displace(img, tMap(4, 3, () => [255, 0, 0, 255]), 0, 'R', 'G');
  expect(out).not.toBe(img);
  expect(out.data).not.toBe(img.data);
  expect(Array.from(out.data)).toEqual(Array.from(img.data));
  expect([out.width, out.height]).toEqual([4, 3]);
});
it('канал 255 берёт пиксель на scale/2 правее, канал 0 — выше', () => {
  const out = displace(tImage(8, 6), tMap(8, 6, () => [255, 0, 0, 255]), 4, 'R', 'G');
  expect(tPx(out, 1, 3)).toEqual([3, 1, 7, 255]);
});
it('128 — почти середина: ничего не сдвигается', () => {
  const img = tImage(8, 6);
  const out = displace(img, tMap(8, 6, () => [128, 128, 128, 255]), 20, 'R', 'G');
  expect(Array.from(out.data)).toEqual(Array.from(img.data));
});
it('за краем — прозрачный пиксель с каждой из четырёх сторон', () => {
  const img = tImage(5, 5);
  const right = displace(img, tMap(5, 5, () => [255, 128, 0, 255]), 4, 'R', 'G');
  expect(tPx(right, 3, 2)).toEqual([0, 0, 0, 0]);
  expect(tPx(right, 2, 2)).toEqual([4, 2, 7, 255]);
  const left = displace(img, tMap(5, 5, () => [0, 128, 0, 255]), 4, 'R', 'G');
  expect(tPx(left, 1, 2)).toEqual([0, 0, 0, 0]);
  expect(tPx(left, 2, 2)).toEqual([0, 2, 7, 255]);
  const down = displace(img, tMap(5, 5, () => [128, 255, 0, 255]), 4, 'R', 'G');
  expect(tPx(down, 2, 3)).toEqual([0, 0, 0, 0]);
  const up = displace(img, tMap(5, 5, () => [128, 0, 0, 255]), 4, 'R', 'G');
  expect(tPx(up, 2, 1)).toEqual([0, 0, 0, 0]);
});
it('сдвиг берётся из карты в каждой точке отдельно', () => {
  const map = tMap(8, 4, (x) => [x < 4 ? 255 : 0, 128, 0, 255]);
  const out = displace(tImage(8, 4), map, 2, 'R', 'G');
  expect(tPx(out, 1, 0)[0]).toBe(2);
  expect(tPx(out, 6, 0)[0]).toBe(5);
});
it('дробный сдвиг: центр пикселя x + 0,5 плюс dx, потом вниз', () => {
  // 200/255 − 0,5 = 0,284; · 10 = 2,84 → floor(x + 3,34) = x + 3
  // 160/255 − 0,5 = 0,127; · 10 = 1,27 → floor(y + 1,77) = y + 1
  const out = displace(tImage(10, 10), tMap(10, 10, () => [200, 160, 0, 255]), 10, 'R', 'G');
  expect(tPx(out, 2, 2)).toEqual([5, 3, 7, 255]);
});
it('каналы по умолчанию — A, выбираются любые', () => {
  const map = tMap(8, 8, () => [255, 255, 255, 0]);
  expect(tPx(displace(tImage(8, 8), map, 4), 4, 4)).toEqual([2, 2, 7, 255]);
  expect(tPx(displace(tImage(8, 8), map, 4, 'B', 'A'), 4, 4)).toEqual([6, 2, 7, 255]);
});
it('исходная картинка не меняется', () => {
  const img = tImage(4, 4);
  const copy = Array.from(img.data);
  displace(img, tMap(4, 4, () => [255, 255, 255, 255]), 2, 'R', 'G');
  expect(Array.from(img.data)).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идём по результату', text: 'Цикл по пикселям **новой** картинки: для каждого спрашиваем «откуда взять цвет». Так не остаётся дыр: каждый пиксель результата заполнен ровно один раз.' },
      { title: 'Новый массив', text: 'Писать в исходный нельзя: следующий пиксель мог бы прочитать уже сдвинутое значение. `Uint8ClampedArray` заполнен нулями — это и есть прозрачный пиксель.', code: `const data = new Uint8ClampedArray(width * height * 4);` },
      { title: 'Сдвиг из карты', text: 'Номер канала — 0…3 по букве. Байт делим на 255 и вычитаем 0,5: середина не двигает, края двигают на ±scale/2.', code: `const dx = scale * (map.data[i + CHANNEL[xChannel]] / 255 - 0.5);` },
      { title: 'Откуда брать', text: 'Центр пикселя — `x + 0.5`; прибавляем сдвиг и берём целую часть — номер пикселя, в который попала точка.', code: `const sx = Math.floor(x + 0.5 + dx);` },
      { title: 'Край', text: 'Проверяем все четыре границы **до** вычисления индекса: `sx = width` дал бы пиксель из начала следующей строки. По вертикали выход за массив случайно даёт нули (`undefined` в типизированном массиве превращается в 0), но полагаться на это не стоит.', code: `if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;` },
    ],
    mistakes: [
      'Идти по исходной картинке и «разбрасывать» пиксели — в результате дыры.',
      'Проверять только `s < 0 || s >= data.length` — выход за правый край заворачивается на другую строку.',
      '`Math.floor(x + dx)` без `+ 0.5` — при любом малом отрицательном сдвиге пиксель уезжает на соседний.',
    ],
  },
  hints: ['Таблица `{ R: 0, G: 1, B: 2, A: 3 }`.', 'Сначала проверь `sx`, `sy`, потом считай индекс источника.'],
});
