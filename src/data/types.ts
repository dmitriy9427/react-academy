// Типы контента. Задачи урока описываются в файле <урок>.ex.ts рядом с <урок>.mdx.

export type Level = 'J' | 'M' | 'S' | 'S+';

/** Где выполняется код: Web Worker, iframe с React и DOM, или компилятор TypeScript. */
export type Env = 'js' | 'react' | 'types';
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
  /** По умолчанию 'js'. 'react' — тесты с Testing Library; 'types' — проверка компилятором TS. */
  env?: Env;
  /** Для env 'js': 'ts' — типы вырезаются перед запуском. */
  lang?: Lang;
  starter: string;
  solution: string;
  tests: string;
  hints?: string[];
  walkthrough?: Walkthrough;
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
  /** 'react' — живое превью компонента (export default). */
  env?: 'js' | 'react';
  lang?: Lang;
  code: string;
}

export interface EventLoopStep {
  line?: number;
  stack: string[];
  micro: string[];
  macro: string[];
  out: string[];
  note: string;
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
