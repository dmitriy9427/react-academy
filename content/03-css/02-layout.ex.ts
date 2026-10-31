import { playground, quiz } from '../../src/data/types';

export const flexOne = quiz({
  id: 'flex-1',
  question: 'Что означает `flex: 1`?',
  options: [
    { text: '`flex-grow: 1; flex-shrink: 1; flex-basis: 0%`', correct: true, explain: 'Базовый размер 0, и всё свободное место делится поровну между элементами с flex: 1 — поэтому колонки одинаковой ширины независимо от содержимого.' },
    { text: '`flex-grow: 1` и больше ничего', explain: 'Сокращение задаёт все три значения; `flex-basis` становится 0%, а не auto.' },
    { text: 'Ширина 1px', explain: 'Нет, это пропорция распределения места.' },
  ],
});

export const minWidth = quiz({
  id: 'min-width-0',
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
