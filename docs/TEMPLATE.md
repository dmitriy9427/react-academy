# Формат урока — образцы

Чтобы не читать готовые уроки. Подробности и подводные камни — в [PROGRESS.md](PROGRESS.md), разделы «Как устроен
контент», «Среды задач», «Подводные камни».

## `content/<NN-slug>/<NN-lesson>.ex.ts`

```ts
import { exercise, predict, quiz } from '../../src/data/types';

export const name = exercise({
  id: 'perf-unique-id',            // уникален во всём курсе
  title: 'Заголовок задачи',       // 🔧 в начале — «собери свой мини-X»
  level: 'J',                      // J | M | S | S+
  // env: 'react',                 // iframe + Testing Library; по умолчанию 'js' (воркер); 'types' — компилятор TS
  // kind: 'bug',                  // 🐞 найди баг
  starter: `
// контракт функции в комментариях; заготовка ОБЯЗАНА падать на тестах и не виснуть
function fn(a) {
  return null;
}
`,
  solution: `
function fn(a) {
  return a;
}
`,
  tests: `
it('описание', () => {
  expect(fn(1)).toBe(1);
});
`,
  walkthrough: {                   // обязателен для модулей 09–16 (тест content/content.test.ts)
    steps: [
      { title: 'Зачем', text: 'Пояснение, поддерживает `код` и **жирный**.' },
      { title: 'Шаг', text: 'Что делаем и почему.', code: `return a;` },
    ],
    mistakes: ['Типичная ошибка и чем она плоха.'],
  },
  hints: ['Подсказка 1', 'Подсказка 2'],
});

export const nameQuiz = quiz({
  id: 'perf-quiz-id',
  level: 'M',
  question: 'Вопрос? (несколько правильных → множественный выбор)',
  code: `необязательный код`,
  options: [
    { text: 'Верный', correct: true, explain: 'Почему.' },
    { text: 'Неверный', explain: 'Почему нет.' },
  ],
});

export const namePredict = predict({
  id: 'perf-predict-id',
  level: 'M',
  code: `console.log(1);`,
  expected: ['1'],                 // сверяется с реальным выводом (формат util.inspect)
});
```

### 🧪 Лаба — то, что не запускается в браузере (CLI, Docker, Git, CI)

Ученик выполняет команды у себя и вставляет вывод; правила — регулярки (флаги `im`, ANSI-цвета и `\r` вырезаются).
Пройдена, когда пройдены все шаги с `check`. Живой образец — `serverLab` в `content/29-nodejs/05-http-server.ex.ts`.

```ts
import { lab } from '../../src/data/types';

export const nameLab = lab({
  id: 'docker-first-image-lab',
  title: 'Первый образ',
  level: 'J',
  goal: 'что получится в конце (поддерживает `код`)',
  requires: ['Docker 24+'],
  steps: [                         // ≥ 2 шагов, хотя бы один с check
    {
      title: 'Создай Dockerfile',
      text: 'Зачем этот шаг и что в файле важно.',
      file: { path: 'Dockerfile', code: `FROM node:22-alpine` },
    },
    {
      title: 'Собери',
      text: 'Что делает команда.',
      commands: `
# комментарий не копируется
docker build -t demo .
`,
      expected: 'для шага без проверки — как выглядит успех',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `docker images demo`:',
        rules: [{ re: '^demo\\s+latest', fail: 'Что сказать, если строки нет.' }],
        reject: [{ re: 'ERROR', fail: 'Сборка упала — смотри первую ошибку.' }],
        sample: `НАСТОЯЩИЙ вывод команды`, // автотест: sample проходит rules и не задевает reject
      },
      hints: ['Типичная ошибка на этом шаге и как её исправить.'],
    },
    {
      title: 'Пойми результат',
      text: '…',
      check: { type: 'question', question: '…?', options: [{ text: '…', correct: true, explain: '…' }, { text: '…', explain: '…' }] },
    },                             // question — ровно один правильный ответ
  ],
  cleanup: `docker rmi demo`,
});
```

В MDX: `<Lab data={ex.nameLab} />`. Правила лабы: `sample` — реальный вывод (если выполнить негде — типичный
вывод из документации, без выдумки); правила проверяют суть (статус, имя, ключевую строку), а не дату, хеш и пути;
`reject` — для частых ошибок, его `fail` показывается первым. Лаба дополняет задачи-модели на JS, а не заменяет их.

React-задача: в коде `export default function Comp()`, тесты обращаются к `Comp` по имени; глобалы `render, screen,
fireEvent, waitFor, act, renderHook, userEvent`. Счётчик рендеров — `let renders = 0; // не удаляй` в заготовке,
тест обнуляет его и проверяет. Бэктики и `${}` внутри строк экранировать.

## `content/<NN-slug>/<NN-lesson>.mdx`

```mdx
---
title: Заголовок
summary: "В двойных кавычках: двоеточие ломает YAML."
level: S
minutes: 50
---

import * as ex from './NN-lesson.ex'

## О чём урок и зачем

{/* ОБЯЗАТЕЛЬНОЕ введение, 2–4 абзаца, понятно джуну: */}
Проблема из реальной работы: что ломается или тормозит без этого знания (живой пример, а не определение).
Связь с прошлыми уроками: на что опираемся. Где это встретится: в проекте, в код-ревью, на собеседовании.

**В этом уроке:**
- что поймёшь (3–5 пунктов — по разделам урока);
- что напишешь сам (🔧-задачи).

**Нужно знать:** ссылки на уроки-предпосылки, например [06/02 Эффекты](/learn/06-hooks/02-effects).

## Первый раздел теории

Каждый раздел: сначала **почему** (какую задачу решает), потом **как устроено** (с визуализацией), потом пример и
частые ошибки. Термин объяснять при первом появлении. Перед отметкой урока пройти пункт «Проверка новичок с нуля» из чек-листа SONNET-TASKS.md (расшифровать записи, досчитать примеры целиком). Урок самодостаточен: читатель не должен идти в интернет — формулы выводятся на числах, незнакомые понятия (число `e`, производная, цветовые модели и т. п.) объясняются в тексте, перед сложной 🔧-задачей даётся пошаговый план. Внутри JSX-выражений — без TS-синтаксиса.

<SomeViz />

<Flow
  title="Название"
  steps={[
    { label: 'шаг', sub: 'подпись', tone: 'js', note: 'Пояснение.' },   // tone: net cpu gpu js muted fail
  ]}
/>

<CodeSteps
  title="Название"
  code={`строка 1
строка 2`}
  outTitle="вывод"
  steps={[
    { lines: [1], out: ['…'], phase: 'фаза', note: 'Пояснение.' },
    { lines: [2], out: ['…', '…'], phase: 'фаза', tone: 'ok', note: '…' },   // tone: ok | fail
  ]}
/>

<Exercise data={ex.name}>
Короткая постановка.
</Exercise>

<Quiz data={ex.nameQuiz} />
<Predict data={ex.namePredict} />

<Callout type="deep">…</Callout>   {/* deep | tip | mistake | interview | warn | note */}

<Cheatsheet>
- пункт
</Cheatsheet>
```

Каждая задача из `.ex.ts` должна встречаться в MDX как `ex.имя}`. Порядок: зачем → теория с визуализацией → задачи →
Callout → Cheatsheet. Новая визуализация: `src/components/viz/<тема>/`, регистрация в
`src/components/mdx-components.tsx`, CSS в `src/styles/viz-<тема>.css` и импорт в `src/main.tsx`.
