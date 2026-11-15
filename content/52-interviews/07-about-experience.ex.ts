import { exercise, quiz } from '../../src/data/types';

export const hardestQuiz = quiz({
  id: 'experience-hardest-quiz',
  level: 'M',
  question: 'Вас спрашивают: «Расскажите о самой сложной задаче в вашей работе». Какое начало ответа сильнее?',
  options: [
    { text: '«На прошлом проекте таблица отчётов на 20 тысяч строк открывалась по 9 секунд. Меня попросили разобраться. Я сначала замерил, где уходит время, и нашёл три причины…»', correct: true, explain: 'Сразу видно масштаб (цифры), вашу роль («меня попросили», «я замерил») и метод (замер до правки). Дальше интервьюеру есть о чём спрашивать.' },
    { text: '«У нас был огромный унаследованный (legacy) проект на старом стеке, все его ненавидели, и там было очень много проблем…»', explain: 'Это жалоба на контекст, а не рассказ о задаче: нет ни одной конкретной проблемы, ни вашего действия. Слушатель ждёт «и что сделали вы?», а ответа не получает.' },
    { text: '«Самая сложная — когда я один переписал весь фронтенд за выходные, потому что больше никто не мог»', explain: 'Звучит как героизм, а интервьюер слышит «не умеет работать в команде и оценивать риски». Сложность задачи — это не количество часов без сна.' },
    { text: '«Честно, особо сложных задач не было, всё делал по тикетам»', explain: 'Даже если задачи были обычными, ответ закрывает разговор. Выберите задачу, где вам пришлось что-то выяснять, выбирать из вариантов или договариваться, и расскажите о ней.' },
  ],
});

export const employerQuiz = quiz({
  id: 'experience-employer-quiz',
  level: 'M',
  question: 'В конце собеседования вас спрашивают: «Есть ли у вас вопросы к нам?» Какие вопросы стоит задать? (несколько ответов)',
  options: [
    { text: '«Как выглядит релиз: кто и как выкатывает изменения, что происходит, если после релиза сломалось?»', correct: true, explain: 'Показывает, что вы думаете о качестве и ответственности, и сразу даёт вам картину процессов: есть ли тесты, откаты, дежурства.' },
    { text: '«Чем команда занималась в последнем квартале и что не получилось?»', correct: true, explain: 'Вопрос про честность: в здоровой команде на него отвечают спокойно и конкретно. Уклончивый ответ — тоже информация.' },
    { text: '«Сколько дней отпуска и можно ли уйти пораньше?» — первым и единственным вопросом', explain: 'Условия тоже важны, но если это всё, что вас интересует, интервьюер делает вывод о мотивации. Задавайте их рекрутёру или после технических вопросов, а не вместо них.' },
    { text: '«Нет, у меня всё понятно, спасибо»', explain: 'Отсутствие вопросов выглядит как отсутствие интереса. Кроме того, вы упускаете шанс проверить, подходит ли работа вам: собеседование идёт в обе стороны.' },
  ],
});

export const mistakeQuiz = quiz({
  id: 'experience-mistake-quiz',
  level: 'S',
  question: 'Вас просят: «Расскажите о своей ошибке». Что лучше всего сработает?',
  options: [
    { text: 'Реальная ошибка средней тяжести: что произошло, как вы это заметили, что сделали сразу, и что поменяли в процессе, чтобы это не повторилось', correct: true, explain: 'Интервьюер проверяет не отсутствие ошибок, а зрелость: умеете ли вы признать, исправить и сделать вывод. Рассказ про процесс (тест, чек-лист, алерт) показывает, что вы лечите причину.' },
    { text: '«Моя главная ошибка в том, что я слишком перфекционист и слишком много работаю»', explain: 'Это замаскированная похвала, и интервьюеры её узнают с первой фразы. Вы теряете доверие и не показываете ничего о себе.' },
    { text: 'Ошибка, в которой виноват коллега или менеджер: «поставили нереальные сроки, а потом всё сломалось»', explain: 'Даже если обстоятельства были сложными, рассказ без вашей доли ответственности звучит как перекладывание вины. Скажите, что вы могли сделать иначе.' },
    { text: 'Ошибка, о которой нельзя рассказывать из-за соглашения о неразглашении (NDA), поэтому отказ отвечать', explain: 'Соглашение не нарушить легко: уберите названия и цифры, оставьте суть. Отказ выглядит как «мне нечего сказать» или «мне есть что скрывать».' },
  ],
});

export const storyIssuesExercise = exercise({
  id: 'experience-story-issues',
  title: 'storyIssues: чего не хватает в рассказе',
  level: 'J',
  starter: `
// Проверка черновика рассказа по схеме STAR.
// storyIssues({ situation, task, action, result }) -> массив кодов проблем (в таком порядке):
//   • 'no-situation', 'no-task', 'no-action', 'no-result' — часть пустая (нет текста или только пробелы);
//   • 'context-heavy' — действие есть, но слов в situation и task вместе БОЛЬШЕ, чем слов в action
//     (равенство — не проблема): слишком много предыстории, мало того, что сделали вы;
//   • 'no-numbers' — result есть, но в нём нет ни одной цифры (0-9);
//   • 'too-long' — слов во всех четырёх частях вместе БОЛЬШЕ 260 (это около двух минут речи).
// Слово — последовательность символов без пробелов; части — строки (может быть undefined).
// Проблем нет — вернуть [].
function storyIssues(story) {
  return [];
}
`,
  solution: `
function storyIssues(story) {
  const words = (s) => (typeof s === 'string' ? s.split(/\\s+/).filter(Boolean).length : 0);
  const s = story || {};
  const issues = [];
  if (!words(s.situation)) issues.push('no-situation');
  if (!words(s.task)) issues.push('no-task');
  if (!words(s.action)) issues.push('no-action');
  if (!words(s.result)) issues.push('no-result');
  if (words(s.action) && words(s.situation) + words(s.task) > words(s.action)) issues.push('context-heavy');
  if (words(s.result) && !/[0-9]/.test(s.result)) issues.push('no-numbers');
  const total = words(s.situation) + words(s.task) + words(s.action) + words(s.result);
  if (total > 260) issues.push('too-long');
  return issues;
}
`,
  tests: `
const w = (n) => Array.from({ length: n }, () => 'слово').join(' ');
const good = {
  situation: 'Отчёты открывались девять секунд',
  task: 'Нужно было ускорить страницу',
  action: 'Я замерил профайлером, нашёл три причины, вынес расчёты в воркер и добавил виртуализацию списка',
  result: 'Открытие стало занимать 1,2 секунды',
};

it('хороший рассказ — без проблем', () => {
  expect(storyIssues(good)).toEqual([]);
});

it('пустые и отсутствующие части', () => {
  expect(storyIssues({ situation: '', task: '  ', action: 'делал дело долго и упорно сам', result: 'вышло 3 релиза' }))
    .toEqual(['no-situation', 'no-task']);
  expect(storyIssues({})).toEqual(['no-situation', 'no-task', 'no-action', 'no-result']);
  expect(storyIssues(undefined)).toEqual(['no-situation', 'no-task', 'no-action', 'no-result']);
});

it('без действия не жалуемся на предысторию', () => {
  expect(storyIssues({ situation: w(30), task: w(30), action: '', result: 'стало быстрее на 40%' })).toEqual(['no-action']);
});

it('предыстория длиннее действия', () => {
  const issues = storyIssues({ situation: w(10), task: w(10), action: w(19), result: 'выросло на 5%' });
  expect(issues).toEqual(['context-heavy']);
});

it('равенство слов — не проблема', () => {
  expect(storyIssues({ situation: w(10), task: w(10), action: w(20), result: 'выросло на 5%' })).toEqual([]);
});

it('в результате нет цифр', () => {
  expect(storyIssues({ ...good, result: 'Стало заметно быстрее, все были довольны' })).toEqual(['no-numbers']);
  expect(storyIssues({ ...good, result: 'Ошибок стало 0' })).toEqual([]);
});

it('пустой результат — только no-result, без no-numbers', () => {
  expect(storyIssues({ ...good, result: '' })).toEqual(['no-result']);
});

it('слишком длинный рассказ: граница 260 слов', () => {
  const at = { situation: w(20), task: w(20), action: w(200), result: w(20) + ' 5' };
  expect(at.result.split(' ').length).toBe(21);
  const total = (s) => Object.values(s).join(' ').split(' ').length;
  expect(total(at)).toBe(261);
  expect(storyIssues(at)).toEqual(['too-long']);
  const edge = { ...at, result: w(19) + ' 5' };
  expect(total(edge)).toBe(260);
  expect(storyIssues(edge)).toEqual([]);
});

it('порядок кодов: часть, предыстория, цифры, длина', () => {
  const s = { situation: w(100), task: w(100), action: w(50), result: w(20) };
  expect(storyIssues(s)).toEqual(['context-heavy', 'no-numbers', 'too-long']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем проверять черновик кодом', text: 'Рассказ по STAR (ситуация, задача, действия, результат) можно проверить механическими признаками: все ли части есть, не утонули ли действия в предыстории, есть ли в результате цифры, влезает ли рассказ в две минуты. Это не оценка таланта, а чек-лист, который ловит типичные провалы.' },
      { title: 'Считаем слова одной функцией', text: 'Слово — кусок текста без пробелов. `split(/\\s+/)` режет по любым пробелам, `filter(Boolean)` выбрасывает пустые куски (они появляются, если строка пуста или начинается с пробела). Для undefined и не-строк возвращаем 0.', code: `const words = (s) => (typeof s === 'string' ? s.split(/\\s+/).filter(Boolean).length : 0);` },
      { title: 'Пустые части — по порядку', text: 'Четыре проверки идут строго в порядке S, T, A, R — тест сравнивает массив целиком, поэтому порядок важен. Часть «пуста», если в ней ноль слов.' },
      { title: 'Предыстория и цифры', text: '`context-heavy` проверяем только когда действие есть: иначе у рассказа без действия было бы две жалобы на одну причину. Сравнение строгое (`>`): ровно столько же слов — допустимо. Цифры ищем регуляркой `/[0-9]/`, и только если результат непустой.' },
      { title: 'Длина', text: 'Сумма слов всех четырёх частей больше 260 — `too-long`. Граница строгая, как в условии.', code: `if (total > 260) issues.push('too-long');` },
    ],
    mistakes: [
      'Считать `split(\' \').length` — пустая строка даёт 1 слово, а двойные пробелы дают лишние «слова».',
      'Писать `>=` вместо `>` в сравнении предыстории с действием или длины: граничные значения в тестах это ловят.',
      'Добавлять `no-numbers` при пустом результате: часть уже названа в `no-result`, дважды ругаться не нужно.',
    ],
  },
  hints: [
    'Сначала напишите функцию `words(s)`, которая возвращает число слов и не падает на undefined.',
    'Порядок кодов в массиве фиксирован: сначала четыре «no-…», потом context-heavy, no-numbers, too-long.',
    'Предыстория: `words(situation) + words(task) > words(action)`, и только если `words(action) > 0`.',
  ],
});

export const iVsWeExercise = exercise({
  id: 'experience-i-vs-we',
  title: 'iVsWe: «я» и «мы» в рассказе',
  level: 'M',
  kind: 'bug',
  starter: `
// Считает, как часто рассказчик говорит «я» и как часто «мы».
// iVsWe(text) -> { i, we, share }
//   • i — сколько в тексте СЛОВ из набора: я, мне, меня, мной, мною;
//   • we — сколько слов из набора: мы, нам, нас, нами, наш, наша, наше, наши;
//   • слова целиком, регистр не важен («Я», «МЫ» считаются), знаки препинания не мешают;
//   • share — доля «я»: i / (i + we), округлённая до двух знаков; если оба нуля — 0.
// Баг: функция считает куски внутри слов («мыть» — это не «мы», «яма» — не «я»). Найдите и исправьте.
function iVsWe(text) {
  const t = text.toLowerCase();
  const count = (parts) => parts.reduce((n, p) => n + (t.split(p).length - 1), 0);
  const i = count(['я', 'мне', 'меня', 'мной', 'мною']);
  const we = count(['мы', 'нам', 'нас', 'нами', 'наш', 'наша', 'наше', 'наши']);
  const total = i + we;
  return { i, we, share: total === 0 ? 0 : Math.round((i / total) * 100) / 100 };
}
`,
  solution: `
function iVsWe(text) {
  const tokens = String(text).toLowerCase().match(/[а-яё]+/g) || [];
  const I = new Set(['я', 'мне', 'меня', 'мной', 'мною']);
  const WE = new Set(['мы', 'нам', 'нас', 'нами', 'наш', 'наша', 'наше', 'наши']);
  let i = 0;
  let we = 0;
  for (const t of tokens) {
    if (I.has(t)) i++;
    else if (WE.has(t)) we++;
  }
  const total = i + we;
  return { i, we, share: total === 0 ? 0 : Math.round((i / total) * 100) / 100 };
}
`,
  tests: `
it('считает простые слова', () => {
  expect(iVsWe('Я нашёл причину, а мы вместе её починили')).toEqual({ i: 1, we: 1, share: 0.5 });
});

it('не считает куски внутри слов', () => {
  expect(iVsWe('Мышь мыла яму, а потом мыть было нечего')).toEqual({ i: 0, we: 0, share: 0 });
  expect(iVsWe('Нашёл наши логи у нас на сервере')).toEqual({ i: 0, we: 2, share: 0 });
});

it('регистр и знаки препинания', () => {
  expect(iVsWe('Я, Я! МЫ... мне нам')).toEqual({ i: 3, we: 2, share: 0.6 });
});

it('падежные формы', () => {
  expect(iVsWe('Меня попросили, мной сделано, мне сказали, мною проверено')).toEqual({ i: 4, we: 0, share: 1 });
  expect(iVsWe('Нам дали, нас просили, нами сделано, наш код, наша задача, наше решение, наши тесты'))
    .toEqual({ i: 0, we: 7, share: 0 });
});

it('округление до двух знаков', () => {
  expect(iVsWe('я мы мы')).toEqual({ i: 1, we: 2, share: 0.33 });
  expect(iVsWe('я я мы')).toEqual({ i: 2, we: 1, share: 0.67 });
});

it('буква ё в слове не режет слово', () => {
  expect(iVsWe('Моё решение, ёлка, я')).toEqual({ i: 1, we: 0, share: 1 });
});

it('пустой текст', () => {
  expect(iVsWe('')).toEqual({ i: 0, we: 0, share: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем считать «я» и «мы»', text: 'На собеседовании оценивают ваш вклад. Рассказ, где одни «мы», оставляет вопрос «а вы-то что делали?». Рассказ, где одни «я», звучит как «не умею в команде». Счётчик показывает перекос в черновике.' },
      { title: 'Где баг', text: 'Заготовка ищет подстроки через `split(p)`. Строка «мыть» содержит «мы», слово «яма» содержит «я» — и они попадут в счёт. Нам нужны только целые слова.' },
      { title: 'Режем текст на слова', text: 'Регулярка `/[а-яё]+/g` вытаскивает подряд идущие русские буквы (включая ё); знаки препинания и пробелы становятся границами. `|| []` защищает от `null`, который `match` возвращает, если слов нет.', code: `const tokens = String(text).toLowerCase().match(/[а-яё]+/g) || [];` },
      { title: 'Наборы форм', text: 'Складываем формы в `Set`: проверка `has` точная, слово либо в наборе, либо нет. «мышь» в наборе нет — значит, не считается.' },
      { title: 'Доля', text: 'Если оба счётчика ноль, делить нельзя (получится NaN) — возвращаем 0. Иначе `Math.round(x * 100) / 100` оставляет две цифры после запятой.' },
    ],
    mistakes: [
      'Искать подстроку (`includes`, `split`, `indexOf`) вместо целого слова: «мыть», «яма», «нашёл» дают ложные срабатывания.',
      'Забыть `ё` в регулярке: `[а-я]` не включает `ё`, слово «моё» распадётся на куски.',
      'Не обработать нулевой знаменатель: `0 / 0` — это NaN.',
    ],
  },
  hints: [
    'Сначала разбейте текст на слова, потом проверяйте каждое слово целиком.',
    'Регулярка для слов: `/[а-яё]+/g`; метод `match` может вернуть `null`.',
    'Для проверки «слово в списке» удобен `Set` или `includes` по массиву слов, а не по строке.',
  ],
});

export const storyBankExercise = exercise({
  id: 'experience-story-bank',
  title: '🔧 createStoryBank: какую историю рассказать',
  level: 'S',
  starter: `
// Банк историй для собеседования: у вас 5–7 рассказов, каждый подходит под несколько тем («конфликт», «ошибка»…).
// На интервью из нескольких раундов нельзя рассказывать одно и то же дважды, если есть другая история.
//
// createStoryBank(themes) -> { add, gaps, plan, pick, told }
//   themes — массив обязательных тем, например ['conflict', 'mistake', 'deadline'];
//   add({ id, title, themes }) — добавить историю; Error('duplicate id') если id уже есть;
//     Error('no themes') если themes пустой или не массив; Error('unknown theme') если есть тема не из themes;
//   gaps() — темы из обязательных, для которых нет ни одной истории (в порядке обязательных тем);
//   plan(list) — НЕ меняя состояния, вернуть массив id по теме на каждый вопрос из list (или null, если истории нет).
//     Для каждой темы по порядку: среди историй этой темы предпочесть те, которых ещё нет в этом плане;
//     из подходящих — ту, что чаще всего рассказывали раньше (счётчик told) меньше всех; при равенстве — добавленную раньше.
//     Если все истории темы уже есть в плане — взять из них ту же по тем же правилам (повтор допустим);
//   pick(theme) — выбрать историю для одного вопроса так же, как plan([theme])[0], и увеличить её счётчик;
//     вернуть id или null;
//   told(id) — сколько раз историю выбирали через pick (0 для неизвестного id).
function createStoryBank(themes) {
  return {
    add() {},
    gaps() {
      return [];
    },
    plan() {
      return [];
    },
    pick() {
      return null;
    },
    told() {
      return 0;
    },
  };
}
`,
  solution: `
function createStoryBank(themes) {
  const stories = [];
  const counts = new Map();

  function choose(theme, used) {
    const all = stories.filter((s) => s.themes.includes(theme));
    if (all.length === 0) return null;
    const fresh = all.filter((s) => !used.has(s.id));
    const pool = fresh.length > 0 ? fresh : all;
    let best = pool[0];
    for (const s of pool) {
      if ((counts.get(s.id) || 0) < (counts.get(best.id) || 0)) best = s;
    }
    return best.id;
  }

  return {
    add(story) {
      if (stories.some((s) => s.id === story.id)) throw new Error('duplicate id');
      if (!Array.isArray(story.themes) || story.themes.length === 0) throw new Error('no themes');
      if (story.themes.some((t) => !themes.includes(t))) throw new Error('unknown theme');
      stories.push({ id: story.id, title: story.title, themes: [...story.themes] });
    },
    gaps() {
      return themes.filter((t) => !stories.some((s) => s.themes.includes(t)));
    },
    plan(list) {
      const used = new Set();
      return list.map((theme) => {
        const id = choose(theme, used);
        if (id !== null) used.add(id);
        return id;
      });
    },
    pick(theme) {
      const id = choose(theme, new Set());
      if (id !== null) counts.set(id, (counts.get(id) || 0) + 1);
      return id;
    },
    told(id) {
      return counts.get(id) || 0;
    },
  };
}
`,
  tests: `
const THEMES = ['conflict', 'mistake', 'deadline', 'initiative'];
function make() {
  const bank = createStoryBank(THEMES);
  bank.add({ id: 'a', title: 'Ускорил отчёты', themes: ['initiative', 'deadline'] });
  bank.add({ id: 'b', title: 'Спор о стейт-менеджере', themes: ['conflict', 'initiative'] });
  bank.add({ id: 'c', title: 'Сломал релиз', themes: ['mistake', 'deadline'] });
  return bank;
}

it('gaps: какие темы не закрыты', () => {
  const bank = createStoryBank(THEMES);
  expect(bank.gaps()).toEqual(['conflict', 'mistake', 'deadline', 'initiative']);
  bank.add({ id: 'a', title: 't', themes: ['deadline'] });
  expect(bank.gaps()).toEqual(['conflict', 'mistake', 'initiative']);
  expect(make().gaps()).toEqual([]);
});

it('add проверяет вход', () => {
  const bank = make();
  expect(() => bank.add({ id: 'a', title: 'x', themes: ['conflict'] })).toThrow('duplicate id');
  expect(() => bank.add({ id: 'z', title: 'x', themes: [] })).toThrow('no themes');
  expect(() => bank.add({ id: 'z', title: 'x' })).toThrow('no themes');
  expect(() => bank.add({ id: 'z', title: 'x', themes: ['conflict', 'salary'] })).toThrow('unknown theme');
  expect(bank.gaps()).toEqual([]);
});

it('неудачный add не оставляет историю в банке', () => {
  const bank = createStoryBank(['x']);
  expect(() => bank.add({ id: 'q', title: 't', themes: ['x', 'nope'] })).toThrow();
  bank.add({ id: 'q', title: 't', themes: ['x'] });
  expect(bank.pick('x')).toBe('q');
});

it('pick выбирает самую редко рассказанную, при равенстве — добавленную раньше', () => {
  const bank = make();
  expect(bank.pick('initiative')).toBe('a');
  expect(bank.told('a')).toBe(1);
  expect(bank.pick('initiative')).toBe('b');
  expect(bank.pick('initiative')).toBe('a');
  expect(bank.told('a')).toBe(2);
  expect(bank.told('b')).toBe(1);
});

it('счётчик общий для тем: история a учтена и в deadline', () => {
  const bank = make();
  bank.pick('initiative');
  bank.pick('initiative');
  expect(bank.pick('deadline')).toBe('c');
});

it('pick для темы без историй', () => {
  const bank = createStoryBank(THEMES);
  expect(bank.pick('conflict')).toBe(null);
  expect(bank.told('nope')).toBe(0);
});

it('plan не меняет состояние', () => {
  const bank = make();
  bank.plan(['initiative', 'deadline']);
  expect(bank.told('a')).toBe(0);
  expect(bank.told('b')).toBe(0);
  expect(bank.pick('initiative')).toBe('a');
});

it('plan: в одном интервью истории не повторяются, пока есть другие', () => {
  const bank = make();
  expect(bank.plan(['initiative', 'deadline', 'mistake'])).toEqual(['a', 'c', 'c']);
  expect(bank.plan(['deadline', 'initiative'])).toEqual(['a', 'b']);
});

it('plan: повтор допустим, когда других историй нет', () => {
  const bank = make();
  expect(bank.plan(['mistake', 'mistake'])).toEqual(['c', 'c']);
});

it('plan: null для темы без историй, остальные не страдают', () => {
  const bank = createStoryBank(THEMES);
  bank.add({ id: 'a', title: 't', themes: ['deadline'] });
  expect(bank.plan(['conflict', 'deadline'])).toEqual([null, 'a']);
});

it('plan учитывает счётчик рассказанного прежде', () => {
  const bank = make();
  bank.pick('initiative');
  expect(bank.plan(['initiative'])).toEqual(['b']);
  expect(bank.plan(['deadline'])).toEqual(['c']);
});

it('истории нельзя испортить снаружи через переданный массив тем', () => {
  const bank = createStoryBank(['x', 'y']);
  const themes = ['x'];
  bank.add({ id: 'q', title: 't', themes });
  themes.push('y');
  expect(bank.gaps()).toEqual(['y']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем банк историй', text: 'Вы готовите 5–7 рассказов, а вопросов на интервью больше. Одна история может отвечать на «конфликт» и на «инициативу». Задача банка — следить за покрытием (какие темы пусты) и подсказывать, какую историю взять, чтобы не повторяться перед разными интервьюерами.' },
      { title: 'Состояние', text: 'Список историй и `Map` счётчиков: сколько раз каждую выбирали через `pick`. Копируем `themes` при добавлении (`[...story.themes]`), чтобы внешний массив не менял банк.' },
      { title: 'Одна функция выбора', text: '`choose(theme, used)` — общее правило и для `plan`, и для `pick`: берём истории темы, предпочитаем тех, кого нет в `used`, из них выбираем с минимальным счётчиком. Строгое `<` при поиске минимума оставляет первую добавленную при равенстве.', code: `if ((counts.get(s.id) || 0) < (counts.get(best.id) || 0)) best = s;` },
      { title: 'plan и pick', text: '`plan` идёт по списку тем, копит `used` и ничего не записывает в счётчики. `pick` вызывает `choose` с пустым `used` и увеличивает счётчик выбранной истории.' },
      { title: 'Проверки в add', text: 'Все три ошибки бросаем до того, как история попадёт в список: иначе после исключения банк останется с «битой» записью.' },
    ],
    mistakes: [
      'Менять счётчики внутри `plan`: план — это «примерка», она не должна влиять на следующие советы.',
      'Выбирать первую подходящую историю, не глядя на счётчик: одна и та же история будет рассказана на каждом раунде.',
      'Проверять `themes` после `stories.push`: исключение оставит в банке историю с неизвестной темой.',
    ],
  },
  hints: [
    'Сделайте внутреннюю функцию `choose(theme, used)`: и `plan`, и `pick` будут её вызывать.',
    'Минимум по счётчику: пройдите по подходящим историям и заменяйте лучшую, только если счётчик строго меньше.',
    'У `plan` свой набор `used` — он живёт только внутри одного вызова и нигде не сохраняется.',
  ],
});
