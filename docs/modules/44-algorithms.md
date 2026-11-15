# Модуль 44 — алгоритмы и структуры данных, прикладные (`content/44-algorithms/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «44». Чистый JS (среда `js`),
новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Задачи с `walkthrough`. Уроки начинаются с «О чём урок и зачем»
([../TEMPLATE.md](../TEMPLATE.md)). Тесты сложности — по **счётчику операций** (Proxy на чтение, счётчик вызовов), а не по
времени: время нестабильно.

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "44-algorithms"`).

Отличие от CURRICULUM: «100+ задач» не делаем в одном модуле — набор задач по паттернам растёт отдельным уроком
(05, отложен до по команде пользователя).

## 01-big-o-structures — Big-O, массивы, хэш-таблицы, стек и очередь (M, ~50 мин)

Зачем: список из 5000 элементов тормозит из-за `includes` в `filter`. Что считаем (операции, а не секунды), классы
O(1)…O(n²), амортизация, константы. Массив vs Map/Set; стек (undo, история), очередь (задачи, сообщения), кольцевой буфер.

| Задача | Тип | Что проверяет |
|---|---|---|
| `bigOQuiz` | quiz, M | `filter` + `includes` — O(n·m); Set → O(n+m) |
| `twoSum` | js, J | Map вместо двойного цикла; тест по числу чтений массива |
| `minStack` | js, S, 🔧 | стек с `min()` за O(1) |
| `ringBuffer` | js, M | кольцевой буфер фиксированной ёмкости без `shift` |

## 02-trees-graphs — деревья и графы (S, ~60 мин)

Зачем: DOM, дерево компонентов, зависимости пакетов. Обход DFS/BFS, trie для автокомплита, граф зависимостей,
топологическая сортировка, поиск кратчайшего пути, diff деревьев (как React сравнивает элементы по позиции).

| Задача | Тип | Что проверяет |
|---|---|---|
| `walkTree` | js, J | обход дерева {tag, children}: preorder и по уровням |
| `trie` | js, S, 🔧 | insert/has/suggest(prefix, limit) |
| `topoSort` | js, S, 🔧 | порядок сборки пакетов, цикл → ошибка |
| `diffTree` | js, M | список различий по путям (замена тега, текста, добавление/удаление) |
| `traversalQuiz` | quiz, M | когда DFS, когда BFS |

## 03-heap-lru — куча, приоритетная очередь, LRU (S, ~60 мин)

Зачем: очередь запросов с приоритетами, ограниченный кэш. Куча в массиве, push/pop, стабильность через `seq`, LRU на `Map`.

| Задача | Тип | Что проверяет |
|---|---|---|
| `heapQuiz`, `lruQuiz` | quiz, M | выбор структуры; почему `Map` для LRU |
| `isMinHeap` | js, J | индексы родителя/детей, свойство кучи |
| `minHeap` | js, S, 🔧 | push/pop/peek с компаратором; число сравнений ≤ n·log n |
| `lruCache` | js, M, 🔧 | get/set/has/size, onEvict, ёмкость 0, falsy-значения |
| `scheduler` | js, S | приоритет + FIFO для равных (seq) |

## 04-search-patterns — бинарный поиск, two pointers, sliding window (S, ~60 мин)

Зачем: поиск в 200 000 отсортированных городов, самое плотное окно кликов. Инвариант как способ доказывать алгоритм.

| Задача | Тип | Что проверяет |
|---|---|---|
| `patternsQuiz` | quiz, M | какой приём к какой задаче (мультивыбор) |
| `lowerBound` | js, M | lower/upperBound с дубликатами; ≤ 25 чтений на 10^6 элементов |
| `twoPointers` | js, M | pairWithSum на отсортированном, палиндром без копии строки |
| `longestUnique` | js, S, 🔧 | окно + Map последних индексов, сверка с перебором |
| `maxSubarray` | js, S | Кадане с границами, все отрицательные |

## Статус
- 01 ✅ (4 задачи + квиз: bigOQuiz, twoSum, minStack, ringBuffer; groupBy не делали)
- 02 ✅ (4 задачи + квиз: walkTree, trie, topoSort, diffTree, traversalQuiz; shortestPath из плана не делали — BFS разобран в walkTree и квизе)
- 03 ✅ (5 задач + 2 квиза: isMinHeap, minHeap, lruCache, scheduler)
- 04 ✅ (4 задачи + квиз: lowerBound, twoPointers, longestUnique, maxSubarray; в дополнение к плану)
- Коммит модуля ✅

## Этап 5 — задачи для лайвкодинга (план Opus, 2026-11-08)

Новые уроки после модуля 21. Общие требования — [00-web.md](00-web.md), «Что требуется от переделки». Формат
задач — как на собеседовании: условие, ограничения, примеры; в `walkthrough` — как рассуждать вслух (уточнить
вход, наивное решение и его O, улучшение, граничные случаи). 6–8 задач на урок, уровни easy/medium.

- **05-recursion-backtracking** ⬜: рекурсия и стек вызовов, мемоизация, перебор с возвратом. Задачи:
  `flattenDeep`, `permutations`, `subsets`, `generateParentheses`, `climbStairs` (мемо), `nestedSum`.
- **06-dp-basics** ⬜: динамическое программирование на таблице чисел (заполнить таблицу целиком). Задачи:
  `coinChange`, `longestCommonSubsequence`, `houseRobber`, `editDistance` (S), `maxProfit`.
- **07-strings-arrays** ✅ (Opus проверил 2026-11-11: тесты, введение глазами джуна; Sonnet 2026-11-11; 5 задач + квиз: isAnagram/groupAnagrams, validBrackets, mergeIntervals, rotateMatrix, productExceptSelf; compressString и isPalindrome вынесены в ⚒-callout; всё проверено запуском, мутации 36/37, не сверено: нет): частые задачи строк и массивов. Задачи: `isAnagram`, `groupAnagrams`, `validBrackets`,
  `mergeIntervals`, `rotateMatrix`, `productExceptSelf`, `compressString`, `isPalindrome`.
- **08-frontend-algorithms** ✅ (Opus проверил 2026-11-11: diffObjects — заготовка, тесты, разбор; Sonnet 2026-11-11; 5 задач + квиз: chunkArray/paginate, flattenObject/unflatten, listToTree/treeToList, findPathInTree, diffObjects 🔧S, квиз по listToTree; `highlightMatches` — в ⚒-callout; рекурсия объяснена в уроке заново; всё проверено запуском, мутации 45/46 → выживший закрыт тестом, не сверено: нет): задачи, которые дают фронтендерам. Задачи: `diffObjects`, `flattenObject` /
  `unflatten`, `treeToList` / `listToTree` (по `parentId`), `findPathInTree`, `highlightMatches` (поиск подстрок для
  автокомплита), `paginate`, `chunkArray`.
Вопросы в каждом уроке: «оцени сложность», «можно ли быстрее», «что если вход огромный».
