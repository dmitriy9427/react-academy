// Помощник тестов для задач на React Three Fiber (модуль 41): настоящий R3F и настоящий three, но без WebGL.
//
// R3F рисует через `gl.render(scene, camera)`. Вместо WebGLRenderer подставляем объект с теми же полями: сцена,
// граф объектов, useFrame, useThree, события (raycasting по геометрии) работают как в браузере, а «рисование» —
// счётчик вызовов. Время — ручное: frameloop="never" и `advance` в секундах (так R3F и задуман для тестов).

import type * as ThreeNS from 'three';
import type { ReactNode } from 'react';

export interface R3FOptions {
  width?: number;
  height?: number;
  /** 'never' (по умолчанию) — кадры только через advance; 'demand' — R3F сам решает, нужен ли кадр (invalidate). */
  frameloop?: 'never' | 'demand' | 'always';
  camera?: Record<string, unknown>;
  orthographic?: boolean;
}

export interface R3FHandle {
  scene: ThreeNS.Scene;
  camera: ThreeNS.Camera;
  /** Состояние R3F (то же, что useThree()). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  getState: () => any;
  /** scene.getObjectByName(name). */
  get: <T extends ThreeNS.Object3D = ThreeNS.Mesh>(name: string) => T | undefined;
  /** Сколько раз R3F вызвал gl.render (сколько кадров нарисовано). */
  renders: () => number;
  /** Текущее время часов R3F в секундах. */
  time: () => number;
  /** Кадр(ы): advance(1/60) — один кадр через 1/60 с; advance(0.1, 3) — три кадра по 0.1 с; advance([0.016, 0.5]). */
  advance: (dt?: number | number[], frames?: number) => Promise<void>;
  rerender: (element: ReactNode) => Promise<void>;
  /** Изменить состояние R3F внутри act: await r.update((s) => s.setSize(600, 300)). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  update: (fn: (state: any) => unknown) => Promise<void>;
  unmount: () => Promise<void>;
  /** Событие указателя по холсту в пикселях: pointer('click', 150, 75) — центр холста 300×150. */
  pointer: (type: string, x: number, y: number, init?: Record<string, unknown>) => Promise<void>;
  /** Дерево сцены строкой: «Scene > Group "car" > Mesh "body"» — по одному объекту на строку, с отступами. */
  tree: () => string;
}

const mounted = new Set<R3FHandle>();

/** Объект, который R3F принимает за WebGLRenderer. */
function createFakeRenderer(canvas: HTMLCanvasElement) {
  let renders = 0;
  const gl = {
    isFakeRenderer: true,
    domElement: canvas,
    // Как WebGLRenderer.render: сначала мировые матрицы сцены и камеры (без этого raycasting событий видит
    // все объекты в начале координат), затем «рисование» — здесь только счётчик.
    render(scene?: ThreeNS.Object3D, camera?: ThreeNS.Object3D) {
      if (scene?.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      if (camera && camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
      renders++;
      gl.info.render.frame++;
    },
    get renders() {
      return renders;
    },
    setSize() {},
    setPixelRatio() {},
    getPixelRatio: () => 1,
    getSize: (target: { set: (w: number, h: number) => unknown }) => target.set(canvas.width, canvas.height),
    setAnimationLoop() {},
    compile() {},
    dispose() {},
    forceContextLoss() {},
    capabilities: { isWebGL2: true, maxTextures: 16 },
    extensions: { get: () => null, has: () => false },
    shadowMap: { enabled: false, type: 1, needsUpdate: false },
    xr: {
      enabled: false,
      isPresenting: false,
      addEventListener() {},
      removeEventListener() {},
      setAnimationLoop() {},
    },
    info: { autoReset: true, render: { frame: 0, calls: 0, triangles: 0 }, memory: {}, reset() {} },
    outputColorSpace: 'srgb',
    toneMapping: 0,
    toneMappingExposure: 1,
  };
  return gl;
}

function describeTree(root: ThreeNS.Object3D): string {
  const lines: string[] = [];
  const walk = (o: ThreeNS.Object3D, depth: number) => {
    lines.push(`${'  '.repeat(depth)}${o.type}${o.name ? ` "${o.name}"` : ''}`);
    for (const c of o.children) walk(c, depth + 1);
  };
  walk(root, 0);
  return lines.join('\n');
}

/**
 * Смонтировать сцену R3F без браузера и WebGL. Всё, что внутри — как в <Canvas>: JSX-элементы three, хуки R3F.
 * `const r = await renderR3F(<Scene />)`, затем `await r.advance(1 / 60)`, `r.get('box').rotation.y`.
 */
export async function renderR3F(element: ReactNode, options: R3FOptions = {}): Promise<R3FHandle> {
  // По очереди: R3F внутри делает require('three'), параллельный import() того же модуля в Node даёт гонку.
  const THREE = await import('three');
  const fiber = await import('@react-three/fiber');
  const { width = 300, height = 150, frameloop = 'never', camera, orthographic } = options;
  fiber.extend(THREE as never); // <Canvas> делает это сам, голый createRoot — нет

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  document.body.appendChild(canvas);
  const gl = createFakeRenderer(canvas);
  const root = fiber.createRoot(canvas);
  let time = 0;

  await fiber.act(async () => {
    await root.configure({
      gl: gl as never,
      frameloop,
      size: { width, height, top: 0, left: 0 },
      dpr: 1,
      camera: camera as never,
      orthographic,
      events: fiber.events,
      onCreated: (state) => {
        state.events.connect?.(canvas);
      },
    });
    root.render(element);
  });

  const store = () => fiber._roots.get(canvas)!.store;

  const handle: R3FHandle = {
    get scene() {
      return store().getState().scene;
    },
    get camera() {
      return store().getState().camera;
    },
    getState: () => store().getState(),
    get: (name) => store().getState().scene.getObjectByName(name) as never,
    renders: () => gl.renders,
    time: () => time,
    advance: async (dt = 1 / 60, frames = 1) => {
      const steps = Array.isArray(dt) ? dt : Array.from({ length: frames }, () => dt);
      for (const step of steps) {
        time += step;
        await fiber.act(async () => {
          fiber.advance(time, true, store().getState());
        });
      }
    },
    rerender: async (next) => {
      await fiber.act(async () => {
        root.render(next);
      });
    },
    update: async (fn) => {
      await fiber.act(async () => {
        fn(store().getState());
      });
    },
    unmount: async () => {
      if (!mounted.has(handle)) return;
      mounted.delete(handle);
      await fiber.act(async () => {
        root.unmount();
      });
      canvas.remove();
    },
    pointer: async (type, x, y, init = {}) => {
      const Ctor = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
      const event = new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, button: 0, ...init });
      Object.defineProperty(event, 'offsetX', { value: x });
      Object.defineProperty(event, 'offsetY', { value: y });
      if (!('pointerId' in event)) Object.defineProperty(event, 'pointerId', { value: 1 });
      await fiber.act(async () => {
        canvas.dispatchEvent(event);
      });
    },
    tree: () => describeTree(store().getState().scene),
  };
  mounted.add(handle);
  return handle;
}

/** Размонтировать все сцены (после каждого теста). */
export async function cleanupR3F(): Promise<void> {
  for (const h of [...mounted]) await h.unmount();
}
