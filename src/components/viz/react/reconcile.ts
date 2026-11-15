/**
 * Учебная модель reconciliation (сравнения деревьев) — по ReactChildFiber:
 * идентичность узла = тип + key (а без key — индекс среди детей). Узлы — «экземпляры» с id и state.
 */
export interface El {
  type: string;
  key?: string | number;
  text?: string;
  /** state, с которым экземпляр создаётся (то, что «ввёл пользователь» ДО обновления или '' у нового) */
  state?: string;
  children?: El[];
}

export type Status = 'create' | 'keep' | 'update' | 'move';

export interface Inst {
  id: number;
  type: string;
  key?: string | number;
  text?: string;
  state: string;
  status: Status;
  children: Inst[];
}

const ident = (key: string | number | undefined, index: number) => (key !== undefined ? `k:${key}` : `i:${index}`);

function build(el: El, ids: { n: number }): Inst {
  const id = ++ids.n;
  return {
    id,
    type: el.type,
    key: el.key,
    text: el.text,
    state: el.state ?? '',
    status: 'create',
    children: (el.children ?? []).map((c) => build(c, ids)),
  };
}

/** Первый показ: все узлы новые. */
export function mount(el: El, ids: { n: number } = { n: 0 }): Inst {
  return build(el, ids);
}

export function collectIds(node: Inst, out: number[] = []): number[] {
  out.push(node.id);
  node.children.forEach((c) => collectIds(c, out));
  return out;
}

/** Сравнить старый экземпляр с новым элементом. deleted — размонтированные поддеревья. */
export function update(prev: Inst, el: El, ids: { n: number }, deleted: Inst[]): Inst {
  if (prev.type !== el.type || prev.key !== el.key) {
    deleted.push(prev);
    return build(el, ids);
  }
  return {
    id: prev.id,
    type: prev.type,
    key: prev.key,
    text: el.text,
    state: prev.state, // главное: state остаётся у экземпляра, а не берётся из нового элемента
    status: prev.text === el.text ? 'keep' : 'update',
    children: reconcileChildren(prev.children, el.children ?? [], ids, deleted),
  };
}

export function reconcileChildren(oldKids: Inst[], newKids: El[], ids: { n: number }, deleted: Inst[]): Inst[] {
  const byIdent = new Map<string, { inst: Inst; index: number }>();
  oldKids.forEach((inst, index) => byIdent.set(ident(inst.key, index), { inst, index }));
  const used = new Set<Inst>();
  let lastPlaced = 0;
  const result = newKids.map((el, i) => {
    const hit = byIdent.get(ident(el.key, i));
    if (!hit || hit.inst.type !== el.type) return build(el, ids);
    used.add(hit.inst);
    const next = update(hit.inst, el, ids, deleted);
    if (hit.index < lastPlaced) next.status = 'move';
    else lastPlaced = hit.index;
    return next;
  });
  oldKids.forEach((inst) => {
    if (!used.has(inst)) deleted.push(inst);
  });
  return result;
}

export interface Scenario {
  id: string;
  group: 'position' | 'list';
  label: string;
  before: El;
  after: El;
  /** Что произойдёт и почему */
  note: string;
}

const li = (key: string | number | undefined, text: string, state: string): El => ({ type: 'li', key, text, state });
const ul = (children: El[]): El => ({ type: 'ul', children });

export const SCENARIOS: Scenario[] = [
  {
    id: 'same-type',
    group: 'position',
    label: 'Тот же тип, та же позиция',
    before: { type: 'div', children: [{ type: 'TextField', text: 'Логин', state: 'anna' }] },
    after: { type: 'div', children: [{ type: 'TextField', text: 'Логин админа', state: '' }] },
    note: 'Тип `TextField` и позиция те же — экземпляр #2 сохранён, обновился только текст-проп. Его state `anna` остался: React не смотрит на то, что в новом элементе «state» пустой — у элементов его нет.',
  },
  {
    id: 'other-type',
    group: 'position',
    label: 'Другой тип в той же позиции',
    before: { type: 'div', children: [{ type: 'TextField', text: 'Логин', state: 'anna' }] },
    after: { type: 'div', children: [{ type: 'PasswordField', text: 'Пароль', state: '' }] },
    note: '`TextField` ≠ `PasswordField`: старое поддерево (#2) размонтировано целиком, новое (#3) создано с нуля. State `anna` потерян. `div` выше — тот же тип, он сохранён.',
  },
  {
    id: 'wrapper',
    group: 'position',
    label: 'Добавили обёртку-div',
    before: { type: 'main', children: [{ type: 'Counter', text: 'счётчик', state: '7' }] },
    after: { type: 'main', children: [{ type: 'div', children: [{ type: 'Counter', text: 'счётчик', state: '' }] }] },
    note: 'Позиция та же, но тип там теперь `div`, а не `Counter`. Старый `Counter` с его 7 размонтирован, внутри `div` создан новый: обёртка стоила счётчику состояния.',
  },
  {
    id: 'key-reset',
    group: 'position',
    label: 'Сброс через key',
    before: { type: 'main', children: [{ type: 'Chat', key: 1, text: 'Анна', state: 'Привет, как…' }] },
    after: { type: 'main', children: [{ type: 'Chat', key: 2, text: 'Борис', state: '' }] },
    note: 'Тип тот же, но `key` другой — это другая идентичность. Экземпляр #2 уничтожен, #3 создан: черновик не «переехал» к Борису. Это штатный способ сбросить state.',
  },
  {
    id: 'nested',
    group: 'position',
    label: 'Компонент объявлен внутри компонента',
    before: { type: 'Parent', children: [{ type: 'Child (функция №1)', text: 'input', state: 'abc' }] },
    after: { type: 'Parent', children: [{ type: 'Child (функция №2)', text: 'input', state: '' }] },
    note: 'На каждом рендере `Parent` объявляет `Child` заново — это новая функция, а типы сравниваются по ссылке. Для React это другой тип: поддерево пересоздаётся при каждом нажатии, и поле теряет текст и фокус.',
  },
  {
    id: 'prepend-keys',
    group: 'list',
    label: 'Вставка в начало, key = id',
    before: ul([li('a', 'Анна', 'a1'), li('b', 'Борис', 'b1'), li('c', 'Вера', 'c1')]),
    after: ul([li('x', 'Ксения', ''), li('a', 'Анна', ''), li('b', 'Борис', ''), li('c', 'Вера', '')]),
    note: 'Ключи подсказали, кто есть кто: старые три экземпляра найдены и сохранили свой state, создан один новый. В DOM — одна вставка.',
  },
  {
    id: 'prepend-index',
    group: 'list',
    label: 'Вставка в начало, без key (по индексу)',
    before: ul([li(undefined, 'Анна', 'a1'), li(undefined, 'Борис', 'b1'), li(undefined, 'Вера', 'c1')]),
    after: ul([li(undefined, 'Ксения', ''), li(undefined, 'Анна', ''), li(undefined, 'Борис', ''), li(undefined, 'Вера', '')]),
    note: 'Без key React сопоставляет по индексу: #2 (был Анной, state `a1`) теперь показывает Ксению, #3 — Анну и так далее; новый узел создан в конце. Все state «съехали» на соседей, и обновлены все три строки.',
  },
  {
    id: 'reorder',
    group: 'list',
    label: 'Перестановка, key = id',
    before: ul([li('a', 'Анна', 'a1'), li('b', 'Борис', 'b1'), li('c', 'Вера', 'c1')]),
    after: ul([li('c', 'Вера', ''), li('a', 'Анна', ''), li('b', 'Борис', '')]),
    note: 'Все три узла найдены по ключам, state на месте. React двигает те, чей старый индекс меньше «последнего поставленного»: Вера осталась опорной (старый индекс 2), поэтому «move» получили Анна и Борис, а не Вера.',
  },
  {
    id: 'remove-index',
    group: 'list',
    label: 'Удаление из середины, без key',
    before: ul([li(undefined, 'Анна', 'a1'), li(undefined, 'Борис', 'b1'), li(undefined, 'Вера', 'c1')]),
    after: ul([li(undefined, 'Анна', ''), li(undefined, 'Вера', '')]),
    note: 'Удалили Бориса, а размонтирован последний экземпляр (#4). Экземпляр #3 с state Бориса `b1` теперь показывает Веру — ввод Бориса «переехал» к ней.',
  },
  {
    id: 'remove-keys',
    group: 'list',
    label: 'Удаление из середины, key = id',
    before: ul([li('a', 'Анна', 'a1'), li('b', 'Борис', 'b1'), li('c', 'Вера', 'c1')]),
    after: ul([li('a', 'Анна', ''), li('c', 'Вера', '')]),
    note: 'Размонтирован именно экземпляр Бориса (#3), у Веры остался её `c1`.',
  },
];
