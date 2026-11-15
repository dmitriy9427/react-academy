import { exercise, quiz } from '../../src/data/types';

export const stringsQuiz = quiz({
  id: 'algo-strings-quiz',
  level: 'M',
  question: 'Как вернее всего сгруппировать слова-анаграммы (`eat`, `tea`, `tan`, `ate`, `nat`, `bat`) и какая сложность?',
  options: [
    { text: 'Для каждого слова считать «подпись» (буквы по порядку) и класть в `Map` по подписи — O(n · k log k), k — длина слова', correct: true, explain: 'Слова-анаграммы дают одну и ту же подпись, `Map` собирает их в группу за один проход. Сортировка k букв — k log k.' },
    { text: 'Сравнить каждую пару слов функцией `isAnagram` — O(n² · k)', explain: 'Работает, но на 10 000 слов это 50 миллионов сравнений. Подпись + `Map` убирает перебор пар.' },
    { text: 'Подпись можно заменить счётчиком из 26 букв и получить O(n · k)', correct: true, explain: 'Строка вида `1#0#0…` из счётчиков букв строится за k, без сортировки. Для латиницы это быстрее; для Юникода счётчик на 26 уже не подходит.' },
    { text: 'Сложить коды символов и использовать сумму как ключ', explain: 'Сумма совпадает у разных слов: `ad` (97+100) и `bc` (98+99). Ключ должен различать любые разные наборы букв.' },
  ],
});

export const isAnagram = exercise({
  id: 'algo-is-anagram',
  title: 'Анаграммы: isAnagram и groupAnagrams',
  level: 'J',
  starter: `
// isAnagram(a, b) — true, если из букв a можно собрать b (регистр важен, пробелы — обычные символы).
// Сложность O(n): без сортировки, один проход со счётчиком в Map.
function isAnagram(a, b) {
  return null;
}

// groupAnagrams(words) — массив групп; внутри группы слова в исходном порядке,
// группы — в порядке первого появления слова из группы.
// groupAnagrams(['eat', 'tea', 'tan', 'ate', 'nat', 'bat']) → [['eat','tea','ate'], ['tan','nat'], ['bat']]
function groupAnagrams(words) {
  return null;
}
`,
  solution: `
function isAnagram(a, b) {
  if (a.length !== b.length) return false;
  const count = new Map();
  for (const ch of a) count.set(ch, (count.get(ch) ?? 0) + 1);
  for (const ch of b) {
    const left = count.get(ch) ?? 0;
    if (left === 0) return false;
    count.set(ch, left - 1);
  }
  return true;
}

function groupAnagrams(words) {
  const groups = new Map();
  for (const word of words) {
    const key = [...word].sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word);
  }
  return [...groups.values()];
}
`,
  tests: `
it('isAnagram: базовые случаи', () => {
  expect(isAnagram('listen', 'silent')).toBe(true);
  expect(isAnagram('rat', 'car')).toBe(false);
  expect(isAnagram('', '')).toBe(true);
});
it('isAnagram: считает повторы, а не только набор букв', () => {
  expect(isAnagram('aab', 'abb')).toBe(false);
  expect(isAnagram('aabb', 'abab')).toBe(true);
});
it('isAnagram: разная длина и регистр', () => {
  expect(isAnagram('a', 'aa')).toBe(false);
  expect(isAnagram('Ab', 'ab')).toBe(false);
});
it('groupAnagrams: группы и порядок', () => {
  expect(groupAnagrams(['eat', 'tea', 'tan', 'ate', 'nat', 'bat'])).toEqual([['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']]);
});
it('groupAnagrams: пустой вход, дубликаты, пустая строка', () => {
  expect(groupAnagrams([])).toEqual([]);
  expect(groupAnagrams(['a', 'a'])).toEqual([['a', 'a']]);
  expect(groupAnagrams(['', ''])).toEqual([['', '']]);
});
it('groupAnagrams: не склеивает разные слова с равной суммой кодов', () => {
  expect(groupAnagrams(['ad', 'bc'])).toEqual([['ad'], ['bc']]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Спроси: регистр важен? пробелы считаются? только латиница? Здесь — любые символы, регистр важен. Наивное решение — отсортировать обе строки и сравнить: O(n log n). Можно лучше.' },
      { title: 'Счётчик букв', text: 'Пройди по `a` и увеличь счётчик каждой буквы, затем по `b` и уменьши. Если счётчик ушёл «ниже нуля» — в `b` буква, которой нет в `a`.', code: `count.set(ch, (count.get(ch) ?? 0) + 1);` },
      { title: 'Ранний выход', text: 'Разная длина — сразу `false`. Это же гарантирует, что при успехе все счётчики в конце равны нулю: проверять их не нужно.' },
      { title: 'Группировка', text: 'Ключ группы — отсортированные буквы слова: у `eat`, `tea`, `ate` это `aet`. `Map` хранит группы в порядке вставки, поэтому порядок результата получается сам.' },
      { title: 'Оценить сложность', text: '`isAnagram` — O(n) по времени и O(алфавит) по памяти. `groupAnagrams` — O(n · k log k). Для больших слов ключ можно строить счётчиком за O(k).' },
    ],
    mistakes: [
      'Сравнивать только множества букв: `aab` и `abb` имеют один набор `{a, b}`, но не анаграммы.',
      'Ключ группы — сумма кодов символов: `ad` и `bc` дают 197.',
      'Забыть `[...word].sort()`: у строки нет метода `sort`.',
    ],
  },
  hints: [
    'Сначала сравни длины — это отсекает половину случаев.',
    'Счётчик в `Map`: `count.get(ch) ?? 0`.',
    'Для групп нужен ключ, одинаковый у всех анаграмм: отсортируй буквы слова и склей обратно.',
  ],
});

export const validBrackets = exercise({
  id: 'algo-valid-brackets',
  title: 'Скобки: validBrackets',
  level: 'M',
  starter: `
// validBrackets(s) — true, если скобки ()[]{} в строке расставлены правильно:
// каждая открывающая закрыта той же парой, и закрываются они в обратном порядке открытия.
// Остальные символы игнорируются. validBrackets('{[()]}') → true, validBrackets('([)]') → false.
// Сложность O(n) по времени.
function validBrackets(s) {
  return null;
}
`,
  solution: `
function validBrackets(s) {
  const pairs = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (ch in pairs) {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}
`,
  tests: `
it('правильные строки', () => {
  expect(validBrackets('')).toBe(true);
  expect(validBrackets('()')).toBe(true);
  expect(validBrackets('{[()]}')).toBe(true);
  expect(validBrackets('()[]{}')).toBe(true);
});
it('неправильный порядок закрытия', () => {
  expect(validBrackets('([)]')).toBe(false);
  expect(validBrackets('(]')).toBe(false);
});
it('лишняя закрывающая — в начале и в середине', () => {
  expect(validBrackets(')')).toBe(false);
  expect(validBrackets('())')).toBe(false);
  expect(validBrackets('()(')).toBe(false);
});
it('незакрытая открывающая', () => {
  expect(validBrackets('(')).toBe(false);
  expect(validBrackets('((())')).toBe(false);
});
it('посторонние символы игнорируются', () => {
  expect(validBrackets('function f(a) { return [a]; }')).toBe(true);
  expect(validBrackets('f(a { ] }')).toBe(false);
});
it('не путает закрывающую со свойством объекта', () => {
  expect(validBrackets('toString constructor')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Какие виды скобок? Что с другими символами? Пустая строка — правильная? Здесь: три вида, остальное игнорируем, пустая — правильная.' },
      { title: 'Почему стек', text: 'Закрыть нужно **последнюю** открытую — это «последним пришёл, первым ушёл». Счётчика одного вида скобок недостаточно: `([)]` он бы пропустил.' },
      { title: 'Открывающая — в стек', text: 'Увидели `(`, `[` или `{` — кладём в стек.', code: `stack.push(ch);` },
      { title: 'Закрывающая — сверить с вершиной', text: 'Достаём вершину и проверяем, что она — парная. Если стек был пуст, `pop()` вернёт `undefined`, и сравнение даст `false` само.' },
      { title: 'Финал', text: 'Если в конце стек не пуст — остались незакрытые скобки. Время O(n), память O(n) в худшем случае (`((((`).' },
    ],
    mistakes: [
      'Вернуть `true` в конце, не проверив `stack.length === 0`: `((` пройдёт.',
      'Хранить одну переменную-счётчик на все виды скобок: `([)]` будет «правильным».',
      'Проверять `ch in pairs` для слов: `toString` есть у любого объекта через прототип. Лучше `Map` или `Object.hasOwn`.',
    ],
  },
  hints: [
    'Нужна структура, где достаётся последний добавленный элемент.',
    'Сопоставление закрывающей и открывающей — словарь `{ ")": "(", … }`.',
    'Не забудь про строку, где скобок больше открывающих, чем закрывающих.',
  ],
});

export const mergeIntervals = exercise({
  id: 'algo-merge-intervals',
  title: 'Интервалы: mergeIntervals',
  level: 'M',
  starter: `
// mergeIntervals(intervals) — слить пересекающиеся и касающиеся отрезки [start, end].
// [[1,3],[2,6],[8,10],[15,18]] → [[1,6],[8,10],[15,18]]; [[1,4],[4,5]] → [[1,5]] (касание считается).
// Вход не мутировать, порядок на входе произвольный. Сложность O(n log n) из-за сортировки.
function mergeIntervals(intervals) {
  return null;
}
`,
  solution: `
function mergeIntervals(intervals) {
  const sorted = intervals.map(([a, b]) => [a, b]).sort((x, y) => x[0] - y[0]);
  const result = [];
  for (const [start, end] of sorted) {
    const last = result[result.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else result.push([start, end]);
  }
  return result;
}
`,
  tests: `
it('пример из условия', () => {
  expect(mergeIntervals([[1, 3], [2, 6], [8, 10], [15, 18]])).toEqual([[1, 6], [8, 10], [15, 18]]);
});
it('касание сливается', () => {
  expect(mergeIntervals([[1, 4], [4, 5]])).toEqual([[1, 5]]);
});
it('неотсортированный вход', () => {
  expect(mergeIntervals([[8, 10], [1, 3], [2, 6]])).toEqual([[1, 6], [8, 10]]);
});
it('вложенный отрезок не укорачивает внешний', () => {
  expect(mergeIntervals([[1, 10], [2, 3], [4, 5]])).toEqual([[1, 10]]);
});
it('пустой вход и один отрезок', () => {
  expect(mergeIntervals([])).toEqual([]);
  expect(mergeIntervals([[5, 7]])).toEqual([[5, 7]]);
});
it('не мутирует вход', () => {
  const input = [[2, 6], [1, 3]];
  mergeIntervals(input);
  expect(input).toEqual([[2, 6], [1, 3]]);
});
it('числа сортируются как числа, а не строки', () => {
  expect(mergeIntervals([[10, 12], [9, 11], [2, 3]])).toEqual([[2, 3], [9, 12]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Касающиеся отрезки `[1,4]` и `[4,5]` сливаем? Вход отсортирован? Можно ли менять вход? Здесь: сливаем, не отсортирован, не менять.' },
      { title: 'Наивное решение', text: 'Сравнивать каждую пару и сливать, пока что-то меняется — O(n²) и громоздко. Идея: после сортировки по началу пересекаться может только отрезок с **предыдущим**.' },
      { title: 'Сортировка по началу', text: 'Копируем отрезки (чтобы не трогать вход) и сортируем числовым компаратором.', code: `.sort((x, y) => x[0] - y[0])` },
      { title: 'Один проход', text: 'Если начало текущего ≤ конца последнего в результате — сливаем: конец берём максимальный (внутри может лежать вложенный отрезок). Иначе — добавляем новый.' },
      { title: 'Сложность', text: 'Сортировка O(n log n), проход O(n). Итого O(n log n), память O(n).' },
    ],
    mistakes: [
      '`.sort()` без компаратора сравнивает как строки: `10` встанет раньше `9`.',
      'Взять `end` текущего вместо `Math.max`: `[1,10]` и `[2,3]` дадут `[1,3]`.',
      'Менять `last` из исходного массива: внешний вызывающий код увидит испорченные данные.',
    ],
  },
  hints: [
    'Сначала отсортируй отрезки по началу.',
    'Достаточно сравнивать текущий отрезок с последним в результате.',
    'При слиянии конец — максимум из двух.',
  ],
});

export const rotateMatrix = exercise({
  id: 'algo-rotate-matrix',
  title: 'Матрица: rotateMatrix',
  level: 'M',
  starter: `
// rotateMatrix(m) — повернуть квадратную матрицу n×n на 90° по часовой стрелке НА МЕСТЕ
// (без создания второй матрицы) и вернуть её же.
// [[1,2],[3,4]] → [[3,1],[4,2]]
// Подсказка: транспонировать (m[i][j] ↔ m[j][i]), затем развернуть каждую строку. O(n²) времени, O(1) памяти.
function rotateMatrix(m) {
  return null;
}
`,
  solution: `
function rotateMatrix(m) {
  const n = m.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      [m[i][j], m[j][i]] = [m[j][i], m[i][j]];
    }
  }
  for (const row of m) row.reverse();
  return m;
}
`,
  tests: `
it('2×2', () => {
  expect(rotateMatrix([[1, 2], [3, 4]])).toEqual([[3, 1], [4, 2]]);
});
it('3×3', () => {
  expect(rotateMatrix([[1, 2, 3], [4, 5, 6], [7, 8, 9]])).toEqual([[7, 4, 1], [8, 5, 2], [9, 6, 3]]);
});
it('1×1 и пустая', () => {
  expect(rotateMatrix([[5]])).toEqual([[5]]);
  expect(rotateMatrix([])).toEqual([]);
});
it('на месте: возвращает тот же объект и те же строки', () => {
  const m = [[1, 2], [3, 4]];
  const row0 = m[0];
  expect(rotateMatrix(m)).toBe(m);
  expect(m[0]).toBe(row0);
});
it('четыре поворота возвращают исходную', () => {
  const m = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]];
  const copy = m.map(r => [...r]);
  for (let k = 0; k < 4; k++) rotateMatrix(m);
  expect(m).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать на примере', text: 'Для `[[1,2],[3,4]]` ответ `[[3,1],[4,2]]`: первый **столбец** снизу вверх (3, 1) стал первой **строкой**.' },
      { title: 'Два простых шага вместо одного хитрого', text: 'Транспонирование (строки ↔ столбцы) даёт `[[1,3],[2,4]]`; разворот каждой строки — `[[3,1],[4,2]]`. Это и есть поворот на 90° по часовой.' },
      { title: 'Транспонирование на месте', text: 'Меняем `m[i][j]` и `m[j][i]` только при `j > i`: иначе каждую пару обменяем дважды и вернём всё назад.', code: `for (let j = i + 1; j < n; j++)` },
      { title: 'Сложность', text: 'O(n²) времени — каждый элемент трогаем константное число раз — и O(1) дополнительной памяти.' },
    ],
    mistakes: [
      'Обходить всю матрицу при транспонировании (`j` с 0): каждая пара поменяется дважды.',
      'Создать новую матрицу и вернуть её: условие требует поворота на месте.',
      'Развернуть строки до транспонирования: получится поворот против часовой стрелки.',
    ],
  },
  hints: [
    'Нарисуй матрицу 3×3 и посмотри, куда уходит угловой элемент.',
    'Поворот на 90° = транспонирование + разворот строк.',
    'Деструктуризация `[a, b] = [b, a]` меняет значения без временной переменной.',
  ],
});

export const productExceptSelf = exercise({
  id: 'algo-product-except-self',
  title: '🔧 Произведение без себя: productExceptSelf',
  level: 'S',
  starter: `
// productExceptSelf(nums) — массив, где i-й элемент = произведение всех чисел, КРОМЕ nums[i].
// [1,2,3,4] → [24,12,8,6]. Делить нельзя (в массиве бывают нули), сложность O(n), без вложенных циклов.
// Идея: ответ[i] = (произведение всех слева от i) × (произведение всех справа от i).
function productExceptSelf(nums) {
  return null;
}
`,
  solution: `
function productExceptSelf(nums) {
  const n = nums.length;
  const result = new Array(n).fill(1);
  let left = 1;
  for (let i = 0; i < n; i++) {
    result[i] = left;
    left *= nums[i];
  }
  let right = 1;
  for (let i = n - 1; i >= 0; i--) {
    result[i] *= right;
    right *= nums[i];
  }
  return result;
}
`,
  tests: `
it('пример из условия', () => {
  expect(productExceptSelf([1, 2, 3, 4])).toEqual([24, 12, 8, 6]);
});
it('один ноль', () => {
  expect(productExceptSelf([1, 0, 3, 4])).toEqual([0, 12, 0, 0]);
});
it('два нуля — всё нули', () => {
  expect(productExceptSelf([0, 0, 3])).toEqual([0, 0, 0]);
});
it('отрицательные числа', () => {
  expect(productExceptSelf([-1, 2, -3])).toEqual([-6, 3, -2]);
});
it('короткие массивы', () => {
  expect(productExceptSelf([5])).toEqual([1]);
  expect(productExceptSelf([2, 3])).toEqual([3, 2]);
  expect(productExceptSelf([])).toEqual([]);
});
it('линейное число чтений на 20 000 элементов', () => {
  let reads = 0;
  const base = Array.from({ length: 20000 }, () => 1);
  const proxy = new Proxy(base, {
    get(target, key, recv) {
      if (typeof key === 'string' && /^\\d+$/.test(key)) reads++;
      return Reflect.get(target, key, recv);
    },
  });
  productExceptSelf(proxy);
  expect(reads).toBeLessThan(base.length * 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Делить можно? Есть ли нули? Пустой массив? Здесь делить нельзя и нули возможны. Тогда простое «общее произведение ÷ nums[i]» не работает: `÷ 0`.' },
      { title: 'Наивное решение', text: 'Для каждого `i` умножить все остальные — O(n²). На 20 000 элементах это 400 миллионов умножений.' },
      { title: 'Левые и правые произведения', text: 'Ответ для `i` = произведение всего слева × произведение всего справа. Для `[1,2,3,4]` слева: `[1, 1, 2, 6]`, справа: `[24, 12, 4, 1]`; перемножив, получаем `[24, 12, 8, 6]`.' },
      { title: 'Два прохода без лишнего массива', text: 'Первый проход пишет в `result[i]` левое произведение, второй идёт справа и домножает на накопленное правое.', code: `result[i] *= right;\nright *= nums[i];` },
      { title: 'Сложность', text: 'Два прохода — O(n) времени, кроме самого результата дополнительной памяти O(1).' },
    ],
    mistakes: [
      'Делить общее произведение на `nums[i]`: при нуле получится `Infinity` или `NaN`.',
      'Начать произведения с `0` вместо `1`: всё обнулится.',
      'Сначала обновить `right`, а потом записать в `result[i]`: в произведение попадёт сам `nums[i]`.',
    ],
  },
  hints: [
    'Слева от нулевого элемента ничего нет — «пустое произведение» равно 1.',
    'Первым проходом заполни результат левыми произведениями.',
    'Вторым проходом справа налево домножай на накопленное правое произведение.',
  ],
});
