import { useState, type ReactNode } from 'react';
import { buildTree, computeName, ROLE_RU, roleOf, statesOf, toCode, type ANode, type TreeNode } from './accname';

interface Scenario {
  id: string;
  label: string;
  bad: ANode;
  good: ANode;
  /** Путь к «главному» элементу (индексы детей) — он выбран по умолчанию. */
  focus: number[];
  badNote: string;
  goodNote: string;
}

const svgIcon: ANode = { tag: 'svg', attrs: { viewBox: '0 0 24 24' }, children: [{ tag: 'path', attrs: { d: 'M6 6l12 12M18 6L6 18' } }] };

const SCENARIOS: Scenario[] = [
  {
    id: 'button',
    label: 'Кнопка',
    bad: { tag: 'div', attrs: { class: 'btn', onclick: 'buy' }, children: ['Купить'] },
    good: { tag: 'button', attrs: { type: 'button', onclick: 'buy' }, children: ['Купить'] },
    focus: [],
    badNote:
      'Для дерева доступности это просто generic с текстом. Обработчик клика туда не попадает: скринридер прочитает «Купить» как обычный текст, Tab до элемента не дойдёт, Enter и Space ничего не сделают.',
    goodNote:
      '<button> бесплатно даёт роль, имя из содержимого, фокус, активацию с Enter и Space и состояние disabled. Повторить всё это на div — десяток строк и легко ошибиться.',
  },
  {
    id: 'icon',
    label: 'Иконка',
    bad: { tag: 'button', attrs: { type: 'button' }, children: [svgIcon] },
    good: {
      tag: 'button',
      attrs: { type: 'button', 'aria-label': 'Закрыть' },
      children: [{ ...svgIcon, attrs: { ...svgIcon.attrs, 'aria-hidden': 'true' } }],
    },
    focus: [],
    badNote: 'Роль есть, а имени нет. Скринридер скажет просто «кнопка» — и пользователь не узнает, что она делает. getByRole("button", { name: "Закрыть" }) её тоже не найдёт.',
    goodNote: 'aria-label задаёт имя, aria-hidden убирает декоративную svg из дерева. Альтернатива без ARIA — визуально скрытый текст внутри кнопки (класс sr-only).',
  },
  {
    id: 'img',
    label: 'Картинка',
    bad: { tag: 'figure', children: [{ tag: 'img', attrs: { src: 'sales-q3.png' } }, { tag: 'img', attrs: { src: 'divider.svg' } }] },
    good: {
      tag: 'figure',
      children: [
        { tag: 'img', attrs: { src: 'sales-q3.png', alt: 'Продажи в III квартале выросли на 20%' } },
        { tag: 'img', attrs: { src: 'divider.svg', alt: '' } },
      ],
    },
    focus: [0],
    badNote: 'Без alt у картинки нет имени, и многие скринридеры читают имя файла: «sales-q3 точка png». Декоративный разделитель тоже засоряет вывод.',
    goodNote: 'Информативная картинка — alt со смыслом (не «картинка графика», а вывод из неё). Декоративная — alt="" (не пропуск атрибута!): роль none, узел выпадает из дерева.',
  },
  {
    id: 'field',
    label: 'Поле',
    bad: { tag: 'div', children: [{ tag: 'span', children: ['Email'] }, { tag: 'input', attrs: { type: 'email', placeholder: 'you@mail.ru' } }, { tag: 'span', attrs: { class: 'red' }, children: ['Неверный формат'] }] },
    good: {
      tag: 'div',
      children: [
        { tag: 'label', attrs: { for: 'email' }, children: ['Email'] },
        { tag: 'input', attrs: { id: 'email', type: 'email', required: '', 'aria-invalid': 'true', 'aria-describedby': 'email-err' } },
        { tag: 'p', attrs: { id: 'email-err' }, children: ['Неверный формат'] },
      ],
    },
    focus: [1],
    badNote:
      'Текст «Email» рядом визуально, но не связан с полем. Placeholder — не подпись: он исчезает при вводе. Ошибка красная, но скринридер не знает, к какому полю она относится.',
    goodNote: '<label for> даёт имя (и клик по подписи фокусирует поле). aria-invalid и aria-describedby: скринридер скажет «Email, поле ввода, обязательное, недопустимое значение, Неверный формат».',
  },
  {
    id: 'dialog',
    label: 'Диалог',
    bad: {
      tag: 'div',
      attrs: { class: 'modal' },
      children: [{ tag: 'div', attrs: { class: 'title' }, children: ['Удалить файл?'] }, { tag: 'button', children: ['Удалить'] }],
    },
    good: {
      tag: 'div',
      attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-title' },
      children: [{ tag: 'h2', attrs: { id: 'dlg-title' }, children: ['Удалить файл?'] }, { tag: 'button', children: ['Удалить'] }],
    },
    focus: [],
    badNote: 'Визуально — модалка с заголовком. В дереве — безымянные generic. Скринридер не объявит, что открылся диалог, а «заголовок» не найти навигацией по заголовкам (клавиша H).',
    goodNote: 'role="dialog" + aria-labelledby: при входе фокуса скринридер скажет «Удалить файл?, диалог». Имя берётся из текста элемента по id — самое приоритетное правило. Нативный <dialog> даёт роль сам.',
  },
];

const STATUS_LABEL = { used: 'имя', empty: 'пусто', skip: 'пропуск', na: 'нет' } as const;

function nodeAt(root: ANode, path: number[]): ANode {
  let n = root;
  for (const i of path) {
    const c = n.children?.[i];
    if (!c || typeof c === 'string') return n;
    n = c;
  }
  return n;
}

/** DOM-фрагмент и его дерево доступности: плохая и хорошая версия, вычисление имени по шагам. */
export function A11yTree() {
  const [sid, setSid] = useState(SCENARIOS[0].id);
  const [good, setGood] = useState(false);
  const [picked, setPicked] = useState<ANode | null>(null);
  const [step, setStep] = useState(-1);

  const sc = SCENARIOS.find((s) => s.id === sid)!;
  const root = good ? sc.good : sc.bad;
  const tree = buildTree(root, root);
  const target = picked ?? nodeAt(root, sc.focus);
  const { name, steps } = computeName(target, root);
  const role = roleOf(target);
  const states = statesOf(target, root);
  const shown = step < 0 ? steps.length : step + 1;

  const reset = () => {
    setPicked(null);
    setStep(-1);
  };

  const speech =
    role === 'none'
      ? '(элемент не в дереве — скринридер его пропустит)'
      : role === 'generic'
        ? name || '(ничего — для скринридера это просто текст)'
        : [name || '(без имени)', ROLE_RU[role] ?? role, ...states.filter((s) => !s.startsWith('focus') && !s.startsWith('фокус') && !s.startsWith('не '))].join(', ');

  const renderTree = (t: TreeNode, key: string): ReactNode => (
    <li key={key}>
      {t.role === 'StaticText' ? (
        <span className="a11t-text">StaticText «{t.text}»</span>
      ) : (
        <button
          type="button"
          className={`a11t-node ${t.ignored ? 'ignored' : ''} ${t.node === target ? 'on' : ''}`}
          aria-pressed={t.node === target}
          onClick={() => {
            setPicked(t.node);
            setStep(-1);
          }}
        >
          <b>{t.role}</b>
          {t.name ? <span> «{t.name}»</span> : !t.ignored && <span className="a11t-noname"> без имени</span>}
          {t.ignored && <span className="a11t-noname"> — незначимый</span>}
        </button>
      )}
      {t.children.length > 0 && <ul>{t.children.map((c, i) => renderTree(c, `${key}-${i}`))}</ul>}
    </li>
  );

  return (
    <figure className="viz a11t">
      <figcaption className="viz-title">DOM и дерево доступности</figcaption>
      <div className="viz-controls a11t-controls" role="group" aria-label="Пример">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip ${s.id === sid ? 'active' : ''}`}
            aria-pressed={s.id === sid}
            onClick={() => {
              setSid(s.id);
              reset();
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="viz-controls a11t-controls" role="group" aria-label="Версия разметки">
        <button type="button" className={`chip a11t-bad ${!good ? 'active' : ''}`} aria-pressed={!good} onClick={() => {
            setGood(false);
            reset();
          }}>
          ✗ как часто пишут
        </button>
        <button type="button" className={`chip a11t-good ${good ? 'active' : ''}`} aria-pressed={good} onClick={() => {
            setGood(true);
            reset();
          }}>
          ✓ доступно
        </button>
      </div>

      <div className="a11t-grid">
        <div className="a11t-col">
          <div className="ma-h">DOM (JSX)</div>
          <pre className={`sm-pre ${good ? 'ok' : 'bad'}`}>{toCode(root).join('\n')}</pre>
        </div>
        <div className="a11t-col">
          <div className="ma-h">дерево доступности · кликни узел</div>
          <ul className="a11t-tree">{tree ? renderTree(tree, 'r') : <li className="muted">пусто</li>}</ul>
        </div>
      </div>

      <div className="a11t-grid">
        <div className="a11t-col">
          <div className="ma-h">
            вычисление имени для <code>&lt;{target.tag}&gt;</code> (роль {role})
          </div>
          <ol className="a11t-steps">
            {steps.map((s, i) => (
              <li key={s.rule} className={i < shown ? `a11t-step ${s.status}` : 'a11t-step pending'}>
                <span className="a11t-rule">{s.rule}</span>
                <span className="a11t-st">{i < shown ? STATUS_LABEL[s.status] : '…'}</span>
                {i < shown && <span className="a11t-detail">{s.detail}</span>}
              </li>
            ))}
          </ol>
          <div className="viz-controls">
            <button type="button" className="btn" onClick={() => setStep(0)}>
              ↺ по шагам
            </button>
            <button type="button" className="btn btn-primary" disabled={shown >= steps.length} onClick={() => setStep(step + 1)}>
              Следующее правило →
            </button>
          </div>
        </div>
        <div className="a11t-col">
          <div className="ma-h">итог</div>
          <dl className="a11t-props">
            <dt>role</dt>
            <dd>
              <code>{role}</code>
            </dd>
            <dt>name</dt>
            <dd className={name ? '' : 'a11t-missing'}>{name ? `«${name}»` : 'нет'}</dd>
            <dt>state</dt>
            <dd>{states.length ? states.join(' · ') : '—'}</dd>
          </dl>
          <div className={`smv-verdict ${good ? 'ok' : 'bad'}`} aria-live="polite">
            🔊 {speech}
          </div>
        </div>
      </div>
      <div className="viz-note">{good ? sc.goodNote : sc.badNote}</div>
    </figure>
  );
}
