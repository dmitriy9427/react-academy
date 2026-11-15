import { exercise, playground, quiz } from '../../src/data/types';

export const flexOne = quiz({
  id: 'flex-1',
  level: 'J',
  question: 'Что означает `flex: 1`?',
  options: [
    { text: '`flex-grow: 1; flex-shrink: 1; flex-basis: 0%`', correct: true, explain: 'Базовый размер 0, и всё свободное место делится поровну между элементами с flex: 1 — поэтому колонки одинаковой ширины независимо от содержимого.' },
    { text: '`flex-grow: 1` и больше ничего', explain: 'Сокращение задаёт все три значения; `flex-basis` становится 0%, а не auto.' },
    { text: '`flex-grow: 1; flex-shrink: 1; flex-basis: auto`', explain: 'Это `flex: auto`. Разница важна: при `auto` базовый размер — ширина контента, и колонки с разным текстом получатся разной ширины.' },
    { text: 'Ширина 1px', explain: 'Нет, это пропорция распределения места.' },
  ],
});

export const minWidth = quiz({
  id: 'min-width-0',
  level: 'M',
  question: 'Длинный текст в flex-элементе не обрезается через `text-overflow: ellipsis` и распирает строку. Почему?',
  options: [
    {
      text: 'У flex-элементов `min-width: auto` — они не сжимаются меньше своего содержимого. Нужно `min-width: 0`',
      correct: true,
      explain: 'Классическая ловушка. То же для grid-колонок `1fr` (это `minmax(auto, 1fr)`) — помогает `minmax(0, 1fr)`.',
    },
    { text: 'Надо добавить `overflow: hidden` на body', explain: 'Проблема в минимальном размере flex-элемента, а не в body.' },
    { text: 'ellipsis не работает во flex', explain: 'Работает, если у элемента есть ограничение ширины.' },
  ],
});

export const flexOrGrid = quiz({
  id: 'flex-or-grid',
  level: 'J',
  question: 'Когда выбирать Grid, а когда Flexbox?',
  options: [
    {
      text: 'Grid — когда раскладка двумерная и задаётся контейнером (строки и колонки). Flex — одномерный поток, где размеры диктует содержимое',
      correct: true,
      explain: 'Каркас страницы, галерея, форма с выровненными колонками — Grid. Ряд кнопок, навигация, выравнивание иконки с текстом — Flex.',
    },
    { text: 'Grid устарел, всегда используй flex', explain: 'Наоборот, Grid моложе и решает задачи, которые на flex требуют хаков.' },
    { text: 'Flex только для вертикальных списков', explain: 'Flex работает в обоих направлениях, просто в одном за раз.' },
  ],
});

export const holyGrail = playground({
  id: 'holy-grail',
  env: 'react',
  title: 'Каркас страницы на grid-template-areas',
  code: `
const css = \`
.page {
  display: grid;
  grid-template:
    "header header" auto
    "nav    main"   1fr
    "footer footer" auto / 160px 1fr;
  gap: 8px;
  min-height: 260px;
}
/* узкий экран: всё в одну колонку */
@media (max-width: 500px) {
  .page {
    grid-template:
      "header" auto
      "main"   1fr
      "nav"    auto
      "footer" auto / 1fr;
  }
}
.page > * { padding: 12px; border-radius: 8px; color: white; font-weight: 600; }
header { grid-area: header; background: #5b5bf6; }
nav    { grid-area: nav;    background: #8a3fd1; }
main   { grid-area: main;   background: #158a52; }
footer { grid-area: footer; background: #a96500; }
\`;

export default function App() {
  return (
    <>
      <style>{css}</style>
      <div className="page">
        <header>header</header>
        <nav>nav</nav>
        <main>main — поменяй области в grid-template</main>
        <footer>footer</footer>
      </div>
    </>
  );
}
`,
});

export const boxWidths = exercise({
  id: 'box-widths',
  title: 'Сколько места займёт блок',
  level: 'J',
  starter: `
// boxWidths(s) — три ширины блока по его стилям (все числа в px, padding/border/margin — с КАЖДОЙ стороны):
//   s = { width: 200, padding: 20, border: 5, margin: 10, boxSizing: 'content-box' }
// Верни { content, borderBox, outer }:
//   content   — ширина области контента (где текст);
//   borderBox — то, что видно глазом: контент + padding + border (это вернёт getBoundingClientRect().width);
//   outer     — сколько места блок занимает в строке: borderBox + margin.
// content-box: width — это ширина контента.
// border-box:  width — это contentBox + padding + border; контент получает остаток, но не меньше 0.
function boxWidths(s) {
  return { content: s.width, borderBox: s.width, outer: s.width };
}
`,
  solution: `
function boxWidths(s) {
  const extra = 2 * s.padding + 2 * s.border;
  const content = s.boxSizing === 'border-box' ? Math.max(0, s.width - extra) : s.width;
  const borderBox = content + extra;
  return { content, borderBox, outer: borderBox + 2 * s.margin };
}
`,
  tests: `
const s = (o) => ({ width: 200, padding: 20, border: 5, margin: 10, boxSizing: 'content-box', ...o });

it('content-box: padding и border добавляются к width', () => {
  expect(boxWidths(s())).toEqual({ content: 200, borderBox: 250, outer: 270 });
});
it('border-box: padding и border отнимаются у контента', () => {
  expect(boxWidths(s({ boxSizing: 'border-box' }))).toEqual({ content: 150, borderBox: 200, outer: 220 });
});
it('margin не входит ни в одну из моделей', () => {
  expect(boxWidths(s({ margin: 0, boxSizing: 'border-box' })).outer).toBe(200);
  expect(boxWidths(s({ margin: 30 })).borderBox).toBe(250);
});
it('border-box: padding больше width — блок шире width, контент 0', () => {
  expect(boxWidths(s({ width: 20, padding: 20, border: 5, margin: 0, boxSizing: 'border-box' }))).toEqual({ content: 0, borderBox: 50, outer: 50 });
});
it('без отступов модели совпадают', () => {
  const a = boxWidths(s({ padding: 0, border: 0, margin: 0 }));
  const b = boxWidths(s({ padding: 0, border: 0, margin: 0, boxSizing: 'border-box' }));
  expect(a).toEqual(b);
  expect(a.content).toBe(200);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Самая частая причина «вылезло на 40 пикселей»: `width: 100%` плюс `padding` в модели `content-box`. Функция повторяет то, что показывает вкладка Computed в DevTools: прямоугольник с контентом, padding, border и margin.' },
      { title: 'Сколько добавляют рамка и поля', text: 'Padding и border есть с двух сторон, поэтому их вклад — `2 * padding + 2 * border`.', code: `const extra = 2 * s.padding + 2 * s.border;` },
      { title: 'Что значит width', text: 'В `content-box` width — это контент. В `border-box` width — это рамка целиком, и контент получает остаток. Остаток не бывает отрицательным: браузер скорее растянет блок, чем сделает контент меньше нуля.', code: `const content = s.boxSizing === 'border-box' ? Math.max(0, s.width - extra) : s.width;` },
      { title: 'Собираем ответ', text: 'Видимый блок — контент плюс extra; место в строке — ещё плюс margin с двух сторон. Margin не входит ни в одну модель: это расстояние до соседей, а не часть блока.', code: `const borderBox = content + extra;\nreturn { content, borderBox, outer: borderBox + 2 * s.margin };` },
    ],
    mistakes: [
      'Считать padding и border один раз, а не с двух сторон.',
      'В border-box вычесть и margin: margin всегда снаружи, `box-sizing` его не касается.',
      'Забыть `Math.max(0, …)`: при width 20px и padding 20px контент получится отрицательным.',
    ],
  },
  hints: [
    'Сначала посчитай, сколько добавляют padding и border вместе, с двух сторон.',
    'border-box меняет только то, что считается «шириной»; видимая ширина = контент + padding + border в обеих моделях.',
  ],
});

export const frTracksEx = exercise({
  id: 'fr-tracks',
  title: 'Размеры grid-колонок с fr',
  level: 'M',
  starter: `
// frTracks(container, tracks, gap) — ширины колонок для grid-template-columns.
//   container — ширина сетки в px; gap — column-gap в px (по умолчанию 0);
//   tracks — ['100px', '1fr', '2fr', 'minmax(120px, 1fr)'] (ячейки пустые, контента нет).
// Алгоритм (как в спецификации Grid):
//   1. Фиксированные треки (px) и все промежутки вычитаются из container — получаем остаток.
//   2. Размер «одного fr» = остаток / сумма fr. Если сумма fr меньше 1 — делим на 1.
//   3. Если какому-то minmax-треку доля меньше его минимума — он получает минимум и больше не гибкий:
//      вычти его из остатка и повтори шаг 2 для оставшихся.
//   4. Если остаток (за вычетом минимумов) ≤ 0, fr-треки получают свой минимум (у '1fr' это 0).
// parseTrack уже написан: '100px' → { px: 100 }, '2fr' → { fr: 2, min: 0 }, 'minmax(120px, 1fr)' → { fr: 1, min: 120 }.
function parseTrack(s) {
  let m = /^(\\d+(?:\\.\\d+)?)px$/.exec(s);
  if (m) return { px: Number(m[1]) };
  m = /^(\\d+(?:\\.\\d+)?)fr$/.exec(s);
  if (m) return { fr: Number(m[1]), min: 0 };
  m = /^minmax\\((\\d+(?:\\.\\d+)?)px, (\\d+(?:\\.\\d+)?)fr\\)$/.exec(s);
  if (m) return { fr: Number(m[2]), min: Number(m[1]) };
  throw new Error('Не понимаю трек: ' + s);
}

function frTracks(container, tracks, gap = 0) {
  return tracks.map(() => 0);
}
`,
  solution: `
function parseTrack(s) {
  let m = /^(\\d+(?:\\.\\d+)?)px$/.exec(s);
  if (m) return { px: Number(m[1]) };
  m = /^(\\d+(?:\\.\\d+)?)fr$/.exec(s);
  if (m) return { fr: Number(m[1]), min: 0 };
  m = /^minmax\\((\\d+(?:\\.\\d+)?)px, (\\d+(?:\\.\\d+)?)fr\\)$/.exec(s);
  if (m) return { fr: Number(m[2]), min: Number(m[1]) };
  throw new Error('Не понимаю трек: ' + s);
}

function frTracks(container, tracks, gap = 0) {
  const list = tracks.map(parseTrack);
  const sizes = list.map((t) => (t.px !== undefined ? t.px : t.min));
  const fixed = list.reduce((s, t) => s + (t.px !== undefined ? t.px : 0), 0) + gap * (list.length - 1);

  let flexible = list.map((t, i) => i).filter((i) => list[i].fr !== undefined);
  for (;;) {
    const frozen = list.reduce((s, t, i) => s + (t.fr !== undefined && !flexible.includes(i) ? t.min : 0), 0);
    const sumFr = flexible.reduce((s, i) => s + list[i].fr, 0);
    const oneFr = (container - fixed - frozen) / Math.max(1, sumFr);
    const tooSmall = flexible.filter((i) => oneFr * list[i].fr < list[i].min);
    if (tooSmall.length === 0) {
      for (const i of flexible) sizes[i] = oneFr * list[i].fr;
      return sizes;
    }
    flexible = flexible.filter((i) => !tooSmall.includes(i));
  }
}
`,
  tests: `
// Ожидаемые числа сняты в Chrome (getBoundingClientRect().width колонок).
it('1fr 2fr 100px', () => {
  expect(frTracks(700, ['1fr', '2fr', '100px'])).toEqual([200, 400, 100]);
});
it('gap вычитается до деления', () => {
  expect(frTracks(710, ['1fr', '2fr', '100px'], 5)).toEqual([200, 400, 100]);
  expect(frTracks(620, ['1fr', '1fr', '1fr'], 10)).toEqual([200, 200, 200]);
});
it('сумма fr меньше 1 — делим на 1, часть места остаётся пустой', () => {
  expect(frTracks(500, ['0.5fr', '100px', '0.25fr'])).toEqual([200, 100, 100]);
});
it('minmax: трек упирается в минимум, остальное делится заново', () => {
  expect(frTracks(300, ['minmax(200px, 1fr)', '1fr', '1fr'])).toEqual([200, 50, 50]);
});
it('цепочка: после первого пересчёта в минимум упирается второй трек', () => {
  expect(frTracks(300, ['minmax(150px, 1fr)', 'minmax(100px, 1fr)', '1fr'])).toEqual([150, 100, 50]);
});
it('minmax, px и gap вместе', () => {
  expect(frTracks(450, ['minmax(200px, 2fr)', '1fr', '50px', '3fr'], 16)).toEqual([200, 38, 50, 114]);
});
it('minmax не мешает, если доля больше минимума', () => {
  expect(frTracks(900, ['minmax(200px, 1fr)', '2fr'])).toEqual([300, 600]);
});
it('доля трека — oneFr × fr, и её сравнивают с минимумом', () => {
  expect(frTracks(600, ['minmax(150px, 2fr)', '1fr'])).toEqual([400, 200]);
});
it('места нет — fr-треки получают минимум', () => {
  expect(frTracks(100, ['1fr', '100px', '1fr'], 10)).toEqual([0, 100, 0]);
  expect(frTracks(100, ['minmax(80px, 1fr)', '100px'])).toEqual([80, 100]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`fr` — не «процент», а доля **остатка**: сначала сетка отдаёт место фиксированным трекам и промежуткам, потом делит то, что осталось. Отсюда вопросы «почему колонки 1fr разной ширины» и «почему 1fr не сжимается».' },
      { title: 'Что вычесть до деления', text: 'Фиксированные треки и промежутки (их на один меньше, чем треков). Если места не хватает, отдельной ветки не нужно: доля выйдет отрицательной, каждый fr-трек окажется «меньше минимума» и получит свой минимум.', code: `const fixed = list.reduce((s, t) => s + (t.px !== undefined ? t.px : 0), 0) + gap * (list.length - 1);` },
      { title: 'Размер одного fr', text: 'Остаток делим на сумму fr, но не меньше чем на 1: `0.5fr 0.25fr` получат половину и четверть остатка, а не всё место.', code: `const oneFr = (container - fixed - frozen) / Math.max(1, sumFr);` },
      { title: 'Минимумы — повтор', text: 'Если треку `minmax(200px, 1fr)` по доле досталось 100, он берёт свои 200 и выходит из деления. Его 200 вычитаются из остатка, и считаем `oneFr` заново для остальных. Повтор нужен, потому что после пересчёта доля уменьшается и в минимум может упереться следующий трек.', code: `const tooSmall = flexible.filter((i) => oneFr * list[i].fr < list[i].min);\nflexible = flexible.filter((i) => !tooSmall.includes(i));` },
    ],
    mistakes: [
      'Делить весь container на сумму fr, забыв вычесть px-треки и gap.',
      'Сделать один проход без повтора: в примере `minmax(150px, 1fr) minmax(100px, 1fr) 1fr` второй трек упирается в минимум только после того, как заморозили первый.',
      'Растягивать дробные fr на всё место: при сумме fr < 1 часть сетки остаётся пустой.',
    ],
  },
  hints: [
    'Начни с размеров без fr: px-треки берут свои px, fr-треки — свой минимум.',
    'Остаток = container − px-треки − gap × (число треков − 1) − минимумы уже замороженных треков.',
    'Цикл: посчитай oneFr; если кто-то из гибких получил меньше минимума — заморозь его и посчитай снова.',
  ],
});

export const flexDistribute = exercise({
  id: 'flex-distribute',
  title: '🔧 Мини-flexbox: размеры элементов по grow, shrink и basis',
  level: 'S',
  starter: `
// distributeFlex(container, items, gap) — ширины flex-элементов в строке (как считает браузер).
//   container — ширина контейнера в px; gap — промежуток между элементами в px (по умолчанию 0);
//   items — [{ basis, grow, shrink, min, max }]: flex-basis, flex-grow, flex-shrink, min-width, max-width
//           (min по умолчанию 0, max по умолчанию Infinity). Все размеры — border-box, без margin.
//
// Алгоритм (CSS Flexbox, «Resolving Flexible Lengths»):
//   1. Гипотетический размер = basis, зажатый в [min, max]. Если сумма гипотетических + промежутки < container —
//      режим «рост» (множитель grow), иначе «сжатие» (множитель shrink).
//   2. Сразу заморозь (размер = гипотетический) элементы с множителем 0, а также при росте — те, у кого basis > гипотетического,
//      при сжатии — у кого basis < гипотетического.
//   3. Цикл, пока есть незамороженные:
//      а) свободно = container − промежутки − (размеры замороженных) − (basis незамороженных);
//      б) если сумма множителей незамороженных < 1: возьми (свободно-до-цикла × сумма), если это меньше по модулю;
//      в) рост: размер = basis + свободно × grow / Σgrow;
//         сжатие: вес = shrink × basis; размер = basis + свободно × вес / Σвесов (свободно < 0);
//      г) зажми каждый размер в [min, max]; нарушение = зажатый − незажатый; сумма нарушений:
//         0 — заморозь всех; > 0 — заморозь тех, кто упёрся в min; < 0 — тех, кто упёрся в max.
function distributeFlex(container, items, gap = 0) {
  return items.map((it) => it.basis);
}
`,
  solution: `
function distributeFlex(container, items, gap = 0) {
  const min = (it) => it.min ?? 0;
  const max = (it) => it.max ?? Infinity;
  const clamp = (v, it) => Math.max(min(it), Math.min(v, max(it)));
  const gaps = gap * Math.max(0, items.length - 1);
  const hypo = items.map((it) => clamp(it.basis, it));
  const grow = hypo.reduce((a, b) => a + b, 0) + gaps < container;
  const factor = (it) => (grow ? it.grow : it.shrink);

  const size = [...hypo];
  const frozen = items.map((it, i) =>
    factor(it) === 0 || (grow && it.basis > hypo[i]) || (!grow && it.basis < hypo[i]),
  );
  const freeSpace = () => container - gaps - items.reduce((s, it, i) => s + (frozen[i] ? size[i] : it.basis), 0);
  const initial = freeSpace();

  while (frozen.includes(false)) {
    const active = items.map((_, i) => i).filter((i) => !frozen[i]);
    let free = freeSpace();
    const sumF = active.reduce((s, i) => s + factor(items[i]), 0);
    if (sumF < 1 && Math.abs(initial * sumF) < Math.abs(free)) free = initial * sumF;

    const weight = (i) => (grow ? items[i].grow : items[i].shrink * items[i].basis);
    const sumW = active.reduce((s, i) => s + weight(i), 0);
    const raw = {};
    for (const i of active) raw[i] = items[i].basis + (sumW > 0 ? (free * weight(i)) / sumW : 0);

    let total = 0;
    for (const i of active) {
      size[i] = clamp(raw[i], items[i]);
      total += size[i] - raw[i];
    }
    for (const i of active) {
      const v = size[i] - raw[i];
      if (total === 0 || (total > 0 && v > 0) || (total < 0 && v < 0)) frozen[i] = true;
    }
  }
  return size;
}
`,
  tests: `
const close = (got, want) => {
  expect(got.length).toBe(want.length);
  want.forEach((w, i) => expect(got[i]).toBeCloseTo(w, 1));
};
const it3 = (basis, grow, shrink, min = [0, 0, 0]) => basis.map((b, i) => ({ basis: b, grow: grow[i], shrink: shrink[i], min: min[i] }));

it('рост: лишние 200px делятся по grow 1 : 2 : 1', () => {
  close(distributeFlex(600, it3([100, 200, 100], [1, 2, 1], [1, 1, 1])), [150, 300, 150]);
});
it('flex: 1 у всех — равные колонки независимо от basis контента', () => {
  close(distributeFlex(600, it3([0, 0, 0], [1, 1, 1], [1, 1, 1])), [200, 200, 200]);
});
it('ровно влезает — никто не меняется', () => {
  close(distributeFlex(600, it3([100, 200, 300], [1, 1, 1], [1, 1, 1])), [100, 200, 300]);
});
it('сжатие идёт по shrink × basis, а не по shrink', () => {
  close(distributeFlex(300, it3([200, 200, 200], [0, 0, 0], [1, 1, 2])), [125, 125, 50]);
  close(distributeFlex(300, it3([100, 300, 200], [0, 0, 0], [1, 1, 1])), [50, 150, 100]);
});
it('min-width: элемент замораживается, остаток делится заново', () => {
  close(distributeFlex(300, it3([200, 200, 200], [0, 0, 0], [1, 1, 2], [0, 0, 100])), [100, 100, 100]);
});
it('grow = 0 или shrink = 0 — элемент не меняется', () => {
  close(distributeFlex(500, it3([100, 100, 100], [0, 1, 1], [1, 1, 1])), [100, 200, 200]);
  close(distributeFlex(200, it3([100, 100, 100], [1, 1, 1], [0, 1, 1])), [100, 50, 50]);
});
it('сумма grow < 1 раздаёт только часть места', () => {
  close(distributeFlex(600, it3([100, 100, 100], [0.25, 0.25, 0], [1, 1, 1])), [175, 175, 100]);
});
it('gap вычитается из свободного места', () => {
  close(distributeFlex(600, it3([0, 0, 0], [1, 1, 1], [1, 1, 1]), 30), [180, 180, 180]);
});
it('gap решает, рост это или сжатие', () => {
  close(distributeFlex(600, [{ basis: 290, grow: 0, shrink: 1 }, { basis: 290, grow: 0, shrink: 1 }], 30), [285, 285]);
});
it('basis больше max-width при росте — заморожен сразу и не влияет на долю остальных', () => {
  close(distributeFlex(600, [{ basis: 300, grow: 0.5, shrink: 1, max: 200 }, { basis: 100, grow: 0.25, shrink: 1 }]), [200, 175]);
});
it('max-width: упёрся в потолок — остальным больше', () => {
  close(distributeFlex(600, [{ basis: 0, grow: 1, shrink: 1, max: 100 }, { basis: 0, grow: 1, shrink: 1 }]), [100, 500]);
});
it('basis меньше min-width: стартует с basis, растёт и упирается в min', () => {
  close(distributeFlex(300, [{ basis: 50, grow: 1, shrink: 1, min: 160 }, { basis: 100, grow: 1, shrink: 1 }]), [160, 140]);
});
// Наборы ниже измерены в Chrome: display:flex с этими стилями, getBoundingClientRect().width.
it('случайные наборы из Chrome', () => {
  close(distributeFlex(450, [{ basis: 37, grow: 1, shrink: 1 }, { basis: 100, grow: 0.25, shrink: 3 }], 16), [274.59, 159.41]);
  close(distributeFlex(600, [{ basis: 100, grow: 3, shrink: 3, min: 120 }, { basis: 37, grow: 0.25, shrink: 0 }], 10), [518.16, 71.84]);
  close(distributeFlex(500, [{ basis: 150, grow: 1, shrink: 1 }, { basis: 250, grow: 2, shrink: 2, max: 260 }, { basis: 50, grow: 0.5, shrink: 1 }]), [176.67, 260, 63.33]);
  close(distributeFlex(200, [{ basis: 250, grow: 0, shrink: 1 }, { basis: 150, grow: 1, shrink: 3, min: 80 }, { basis: 37, grow: 0, shrink: 0 }], 10), [63, 80, 37]);
  close(distributeFlex(120, [{ basis: 300, grow: 0, shrink: 1, min: 40 }, { basis: 100, grow: 0, shrink: 2, min: 80 }, { basis: 200, grow: 0, shrink: 0.5 }]), [40, 80, 0]);
  close(distributeFlex(800, [{ basis: 0, grow: 1, shrink: 1, max: 180 }, { basis: 0, grow: 2, shrink: 1, max: 100 }, { basis: 0, grow: 1, shrink: 1 }, { basis: 50, grow: 0, shrink: 1 }], 16), [180, 100, 422, 50]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'На собеседовании спрашивают «что значит `flex: 1`» и «почему элемент не сжимается». Кто один раз написал этот алгоритм, отвечает на оба вопроса числами, а не «ну, оно растягивается». Ту же формулу считает визуализация в уроке — сверяйся с ней.' },
      { title: 'Режим и заморозка', text: 'Сначала понять, лишнее место или нехватка: сравнить сумму гипотетических размеров (basis, зажатый в min/max) с контейнером. Элементы с множителем 0 сразу получают свой размер и в делёжке не участвуют.', code: `const grow = hypo.reduce((a, b) => a + b, 0) + gaps < container;\nconst frozen = items.map((it, i) => factor(it) === 0 || (grow && it.basis > hypo[i]) || (!grow && it.basis < hypo[i]));` },
      { title: 'Делёжка', text: 'Рост — пропорционально grow. Сжатие — пропорционально `shrink × basis`: большой элемент отдаёт больше пикселей, иначе маленький ушёл бы в ноль первым. Свободное место пересчитывается каждый раунд: замороженные вносят свой итоговый размер, остальные — basis.', code: `const weight = (i) => (grow ? items[i].grow : items[i].shrink * items[i].basis);\nfor (const i of active) raw[i] = items[i].basis + (free * weight(i)) / sumW;` },
      { title: 'Сумма множителей меньше 1', text: '`flex-grow: 0.25` у двух элементов раздаёт не всё место, а 0.25 + 0.25 = половину. Поэтому при сумме < 1 берём `initial × сумма`, если это меньше по модулю.', code: `if (sumF < 1 && Math.abs(initial * sumF) < Math.abs(free)) free = initial * sumF;` },
      { title: 'min/max и повтор', text: 'Зажимаем размеры. Если суммарно элементы «подросли» из-за min (сумма нарушений > 0), замораживаем упёршихся в min; если «урезали» из-за max — упёршихся в max; если нарушений нет — замораживаем всех. Остальные идут на следующий раунд с пересчитанным свободным местом.', code: `if (total === 0 || (total > 0 && v > 0) || (total < 0 && v < 0)) frozen[i] = true;` },
    ],
    mistakes: [
      'Сжимать пропорционально только shrink: в тесте `basis 100/300/200` вычеты должны быть 50/150/100, а не по 100.',
      'Зажать в min/max и закончить: пиксели, которые не смог отдать упёршийся элемент, должны достаться остальным — нужен повтор.',
      'Считать свободное место один раз до цикла: после заморозки замороженный элемент вносит свой итоговый размер, а не basis.',
      'Забыть про gap: промежутки съедают место до того, как оно делится.',
    ],
  },
  hints: [
    'Начни с роста без min/max: free = container − Σbasis − промежутки, размер = basis + free × grow / Σgrow. Проверь первый тест.',
    'Сжатие — тот же код, только вес элемента shrink × basis, а free отрицательный.',
    'Для min/max оберни расчёт в while: каждый раунд пересчитывай free по замороженным (итоговый размер) и незамороженным (basis).',
  ],
});

export const centerQuiz = quiz({
  id: 'center-quiz',
  level: 'J',
  question: 'Нужно поставить карточку 200×100 точно в центр родителя высотой 400px — по горизонтали и по вертикали. Какие способы сработают? (отметь все)',
  options: [
    { text: 'Родителю `display: grid; place-items: center;`', correct: true, explain: '`place-items` — это `align-items` + `justify-items` сразу: ячейка сетки занимает всего родителя, элемент встаёт в её центр.' },
    { text: 'Родителю `display: flex; justify-content: center; align-items: center;`', correct: true, explain: 'Главная ось — по горизонтали, поперечная — по вертикали; центрирование по обеим.' },
    { text: 'Родителю `display: flex`, карточке `margin: auto`', correct: true, explain: 'Во flex и grid `auto`-отступы забирают всё свободное место с каждой стороны поровну — в том числе по вертикали, чего в обычном потоке нет.' },
    { text: 'Родителю `position: relative`, карточке `position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);`', correct: true, explain: '`top/left: 50%` ставят в центр левый верхний угол карточки, `translate(-50%, -50%)` сдвигает её на половину собственного размера назад. Работает и без известного размера.' },
    { text: 'Карточке `margin: 0 auto;` без изменений у родителя', explain: 'В обычном потоке `auto` центрирует только по горизонтали: по вертикали `auto`-отступы блока считаются нулём.' },
    { text: 'Родителю `text-align: center; vertical-align: middle;`', explain: '`text-align` центрирует строчное содержимое, а `vertical-align` действует на строчные элементы и ячейки таблицы, не на блок внутри блока.' },
  ],
});

export const autoFitQuiz = quiz({
  id: 'auto-fit-fill',
  level: 'M',
  question: 'Сетка шириной 1000px, в ней **две** карточки. Какой ширины будут карточки при `repeat(auto-fill, minmax(200px, 1fr))` и при `repeat(auto-fit, minmax(200px, 1fr))`?',
  options: [
    { text: 'auto-fill: по 200px (справа три пустые колонки); auto-fit: по 500px', correct: true, explain: 'Оба создают столько колонок, сколько влезает: 1000 / 200 = 5. auto-fill оставляет пустые колонки, auto-fit схлопывает пустые в 0, и `1fr` раздаёт место двум занятым. В Chrome: `200px 200px 200px 200px 200px` против `500px 500px 0px 0px 0px`.' },
    { text: 'Одинаково — по 500px', explain: 'Разница как раз в пустых колонках: auto-fill их сохраняет.' },
    { text: 'auto-fill: по 500px; auto-fit: по 200px', explain: 'Наоборот: «fit» подгоняет занятые колонки под ширину сетки.' },
    { text: 'Одинаково — по 200px', explain: 'auto-fit схлопывает пустые колонки, и `1fr` растягивает две занятые на всю ширину.' },
  ],
});

export const overflowBug = quiz({
  id: 'grid-overflow-bug',
  level: 'M',
  question: '🐞 Страница статьи: `grid-template-columns: 1fr 1fr` — текст слева, пример кода справа. В примере длинная строка в `<pre>` (`white-space: pre`). На ноутбуке у страницы появилась горизонтальная прокрутка, левая колонка стала уже правой. Что исправит раскладку? (отметь все)',
  code: `.article {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}
.article pre { overflow-x: auto; }`,
  options: [
    { text: '`grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);`', correct: true, explain: '`1fr` — это `minmax(auto, 1fr)`: колонка не уже своего минимального контента, а у `pre` это вся длинная строка. С минимумом 0 колонки делят место поровну, а `overflow-x: auto` у `pre` наконец срабатывает.' },
    { text: 'Ячейке с кодом `min-width: 0;`', correct: true, explain: 'Минимум трека `auto` берётся из минимального размера элемента; `min-width: 0` его обнуляет. То же делает `overflow: hidden` на ячейке. Работает, но правило «колонки не шире своей доли» лучше записать в сетку.' },
    { text: 'Добавить `overflow-x: auto` ещё и на `body`', explain: 'Прокрутка переедет, но колонки останутся неравными: виноват размер трека, а не body.' },
    { text: 'Поставить `width: 50%` на ячейки', explain: 'Проценты считаются от трека, а трек уже раздут минимумом контента: в Chrome ячейка стала половиной от 1560px, прокрутка осталась.' },
  ],
});
