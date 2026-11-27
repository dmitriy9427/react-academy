# Модуль 35 — Motion для React (`content/35-motion/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «35». Папка —
`content/35-motion/` (slug `35-motion` в `src/data/curriculum.ts` — завести при первом уроке). Уроки начинаются с «О чём
урок и зачем» ([TEMPLATE.md](../TEMPLATE.md)).

План написан по прямой команде пользователя (2026-11-26: «напиши план на все 3 модуля 35/36/38»), вопреки правилу «34–43
до оффера не писать» — так же, как модуль 43. Уроки писать, только когда пользователь скажет начинать модуль.

Опора: модуль 33 (время → прогресс → easing → значение; FLIP в 33/04; пружины в 33/06; View Transitions в 33/05) и
модуль 34 (GSAP: таймлайн, ScrollTrigger, Flip, `useGSAP`). В 35 не повторять теорию оттуда, а ссылаться и показывать,
**как то же самое устроено в Motion** и чем отличается.

Статусы: ⬜ не начато · 🚧 в работе · ✅ готово и проверено (`npx vitest run content -t "35-motion"`).

## Как проверять задачи на настоящем Motion

`motion` (14.10.1) и `motion/react` уже подключены в среде `env: 'react'` (`LAZY_MODULES` в `src/engine/react-env.ts`;
рендер `motion.p` проверен в `react-env.test.ts`). В среде `js` (воркер) их нет.

Проверено запуском (2026-11-26, Node):
- `spring({ keyframes: [0, 100], stiffness, damping, mass })` — генератор, `next(ms)` → `{ done, value }`; работает и с
  `visualDuration` + `bounce`. Это чистая функция: задачи «своя пружина» сверять с ней на сетке времени.
- `transform(50, [0, 100], [0, 1])` → `0.5`; `transform([0, 100], ['#000', '#fff'])(50)` смешивает цвета
  (`rgba(180, 180, 180, 1)` — смешивание в линейном пространстве, не 128: связь с 38/07). Сверять задачи на
  `useTransform`.
- Из `motion` экспортируются `animate`, `animateMini`, `stagger`, `scroll`, `inView`, `hover`, `press`, `frame`,
  `MotionGlobalConfig`, `mix`, `interpolate`, `cubicBezier`, `wrap`, `clamp`, `progress`; из `motion/react` —
  `AnimatePresence`, `LayoutGroup`, `LazyMotion`, `m`, `domAnimation`, `domMax`, `MotionConfig`, `Reorder`,
  `useAnimate`, `useMotionValue`, `useTransform`, `useSpring`, `useVelocity`, `useScroll`, `useInView`,
  `useReducedMotion`, `useDragControls`, `useMotionValueEvent`, `useAnimationFrame`, `usePresence`, `useIsPresent`,
  `useMotionTemplate`, `useTime`.

**Проверено запуском в 35/01 (2026-11-26, Motion 14.10.1, happy-dom, `runReactTests`):**

- **Часы в тестах — `MotionGlobalConfig.useManualTiming = true` + `processFrame(ms)`** (оба экспортируются из `motion`).
  Время Motion стоит, пока тест не вызовет `processFrame` с отметкой времени в мс; анимация стартует в момент создания
  (рендер или `fireEvent`), значения сразу видны в `el.style` (`transform: "translateY(10px) scale(1.02)"`, `opacity`).
  В этом режиме **все** анимации идут в JS (WAAPI отключён), поэтому `opacity`/`transform` тоже читаются. Готовый
  помощник — константа `CLOCK` в `content/35-motion/01-motion-basics.ex.ts` (`withClock(async (tick) => …)`, `read(transform, 'scale')`,
  `processFrame` внутри `act`, время `NOW` монотонно между тестами, `finally` выключает ручной режим). `vi` в тестах задач нет.
- **Без ручных часов не тестировать:** happy-dom умеет `el.animate`, Motion отдаёт ему `opacity`/`transform`, значения в
  `style` не появляются, а прерывание даёт необработанный `AbortError` в выводе vitest.
- **Начальные значения — всегда в `initial`:** у happy-dom нет вычисленных стилей, без `initial` `opacity` стартует с 0.
- **Импорт настоящего Motion в тестах работает:** `import * as MOTION_REF from 'motion'` в строке тестов (сверка с
  `MOTION_REF.spring(...)`, `MOTION_REF.easeOut`). Имя `MOTION_REF` — чтобы не столкнуться с импортами ученика.
- `spring({ keyframes, ... }).next(ms)` → `{ done, value }`; после `done` значение ровно цель (пороги `restDelta`/`restSpeed`),
  поэтому сверять «пока не done».
- Работает в happy-dom с ручными часами: `motion.div` (`initial`/`animate`/`transition`, ключевые кадры), прерывание
  (новая цель стартует с текущего значения), `AnimatePresence` (элемент в DOM до конца `exit`, потом удалён — нужен
  `act` вокруг `processFrame`), `variants` со `staggerChildren`/`delayChildren` (числа совпали), `useMotionValue` +
  `useTransform` (1 рендер на клик), `useAnimate` с последовательностью и `at: '-0.5'`. **Не проверено:** `layout`,
  `layoutId`, `drag`, `useScroll` — проверить в 35/04, 35/05, 35/07 (ожидание — нули раскладки, как у GSAP Flip).
  `useScroll` и `drag` уже проверены — см. статусы 07 и 05.
- **`AnimatePresence` (проверено в 35/03):** удаление из DOM происходит после обещания анимации — в тестах
  `tick` асинхронный: `await act(async () => processFrame(t))` (константа `CLOCK` в `03-animate-presence.ex.ts`, кадры по
  50 мс). Уходящие удаляются **разом**, когда доиграл последний (`onExitComplete` — один раз); в `wait` вход нового
  стартует на кадре, где замечен конец выхода; `wait` со списком прячет остальных детей; вернувшийся ключ едет назад от
  текущего значения; все `motion`-потомки уходящего играют `exit` (удаление по самому длинному); вложенный
  `AnimatePresence` глушит уход родителя, `propagate` передаёт; `custom` обёртки доходит до уходящих; `popLayout` в
  happy-dom ничего не вынимает (размеры 0) — правило `position:absolute` вставляется `<style>`, а не в `style` элемента.
- Одинаковые ключевые кадры при повторном рендере анимацию **не** перезапускают (сравнение по значениям); `key` перезапускает.

**Значения по умолчанию (исходник `motion-dom/.../default-transitions.mjs` и `generators/spring.mjs`, сверено запуском):**

| Что | Переход |
|---|---|
| трансформации (`x`, `y`, `rotate`…) | spring `stiffness 500, damping 25, restSpeed 10` (перелёт 12 %) |
| `scale*` | spring `stiffness 550, damping 30` (к 0 — критическая, `damping 2√550`), перелёт 7 % |
| остальное (`opacity`, цвета) | tween 0.3 с, `ease [0.25, 0.1, 0.35, 1]` |
| ключевых кадров больше двух | tween 0.8 с |
| `type: 'spring'` без параметров | `stiffness 100, damping 10, mass 1` |
| `visualDuration` + `bounce` | `ω₀ = 2π / (1.2·visualDuration)`, `k = ω₀²`, `ζ = 1 − bounce`, `c = 2ζ√k` (для `bounce ≥ 0`) |
| **`visualDuration` без `bounce`** | **игнорируется** — физика 100/10/1 (ловушка, в уроке 01) |
| `duration` + `bounce` (без visual) | численный подбор (`findSpring`), пружина успокаивается за `duration` |
| inertia | `power 0.8, timeConstant 325, bounceStiffness 500, bounceDamping 10, restDelta 0.5` |

`type: false` или `duration: 0` — мгновенно. Есть `MotionGlobalConfig.skipAnimations` и `instantAnimations`.
WAAPI (исходник `waapi/supports/waapi.mjs`, `transforms/TransformAnimation.mjs`): ускоряются `opacity`, `clipPath`,
`filter`, `transform`; отдельные трансформации HTML-элемента группируются в одну WAAPI-анимацию `transform` (если есть
`linear()`); в JS — `onUpdate`, inertia, `repeatDelay`, `repeatType: 'mirror'`, `damping: 0`, `transformTemplate`, цвета
(кроме `oklch` и т. п.), значения со смесителем.

Правила песочниц из 34 («каждая кнопка даёт движение при любом числе нажатий», проверять 2–3 нажатия подряд и протяжку
мышью) действуют и здесь. Sonnet браузер не открывает: песочницы с жестами и layout просить проверить Opus.

## Уроки

Кто пишет: `[Opus]` — где нужна визуализация или первая сверка среды; остальное — Sonnet после 01.

### 01 motion-basics `[Opus]` — `motion.*`, `animate` и `transition` (J–M, ~60 мин) ✅ Opus
Зачем Motion рядом с CSS, WAAPI и GSAP (декларативно: «состояние → вид», как React). `motion.div` и `motion.create`,
`initial` / `animate` / `style`, ключевые кадры и `times`, `transition`: `tween` (easing из 33/01), `spring` (две записи
параметров: `stiffness/damping/mass` и `visualDuration/bounce` — как одна переводится в другую), `inertia`; по-свойственные
переходы, `delay`, `repeat`. Под капотом: motion value на каждое свойство, гибрид WAAPI и JS-цикла (что ускоряется
аппаратно, а что нет) — по документации.
Задачи: `pulseCard` (J, настоящий `motion.div`), `springAt` — своя пружина со сверкой с `spring()` (M),
`bounceToPhysics` — перевод `visualDuration/bounce` в `stiffness/damping` со сверкой (M), 🐞 `restartBug` (M:
анимация не повторяется, потому что `animate` не изменился — нужен `key` или ключевые кадры), 🔧 `createAnimate` —
мини-`animate` над объектом на своём цикле (S) + 2 квиза. Визуализация: сначала проверить, хватает ли пружины из 33/06;
если нет — `SpringParamsViz` (две записи параметров на одном графике, перетаскивание).
**Сделано (Opus, 2026-11-26):** `content/35-motion/01-motion-basics.{mdx,ex.ts}` — задачи `card` (J, вместо `pulseCard`:
появление tween + выделение своей пружиной), `bounceToPhysics`, `springAt` (три режима ζ), 🐞 `restartBug` (принимает и
решение через `useAnimate` — проверено), 🔧 `createAnimate` (`createLoop` в среде js: tween, пружина Эйлером 1 мс,
настройки свойства, прерывание со скоростью), квизы `defaultsQuiz`, `waapiQuiz`, песочница `transitionsDemo`.
Визуализация `MotionSpringViz` (`src/components/viz/anim/`, модель `motionSpring.ts` + тест со сверкой с `spring()`):
33/06 не хватило — там только физическая запись. Попутно исправлен 33/06: формула «Motion = SwiftUI» была неверной
(у Motion период `1.2·visualDuration`).

### 02 variants — Варианты и оркестровка (M, ~50 мин) ✅ Sonnet
`variants` по имени, распространение по дереву (детям не нужен свой `animate`), `staggerChildren`, `delayChildren`,
`when: "beforeChildren"`, `stagger()` с `from` (связь с 34/03), динамические варианты через `custom`.
Задачи: `menuVariants` (J), `orderOf` — модель «в каком порядке и с какой задержкой стартуют дети» со сверкой с
настоящим деревом (M), 🐞 `variantBug` (M: у ребёнка свой `initial`/`animate`, распространение оборвано), `staggerFrom`
(M, сверка с `stagger()`).
**Сделано (Sonnet, 2026-11-26):** `content/35-motion/02-variants.{mdx,ex.ts}` — задачи `menuVariants` (J), `childDelays`
(это `orderOf` из плана, M), `staggerFrom` (M, ещё `edges` и `ease`), 🐞 `variantBug` (две причины: свои метки у ребёнка и
`delay` в его варианте), добавлена 🔧 `variantSchedule` (S, сверка с настоящим деревом), квизы `cutQuiz`, `delayQuiz`,
песочница `variantsDemo`. Решения и заготовки прогнаны, мутации 35/35 (одна — после добавленной проверки `beforeChildren`
+ `delay`). **Проверено запуском (14.10.1):** объект в `animate`/`initial` у ребёнка распространение не обрывает (метка
родителя перебивает значения), строка — обрывает, только `initial="x"` — ребёнок застывает; связь родитель–ребёнок
решается при монтировании; самостоятельный ребёнок не занимает номер; переход родителя детям не достаётся,
`MotionConfig` — достаётся; переход варианта заменяет проп (`inherit: true` склеивает); `delay` ребёнка заменяет очередь и
не сдвигает внуков; `custom` не наследуется, новое значение перезапускает анимацию; поздно добавленные дети: с
`stagger()` — очередь между собой, с числами `staggerChildren` — все сразу; `when` — таблица в уроке. **Не сверено
запуском:** распространение `whileHover` / `whileTap` на детей (в happy-dom жест не сработал; в уроке — по исходнику
`animation-state.mjs`, `setActive`), второй и третий аргументы варианта-функции (исходник `resolve-variants.mjs`),
`grid` у `stagger()` посчитан только для 3 × 3 из центра. Визуализации нет — запрос Opus.
**Opus, 2026-11-27 — браузер и визуализация.** `scripts/playgrounds-35-02-in-chrome.mts` — 26 проверок в Chrome
мышью: `variantsDemo` (старты от `first` 0/0.15/…/0.6 с, `last` — с конца, `center` — 0.3/0.15/0/0.15/0.3; галочка
«свой animate» — второй пункт сразу открыт, номера не занимает, «Закрыть» его не трогает; после снятия галочки пункт
встаёт на своё место по DOM; **наведение на край карточки сдвигает стрелку на 12 px** — распространение `whileHover` на
детей теперь сверено запуском). Визуализация `VariantsViz` (`src/components/viz/anim/VariantsViz.tsx`, модель
`variants.ts`, сверка с настоящим Motion в `variants.test.ts` — 5 вариантов пункта B × 2 истории) стоит после абзаца
«Самостоятельный ребёнок…». Новое из опыта: метка посреди анимации — пункт **замирает** на время своей задержки и едет с
замершего значения за полную длительность; `inherit={false}` без своих меток — у элемента нет ни одного значения из
вариантов (виден с первого кадра).

### 03 animate-presence `[Opus]` — Выход из дерева: `AnimatePresence` (M, ~60 мин) ✅ Opus
Почему React не умеет анимировать удаление (элемента уже нет), как `AnimatePresence` держит его до конца `exit`;
`key` — главная ловушка; `mode`: `sync`, `wait`, `popLayout`; `initial={false}`; `usePresence` / `safeToRemove`,
`useIsPresent`, `onExitComplete`; вложенные `AnimatePresence`; условие снаружи, а не внутри.
Визуализация `PresenceViz` (`src/components/viz/anim/`): список и слайдер, где видно, какие элементы «уже удалены из
состояния, но ещё в DOM», для трёх `mode` по шкале времени (модель — чистая функция + тест со сверкой с настоящим
`AnimatePresence`, если п. 2 инфраструктуры это позволит).
Задачи: `toastList` (J), 🐞 `keyBug` (M: ключ — индекс, выходит не тот элемент), 🐞 `conditionInside` (M:
`AnimatePresence` внутри условия), `slideshow` с `mode="wait"` и направлением через `custom` (M), 🔧
`createPresence` — мини-`AnimatePresence`: хранить ушедших детей до колбэка (S).
**Сделано (Opus, 2026-11-26):** `content/35-motion/03-animate-presence.{mdx,ex.ts}` — задачи `toastList` (J), 🐞 `keyBug`,
🐞 `conditionInside` (+ `onExitComplete`, вложенный `exit`), `slideshow` (`wait` + `custom` на обёртке, тест «смена
направления»), 🔧 `createPresence` (своё `usePresence`, удаление разом, возврат, `wait`), квизы `modeQuiz`, `removalQuiz`,
песочница `presenceDemo` (sync/popLayout + `layout`). Мутации: 9, все пойманы (одна — после добавленной проверки
`onExitComplete`). Визуализация `PresenceViz` (`src/components/viz/anim/`): состояние | DOM | шкала фаз по ключам, список и
слайдер, три `mode`, замедление; модель `presence.ts` сверена с настоящим `AnimatePresence` в `presence.test.ts`
(5 сценариев × 3 режима, кадры по 50 мс). Протянуто мышью. Отличие от плана: разделы `usePresence` и вложенность — с
пометкой ⚒.

### 04 layout `[Opus]` — Layout-анимации и `layoutId` (M–S, ~65 мин) ✅ Opus
`layout` — это FLIP из 33/04, сделанный за тебя: замер до и после, обратный transform, проигрыш. Искажение детей и
скругления при `scale` и как Motion корректирует (`border-radius`, `box-shadow`, `layout` у детей), `layout="position"`
и `"size"`, `layoutId` — общий элемент (вкладки, карточка → модалка), `LayoutGroup`, `layoutDependency`,
`layoutScroll`/`layoutRoot`. Сравнение с GSAP Flip (34/08) и View Transitions (33/05).
Визуализация `LayoutViz`: два прямоугольника «до/после», шаги FLIP по кадрам с числами (`scaleX`, `translateX`),
переключатель «без коррекции детей / с коррекцией» — видно, как растягивается текст и скругление. Модель — чистая
функция + тест.
Задачи — модели на числах (раскладка в happy-dom нулевая): `layoutDelta` (M), `correctRadius` (M: какое скругление
ставить при текущем `scale`), `tabsUnderline` на настоящем `layoutId` в `Playground` + 🐞 `layoutIdBug` (M: два
элемента с одним `layoutId` одновременно).
**Сделано (Opus, 2026-11-26):** `content/35-motion/04-layout.{mdx,ex.ts}` — задачи `layoutDelta` (M, сверка с настоящим
`layout` на пяти кадрах), `correctRadius` (M, среда js: `seenRadius` + проценты от видимого размера), `tabsUnderline`
(M, настоящий `layoutId`), 🐞 `layoutIdBug` (две панели вкладок → `LayoutGroup id` / `useId`), квизы `flipQuiz`,
`positionQuiz`, `groupQuiz`, песочница `layoutDemo` (карточка → окно, «Перемешать», галочка `layout` у заголовка).
Визуализация `LayoutViz` (`src/components/viz/anim/`): шаги First / Last / Invert → Play, время, `layout` / `position` /
`size`, коррекция скругления и заголовка; модель `layout.ts` сверена в `layout.test.ts` (9 тестов). Протянуто мышью,
375 px без переполнения; песочница — мышью (открыть, закрыть, «Перемешать» дважды подряд).
**Отличие от плана:** задачи 1, 3, 4 — **на настоящем Motion**, а не на моделях: раскладку подменяет помощник `LAYOUT`
(`withLayout(rectOf, fn)` в `04-layout.ex.ts`). Motion меряет только `getBoundingClientRect`
(`projection/utils/measure.mjs`), поэтому подмены метода на время теста хватает; анимация стартует на первом кадре после
изменения. **Проверено запуском (14.10.1):** transform от центра (`translate` = разность центров, `scale` = видимый ÷
настоящий), origin `50% 50% 0`; по умолчанию tween 0.45 с `[0.4, 0, 0.1, 1]`; `position` — сдвиг угла без масштаба,
`size` — масштаб с углом на новом месте; ребёнок с `layout` получает обратный масштаб и сдвиг ÷ масштаб родителя; тень:
смещения ÷ масштаб оси, размытие ÷ средний масштаб; две панели с одним `layoutId` — чужая полоска `opacity: 0` и прилёт
из другой панели, `LayoutGroup id` лечит. **Не сверено запуском:** коррекция `border-radius` (happy-dom не принимает
`10% 20%` для угла — по исходнику `scale-border-radius.mjs`), `layoutDependency` (исходник `MeasureLayout`),
`layoutScroll` и `layoutRoot` (документация), `LayoutGroup` без `id` для соседей без рендера.

### 05 gestures — Жесты и перетаскивание (M, ~55 мин) ✅ Sonnet
`whileHover`, `whileTap`, `whileFocus`, `whileInView`, `whileDrag`; почему hover не срабатывает на касании; `drag`,
`dragConstraints` (объект и реф), `dragElastic`, `dragMomentum` и `dragTransition` (инерция — связь с 34/09),
`dragControls`, `dragListener={false}`, `pan`, `Reorder`; отдельные `hover()` и `press()` из `motion` без React.
Задачи: модели `elastic` (M, положение за границей), `momentumTarget` (M, куда докатится после отпускания), 🐞
`tapInLink` (M), `sortableList` на `Reorder` в `Playground` (J).

### 06 motion-values — Анимация без ре-рендеров (S, ~60 мин) ✅ Sonnet
Motion value — значение вне состояния React (подписка, а не рендер), `useMotionValue`, `useTransform` (диапазоны,
`clamp`, функция), `useSpring` (догонялка), `useVelocity`, `useMotionTemplate`, `useMotionValueEvent`, `useTime`,
`useAnimationFrame`; `useAnimate` — императивные последовательности (`animate([...])`, позиционные `at` — сравнение с
таймлайном 34/02).
Задачи: `cursorFollow` (J), 🐞 `stateBug` (M: позиция в `useState` — счётчик рендеров в тесте; исправить на motion
value), `mapRange` со сверкой с `transform` (M), `sequenceTimes` — модель расстановки `at` со сверкой с `useAnimate` (M),
🔧 `createMotionValue` — значение с подписчиками и `transform` (S).

### 07 scroll — Анимация по прокрутке (S, ~50 мин) ✅ Sonnet
`useScroll` (`scrollY`, `scrollYProgress`, `container`, `target`, `offset` — запись `["start end", "end start"]`),
связка с `useTransform` и `useSpring`, `whileInView` / `useInView` (`once`, `amount`, `margin`), отдельный `scroll()`,
аппаратное ускорение через ScrollTimeline (по документации), сравнение с ScrollTrigger (34/05) и CSS scroll-driven
(33/05).
Задачи: `parseOffset` — модель «offset → прогресс» со сверкой с ScrollTrigger-моделью из 34/05, где совпадает (M),
`progressBar` (J), 🐞 `parallaxRerender` (M: прогресс в состоянии).

### 08 production — Размер, доступность, выбор инструмента (S, ~50 мин) ✅ Sonnet
`LazyMotion` + `m` + `domAnimation`/`domMax` и сколько это экономит (замерить `vite build`, а не по памяти),
`MotionConfig` (`reducedMotion`, общий `transition`), `useReducedMotion`, SSR и `initial` (нет мигания), что анимировать
дёшево (связь с 33/02), `willChange`. Таблица «CSS / WAAPI / Motion / GSAP — когда что» с причинами. «На собеседовании»:
вопросы про exit-анимации, layout, ре-рендеры, размер бандла.
Задачи: 🐞 `strictLazy` (M: `motion.div` внутри `LazyMotion strict`), `reducedMotionCard` (M, подставной
`matchMedia`), квиз выбора инструмента на 6 сценариях.

### 09 🎯 recipes — Разборы (S, ~60 мин) ✅ Sonnet
Пять разборов, у каждого постановка, «из чего собрано», ловушки, задача или песочница (формат 34/12–14): подчёркивание
вкладок (`layoutId`), карточка → модалка (общий элемент + `AnimatePresence`), стопка уведомлений (`popLayout`),
шторка «смахни, чтобы закрыть» (`drag` + порог по скорости), переходы страниц в роутере (`AnimatePresence` + `key` по
адресу; почему уходящая страница показывает новый контент и как это лечат).

## Статус

- План ✅ (Opus, 2026-11-26). 01 ✅ (Opus, 2026-11-26, среда проверена — см. «Как проверять»). 03 ✅ (Opus, 2026-11-26,
  `PresenceViz`). 02 🟢 и 06 🟢 (Sonnet, 2026-11-26). 07 🟢 и 08 🟢 (Sonnet, 2026-11-26).
  05 🟢 (Sonnet, 2026-11-26). 04 ✅ (Opus, 2026-11-26, `LayoutViz`). 09 🟢 (Sonnet, 2026-11-27) — **модуль написан
  целиком**; проверен Opus 2026-11-27 — 02, 05–09 ✅.

**Браузер и визуализация 35/05 (2026-11-27, Opus):** `DragViz` (`src/components/viz/anim/DragViz.tsx`, модель
`drag.ts`, тест `drag.test.ts` — 9 сверок с исходником и настоящим `inertia`) вставлена после «Сравнения с GSAP» в
разделе «Бросок»: дорожка 0…400 с резинкой (палец и элемент), окно скорости 100 мс (точки по кадрам, `sample`/`last`),
график броска настоящим генератором `inertia` с настройками `drag` (τ 750, пружина 200/40, при `dragElastic 0` —
1e6/1e7), переключатели `dragElastic` 0/0.35/0.5/1, `dragMomentum`, привязка к 150, границы; кнопки «пример урока»
(633 px/с → граница на 750 мс, остановка 400 за 1133 мс) и «с паузой» (v = 0). Касания на 375 px — сценарий
`scripts/playgrounds-35-05-in-chrome.mts`, 12 проверок зелёные: `dragDemo` (`touch-action: none`, пауза гасит бросок,
бросок встаёт на границу, свайп по квадрату не прокручивает страницу, по тексту — прокручивает), `handleDemo` (у строки
`touch-action: auto`, у ручки `none`; свайп по тексту прокручивает без перестановки, ручка переставляет), `DragViz`
(`pan-y`: вбок тянет, вверх прокручивает). Сверено исходником и Chrome: Motion пишет точку пальца **каждый кадр**, пока
жест идёт (`frame.update(updatePoint, true)`), точку отпускания отдельно не добавляет — поэтому пауза мышью тоже даёт
скорость 0. **Найдено попутно:** блоки кода без языка (ASCII-схемы) рендерились голым `<pre>` без `overflow-x`, и на
телефоне страница урока раскладывалась в 794 px с уменьшенным масштабом — исправлено в `global.css`
(`.prose > pre:not(.shiki)` оформлен как блок shiki), касается всех уроков со схемами.

**Браузер 35/09 (2026-11-27, Opus):** задачи — 5/5 в Chrome (`scripts/react-tasks-in-chrome.mts`). Песочницы — 37 проверок настоящей мышью и касаниями CDP (375 px) в `scripts/playgrounds-35-09-in-chrome.mts`, все зелёные: `tabsDemo` (подсветка держится в зазоре и едет 18 кадров, с галочкой ошибки пропадает; Tab/Enter), `modalDemo` (окно растёт из карточки 90 → 320 px и улетает обратно; Escape, затемнение, кнопка; повторное открытие посреди выхода — одно окно; «без AnimatePresence» окно и затемнение гаснут в первом кадре, карточка прилетает), `toastDemo` (3 видимых + 2 ждут, пауза наведением, закрытие среднего — уходящее сразу `absolute`), `sheetDemo` мышью и пальцем (50 px медленно → остаться, 150 px → закрыть, 60 px резко 830–1450 px/с → закрыть, вверх не тянется, список прокручивается колесом и пальцем, тяга за список не двигает шторку), `pagesDemo` (с `<Outlet />` гаснет «Страница two», с `useOutlet()` — старая). Правок урока не понадобилось.

**Проверка модуля Opus (2026-11-27):** урок 09 — текст, задачи и разборы прочитаны, таблица скоростей шторки
(250, ≈417, 1000, +1250, ≈−833) пересчитана по окну 100 мс, порядок правил решения верный; ошибок нет. Модуль добавлен
в `WALKTHROUGH_REQUIRED` (разборы есть у всех задач), content/react 35 — 305 тестов. Уроки Sonnet 02, 05–09 — ✅.
Браузерные проверки песочниц (02, 05–09) и визуализации по запросам Sonnet — в очереди Opus, не блокируют.

**Проверка модуля Opus (2026-11-26, по просьбе пользователя):** уроки Sonnet 02, 05–08 — тесты решений и заготовок
проходят (content 35: 235 до 04), typecheck чистый. Сверено запуском: `useTransform` после `x.set(10)` → `get()` даёт
`10 0` (06, «Что напечатает обработчик?»); таблица `when` в 02 (дети 0.1/0.2/0.3, `beforeChildren` 0.6/0.7/0.8,
`afterChildren` — родитель с 1.3 с) совпала кадр в кадр; список «мгновенно при reducedMotion» в 08 совпадает с
`positionalKeys` в исходнике. Ошибок не найдено. Браузерные проверки из «Запросов от Sonnet» (жесты пальцем, песочницы
07/06/02) не делались — остаются в очереди.

### Статус 05 gestures (2026-11-26, Sonnet)

Готово: урок, задачи `sortableList` (J), `elasticTask` (M, это `elastic` из плана), `releaseTask` (M, это
`momentumTarget`: скорость и точка остановки), 🐞 `swipeCardBug` (M, это `tapInLink`), 🔧 `miniDrag` (S), 4 квиза,
песочницы `gesturesDemo`, `dragDemo`, `handleDemo`, «На собеседовании». Отличия от плана: задачи 1–4 на настоящем
Motion, добавлена 🔧. Мутации 41: 40 пойманы, 1 эквивалентный (проверка длины истории, дальше всё равно 0).
Визуализации нет (`Flow`, `CodeSteps`, `Sequence`) — запрос Opus; сделано — `DragViz` (Opus, 2026-11-27).

**Среда жестов в тестах** (помощники `withGestures`, `pointer`, `gesture` в `05-gestures.ex.ts`): в happy-dom нужны две
подставки — `globalThis.EventTarget` от happy-dom (иначе `hover()`/`press()`, а значит `whileHover`/`whileTap`, молча
ничего не вешают: тот же корень, что у `useInView` в 07) и `pageX`/`pageY` через `defineProperty` (иначе 0). Каждый
кадр — `processFrame` **до и после** `pointermove`, тогда скорость детерминирована. Часы начинать позже
`frameData.timestamp` (назад — анимации не идут). В `finally` слать `pointercancel` на `window`: тест, упавший посреди
жеста, оставляет «замок» перетаскивания и ломает следующие. `Reorder` с клавиатуры работает без раскладки.

Проверено запуском (14.10.1; задачи, `onTap`/`click` и всплытие — ещё в headless Chrome с настоящей мышью и dev-React):
наведение от `touch` не начинается; `onTap` после перетаскивания отменяется только у **ребёнка** перетаскиваемого, на
том же элементе — вызывается; `click` приходит всегда; Enter — `onTap`, пробел — нет; `stopPropagation` в
`onPointerDown` не мешает тащить родителя, в `onPointerDownCapture` — мешает; приоритет нажатия над наведением и
перетаскивания над нажатием; варианты расходятся по детям из `whileHover` (закрывает «не сверено» из 02 для
наведения); `touch-action` по оси, при `dragListener={false}` не ставится; резинка и ref-границы на числах; скорость по
записям старше 100 мс, цель `x + 0.8·v`, `modifyTarget` до границ; `onDrag` каждый кадр; 1 рендер за жест;
`tap.count` / `tap.hold`; `Reorder` с клавиатуры, копия в `value` и `key={index}` ломают; `hover()`/`press()`.

**Не сверено запуском:** порог 10 px у `dragDirectionLock`, подавление наведения во время перетаскивания, особый случай
скорости «подержал и метнул», картинка-«призрак», ссылка начинает перетаскивание (исходник); `tap.repeat`,
`snapToCursor`, `distanceThreshold`, `stop`/`cancel`, автопрокрутка `Reorder`, `transformPagePoint` (документация и
исходник); поведение на настоящем сенсорном экране.

### Статус 06 motion-values (2026-11-26, Sonnet)

**Проверка Opus в браузере (2026-11-27).** Мышью в Chrome (1280 px): `scripts/playgrounds-35-06-in-chrome.mts`, 35/35.
`followDemo`: 30 движений — слева 32 рендера, справа 1, точки и подписи `x = …` точно под курсором. `springDemo`: точка
под курсором сразу, карточка отстаёт и догоняет за 1.5 с; вправо наклон +25°, тень −30px, влево наоборот (упор диапазона);
ползунки кликами по дорожке действуют сразу, без перемонтирования (`useFollow` пересоздаёт пружину по
`JSON.stringify(options)`): 800/2 проскакивает курсор на 261px, 20/80 за 0.4 с проходит меньше трети без проскока.
`sequenceDemo`: старты пунктов 0.3 / 0.45 / 0.6 с (`'<0.3'` = начало предыдущего + 0.3), кнопки — 1.4 с; три запуска →
3000, повторный запуск начинает сцену заново; пауза замораживает сцену, «Дальше» продолжает с места. **Находка, добавлена
в урок:** пауза не трогает бонусы (отдельный `animate`); motion value в записи сцены (`[count, 1000, { at: 0 }]`) пауза
останавливает — проверено. CodeSteps «Что происходит после x.set» и Sequence «Три события мыши» сверены с настоящим
Motion: слушатель синхронно, повтор числа молчит, `translateX(100px)` — в кадре; три `set` → формула 1 раз, `opacity`
0.3. **Визуализация позиций `at` (Opus, 2026-11-27):** `AtViz` (`src/components/viz/anim/AtViz.tsx`, модель `at.ts`)
вместо ASCII-схемы: сцена a 0–3, b `at: 1`, метка `mid` 1.2, c 1 с; две шкалы Motion и GSAP; три режима — «Привычная
запись» (`'-0.5'` 1.5 / `'-=0.5'` 2.5; `'+0.5'` 2.5 / `'+=0.5'` 3.5; без `at` 2 / без позиции 3), «Одна мысль — одно
место» (`'<'`, `'<0.5'`, `'>-0.5'`, `'mid+=0.5'`…) и «Одна строка» (`'-0.5'` в GSAP — абсолютное −0.5, сдвиг a и b; NaN
от `'-=0.5'`; `'<50%'` → 51 с; опечатка `'mdi'` 2 / 3; `'mid+0.5'` 1.7 / 3). `at.test.ts` сверяет все 16 вариантов с
настоящим `createAnimationsFromSequence` (Motion 14.10.1, функция не экспортируется — импорт по пути в
`node_modules`) и `gsap.timeline` 3.15.1. Мышью в браузере, 375 px без горизонтальной прокрутки.

Готово: урок, задачи `cursorFollow` (J), 🐞 `stateBug` (ползунок громкости), `mapRange` (сверка с `transform`),
`sequenceTimes` (сверка с `animate`), 🔧 `createMotionValue` (`createRuntime`: значение, скорость, производные раз в
кадр), 4 квиза, песочницы `followDemo`, `springDemo`, `sequenceDemo`. Мутации 25/25 (первый прогон — 1 пробел данных:
`floor` вместо `round`). Отличия от плана: квизов 4 вместо 0; `useSpring` показан и на `SpringViz` из 33/06; новой
визуализации нет.

Проверено запуском (Motion 14.10.1):
- `x.set` меняет значение и зовёт подписчиков синхронно; производное (`useTransform`) — только в кадре.
- `set` во время `animate` анимацию не останавливает, `jump` останавливает (`animationCancel`).
- `useTransform(() => …)` собирает источники при рендере: ветка, не выбранная при рендере, не отслеживается.
- `useMotionValue(prop)` и `useSpring(число)` смену аргумента не замечают.
- Последовательности: `'+0.5'`/`'-0.5'` — от конца **предыдущего** отрезка; `'<'` — от его начала без `delay`;
  `'+=0.5'`/`'-=0.5'` дают длительность `NaN`; `'<50%'` — «+50 с»; `'>'` и незнакомая метка — как без `at`.
- `controls.time = t` на паузе применяется только в следующем кадре (в тестах — ручные часы и `processFrame`).
- В ручном режиме колбэк `useAnimationFrame` может вызваться дважды с одной отметкой (работает и настоящий rAF) —
  число вызовов в тестах не проверять.

### Статус 07 scroll (2026-11-26, Sonnet)

**Проверка Opus в браузере (2026-11-27).** Четыре песочницы колесом мыши (1280 px) и пальцем (касания CDP, 375 px):
`scripts/playgrounds-35-07-in-chrome.mts`, 49/49. Полоса = `scrollTop / max`, подпись, параллакс 0.5, пружина догоняет;
`targetDemo` по формулам (`start end → end start`: (st − 120) / 440; по умолчанию 1 → 0 по (420 − st) / 160), смена
записи сбрасывает прокрутку; `revealDemo`: `once`, без `once` гаснут, `amount` 1 (стрелками) — карточка, видная на 58%,
ждёт; `horizontalDemo`: x = −(st − 120), прилипание, −900 после секции; страница не прокручивается, ширина ≤ 375.
Находка, добавлена в урок (абзац «Прыжок проскакивает карточки»): прыжок `scrollTop` на 2000px за кадр — карточки
посередине не проявляются.

**`OffsetViz` (Opus, 2026-11-27)** — вместо `ScrollTriggerViz` в разделе «target и offset»: окно 400, цель 200 на 1000,
содержимое 2000; пять готовых пар (въезд → выезд, по умолчанию, до середины, три точки, наоборот) и выбор записи для
каждой точки из восьми, «+ средняя точка»; карта страницы (тянуть мышью), окно с пунктиром точки окна и меткой точки
цели одного цвета, разбор «1000 + точка цели − точка окна», ломаная `scrollYProgress` от прокрутки с точкой «сейчас».
Для записи по умолчанию — обратный ход 800 → 1000 (1 → 0) и пояснение. Модель `src/components/viz/anim/offset.ts` —
копия `resolveEdge`/`resolveOffset`/`offsetsToProgress` Motion 14.10.1, сверена с настоящим `scroll()` в
`offset.test.ts` (69 записей × 16 положений, включая совпадающие точки). В браузере мышью (896 px → 0.52 по
умолчанию; «три точки» → 800 = 0.5), 375 px без выхода за край, консоль чистая.

Готово: урок, задачи `readingProgress` (J, это `progressBar` из плана), `scrollProgress` (M, это `parseOffset`: точка,
пиксели, прогресс; сверка с настоящим `scroll()`), 🐞 `parallaxBug` (M), `hideHeader` (M), 🔧 `createScrollTracker` (S),
4 квиза, песочницы `progressDemo`, `targetDemo`, `revealDemo`, `horizontalDemo`. Отличия от плана: задачи не модели, а на
настоящем Motion; добавлены `hideHeader`, 🔧 и «На собеседовании»; вместо новой визуализации — `ScrollTriggerViz` из 34/05.
Мутации 38/40 (эквивалентные: прозрачность без обрезки — браузер обрежет сам; копия набора подписчиков в кадре).

**Среда (для следующих задач с прокруткой).** `useScroll` и `scroll()` в happy-dom **работают**, если задать элементам
`scrollTop`/`clientHeight`/`scrollHeight` (и цели `offsetTop`/`offsetParent`) через `Object.defineProperty`, бросить
событие `scroll` и тикать ручные часы — помощник `SCROLL` в `07-scroll.ex.ts`. `useInView`/`inView` в тестах не работают
(`element instanceof EventTarget` ложно в happy-dom), `whileInView` работает с подставным `IntersectionObserver`.
Прозрачность от `scrollYProgress` в настоящем браузере ведёт `ScrollTimeline` — в тестах читать `x`/`y`/`scale`.

Проверено запуском (Motion 14.10.1, happy-dom и Chrome): путь 0 → прогресс 1; цель ниже окна без `offset` — от 1 к 0; три
точки — 0 / 0.5 / 1; реф, пустой при монтировании, — значения остаются 0; предупреждение о `position: static`;
`trackContentSize`; `useSpring` при загрузке набегает от 0, `skipInitialAnimation` — сразу; `scroll(animation)` —
время = длительность × прогресс; ускорение `opacity` (напрямую и через диапазоны) — да, функция и `scaleX` — нет; числа
таблицы IntersectionObserver; `root` у `whileInView` пуст при одновременном монтировании (наблюдатель создаётся с
окном страницы), после второго рендера — подхватывается. Все четыре песочницы прогнаны в Chrome программной прокруткой.

**Не сверено запуском:** `vh`/`vw` в `offset` и условия ускорения при `target` (исходник); влияние `transform` на
IntersectionObserver и мигание (спецификация); `useInView` на сервере (исходник: стартовое `false`). Мышью и глазами
песочницы не смотрели — запрос Opus.

### Статус 08 production (2026-11-26, Sonnet)

Готово: урок, задачи `appMotion` (J), `splitPolicy` (M, сверка с настоящим Motion), `reducedDrawer` (M, это
`reducedMotionCard` из плана), 🐞 `strictLazyBug` (M, это `strictLazy`), 🔧 `miniLazy` (S), 4 квиза (в том числе выбор
инструмента на 6 сценариях), песочницы `reducedDemo`, `lazyDemo`, «На собеседовании» (бандл, reduced motion, дёрганая
анимация, до гидрации). Отличия от плана: добавлены J-задача, 🔧 и раздел про серверный рендер. Мутации: 31, все пойманы.
Визуализации нет (`Sequence`, `RenderPipeline`). Браузер не открывался — запрос Opus.

**Замер (Vite 8.3.5, Motion 14.10.1, прибавка gzip к React-приложению в 67,7 КБ):** `useReducedMotion` 0,4; `useAnimate`
mini 3,0; `m` без набора 4,8; `useAnimate` 25,6; GSAP 26,9; `m` + `domAnimation` 30,6; `motion` 44,9; `m` + `domMax`
45,0; `m` + `motion` вместе 45,1; ленивый `domAnimation` 14,3 на старте + 18,8 чанком, `domMax` 14,4 + 33,1 (Rolldown
оставляет общий код в основном файле; документация обещает «чуть больше 5 КБ» для Rollup).

Проверено запуском (happy-dom, Node):
- `m` без `LazyMotion` и до прихода набора стоит в `initial`; отклонённый или вечный загрузчик — навсегда; `exit` без
  набора не играет (удаление сразу); загрузчик вызывается один раз; `motion.div` внутри нестрогого `LazyMotion` работает,
  в `strict` бросает (только в dev).
- `reducedMotion` по умолчанию `never`; при `user`/`always` мгновенны `positionalKeys` (трансформации, `width`, `height`,
  `top`, `left`, `right`, `bottom`), играют `opacity`, цвета, `filter`, `margin`, `maxHeight`, строка `transform`,
  CSS-переменные; motion value в `style` и `animate` из `motion` не затронуты, `useAnimate` — следует `MotionConfig`;
  смена пропа на смонтированном элементе не действует.
- Системную настройку Motion спрашивает один раз запросом `(prefers-reduced-motion)`; в тестах сбрасывать
  `hasReducedMotionListener.current` и `prefersReducedMotion.current` (экспортируются из `motion`) — помощник
  `withSystemMotion` в `08-production.ex.ts`.
- `useReducedMotion` не перерисовывает при смене настройки (вопреки документации) и не читает `MotionConfig`;
  `useReducedMotionConfig` читает.
- Собственный `transition` элемента заменяет переход `MotionConfig`; `skipAnimations` — сразу в цель; `willChange` Motion
  сам не ставит, `useWillChange`: `auto` → `transform`.
- SSR (`renderToString`): в разметке стили из `initial`; `initial={false}` — конечные; `useReducedMotion` → `null`.

**Проверено в Chrome (2026-11-27, Opus), `scripts/playgrounds-35-08-in-chrome.mts`, 22/22:** пять задач через
`runReactTests` на `/preview.html` зелёные (`react-tasks-in-chrome.mts`); `reducedDemo` настоящей мышью — `never` всё
плавно, `always` сдвиг/поворот/масштаб/ширина сразу в цели, прозрачность и цвет плавно; без `key` выбор `always` не
действует (элемент уже смонтирован); `user` + системная `prefers-reduced-motion: reduce` (эмуляция Chrome) — как
`always`. `lazyDemo`: 1,5 с и 3 с — карточка с `initial` невидима до прихода набора, «не загрузится» — навсегда, с
`initial={false}` видна сразу, «сразу» — проявляется за 0,15 с; ошибок `strict` нет. С `domAnimation` `drag` не
тянется и `layout` прыгает сразу, с `domMax` — тянется на 120 px и анимирует ширину; при `reducedMotion="always"`
layout-анимация тоже мгновенна. Урок не правился — расхождений нет.

### Статус 09 recipes (2026-11-27, Sonnet)

Готово: урок из пяти разборов (вкладки, карточка → окно, уведомления, шторка, переходы страниц), задачи `hoverTabs` (M),
`cardModal` (M), 🐞 `toastBug` (M: таймер + `ref` для `popLayout`), 🔧 `toastQueue` (S, среда js), `swipeSheet` (M),
🐞 `pageBug` (S), 3 квиза, 5 песочниц, «На собеседовании». Визуализации — готовые: `LayoutViz`, `PresenceViz`,
`MotionSpringViz`, плюс `Flow`, `Sequence`, `CodeSteps`; новых запросов нет. Отличия от плана: у каждого разбора и задача,
и песочница; добавлена 🔧. Мутации 50: 49 пойманы, 1 эквивалентный (`fill` до вычитания в `tick`). Песочницы прогнаны
щелчками в happy-dom без ошибок React; браузер не открывался.

Проверено запуском (Motion 14.10.1, React Router 8.5.1, happy-dom):
- Элемент с `layoutId`, удалённый одним обновлением и добавленный позже, появляется без анимации.
- Общий элемент без `AnimatePresence` всё равно прилетает из места удалённого; с ней окно живёт ~0,45 с, прозрачность
  перетекает; «ведомая» карточка получает `opacity: 0`; после layout-анимации в `style.transform` остаётся `none`.
- `exit={{ pointerEvents: 'none' }}` ставится в начале выхода; без `pointerEvents: 'auto'` в `animate` при повторном
  открытии Motion пишет `0`.
- `popLayout`: свой компонент без `ref` с корнем `motion.li` вынимается целиком (запасной путь `popNode`); `<li>` без
  `ref` с `motion.div` внутри — абсолютным становится только `div`.
- `onDragEnd`: `offset` — путь пальца (не элемента при `dragElastic` 0.5); путь 100, 200, 150, 100 за 80 мс даёт
  скорость +1250.
- Переходы: `<Outlet />` в уходящей обёртке показывает новую страницу; `useOutlet()` — старые `useParams`, новый
  `useLocation`; `<Routes location>` — всё старое; в data-режиме `useLoaderData` на уходящей — новые данные, при смене
  маршрута `undefined`; `useState(useOutlet())` ломает переключение вложенных вкладок.

**Среда.** Тесты клавиатурного ухода фокуса: `focus()` внутри `act` склеивает blur и focus в одно обновление — для
проверки «подсветка не пропадает» нужен отдельный `fireEvent.focusOut` с `relatedTarget`. `popLayout` в happy-dom
работает, если у вынимаемого узла заданы `width`/`height` в `style` (и у `motion`-элемента есть начальная `opacity`).

**Не сверено запуском:** поведение песочниц в настоящем браузере; то, что браузер пропускает запись `pointer-events: 0`
(правило CSSOM); `<dialog>.showModal()` и `inert`, live region и `role="status"`, прокрутка при смене страницы,
библиотеки Sonner, Vaul, Radix, React Aria; пометка `viewTransition` как устаревшей — по типам пакета, сам
`<ViewTransition>` не запускался.
