# Модуль 12 — Роутинг (`content/12-routing/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «12». Готовые визуализации: `RouteMatcher`, `NavTimeline`, `CodeSteps`.
Уроки уже содержательные (по 6 задач) — нужны введения, глубина в теории и «На собеседовании».

Статусы: ⬜ · 🟡 · ✅.

## 01-router — роутер своими руками (M→S) ⬜

Добавить: History API (`pushState`, `popstate`, почему нет события на `pushState`), hash-роутинг против history и
настройка сервера (отсылка 26/05 — nginx `try_files`); сопоставление путей и ранжирование (RouteMatcher) на 5
маршрутах; вложенные маршруты и `Outlet`; `Link` (перехват клика, модификаторы Ctrl/Cmd, внешние ссылки);
восстановление прокрутки; guards и редиректы.
Есть: `matchPath`, `matchRoutes`, `outlet`, `link`, `linkQuiz`, `historyQuiz`.
Новые: `rankRoutes` (js, S, 🔧 — очки специфичности маршрута), `guardRedirect` (react, M — защищённый маршрут с
возвратом после входа), `refresh404Bug` (quiz, M, 🐞 — 404 при обновлении страницы на хостинге).
Собеседование: «как работает клиентский роутинг», «почему 404 при обновлении страницы», «hash против history».

## 02-data-routers — загрузчики, навигация, code splitting (S) ⬜

Добавить: данные — забота маршрута (водопад в компонентах против параллельных загрузчиков) — NavTimeline на
числах; actions и ревалидация; ошибки на уровне маршрута; навигация как процесс (pending, отмена, гонка
переходов); предзагрузка по намерению (наведение, видимость); code splitting по маршрутам и `lazy`; TanStack
Router: типобезопасные пути и search params.
Есть: `loaders`, `navigator`, `preload`, `typedParams`, `navigationQuiz`, `splittingQuiz`.
Новые: `searchParamsSchema` (js, M — разбор и валидация search params), `navigationRaceBug` (js, S, 🐞 — медленный
старый переход перезаписывает новый).
Собеседование: «что такое loaders и чем лучше `useEffect`», «как делить код по маршрутам», «React Router против
TanStack Router».
