// Модель RenderCostViz (урок 41/07): сколько работы React и R3F за кадр при разных способах двигать N кораблей.
//
// Сцена одна и та же:
//   Scene → <ambientLight/>, Hud (меш-полоска счёта, scale зависит от score), [Clock], Fleet → <group "fleet"> →
//   Ship × N (<group position>) → Engine (<mesh> + <boxGeometry/> + <meshBasicMaterial/>).
// Корабли качаются по y каждый кадр, счёт растёт на кадрах 30 и 60. Меняется только способ:
//   rootState      — setState в Scene каждый кадр, t идёт пропсом вниз;
//   shipState      — у каждого Ship свой useState и свой useFrame с setY;
//   storeSelector  — Clock пишет t в zustand, Ship подписан селектором (s) => Math.sin(s.t + i);
//   storeTransient — Clock пишет t в zustand, Ship читает getState() в своём useFrame и пишет в ref;
//   refs           — у каждого Ship useFrame и мутация ref.current.position.y;
//   manager        — один useFrame в Fleet обходит массив рефов;
//   instanced      — Fleet рисует один <instancedMesh>, один useFrame пишет setMatrixAt.
// Во всех режимах, кроме rootState, счёт лежит в zustand: Clock на кадрах 30 и 60 делает setState({ score }),
// Hud подписан на (s) => s.score.
//
// Правила счёта (сверены с настоящим R3F 9 + React 19 в rendercost.test.ts):
// - компонент перерисован → каждый его host-элемент получает commitUpdate (новый объект пропсов, 41/06);
// - commitUpdate «с изменением» — когда diffProps что-то нашёл (position кораблей, scale полоски счёта);
// - memo пропускает Hud и Engine, если их пропсы не изменились.

export type Mode = 'rootState' | 'shipState' | 'storeSelector' | 'storeTransient' | 'refs' | 'manager' | 'instanced';
export type Comp = 'Scene' | 'Hud' | 'Clock' | 'Fleet' | 'Ship' | 'Engine';

export interface Config {
  mode: Mode;
  n: number;
  /** Hud и Engine обёрнуты в memo. */
  memo: boolean;
}

export const FRAMES = 60;
export const SCORE_EVERY = 30;

export const MODES: { id: Mode; label: string; short: string }[] = [
  { id: 'rootState', label: 'setState в корне', short: 'useState в Scene, t — пропсом вниз' },
  { id: 'shipState', label: 'setState в каждом корабле', short: 'useState + useFrame в Ship' },
  { id: 'storeSelector', label: 'zustand: селектор', short: 'useStore((s) => Math.sin(s.t + i))' },
  { id: 'storeTransient', label: 'zustand: getState в кадре', short: 'useStore.getState() в useFrame + ref' },
  { id: 'refs', label: 'ref в каждом корабле', short: 'useFrame + ref.current.position.y' },
  { id: 'manager', label: 'один useFrame на флот', short: 'Fleet обходит массив рефов' },
  { id: 'instanced', label: 'instancedMesh', short: 'один меш, setMatrixAt' },
];

/** Сколько host-элементов (элементов three в JSX) у компонента. */
export const HOSTS: Record<Comp, number> = { Scene: 1, Hud: 3, Clock: 0, Fleet: 1, Ship: 1, Engine: 3 };

export interface FrameCost {
  /** Сколько раз вызван каждый компонент. */
  renders: Record<Comp, number>;
  /** Вызовов commitUpdate (host-элементы перерисованных компонентов). */
  commitUpdates: number;
  /** Из них с изменениями: applyProps что-то записал (position, scale). */
  applied: number;
  /** Вызовов колбэков useFrame. */
  frameCallbacks: number;
  /** Прямых записей в объекты three из кадра (мутации, setMatrixAt, needsUpdate). */
  mutations: number;
}

export interface Static {
  /** Подписчиков useFrame. */
  subscribers: number;
  /** Объектов three в сцене (без самой Scene). */
  objects: number;
  /** Мешей к отрисовке = вызовов отрисовки (один материал на меш). */
  drawCalls: number;
  /** Компоненты, которые есть в дереве. */
  comps: Comp[];
}

const zero = (): Record<Comp, number> => ({ Scene: 0, Hud: 0, Clock: 0, Fleet: 0, Ship: 0, Engine: 0 });

export function hasClock(mode: Mode) {
  return mode !== 'rootState';
}

export function hasShips(mode: Mode) {
  return mode !== 'instanced';
}

export function staticOf(cfg: Config): Static {
  const { mode, n } = cfg;
  let subscribers = 0;
  if (mode === 'rootState') subscribers = 1;
  else if (mode === 'storeSelector') subscribers = 1;
  else if (mode === 'manager' || mode === 'instanced') subscribers = 2;
  else subscribers = 1 + n; // Clock + каждый корабль
  const objects = mode === 'instanced' ? 4 : 3 + 2 * n;
  const drawCalls = mode === 'instanced' ? 2 : 1 + n;
  const comps: Comp[] = ['Scene', 'Hud'];
  if (hasClock(mode)) comps.push('Clock');
  comps.push('Fleet');
  if (hasShips(mode)) comps.push('Ship', 'Engine');
  return { subscribers, objects, drawCalls, comps };
}

/** Счёт меняется на этом кадре (кадры считаются с 1 от монтирования). */
export function scoreChanges(frame: number) {
  return frame % SCORE_EVERY === 0;
}

/** Работа на кадре номер frame (1…60). */
export function frameCost(cfg: Config, frame: number): FrameCost {
  const { mode, n, memo } = cfg;
  const r = zero();
  let applied = 0;
  const score = scoreChanges(frame);
  if (mode === 'rootState') {
    r.Scene = 1;
    r.Fleet = 1;
    r.Ship = n;
    r.Engine = memo ? 0 : n;
    r.Hud = memo ? (score ? 1 : 0) : 1;
    applied = n + (score ? 1 : 0);
  } else {
    if (score) {
      r.Hud = 1;
      applied += 1;
    }
    if (mode === 'shipState' || mode === 'storeSelector') {
      r.Ship = n;
      r.Engine = memo ? 0 : n;
      applied += n;
    }
  }
  let commitUpdates = 0;
  for (const c of Object.keys(r) as Comp[]) commitUpdates += r[c] * HOSTS[c];
  let mutations = 0;
  if (mode === 'storeTransient' || mode === 'refs' || mode === 'manager') mutations = n;
  if (mode === 'instanced') mutations = n + 1;
  return { renders: r, commitUpdates, applied, frameCallbacks: staticOf(cfg).subscribers, mutations };
}

/** Сумма за кадры 1…frames. */
export function totalCost(cfg: Config, frames = FRAMES): FrameCost {
  const sum: FrameCost = { renders: zero(), commitUpdates: 0, applied: 0, frameCallbacks: 0, mutations: 0 };
  for (let f = 1; f <= frames; f++) {
    const c = frameCost(cfg, f);
    for (const k of Object.keys(c.renders) as Comp[]) sum.renders[k] += c.renders[k];
    sum.commitUpdates += c.commitUpdates;
    sum.applied += c.applied;
    sum.frameCallbacks += c.frameCallbacks;
    sum.mutations += c.mutations;
  }
  return sum;
}

export function rendersTotal(c: FrameCost) {
  return Object.values(c.renders).reduce((a, b) => a + b, 0);
}

/** Короткий код режима для панели «как написано». */
export function codeOf(cfg: Config): string {
  const m = cfg.memo;
  const Engine = m ? 'const Engine = memo(function Engine() {' : 'function Engine() {';
  const engineEnd = m ? '});' : '}';
  const engine = `${Engine}\n  return <mesh><boxGeometry /><meshBasicMaterial /></mesh>;\n${engineEnd}`;
  switch (cfg.mode) {
    case 'rootState':
      return `function Scene() {
  const [s, set] = useState({ t: 0, score: 0, frame: 0 });
  useFrame((_, d) => set((p) => ({ t: p.t + d, frame: p.frame + 1,
    score: (p.frame + 1) % 30 === 0 ? p.score + 1 : p.score })));
  return <><ambientLight /><Hud score={s.score} /><Fleet t={s.t} /></>;
}
function Ship({ i, t }) {
  return <group position={[i, Math.sin(t + i), 0]}><Engine /></group>;
}
${engine}`;
    case 'shipState':
      return `function Ship({ i }) {
  const [y, setY] = useState(0);
  useFrame((s) => setY(Math.sin(s.clock.elapsedTime + i)));
  return <group position={[i, y, 0]}><Engine /></group>;
}
${engine}`;
    case 'storeSelector':
      return `// Clock: useFrame((_, d) => useStore.setState((s) => ({ t: s.t + d })))
function Ship({ i }) {
  const y = useStore((s) => Math.sin(s.t + i));
  return <group position={[i, y, 0]}><Engine /></group>;
}
${engine}`;
    case 'storeTransient':
      return `// Clock: useFrame((_, d) => useStore.setState((s) => ({ t: s.t + d })))
function Ship({ i }) {
  const ref = useRef(null);
  useFrame(() => {
    ref.current.position.y = Math.sin(useStore.getState().t + i);
  });
  return <group ref={ref} position={[i, 0, 0]}><Engine /></group>;
}
${engine}`;
    case 'refs':
      return `function Ship({ i }) {
  const ref = useRef(null);
  useFrame((s) => {
    ref.current.position.y = Math.sin(s.clock.elapsedTime + i);
  });
  return <group ref={ref} position={[i, 0, 0]}><Engine /></group>;
}
${engine}`;
    case 'manager':
      return `function Fleet({ n }) {
  const ships = useRef([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    ships.current.forEach((g, i) => { g.position.y = Math.sin(t + i); });
  });
  return (
    <group name="fleet">
      {Array.from({ length: n }, (_, i) => (
        <group key={i} ref={(g) => { ships.current[i] = g; }} position={[i, 0, 0]}>
          <Engine />
        </group>
      ))}
    </group>
  );
}`;
    case 'instanced':
      return `function Fleet({ n }) {
  const ref = useRef(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    for (let i = 0; i < n; i++) ref.current.setMatrixAt(i, m.makeTranslation(i, Math.sin(t + i), 0));
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group name="fleet">
      <instancedMesh ref={ref} args={[undefined, undefined, n]}>
        <boxGeometry /><meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}`;
  }
}
