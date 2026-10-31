import { useState } from 'react';

interface Change {
  label: string;
  /** Это баг (тест обязан упасть) или безопасный рефакторинг (тест обязан остаться зелёным). */
  bug: boolean;
  note: string;
}

interface TestCase {
  title: string;
  code: string;
  /** Падает ли тест при каждом изменении — по индексу в CHANGES. */
  fails: boolean[];
}

const CHANGES: Change[] = [
  { label: 'items: массив → Map', bug: false, note: 'Внутреннее хранение поменялось, поведение то же.' },
  { label: 'переименовать _recalc() → updateTotal()', bug: false, note: 'Приватный метод. Пользователю корзины всё равно, как он называется.' },
  { label: 'считать total лениво в геттере', bug: false, note: 'Другой момент вычисления, тот же результат.' },
  { label: 'БАГ: добавление того же товара не увеличивает qty', bug: true, note: 'Теперь второй add того же id ничего не меняет.' },
  { label: 'БАГ: скидка применяется дважды', bug: true, note: 'Total стал меньше правильного.' },
];

const IMPL: TestCase[] = [
  { title: 'проверяет внутренний массив', code: "expect(cart.items[0]).toEqual({ id: 'a', qty: 2 })", fails: [true, false, false, true, false] },
  { title: 'шпионит за приватным методом', code: "expect(spyOn(cart, '_recalc')).toHaveBeenCalledTimes(2)", fails: [false, true, true, false, false] },
  { title: 'снапшот всего объекта', code: 'expect(cart).toMatchSnapshot()', fails: [true, false, true, true, true] },
];

const BEHAVIOR: TestCase[] = [
  { title: 'количество через публичный API', code: "cart.add('a'); cart.add('a');\nexpect(cart.count('a')).toBe(2)", fails: [false, false, false, true, false] },
  { title: 'итог со скидкой', code: "cart.applyCoupon('-10%');\nexpect(cart.total).toBe(180)", fails: [false, false, false, false, true] },
];

/** Тесты деталей реализации против тестов поведения: кто краснеет при рефакторинге, а кто — при баге. */
export function RefactorSafety() {
  const [change, setChange] = useState(0);
  const c = CHANGES[change];

  const verdict = (failed: boolean) => {
    if (c.bug) return failed ? { cls: 'good', text: 'упал — поймал баг' } : { cls: 'bad', text: 'зелёный — баг пропущен' };
    return failed ? { cls: 'bad', text: 'упал — ложная тревога' } : { cls: 'good', text: 'зелёный — верно' };
  };
  const column = (title: string, list: TestCase[]) => (
    <div className="rs-col">
      <div className="rs-col-title">{title}</div>
      {list.map((t) => {
        const failed = t.fails[change];
        const v = verdict(failed);
        return (
          <div key={t.title} className={`rs-test ${v.cls}`}>
            <div className="rs-test-head">
              <span className={failed ? 'rs-red' : 'rs-green'}>{failed ? '✗' : '✓'}</span> {t.title}
            </div>
            <pre>{t.code}</pre>
            <div className="rs-verdict">{v.text}</div>
          </div>
        );
      })}
    </div>
  );

  return (
    <figure className="viz refactor-safety">
      <figcaption className="viz-title">Что меняем в корзине — и как реагируют тесты</figcaption>
      <div className="rs-changes">
        {CHANGES.map((ch, i) => (
          <button key={ch.label} className={`chip ${i === change ? 'active' : ''} ${ch.bug ? 'rs-bug' : ''}`} onClick={() => setChange(i)}>
            {ch.label}
          </button>
        ))}
      </div>
      <div className="rs-grid">
        {column('Тесты реализации', IMPL)}
        {column('Тесты поведения', BEHAVIOR)}
      </div>
      <div className="viz-note">
        {c.note} Хороший тест <strong>краснеет только от багов</strong>. Ложная тревога при рефакторинге стоит дорого: команда
        привыкает «чинить тесты», а не код, и перестаёт им доверять.
      </div>
    </figure>
  );
}
