// Среда для React-задач: модули, доступные через import, и глобальные хелперы Testing Library.
// Используется и в iframe-рантайме приложения, и в тестах контента (happy-dom).

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import * as ReactDOMClient from 'react-dom/client';
import * as jsxRuntime from 'react/jsx-runtime';
import * as RTL from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
};

/**
 * Sucrase разворачивает `import x from 'm'` в `m.__esModule ? m.default : m`, а у объекта из import() этого флага
 * нет: `import gsap from 'gsap'` дал бы весь модуль вместо gsap.
 */
const withDefaultInterop = (mod: object) => ('default' in mod ? { __esModule: true, ...mod } : mod);

/** Подгрузить ленивые модули, которые требует скомпилированный код. */
export async function loadLazyModules(compiled: string): Promise<void> {
  const names = new Set([...compiled.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]));
  await Promise.all(
    [...names]
      .filter((name) => !(name in MODULES) && name in LAZY_MODULES)
      .map(async (name) => {
        MODULES[name] = withDefaultInterop(await LAZY_MODULES[name]());
      }),
  );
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

const testGlobals = () => ({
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
    afterEachTest: RTL.cleanup,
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
