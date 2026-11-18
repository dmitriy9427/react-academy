// @vitest-environment happy-dom
// Сверка модели RenderCostViz (rendercost.ts) с настоящим R3F 9 + React 19 + zustand 5: та же сцена в семи режимах,
// 60 кадров по 1/60 с от монтирования. Сравниваются: рендеры каждого компонента (счётчики), записи applyProps с
// изменениями (Vector3.fromArray — position кораблей и scale полоски счёта), число подписчиков useFrame, объектов
// в сцене и мешей к отрисовке, положение кораблей (все режимы двигают одинаково).

import { afterEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { create } from 'zustand';
import { cleanupR3F, renderR3F } from '../../../engine/r3f-test';
import { FRAMES, MODES, SCORE_EVERY, staticOf, totalCost, type Comp, type Config } from './rendercost';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanupR3F);

const h = React.createElement;
let renders: Record<string, number> = {};
const inc = (k: Comp) => (renders[k] = (renders[k] ?? 0) + 1);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function build(cfg: Config) {
  const { mode, n, memo } = cfg;
  const useStore = create<{ t: number; score: number; frame: number }>(() => ({ t: 0, score: 0, frame: 0 }));

  function EngineRaw() {
    inc('Engine');
    return h('mesh', null, h('boxGeometry'), h('meshBasicMaterial'));
  }
  const Engine = memo ? React.memo(EngineRaw) : EngineRaw;

  function HudRaw({ score }: { score: number }) {
    inc('Hud');
    return h('mesh', { name: 'hud', scale: [1 + score, 1, 1] }, h('planeGeometry'), h('meshBasicMaterial'));
  }
  const HudView = memo ? React.memo(HudRaw) : HudRaw;
  function HudStore() {
    inc('Hud');
    const score = useStore((s) => s.score);
    return h('mesh', { name: 'hud', scale: [1 + score, 1, 1] }, h('planeGeometry'), h('meshBasicMaterial'));
  }

  function Clock() {
    inc('Clock');
    useFrame((_, d) => {
      const s = useStore.getState();
      const frame = s.frame + 1;
      const score = frame % SCORE_EVERY === 0 ? s.score + 1 : s.score;
      if (mode === 'storeSelector' || mode === 'storeTransient') useStore.setState({ t: s.t + d, frame, score });
      else if (score !== s.score) useStore.setState({ frame, score });
      else useStore.getState().frame = frame; // счётчик кадров без оповещения подписчиков
    });
    return null;
  }

  function ShipProp({ i, y }: { i: number; y: number }) {
    inc('Ship');
    return h('group', { name: `ship${i}`, position: [i, y, 0] }, h(Engine));
  }
  function ShipState({ i }: { i: number }) {
    inc('Ship');
    const [y, setY] = React.useState(0);
    useFrame((s) => setY(Math.sin(s.clock.elapsedTime + i)));
    return h('group', { name: `ship${i}`, position: [i, y, 0] }, h(Engine));
  }
  function ShipSelector({ i }: { i: number }) {
    inc('Ship');
    const y = useStore((s) => (s.t === 0 ? 0 : Math.sin(s.t + i)));
    return h('group', { name: `ship${i}`, position: [i, y, 0] }, h(Engine));
  }
  function ShipTransient({ i }: { i: number }) {
    inc('Ship');
    const ref = React.useRef<THREE.Group>(null);
    useFrame(() => {
      ref.current!.position.y = Math.sin(useStore.getState().t + i);
    });
    return h('group', { name: `ship${i}`, ref, position: [i, 0, 0] }, h(Engine));
  }
  function ShipRef({ i }: { i: number }) {
    inc('Ship');
    const ref = React.useRef<THREE.Group>(null);
    useFrame((s) => {
      ref.current!.position.y = Math.sin(s.clock.elapsedTime + i);
    });
    return h('group', { name: `ship${i}`, ref, position: [i, 0, 0] }, h(Engine));
  }

  function Fleet({ t }: { t?: number }) {
    inc('Fleet');
    const refs = React.useRef<THREE.Group[]>([]);
    const inst = React.useRef<THREE.InstancedMesh>(null);
    const m = React.useMemo(() => new THREE.Matrix4(), []);
    // Режим постоянен для собранной сцены — условный хук безопасен (порядок хуков не меняется между рендерами).
    // eslint-disable-next-line react-hooks/rules-of-hooks
    if (mode === 'manager' || mode === 'instanced') useFrame(
      mode === 'manager'
        ? (s) => refs.current.forEach((g, i) => (g.position.y = Math.sin(s.clock.elapsedTime + i)))
        : (s) => {
              for (let i = 0; i < n; i++) inst.current!.setMatrixAt(i, m.makeTranslation(i, Math.sin(s.clock.elapsedTime + i), 0));
              inst.current!.instanceMatrix.needsUpdate = true;
            },
    );
    const ids = Array.from({ length: n }, (_, i) => i);
    let kids: Any;
    if (mode === 'rootState') kids = ids.map((i) => h(ShipProp, { key: i, i, y: Math.sin((t ?? 0) + i) * (t ? 1 : 0) }));
    else if (mode === 'shipState') kids = ids.map((i) => h(ShipState, { key: i, i }));
    else if (mode === 'storeSelector') kids = ids.map((i) => h(ShipSelector, { key: i, i }));
    else if (mode === 'storeTransient') kids = ids.map((i) => h(ShipTransient, { key: i, i }));
    else if (mode === 'refs') kids = ids.map((i) => h(ShipRef, { key: i, i }));
    else if (mode === 'manager')
      kids = ids.map((i) =>
        h('group', { key: i, name: `ship${i}`, position: [i, 0, 0], ref: (g: THREE.Group) => void (refs.current[i] = g) }, h(Engine)),
      );
    else kids = h('instancedMesh', { ref: inst, args: [undefined, undefined, n] }, h('boxGeometry'), h('meshBasicMaterial'));
    return h('group', { name: 'fleet' }, kids);
  }

  function Scene() {
    inc('Scene');
    const [s, set] = React.useState({ t: 0, score: 0, frame: 0 });
    useFrame((_, d) =>
      set((p) => ({ t: p.t + d, frame: p.frame + 1, score: (p.frame + 1) % SCORE_EVERY === 0 ? p.score + 1 : p.score })),
    );
    return h(React.Fragment, null, h('ambientLight'), h(HudView, { score: s.score }), h(Fleet, { t: s.t }));
  }
  function SceneStore() {
    inc('Scene');
    // Пустой useFrame не нужен: Scene без подписок, только состав
    return h(React.Fragment, null, h('ambientLight'), h(HudStore), h(Clock), h(Fleet));
  }
  return mode === 'rootState' ? h(Scene) : h(SceneStore);
}

// В rootState у ShipProp y = sin(t + i), а в момент монтирования t = 0 → y = 0 (как и в остальных режимах).

async function measure(cfg: Config) {
  const r = await renderR3F(build(cfg));
  renders = {};
  const spy = vi.spyOn(THREE.Vector3.prototype, 'fromArray');
  await r.advance(1 / 60, FRAMES);
  const fromArray = spy.mock.calls.length;
  spy.mockRestore();
  let objects = -1;
  let drawCalls = 0;
  r.scene.traverse((o) => {
    objects++;
    if ((o as THREE.Mesh).isMesh && o.visible) drawCalls++;
  });
  const y1 = (() => {
    if (cfg.mode === 'instanced') {
      const im = r.scene.getObjectByProperty('isInstancedMesh', true) as THREE.InstancedMesh;
      const mm = new THREE.Matrix4();
      im.getMatrixAt(1, mm);
      return new THREE.Vector3().setFromMatrixPosition(mm).y;
    }
    return r.get(`ship1`)!.position.y;
  })();
  return { renders: { ...renders }, fromArray, subscribers: r.getState().internal.subscribers.length, objects, drawCalls, y1, t: r.time() };
}

const comps: Comp[] = ['Scene', 'Hud', 'Clock', 'Fleet', 'Ship', 'Engine'];

for (const { id } of MODES) {
  for (const memo of [false, true]) {
    for (const n of [3, 12]) {
      it(`${id}, memo=${memo}, n=${n}`, async () => {
        const cfg: Config = { mode: id, n, memo };
        const real = await measure(cfg);
        const model = totalCost(cfg);
        const st = staticOf(cfg);
        for (const c of comps) expect(real.renders[c] ?? 0, c).toBe(model.renders[c]);
        expect(real.fromArray, 'applyProps с изменениями').toBe(model.applied);
        expect(real.subscribers, 'подписчиков useFrame').toBe(st.subscribers);
        expect(real.objects, 'объектов в сцене').toBe(st.objects);
        expect(real.drawCalls, 'мешей к отрисовке').toBe(st.drawCalls);
        // Все режимы двигают одинаково: y корабля 1 = sin(t + 1), где t — время последнего кадра (в rootState и
        // storeSelector — состояние, накопленное из delta, — то же число).
        expect(real.y1).toBeCloseTo(Math.sin(real.t + 1), 4);
      });
    }
  }
}
