import { useState } from 'react';

interface Question {
  id: string;
  text: string;
  yes: string;
  no: string;
}

interface Answer {
  title: string;
  tools: string;
  note: string;
}

const QUESTIONS: Record<string, Question> = {
  server: { id: 'server', text: 'Источник правды — сервер (список заказов, профиль)?', yes: 'A:server', no: 'url' },
  url: { id: 'url', text: 'Должно пережить перезагрузку и открываться по ссылке (фильтры, вкладка, страница)?', yes: 'A:url', no: 'form' },
  form: { id: 'form', text: 'Это поля формы до отправки?', yes: 'A:form', no: 'derived' },
  derived: { id: 'derived', text: 'Можно вычислить из других данных (итог корзины, отфильтрованный список)?', yes: 'A:derived', no: 'one' },
  one: { id: 'one', text: 'Нужно только одному компоненту (открыт ли dropdown)?', yes: 'A:local', no: 'near' },
  near: { id: 'near', text: 'Нужно паре соседей в одном поддереве?', yes: 'A:lift', no: 'often' },
  often: { id: 'often', text: 'Меняется часто или читается кусками в многих местах (корзина, редактор, плеер)?', yes: 'A:store', no: 'A:context' },
};

const ANSWERS: Record<string, Answer> = {
  server: { title: 'Серверное состояние', tools: 'TanStack Query, SWR, loader роутера, RSC', note: 'Это кэш чужих данных: ему нужны устаревание, повторные запросы, дедупликация, инвалидация. Класть ответ сервера в Redux или useState — значит писать свой плохой TanStack Query.' },
  url: { title: 'URL', tools: 'useSearchParams, nuqs, TanStack Router search', note: 'URL — тоже состояние: его можно скопировать, сохранить в закладки, вернуться «назад». Фильтры каталога, номер страницы, открытая вкладка живут здесь.' },
  form: { title: 'Состояние формы', tools: 'неконтролируемые поля, React Hook Form, useActionState', note: 'Черновик живёт в форме до отправки. Глобальный стор для каждого нажатия клавиши — лишние рендеры и лишняя связность (модуль 11).' },
  derived: { title: 'Не храни — вычисляй', tools: 'выражение в рендере, useMemo при дорогом расчёте', note: 'Скопированное в state производное значение рано или поздно разойдётся с источником. Самый надёжный state — тот, которого нет.' },
  local: { title: 'Локальный useState', tools: 'useState, useReducer', note: 'Начинай отсюда. Поднять state выше легко; опустить из глобального стора обратно — больно.' },
  lift: { title: 'Поднять к общему родителю', tools: 'useState в родителе + props', note: 'Ближайший общий предок владеет значением, соседи получают его через props (или через слоты, урок 09/01).' },
  context: { title: 'Context', tools: 'createContext + провайдер', note: 'Тема, локаль, текущий пользователь, настройки: читают многие, меняется редко. Context — механизм доставки, а не стор: при смене значения перерисуются все потребители.' },
  store: { title: 'Внешний стор с селекторами', tools: 'Zustand, Redux Toolkit, Jotai, MobX', note: 'Компоненты подписываются на свой кусок через селектор и перерисовываются, только когда меняется он. Плюс devtools, middleware и логика вне компонентов.' },
};

const PRESETS: { label: string; path: boolean[] }[] = [
  { label: 'список заказов', path: [true] },
  { label: 'фильтры каталога', path: [false, true] },
  { label: 'открыт ли dropdown', path: [false, false, false, false, true] },
  { label: 'тема оформления', path: [false, false, false, false, false, false, false] },
  { label: 'корзина', path: [false, false, false, false, false, false, true] },
  { label: 'сумма корзины', path: [false, false, false, true] },
];

/** Опросник «где хранить состояние»: дерево решений с готовыми примерами. */
export function StatePlacement() {
  const [path, setPath] = useState<boolean[]>([]);

  // проходим дерево по ответам
  const visited: { q: Question; a: boolean }[] = [];
  let cursor = 'server';
  for (const a of path) {
    const q = QUESTIONS[cursor];
    visited.push({ q, a });
    cursor = a ? q.yes : q.no;
    if (cursor.startsWith('A:')) break;
  }
  const answer = cursor.startsWith('A:') ? ANSWERS[cursor.slice(2)] : null;
  const current = answer ? null : QUESTIONS[cursor];

  return (
    <figure className="viz state-placement">
      <figcaption className="viz-title">Где хранить состояние</figcaption>
      <div className="viz-controls sp-presets">
        <span className="muted small">Пример:</span>
        {PRESETS.map((p) => (
          <button key={p.label} className="chip" onClick={() => setPath(p.path)}>
            {p.label}
          </button>
        ))}
      </div>
      <ol className="sp-path">
        {visited.map(({ q, a }) => (
          <li key={q.id} className="sp-step">
            <span>{q.text}</span>
            <span className={`sp-answer ${a ? 'yes' : 'no'}`}>{a ? 'да' : 'нет'}</span>
          </li>
        ))}
        {current && (
          <li className="sp-step sp-current">
            <span>{current.text}</span>
            <span className="sp-buttons">
              <button className="btn btn-primary" onClick={() => setPath([...path, true])}>
                Да
              </button>
              <button className="btn" onClick={() => setPath([...path, false])}>
                Нет
              </button>
            </span>
          </li>
        )}
      </ol>
      {answer && (
        <div className="sp-result">
          <div className="sp-title">{answer.title}</div>
          <div className="sp-tools">{answer.tools}</div>
          <p>{answer.note}</p>
        </div>
      )}
      <div className="viz-foot">
        <div className="viz-note">Вопросы идут в порядке приоритета: сначала исключаем случаи, где useState вообще не нужен.</div>
        <div className="viz-controls">
          <button className="btn" onClick={() => setPath([])} disabled={path.length === 0}>
            Сначала
          </button>
        </div>
      </div>
    </figure>
  );
}
