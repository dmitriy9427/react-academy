// Среда для React-задач: модули, доступные через import, и глобальные хелперы Testing Library.
// Используется и в iframe-рантайме приложения, и в тестах контента (happy-dom).

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import * as jsxRuntime from 'react/jsx-runtime';
import * as RTL from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { cleanupR3F, renderR3F } from './r3f-test';
import { runCode, runTests, type LogEntry, type RunResult } from './harness';
import { formatTranspileError, transpile } from './transpile';

/** Testing Library требует тестовую среду React, а в живом превью из-за неё сыплются предупреждения про act. */
const setActEnvironment = (value: boolean) => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = value;
};

const MODULES: Record<string, unknown> = {
  react: React,
  'react-dom': ReactDOM,
  'react-dom/client': ReactDOMClient,
  'react/jsx-runtime': jsxRuntime,
  'react/jsx-dev-runtime': jsxRuntime,
  '@testing-library/react': RTL,
  '@testing-library/user-event': { __esModule: true, default: userEvent, userEvent },
};

/**
 * Тяжёлые библиотеки (three — сотни килобайт) грузятся, только когда код их импортирует:
 * перед запуском ищем require('…') в скомпилированном коде и подгружаем нужное.
 */
const LAZY_MODULES: Record<string, () => Promise<object>> = {
  three: () => import('three'),
  '@react-three/fiber': () => import('@react-three/fiber'),
  '@react-three/drei': () => import('@react-three/drei'),
  // Экосистема R3F (модуль 41). r3f-perf не установлен: 7.2.3 тянет drei 9 под React 18.
  '@react-three/postprocessing': () => import('@react-three/postprocessing'),
  postprocessing: () => import('postprocessing'),
  '@react-three/rapier': () => import('@react-three/rapier'),
  '@react-spring/three': () => import('@react-spring/three'),
  zustand: () => import('zustand'),
  'zustand/vanilla': () => import('zustand/vanilla'),
  'zustand/middleware': () => import('zustand/middleware'),
  'zustand/shallow': () => import('zustand/shallow'),
  'zustand/react/shallow': () => import('zustand/react/shallow'),
  leva: () => import('leva'),
  maath: () => import('maath'),
  'maath/easing': () => import('maath/easing'),
  'maath/random': () => import('maath/random'),
  // Свой рендерер (41/06): тот же reconciler, что встроен в R3F, отдельным пакетом.
  'react-reconciler': () => import('react-reconciler'),
  'react-reconciler/constants': () => import('react-reconciler/constants'),
  gsap: () => import('gsap'),
  'gsap/CustomEase': () => import('gsap/CustomEase'),
  'gsap/Draggable': () => import('gsap/Draggable'),
  'gsap/DrawSVGPlugin': () => import('gsap/DrawSVGPlugin'),
  'gsap/Flip': () => import('gsap/Flip'),
  'gsap/InertiaPlugin': () => import('gsap/InertiaPlugin'),
  'gsap/MorphSVGPlugin': () => import('gsap/MorphSVGPlugin'),
  'gsap/MotionPathPlugin': () => import('gsap/MotionPathPlugin'),
  'gsap/Observer': () => import('gsap/Observer'),
  'gsap/ScrambleTextPlugin': () => import('gsap/ScrambleTextPlugin'),
  'gsap/ScrollSmoother': () => import('gsap/ScrollSmoother'),
  'gsap/ScrollTrigger': () => import('gsap/ScrollTrigger'),
  'gsap/SplitText': () => import('gsap/SplitText'),
  'gsap/TextPlugin': () => import('gsap/TextPlugin'),
  '@gsap/react': () => import('@gsap/react'),
  motion: () => import('motion'),
  'motion/react': () => import('motion/react'),
  // Практикумы модулей 10–12 (LIST.md): настоящие библиотеки состояния, форм и роутинга.
  '@reduxjs/toolkit': () => import('@reduxjs/toolkit'),
  '@reduxjs/toolkit/query': () => import('@reduxjs/toolkit/query'),
  '@reduxjs/toolkit/query/react': () => import('@reduxjs/toolkit/query/react'),
  redux: () => import('redux'),
  'react-redux': () => import('react-redux'),
  '@tanstack/react-query': () => import('@tanstack/react-query'),
  jotai: () => import('jotai'),
  'jotai/utils': () => import('jotai/utils'),
  'jotai/vanilla': () => import('jotai/vanilla'),
  xstate: () => import('xstate'),
  '@xstate/react': () => import('@xstate/react'),
  mobx: () => import('mobx'),
  'mobx-react-lite': () => import('mobx-react-lite'),
  effector: () => import('effector'),
  'effector-react': () => import('effector-react'),
  'react-hook-form': () => import('react-hook-form'),
  '@hookform/resolvers/zod': () => import('@hookform/resolvers/zod'),
  zod: () => import('zod'),
  'zod/mini': () => import('zod/mini'),
  'react-router': () => import('react-router'),
  '@tanstack/react-router': () => import('@tanstack/react-router'),
  // Свои модули песочницы: фейковый API и адресная строка для превью роутеров.
  '@academy/api': () => import('./academy-api'),
  '@academy/address-bar': () => import('./academy-address-bar'),
};

/**
 * Sucrase разворачивает `import x from 'm'` в `m.__esModule ? m.default : m`, а у объекта из import() этого флага
 * нет: `import gsap from 'gsap'` дал бы весь модуль вместо gsap.
 */
const withDefaultInterop = (mod: object) => ('default' in mod ? { __esModule: true, ...mod } : mod);

/** Подгрузить ленивые модули, которые требует скомпилированный код. */
export async function loadLazyModules(compiled: string): Promise<void> {
  const names = new Set([...compiled.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]));
  // По очереди, а не Promise.all: @react-three/fiber и drei сами требуют three, и параллельный import() одного
  // модуля в Node (vitest) даёт гонку «Cannot require() ES Module … not yet fully loaded».
  for (const name of names) {
    if (name in MODULES || !(name in LAZY_MODULES)) continue;
    MODULES[name] = withDefaultInterop(await LAZY_MODULES[name]());
  }
}

const availableModules = () => [...new Set([...Object.keys(MODULES), ...Object.keys(LAZY_MODULES)])].join(', ');

export interface ModuleScope {
  require: (name: string) => unknown;
  exports: Record<string, unknown>;
  module: { exports: Record<string, unknown> };
}

export function createModuleScope(): ModuleScope {
  const exports: Record<string, unknown> = {};
  return {
    require: (name: string) => {
      if (name in MODULES) return MODULES[name];
      throw new Error(`Модуль «${name}» недоступен в песочнице. Доступны: ${availableModules()}`);
    },
    exports,
    module: { exports },
  };
}

/**
 * renderR3F + часы @react-spring/three. Пружины шагают в `addEffect` R3F, но время берут из `raf.now()`
 * (performance.now): в тестах они шли бы по настенным часам. Если задача импортирует пакет — подставляем часы R3F.
 */
const renderR3FWithSpring: typeof renderR3F = async (element, options) => {
  const handle = await renderR3F(element, options);
  const spring = MODULES['@react-spring/three'] as { Globals?: { assign: (g: { now: () => number }) => void } };
  spring?.Globals?.assign({ now: () => handle.time() * 1000 });
  return handle;
};

const testGlobals = () => ({
  renderR3F: renderR3FWithSpring,
  render: RTL.render,
  renderHook: RTL.renderHook,
  screen: RTL.screen,
  fireEvent: RTL.fireEvent,
  waitFor: RTL.waitFor,
  within: RTL.within,
  act: RTL.act,
  cleanup: RTL.cleanup,
  userEvent,
});

function transpileOrFail(source: string): { code: string } | { error: string } {
  try {
    return { code: transpile(source) };
  } catch (error) {
    return { error: formatTranspileError(error) };
  }
}

/** Тесты React-задачи: код ученика и тесты выполняются в одной области видимости. */
export async function runReactTests(code: string, tests: string): Promise<RunResult> {
  const compiled = transpileOrFail(`${code}\n;\n${tests}`);
  if ('error' in compiled) {
    return {
      logs: [],
      error: compiled.error,
      tests: [{ name: 'Код компилируется', passed: false, error: compiled.error }],
      durationMs: 0,
    };
  }
  await loadLazyModules(compiled.code);
  setActEnvironment(true);
  const scope = createModuleScope();
  return runTests(compiled.code, '', {
    extraGlobals: { ...scope, ...testGlobals() },
    afterEachTest: async () => {
      await cleanupR3F();
      RTL.cleanup();
      // Общий фейковый API: каждый тест начинает с исходных данных, без хвоста failNext и журнала.
      (MODULES['@academy/api'] as { api?: { reset(): void } } | undefined)?.api?.reset();
    },
  });
}

/** Выполнить модуль и вернуть его экспорты (для живого превью). */
export async function evaluateModule(
  code: string,
  onLog?: (entry: LogEntry) => void,
): Promise<{ result: RunResult; exports: Record<string, unknown> }> {
  const compiled = transpileOrFail(code);
  if ('error' in compiled) {
    return { result: { logs: [{ level: 'error', text: compiled.error }], error: compiled.error, durationMs: 0 }, exports: {} };
  }
  await loadLazyModules(compiled.code);
  setActEnvironment(false);
  const scope = createModuleScope();
  const result = await runCode(compiled.code, { extraGlobals: { ...scope }, maxWaitMs: 0, onLog });
  return { result, exports: scope.module.exports };
}
