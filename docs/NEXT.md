# Следующая сессия — начинать отсюда

## Сначала: коммит модуля 27

Пользователь попросил закоммитить модуль 27 **в начале следующей сессии**. Модуль готов, все проверки зелёные (`npm test` 4043, `npm run typecheck`, `npx vite build`). Коммит — файлы поимённо, без `git add -A`:
`content/27-cicd/`, `docs/modules/27-cicd.md`, `src/components/viz/ci/`, `src/styles/viz-ci.css` (визуализации Opus для модуля; проверить `git status`, что они относятся к 27, а `mdx-components.tsx`/`main.tsx` содержат и правки Opus для 34 — их в коммит не брать целиком, если непонятно, спросить). Сообщение по-русски: «Модуль 27: CI/CD и деплой — GitHub Actions, пайплайн, превью-деплои, хостинг, релизные стратегии, окружения и секреты» + `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Затем: модуль 28 Наблюдаемость

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md). Плана модуля нет: создать `docs/modules/28-observability.md` по образцу [modules/27-cicd.md](modules/27-cicd.md) (план и таблица задач каждого урока). Программа: `grep -n "^## 28\." docs/CURRICULUM.md` (4 урока: Sentry и source maps; RUM и Web Vitals; логи и трейсинг OpenTelemetry; алерты, error budget, postmortem). Один урок за сессию: 28/01.
Формат — [TEMPLATE.md](TEMPLATE.md); образец стиля — `content/27-cicd/06-environments-secrets.{mdx,ex.ts}`. Задачи-модели на JS (например: разбор stack trace и применение source map, группировка ошибок по отпечатку, расчёт Web Vitals по записям, error budget).

## Состояние рабочего дерева

Не трогать работу Opus над модулем 34: `content/34-gsap/`, `docs/modules/34-gsap.md`, `package.json`, `package-lock.json`, `vite.config.ts`, `src/engine/react-env.ts`, `src/engine/react-env.test.ts`, `src/components/viz/anim/*`, `src/styles/viz-anim.css`, а также правки в `content/26-docker/`, `content/content.test.ts`. Файлы очередей содержат и правки Opus.

## Проверка

```bash
NO_COLOR=1 npx vitest run content -t "28-" --reporter=dot 2>&1 | grep "FAIL\|Tests "
npm run typecheck 2>&1 | tail -5
```

Тесты содержимого запускаются, только когда у урока есть `.mdx` (создавать заглушку сразу). MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter`, скрипт `.mjs` в корне, затем удалить. В MDX вне обратных кавычек нельзя `{`, `}`, `<`; в таблице `|` ломает строку.
Мутации: `cp docs/snippets/mutate.mts mutate.tmp.mts`, `OUT=<файл> MODS='28' NODE_OPTIONS=--max-old-space-size=8192 npx vite-node mutate.tmp.mts`, затем удалить `mutate.tmp.mts`. Команды `timeout` на macOS нет.

## Ловушки

- В `String.raw`-константах и тестах нельзя `$` вместе с `{`; обратные кавычки в комментариях внутри `String.raw` ломают файл.
- Общий код заготовки и решения — константы `String.raw` и подстановка `${КОНСТАНТА}`.
- Ссылки только на существующие уроки. Лабы без доступа к сервису: `sample` по документации, пометка «не прогонялась», запрос Opus.
- Правки через Python (`io.open(..., encoding='utf-8')`); `sed -i ''` на macOS; перед Edit в MDX сначала Read.
