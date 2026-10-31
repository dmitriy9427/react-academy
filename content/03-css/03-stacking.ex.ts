import { quiz } from '../../src/data/types';

export const createsContext = quiz({
  id: 'creates-context',
  question: 'Что из этого **создаёт** новый stacking context?',
  options: [
    { text: '`opacity: 0.99`', correct: true, explain: 'Любая opacity меньше 1.' },
    { text: '`transform: translateZ(0)`', correct: true, explain: 'Любой transform, отличный от none. Так «нечаянно» ломают z-index, добавив анимацию.' },
    { text: '`position: relative` без z-index', explain: 'Позиционирование без z-index контекст не создаёт.' },
    { text: '`position: fixed`', correct: true, explain: 'fixed и sticky создают контекст всегда.' },
    { text: '`isolation: isolate`', correct: true, explain: 'Специальное свойство: создаёт контекст без побочных эффектов. Удобно для изоляции компонентов.' },
    { text: '`display: flex`', explain: 'Сам flex-контейнер — нет, но его ребёнок с z-index (даже без position) — да.' },
  ],
});

export const stickyQuiz = quiz({
  id: 'sticky',
  question: '`position: sticky; top: 0` не прилипает. Самая частая причина?',
  options: [
    { text: 'У одного из предков стоит `overflow: hidden` (или auto/scroll)', correct: true, explain: 'sticky прилипает к ближайшему прокручиваемому предку. `overflow: hidden` делает предка «скролл-контейнером», и элемент прилипает внутри него, а не к окну.' },
    { text: 'sticky не поддерживается в браузерах', explain: 'Поддерживается давно.' },
    { text: 'Нужно добавить z-index', explain: 'z-index влияет на перекрытие, но не на прилипание.' },
  ],
});

export const portalQuiz = quiz({
  id: 'portal',
  question: 'Как надёжно показать модалку поверх всего, если она объявлена глубоко внутри карточки с `transform`?',
  options: [
    { text: 'Отрендерить её в конец `body` через портал (`createPortal`) или использовать `<dialog>` с `showModal()`', correct: true, explain: 'Портал выносит DOM-узел из ловушки stacking context. `<dialog>` в модальном режиме попадает в специальный **top layer** — выше любого z-index вообще.' },
    { text: 'Поставить `z-index: 2147483647`', explain: 'Внутри чужого stacking context никакой z-index не выведет элемент наружу.' },
    { text: 'Убрать у всех предков position', explain: 'Ломает раскладку и не решает проблему с transform.' },
  ],
});
