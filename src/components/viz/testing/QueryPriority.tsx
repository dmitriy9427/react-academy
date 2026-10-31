import { useState } from 'react';

interface Target {
  id: string;
  label: string;
  queries: { q: string; ok: boolean; why: string }[];
}

const TARGETS: Record<string, Target> = {
  heading: {
    id: 'heading',
    label: 'Заголовок',
    queries: [
      { q: "getByRole('heading', { name: 'Вход' })", ok: true, why: 'Роль + доступное имя — так страницу видит скринридер. Лучший вариант.' },
      { q: "getByText('Вход')", ok: false, why: 'Найдёт, но не проверит, что это заголовок. Если станет <div>, тест не заметит.' },
    ],
  },
  email: {
    id: 'email',
    label: 'Поле email',
    queries: [
      { q: "getByRole('textbox', { name: 'Email' })", ok: true, why: 'Имя поля берётся из связанного <label>. Если label отвязать — тест упадёт, и это правильно: поле стало недоступным.' },
      { q: "getByLabelText('Email')", ok: true, why: 'Отличный вариант для полей формы.' },
      { q: "getByPlaceholderText('you@mail.ru')", ok: false, why: 'Placeholder — не подпись: исчезает при вводе, скринридеры читают его ненадёжно.' },
      { q: "container.querySelector('#email')", ok: false, why: 'Деталь реализации: id поменяли — тест сломался, хотя пользователь ничего не заметил.' },
    ],
  },
  remember: {
    id: 'remember',
    label: 'Чекбокс',
    queries: [
      { q: "getByRole('checkbox', { name: 'Запомнить меня' })", ok: true, why: 'Роль checkbox даёт и проверку состояния: toBeChecked().' },
      { q: "getByLabelText('Запомнить меня')", ok: true, why: 'Тоже хорошо.' },
    ],
  },
  submit: {
    id: 'submit',
    label: 'Кнопка',
    queries: [
      { q: "getByRole('button', { name: 'Войти' })", ok: true, why: 'Самый частый запрос в RTL. Если кнопку заменят на <div onClick>, тест упадёт — и правильно: div недоступен с клавиатуры.' },
      { q: "getByText('Войти')", ok: false, why: 'Найдёт и <div>, и <span>. Не проверяет, что это кнопка.' },
      { q: "getByTestId('login-btn')", ok: false, why: 'Последний резерв: стабилен, но не проверяет ничего из того, что видит пользователь.' },
    ],
  },
  logo: {
    id: 'logo',
    label: 'Картинка',
    queries: [
      { q: "getByRole('img', { name: 'Логотип' })", ok: true, why: 'Имя картинки — её alt.' },
      { q: "getByAltText('Логотип')", ok: true, why: 'Тоже хорошо.' },
    ],
  },
  chart: {
    id: 'chart',
    label: 'Canvas-график',
    queries: [
      { q: "getByRole('img', { name: 'График продаж' })", ok: true, why: 'Если у canvas есть role="img" и aria-label — так и ищи.' },
      { q: "getByTestId('sales-chart')", ok: true, why: 'Для элементов без семантики (canvas, сторонние виджеты) testid допустим.' },
    ],
  },
};

const PRIORITY = [
  ['1', 'getByRole', 'доступно всем'],
  ['2', 'getByLabelText', 'поля форм'],
  ['3', 'getByPlaceholderText', 'если нет label'],
  ['4', 'getByText', 'неинтерактивный текст'],
  ['5', 'getByDisplayValue', 'заполненные поля'],
  ['6', 'getByAltText / getByTitle', 'картинки, title'],
  ['7', 'getByTestId', 'последний резерв'],
];

/** Кликни элемент формы — увидишь, какими запросами его искать и почему именно так. */
export function QueryPriority() {
  const [t, setT] = useState('submit');
  const target = TARGETS[t];
  const pick = (id: string) => ({
    className: `qp-target ${t === id ? 'active' : ''}`,
    onClick: (e: { preventDefault(): void }) => (e.preventDefault(), setT(id)),
  });

  return (
    <figure className="viz query-priority">
      <figcaption className="viz-title">Каким запросом искать элемент</figcaption>
      <div className="qp-grid">
        <div className="qp-form" aria-label="Пример формы: кликай по элементам">
          <div {...pick('logo')}>
            <span className="qp-logo" aria-hidden>
              ◆
            </span>
          </div>
          <div {...pick('heading')}>
            <strong className="qp-h">Вход</strong>
          </div>
          <div {...pick('email')}>
            <span className="qp-label">Email</span>
            <span className="qp-input">you@mail.ru</span>
          </div>
          <div {...pick('remember')}>
            <span className="qp-check">☑</span> Запомнить меня
          </div>
          <div {...pick('submit')}>
            <span className="qp-btn">Войти</span>
          </div>
          <div {...pick('chart')}>
            <span className="qp-chart">▁▃▅▇▅</span>
          </div>
        </div>
        <div className="qp-side">
          <div className="ma-h">{target.label}</div>
          <ul className="qp-queries">
            {target.queries.map((q) => (
              <li key={q.q} className={q.ok ? 'good' : 'bad'}>
                <code>{q.q}</code>
                <span className="small">{q.why}</span>
              </li>
            ))}
          </ul>
          <div className="ma-h">порядок из документации</div>
          <ol className="qp-priority">
            {PRIORITY.map(([n, q, why]) => (
              <li key={n}>
                <code>{q}</code> <span className="muted small">{why}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </figure>
  );
}
