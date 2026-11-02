import { exercise, quiz } from '../../src/data/types';

const MATRIX = `
const MATRIX = [
  { level: 'Junior',    min: { tech: 1, autonomy: 1, impact: 1, communication: 1, ownership: 1 } },
  { level: 'Middle',    min: { tech: 2, autonomy: 2, impact: 2, communication: 2, ownership: 2 } },
  { level: 'Senior',    min: { tech: 3, autonomy: 3, impact: 3, communication: 3, ownership: 3 } },
  { level: 'Staff',     min: { tech: 4, autonomy: 4, impact: 4, communication: 4, ownership: 3 } },
  { level: 'Principal', min: { tech: 5, autonomy: 5, impact: 5, communication: 4, ownership: 4 } },
];
`;

export const growthQuiz = quiz({
  id: 'career-growth-quiz',
  level: 'M',
  question: 'Что на самом деле отличает сеньора от мидла в большинстве компаний? (несколько ответов)',
  options: [
    { text: 'Масштаб самостоятельности: мидл решает поставленную задачу, сеньор сам формулирует проблему, выбирает подход, снимает риски и доводит результат до пользователя', correct: true, explain: 'Рост идёт по оси «кто определяет задачу и отвечает за исход», а не по оси «сколько API знаешь». Технические знания — необходимое, но не достаточное условие.' },
    { text: 'Влияние на команду: ревью, менторство, документы и решения, после которых другие работают лучше', correct: true, explain: 'Сеньор — множитель: качество и скорость команды растут от его присутствия. Это видно в метриках и в том, как работают соседи.' },
    { text: 'Стаж: пять лет в профессии автоматически дают уровень Senior', explain: 'Годы без роста ответственности — это «один год опыта, повторённый пять раз». Уровень определяется масштабом результата, а не календарём.' },
    { text: 'Знание максимального количества фреймворков и библиотек', explain: 'Широта полезна, но сеньора отличают глубина понимания принципов и умение выбирать и обосновывать компромиссы, а не список модных названий.' },
  ],
});

export const ladderQuiz = quiz({
  id: 'career-ladder-quiz',
  level: 'S',
  question: 'Разработчик хочет «дорасти до Staff». Какой план наиболее разумен?',
  options: [
    { text: 'Сверить ожидания уровня с руководителем, найти недостающие измерения (обычно масштаб влияния и коммуникацию), взять проект, который их требует, и собирать доказательства: решения, документы, результаты других людей', correct: true, explain: 'Повышают за уже демонстрируемое поведение на следующем уровне. Нужны ясные критерии, подходящая возможность и свидетельства — тогда решение комитета предсказуемо.' },
    { text: 'Учить новые технологии, пока не станет «самым технически сильным в команде»', explain: 'Глубина — только одна ось. Staff-уровень требует влияния через несколько команд и ответственности за результат; сильный одиночка без этого остаётся сильным Senior.' },
    { text: 'Взять как можно больше задач и работать больше, чтобы заметили', explain: 'Объём — не масштаб. Это быстрый путь к выгоранию без изменения характера работы (кто и что решает).' },
    { text: 'Ждать, пока руководитель предложит повышение', explain: 'Руководитель не видит всей вашей работы. Критерии, цели и доказательства обсуждаются заранее, а не в момент пересмотра.' },
  ],
});

export const assessExercise = exercise({
  id: 'career-assess-level',
  title: 'assessLevel: уровень по матрице',
  level: 'J',
  starter: `${MATRIX}
// scores — оценки по измерениям, например { tech: 3, autonomy: 3, impact: 2, communication: 3, ownership: 3 }.
// assessLevel(scores) -> название самого высокого уровня из MATRIX, у которого ВСЕ измерения не ниже порога (min),
// или null, если не подходит даже Junior. Недостающее измерение считается 0.
// Уровень определяет самое слабое измерение, а не среднее: одно просевшее измерение не даёт перепрыгнуть уровень.
function assessLevel(scores) {
  return null;
}
`,
  solution: `${MATRIX}
function assessLevel(scores) {
  let result = null;
  for (const { level, min } of MATRIX) {
    const ok = Object.keys(min).every((dim) => (scores[dim] ?? 0) >= min[dim]);
    if (ok) result = level;
  }
  return result;
}
`,
  tests: `
it('ровные оценки дают соответствующий уровень', () => {
  expect(assessLevel({ tech: 2, autonomy: 2, impact: 2, communication: 2, ownership: 2 })).toBe('Middle');
  expect(assessLevel({ tech: 3, autonomy: 3, impact: 3, communication: 3, ownership: 3 })).toBe('Senior');
});

it('одно слабое измерение ограничивает уровень', () => {
  expect(assessLevel({ tech: 5, autonomy: 5, impact: 1, communication: 5, ownership: 5 })).toBe('Junior');
  expect(assessLevel({ tech: 4, autonomy: 4, impact: 4, communication: 2, ownership: 4 })).toBe('Middle');
});

it('высокие оценки дают высокий уровень', () => {
  expect(assessLevel({ tech: 5, autonomy: 5, impact: 5, communication: 4, ownership: 4 })).toBe('Principal');
  expect(assessLevel({ tech: 4, autonomy: 4, impact: 4, communication: 4, ownership: 3 })).toBe('Staff');
});

it('пропущенные измерения считаются нулём; ниже Junior — null', () => {
  expect(assessLevel({ tech: 5 })).toBeNull();
  expect(assessLevel({})).toBeNull();
  expect(assessLevel({ tech: 0, autonomy: 1, impact: 1, communication: 1, ownership: 1 })).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем матрица', text: 'Матрица уровней превращает расплывчатое «ты уже сеньор?» в проверяемый список ожиданий по измерениям: техника, самостоятельность, масштаб влияния, коммуникация, ответственность. Она нужна обеим сторонам: разработчик видит, куда расти, руководитель — на чём основывает оценку.' },
      { title: 'Минимум, а не среднее', text: 'Уровень присваивают, когда **все** измерения достигли порога. Среднее арифметическое прячет провалы: блестящая техника и нулевое влияние в среднем выглядят прилично, но в роли Senior такой человек не справится.', code: `Object.keys(min).every((dim) => (scores[dim] ?? 0) >= min[dim])` },
      { title: 'Поиск самого высокого', text: 'Идём по уровням снизу вверх и запоминаем последний, прошедший проверку. Так результат не зависит от порядка ключей, а пороги растут монотонно.' },
      { title: 'Ограничения модели', text: 'Реальные матрицы описывают поведение словами и примерами, а не числом 1–5; оценка — разговор с руководителем и коллегами, а не формула. Число полезно как опора для самопроверки.' },
    ],
    mistakes: [
      'Считать средний балл: сильная сторона компенсирует слабую, и уровень завышается.',
      'Брать первый подошедший уровень вместо самого высокого.',
      'Падать на отсутствующем измерении вместо того, чтобы считать его нулём.',
    ],
  },
  hints: [
    'Для каждого уровня проверьте все измерения порога через `every`.',
    'Значение `scores[dim] ?? 0` защищает от пропущенного измерения.',
    'Запоминайте последний подошедший уровень, проходя список по возрастанию.',
  ],
});

export const gapExercise = exercise({
  id: 'career-gap-plan',
  title: 'gapPlan: что подтянуть до следующего уровня',
  level: 'M',
  starter: `${MATRIX}
// gapPlan(scores, target) -> [{ dim, have, need, gap }] — измерения, где оценка ниже порога уровня target.
//   • need берётся из MATRIX по имени уровня target; have = scores[dim] ?? 0; gap = need - have;
//   • порядок: по убыванию gap, при равенстве — в порядке измерений в MATRIX (tech, autonomy, impact, communication, ownership);
//   • если все пороги выполнены — пустой массив;
//   • неизвестный уровень → бросить Error('unknown level: ' + target).
function gapPlan(scores, target) {
  return [];
}
`,
  solution: `${MATRIX}
function gapPlan(scores, target) {
  const row = MATRIX.find((r) => r.level === target);
  if (!row) throw new Error('unknown level: ' + target);
  const dims = Object.keys(row.min);
  return dims
    .map((dim, order) => ({ dim, have: scores[dim] ?? 0, need: row.min[dim], order }))
    .map((x) => ({ ...x, gap: x.need - x.have }))
    .filter((x) => x.gap > 0)
    .sort((a, b) => b.gap - a.gap || a.order - b.order)
    .map(({ dim, have, need, gap }) => ({ dim, have, need, gap }));
}
`,
  tests: `
it('перечисляет только недостающие измерения', () => {
  const plan = gapPlan({ tech: 3, autonomy: 3, impact: 2, communication: 3, ownership: 3 }, 'Senior');
  expect(plan).toEqual([{ dim: 'impact', have: 2, need: 3, gap: 1 }]);
});

it('сортирует по размеру разрыва, затем по порядку измерений', () => {
  const plan = gapPlan({ tech: 3, autonomy: 2, impact: 1, communication: 1, ownership: 3 }, 'Senior');
  expect(plan.map((p) => p.dim)).toEqual(['impact', 'communication', 'autonomy']);
  expect(plan.map((p) => p.gap)).toEqual([2, 2, 1]);
});

it('если уровень достигнут — пусто', () => {
  expect(gapPlan({ tech: 4, autonomy: 4, impact: 4, communication: 4, ownership: 4 }, 'Senior')).toEqual([]);
});

it('пропущенное измерение — ноль; неизвестный уровень — ошибка', () => {
  expect(gapPlan({}, 'Junior').map((p) => p.gap)).toEqual([1, 1, 1, 1, 1]);
  expect(() => gapPlan({}, 'CTO')).toThrow('unknown level: CTO');
});
`,
  walkthrough: {
    steps: [
      { title: 'От оценки к плану', text: 'Оценка без плана — просто число. Разрыв до целевого уровня показывает, **что именно** прокачивать. Это основа разговора с руководителем: «до Senior мне не хватает влияния и коммуникации — вот проект, который это даст».' },
      { title: 'Строим разрыв', text: 'Для каждого измерения порога считаем `need - have`; оставляем только положительные разрывы.', code: `.map((x) => ({ ...x, gap: x.need - x.have })).filter((x) => x.gap > 0)` },
      { title: 'Порядок', text: 'Сначала самые большие разрывы: они блокируют повышение сильнее всего. При равенстве сохраняется порядок измерений матрицы — результат предсказуем и тестируем.' },
      { title: 'Как превратить в действия', text: 'К каждому разрыву подбирают практику: влияние — ведение кросс-командной инициативы; коммуникация — написание RFC и доклад; самостоятельность — постановка задач вместо исполнения. Разрыв в баллах — повод для вопроса, а не диагноз.' },
    ],
    mistakes: [
      'Пытаться закрыть все разрывы одновременно: выберите один–два на квартал.',
      'Сортировать только по gap без tie-breaker: порядок результата «плавает».',
      'Работать только над сильными сторонами — повышение блокирует слабейшее измерение.',
    ],
  },
  hints: [
    'Найдите строку матрицы по имени уровня; нет такой — бросьте `Error`.',
    'Сопоставьте каждому измерению объект с `have`, `need`, `gap` и исходным порядком.',
    'Отфильтруйте `gap > 0`, отсортируйте по `b.gap - a.gap || a.order - b.order`.',
  ],
});

export const selfAssessExercise = exercise({
  id: 'career-self-assessment',
  title: '🔧 createSelfAssessment: чек-лист самооценки с прогрессом',
  level: 'S',
  starter: `
// Интерактивный чек-лист: пункты сгруппированы по уровням; пользователь отмечает, что уже делает уверенно.
// createSelfAssessment(levels) — levels: [{ name, items: [{ id, text }] }] по возрастанию уровня.
// Возвращает объект:
//   toggle(id) -> новое boolean-состояние пункта; неизвестный id → Error('unknown item: ' + id);
//   progress() -> [{ level, done, total, percent }] по уровням; percent = Math.round(done / total * 100), для пустого уровня 100;
//   currentLevel(threshold = 0.8) -> имя самого высокого уровня L, такого что на L и на ВСЕХ уровнях ниже done/total >= threshold
//       (пустой уровень считается выполненным); null, если не достигнут даже первый;
//   next() -> { level, items: [id невыполненных пунктов] } для первого уровня с долей ниже 0.8, либо null, если все пройдены;
//   save() -> JSON-строка с отсортированным массивом id отмеченных пунктов;
//   load(json) -> число восстановленных пунктов; неизвестные id пропускаются, не JSON или не массив → Error('bad state')
//       (состояние при ошибке не меняется); успешная загрузка ЗАМЕНЯЕТ текущие отметки;
//   subscribe(cb) -> функция отписки; cb(progress()) вызывается после каждого изменения отметок (toggle, успешный load).
function createSelfAssessment(levels) {
  return {
    toggle: () => false,
    progress: () => [],
    currentLevel: () => null,
    next: () => null,
    save: () => '[]',
    load: () => 0,
    subscribe: () => () => {},
  };
}
`,
  solution: `
function createSelfAssessment(levels) {
  const known = new Set(levels.flatMap((l) => l.items.map((i) => i.id)));
  let checked = new Set();
  const listeners = new Set();

  const ratio = (l) => (l.items.length === 0 ? 1 : l.items.filter((i) => checked.has(i.id)).length / l.items.length);

  function progress() {
    return levels.map((l) => {
      const done = l.items.filter((i) => checked.has(i.id)).length;
      const total = l.items.length;
      return { level: l.name, done, total, percent: total === 0 ? 100 : Math.round((done / total) * 100) };
    });
  }
  function emit() {
    const p = progress();
    for (const cb of [...listeners]) cb(p);
  }

  return {
    toggle(id) {
      if (!known.has(id)) throw new Error('unknown item: ' + id);
      const now = !checked.has(id);
      if (now) checked.add(id);
      else checked.delete(id);
      emit();
      return now;
    },
    progress,
    currentLevel(threshold = 0.8) {
      let result = null;
      for (const l of levels) {
        if (ratio(l) >= threshold) result = l.name;
        else break;
      }
      return result;
    },
    next() {
      for (const l of levels) {
        if (ratio(l) < 0.8) {
          return { level: l.name, items: l.items.filter((i) => !checked.has(i.id)).map((i) => i.id) };
        }
      }
      return null;
    },
    save() {
      return JSON.stringify([...checked].sort());
    },
    load(json) {
      let data;
      try {
        data = JSON.parse(json);
      } catch {
        throw new Error('bad state');
      }
      if (!Array.isArray(data)) throw new Error('bad state');
      checked = new Set(data.filter((id) => known.has(id)));
      emit();
      return checked.size;
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
`,
  tests: `
const LEVELS = [
  { name: 'Junior', items: [{ id: 'j1', text: 'a' }, { id: 'j2', text: 'b' }, { id: 'j3', text: 'c' }, { id: 'j4', text: 'd' }, { id: 'j5', text: 'e' }] },
  { name: 'Middle', items: [{ id: 'm1', text: 'a' }, { id: 'm2', text: 'b' }] },
  { name: 'Senior', items: [{ id: 's1', text: 'a' }] },
];
const check = (a, ids) => ids.forEach((id) => a.toggle(id));

it('toggle переключает пункт и возвращает состояние', () => {
  const a = createSelfAssessment(LEVELS);
  expect(a.toggle('j1')).toBe(true);
  expect(a.toggle('j1')).toBe(false);
  expect(() => a.toggle('zzz')).toThrow('unknown item: zzz');
});

it('progress считает долю по уровням', () => {
  const a = createSelfAssessment(LEVELS);
  check(a, ['j1', 'j2', 'm1']);
  expect(a.progress()).toEqual([
    { level: 'Junior', done: 2, total: 5, percent: 40 },
    { level: 'Middle', done: 1, total: 2, percent: 50 },
    { level: 'Senior', done: 0, total: 1, percent: 0 },
  ]);
});

it('currentLevel требует порог на всех нижних уровнях', () => {
  const a = createSelfAssessment(LEVELS);
  expect(a.currentLevel()).toBeNull();
  check(a, ['j1', 'j2', 'j3', 'j4']);
  expect(a.currentLevel()).toBe('Junior');
  check(a, ['s1']); // Senior выполнен, но Middle нет — выше Junior не поднимаемся
  expect(a.currentLevel()).toBe('Junior');
  check(a, ['m1', 'm2']);
  expect(a.currentLevel()).toBe('Senior');
  expect(a.currentLevel(1)).toBeNull(); // j5 не отмечен
});

it('next указывает первый недоработанный уровень', () => {
  const a = createSelfAssessment(LEVELS);
  expect(a.next()).toEqual({ level: 'Junior', items: ['j1', 'j2', 'j3', 'j4', 'j5'] });
  check(a, ['j1', 'j2', 'j3', 'j4']);
  expect(a.next()).toEqual({ level: 'Middle', items: ['m1', 'm2'] });
  check(a, ['m1', 'm2', 's1']);
  expect(a.next()).toBeNull();
});

it('save/load: отсортированный JSON, неизвестные id пропускаются, ошибка не ломает состояние', () => {
  const a = createSelfAssessment(LEVELS);
  check(a, ['m2', 'j1']);
  expect(a.save()).toBe('["j1","m2"]');
  const b = createSelfAssessment(LEVELS);
  check(b, ['s1']);
  expect(b.load('["j2","ghost","m1"]')).toBe(2);
  expect(b.save()).toBe('["j2","m1"]');
  expect(() => b.load('не json')).toThrow('bad state');
  expect(() => b.load('{"a":1}')).toThrow('bad state');
  expect(b.save()).toBe('["j2","m1"]');
});

it('subscribe: уведомления после изменений, отписка', () => {
  const a = createSelfAssessment(LEVELS);
  const calls = [];
  const off = a.subscribe((p) => calls.push(p[0].done));
  a.toggle('j1');
  a.toggle('j2');
  a.load('["j3"]');
  expect(calls).toEqual([1, 2, 1]);
  off();
  a.toggle('j1');
  expect(calls).toHaveLength(3);
});

it('пустой уровень считается выполненным', () => {
  const a = createSelfAssessment([{ name: 'L0', items: [] }, { name: 'L1', items: [{ id: 'x', text: 'x' }] }]);
  expect(a.progress()[0]).toEqual({ level: 'L0', done: 0, total: 0, percent: 100 });
  expect(a.currentLevel()).toBe('L0');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем чек-лист', text: 'Самооценка по матрице превращается в привычку, когда у неё есть состояние: что отмечено, сколько осталось, что делать дальше. Это обычная модель данных: набор отмеченных `id`, из которого выводятся проценты, текущий уровень и следующий шаг. Состояние хранят в `localStorage` или в аккаунте — отсюда `save`/`load`.' },
      { title: 'Производные данные', text: 'Проценты и уровень **не хранят** — их считают из набора отмеченных пунктов ([10-state](/learn/10-state/01-where-state): derived state). Так нельзя получить рассогласование «пункт снят, а процент прежний».', code: `const ratio = (l) => l.items.filter((i) => checked.has(i.id)).length / l.items.length` },
      { title: 'Уровень — это цепочка', text: '`currentLevel` останавливается на первом уровне, не набравшем порог: нельзя «быть Senior», не освоив Middle. Порог 0.8 вместо 100% учитывает, что пункты матрицы — ориентиры, а не экзамен.' },
      { title: 'Хрупкое состояние', text: 'Сохранённый JSON — внешний ввод: в нём могут быть устаревшие `id` (матрицу обновили) или мусор. Неизвестные пропускаем, мусор отклоняем целиком, чтобы не затереть прогресс пользователя.' },
    ],
    mistakes: [
      'Хранить проценты рядом с отметками: они расходятся при первой правке.',
      'Считать уровень по общей доле пунктов, а не по цепочке уровней.',
      'Менять состояние до проверки загруженного JSON: ошибка стирает прогресс.',
      'Не отписываться от подписки в React-компоненте: утечка обработчиков при размонтировании.',
    ],
  },
  hints: [
    'Храните `Set` отмеченных id и `Set` известных id; всё остальное вычисляйте.',
    'Для `currentLevel` идите по уровням и прерывайтесь на первом, где доля ниже порога.',
    'В `load` сначала разберите и проверьте данные, и только потом заменяйте `checked`.',
    '`subscribe` возвращает функцию, удаляющую слушателя из `Set`.',
  ],
});
