import { playground, quiz } from '../../src/data/types';

export const shapes = quiz({
  id: 'shapes',
  question: 'Какой вариант создания объектов лучше для оптимизаций V8?',
  code: `
// A
const a = { x: 1, y: 2 };
const b = { y: 2, x: 1 };

// B
const c = { x: 1, y: 2 };
const d = { x: 3, y: 4 };
`,
  options: [
    { text: 'B: одинаковый порядок свойств — одна форма (hidden class)', correct: true, explain: 'Порядок добавления свойств определяет форму. a и b для V8 — разные формы, и код, который работает с обоими, становится полиморфным.' },
    { text: 'A и B одинаковы: важен только набор свойств', explain: 'Для языка — да, для оптимизатора — нет: переходы форм зависят от порядка.' },
    { text: 'A: разнообразие форм ускоряет доступ', explain: 'Наоборот: чем больше разных форм видит место в коде, тем медленнее.' },
  ],
});

export const deleteQuiz = quiz({
  id: 'delete',
  question: 'Почему `delete obj.prop` в горячем коде считается плохой практикой?',
  options: [
    { text: 'Объект может перейти в «словарный» режим (dictionary mode), и доступ к его свойствам станет медленным', correct: true, explain: 'Удаление ломает цепочку переходов hidden class. Если свойство нужно «убрать», часто лучше присвоить `undefined` или создать новый объект без него (rest-деструктуризацией).' },
    { text: '`delete` не работает в strict mode', explain: 'Работает (кроме неконфигурируемых свойств и переменных).' },
    { text: '`delete` вызывает сборку мусора', explain: 'Нет, GC запускается по своим правилам.' },
  ],
});

export const monoQuiz = quiz({
  id: 'monomorphic',
  question: 'Функция `getX(p)` вызывается с объектами 6 разных форм. Что произойдёт с inline cache?',
  options: [
    { text: 'Станет мегаморфным: V8 перестанет кэшировать формы и будет искать свойство медленным путём', correct: true, explain: 'Мономорфный (1 форма) — самый быстрый, полиморфный (2–4) — чуть медленнее, мегаморфный (5+) — заметно медленнее.' },
    { text: 'Ничего: inline cache хранит любое количество форм', explain: 'Количество ограничено, после 4 форм кэш становится мегаморфным.' },
    { text: 'Функция перестанет работать', explain: 'Работать будет, но медленнее.' },
  ],
});

export const arraysQuiz = quiz({
  id: 'elements-kinds',
  question: 'Какой массив V8 обработает быстрее всего?',
  options: [
    { text: '`[1, 2, 3]` — только целые небольшие числа (PACKED_SMI)', correct: true, explain: 'Самый быстрый вид элементов. Добавишь дробное — массив станет PACKED_DOUBLE, объект — PACKED_ELEMENTS. Обратного перехода нет.' },
    { text: '`new Array(1000)` с последующим заполнением', explain: 'Такой массив создаётся с дырами (HOLEY) и останется «дырявым» даже после заполнения: проверка дыр требует обхода цепочки прототипов.' },
    { text: '`[1, "a", {}]`', explain: 'Смешанные типы — самый общий и медленный вид элементов.' },
  ],
});

export const bench = playground({
  id: 'bench',
  title: 'Микробенчмарк: одна форма против многих',
  code: `
function sumX(points) {
  let s = 0;
  for (const p of points) s += p.x;
  return s;
}

const N = 300000;
const mono = Array.from({ length: N }, (_, i) => ({ x: i, y: i }));
const mega = Array.from({ length: N }, (_, i) => {
  // 8 разных форм: разный набор и порядок полей
  const shapes = [
    { x: i }, { x: i, y: 1 }, { y: 1, x: i }, { x: i, z: 1 },
    { a: 1, x: i }, { b: 1, x: i }, { c: 1, x: i }, { d: 1, x: i },
  ];
  return shapes[i % 8];
});

function measure(label, data) {
  sumX(data); // прогрев
  const t = performance.now();
  for (let k = 0; k < 20; k++) sumX(data);
  console.log(label, (performance.now() - t).toFixed(1), 'мс');
}

measure('Одна форма:', mono);
measure('8 форм:    ', mega);
`,
});
