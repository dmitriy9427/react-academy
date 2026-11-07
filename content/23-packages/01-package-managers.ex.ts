import { exercise, lab, quiz } from '../../src/data/types';

// Общие кирпичи: compareVersions и satisfies из первых двух задач. Во 🔧 install и в checkPeers они уже готовы
// (в заготовке лежат целиком), чтобы можно было сосредоточиться на новой логике.
const SEMVER_HELPERS = String.raw`
// ---- готово из задач 1 и 2 (менять не нужно) ----
function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function satisfies(version, range) {
  return range.split('||').some((alt) => {
    const words = alt.trim().split(/\s+/).filter(Boolean);
    return words.every((word) => {
      const m = /^(>=|<=|>|<|=|\^|~)?v?(.*)$/.exec(word);
      const op = m[1] || '';
      const parts = [];
      for (const t of m[2].split('.')) {
        if (t === 'x' || t === 'X' || t === '*') break;
        if (!/^\d+$/.test(t)) throw new Error('Invalid range: ' + range);
        parts.push(Number(t));
      }
      if (parts.length > 3 || (m[2] === '' && word !== '')) throw new Error('Invalid range: ' + range);
      const n = parts.length;
      if (n === 0) return true;
      const fill = (p) => [p[0] || 0, p[1] || 0, p[2] || 0].join('.');
      const bump = (idx) => {
        const p = parts.slice(0, idx + 1);
        p[idx] += 1;
        return fill(p);
      };
      const low = fill(parts);
      if (op === '>=' || op === '<=' || op === '>' || op === '<') {
        if (n < 3) throw new Error('Invalid range: ' + range);
        const c = compareVersions(version, low);
        return op === '>=' ? c >= 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c < 0;
      }
      if ((op === '' || op === '=') && n === 3) return compareVersions(version, low) === 0;
      let idx;
      if (op === '^') {
        idx = parts.findIndex((x) => x !== 0);
        if (idx === -1) idx = n - 1;
      } else if (op === '~') {
        idx = n === 1 ? 0 : 1;
      } else {
        idx = n - 1;
      }
      return compareVersions(version, low) >= 0 && compareVersions(version, bump(idx)) < 0;
    });
  });
}
// ---- конец готового ----
`;

// Поиск ближайшей копии пакета так, как это делает Node: от папки запрашивающего вверх по node_modules.
const FIND_NEAREST = String.raw`
// ---- готово: как Node ищет пакет ----
// Папка пакета 'node_modules/a/node_modules/b' → родитель 'node_modules/a' → родитель '' (корень проекта).
function parentDir(dir) {
  const i = dir.lastIndexOf('/node_modules/');
  return i === -1 ? '' : dir.slice(0, i);
}

// Путь ближайшей копии пакета name для того, кто лежит в папке from, или null, если её нет нигде выше.
function findNearest(tree, from, name) {
  let dir = from;
  while (true) {
    const path = (dir ? dir + '/' : '') + 'node_modules/' + name;
    if (path in tree) return path;
    if (dir === '') return null;
    dir = parentDir(dir);
  }
}
// ---- конец готового ----
`;

export const compareVersionsExercise = exercise({
  id: 'packages-compare-versions',
  title: 'compareVersions: какая версия новее',
  level: 'J',
  starter: `
// compareVersions(a, b) — сравнить две версии вида 'major.minor.patch' (три целых числа через точки).
// Вернуть -1, если a старше b; 1, если a новее b; 0, если версии равны.
// Сравнивать нужно ЧИСЛАМИ слева направо: сначала major, при равенстве — minor, потом patch.
// Строки вроде '1.10.0' и '1.9.0' сравнивать как строки нельзя — см. подсказки.
function compareVersions(a, b) {
  return 0;
}
`,
  solution: `
function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}
`,
  tests: `
it('равные версии дают 0', () => {
  expect(compareVersions('1.2.3', '1.2.3')).toBe(0);
});

it('сначала смотрит на major, потом на minor, потом на patch', () => {
  expect(compareVersions('2.0.0', '1.9.9')).toBe(1);
  expect(compareVersions('1.2.0', '1.10.0')).toBe(-1);
  expect(compareVersions('1.2.4', '1.2.3')).toBe(1);
  expect(compareVersions('0.0.1', '0.0.2')).toBe(-1);
});

it('сравнивает числа, а не строки: 1.10.0 новее 1.9.0', () => {
  expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
  expect(compareVersions('10.0.0', '9.0.0')).toBe(1);
  expect(compareVersions('1.9.0', '1.10.0')).toBe(-1);
});

it('годится как функция сортировки по возрастанию', () => {
  const list = ['1.10.0', '1.2.0', '1.9.0', '0.9.9', '10.0.0'];
  expect(list.slice().sort(compareVersions)).toEqual(['0.9.9', '1.2.0', '1.9.0', '1.10.0', '10.0.0']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не сравнить строки',
        text: 'Версия — не число и не слово, а три числа через точку. Если сравнить строки `\'1.10.0\' < \'1.9.0\'`, JavaScript идёт по символам: `1 = 1`, `. = .`, затем `\'1\'` против `\'9\'` — и `\'1\'` меньше. Выходит, что 1.10.0 «старше» 1.9.0. Это неверно: десятая минорная версия новее девятой.',
      },
      {
        title: 'Разобрать на три числа',
        text: '`split(\'.\')` режет строку по точкам, `map(Number)` превращает каждый кусок в число. Из `\'1.10.0\'` получаем `[1, 10, 0]`; теперь `10 > 9` в нашу пользу.',
        code: `const pa = a.split('.').map(Number);
const pb = b.split('.').map(Number);`,
      },
      {
        title: 'Идти слева направо до первого различия',
        text: 'Сравниваем major; если равны — minor; если и они равны — patch. Первое различие решает всё, остальные числа уже не важны (`2.0.0` новее `1.99.99`).',
        code: `for (let i = 0; i < 3; i++) {
  if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
}
return 0; // все три равны`,
      },
    ],
    mistakes: [
      'Сравнить строки (`a > b`) или отсортировать `sort()` без функции: `[\'1.10.0\', \'1.9.0\'].sort()` оставит 1.10.0 впереди.',
      'Забыть `map(Number)`: сравнение `\'10\' > \'9\'` снова идёт по символам и даёт `false`.',
      'Вернуть разность `pa[i] - pb[i]` из функции с контрактом «-1, 0 или 1»: для сортировки сойдёт, а тест на точные значения упадёт.',
    ],
  },
  hints: [
    'Что вернёт `\'1.10.0\' > \'1.9.0\'` в консоли? Именно эту ошибку задача и ловит.',
    'Разбейте обе строки по точке и превратите куски в числа (`Number`).',
    'Пройдите по трём позициям и верните ответ на первой, где числа различаются.',
  ],
});

export const satisfiesExercise = exercise({
  id: 'packages-satisfies',
  title: 'satisfies: подходит ли версия под диапазон',
  level: 'M',
  starter: `
// satisfies(version, range) — true, если версия version ('1.4.2') подходит под диапазон range, как в package.json.
// Диапазон — это альтернативы через '||'. Каждая альтернатива — слова через пробел, и подойти должны ВСЕ слова.
// Слово бывает таким (N — число; недостающие части считаются нулями):
//   '1.2.3'   или '=1.2.3'   — ровно эта версия
//   '>=1.2.3', '>1.2.3', '<=1.2.3', '<1.2.3' — сравнение (только с полной версией из трёх чисел, иначе ошибка)
//   '*', 'x' или пустой диапазон — любая версия
//   '1', '1.x', '1.2', '1.2.x' — «икс-диапазон»: подходит всё, что начинается с написанных частей
//   '~1.2.3'  — тильда: от 1.2.3 до (не включая) 1.3.0; '~1' — от 1.0.0 до 2.0.0
//   '^1.2.3'  — крышка: от 1.2.3 до (не включая) следующего значения ПЕРВОЙ НЕНУЛЕВОЙ части:
//               ^1.2.3 → <2.0.0;  ^0.2.3 → <0.3.0;  ^0.0.3 → <0.0.4;  ^18 → <19.0.0
//               (если все написанные части нули — повышается последняя написанная: ^0.0 → <0.1.0)
// Непонятная запись ('abc', '1.2.3.4', '^a.b') — бросить Error('Invalid range: ' + range).
// Версии с суффиксом (1.0.0-beta.1) сюда не передают.
function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0; // это готово из прошлой задачи
}

function satisfies(version, range) {
  return false;
}
`,
  solution: `
function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

function satisfies(version, range) {
  return range.split('||').some((alt) => {
    const words = alt.trim().split(/\\s+/).filter(Boolean);
    return words.every((word) => {
      const m = /^(>=|<=|>|<|=|\\^|~)?v?(.*)$/.exec(word);
      const op = m[1] || '';
      const parts = [];
      for (const t of m[2].split('.')) {
        if (t === 'x' || t === 'X' || t === '*') break;
        if (!/^\\d+$/.test(t)) throw new Error('Invalid range: ' + range);
        parts.push(Number(t));
      }
      if (parts.length > 3 || (m[2] === '' && word !== '')) throw new Error('Invalid range: ' + range);
      const n = parts.length;
      if (n === 0) return true;
      const fill = (p) => [p[0] || 0, p[1] || 0, p[2] || 0].join('.');
      const bump = (idx) => {
        const p = parts.slice(0, idx + 1);
        p[idx] += 1;
        return fill(p);
      };
      const low = fill(parts);
      if (op === '>=' || op === '<=' || op === '>' || op === '<') {
        if (n < 3) throw new Error('Invalid range: ' + range);
        const c = compareVersions(version, low);
        return op === '>=' ? c >= 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c < 0;
      }
      if ((op === '' || op === '=') && n === 3) return compareVersions(version, low) === 0;
      let idx;
      if (op === '^') {
        idx = parts.findIndex((x) => x !== 0);
        if (idx === -1) idx = n - 1;
      } else if (op === '~') {
        idx = n === 1 ? 0 : 1;
      } else {
        idx = n - 1;
      }
      return compareVersions(version, low) >= 0 && compareVersions(version, bump(idx)) < 0;
    });
  });
}
`,
  tests: `
it('точная версия', () => {
  expect(satisfies('1.2.3', '1.2.3')).toBe(true);
  expect(satisfies('1.2.3', '=1.2.3')).toBe(true);
  expect(satisfies('1.2.4', '1.2.3')).toBe(false);
});

it('крышка ^1.2.3: всё с тем же major, не ниже 1.2.3', () => {
  expect(satisfies('1.2.3', '^1.2.3')).toBe(true);
  expect(satisfies('1.9.0', '^1.2.3')).toBe(true);
  expect(satisfies('1.2.2', '^1.2.3')).toBe(false);
  expect(satisfies('2.0.0', '^1.2.3')).toBe(false);
});

it('крышка для нулевого major сдвигается на minor, для 0.0.x — на patch', () => {
  expect(satisfies('0.2.9', '^0.2.3')).toBe(true);
  expect(satisfies('0.3.0', '^0.2.3')).toBe(false);
  expect(satisfies('0.0.3', '^0.0.3')).toBe(true);
  expect(satisfies('0.0.4', '^0.0.3')).toBe(false);
});

it('крышка с неполной версией: ^18, ^1.2, ^0', () => {
  expect(satisfies('18.3.1', '^18')).toBe(true);
  expect(satisfies('19.0.0', '^18')).toBe(false);
  expect(satisfies('1.9.0', '^1.2')).toBe(true);
  expect(satisfies('1.1.0', '^1.2')).toBe(false);
  expect(satisfies('0.9.0', '^0')).toBe(true);
  expect(satisfies('1.0.0', '^0')).toBe(false);
  expect(satisfies('0.0.9', '^0.0')).toBe(true);
  expect(satisfies('0.1.0', '^0.0')).toBe(false);
});

it('тильда ~1.2.3: только patch-обновления', () => {
  expect(satisfies('1.2.9', '~1.2.3')).toBe(true);
  expect(satisfies('1.3.0', '~1.2.3')).toBe(false);
  expect(satisfies('1.2.2', '~1.2.3')).toBe(false);
  expect(satisfies('1.9.0', '~1')).toBe(true);
  expect(satisfies('2.0.0', '~1')).toBe(false);
});

it('иксы и звёздочка', () => {
  expect(satisfies('1.5.0', '1.x')).toBe(true);
  expect(satisfies('2.0.0', '1.x')).toBe(false);
  expect(satisfies('1.2.9', '1.2.x')).toBe(true);
  expect(satisfies('1.3.0', '1.2')).toBe(false);
  expect(satisfies('7.7.7', '*')).toBe(true);
  expect(satisfies('7.7.7', 'x')).toBe(true);
  expect(satisfies('7.7.7', '')).toBe(true);
});

it('сравнения и «И» через пробел', () => {
  expect(satisfies('2.9.9', '>=1.0.0 <3.0.0')).toBe(true);
  expect(satisfies('3.0.0', '>=1.0.0 <3.0.0')).toBe(false);
  expect(satisfies('1.0.1', '>1.0.0')).toBe(true);
  expect(satisfies('1.0.0', '>1.0.0')).toBe(false);
  expect(satisfies('2.0.0', '<=2.0.0')).toBe(true);
  expect(satisfies('1.4.0', '^1.2.3 <1.5.0')).toBe(true);
  expect(satisfies('1.5.0', '^1.2.3 <1.5.0')).toBe(false);
});

it('«ИЛИ» через ||', () => {
  expect(satisfies('2.5.0', '^1.0.0 || ^2.0.0')).toBe(true);
  expect(satisfies('1.0.0', '^1.0.0 || ^2.0.0')).toBe(true);
  expect(satisfies('3.0.0', '^1.0.0 || ^2.0.0')).toBe(false);
});

it('граница сравнений: на равной версии >= и <= подходят, > и < — нет', () => {
  expect(satisfies('1.2.3', '>=1.2.3')).toBe(true);
  expect(satisfies('1.2.3', '<=1.2.3')).toBe(true);
  expect(satisfies('1.2.3', '>1.2.3')).toBe(false);
  expect(satisfies('1.2.3', '<1.2.3')).toBe(false);
  // на шаг в обе стороны от границы
  expect(satisfies('1.2.4', '>=1.2.3')).toBe(true);
  expect(satisfies('1.2.2', '>=1.2.3')).toBe(false);
  expect(satisfies('1.2.2', '<=1.2.3')).toBe(true);
  expect(satisfies('1.2.4', '<=1.2.3')).toBe(false);
  expect(satisfies('1.2.2', '<1.2.3')).toBe(true);
  expect(satisfies('1.2.4', '>1.2.3')).toBe(true);
  // числа сравниваются как числа, а не как строки: 10 больше 2
  expect(satisfies('1.10.0', '>=1.2.3')).toBe(true);
  expect(satisfies('1.10.0', '<=1.2.3')).toBe(false);
  expect(satisfies('10.0.0', '<9.9.9')).toBe(false);
});

it('точное совпадение: любая из трёх частей, = и запись без знака одинаковы', () => {
  for (const range of ['1.2.3', '=1.2.3']) {
    expect(satisfies('1.2.3', range)).toBe(true);
    expect(satisfies('2.2.3', range)).toBe(false);
    expect(satisfies('1.3.3', range)).toBe(false);
    expect(satisfies('1.2.2', range)).toBe(false);
    expect(satisfies('1.2.4', range)).toBe(false);
  }
  expect(satisfies('1.2.3', '=1.2.4')).toBe(false);
  expect(satisfies('0.0.0', '=0.0.0')).toBe(true);
});

it('«ИЛИ»: хватает любой альтернативы, «И» внутри альтернативы — всех слов', () => {
  expect(satisfies('1.5.0', '<1.0.0 || >=1.5.0 <2.0.0')).toBe(true);
  expect(satisfies('1.2.0', '<1.0.0 || >=1.5.0 <2.0.0')).toBe(false);
  expect(satisfies('2.0.0', '<1.0.0 || >=1.5.0 <2.0.0')).toBe(false);
  expect(satisfies('0.5.0', '<1.0.0 || >=1.5.0 <2.0.0')).toBe(true);
});

it('непонятный диапазон — ошибка', () => {
  expect(() => satisfies('1.0.0', 'abc')).toThrow('Invalid range');
  expect(() => satisfies('1.0.0', '1.2.3.4')).toThrow('Invalid range');
  expect(() => satisfies('1.0.0', '>=1')).toThrow('Invalid range');
  expect(() => satisfies('1.0.0', '^a.b')).toThrow('Invalid range');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея: любой диапазон — это «от и до»',
        text: 'Все хитрые записи (`^`, `~`, `1.x`) на самом деле означают одно: «версия не ниже НИЖНЕЙ границы и строго ниже ВЕРХНЕЙ». `^1.2.3` — это `>=1.2.3 <2.0.0`, `~1.2.3` — `>=1.2.3 <1.3.0`, `1.x` — `>=1.0.0 <2.0.0`. Поэтому для каждого слова нужны только две вещи: нижняя граница и верхняя.',
      },
      {
        title: 'Три слоя: ИЛИ → И → слово',
        text: 'Диапазон режем по `||` (достаточно одной подошедшей альтернативы — `some`), альтернативу — по пробелам (должны подойти все слова — `every`). Дальше разбираем слово.',
        code: `return range.split('||').some((alt) =>
  alt.trim().split(/\\s+/).filter(Boolean).every((word) => checkWord(word))
);`,
      },
      {
        title: 'Разобрать слово: знак и числа',
        text: 'Регулярка достаёт необязательный знак (`^`, `~`, `>=`…), остальное режем по точкам и берём числа, пока не встретим `x` или `*`. Из `^18` получится `parts = [18]`, из `1.2.x` — `[1, 2]`. Пустой `parts` значит «любая версия».',
      },
      {
        title: 'Верхняя граница: какую часть повысить',
        text: 'Верхняя граница — это та же версия, у которой одну часть увеличили на 1, а остальные обнулили. Для `^` это первая ненулевая часть (`^0.2.3` → увеличиваем minor → `0.3.0`), для `~` это minor (если он написан), для икс-диапазона — последняя написанная часть. Один вспомогательный `bump(idx)` покрывает все случаи.',
        code: `// ^1.2.3: idx = 0 → верх 2.0.0
// ^0.2.3: idx = 1 → верх 0.3.0
// ~1.2.3: idx = 1 → верх 1.3.0
// 1.x   : idx = 0 → верх 2.0.0`,
      },
      {
        title: 'Итог: две проверки',
        text: 'Версия подходит, если `compareVersions(version, нижняя) >= 0` и `compareVersions(version, верхняя) < 0`. Для `>=`, `>`, `<`, `<=` и точной версии границу берём прямо из слова.',
      },
    ],
    mistakes: [
      'Для `^0.2.3` повысить major, как у `^1.2.3`: получится «любая 0.x», а правильно — только `0.2.x`. У версий 0.x любой minor может ломать API.',
      'Сравнивать строки вместо `compareVersions`: `1.10.0` окажется «меньше» `1.9.0`.',
      'Забыть, что `^18` — это `>=18.0.0 <19.0.0`: недостающие части считаются нулями, а не «любыми» (для `^`).',
      'Считать `||` приоритетнее пробела: сначала режут по `||`, потом по пробелам.',
    ],
  },
  hints: [
    'Сначала сведите каждое слово к паре границ: нижняя (включительно) и верхняя (не включая). Потом проверка одна на все случаи.',
    '`^`: ищите первую часть, которая не ноль, — именно её повышают для верхней границы. `~`: повышают minor (а для `~1` — major).',
    'Сделайте функцию `bump(parts, idx)`: возьмите `parts` до idx включительно, прибавьте 1 к последнему, остальное допишите нулями.',
  ],
});

export const lockDiffExercise = exercise({
  id: 'packages-lock-diff',
  title: 'lockDiff: что изменилось в package-lock.json',
  level: 'M',
  starter: `
// lockDiff(oldLock, newLock) — сравнить два lock-файла (формат package-lock.json, lockfileVersion 3).
// Нас интересует только поле packages: ключ — путь в node_modules, значение — { version }.
//   { packages: {
//       '': { name: 'app' },                                  // сам проект — пропустить
//       'node_modules/debug': { version: '4.3.4' },
//       'node_modules/debug/node_modules/ms': { version: '2.1.2' },
//       'node_modules/@scope/pkg': { version: '1.0.0' },
//   } }
// Имя пакета — всё, что идёт после ПОСЛЕДНЕГО 'node_modules/' в пути (для скоупа — '@scope/pkg').
// Вернуть { added, removed, changed }; в каждом списке записи упорядочить по path (обычное сравнение строк):
//   added   — пути, которых не было: { path, name, version }
//   removed — пути, которых не стало: { path, name, version } (версия — старая)
//   changed — путь есть в обоих, версия другая: { path, name, from, to }
// Одинаковые записи в результат не попадают.
function lockDiff(oldLock, newLock) {
  return null;
}
`,
  solution: `
function lockDiff(oldLock, newLock) {
  const a = oldLock.packages || {};
  const b = newLock.packages || {};
  const nameOf = (path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
  const byPath = (x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0);
  const added = [];
  const removed = [];
  const changed = [];
  for (const path of Object.keys(b)) {
    if (path === '') continue;
    if (!(path in a)) added.push({ path, name: nameOf(path), version: b[path].version });
    else if (a[path].version !== b[path].version) {
      changed.push({ path, name: nameOf(path), from: a[path].version, to: b[path].version });
    }
  }
  for (const path of Object.keys(a)) {
    if (path === '') continue;
    if (!(path in b)) removed.push({ path, name: nameOf(path), version: a[path].version });
  }
  return { added: added.sort(byPath), removed: removed.sort(byPath), changed: changed.sort(byPath) };
}
`,
  tests: `
const lock = (packages) => ({ lockfileVersion: 3, packages: { '': { name: 'app' }, ...packages } });

it('одинаковые lock-файлы — пустой результат', () => {
  const l = lock({ 'node_modules/ms': { version: '2.1.3' } });
  expect(lockDiff(l, l)).toEqual({ added: [], removed: [], changed: [] });
});

it('новый пакет попадает в added', () => {
  const r = lockDiff(lock({}), lock({ 'node_modules/ms': { version: '2.1.3' } }));
  expect(r.added).toEqual([{ path: 'node_modules/ms', name: 'ms', version: '2.1.3' }]);
  expect(r.removed).toEqual([]);
  expect(r.changed).toEqual([]);
});

it('исчезнувший пакет попадает в removed со старой версией', () => {
  const r = lockDiff(lock({ 'node_modules/ms': { version: '2.1.3' } }), lock({}));
  expect(r.removed).toEqual([{ path: 'node_modules/ms', name: 'ms', version: '2.1.3' }]);
});

it('другая версия по тому же пути — changed', () => {
  const r = lockDiff(
    lock({ 'node_modules/debug': { version: '4.3.4' } }),
    lock({ 'node_modules/debug': { version: '4.4.3' } }),
  );
  expect(r.changed).toEqual([{ path: 'node_modules/debug', name: 'debug', from: '4.3.4', to: '4.4.3' }]);
  expect(r.added).toEqual([]);
});

it('имя берётся после последнего node_modules/, скоуп сохраняется', () => {
  const r = lockDiff(
    lock({}),
    lock({
      'node_modules/debug/node_modules/ms': { version: '2.1.2' },
      'node_modules/@types/react': { version: '18.2.0' },
    }),
  );
  expect(r.added.map((x) => x.name)).toEqual(['@types/react', 'ms']);
  expect(r.added.map((x) => x.path)).toEqual(['node_modules/@types/react', 'node_modules/debug/node_modules/ms']);
});

it('вложенная копия — отдельная запись: ms поднялся наверх, а вложенный исчез', () => {
  const r = lockDiff(
    lock({ 'node_modules/ms': { version: '2.0.0' }, 'node_modules/debug/node_modules/ms': { version: '2.1.3' } }),
    lock({ 'node_modules/ms': { version: '2.1.3' } }),
  );
  expect(r.changed).toEqual([{ path: 'node_modules/ms', name: 'ms', from: '2.0.0', to: '2.1.3' }]);
  expect(r.removed).toEqual([{ path: 'node_modules/debug/node_modules/ms', name: 'ms', version: '2.1.3' }]);
});

it('корневая запись с пустым ключом игнорируется', () => {
  const r = lockDiff(
    { packages: { '': { name: 'app', version: '1.0.0' } } },
    { packages: { '': { name: 'app', version: '2.0.0' } } },
  );
  expect(r).toEqual({ added: [], removed: [], changed: [] });
});

it('списки упорядочены по path', () => {
  const r = lockDiff(
    lock({}),
    lock({ 'node_modules/zod': { version: '3.0.0' }, 'node_modules/ajv': { version: '8.0.0' }, 'node_modules/ms': { version: '2.0.0' } }),
  );
  expect(r.added.map((x) => x.name)).toEqual(['ajv', 'ms', 'zod']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем это нужно',
        text: 'Pull request от Dependabot или `npm update` меняет `package-lock.json` на тысячи строк. Человеку нужна выжимка: что добавили, что убрали, что обновили. Это и делает `lockDiff`: ключи `packages` — пути, значения — версии, то есть простое сравнение двух словарей.',
      },
      {
        title: 'Имя пакета из пути',
        text: 'В lock-файле пакет называется путём: `node_modules/debug/node_modules/ms` — это `ms`, вложенный в `debug`. Имя — всё после **последнего** `node_modules/`. Для `node_modules/@types/react` получится `@types/react`: скоуп (`@types`) — часть имени.',
        code: `const nameOf = (path) =>
  path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);`,
      },
      {
        title: 'Три прохода по ключам',
        text: 'Для каждого пути нового lock: если в старом такого нет — `added`; если есть, но версия другая — `changed`. Для каждого пути старого: если в новом нет — `removed`. Корневой ключ `\'\'` — это сам проект, его пропускаем.',
      },
      {
        title: 'Порядок',
        text: 'Для стабильного результата (чтобы ревью-бот каждый раз выдавал одно и то же) сортируем каждый список по `path`.',
        code: `const byPath = (x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0);
return { added: added.sort(byPath), removed: removed.sort(byPath), changed: changed.sort(byPath) };`,
      },
    ],
    mistakes: [
      'Сравнивать по имени, а не по пути: `ms` лежит в lock-файле в нескольких местах, и поднятие одной копии наверх выглядело бы как «ничего не изменилось».',
      'Брать имя через `path.split(\'/\').pop()`: для `@types/react` получится `react`, потеряется скоуп.',
      'Забыть пропустить ключ `\'\'`: проект «изменился» при каждом бампе версии.',
    ],
  },
  hints: [
    'Ключи `packages` — пути. Пройдите по ключам нового lock, потом по ключам старого.',
    'Имя: `path.slice(path.lastIndexOf(\'node_modules/\') + 13)`. Число 13 — длина строки `node_modules/`.',
    'Сортировка — на самом конце: `.sort((x, y) => (x.path < y.path ? -1 : 1))` для каждого списка.',
  ],
});

export const installExercise = exercise({
  id: 'packages-install',
  title: '🔧 Мини-npm: install — выбрать версии и разложить по node_modules',
  level: 'S',
  starter: `
// install(registry, rootDeps) — построить дерево node_modules, как это делает npm.
//   registry — «реестр»: { имя: { версия: { dependencies: { имя: диапазон } } } }; dependencies может не быть.
//   rootDeps — прямые зависимости проекта: { имя: диапазон }.
// Вернуть словарь «путь → версия», например:
//   { 'node_modules/a': '1.1.0', 'node_modules/c': '1.5.0', 'node_modules/b/node_modules/c': '2.0.0' }
//
// План:
//  1. Очередь запросов { from, name, range }. from — папка того, кто просит: '' для проекта,
//     'node_modules/a' для пакета a. Сначала в очередь кладутся ВСЕ прямые зависимости проекта (from = '').
//  2. Берём запрос из начала очереди. Версия — НАИВЫСШАЯ из registry[name], подходящая под range.
//     Нет пакета в реестре → Error('Package not found: ' + name).
//     Нет подходящей версии → Error('No version of ' + name + ' satisfies ' + range).
//  3. findNearest(tree, from, name) — ближайшая копия, которую увидит просящий (как в Node: от его папки вверх).
//       - нашли и версия подходит под range → ничего не делаем (переиспользуем копию);
//       - нашли, но версия не подходит → конфликт: кладём свою копию рядом с просящим:
//         (from ? from + '/' : '') + 'node_modules/' + name;
//       - не нашли → «поднимаем» пакет в корень: 'node_modules/' + name.
//  4. Когда положили пакет в дерево, его dependencies — в конец очереди с from = путь, куда его положили.
//     (Переиспользованный пакет повторно не разбираем.)
${FIND_NEAREST}${SEMVER_HELPERS}
function install(registry, rootDeps) {
  return {};
}
`,
  solution: `
${FIND_NEAREST}${SEMVER_HELPERS}
function install(registry, rootDeps) {
  const tree = {};
  const queue = Object.keys(rootDeps).map((name) => ({ from: '', name, range: rootDeps[name] }));
  while (queue.length > 0) {
    const { from, name, range } = queue.shift();
    const versions = registry[name];
    if (!versions) throw new Error('Package not found: ' + name);
    const matching = Object.keys(versions).filter((v) => satisfies(v, range));
    if (matching.length === 0) throw new Error('No version of ' + name + ' satisfies ' + range);
    const version = matching.sort(compareVersions).pop();

    const found = findNearest(tree, from, name);
    let path;
    if (found === null) path = 'node_modules/' + name;
    else if (satisfies(tree[found], range)) continue;
    else path = (from ? from + '/' : '') + 'node_modules/' + name;

    tree[path] = version;
    const deps = versions[version].dependencies || {};
    for (const dep of Object.keys(deps)) queue.push({ from: path, name: dep, range: deps[dep] });
  }
  return tree;
}
`,
  tests: `
const registry = {
  a: { '1.0.0': { dependencies: { c: '^1.0.0' } }, '1.1.0': { dependencies: { c: '^1.0.0' } } },
  b: { '1.0.0': { dependencies: { c: '^2.0.0' } } },
  d: { '1.0.0': { dependencies: { c: '^1.0.0' } } },
  c: { '1.0.0': {}, '1.5.0': {}, '2.0.0': {} },
};

it('берёт наивысшую подходящую версию', () => {
  expect(install(registry, { c: '^1.0.0' })).toEqual({ 'node_modules/c': '1.5.0' });
  expect(install(registry, { c: '1.0.0' })).toEqual({ 'node_modules/c': '1.0.0' });
});

it('зависимости зависимостей поднимаются в корень', () => {
  expect(install(registry, { a: '^1.0.0' })).toEqual({ 'node_modules/a': '1.1.0', 'node_modules/c': '1.5.0' });
});

it('общая зависимость ставится один раз', () => {
  expect(install(registry, { a: '^1.0.0', d: '^1.0.0' })).toEqual({
    'node_modules/a': '1.1.0',
    'node_modules/d': '1.0.0',
    'node_modules/c': '1.5.0',
  });
});

it('конфликт версий: второй пакет получает свою вложенную копию', () => {
  expect(install(registry, { a: '^1.0.0', b: '^1.0.0' })).toEqual({
    'node_modules/a': '1.1.0',
    'node_modules/b': '1.0.0',
    'node_modules/c': '1.5.0',
    'node_modules/b/node_modules/c': '2.0.0',
  });
});

it('прямые зависимости проекта обрабатываются раньше чужих: корень достаётся тому, кого просил проект', () => {
  expect(install(registry, { a: '^1.0.0', c: '^2.0.0' })).toEqual({
    'node_modules/a': '1.1.0',
    'node_modules/c': '2.0.0',
    'node_modules/a/node_modules/c': '1.5.0',
  });
});

it('ищет ближайшую копию вверх по дереву, а не только в корне', () => {
  const reg = {
    x: { '1.0.0': { dependencies: { y: '^1.0.0', z: '^2.0.0' } } },
    y: { '1.0.0': { dependencies: { z: '^1.0.0' } } },
    z: { '1.0.0': {}, '2.0.0': {} },
  };
  expect(install(reg, { x: '^1.0.0' })).toEqual({
    'node_modules/x': '1.0.0',
    'node_modules/y': '1.0.0',
    'node_modules/z': '2.0.0',
    'node_modules/y/node_modules/z': '1.0.0',
  });
});

it('циклические зависимости не зацикливают установку', () => {
  const reg = {
    p: { '1.0.0': { dependencies: { q: '^1.0.0' } } },
    q: { '1.0.0': { dependencies: { p: '^1.0.0' } } },
  };
  expect(install(reg, { p: '^1.0.0' })).toEqual({ 'node_modules/p': '1.0.0', 'node_modules/q': '1.0.0' });
});

it('пакеты со скоупом: путь содержит @scope/имя', () => {
  const reg = {
    '@s/pkg': { '1.0.0': { dependencies: { c: '^2.0.0' } } },
    c: { '1.0.0': {}, '2.0.0': {} },
  };
  expect(install(reg, { c: '^1.0.0', '@s/pkg': '^1.0.0' })).toEqual({
    'node_modules/c': '1.0.0',
    'node_modules/@s/pkg': '1.0.0',
    'node_modules/@s/pkg/node_modules/c': '2.0.0',
  });
});

it('пустые зависимости — пустое дерево', () => {
  expect(install(registry, {})).toEqual({});
});

it('нет пакета в реестре или подходящей версии — понятная ошибка', () => {
  expect(() => install(registry, { nope: '^1.0.0' })).toThrow('Package not found: nope');
  expect(() => install(registry, { c: '^3.0.0' })).toThrow('No version of c satisfies ^3.0.0');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что именно мы строим',
        text: 'Результат — плоский словарь «путь → версия». Это и есть содержимое `node_modules` (и ключи `packages` в `package-lock.json`). Путь `node_modules/b/node_modules/c` читается так: «пакет c, лежащий внутри папки пакета b». Нам надо ответить на вопрос «где лежит каждый пакет?».',
      },
      {
        title: 'Очередь запросов и порядок',
        text: 'Каждая зависимость — запрос «пакет `name` в диапазоне `range` нужен тому, кто лежит в папке `from`». Сначала в очередь идут прямые зависимости проекта, потом — зависимости зависимостей, и так вширь (обход «в ширину»). Поэтому то, что просил сам проект, получает лучшие места (корень) раньше, чем транзитивные зависимости.',
        code: `const queue = Object.keys(rootDeps).map((name) => ({ from: '', name, range: rootDeps[name] }));
while (queue.length > 0) {
  const { from, name, range } = queue.shift();
  // ...
}`,
      },
      {
        title: 'Выбрать версию',
        text: 'Из реестра берём версии пакета, оставляем подходящие под `range` (`satisfies` из прошлой задачи), сортируем `compareVersions` и берём последнюю — наивысшую.',
        code: `const matching = Object.keys(versions).filter((v) => satisfies(v, range));
const version = matching.sort(compareVersions).pop();`,
      },
      {
        title: 'Куда положить: три случая',
        text: 'Смотрим, что увидит просящий, если вызовет `require(name)`: `findNearest`. (1) Нашлась копия и подходит под диапазон — переиспользуем, ничего не кладём. (2) Нашлась, но не подходит — кладём свою вложенную копию в `node_modules` просящего. (3) Не нашлась — кладём в корень, чтобы другие пакеты могли её переиспользовать.',
      },
      {
        title: 'Продолжить вглубь',
        text: 'Только что положенный пакет приносит свои зависимости: кладём их в конец очереди с `from = путь`, куда его положили. Для переиспользованной копии этого не делаем — её зависимости уже разобраны. Так же обрываются циклы `p → q → p`.',
      },
    ],
    mistakes: [
      'Класть каждый пакет внутрь просящего («вложенно всегда»): работает, но один и тот же пакет окажется на диске десятки раз.',
      'Идти вглубь (рекурсия), а не вширь: тогда первая же транзитивная зависимость захватит корень раньше прямых зависимостей проекта.',
      'Искать копию только в корне: пакет, вложенный в родителя, не увидит свою же вложенную копию и положит вторую.',
      'Разбирать зависимости переиспользованного пакета заново: на циклах получите бесконечную очередь.',
    ],
  },
  hints: [
    'Сначала сделайте так, чтобы работал самый простой тест: один пакет без зависимостей.',
    'Не рекурсия, а очередь: `queue.shift()` берёт запрос из начала, `queue.push(...)` кладёт новые в конец.',
    '`findNearest(tree, from, name)` вернёт путь или `null`. От него зависят все три случая; затем `tree[path] = version`.',
  ],
});

export const checkPeersExercise = exercise({
  id: 'packages-check-peers',
  title: 'checkPeers: все ли peerDependencies на месте',
  level: 'M',
  starter: `
// checkPeers(registry, tree) — проверить peerDependencies у всех пакетов готового дерева.
//   tree — «путь → версия», как вернул install; registry — как в install, но у версии может быть ещё
//   peerDependencies: { имя: диапазон } и peerDependenciesMeta: { имя: { optional: true } }.
// Для каждого пакета в tree (в порядке путей, отсортированных обычным сравнением строк) и каждого его peer:
//   - найти peer так, как это видит сам пакет: findNearest(tree, путьПакета, имяPeer);
//   - не нашли и peer не optional → 'react-dom@18.2.0 requires peer react@^18.2.0, but it is not installed';
//   - не нашли, но peer optional → всё в порядке;
//   - нашли, версия не подходит под диапазон (даже у optional!) →
//       'react-dom@18.2.0 requires peer react@^18.2.0, but found react@17.0.2'.
// Вернуть массив строк-проблем; если проблем нет — пустой массив.
${FIND_NEAREST}${SEMVER_HELPERS}
function checkPeers(registry, tree) {
  return null;
}
`,
  solution: `
${FIND_NEAREST}${SEMVER_HELPERS}
function checkPeers(registry, tree) {
  const problems = [];
  for (const path of Object.keys(tree).sort()) {
    const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    const version = tree[path];
    const meta = registry[name][version];
    const peers = meta.peerDependencies || {};
    const optional = meta.peerDependenciesMeta || {};
    for (const peer of Object.keys(peers)) {
      const range = peers[peer];
      const where = findNearest(tree, path, peer);
      const head = name + '@' + version + ' requires peer ' + peer + '@' + range + ', but ';
      if (where === null) {
        if (!(optional[peer] && optional[peer].optional)) problems.push(head + 'it is not installed');
      } else if (!satisfies(tree[where], range)) {
        problems.push(head + 'found ' + peer + '@' + tree[where]);
      }
    }
  }
  return problems;
}
`,
  tests: `
const registry = {
  react: { '17.0.2': {}, '18.2.0': {} },
  'react-dom': { '17.0.2': { peerDependencies: { react: '17.0.2' } }, '18.2.0': { peerDependencies: { react: '^18.2.0' } } },
  lib: {
    '1.0.0': {
      peerDependencies: { react: '^17 || ^18', 'react-dom': '^18' },
      peerDependenciesMeta: { 'react-dom': { optional: true } },
    },
  },
  plain: { '1.0.0': {} },
};

it('всё на месте — пустой список', () => {
  const tree = { 'node_modules/react': '18.2.0', 'node_modules/react-dom': '18.2.0' };
  expect(checkPeers(registry, tree)).toEqual([]);
});

it('пакеты без peerDependencies проблем не создают', () => {
  expect(checkPeers(registry, { 'node_modules/plain': '1.0.0' })).toEqual([]);
});

it('peer установлен в неподходящей версии', () => {
  const tree = { 'node_modules/react': '17.0.2', 'node_modules/react-dom': '18.2.0' };
  expect(checkPeers(registry, tree)).toEqual([
    'react-dom@18.2.0 requires peer react@^18.2.0, but found react@17.0.2',
  ]);
});

it('peer не установлен вовсе', () => {
  expect(checkPeers(registry, { 'node_modules/react-dom': '18.2.0' })).toEqual([
    'react-dom@18.2.0 requires peer react@^18.2.0, but it is not installed',
  ]);
});

it('необязательный peer может отсутствовать, а диапазон с || понимается', () => {
  expect(checkPeers(registry, { 'node_modules/react': '17.0.2', 'node_modules/lib': '1.0.0' })).toEqual([]);
  expect(checkPeers(registry, { 'node_modules/react': '18.2.0', 'node_modules/lib': '1.0.0' })).toEqual([]);
});

it('необязательный peer, если он есть, обязан подходить по версии', () => {
  const tree = { 'node_modules/react': '17.0.2', 'node_modules/react-dom': '17.0.2', 'node_modules/lib': '1.0.0' };
  expect(checkPeers(registry, tree)).toEqual([
    'lib@1.0.0 requires peer react-dom@^18, but found react-dom@17.0.2',
  ]);
});

it('peer ищется от папки самого пакета: вложенная копия выигрывает у корневой', () => {
  const tree = {
    'node_modules/react': '17.0.2',
    'node_modules/a': '1.0.0',
    'node_modules/a/node_modules/react': '18.2.0',
    'node_modules/a/node_modules/react-dom': '18.2.0',
  };
  const reg = { ...registry, a: { '1.0.0': {} } };
  expect(checkPeers(reg, tree)).toEqual([]);
});

it('несколько проблем идут в порядке путей', () => {
  const tree = { 'node_modules/react-dom': '18.2.0', 'node_modules/lib': '1.0.0' };
  expect(checkPeers(registry, tree)).toEqual([
    'lib@1.0.0 requires peer react@^17 || ^18, but it is not installed',
    'react-dom@18.2.0 requires peer react@^18.2.0, but it is not installed',
  ]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем проверять peer-ы',
        text: '`peerDependencies` — это не «поставь мне это», а «я рассчитываю, что **у тебя** это уже есть, в такой версии». Типичный случай: `react-dom` требует ровно тот `react`, с которым вы собираете приложение. Нарушение не ломает установку, зато даёт рантайм-ошибки (два React в бандле, хуки не работают). Поэтому менеджер пакетов проверяет peer-ы и ругается — а мы сделаем эту проверку сами.',
      },
      {
        title: 'Кто что видит',
        text: 'Peer ищем не «где-нибудь в дереве», а так, как увидел бы сам пакет: от его папки вверх по `node_modules`. Для этого готов `findNearest(tree, путьПакета, имяPeer)`. Если рядом лежит вложенная копия `react`, пакет видит её, а не корневую.',
        code: `const where = findNearest(tree, path, peer); // путь копии или null`,
      },
      {
        title: 'Три исхода для каждого peer',
        text: 'Не нашли и peer обязателен — проблема «not installed». Не нашли, но он помечен `optional` — всё хорошо (так сделан `supports-color` у `debug`). Нашли — сверяем версию с диапазоном через `satisfies`; несовпадение — проблема «found», даже если peer необязателен: «хочешь — не ставь, но поставил — ставь правильный».',
      },
      {
        title: 'Имя и версия пакета',
        text: 'Из пути получаем имя (всё после последнего `node_modules/`), версию берём из `tree`, а описание с `peerDependencies` — из `registry[name][version]`. Порядок проблем — по отсортированным путям.',
      },
    ],
    mistakes: [
      'Искать peer только в корне: вложенная копия (`a/node_modules/react`) — частый случай, и именно она «видна» пакету.',
      'Считать отсутствующий optional-peer ошибкой — и наоборот, пропускать неподходящую версию optional-peer.',
      'Забыть `||` в диапазоне: peer `^17 || ^18` — обычная практика библиотек, которые поддерживают два мажора.',
    ],
  },
  hints: [
    'Сначала пройдите по `Object.keys(tree).sort()` и найдите имя, версию и метаданные пакета в `registry`.',
    'Для каждого ключа `peerDependencies` вызовите `findNearest(tree, path, peer)`; `null` — peer не найден.',
    'Формулировки сообщений — слово в слово из условия: тест сверяет строки целиком.',
  ],
});

export const caretZeroQuiz = quiz({
  id: 'packages-caret-zero-quiz',
  level: 'M',
  question: 'В package.json записано `"lib": "^0.2.3"`. Какие версии менеджер пакетов сочтёт подходящими?',
  options: [
    { text: '0.2.3', correct: true, explain: 'Нижняя граница включается.' },
    { text: '0.2.9', correct: true, explain: 'Для 0.x крышка фиксирует minor: допускаются только patch-обновления (< 0.3.0).' },
    { text: '0.3.0', explain: 'Нет. В 0.x каждый minor может ломать API, поэтому ^0.2.3 — это >=0.2.3 <0.3.0.' },
    { text: '1.0.0', explain: 'Нет, это другой major, а крышка major не пересекает никогда.' },
  ],
});

export const ciInstallQuiz = quiz({
  id: 'packages-ci-install-quiz',
  level: 'M',
  question: 'На CI в package.json лежит `"ms": "2.1.3"`, а в package-lock.json записано `ms@2.0.0`. Что сделает `npm ci`?',
  options: [
    { text: 'Упадёт с ошибкой: package.json и lock не в синхроне', correct: true, explain: '`npm ci` ничего не пересчитывает: ставит строго по lock-файлу и проверяет, что он согласован с package.json. Расхождение — ошибка, которую нужно исправить локально через `npm install`.' },
    { text: 'Поставит 2.1.3 и тихо обновит lock-файл', explain: 'Так делает `npm install`. У `npm ci` обратная задача: воспроизводимость, никаких тихих изменений.' },
    { text: 'Поставит 2.0.0 из lock-файла, игнорируя package.json', explain: 'Нет: `npm ci` сверяет их и откажется работать с несогласованной парой.' },
    { text: 'Спросит, какую версию ставить', explain: 'На CI нет человека, поэтому интерактивных вопросов нет.' },
  ],
});

export const peerHomeQuiz = quiz({
  id: 'packages-peer-home-quiz',
  level: 'M',
  question: 'Вы пишете библиотеку React-компонентов, она импортирует `react`. Где объявить `react` в её package.json?',
  options: [
    { text: 'В peerDependencies (диапазон версий), а для своих тестов — ещё и в devDependencies', correct: true, explain: 'Библиотека не должна приносить свой React: приложение должно получить ровно одну копию. peerDependencies говорит «React уже должен быть у вас», devDependencies нужен лишь для локальной разработки и тестов.' },
    { text: 'В dependencies', explain: 'Тогда у потребителя может оказаться две копии React (его и ваша), и хуки сломаются: «Invalid hook call».' },
    { text: 'Только в devDependencies', explain: 'devDependencies потребитель не получает вообще: менеджер пакетов ничего не предупредит, а в рантайме `react` не найдётся.' },
    { text: 'В optionalDependencies', explain: 'Это зависимости, которые можно не ставить, если не получилось (например, нативные бинарники). Для общих библиотек вроде React не подходит.' },
  ],
});

export const packageManagersLab = lab({
  id: 'packages-package-managers-lab',
  title: 'npm и pnpm вживую: lock, конфликт версий, npm ci, phantom-зависимость, exports',
  level: 'M',
  goal: 'увидеть руками то, что мы моделировали: как `npm install` раскладывает конфликт версий по `node_modules`, что записывает в `package-lock.json`, почему `npm ci` падает при расхождении, как работает phantom-зависимость (и почему pnpm её не допускает) и как поле `exports` закрывает чужие файлы.',
  requires: ['Node.js 20+', 'npm', 'доступ в интернет'],
  steps: [
    {
      title: 'Папка и package.json',
      text: 'Проект с двумя прямыми зависимостями. `debug` внутри сам зависит от `ms` версии `^2.1.3`, а мы просим `ms` отдельно, `^2.0.0`.',
      commands: `
mkdir pkg-lab
cd pkg-lab
`,
      file: {
        path: 'package.json',
        code: `{
  "name": "pkg-lab",
  "version": "1.0.0",
  "private": true,
  "dependencies": {
    "debug": "^4.3.0",
    "ms": "^2.0.0"
  }
}
`,
      },
      expected: 'терминал в папке `pkg-lab`, в ней лежит `package.json` (проверка: `pwd` и `ls`).',
    },
    {
      title: 'Первая установка',
      text: 'Просили две зависимости — `added 2 packages`. А `ms`, который нужен ещё и самому `debug`, ставится один раз и делится между ними. В `audited 3 packages` третьим считается сам проект.',
      commands: `
npm install
`,
      expected: 'строка `added 2 packages` и `found 0 vulnerabilities`; появились `node_modules` и `package-lock.json`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm install`:',
        rules: [{ re: 'added 2 packages', fail: 'Ожидается `added 2 packages`. Проверь, что в package.json ровно две зависимости и что ты в папке pkg-lab.' }],
        reject: [{ re: 'npm error|ERR!', fail: 'Установка упала — прочитай первую строку ошибки (чаще всего нет интернета или опечатка в package.json).' }],
        sample: `
added 2 packages, and audited 3 packages in 696ms

found 0 vulnerabilities
`,
      },
    },
    {
      title: 'Что записал lock',
      text: 'Откройте `package-lock.json` (или выведите список ключей `packages`). Каждый ключ — это путь в `node_modules`, значение — точная версия, адрес архива и `integrity`: хеш содержимого (SHA-512 в Base64), по которому менеджер проверяет, что скачал именно тот файл.',
      commands: `
grep -n '"node_modules/' package-lock.json
npm ls
`,
      expected: 'в lock два ключа (`node_modules/debug`, `node_modules/ms`); `npm ls` показывает дерево из двух пакетов, `ms` один — общий для `debug` и проекта.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: '"node_modules/debug"', fail: 'В lock нет ключа `node_modules/debug`. Выполнил ли ты `npm install` в этой папке?' },
          { re: '"node_modules/ms"', fail: 'В lock нет ключа `node_modules/ms`.' },
          { re: 'debug@4\\.\\d+\\.\\d+', fail: '`npm ls` должен показать `debug@4.x.y`.' },
          { re: 'ms@2\\.\\d+\\.\\d+', fail: '`npm ls` должен показать `ms@2.x.y`.' },
        ],
        sample: `
15:    "node_modules/debug": {
38:    "node_modules/ms": {
pkg-lab@1.0.0 /Users/me/pkg-lab
+-- debug@4.4.3
\`-- ms@2.1.3
`,
      },
    },
    {
      title: 'Конфликт версий',
      text: 'Теперь проект просит точную старую версию `ms@2.0.0`, а `debug` по-прежнему требует `^2.1.3`. Один пакет не может быть сразу в двух версиях в одной папке, значит, npm положит копию внутрь `debug`. Порядок, который мы реализовали в 🔧 `install`: прямые зависимости проекта получают корень.',
      commands: `
npm pkg set dependencies.ms=2.0.0
rm -rf node_modules package-lock.json
npm install
npm ls --all
`,
      expected: 'дерево, где `ms@2.0.0` лежит на верхнем уровне, а под `debug` — своя копия `ms@2.1.x`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm ls --all`:',
        rules: [
          { re: 'ms@2\\.0\\.0', fail: 'Корневой `ms` должен быть 2.0.0. Проверь команду `npm pkg set dependencies.ms=2.0.0`.' },
          { re: 'ms@2\\.1\\.\\d+', fail: 'Под `debug` должна быть вложенная копия `ms@2.1.x`.' },
        ],
        sample: `
pkg-lab@1.0.0 /Users/me/pkg-lab
+-- debug@4.4.3
| \`-- ms@2.1.3
\`-- ms@2.0.0
`,
      },
    },
    {
      title: 'npm ci и расхождение с lock',
      text: 'Меняем package.json, но lock-файл не пересчитываем — ровно то, что случается, когда кто-то правит зависимость руками и забывает закоммитить lock. `npm ci` (как на CI-сервере) такого не прощает.',
      commands: `
npm pkg set dependencies.ms=2.1.3
npm ci
`,
      expected: 'ошибка `npm ci can only install packages when your package.json and package-lock.json ... are in sync` и строка `Invalid: lock file\'s ms@2.0.0 does not satisfy ms@2.1.3`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm ci`:',
        rules: [
          { re: 'in sync', fail: 'Ожидается сообщение про «in sync». Выполнил ли ты `npm pkg set dependencies.ms=2.1.3`?' },
          { re: 'ms@2\\.0\\.0 does not satisfy ms@2\\.1\\.3', fail: 'В выводе должна быть строка `Invalid: lock file\'s ms@2.0.0 does not satisfy ms@2.1.3`.' },
        ],
        sample: `
npm error code EUSAGE
npm error
npm error \`npm ci\` can only install packages when your package.json and package-lock.json or npm-shrinkwrap.json are in sync. Please update your lock file with \`npm install\` before continuing.
npm error
npm error Invalid: lock file's ms@2.0.0 does not satisfy ms@2.1.3
`,
      },
      hints: ['Починить: `npm install` пересчитает lock под новый package.json, затем `npm ci` пройдёт.'],
    },
    {
      title: 'Phantom-зависимость в npm',
      text: 'Новый проект, где в зависимостях **только** `debug`. Про `ms` мы ничего не писали. Но npm поднял `ms` в корень `node_modules`, а Node ищет пакеты вверх по папкам — и `require(\'ms\')` из нашего кода работает. Это «призрачная» зависимость: она есть в `node_modules`, но нет в package.json, и в один день пропадёт, если `debug` перестанет её использовать.',
      commands: `
cd ..
mkdir phantom
cd phantom
npm init -y
npm install debug@4
node -e "console.log(require('ms')(1000))"
`,
      expected: 'последней строкой печатается `1s` — модуль `ms` нашёлся, хотя мы его не объявляли.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды (`node -e ...`):',
        rules: [{ re: '^1s$', fail: 'Ожидается `1s`. Если пишет `Cannot find module`, проверь, что `npm install debug@4` прошёл.' }],
        reject: [{ re: 'Cannot find module', fail: 'Модуль не нашёлся — для npm это неожиданно. Посмотри `ls node_modules`.' }],
        sample: `
1s
`,
      },
    },
    {
      title: 'Тот же проект на pnpm',
      text: 'pnpm не поднимает чужие зависимости в корень: в `node_modules` лежат только ваши прямые зависимости (как ссылки), остальное спрятано в `node_modules/.pnpm`. `npx -y pnpm@10` запускает pnpm, не ставя его глобально.',
      commands: `
rm -rf node_modules package-lock.json
npx -y pnpm@10 install
ls node_modules
node -e "console.log(require('ms')(1000))"
`,
      expected: '`ls node_modules` показывает только `debug` (служебная папка `.pnpm` скрыта точкой), а `node -e` падает с `Cannot find module \'ms\'`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды (`node -e ...`):',
        rules: [{ re: "Cannot find module 'ms'", fail: 'Ожидалась ошибка `Cannot find module \'ms\'`. Если напечатано `1s`, значит, node_modules остался от npm: выполни `rm -rf node_modules` и `npx -y pnpm@10 install` ещё раз.' }],
        sample: `
node:internal/modules/cjs/loader:1386
  throw err;
  ^

Error: Cannot find module 'ms'
Require stack:
- /Users/me/phantom/[eval]
  code: 'MODULE_NOT_FOUND',
  requireStack: [ '/Users/me/phantom/[eval]' ]
}
`,
      },
    },
    {
      title: 'Пакет с exports',
      text: 'Свой маленький пакет `my-lib` с двумя файлами. В `exports` объявлена только точка входа `.`, а `internal.js` — нет. Приложение ставит пакет по пути (`npm install ../my-lib`: npm создаст ссылку в `node_modules`).',
      commands: `
cd ..
mkdir my-lib app
cd my-lib
echo '{ "name": "my-lib", "version": "1.0.0", "exports": { ".": "./index.js" } }' > package.json
echo "module.exports = { hello: () => 'hi' }" > index.js
echo "module.exports = { secret: 42 }" > internal.js
cd ../app
echo '{ "name": "app", "version": "1.0.0", "private": true }' > package.json
npm install ../my-lib
node -e "console.log(require('my-lib').hello())"
node -e "console.log(require('my-lib/internal.js'))"
`,
      expected: 'первый `node -e` печатает `hi`, второй падает с кодом `ERR_PACKAGE_PATH_NOT_EXPORTED`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд `node -e ...`:',
        rules: [
          { re: '^hi$', fail: 'Первая команда должна напечатать `hi`.' },
          { re: 'ERR_PACKAGE_PATH_NOT_EXPORTED', fail: 'Вторая команда должна упасть с `ERR_PACKAGE_PATH_NOT_EXPORTED`. Проверь, что в package.json пакета `exports` объявлен.' },
        ],
        sample: `
hi
node:internal/modules/cjs/loader:...
Error [ERR_PACKAGE_PATH_NOT_EXPORTED]: Package subpath './internal.js' is not defined by "exports" in /Users/me/app/node_modules/my-lib/package.json
  code: 'ERR_PACKAGE_PATH_NOT_EXPORTED'
}
`,
      },
    },
    {
      title: 'Что это показало',
      text: 'Подумай, прежде чем отвечать: файл `internal.js` физически лежит в `node_modules/my-lib/`, а `require` его не нашёл.',
      check: {
        type: 'question',
        question: 'Почему `require(\'my-lib/internal.js\')` упал, хотя файл существует?',
        options: [
          { text: 'Когда в package.json есть `exports`, наружу доступно только перечисленное там; всё остальное закрыто', correct: true, explain: 'Это и есть смысл `exports`: автор пакета объявляет публичную поверхность и может свободно менять остальное, не ломая потребителей.' },
          { text: 'npm не скопировал `internal.js` при установке', explain: 'Скопировал (проверь `ls node_modules/my-lib/`), а прямой путь через `./node_modules/my-lib/internal.js` работает: ограничение действует только для импортов по имени пакета.' },
          { text: 'Файл должен называться `index.js`', explain: 'Имя не важно: важно, перечислен ли путь в `exports`.' },
        ],
      },
    },
  ],
  cleanup: `
cd ..
rm -rf pkg-lab phantom my-lib app
`,
});
