// Порядок изучения курса (страница /roadmap). Этап 1 повторяет «Этап 5» из docs/SONNET-TASKS.md —
// пять волн под собеседования; остальное — в порядке зависимостей между модулями.
// lessons — id уроков «<модуль>/<урок>», modules — slug модулей целиком.

export interface RoadmapStep {
  title: string;
  why: string;
  lessons?: string[];
  modules?: string[];
}

export interface RoadmapStage {
  id: string;
  title: string;
  when: string;
  goal: string;
  /** Критерий перехода к следующему этапу. */
  done: string;
  optional?: boolean;
  steps: RoadmapStep[];
}

const range = (mod: string, slugs: string[]) => slugs.map((s) => `${mod}/${s}`);

export const ROADMAP: RoadmapStage[] = [
  {
    id: '1',
    title: 'Ядро для собеседований',
    when: 'сейчас, до оффера',
    goal: 'Отвечать на типовые вопросы по JS, React, TS, CSS и производительности и решать лайвкодинг.',
    done: 'Пробное собеседование по каждой волне пройдено без «не знаю» на базовых вопросах.',
    steps: [
      {
        title: 'Волна 1 — JavaScript и браузер',
        why: 'Спрашивают на каждом собеседовании. Без event loop, замыканий и промисов не понять ни хуки, ни эффекты.',
        lessons: [
          ...range('01-js', [
            '01-types', '02-closures', '03-this', '04-prototypes', '05-references',
            '06-event-loop', '07-promises', '08-async-await', '16-event-loop-puzzles', '17-polyfills',
          ]),
          ...range('00-web', [
            '01-url-to-pixels', '02-http', '03-caching', '04-cors-cookies', '05-rendering', '06-loading', '07-storage',
          ]),
          '52-interviews/07-about-experience',
        ],
      },
      {
        title: 'Волна 2 — React: рендеринг и хуки',
        why: 'Главная тема собеседования на React-разработчика: что такое рендер, как работает reconciliation, зачем ключи и эффекты.',
        lessons: [
          ...range('04-react-basics', ['02-state', '03-lists-keys']),
          ...range('05-rendering', ['01-render-commit', '02-reconciliation', '03-batching-strict']),
          ...range('06-hooks', ['01-state-reducer', '02-effects', '03-refs', '04-memo', '05-context']),
          ...range('07-hooks-internals', ['01-linked-list', '03-stale-closures']),
          ...range('10-state', ['02-redux', '04-server-state']),
          '14-ssr/01-modes-hydration',
        ],
      },
      {
        title: 'Волна 3 — лайвкодинг',
        why: 'Задачи у доски: строки, массивы, фронтенд-алгоритмы и компонент на React за 40 минут.',
        lessons: ['44-algorithms/07-strings-arrays', '44-algorithms/08-frontend-algorithms', '52-interviews/05-live-coding-react'],
      },
      {
        title: 'Волна 4 — TypeScript, CSS, производительность',
        why: 'Сужение типов и дженерики, каскад и раскладка, Profiler и Web Vitals — вторая по частоте группа вопросов.',
        lessons: [
          ...range('02-ts', ['01-narrowing', '02-generics']),
          ...range('03-css', ['01-cascade', '02-layout']),
          ...range('13-performance', ['01-measure-memo', '03-web-vitals-assets']),
        ],
      },
      {
        title: 'Волна 5 — тренировка ответов',
        why: 'System design для фронтенда и общий порядок собеседования. Дальше — пробные собеседования по волнам.',
        lessons: ['52-interviews/01-interviews', '52-interviews/06-system-design-interview'],
      },
    ],
  },
  {
    id: '2',
    title: 'Добрать ядро',
    when: 'первые месяцы на работе',
    goal: 'Закрыть оставшиеся темы JS, TS, CSS и React, которые нужны каждый день.',
    done: 'Пишешь свои хуки, формы и роутинг без подсказок и объясняешь, где хранить состояние.',
    steps: [
      {
        title: 'JavaScript и TypeScript — остальное',
        why: 'Генераторы, Proxy, модули, память и V8; mapped и conditional types — для типизации библиотек и сложных компонентов.',
        lessons: [
          ...range('01-js', [
            '09-debounce-throttle', '10-generators', '11-proxy', '12-modules', '13-memory', '14-v8', '15-functional',
          ]),
          ...range('02-ts', ['03-mapped', '04-conditional', '05-advanced']),
        ],
      },
      {
        title: 'CSS — остальное',
        why: 'Stacking context и современный CSS: z-index, container queries, :has.',
        lessons: range('03-css', ['03-stacking', '04-modern']),
      },
      {
        title: 'React — остальное',
        why: 'Fiber и свой мини-React, конкурентный режим и React 19 — чтобы понимать, что внутри, а не только как пользоваться.',
        lessons: [
          ...range('04-react-basics', ['01-jsx', '04-forms', '05-composition']),
          ...range('05-rendering', ['04-fiber', '05-mini-react']),
          ...range('06-hooks', ['06-concurrent', '07-react19']),
          '07-hooks-internals/02-mini-hooks',
        ],
      },
      {
        title: 'Приложение целиком',
        why: 'Остальное про состояние (где его хранить, Zustand и атомы, автоматы и URL), свои хуки, паттерны, формы, роутинг — из этого состоит любой проект.',
        lessons: range('10-state', ['01-where-state', '03-zustand-atoms', '05-machines-url', '06-redux-toolkit-practice', '07-zustand-practice', '08-tanstack-query-practice', '09-jotai-practice', '10-xstate-practice', '11-context-reducer-practice', '12-mobx-practice', '13-effector-practice', '14-state-architecture']),
        modules: ['08-custom-hooks', '09-patterns', '11-forms', '12-routing'],
      },
      {
        title: 'Производительность, SSR, доступность, дизайн-система',
        why: 'Темы уровня middle+: React Compiler и виртуализация, RSC и Next.js, a11y, своя библиотека компонентов.',
        lessons: [
          ...range('13-performance', ['02-compiler-virtual', '04-workers-long-tasks']),
          ...range('14-ssr', ['02-rsc-flight', '03-next-caching-actions']),
        ],
        modules: ['15-a11y', '16-design-system'],
      },
    ],
  },
  {
    id: '3',
    title: 'Тесты и инструменты',
    when: 'параллельно с работой',
    goal: 'Покрывать код тестами и понимать, как устроена сборка и репозиторий.',
    done: 'Настраиваешь проект с нуля: сборщик, линтеры, тесты, монорепо.',
    steps: [
      {
        title: 'Тестирование',
        why: 'От теории (что и зачем тестировать) к Vitest, мокам, Testing Library и E2E.',
        modules: ['17-testing-theory', '18-vitest', '19-mocks', '20-rtl', '21-e2e'],
      },
      {
        title: 'Сборка и качество кода',
        why: 'Сборщики, пакеты и монорепо, линтеры и форматтеры, Git глубже, чем commit и push.',
        modules: ['22-bundlers', '23-packages', '24-quality', '25-git'],
      },
    ],
  },
  {
    id: '4',
    title: 'Доставка и бэкенд',
    when: 'когда хочется отвечать за фичу от начала до прода',
    goal: 'Довозить код до пользователей и понимать, что происходит на сервере.',
    done: 'Сам собираешь образ, пайплайн и мониторинг и разговариваешь с бэкендом на одном языке.',
    steps: [
      {
        title: 'Docker, CI/CD, наблюдаемость',
        why: 'Контейнеры, пайплайны и превью-деплои, Sentry и метрики — путь кода от коммита до пользователя.',
        modules: ['26-docker', '27-cicd', '28-observability'],
      },
      {
        title: 'Сервер',
        why: 'Node.js, проектирование API, базы данных и безопасность — минимум для фулстек-задач.',
        modules: ['29-nodejs', '30-api', '31-databases', '32-security'],
      },
    ],
  },
  {
    id: '5',
    title: 'Архитектура и рост до сеньора',
    when: 'после года-двух коммерческого опыта',
    goal: 'Проектировать системы, а не только компоненты, и вести других.',
    done: 'Проходишь system design и разговор о навыках сеньора по матрице уровней.',
    steps: [
      {
        title: 'Алгоритмы — остальное',
        why: 'Структуры данных, деревья и графы, куча и LRU, приёмы поиска.',
        lessons: range('44-algorithms', ['01-big-o-structures', '02-trees-graphs', '03-heap-lru', '04-search-patterns']),
      },
      {
        title: 'Проектирование и архитектура',
        why: 'Проектирование кода, архитектура фронтенда, system design, браузерные API.',
        modules: ['45-design', '46-architecture', '47-system-design', '48-platform'],
      },
      {
        title: 'Карьера',
        why: 'Матрица уровней, навыки сеньора, как учиться дальше.',
        modules: ['50-levels', '51-senior-skills', '53-learning'],
      },
    ],
  },
  {
    id: '6',
    title: 'Анимации, графика, 3D',
    when: 'по желанию, после оффера',
    goal: 'Делать сложные интерфейсы с анимацией, canvas, WebGL и шейдерами.',
    done: 'Своя сцена на Three.js или R3F с шейдером и анимацией.',
    optional: true,
    steps: [
      {
        title: 'Анимации',
        why: 'Основы анимации в вебе, затем GSAP, Motion, Canvas 2D и SVG.',
        modules: ['33-animation-basics', '34-gsap', '35-motion', '36-canvas-svg'],
      },
      {
        title: 'Графика и 3D',
        why: 'Математика и теория графики, «голый» WebGL, Three.js, R3F, шейдеры и игры.',
        modules: ['37-math', '38-rasterizer', '39-webgl', '40-three', '41-r3f', '42-shaders', '43-gamedev'],
      },
      {
        title: 'За пределами веба',
        why: 'Интернационализация, React Native, Electron, AI в продукте.',
        modules: ['49-beyond-web'],
      },
    ],
  },
];
