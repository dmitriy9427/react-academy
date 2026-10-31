import { playground, quiz } from '../../src/data/types';

export const hasDemo = playground({
  id: 'has-demo',
  env: 'react',
  title: ':has() — родитель реагирует на детей',
  code: `
const css = \`
.field { display: grid; gap: 4px; padding: 12px; border: 2px solid #d0d0dc; border-radius: 10px; max-width: 320px; }
/* подсветить поле, если внутри невалидный инпут, который уже трогали */
.field:has(input:user-invalid) { border-color: #cf3044; }
.field:has(input:focus-visible) { border-color: #5b5bf6; }
.hint { display: none; color: #cf3044; font-size: 13px; }
.field:has(input:user-invalid) .hint { display: block; }
/* карточка с картинкой — другая раскладка, без лишних классов */
.card { padding: 12px; border-radius: 10px; background: #f3f3f7; color: #1b1b25; margin-top: 12px; max-width: 320px; }
.card:has(img) { display: grid; grid-template-columns: 64px 1fr; gap: 12px; align-items: center; }
\`;

export default function App() {
  return (
    <>
      <style>{css}</style>
      <label className="field">
        Email
        <input type="email" required placeholder="введи что-нибудь и уйди с поля" />
        <span className="hint">Нужен корректный email</span>
      </label>
      <div className="card">Карточка без картинки</div>
      <div className="card">
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect width='64' height='64' rx='12' fill='%235b5bf6'/%3E%3C/svg%3E" alt="" />
        Карточка с картинкой — раскладка через :has(img)
      </div>
    </>
  );
}
`,
});

export const containerDemo = playground({
  id: 'container-demo',
  env: 'react',
  title: 'Container queries — компонент подстраивается под место, а не под экран',
  code: `
import { useState } from 'react';

const css = \`
.slot { container-type: inline-size; border: 2px dashed #8a3fd1; border-radius: 10px; padding: 8px; transition: width .3s; }
.product { display: grid; gap: 8px; padding: 12px; border-radius: 8px; background: #f3eafc; color: #1b1b25; }
.product .img { height: 60px; border-radius: 6px; background: #8a3fd1; }
/* когда КОНТЕЙНЕР шире 360px — горизонтальная раскладка */
@container (min-width: 360px) {
  .product { grid-template-columns: 120px 1fr; align-items: center; }
  .product .img { height: 90px; }
}
\`;

export default function App() {
  const [width, setWidth] = useState(300);
  return (
    <>
      <style>{css}</style>
      <label>
        Ширина контейнера: {width}px{' '}
        <input type="range" min={200} max={560} value={width} onChange={(e) => setWidth(+e.target.value)} />
      </label>
      <div className="slot" style={{ width, marginTop: 12 }}>
        <div className="product">
          <div className="img" />
          <div>
            <strong>Кроссовки</strong>
            <div>Одна и та же карточка — и в узкой колонке, и в широкой.</div>
          </div>
        </div>
      </div>
    </>
  );
}
`,
});

export const containerQuiz = quiz({
  id: 'container-vs-media',
  question: 'Карточка товара стоит и в широкой ленте, и в узком сайдбаре. Чем её адаптировать?',
  options: [
    { text: 'Container queries: стили зависят от ширины контейнера карточки', correct: true, explain: 'Media query знает только ширину окна. На широком экране в узком сайдбаре он выберет «широкую» раскладку — и карточка сломается.' },
    { text: 'Media queries', explain: 'Ширина окна не говорит, сколько места у конкретного компонента.' },
    { text: 'JavaScript и ResizeObserver', explain: 'Работает, но container queries решают это декларативно и без лишних ре-рендеров.' },
  ],
});

export const viewTransitionQuiz = quiz({
  id: 'view-transitions',
  question: 'Что делает `document.startViewTransition(() => updateDom())`?',
  options: [
    { text: 'Снимает «скриншот» старого состояния, применяет изменения и анимирует переход между старым и новым видом', correct: true, explain: 'Браузер сам строит псевдоэлементы `::view-transition-old/new` и делает кроссфейд, а элементы с одинаковым `view-transition-name` плавно перелетают. В React 19.2 для этого есть компонент `<ViewTransition>`.' },
    { text: 'Переходит на другую страницу без перезагрузки', explain: 'Навигацией занимается роутер; View Transitions только анимируют смену DOM (и межстраничные переходы в MPA).' },
    { text: 'Запускает CSS-анимацию по имени', explain: 'Нет, это API для анимации смены состояния DOM.' },
  ],
});
