import { exercise, playground, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const iconDemo = playground({
  id: 'sv-icon-demo',
  title: 'Иконки: symbol, use, currentColor и доступность',
  env: 'react',
  code: `
import { useId, useState } from 'react';

// Спрайт: каждая иконка — <symbol> со своим viewBox, на странице — <use href="#id">.
// Цвет иконки берётся из CSS color родителя (fill="currentColor"), размер — из width/height.
function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <symbol id="i-heart" viewBox="0 0 24 24">
        <path fill="currentColor" d="M12 21 L3.5 12.5 A5 5 0 0 1 12 5.5 A5 5 0 0 1 20.5 12.5 Z" />
      </symbol>
      <symbol id="i-check" viewBox="0 0 24 24">
        <path fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" d="M4 12.5 l5 5 L20 6.5" />
      </symbol>
    </svg>
  );
}

function Icon({ name, size = 24, label }) {
  // Иконка с подписью — картинка (role="img" + <title>); без подписи — украшение, скрыта от читалки.
  const titleId = useId();
  return (
    <svg width={size} height={size} role={label ? 'img' : undefined} aria-hidden={label ? undefined : true}
         aria-labelledby={label ? titleId : undefined}>
      {label && <title id={titleId}>{label}</title>}
      <use href={'#i-' + name} />
    </svg>
  );
}

// Свой градиент у каждого значка: id из useId, иначе второй значок возьмёт градиент первого.
function Badge({ from, to }) {
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" width="48" height="48" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={'url(#' + id + ')'} />
    </svg>
  );
}

export default function App() {
  const [size, setSize] = useState(24);
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 12 }}>
      <Sprite />
      <p style={{ color: '#e11d48' }}>
        <Icon name="heart" size={size} label="Нравится" /> color: #e11d48
      </p>
      <p style={{ color: '#16a34a' }}>
        <Icon name="check" size={size} /> та же иконка-галочка, без подписи (украшение)
      </p>
      <label>
        размер {size}px{' '}
        <input type="range" min="12" max="96" value={size} onChange={(e) => setSize(+e.target.value)} />
      </label>
      <p style={{ fontSize: 13, color: '#666' }}>
        Размер меняется без потери чёткости: viewBox 0 0 24 24 растягивается на любые width и height.
      </p>
      <div>
        <Badge from="#f97316" to="#facc15" />
        <Badge from="#2563eb" to="#22d3ee" />
        <Badge from="#9333ea" to="#f472b6" />
      </div>
    </div>
  );
}
`,
});

// ---------- Квизы ----------

export const viewBoxQuiz = quiz({
  id: 'sv-viewbox-quiz',
  level: 'M',
  question:
    '<svg width="300" height="150" viewBox="0 0 100 100"> — без preserveAspectRatio. Где окажется точка (100, 100) рисунка, в пикселях элемента?',
  options: [
    {
      text: '(225, 150): масштаб min(3; 1,5) = 1,5, рисунок 150×150 стоит по центру — сдвиг (300 − 150) / 2 = 75',
      correct: true,
      explain: 'По умолчанию xMidYMid meet: один масштаб — меньший из двух, свободное место делится пополам.',
    },
    { text: '(300, 150): viewBox растягивается на всю область', explain: 'Так было бы при preserveAspectRatio="none" — пропорции ломаются.' },
    { text: '(150, 150): рисунок прижат к левому краю', explain: 'Это xMinYMid meet. По умолчанию выравнивание по центру.' },
    { text: '(300, 300): масштаб — больший из двух, 3', explain: 'Больший масштаб берёт slice, а по умолчанию meet.' },
  ],
});

export const arcFlagsQuiz = quiz({
  id: 'sv-arc-flags-quiz',
  level: 'M',
  question: 'M 10 50 A 40 40 0 0 1 90 50 — какая получится дуга (ось y вниз)?',
  options: [
    {
      text: 'Верхняя полуокружность с центром (50, 50): sweep = 1 — по часовой на экране, слева через верх направо',
      correct: true,
      explain: 'Хорда 80 = 2 · 40, эллипс ровно один, обе дуги — половины. sweep 1 — в сторону роста угла, а при y вниз это по часовой.',
    },
    { text: 'Нижняя полуокружность', explain: 'Это sweep = 0: против часовой на экране.' },
    { text: 'Ничего не нарисуется: радиус меньше хорды', explain: 'Радиус 40 — ровно половина хорды 80; даже если бы был меньше, браузер увеличил бы радиус сам.' },
    { text: 'Большая дуга на 270°, потому что large-arc = 0', explain: 'large-arc = 0 — меньшая из двух дуг. Здесь обе по 180°.' },
  ],
});

// ---------- Задачи ----------

export const viewBoxToScreen = exercise({
  id: 'sv-viewbox-to-screen',
  title: 'Где окажется точка',
  level: 'M',
  starter: `
// <svg width={width} height={height} viewBox="vb.x vb.y vb.w vb.h" preserveAspectRatio="{align} {meetOrSlice}">
// Верни функцию, которая переводит точку рисунка (x, y) в пиксели элемента: [px, py].
// align — 'none' или одно из 9: 'xMinYMin', 'xMidYMid', 'xMaxYMax', …; meetOrSlice — 'meet' или 'slice'.
// 1) масштабы sx = width / vb.w, sy = height / vb.h;
// 2) не 'none': оба = меньший (meet) или больший (slice);
// 3) сдвиг: tx = −vb.x · sx (то же по y); плюс свободное место (width − vb.w · sx): xMid — половина, xMax — всё.
function viewBoxToScreen(vb, width, height, align = 'xMidYMid', meetOrSlice = 'meet') {
  const sx = width / vb.w;
  const sy = height / vb.h;
  return (x, y) => [x * sx, y * sy];
}
`,
  solution: `
function viewBoxToScreen(vb, width, height, align = 'xMidYMid', meetOrSlice = 'meet') {
  let sx = width / vb.w;
  let sy = height / vb.h;
  if (align !== 'none') {
    sx = sy = meetOrSlice === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy);
  }
  let tx = -vb.x * sx;
  let ty = -vb.y * sy;
  const freeX = width - vb.w * sx;
  const freeY = height - vb.h * sy;
  if (align.includes('xMid')) tx += freeX / 2;
  if (align.includes('xMax')) tx += freeX;
  if (align.includes('YMid')) ty += freeY / 2;
  if (align.includes('YMax')) ty += freeY;
  return (x, y) => [x * sx + tx, y * sy + ty];
}
`,
  tests: `
const tVb = { x: 0, y: 0, w: 100, h: 100 };
const tNear = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
it('по умолчанию (xMidYMid meet): 300×150 — масштаб 1,5, рисунок по центру', () => {
  const f = viewBoxToScreen(tVb, 300, 150);
  expect(tNear(f(0, 0), [75, 0])).toBe(true);
  expect(tNear(f(100, 100), [225, 150])).toBe(true);
});
it('none — растягивает: масштабы 3 и 1,5', () => {
  expect(tNear(viewBoxToScreen(tVb, 300, 150, 'none')(100, 100), [300, 150])).toBe(true);
});
it('slice — больший масштаб, лишнее уходит за край поровну', () => {
  const f = viewBoxToScreen(tVb, 300, 150, 'xMidYMid', 'slice');
  expect(tNear(f(0, 0), [0, -75])).toBe(true);
  expect(tNear(f(50, 50), [150, 75])).toBe(true);
});
it('xMaxYMin и xMinYMax прижимают к краям', () => {
  expect(tNear(viewBoxToScreen(tVb, 300, 150, 'xMaxYMin')(0, 0), [150, 0])).toBe(true);
  expect(tNear(viewBoxToScreen(tVb, 150, 300, 'xMinYMax')(0, 0), [0, 150])).toBe(true);
  expect(tNear(viewBoxToScreen(tVb, 150, 300, 'xMinYMid')(0, 0), [0, 75])).toBe(true);
});
it('начало viewBox не в нуле: точка (vb.x, vb.y) встаёт в угол рисунка', () => {
  const vb = { x: -10, y: 20, w: 200, h: 100 };
  // 120×240: масштаб min(0,6; 2,4) = 0,6, рисунок 120×60, свободно 180 по y
  const f = viewBoxToScreen(vb, 120, 240);
  expect(tNear(f(-10, 20), [0, 90])).toBe(true);
  expect(tNear(f(190, 120), [120, 150])).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два масштаба', text: 'Ширина области делится на ширину `viewBox`, высота — на высоту: сколько пикселей в одной единице рисунка по каждой оси.' },
      { title: 'Сохранить пропорции', text: 'Если не `none`, масштаб должен быть один. `meet` — меньший: рисунок помещается целиком, по краям поля. `slice` — больший: заполняет всё, лишнее обрезается.', code: `sx = sy = meetOrSlice === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy);` },
      { title: 'Сдвиг', text: 'Сначала начало `viewBox` должно встать в угол: `tx = −vb.x · sx`. Потом свободное место `width − vb.w · sx` (у `slice` оно отрицательное) раздаётся по выравниванию: `xMin` — 0, `xMid` — половина, `xMax` — всё.' },
    ],
    mistakes: [
      'Забыть `−vb.x · sx`: `viewBox="-10 20 …"` тогда съезжает.',
      'Взять `Math.max` для `meet` — рисунок вылезет за края.',
      'Проверять `align === "xMid"` — значение склеено из двух частей, нужен `includes`.',
    ],
  },
  hints: ['Свободное место по x: `width - vb.w * sx`.', '`align.includes("xMid")` → `tx += freeX / 2`.'],
});

export const parsePathTask = exercise({
  id: 'sv-parse-path',
  title: 'Разбор атрибута d',
  level: 'M',
  starter: `
// Разбери строку пути SVG в список команд [{ cmd: 'M', args: [10, 20] }, …].
// Правила (как у браузера):
// - команды: M L H V C S Q T A Z (заглавные — абсолютные, строчные — относительные), cmd сохраняет регистр;
// - число аргументов: M L T — 2, H V — 1, C — 6, S Q — 4, A — 7, Z — 0;
// - разделители — пробелы и запятые, а можно и без них: "10-5" — это 10 и −5, "1.5.5" — 1.5 и .5, есть 2e1;
// - аргументы повторяются без буквы: "L 1 2 3 4" — две команды L; после M (m) повторы — это L (l);
// - флаги дуги (4-й и 5-й аргументы A) — одна цифра 0 или 1, могут идти слитно: "a5 5 0 1010 10".
function parsePath(d) {
  return [];
}
`,
  solution: `
function parsePath(d) {
  const ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  const out = [];
  let i = 0;
  const skip = () => { while (i < d.length && /[\\s,]/.test(d[i])) i++; };
  const num = () => {
    skip();
    const m = /^[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?/.exec(d.slice(i));
    if (!m) throw new Error('ожидалось число в позиции ' + i);
    i += m[0].length;
    return Number(m[0]);
  };
  const flag = () => {
    skip();
    const c = d[i];
    if (c !== '0' && c !== '1') throw new Error('ожидался флаг в позиции ' + i);
    i++;
    return Number(c);
  };
  skip();
  while (i < d.length) {
    const c = d[i++];
    const n = ARITY[c.toUpperCase()];
    if (n === undefined) throw new Error('неизвестная команда ' + c);
    if (n === 0) { out.push({ cmd: c, args: [] }); skip(); continue; }
    let cmd = c;
    do {
      const args = [];
      for (let k = 0; k < n; k++) args.push(cmd.toUpperCase() === 'A' && (k === 3 || k === 4) ? flag() : num());
      out.push({ cmd, args });
      if (cmd === 'M') cmd = 'L';
      if (cmd === 'm') cmd = 'l';
      skip();
    } while (i < d.length && /[\\d+.-]/.test(d[i]));
  }
  return out;
}
`,
  tests: `
it('простая команда и Z', () => {
  expect(parsePath('M10 20 L30 40 Z')).toEqual([
    { cmd: 'M', args: [10, 20] }, { cmd: 'L', args: [30, 40] }, { cmd: 'Z', args: [] },
  ]);
});
it('запятые, лишние пробелы, H и V', () => {
  expect(parsePath('  M 1,2   h 5 V-3 ')).toEqual([
    { cmd: 'M', args: [1, 2] }, { cmd: 'h', args: [5] }, { cmd: 'V', args: [-3] },
  ]);
});
it('числа без разделителей: минус, вторая точка, экспонента', () => {
  expect(parsePath('M10-5L1.5.5 2e1-1E-1')).toEqual([
    { cmd: 'M', args: [10, -5] }, { cmd: 'L', args: [1.5, 0.5] }, { cmd: 'L', args: [20, -0.1] },
  ]);
});
it('повторы: после M — L, после m — l, после C — снова C', () => {
  expect(parsePath('m0 0 5 5 10 0').map((c) => c.cmd)).toEqual(['m', 'l', 'l']);
  expect(parsePath('M0 0 C1 1 2 2 3 3 4 4 5 5 6 6').map((c) => c.cmd)).toEqual(['M', 'C', 'C']);
});
it('флаги дуги слитно', () => {
  expect(parsePath('M0 0a5 5 0 1010 10')).toEqual([
    { cmd: 'M', args: [0, 0] }, { cmd: 'a', args: [5, 5, 0, 1, 0, 10, 10] },
  ]);
  expect(parsePath('A 5 5 30 0,1 7 8')[0].args).toEqual([5, 5, 30, 0, 1, 7, 8]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Читаем по символу', text: 'Указатель `i` идёт по строке. Буква — новая команда, дальше нужное число аргументов. Пробелы и запятые пропускаем перед каждым числом.' },
      { title: 'Число регуляркой с текущего места', text: 'Регулярка `^[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?` забирает самое длинное число и останавливается на второй точке или на минусе — это и есть правило слитных чисел.', code: `const m = /^[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?/.exec(d.slice(i));` },
      { title: 'Повторы и флаги', text: 'После набора аргументов: если дальше снова число — та же команда ещё раз (у `M` — уже `L`). Флаги дуги — ровно одна цифра, иначе `1010` прочиталось бы одним числом.' },
    ],
    mistakes: [
      '`d.split(/[ ,]/)` — ломается на `10-5` и `1.5.5`.',
      'Флаг дуги читать как обычное число — `"1010"` станет 1010.',
      'Повтор после `m` считать `m` — каждая следующая пара станет новым подпутём.',
    ],
  },
  hints: ['Таблица `{ M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }`.', 'Цикл `do { …аргументы… } while (дальше число)`.'],
});

export const toAbsoluteTask = exercise({
  id: 'sv-to-absolute',
  title: 'Все команды — абсолютные',
  level: 'M',
  starter: `
// На входе — список команд, как из parsePath: [{ cmd: 'm', args: [10, 10] }, …].
// Верни такой же список, но все команды заглавные, а координаты — абсолютные.
// Текущая точка (x, y) — конец прошлой команды, в начале (0, 0).
// - строчная команда: к каждой паре координат прибавить (x, y); h — только x, v — только y;
// - у a сдвигаются только две последние (конец дуги), радиусы, поворот и флаги — нет;
// - Z возвращает текущую точку в начало подпути (точку последней M).
function toAbsolute(cmds) {
  return cmds.map(({ cmd, args }) => ({ cmd: cmd.toUpperCase(), args }));
}
`,
  solution: `
function toAbsolute(cmds) {
  let x = 0, y = 0, sx = 0, sy = 0;
  return cmds.map(({ cmd, args }) => {
    const C = cmd.toUpperCase();
    const a = [...args];
    if (cmd !== C) {
      if (C === 'H') a[0] += x;
      else if (C === 'V') a[0] += y;
      else if (C === 'A') { a[5] += x; a[6] += y; }
      else for (let k = 0; k < a.length; k += 2) { a[k] += x; a[k + 1] += y; }
    }
    if (C === 'Z') { x = sx; y = sy; }
    else if (C === 'H') x = a[0];
    else if (C === 'V') y = a[0];
    else { x = a[a.length - 2]; y = a[a.length - 1]; }
    if (C === 'M') { sx = x; sy = y; }
    return { cmd: C, args: a };
  });
}
`,
  tests: `
it('l, h, v копят текущую точку', () => {
  expect(toAbsolute([
    { cmd: 'm', args: [10, 10] }, { cmd: 'l', args: [5, 0] }, { cmd: 'h', args: [-10] }, { cmd: 'v', args: [7] },
  ])).toEqual([
    { cmd: 'M', args: [10, 10] }, { cmd: 'L', args: [15, 10] }, { cmd: 'H', args: [5] }, { cmd: 'V', args: [17] },
  ]);
});
it('у кривых сдвигаются все пары, конец — последняя пара', () => {
  expect(toAbsolute([
    { cmd: 'M', args: [100, 100] }, { cmd: 'c', args: [10, 0, 20, 10, 30, 30] }, { cmd: 'q', args: [5, 5, 10, 0] },
  ])).toEqual([
    { cmd: 'M', args: [100, 100] }, { cmd: 'C', args: [110, 100, 120, 110, 130, 130] }, { cmd: 'Q', args: [135, 135, 140, 130] },
  ]);
});
it('у дуги — только конец', () => {
  expect(toAbsolute([{ cmd: 'M', args: [10, 20] }, { cmd: 'a', args: [5, 6, 30, 1, 0, 10, 0] }])[1])
    .toEqual({ cmd: 'A', args: [5, 6, 30, 1, 0, 20, 20] });
});
it('Z возвращает в начало подпути', () => {
  expect(toAbsolute([
    { cmd: 'M', args: [0, 0] }, { cmd: 'm', args: [10, 10] }, { cmd: 'l', args: [5, 0] }, { cmd: 'z', args: [] }, { cmd: 'l', args: [0, 3] },
  ]).at(-1)).toEqual({ cmd: 'L', args: [10, 13] });
});
it('входной список не меняется', () => {
  const src = [{ cmd: 'm', args: [1, 1] }, { cmd: 'l', args: [1, 1] }];
  toAbsolute(src);
  expect(src[1].args).toEqual([1, 1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние', text: 'Нужны текущая точка `(x, y)` и начало подпути `(sx, sy)` — его запоминает каждая `M`, к нему возвращает `Z`.' },
      { title: 'Сдвиг по типу команды', text: 'Обычные команды — пары координат, сдвигаем каждую. `H`/`V` — одно число по своей оси. У `A` пары только в конце: первые пять — радиусы, поворот и флаги.', code: `else if (C === 'A') { a[5] += x; a[6] += y; }` },
      { title: 'Новая текущая точка', text: 'После сдвига: у `H` меняется только x, у `V` — только y, у `Z` — начало подпути, у остальных — последняя пара.' },
    ],
    mistakes: [
      'Сдвигать радиусы дуги — дуга раздувается.',
      'После `z` оставить текущую точку на последней `l`.',
      'Менять `args` на месте — портится входной список.',
    ],
  },
  hints: ['Копия `const a = [...args]`.', 'Начало подпути запоминать после пересчёта `M`.'],
});

export const arcCenterTask = exercise({
  id: 'sv-arc-center',
  title: '🔧 Центр дуги по флагам',
  level: 'S',
  starter: `
// Дуга "M x1 y1 A rx ry rotation large sweep x2 y2". Найди центр эллипса и углы — так делает браузер
// перед отрисовкой (спецификация SVG, «преобразование из конечных точек в центр»). Верни
// { cx, cy, rx, ry, theta1, dtheta } — радиусы после исправления, начальный угол и размах в радианах,
// или null, если концы совпадают или радиус 0 (тогда рисуется прямая или ничего).
// Шаги (φ — rotation в радианах):
// 1) повернуть полухорду на −φ: x' = cos φ·(x1−x2)/2 + sin φ·(y1−y2)/2, y' = −sin φ·(x1−x2)/2 + cos φ·(y1−y2)/2;
// 2) λ = x'²/rx² + y'²/ry²; если λ > 1 — радиусы малы, умножить оба на √λ;
// 3) k = ±√((rx²ry² − rx²y'² − ry²x'²) / (rx²y'² + ry²x'²)) (под корнем не меньше 0), знак «−», если large === sweep;
//    cx' = k·rx·y'/ry, cy' = −k·ry·x'/rx;
// 4) центр: cx = cos φ·cx' − sin φ·cy' + (x1+x2)/2, cy = sin φ·cx' + cos φ·cy' + (y1+y2)/2;
// 5) u = ((x'−cx')/rx, (y'−cy')/ry), v = ((−x'−cx')/rx, (−y'−cy')/ry); theta1 — угол от (1, 0) до u,
//    dtheta — от u до v (угол между векторами: Math.atan2(ux·vy − uy·vx, ux·vx + uy·vy));
//    sweep 0 и dtheta > 0 → dtheta −= 2π; sweep 1 и dtheta < 0 → dtheta += 2π.
function arcCenter(x1, y1, rx, ry, rotation, large, sweep, x2, y2) {
  return null;
}
`,
  solution: `
function arcCenter(x1, y1, rx, ry, rotation, large, sweep, x2, y2) {
  if ((x1 === x2 && y1 === y2) || rx === 0 || ry === 0) return null;
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const phi = (rotation * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = cos * dx + sin * dy;
  const yp = -sin * dx + cos * dy;
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const den = rx * rx * yp * yp + ry * ry * xp * xp;
  let k = Math.sqrt(Math.max(0, num / den));
  if (large === sweep) k = -k;
  const cxp = (k * rx * yp) / ry;
  const cyp = (-k * ry * xp) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const ux = (xp - cxp) / rx, uy = (yp - cyp) / ry;
  const vx = (-xp - cxp) / rx, vy = (-yp - cyp) / ry;
  const theta1 = ang(1, 0, ux, uy);
  let dtheta = ang(ux, uy, vx, vy);
  if (!sweep && dtheta > 0) dtheta -= 2 * Math.PI;
  if (sweep && dtheta < 0) dtheta += 2 * Math.PI;
  return { cx, cy, rx, ry, theta1, dtheta };
}
`,
  tests: `
// Точка эллипса при угле θ — чтобы проверить, что дуга начинается и кончается где надо
const tAt = (a, rot, th) => {
  const p = (rot * Math.PI) / 180;
  const ex = a.rx * Math.cos(th), ey = a.ry * Math.sin(th);
  return [a.cx + Math.cos(p) * ex - Math.sin(p) * ey, a.cy + Math.sin(p) * ex + Math.cos(p) * ey];
};
const tClose = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
it('полуокружность: центр посередине хорды, sweep 1 — размах +π', () => {
  const a = arcCenter(10, 50, 40, 40, 0, 0, 1, 90, 50);
  expect(tClose([a.cx, a.cy], [50, 50])).toBe(true);
  expect(a.dtheta).toBeCloseTo(Math.PI, 6);
  expect(arcCenter(10, 50, 40, 40, 0, 0, 0, 90, 50).dtheta).toBeCloseTo(-Math.PI, 6);
});
it('четыре флага: два центра по разные стороны хорды, малая и большая дуги', () => {
  const r = [[0, 0], [0, 1], [1, 0], [1, 1]].map(([L, S]) => arcCenter(60, 70, 50, 35, 0, L, S, 140, 70));
  expect(r[0].cy).toBeCloseTo(r[3].cy, 6); // L=0,S=0 и L=1,S=1 — один эллипс
  expect(r[1].cy).toBeCloseTo(r[2].cy, 6);
  expect(r[0].cy).not.toBeCloseTo(r[1].cy, 1);
  for (const [i, L] of [[0, 0], [1, 0], [2, 1], [3, 1]]) expect(Math.abs(r[i].dtheta) > Math.PI).toBe(L === 1);
});
it('начало и конец дуги лежат в заданных точках (с поворотом эллипса)', () => {
  for (const [L, S] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const a = arcCenter(10, 10, 30, 60, 30, L, S, 80, 70);
    expect(tClose(tAt(a, 30, a.theta1), [10, 10])).toBe(true);
    expect(tClose(tAt(a, 30, a.theta1 + a.dtheta), [80, 70])).toBe(true);
  }
});
it('малые радиусы растут: из (0, 0) в (100, 0) радиусом 5 — окружность радиуса 50', () => {
  const a = arcCenter(0, 0, 5, 5, 0, 0, 1, 100, 0);
  expect(a.rx).toBeCloseTo(50, 6);
  expect(tClose([a.cx, a.cy], [50, 0])).toBe(true);
});
it('null: концы совпали или радиус 0', () => {
  expect(arcCenter(5, 5, 10, 10, 0, 0, 1, 5, 5)).toBe(null);
  expect(arcCenter(0, 0, 0, 10, 0, 0, 1, 5, 5)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Убрать поворот и сдвиг', text: 'Переносим середину хорды в начало координат и поворачиваем на −φ: теперь эллипс «прямой», и формулы проще. `(x′, y′)` — половина хорды в этих координатах.' },
      { title: 'Радиусы могли не достать', text: '`λ > 1` значит: эллипс таких радиусов не проходит через обе точки. Браузер не падает, а раздувает оба радиуса в `√λ` раз — ровно до касания, тогда центр в середине хорды и дуг остаётся две.' },
      { title: 'Какой из двух центров', text: 'Центры симметричны относительно хорды: `k` и `−k`. Знак выбирают флаги: когда `large === sweep`, центр по другую сторону.', code: `let k = Math.sqrt(Math.max(0, num / den));
if (large === sweep) k = -k;` },
      { title: 'Углы', text: 'Начальный угол — от оси x до вектора «центр → начало», размах — от него до «центр → конец». `atan2` даёт угол от −π до π; флаг `sweep` выбирает направление, поэтому подправляем на 2π.' },
    ],
    mistakes: [
      'Углы поворота в градусах подставить в `Math.cos`.',
      'Не проверить `λ` — корень из отрицательного даёт `NaN`.',
      'Перепутать знак `k`: дуга нарисуется на другом эллипсе.',
    ],
  },
  hints: ['Начни с `rotation = 0`: тогда `x′ = (x1 − x2) / 2`, `y′ = (y1 − y2) / 2`.', 'Под корнем `Math.max(0, …)` — из-за округления при `λ` ровно 1.'],
});

export const sharedIdBug = exercise({
  id: 'sv-shared-id-bug',
  title: 'Все значки одного цвета',
  kind: 'bug',
  level: 'M',
  env: 'react',
  starter: `
// Значок — круг с градиентом from → to. На странице три значка разных цветов,
// но все три рисуются цветами ПЕРВОГО. Найди и исправь (тесты ищут градиент по ссылке fill).
export function Badge({ from, to }) {
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" data-testid="badge">
      <defs>
        <linearGradient id="badge-gradient">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill="url(#badge-gradient)" />
    </svg>
  );
}

export default function App() {
  return (
    <div>
      <Badge from="#f97316" to="#facc15" />
      <Badge from="#2563eb" to="#22d3ee" />
      <Badge from="#9333ea" to="#f472b6" />
    </div>
  );
}
`,
  solution: `
import { useId } from 'react';

export function Badge({ from, to }) {
  // id в документе общий для всех SVG: url(#…) находит ПЕРВЫЙ элемент с таким id.
  // useId даёт каждому экземпляру свой, одинаковый на сервере и в браузере.
  const id = useId();
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" data-testid="badge">
      <defs>
        <linearGradient id={id}>
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18" fill={\`url(#\${id})\`} />
    </svg>
  );
}

export default function App() {
  return (
    <div>
      <Badge from="#f97316" to="#facc15" />
      <Badge from="#2563eb" to="#22d3ee" />
      <Badge from="#9333ea" to="#f472b6" />
    </div>
  );
}
`,
  tests: `
// Как браузер ищет ссылку: url(#x) — первый элемент документа с id="x"
const tGradientOf = (svg) => {
  const ref = svg.querySelector('circle').getAttribute('fill');
  const m = /^url\\(#(.+)\\)$/.exec(ref);
  expect(m).not.toBe(null);
  const all = [...document.querySelectorAll('linearGradient')].filter((g) => g.id === m[1]);
  return all[0];
};
it('каждый значок ссылается на свой градиент с первым цветом своего from', () => {
  render(<App />);
  const badges = screen.getAllByTestId('badge');
  expect(badges.length).toBe(3);
  const want = ['#f97316', '#2563eb', '#9333ea'];
  badges.forEach((b, i) => {
    const g = tGradientOf(b);
    expect(b.contains(g)).toBe(true);
    expect(g.querySelector('stop').getAttribute('stop-color')).toBe(want[i]);
  });
});
it('id градиентов на странице не повторяются', () => {
  render(<App />);
  const ids = [...document.querySelectorAll('linearGradient')].map((g) => g.id);
  expect(new Set(ids).size).toBe(ids.length);
});
it('один значок отдельно тоже работает', () => {
  render(<Badge from="#000000" to="#ffffff" />);
  const g = tGradientOf(screen.getByTestId('badge'));
  expect(g.querySelector('stop').getAttribute('stop-color')).toBe('#000000');
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему цвет чужой', text: 'Все `<svg>` на странице живут в одном документе, и `id` в нём должен быть уникальным. `fill="url(#badge-gradient)"` ищет первый элемент с этим `id` — градиент первого значка.' },
      { title: 'Уникальный id', text: '`useId()` возвращает строку, уникальную для каждого экземпляра компонента и одинаковую при серверном рендере и гидратации (счётчик `Math.random` дал бы расхождение).', code: `const id = useId();
<linearGradient id={id}>…
<circle fill={\`url(#\${id})\`} />` },
      { title: 'Где ещё', text: 'То же с `clipPath`, `mask`, `filter`, `marker`, `<title id>` для `aria-labelledby` — всё, на что ссылаются по `id`.' },
    ],
    mistakes: [
      '`id={"g-" + Math.random()}` — новый id на каждый рендер и расхождение при гидратации.',
      'Поменять только `id`, а в `fill` оставить старую строку.',
      'Счётчик в модуле (`let n = 0`) — при SSR сервер и браузер считают по-разному.',
    ],
  },
  hints: ['`import { useId } from "react"`.', 'Ссылка — шаблонная строка `url(#${id})`.'],
});
