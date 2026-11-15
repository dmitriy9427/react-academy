# Модуль 14 — SSR, RSC, Next.js (`content/14-ssr/`)

Документ для передачи между сессиями: что задумано в каждом уроке, какие задачи, статус. Общие правила — в
[../PROGRESS.md](../PROGRESS.md). Каждая задача — с `walkthrough` (обязателен для 09–16).

Визуализации: `src/components/viz/ssr/` (RenderModes ✅, FlightPayload ✅, NextCacheLayers ✅), стили
`src/styles/viz-ssr.css` (подключён в `src/main.tsx`). Плюс общие CodeSteps, Flow.

Статусы: ⬜ не начато · 🟡 в работе · ✅ готово и проверено (`npx vitest run content -t "14-ssr"`).

## 01-modes-hydration — режимы рендеринга и гидрация (S, ~60 мин) ✅

CSR/SSR/SSG/ISR/стриминг на одной ленте (RenderModes: 4 дорожки, TTFB/FCP/LCP/TTI, «мёртвая зона», превью страницы
по времени); renderToString и `<!-- -->` между текстами; hydrateRoot (Flow); что React делает при расхождении
(структура/текст → клиентский рендер до Suspense-границы, атрибуты не исправляет); причины и способы лечения;
стриминг (CodeSteps: `<!--$?-->`, `template#B:0`, `$RC`) и selective hydration.

| Задача | Тип | Что проверяет |
|---|---|---|
| `renderToString` | js, S | экранирование, `<!-- -->`, атрибуты, style, void-элементы, dangerouslySetInnerHTML |
| `findMismatch` | js, S | обход vnode/DOM в глубину: type/text/attr/missing/extra, suppressHydrationWarning |
| `mismatchQuiz` | quiz, M | Date, typeof window, useId, localStorage в эффекте |
| `fixQuiz` | quiz, S | тема: cookie vs suppressHydrationWarning vs эффект |
| `streamingQuiz` | quiz, S | selective hydration |

Отличия от плана: задачи взяты из черновика без изменений (все тесты прошли), дописаны MDX и RenderModes.

## 02-rsc-flight — Server Components и Flight (S, ~60 мин) ✅

Таблица Server vs Client Component; `'use client'` как граница в графе импортов (Flow: обход дерева сервером);
сериализуемые пропсы и Server Actions; композиция через children; FlightPayload — 4 строки потока (I-модуль,
`$Sreact.suspense`, корень с `$L1`/`$2`/`$L3`/`$$129`, дописанная строка 3), шаги ◀▶ и «Проиграть поток», клик по
строке подсвечивает узлы дерева, Suspense показывает fallback до прихода `$L3`; таблица префиксов; Callout про
навигацию через `?_rsc` и про RSC + SSR (`self.__next_f.push`).

| Задача | Тип | Что проверяет |
|---|---|---|
| `findUnserializable` | js, S | функции/Server Action, локальные символы, классы, Date/Map/Set/Promise, JSX host-элементы, пути, циклы |
| `parseFlight` | js, S, 🔧 | строки ID:данные (hex), I/E, элементы `["$",…]`, `$$ $undefined $S $D $L $@ $<id>`, pending, кэш строк |
| `hooksQuiz` | quiz, M | async/await, секреты — да; useState, useEffect, use+useContext — нет |
| `boundaryQuiz` | quiz, S | children остаётся серверным, импорт из клиентского файла, клиентские тоже проходят SSR |

Отличия от плана: задача сериализуемости идёт раньше парсера (по ходу теории), добавлен второй квиз про границу.

## 03-next-caching-actions — кэш Next.js и Server Actions (S, ~60 мин) ✅

Таблица четырёх слоёв; NextCacheLayers — 7 сценариев (next build, первый заход, «назад», истёк revalidate,
action → revalidateTag, cookies(), no-store), проход по слоям ◀▶/«Проиграть», статус слоя (попадание/промах/устарело/
сброшен/записан/запрос) и пояснение. Request Memoization и `cache()`; Data Cache: дефолт Next 15 (не кэшируется),
`force-cache`/`revalidate`/`tags`/`no-store`, SWR, `revalidateTag`/`revalidatePath`; Next 16 — `'use cache'`,
`cacheLife`, `cacheTag`, `updateTag`; Full Route Cache и динамические API; Router Cache и `staleTime`. Server Actions:
Flow вызова (ID → POST `Next-Action` → проверки → мутация → ответ с RSC), чек-лист «кто/что/можно ли», Callout про
шифрование замыканий и `server-only`, Callout для собеседования.

| Задача | Тип | Что проверяет |
|---|---|---|
| `dataCache` | js, S, 🔧 | дедупликация inflight, теги, `revalidate: N` со stale-while-revalidate, `no-store`, ошибки не кэшируются |
| `actionAuth` | js, S, 🐞 | userId из формы вместо сессии, нет проверки сессии, null-пост, валидация id, admin, ревалидация после успеха |
| `layersQuiz` | quiz, M | время жизни слоёв, cookies() → без Full Route Cache, Router Cache в браузере, `cache()` |
| `revalidateQuiz` | quiz, S | что сбрасывает revalidateTag в action, чужие вкладки не обновятся |
| `actionSecurityQuiz` | quiz, S | секрет в замыкании, валидация amount, CSRF, публичный ID |

Отличия от плана: добавлен третий квиз про ревалидацию; про Next 16 — короткий абзац без отдельной задачи.

**Модуль закоммичен.**

## Этап 5 — доработка под собеседования (план Opus, 2026-11-08)

Общие требования — [00-web.md](00-web.md), «Что требуется от переделки». Нужны введения по шаблону (в уроках
«Зачем» старого вида), глубина до уровня 42 и «На собеседовании».

- **01-modes-hydration** ✅ (проверено Opus 2026-11-11; дотяжка 2026-11-10: «На собеседовании» 5 вопросов, ⚒ на renderToString, приёме с темой и маркерах границ; остальное из плана не делалось): CSR/SSR/SSG/ISR на числах (TTFB, FCP, TTI для одной страницы — таблица); стриминг
  по шагам; `useId`, `suppressHydrationWarning`. Новые: `pickMode` (quiz, M — режим для 5 типов страниц),
  `dateMismatchBug` (react, M, 🐞). Вопросы: «SSR против SSG против CSR», «что такое гидрация и hydration mismatch».
- **02-rsc-flight** ⬜: где выполняется каждый компонент (схема), `'use client'` как граница модулей, что
  попадает в бандл; RSC против SSR — таблица. Новые: `clientBoundary` (js, S, 🔧 — по графу импортов определить,
  какие модули уйдут в клиентский бандл). Вопросы: «чем RSC отличается от SSR», «что такое `'use client'`».
- **03-next-caching-actions** ⬜: актуальное поведение кэша Next.js текущей версии (сверить с документацией —
  менялось в 15 и 16), `use cache`; безопасность Server Actions. Новые: `actionValidation` (js, M — проверка
  входа и прав в action). Вопросы: «как работает кэш в Next.js», «чем опасны Server Actions».
