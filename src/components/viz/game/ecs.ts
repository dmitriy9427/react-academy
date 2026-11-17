// Модель EcsViz (урок 43/04): мир из 8 сущностей в четырёх раскладках памяти и что читает система.
// Раскладки: объекты (массив объектов в куче), SoA по номеру сущности (как bitECS), sparse set на компонент (как EnTT),
// архетипы (таблица на каждый набор компонентов, как Unity DOTS, Bevy, flecs). Состояние меняется переключением
// компонента у сущности — модель повторяет, что при этом делает каждая раскладка (swap-remove, переезд между таблицами).

export const COMPONENTS = ['Position', 'Velocity', 'Health', 'Sprite'] as const;
export type Comp = (typeof COMPONENTS)[number];
export const SHORT: Record<Comp, string> = { Position: 'P', Velocity: 'V', Health: 'H', Sprite: 'S' };
export const FIELDS: Record<Comp, string[]> = { Position: ['x', 'y'], Velocity: ['vx', 'vy'], Health: ['hp'], Sprite: ['spr'] };

export const NAMES = ['игрок', 'пуля', 'сундук', 'враг', 'дерево', 'пуля', 'враг', 'триггер'];
const START: Comp[][] = [
  ['Position', 'Velocity', 'Health', 'Sprite'],
  ['Position', 'Velocity', 'Sprite'],
  ['Position', 'Health', 'Sprite'],
  ['Position', 'Velocity', 'Health', 'Sprite'],
  ['Position', 'Sprite'],
  ['Position', 'Velocity', 'Sprite'],
  ['Position', 'Velocity', 'Health', 'Sprite'],
  ['Position'],
];

/** Значение поля у сущности (одинаковое во всех раскладках — меняется только место в памяти). */
export function fieldValue(e: number, field: string): string {
  switch (field) {
    case 'x': return String(40 + e * 50);
    case 'y': return String([200, 120, 210, 90, 230, 140, 60, 180][e]);
    case 'vx': return String([3, 9, 0, -2, 0, 9, 2, 0][e]);
    case 'vy': return String([0, 0, 0, 1, 0, 0, -1, 0][e]);
    case 'hp': return String([100, 0, 30, 40, 0, 0, 40, 0][e]);
    case 'spr': return ['@', '•', '▣', 'E', '♣', '•', 'E', '?'][e];
    default: return '';
  }
}

export type SystemId = 'none' | 'move' | 'render' | 'life';
export const SYSTEMS: { id: SystemId; label: string; needs: Comp[]; writes: Comp[]; code: string }[] = [
  { id: 'none', label: 'нет', needs: [], writes: [], code: '' },
  { id: 'move', label: 'движение', needs: ['Position', 'Velocity'], writes: ['Position'], code: 'x += vx·dt; y += vy·dt' },
  { id: 'render', label: 'рисование', needs: ['Position', 'Sprite'], writes: [], code: 'нарисовать spr в (x, y)' },
  { id: 'life', label: 'жизнь', needs: ['Health'], writes: [], code: 'hp ≤ 0 → удалить' },
];

export type Table = { comps: Comp[]; entities: number[] };
export type World = {
  has: Comp[][];
  /** Sparse set: для каждого компонента — плотный массив сущностей (порядок в памяти). */
  dense: Record<Comp, number[]>;
  /** Архетипы в порядке создания; пустые таблицы не удаляются (как в настоящих ECS). */
  tables: Table[];
};

export const keyOf = (comps: Comp[]) => COMPONENTS.filter((c) => comps.includes(c)).map((c) => SHORT[c]).join('') || '∅';

function tableFor(tables: Table[], comps: Comp[]): Table {
  const key = keyOf(comps);
  let t = tables.find((x) => keyOf(x.comps) === key);
  if (!t) {
    t = { comps: COMPONENTS.filter((c) => comps.includes(c)), entities: [] };
    tables.push(t);
  }
  return t;
}

/** Удалить элемент с переносом последнего на его место; вернуть, кто переехал (или null). */
function swapRemove(list: number[], e: number): number | null {
  const i = list.indexOf(e);
  const last = list.pop()!;
  if (last === e) return null;
  list[i] = last;
  return last;
}

export function initialWorld(): World {
  const world: World = { has: START.map((c) => [...c]), dense: { Position: [], Velocity: [], Health: [], Sprite: [] }, tables: [] };
  world.has.forEach((comps, e) => {
    comps.forEach((c) => world.dense[c].push(e));
    tableFor(world.tables, comps).entities.push(e);
  });
  return world;
}

export type Change = { world: World; notes: Record<Layout, string> };

/** Добавить или снять компонент у сущности: что происходит в каждой раскладке. */
export function toggle(world: World, e: number, comp: Comp): Change {
  const has = world.has.map((c) => [...c]);
  const dense = Object.fromEntries(COMPONENTS.map((c) => [c, [...world.dense[c]]])) as World['dense'];
  const tables = world.tables.map((t) => ({ comps: [...t.comps], entities: [...t.entities] }));
  const before = has[e];
  const removing = before.includes(comp);
  const after = removing ? before.filter((c) => c !== comp) : COMPONENTS.filter((c) => c === comp || before.includes(c));
  has[e] = after;
  const who = `e${e}`;

  let sparseNote: string;
  if (removing) {
    const pos = dense[comp].indexOf(e);
    const moved = swapRemove(dense[comp], e);
    sparseNote = moved === null
      ? `${who} была последней в ${comp}.dense — просто убрали конец массива.`
      : `${comp}.dense: на место ${who} (индекс ${pos}) переехала последняя e${moved}, sparse[e${moved}] = ${pos}. Дыр нет, порядок изменился.`;
  } else {
    dense[comp].push(e);
    sparseNote = `${comp}.dense: ${who} дописана в конец (индекс ${dense[comp].length - 1}), sparse[${who}] = ${dense[comp].length - 1}.`;
  }

  const from = tables.find((t) => t.entities.includes(e))!;
  const fromKey = keyOf(from.comps);
  const moved = swapRemove(from.entities, e);
  const existed = tables.some((t) => keyOf(t.comps) === keyOf(after));
  const to = tableFor(tables, after);
  to.entities.push(e);
  const archNote =
    `${who} переехала из таблицы [${fromKey}] в [${keyOf(after)}]${existed ? '' : ' (новая таблица)'}: ` +
    `все её компоненты скопированы в конец новой таблицы` +
    (moved === null ? '.' : `, а в старой на её место встала последняя e${moved}.`);

  const notes: Record<Layout, string> = {
    objects: removing ? `У объекта ${who} удалено поле ${comp} (delete или = undefined) — форма объекта меняется, V8 может перевести его в медленный режим.` : `Объекту ${who} добавлено поле ${comp} — новая форма (hidden class) объекта.`,
    soa: removing ? `В массивах ${comp} ячейка ${e} стала пустой (дыра), бит ${SHORT[comp]} в маске ${who} сброшен. Ничего не двигается.` : `В массивах ${comp} заполнена ячейка ${e}, бит ${SHORT[comp]} в маске ${who} поставлен. Ничего не двигается.`,
    sparse: sparseNote,
    archetypes: archNote,
  };
  return { world: { has, dense, tables }, notes };
}

// ---------- Раскладки памяти ----------

export type Layout = 'objects' | 'soa' | 'sparse' | 'archetypes';
export const LAYOUTS: { id: Layout; label: string }[] = [
  { id: 'objects', label: 'объекты' },
  { id: 'soa', label: 'SoA по номеру' },
  { id: 'sparse', label: 'sparse set' },
  { id: 'archetypes', label: 'архетипы' },
];

/** idle — не трогали; empty — дыра (место есть, данных нет); check — прочитали, чтобы решить; read/write — данные. */
export type CellState = 'idle' | 'empty' | 'check' | 'read' | 'write';
export type Cell = { text: string; entity: number | null; state: CellState };
export type Row = { label: string; cells: Cell[]; kind?: 'meta' | 'data' };
export type Group = { title: string; note?: string; rows: Row[]; active?: boolean };

export type Stats = {
  /** Сколько элементов перебрала система и что это за элементы. */
  visited: number;
  /** Формы слова для 1, 2, 5: ['объект', 'объекта', 'объектов']. */
  unit: [string, string, string];
  /** Сколько сущностей подошло под запрос. */
  matched: number[];
  /** Сколько значений компонентов прочитано/записано. */
  values: number;
  /** Непрерывных отрезков памяти с данными, по которым прошла система. */
  runs: number;
  /** Пустых ячеек в раскладке (место занято, данных нет). */
  holes: number;
  /** Всего ячеек под данные компонентов. */
  slots: number;
};

export type Picture = { groups: Group[]; stats: Stats };

/** Русское склонение после числа: plural(4, ['запись', 'записи', 'записей']) → 'записи'. */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const sysOf = (id: SystemId) => SYSTEMS.find((s) => s.id === id)!;
const dataState = (sys: ReturnType<typeof sysOf>, c: Comp): CellState => (sys.writes.includes(c) ? 'write' : 'read');

/** Число непрерывных отрезков read/write в строке. */
function runsIn(cells: Cell[]): number {
  let n = 0;
  cells.forEach((c, i) => {
    const on = c.state === 'read' || c.state === 'write';
    const prev = i > 0 && (cells[i - 1].state === 'read' || cells[i - 1].state === 'write');
    if (on && !prev) n++;
  });
  return n;
}

export function picture(world: World, layout: Layout, system: SystemId): Picture {
  const sys = sysOf(system);
  const on = system !== 'none';
  const matches = (e: number) => on && sys.needs.every((c) => world.has[e].includes(c));
  const matched = world.has.map((_, e) => e).filter(matches);
  const groups: Group[] = [];
  let visited = 0;
  let unit: Stats['unit'] = ['сущность', 'сущности', 'сущностей'];

  if (layout === 'objects') {
    // Массив ссылок + объекты где-то в куче. Система обходит все объекты и проверяет поля.
    visited = on ? world.has.length : 0;
    unit = ['объект', 'объекта', 'объектов'];
    groups.push({
      title: 'entities: массив ссылок',
      rows: [{ label: 'ссылка', kind: 'meta', cells: world.has.map((_, e) => ({ text: `→e${e}`, entity: e, state: on ? 'check' : 'idle' })) }],
    });
    world.has.forEach((comps, e) => {
      const cells: Cell[] = [];
      comps.forEach((c) => FIELDS[c].forEach((f) => cells.push({
        text: `${f} ${fieldValue(e, f)}`, entity: e,
        state: matches(e) && sys.needs.includes(c) ? dataState(sys, c) : 'idle',
      })));
      groups.push({ title: `e${e} ${NAMES[e]}`, note: `объект в куче, адрес ~0x${(0x1a40 + [5, 1, 7, 2, 6, 0, 4, 3][e] * 0x90).toString(16)}`, rows: [{ label: comps.map((c) => SHORT[c]).join(''), cells }], active: matches(e) });
    });
  }

  if (layout === 'soa') {
    // Как bitECS: на каждое поле — массив длиной «число сущностей», индекс = номер сущности.
    // Запрос хранит готовый список подходящих сущностей (обновляется при добавлении/снятии компонента).
    visited = matched.length;
    groups.push({
      title: 'маски и список запроса',
      rows: [
        { label: 'маска', kind: 'meta', cells: world.has.map((comps, e) => ({ text: COMPONENTS.map((c) => (comps.includes(c) ? SHORT[c] : '·')).join(''), entity: e, state: 'idle' })) },
        ...(on ? [{ label: `запрос ${sys.needs.map((c) => SHORT[c]).join('')}`, kind: 'meta' as const, cells: matched.map((e) => ({ text: `e${e}`, entity: e, state: 'check' as CellState })) }] : []),
      ],
    });
    COMPONENTS.forEach((c) => {
      groups.push({
        title: c,
        active: on && sys.needs.includes(c),
        rows: FIELDS[c].map((f) => ({
          label: `${c}.${f}`,
          cells: world.has.map((comps, e) => {
            if (!comps.includes(c)) return { text: '·', entity: e, state: 'empty' as CellState };
            return { text: fieldValue(e, f), entity: e, state: matches(e) && sys.needs.includes(c) ? dataState(sys, c) : 'idle' };
          }),
        })),
      });
    });
  }

  if (layout === 'sparse') {
    // Как EnTT: у каждого компонента sparse (номер сущности → индекс) и плотные массивы.
    // Система идёт по самому короткому набору и спрашивает остальные через sparse.
    const lead = on ? [...sys.needs].sort((a, b) => world.dense[a].length - world.dense[b].length)[0] : null;
    visited = lead ? world.dense[lead].length : 0;
    unit = ['запись', 'записи', 'записей'].map((w) => (lead ? `${w} ${lead}` : w)) as Stats['unit'];
    COMPONENTS.forEach((c) => {
      const d = world.dense[c];
      const needed = on && sys.needs.includes(c);
      const checked = needed && c !== lead;
      groups.push({
        title: c + (c === lead ? ' — самый короткий, по нему идём' : ''),
        active: needed,
        rows: [
          {
            label: 'sparse', kind: 'meta',
            cells: world.has.map((_, e) => {
              const i = d.indexOf(e);
              const looked = checked && lead !== null && world.dense[lead].includes(e);
              return { text: i < 0 ? '·' : String(i), entity: e, state: looked ? 'check' : i < 0 ? 'empty' : 'idle' };
            }),
          },
          { label: 'dense', kind: 'meta', cells: d.map((e) => ({ text: `e${e}`, entity: e, state: c === lead ? 'check' : 'idle' })) },
          ...FIELDS[c].map((f) => ({
            label: f,
            cells: d.map((e) => ({ text: fieldValue(e, f), entity: e, state: (matches(e) && needed ? dataState(sys, c) : 'idle') as CellState })),
          })),
        ],
      });
    });
  }

  if (layout === 'archetypes') {
    // Таблица на каждый набор компонентов; колонки — поля; система берёт таблицы, где есть все нужные компоненты.
    visited = on ? world.tables.length : 0;
    unit = ['таблица', 'таблицы', 'таблиц'];
    world.tables.forEach((t) => {
      const ok = on && sys.needs.every((c) => t.comps.includes(c));
      groups.push({
        title: `[${keyOf(t.comps)}]`,
        note: t.entities.length ? undefined : 'пустая таблица',
        active: ok,
        rows: [
          { label: 'сущность', kind: 'meta', cells: t.entities.map((e) => ({ text: `e${e}`, entity: e, state: ok ? 'check' : 'idle' })) },
          ...t.comps.flatMap((c) => FIELDS[c].map((f) => ({
            label: `${SHORT[c]}.${f}`,
            cells: t.entities.map((e) => ({ text: fieldValue(e, f), entity: e, state: (ok && sys.needs.includes(c) ? dataState(sys, c) : 'idle') as CellState })),
          }))),
        ],
      });
    });
  }

  const dataRows = groups.flatMap((g) => g.rows.filter((r) => r.kind !== 'meta'));
  const all = dataRows.flatMap((r) => r.cells);
  return {
    groups,
    stats: {
      visited,
      unit,
      matched,
      values: all.filter((c) => c.state === 'read' || c.state === 'write').length,
      runs: dataRows.reduce((s, r) => s + runsIn(r.cells), 0),
      holes: all.filter((c) => c.state === 'empty').length,
      slots: all.length,
    },
  };
}
