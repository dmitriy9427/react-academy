# Следующая сессия — начинать отсюда

Первая невыполненная задача из [SONNET-TASKS.md](SONNET-TASKS.md).

## Задача

Модуль **49 За пределами веба**. Плана модуля ещё нет — создать `docs/modules/49-beyond-web.md` по образцу
[modules/48-platform.md](modules/48-platform.md) (таблица/разделы по каждому уроку), затем писать уроки в `content/49-beyond-web/`.
Программа: `grep -n "^## 49\." docs/CURRICULUM.md` (строка 641, читать ~5 строк): интернационализация (ICU, плюрализация,
RTL, `Intl`), React Native/Expo, десктоп (Electron vs Tauri), AI во фронтенде (стриминг ответов LLM, генеративный UI).
Предлагаемые уроки: 01-i18n, 02-react-native, 03-desktop, 04-ai-frontend.
Задачи — модели на JS: разбор ICU-плюрализации (`plural`/`select`), форматирование, разбор SSE/NDJSON-потока токенов, мини-IPC и т.п.

## Прочитать

1. [TEMPLATE.md](TEMPLATE.md) при необходимости; 2. образец стиля — `content/48-platform/04-workers-wasm.ex.ts` и `.mdx`
(подставные порты/хранилища, `Sequence`, `CodeSteps`, `Flow`).

## Состояние

Модуль 48 закоммичен. CLAUDE.md изменён пользователем (не трогать). Ссылки `/learn/…` в MDX проверять по реальным именам папок:
`ls content/` (например `29-nodejs`, `47-system-design`); на несуществующие уроки (22–28) не ссылаться.

## Проверка

```bash
npx vitest run content -t "49-beyond-web" --reporter=dot 2>&1 | tail -5
npm run typecheck 2>&1 | tail -5
```

MDX-компиляция: `@mdx-js/mdx` `compile` с `remark-gfm` и `remark-frontmatter` (скрипт `.mjs` в корне, затем удалить).
