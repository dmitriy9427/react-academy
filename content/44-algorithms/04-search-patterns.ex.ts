import { exercise, quiz } from '../../src/data/types';

export const patternsQuiz = quiz({
  id: 'algo-patterns-quiz',
  level: 'M',
  question: 'Какой приём подходит под каждую задачу? Выбери верные соответствия.',
  options: [
    { text: 'Найти позицию вставки в отсортированном массиве из миллиона элементов — бинарный поиск', correct: true, explain: 'Порядок позволяет отбрасывать половину диапазона за шаг: около 20 сравнений вместо миллиона.' },
    { text: 'Самая длинная подстрока без повторяющихся символов — скользящее окно', correct: true, explain: 'Окно расширяется вправо и сужается слева при повторе; каждый индекс заходит и выходит максимум один раз, итого O(n).' },
    { text: 'Найти пару в отсортированном массиве с заданной суммой — два указателя с концов', correct: true, explain: 'Сумма слишком мала — двигаем левый указатель вправо, слишком велика — правый влево. Один проход, O(n), без лишней памяти.' },
    { text: 'Найти пару с заданной суммой в неотсортированном массиве — два указателя без подготовки', explain: 'Двигать указатели можно, только пока известно, куда сумма изменится. Без сортировки это неверно: нужен Map (O(n)) или сортировка (O(n log n)).' },
    { text: 'Бинарный поиск по неотсортированному массиву, чтобы ускорить `includes`', explain: 'Без порядка отбрасывать половину нельзя. Сначала сортировка (O(n log n)) или индекс в `Set`.' },
  ],
});

export const lowerBound = exercise({
  id: 'algo-lower-bound',
  title: 'Бинарный поиск: lowerBound',
  level: 'M',
  starter: `
// lowerBound(arr, x) — индекс первого элемента >= x в ОТСОРТИРОВАННОМ по возрастанию массиве.
// Если все элементы меньше x, вернуть arr.length. Дубликаты возможны: нужен самый левый подходящий индекс.
// Сложность O(log n): не больше ~log2(n) + 2 обращений к элементам.
function lowerBound(arr, x) {
  return -1;
}

// upperBound(arr, x) — индекс первого элемента > x. Разность upperBound - lowerBound = сколько раз встречается x.
function upperBound(arr, x) {
  return -1;
}
`,
  solution: `
function lowerBound(arr, x) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBound(arr, x) {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
`,
  tests: `
const a = [1, 3, 3, 3, 7, 9];

it('lowerBound: точное совпадение и дубликаты — самый левый индекс', () => {
  expect(lowerBound(a, 3)).toBe(1);
  expect(lowerBound(a, 1)).toBe(0);
  expect(lowerBound(a, 9)).toBe(5);
});

it('lowerBound: значения между элементами и за границами', () => {
  expect(lowerBound(a, 0)).toBe(0);
  expect(lowerBound(a, 4)).toBe(4);
  expect(lowerBound(a, 10)).toBe(6);
  expect(lowerBound([], 5)).toBe(0);
});

it('upperBound и подсчёт вхождений', () => {
  expect(upperBound(a, 3)).toBe(4);
  expect(upperBound(a, 0)).toBe(0);
  expect(upperBound(a, 9)).toBe(6);
  expect(upperBound(a, 3) - lowerBound(a, 3)).toBe(3);
  expect(upperBound(a, 4) - lowerBound(a, 4)).toBe(0);
});

it('совпадает с линейным поиском на случайных данных', () => {
  const data = Array.from({ length: 300 }, (_, i) => Math.floor(i / 3) * 2);
  for (let x = -1; x < 205; x++) {
    const expected = data.findIndex((v) => v >= x);
    expect(lowerBound(data, x)).toBe(expected === -1 ? data.length : expected);
  }
});

it('миллион элементов — не больше ~25 обращений к массиву', () => {
  const big = Array.from({ length: 1_000_000 }, (_, i) => i * 2);
  let reads = 0;
  const spy = new Proxy(big, {
    get(target, key) {
      if (typeof key === 'string' && /^\\d+$/.test(key)) reads++;
      return target[key];
    },
  });
  expect(lowerBound(spy, 777_777)).toBe(388_889);
  expect(reads).toBeLessThanOrEqual(25);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: отбрасывать половину', text: 'Массив отсортирован, поэтому одно сравнение со средним элементом говорит, в какой половине искомое место. Диапазон сжимается вдвое на каждом шаге: миллион элементов — около 20 шагов.' },
      { title: 'Полуинтервал [lo, hi)', text: 'Держим диапазон кандидатов как «от `lo` включительно до `hi` не включительно». Изначально `hi = arr.length`: индекс «за концом» — законный ответ, если все элементы меньше `x`.', code: `let lo = 0;\nlet hi = arr.length;` },
      { title: 'Шаг цикла', text: 'Если средний элемент меньше `x`, ответ строго правее — `lo = mid + 1`. Иначе средний сам может быть ответом, поэтому `hi = mid` (не `mid - 1`). Цикл идёт, пока `lo < hi`; в конце `lo === hi` — искомый индекс.', code: `if (arr[mid] < x) lo = mid + 1;\nelse hi = mid;` },
      { title: 'upperBound — одно отличие', text: 'Для «первого элемента строго больше x» условие сдвига меняется с `<` на `<=`. Всё остальное то же. Разность двух границ даёт число вхождений за O(log n).' },
    ],
    mistakes: [
      'Закрытый интервал `[lo, hi]` с `hi = arr.length - 1`: теряется ответ «за концом» и легко уйти в бесконечный цикл.',
      'Писать `hi = mid - 1` в ветке «средний подходит»: можно перескочить самого левого кандидата.',
      'Возвращать первый найденный индекс при равенстве: при дубликатах это не самый левый.',
      'В других языках — `(lo + hi) / 2` вызывает переполнение; в JS безопасно, но `>>> 1` или `lo + ((hi - lo) >> 1)` привычнее.',
    ],
  },
  hints: [
    'Начни с `lo = 0`, `hi = arr.length` и цикла `while (lo < hi)`.',
    'Если `arr[mid] < x`, ответ правее: `lo = mid + 1`; иначе `hi = mid`.',
    '`upperBound` отличается только тем, что вместо `arr[mid] < x` проверяется `arr[mid] <= x`.',
  ],
});

export const twoPointers = exercise({
  id: 'algo-two-pointers',
  title: 'Два указателя: сумма и палиндром',
  level: 'M',
  starter: `
// pairWithSum(sorted, target) — в ОТСОРТИРОВАННОМ по возрастанию массиве найти два разных индекса [i, j], i < j,
// с sorted[i] + sorted[j] === target. Нет пары — null. За один проход, без Map и вложенных циклов.
function pairWithSum(sorted, target) {
  return undefined;
}

// isPalindrome(str) — читается ли строка одинаково в обе стороны, если учитывать только буквы и цифры
// и не различать регистр: "А роза упала на лапу Азора" -> true.
function isPalindrome(str) {
  return undefined;
}
`,
  solution: `
function pairWithSum(sorted, target) {
  let i = 0;
  let j = sorted.length - 1;
  while (i < j) {
    const sum = sorted[i] + sorted[j];
    if (sum === target) return [i, j];
    if (sum < target) i++;
    else j--;
  }
  return null;
}

function isPalindrome(str) {
  const isChar = (c) => /[\\p{L}\\p{N}]/u.test(c);
  let i = 0;
  let j = str.length - 1;
  while (i < j) {
    if (!isChar(str[i])) {
      i++;
    } else if (!isChar(str[j])) {
      j--;
    } else {
      if (str[i].toLowerCase() !== str[j].toLowerCase()) return false;
      i++;
      j--;
    }
  }
  return true;
}
`,
  tests: `
it('pairWithSum находит пару', () => {
  const arr = [1, 2, 4, 7, 11, 15];
  const r = pairWithSum(arr, 15);
  expect(r).toEqual([2, 4]);
  expect(arr[r[0]] + arr[r[1]]).toBe(15);
});

it('pairWithSum: нет пары, пустой и короткий массив', () => {
  expect(pairWithSum([1, 2, 4], 100)).toBeNull();
  expect(pairWithSum([], 3)).toBeNull();
  expect(pairWithSum([5], 10)).toBeNull();
});

it('pairWithSum: нельзя использовать один элемент дважды', () => {
  expect(pairWithSum([1, 5, 9], 10)).toEqual([0, 2]);
  expect(pairWithSum([2, 3], 4)).toBeNull();
});

it('pairWithSum: отрицательные числа и дубликаты', () => {
  expect(pairWithSum([-4, -1, 0, 3, 3, 5], 6)).toEqual([3, 4]);
  expect(pairWithSum([-4, -1, 0, 3, 10], 6)).toEqual([0, 4]);
});

it('pairWithSum читает массив за один проход', () => {
  const data = Array.from({ length: 5000 }, (_, i) => i * 2);
  let reads = 0;
  const spy = new Proxy(data, {
    get(target, key) {
      if (typeof key === 'string' && /^\\d+$/.test(key)) reads++;
      return target[key];
    },
  });
  expect(pairWithSum(spy, 1)).toBeNull();
  expect(reads).toBeLessThan(data.length * 3);
});

it('isPalindrome: простые случаи', () => {
  expect(isPalindrome('')).toBe(true);
  expect(isPalindrome('a')).toBe(true);
  expect(isPalindrome('level')).toBe(true);
  expect(isPalindrome('hello')).toBe(false);
});

it('isPalindrome игнорирует регистр, пробелы и знаки', () => {
  expect(isPalindrome('А роза упала на лапу Азора')).toBe(true);
  expect(isPalindrome('A man, a plan, a canal: Panama')).toBe(true);
  expect(isPalindrome('race a car')).toBe(false);
  expect(isPalindrome('...')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два указателя вместо двух циклов', text: 'Наивно проверяют все пары — O(n²). Но в отсортированном массиве можно рассуждать: если сумма крайних слишком мала, увеличить её можно только сдвинув левый указатель вправо; если велика — правый влево. Каждый шаг навсегда исключает один элемент.' },
      { title: 'pairWithSum', text: '`i` слева, `j` справа, пока `i < j` (условие защищает от использования элемента дважды).', code: `if (sum === target) return [i, j];\nif (sum < target) i++;\nelse j--;` },
      { title: 'Палиндром: указатели навстречу', text: 'Идём с обоих концов к середине и сравниваем символы. Лишние (пробелы, знаки) пропускаем, не создавая новой строки через `replace` — память O(1).' },
      { title: 'Пропуск ненужных символов', text: 'Если слева не буква и не цифра, двигаем только `i`; если справа — только `j`; иначе сравниваем в нижнем регистре и сдвигаем оба.', code: `if (!isChar(str[i])) i++;\nelse if (!isChar(str[j])) j--;\nelse { ... i++; j--; }` },
    ],
    mistakes: [
      'Применять приём к неотсортированному массиву: рассуждение «сдвинем левый — сумма вырастет» перестаёт работать.',
      'Условие `i <= j` в паре: один и тот же элемент может сложиться сам с собой.',
      'Сдвигать оба указателя при пропуске: можно пропустить непроверенную букву.',
      'Сравнивать без приведения регистра: «А» и «а» — разные символы.',
    ],
  },
  hints: [
    '`pairWithSum`: два индекса — `0` и `length - 1`; сравни сумму с `target` и сдвинь нужный.',
    'Цикл — `while (i < j)`, не `<=`.',
    '`isPalindrome`: проверку «буква или цифра» удобно вынести в функцию с регулярным выражением `/[\\p{L}\\p{N}]/u`.',
  ],
});

export const longestUnique = exercise({
  id: 'algo-longest-unique',
  title: '🔧 Скользящее окно: самая длинная подстрока без повторов',
  level: 'S',
  starter: `
// longestUnique(s) — длина самой длинной подстроки (подряд идущих символов) без повторяющихся символов.
//   "abcabcbb" -> 3 ("abc");   "bbbbb" -> 1;   "" -> 0
// bestWindow(s) — сама подстрока (если таких несколько — самая левая).
// За один проход по строке, O(n): окно [left, right] расширяем вправо, при повторе сдвигаем левую границу.
function longestUnique(s) {
  return -1;
}

function bestWindow(s) {
  return null;
}
`,
  solution: `
function bestWindow(s) {
  const lastSeen = new Map();
  let left = 0;
  let bestStart = 0;
  let bestLen = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (lastSeen.has(ch) && lastSeen.get(ch) >= left) {
      left = lastSeen.get(ch) + 1;
    }
    lastSeen.set(ch, right);
    if (right - left + 1 > bestLen) {
      bestLen = right - left + 1;
      bestStart = left;
    }
  }
  return s.slice(bestStart, bestStart + bestLen);
}

function longestUnique(s) {
  return bestWindow(s).length;
}
`,
  tests: `
it('longestUnique: базовые примеры', () => {
  expect(longestUnique('abcabcbb')).toBe(3);
  expect(longestUnique('bbbbb')).toBe(1);
  expect(longestUnique('pwwkew')).toBe(3);
  expect(longestUnique('')).toBe(0);
  expect(longestUnique('abcdef')).toBe(6);
});

it('longestUnique: повтор внутри уже сдвинутого окна', () => {
  expect(longestUnique('abba')).toBe(2);
  expect(longestUnique('tmmzuxt')).toBe(5);
  expect(longestUnique('dvdf')).toBe(3);
});

it('bestWindow возвращает самую левую подстроку', () => {
  expect(bestWindow('abcabcbb')).toBe('abc');
  expect(bestWindow('pwwkew')).toBe('wke');
  expect(bestWindow('bbbb')).toBe('b');
  expect(bestWindow('')).toBe('');
});

it('совпадает с полным перебором на случайных строках', () => {
  const brute = (s) => {
    let best = 0;
    for (let i = 0; i < s.length; i++) {
      const seen = new Set();
      for (let j = i; j < s.length && !seen.has(s[j]); j++) {
        seen.add(s[j]);
        best = Math.max(best, j - i + 1);
      }
    }
    return best;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let t = 0; t < 200; t++) {
    const s = Array.from({ length: 1 + Math.floor(rnd() * 20) }, () => 'abcde'[Math.floor(rnd() * 5)]).join('');
    expect(longestUnique(s)).toBe(brute(s));
  }
});

it('длинная строка обрабатывается за один проход (не O(n²))', () => {
  const s = 'abcdefghij'.repeat(20000);
  const t0 = Date.now();
  expect(longestUnique(s)).toBe(10);
  expect(Date.now() - t0).toBeLessThan(1500);
});
`,
  walkthrough: {
    steps: [
      { title: 'Окно вместо перебора', text: 'Перебирать все подстроки — O(n²) и больше. Но подстрока без повторов, выросшая вправо, остаётся «хорошей» после сдвига левой границы. Поддерживаем окно `[left, right]`, в котором символы уникальны, и двигаем границы только вперёд.' },
      { title: 'Что помнить', text: '`Map` «символ → последний индекс, где его видели». Он отвечает на вопрос «есть ли `ch` в текущем окне» за O(1): достаточно, чтобы запомненный индекс был не левее `left`.', code: `if (lastSeen.has(ch) && lastSeen.get(ch) >= left) {\n  left = lastSeen.get(ch) + 1;\n}` },
      { title: 'Сдвиг левой границы', text: 'При повторе перепрыгиваем сразу за прежнее вхождение — не по одному символу. Условие `>= left` важно: символ мог встретиться давно, уже за пределами окна, и тогда он не мешает.' },
      { title: 'Лучший ответ', text: 'После обновления `lastSeen` сравниваем длину окна с лучшей и запоминаем начало. Строгое `>` оставляет самую левую подстроку при равенстве.', code: `if (right - left + 1 > bestLen) {\n  bestLen = right - left + 1;\n  bestStart = left;\n}` },
    ],
    mistakes: [
      'Не проверять `>= left`: на строке `abba` левая граница вернётся назад и окно станет неверным.',
      'Сдвигать `left` на единицу в цикле вместо прыжка: допустимо, но легко сделать O(n²) при `indexOf`/`includes` в окне.',
      'Брать подстроку через `slice` на каждом шаге: лишние аллокации; достаточно двух чисел — начала и длины.',
      'Сбрасывать `Map` целиком при повторе: окно теряет уже проверенную часть.',
    ],
  },
  hints: [
    'Нужны `left`, цикл по `right` и `Map` последнего индекса каждого символа.',
    'Повтор в окне — когда `lastSeen.get(ch) >= left`; тогда `left = lastSeen.get(ch) + 1`.',
    'Не забывай `lastSeen.set(ch, right)` на каждом шаге, даже если повтора не было.',
  ],
});

export const maxSubarray = exercise({
  id: 'algo-max-subarray',
  title: 'Максимальная сумма подотрезка (алгоритм Кадане)',
  level: 'S',
  starter: `
// maxSubarray(nums) — найти непрерывный непустой подотрезок с наибольшей суммой.
// Вернуть { sum, start, end } (end включительно). При равных суммах — самый левый и короткий.
// Пример: [-2, 1, -3, 4, -1, 2, 1, -5, 4] -> { sum: 6, start: 3, end: 6 } (подотрезок [4, -1, 2, 1]).
// За один проход, O(n) времени и O(1) памяти. Пустой массив -> null.
function maxSubarray(nums) {
  return undefined;
}
`,
  solution: `
function maxSubarray(nums) {
  if (nums.length === 0) return null;
  let curSum = nums[0];
  let curStart = 0;
  let best = { sum: nums[0], start: 0, end: 0 };
  for (let i = 1; i < nums.length; i++) {
    if (curSum < 0) {
      curSum = nums[i];
      curStart = i;
    } else {
      curSum += nums[i];
    }
    if (curSum > best.sum) {
      best = { sum: curSum, start: curStart, end: i };
    }
  }
  return best;
}
`,
  tests: `
it('классический пример', () => {
  expect(maxSubarray([-2, 1, -3, 4, -1, 2, 1, -5, 4])).toEqual({ sum: 6, start: 3, end: 6 });
});

it('все числа положительные — весь массив', () => {
  expect(maxSubarray([1, 2, 3])).toEqual({ sum: 6, start: 0, end: 2 });
});

it('все числа отрицательные — наибольшее из них (подотрезок не может быть пустым)', () => {
  expect(maxSubarray([-5, -2, -9])).toEqual({ sum: -2, start: 1, end: 1 });
});

it('один элемент и пустой массив', () => {
  expect(maxSubarray([7])).toEqual({ sum: 7, start: 0, end: 0 });
  expect(maxSubarray([])).toBeNull();
});

it('при равных суммах — самый левый', () => {
  expect(maxSubarray([3, -3, 3])).toEqual({ sum: 3, start: 0, end: 0 });
});

it('совпадает с полным перебором', () => {
  const brute = (a) => {
    let best = -Infinity;
    for (let i = 0; i < a.length; i++) {
      let s = 0;
      for (let j = i; j < a.length; j++) {
        s += a[j];
        best = Math.max(best, s);
      }
    }
    return best;
  };
  let seed = 11;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let t = 0; t < 200; t++) {
    const a = Array.from({ length: 1 + Math.floor(rnd() * 15) }, () => Math.floor(rnd() * 21) - 10);
    const r = maxSubarray(a);
    expect(r.sum).toBe(brute(a));
    expect(a.slice(r.start, r.end + 1).reduce((x, y) => x + y, 0)).toBe(r.sum);
  }
});

it('большой массив обрабатывается за один проход', () => {
  const a = Array.from({ length: 200000 }, (_, i) => (i % 2 ? -1 : 2));
  const t0 = Date.now();
  expect(maxSubarray(a).sum).toBeGreaterThan(0);
  expect(Date.now() - t0).toBeLessThan(1500);
});
`,
  walkthrough: {
    steps: [
      { title: 'Вопрос к каждой позиции', text: 'Для каждого индекса `i` спрашиваем: какая наибольшая сумма подотрезка, **заканчивающегося** в `i`? Ответ либо «продолжить предыдущий подотрезок», либо «начать заново с `nums[i]`».' },
      { title: 'Когда начинать заново', text: 'Если накопленная сумма до `i` отрицательна, она только уменьшает результат — выгоднее выбросить её и стартовать с `nums[i]`. Иначе продолжаем.', code: `if (curSum < 0) { curSum = nums[i]; curStart = i; }\nelse curSum += nums[i];` },
      { title: 'Лучший ответ', text: 'Рядом с текущей суммой держим лучший найденный результат вместе с границами. Обновляем строго `>`, чтобы при равных суммах остался самый левый подотрезок.' },
      { title: 'Почему это O(n)', text: 'Один проход, три-четыре переменные. Полный перебор — O(n²) пар границ. Идея «решение для позиции из решения для предыдущей» — это динамическое программирование в самом простом виде.' },
    ],
    mistakes: [
      'Начинать с `best = 0`: на массиве из отрицательных чисел вернётся пустой подотрезок, которого по условию нет.',
      'Сбрасывать сумму в `0` вместо `nums[i]` при `curSum < 0`: так теряется текущий элемент.',
      'Не хранить `curStart`: сумму найдёшь, а границы — нет.',
      'Обновлять лучший ответ нестрого (`>=`): при ничьей уйдёт самый правый вариант.',
    ],
  },
  hints: [
    'Заведи `curSum` (лучшая сумма с концом в `i`) и `best`.',
    'Если `curSum < 0` — начни новый подотрезок с `nums[i]`, иначе прибавь `nums[i]`.',
    'Инициализируй обе переменные первым элементом, а не нулём: все числа могут быть отрицательными.',
  ],
});
