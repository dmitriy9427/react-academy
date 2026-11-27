// Полная карта курса (см. docs/CURRICULUM.md). Модуль считается открытым,
// если в content/ есть папка с его slug и хотя бы один урок.

export interface ModuleInfo {
  id: string;
  slug: string;
  title: string;
  blurb: string;
}

export interface Part {
  id: string;
  title: string;
  modules: ModuleInfo[];
}

const m = (id: string, slug: string, title: string, blurb: string): ModuleInfo => ({ id, slug: `${id}-${slug}`, title, blurb });

export const PARTS: Part[] = [
  {
    id: 'I',
    title: 'Фундамент',
    modules: [
      m('00', 'web', 'Как работает веб', 'HTTP, кэш, CORS, пайплайн рендеринга браузера'),
      m('01', 'js', 'JavaScript глубоко', 'Замыкания, this, прототипы, event loop, промисы, V8'),
      m('02', 'ts', 'TypeScript глубоко', 'Дженерики, conditional и mapped types, type-level'),
      m('03', 'css', 'HTML и CSS для сеньора', 'Каскад, stacking context, современный CSS'),
    ],
  },
  {
    id: 'II',
    title: 'React',
    modules: [
      m('04', 'react-basics', 'Основы React', 'Компоненты, props, state, списки, формы'),
      m('05', 'rendering', 'Модель рендеринга изнутри', 'Fiber, reconciliation, lanes, гидратация'),
      m('06', 'hooks', 'Встроенные хуки', 'Каждый хук до дна, включая React 19'),
      m('07', 'hooks-internals', 'Как устроены хуки', 'Связный список на Fiber, stale closures'),
      m('08', 'custom-hooks', 'Свои хуки', 'Библиотека из 35 хуков с тестами'),
      m('09', 'patterns', 'Паттерны компонентов', 'Compound, headless, polymorphic, Suspense'),
      m('10', 'state', 'Управление состоянием', 'Zustand, Redux, Jotai, TanStack Query, XState'),
      m('11', 'forms', 'Формы', 'React Hook Form, Zod, actions'),
      m('12', 'routing', 'Роутинг', 'React Router, TanStack Router, loaders'),
      m('13', 'performance', 'Производительность', 'Профилирование, memo, Compiler, Web Vitals'),
      m('14', 'ssr', 'SSR, RSC, Next.js', 'Server Components, Flight, кэширование, actions'),
      m('15', 'a11y', 'Доступность', 'WCAG, ARIA-паттерны, фокус'),
      m('16', 'design-system', 'Дизайн-система', 'Токены, Storybook, публикация в npm'),
    ],
  },
  {
    id: 'III',
    title: 'Тестирование и моки',
    modules: [
      m('17', 'testing-theory', 'Теория тестирования', 'Пирамида, тестовые двойники, TDD'),
      m('18', 'vitest', 'Vitest глубоко', 'Окружения, snapshot, coverage'),
      m('19', 'mocks', 'Моки — полный разбор', 'vi.mock, hoisting, таймеры, MSW'),
      m('20', 'rtl', 'React Testing Library', 'Запросы по ролям, user-event, асинхронщина'),
      m('21', 'e2e', 'E2E и прочее', 'Playwright, визуальные регрессии, fast-check'),
    ],
  },
  {
    id: 'IV',
    title: 'Инструменты и инфраструктура',
    modules: [
      m('22', 'bundlers', 'Сборщики', 'Как работает бандлер, Vite изнутри, свой плагин'),
      m('23', 'packages', 'Пакеты и монорепо', 'pnpm, exports, Turborepo, публикация'),
      m('24', 'quality', 'Качество кода', 'ESLint, AST, codemods'),
      m('25', 'git', 'Git глубоко', 'Rebase, reflog, bisect, внутреннее устройство'),
      m('26', 'docker', 'Docker', 'Multi-stage, nginx, compose, безопасность, k8s'),
      m('27', 'cicd', 'CI/CD и деплой', 'GitHub Actions, preview, canary, feature flags'),
      m('28', 'observability', 'Наблюдаемость', 'Sentry, RUM, трейсинг'),
    ],
  },
  {
    id: 'V',
    title: 'Бэкенд для фронтендера',
    modules: [
      m('29', 'nodejs', 'Node.js', 'Event loop libuv, streams, серверы'),
      m('30', 'api', 'API', 'REST, GraphQL, tRPC, WebSocket, SSE'),
      m('31', 'databases', 'Базы данных', 'SQL, Postgres, индексы, Redis'),
      m('32', 'security', 'Аутентификация и безопасность', 'OAuth/PKCE, XSS, CSP, CSRF'),
    ],
  },
  {
    id: 'VI',
    title: 'Анимации',
    modules: [
      m('33', 'animation-basics', 'Основы анимации в вебе', 'Composite, FLIP, View Transitions, пружины'),
      m('34', 'gsap', 'GSAP глубоко', 'Timeline, ScrollTrigger, SplitText, Flip'),
      m('35', 'motion', 'Motion', 'Layout-анимации, жесты, motion values'),
      m('36', 'canvas-svg', 'Canvas 2D и SVG', 'Частицы, пиксели, creative coding'),
    ],
  },
  {
    id: 'VII',
    title: 'Графика, 3D, шейдеры, игры',
    modules: [
      m('37', 'math', 'Математика для графики', 'Векторы, матрицы, кватернионы, кривые'),
      m('38', 'rasterizer', 'Теория графики: свой растеризатор', 'Конвейер руками: линии, треугольники, глубина, цвет, сглаживание'),
      m('39', 'webgl', '«Голый» WebGL', 'Буферы, программы, свой мини-рендерер'),
      m('40', 'three', 'Three.js глубоко', 'Материалы, свет, модели, производительность'),
      m('41', 'r3f', 'React Three Fiber', 'Reconciler, drei, физика, скролл-сцены'),
      m('42', 'shaders', 'Шейдеры', 'GLSL, SDF, шум, raymarching, GPGPU, TSL'),
      m('43', 'gamedev', 'Разработка игр', 'Loop, ECS, коллизии, ИИ, мультиплеер'),
    ],
  },
  {
    id: 'VIII',
    title: 'Computer Science',
    modules: [
      m('44', 'algorithms', 'Алгоритмы и структуры данных', 'Прикладные задачи фронтенда'),
      m('45', 'design', 'Проектирование кода', 'SOLID, паттерны, рефакторинг'),
    ],
  },
  {
    id: 'IX',
    title: 'Архитектура и senior-уровень',
    modules: [
      m('46', 'architecture', 'Архитектура фронтенда', 'FSD, микрофронтенды, слой API'),
      m('47', 'system-design', 'Frontend System Design', '12 разобранных кейсов'),
      m('48', 'platform', 'Браузерные API и платформа', 'PWA, воркеры, CRDT, WASM'),
      m('49', 'beyond-web', 'За пределами веба', 'i18n, React Native, Electron, AI'),
    ],
  },
  {
    id: 'X',
    title: 'Карьера и рост',
    modules: [
      m('50', 'levels', 'Матрица уровней', 'Junior → Principal'),
      m('51', 'senior-skills', 'Навыки сеньора', 'Решения, техдолг, менторство'),
      m('52', 'interviews', 'Собеседования', 'Банк вопросов, live coding'),
      m('53', 'learning', 'Как учиться дальше', 'Исходники, спеки, open source'),
    ],
  },
];

export const ALL_MODULES = PARTS.flatMap((p) => p.modules.map((mod) => ({ ...mod, part: p })));

export function findModule(slug: string) {
  return ALL_MODULES.find((mod) => mod.slug === slug);
}
