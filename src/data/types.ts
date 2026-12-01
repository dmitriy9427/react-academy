// Типы контента. Задачи урока описываются в файле <урок>.ex.ts рядом с <урок>.mdx.

export type Level = 'J' | 'M' | 'S' | 'S+';

/** Где выполняется код: Web Worker, iframe с React и DOM, компилятор TypeScript, GPU (GLSL через WebGL2) или игровая среда (холст 2D, модуль 43). */
export type Env = 'js' | 'react' | 'types' | 'glsl' | 'game' | 'webgl';

/** Сетка для вершинного шейдера (урок 42/12): src/engine/glsl.ts. */
export interface MeshOptions {
  /** 'plane' — плоскость 2×2 в XZ (нормаль +Y), 'sphere' — сфера радиуса 1. По умолчанию 'plane'. */
  kind?: 'plane' | 'sphere';
  /** Делений по стороне (у сферы — по широте, по долготе вдвое больше). По умолчанию 32. */
  segments?: number;
  /** 'points' — рисовать вершины точками (размер — gl_PointSize). По умолчанию треугольники. */
  primitive?: 'triangles' | 'points';
}
/** Текстуры uTexture/uTexture2 (урок 42/14): src/engine/glsl.ts, TextureConfig. */
export type TextureImageName = 'grid' | 'photo' | 'noise' | 'checker';
export type TextureConfig = Partial<
  Record<'uTexture' | 'uTexture2' | 'uTexture3', TextureImageName | { image?: TextureImageName | { width: number; height: number; pixels: number[] }; filter?: 'nearest' | 'linear' | 'mipmap'; wrap?: 'repeat' | 'clamp' | 'mirror' }>
>;
export type Lang = 'js' | 'ts';

export interface LessonFrontmatter {
  title: string;
  summary: string;
  level: Level;
  minutes: number;
}

/** Шаг разбора решения: что делаем и почему. */
export interface WalkthroughStep {
  title: string;
  /** Пояснение; поддерживает `код` и **жирный**. */
  text: string;
  /** Фрагмент кода, о котором шаг. */
  code?: string;
}

/** Пошаговый разбор эталонного решения. */
export interface Walkthrough {
  steps: WalkthroughStep[];
  /** Типичные ошибки на этой задаче. */
  mistakes?: string[];
}

/** ✍️ Напиши код / 🐞 найди баг — проверяется тестами. */
export interface ExerciseDef {
  type: 'exercise';
  id: string;
  title: string;
  kind?: 'code' | 'bug';
  level?: Level;
  /**
   * По умолчанию 'js'. 'react' — тесты с Testing Library; 'types' — проверка компилятором TS;
   * 'glsl' — starter/solution это фрагментный шейдер, тесты рисуют его на GPU (render, compile, diff — src/engine/glsl.ts),
   * рядом с редактором живое превью и картинка-цель (решение).
   */
  env?: Env;
  /** Для env 'js': 'ts' — типы вырезаются перед запуском. */
  lang?: Lang;
  starter: string;
  solution: string;
  tests: string;
  hints?: string[];
  walkthrough?: Walkthrough;
  /** glsl: разрешение превью [w, h] (крупные пиксели) и отношение сторон холста. */
  pixels?: [number, number];
  aspect?: number;
  /** glsl, ping-pong (шейдер объявил `uniform sampler2D uState`): размер текстур состояния [w, h]. */
  state?: [number, number];
  /** glsl, ping-pong: как показать состояние — фрагментный шейдер (uState, vUv) или 'points' (частицы). */
  display?: string;
  /** glsl, ping-pong: шагов симуляции за кадр в живом превью. */
  steps?: number;
  /** glsl, постпроцессинг (шейдер объявил `uniform sampler2D uScene`): шейдер сцены; по умолчанию DEFAULT_SCENE. */
  scene?: string;
  /** glsl, постпроцессинг: сколько проходов шейдера (uPass = 0..passes−1, uPrevious — выход прошлого). */
  passes?: number;
  /** glsl, текстуры (шейдер объявил `uniform sampler2D uTexture;`/`uTexture2`): картинка или { image, filter, wrap }. */
  textures?: TextureConfig;
  /** glsl: показывать картинку решения рядом («повтори картинку»), по умолчанию true. */
  target?: boolean;
  /** glsl, вершинный шейдер (пишет gl_Position): какую сетку рисовать — плоскость или сфера, сколько делений, треугольники или точки. */
  mesh?: MeshOptions;
  /** glsl, вершинный шейдер: свой фрагментный шейдер вместо подобранного по выходам (vUv, vNormal, vColor). */
  fragment?: string;
  /** glsl, вершинный шейдер: каркас (рёбра треугольников) поверх заливки; по умолчанию — когда нет vNormal. */
  wireframe?: boolean;
  /**
   * game: сцена для живого превью — дописывается к коду ученика и к решению («Твой код» и «Цель»).
   * Без demo превью нет. Тесты demo не видят: в них глобалы gameTestGlobals (src/engine/game.ts).
   * webgl: то же для задач, где ученик пишет только функцию: demo вызывает её и рисует / печатает результат, иначе
   * «Твой код» и «Цель» пустые. Обёртка — блок { … }, чтобы имена не столкнулись с кодом ученика.
   */
  demo?: string;
  /** game: размер холста превью [w, h], по умолчанию 480×270. webgl: размер холста превью и тестов, по умолчанию 64×64. */
  size?: [number, number];
  /** game: частота «экрана» превью при запуске (0 — как у монитора). */
  fps?: number;
  /** game: крупные пиксели без сглаживания в превью (маленький холст, растянутый, — растеризатор 38). */
  pixelated?: boolean;
}

/** 🔮 Предскажи вывод. expected проверяется автотестом контента — он обязан совпадать с реальным выводом. */
export interface PredictDef {
  type: 'predict';
  id: string;
  title?: string;
  level?: Level;
  code: string;
  expected: string[];
}

export interface QuizOption {
  text: string;
  correct?: boolean;
  explain?: string;
}

/** ❓ Квиз. Если правильных вариантов несколько — множественный выбор. */
export interface QuizDef {
  type: 'quiz';
  id: string;
  question: string;
  code?: string;
  options: QuizOption[];
  level?: Level;
}

/** Свободная песочница для экспериментов (не учитывается в прогрессе). */
export interface PlaygroundDef {
  type: 'playground';
  id: string;
  title?: string;
  /** 'react' — живое превью компонента (export default); 'glsl' — шейдерная песочница (фрагментный шейдер); 'game' — игровая песочница (холст 2D). */
  env?: 'js' | 'react' | 'glsl' | 'game' | 'webgl';
  /** game: размер холста [w, h], по умолчанию 480×270. */
  size?: [number, number];
  /** game, webgl: крупные пиксели без сглаживания (пиксель-арт, маленький холст). */
  pixelated?: boolean;
  /** webgl: песочница нарочно вызывает ошибки WebGL (показать журнал) — тест контента их не считает поломкой. */
  errors?: boolean;
  /** game: частота «экрана» при запуске (0 — как у монитора). */
  fps?: number;
  lang?: Lang;
  code: string;
  /** glsl: рисовать в маленьком разрешении [ширина, высота] и показывать крупные пиксели с сеткой. */
  pixels?: [number, number];
  /** glsl: отношение ширины к высоте холста, по умолчанию 2. */
  aspect?: number;
  /** glsl, ping-pong (шейдер объявил `uniform sampler2D uState`): размер текстур состояния [w, h]. */
  state?: [number, number];
  /** glsl, ping-pong: как показать состояние — фрагментный шейдер (uState, vUv) или 'points' (частицы). */
  display?: string;
  /** glsl, ping-pong: шагов симуляции за кадр в живом превью. */
  steps?: number;
  /** glsl, постпроцессинг (шейдер объявил `uniform sampler2D uScene`): шейдер сцены; по умолчанию DEFAULT_SCENE. */
  scene?: string;
  /** glsl, постпроцессинг: сколько проходов шейдера (uPass = 0..passes−1, uPrevious — выход прошлого). */
  passes?: number;
  /** glsl, текстуры (шейдер объявил `uniform sampler2D uTexture;`/`uTexture2`): картинка или { image, filter, wrap }. */
  textures?: TextureConfig;
  /** glsl, вершинный шейдер (пишет gl_Position): сетка — плоскость или сфера, деления, треугольники или точки. */
  mesh?: MeshOptions;
  /** glsl, вершинный шейдер: свой фрагментный шейдер вместо подобранного по выходам. */
  fragment?: string;
  /** glsl, вершинный шейдер: каркас поверх заливки. */
  wireframe?: boolean;
}

export interface EventLoopStep {
  line?: number;
  stack: string[];
  micro: string[];
  macro: string[];
  out: string[];
  note: string;
  /** Очередь колбэков requestAnimationFrame. Если есть хоть в одном шаге — показывается колонка rAF. */
  raf?: string[];
  /** Фаза оборота цикла: задача, микрозадачи, шаг рендера, ожидание. Если есть — показывается полоса фаз. */
  phase?: 'task' | 'micro' | 'render' | 'idle';
}

/** Пошаговая визуализация event loop. */
export interface EventLoopDef {
  type: 'eventloop';
  id: string;
  code: string;
  steps: EventLoopStep[];
}

/** Правило проверки вывода: регулярка (флаги `im`) и что сказать, если правило не выполнено. */
export interface LabRule {
  re: string;
  fail: string;
}

/** Проверка шага лабы: вставленный вывод команды или вопрос по результату. */
export type LabCheck =
  | {
      type: 'output';
      /** Что вставить, например «Вывод `docker images`». */
      prompt: string;
      /** Всё должно найтись в выводе. */
      rules: LabRule[];
      /** Ничего не должно найтись (ошибки, предупреждения). */
      reject?: LabRule[];
      /** Настоящий вывод, на котором правила проверены автотестом контента; показывается после успеха. */
      sample: string;
    }
  | { type: 'question'; question: string; options: QuizOption[] };

/** Шаг лабы: что сделать, какие команды выполнить, как проверить. */
export interface LabStep {
  title: string;
  /** Пояснение; поддерживает `код` и **жирный**. */
  text: string;
  /** Файл, который нужно создать до команд. */
  file?: { path: string; code: string };
  /** Команды терминала, по одной на строку; строки с `#` — комментарии. */
  commands?: string;
  /** Как выглядит успешный результат, если шаг без проверки вывода. */
  expected?: string;
  check?: LabCheck;
  /** Что делать, если не получилось. */
  hints?: string[];
}

/** 🧪 Лаба — пошаговая практика в своём терминале (CLI, Docker, Git, CI), то, что не запускается в браузере. */
export interface LabDef {
  type: 'lab';
  id: string;
  title: string;
  level?: Level;
  /** Что получится в конце. */
  goal: string;
  /** Что должно быть установлено: «Node.js 20+», «Docker». */
  requires?: string[];
  steps: LabStep[];
  /** Эталоны вывода написаны по документации: лабу не прогоняли. Запись прогона (TerminalReplay) так и подписывается. */
  samplesFromDocs?: boolean;
  /** Команды уборки после лабы. */
  cleanup?: string;
}

export type ContentDef = ExerciseDef | PredictDef | QuizDef | PlaygroundDef | EventLoopDef | LabDef;
export type TaskDef = ExerciseDef | PredictDef | QuizDef | LabDef;

export const isTask = (def: ContentDef): def is TaskDef =>
  def.type === 'exercise' || def.type === 'predict' || def.type === 'quiz' || def.type === 'lab';

/** Хелперы для объявления задач с проверкой типов. */
export const exercise = (def: Omit<ExerciseDef, 'type'>): ExerciseDef => ({ type: 'exercise', ...def });
export const predict = (def: Omit<PredictDef, 'type'>): PredictDef => ({ type: 'predict', ...def });
export const quiz = (def: Omit<QuizDef, 'type'>): QuizDef => ({ type: 'quiz', ...def });
export const playground = (def: Omit<PlaygroundDef, 'type'>): PlaygroundDef => ({ type: 'playground', ...def });
export const eventLoop = (def: Omit<EventLoopDef, 'type'>): EventLoopDef => ({ type: 'eventloop', ...def });
export const lab = (def: Omit<LabDef, 'type'>): LabDef => ({ type: 'lab', ...def });

export const LEVEL_LABEL: Record<Level, string> = {
  J: 'Junior',
  M: 'Middle',
  S: 'Senior',
  'S+': 'Под капотом',
};
