// Модель для JsxSceneViz (урок 41/01): что R3F делает с объектами three, когда React коммитит JSX.
// Повторяет host config R3F 9 (node_modules/@react-three/fiber, функции handleContainerEffects, commitUpdate,
// diffProps, applyProps, removeChild, swapReconstructedInstances) для маленькой сцены. Сверка с настоящим R3F —
// jsxscene.test.ts.

export type Color = 'tomato' | 'royalblue';

export interface Controls {
  /** Есть ли первый меш (куб). */
  box: boolean;
  y: 0 | 1 | 2;
  scale: 1 | 2;
  color: Color;
  /** args у boxGeometry: [width, 1, 1]. */
  width: 1 | 2;
  /** dispose={null} у куба. */
  keep: boolean;
  /** Есть ли второй меш (шар). */
  ball: boolean;
}

export const INITIAL: Controls = { box: true, y: 1, scale: 1, color: 'tomato', width: 1, keep: false, ball: false };

export type OpKind = 'create' | 'set' | 'attach' | 'add' | 'remove' | 'detach' | 'dispose' | 'skip' | 'mutate' | 'lost';

export interface Op {
  kind: OpKind;
  /** Строка кода, которую по сути выполнил R3F. */
  code: string;
  /** Пояснение по-русски. */
  note: string;
}

export interface Obj {
  id: number;
  cls: string;
  /** Как называется объект в панели: box, box.geometry … */
  label: string;
  args: number[];
  position?: [number, number, number];
  scale?: number;
  color?: Color | 'gold';
  disposed: boolean;
  /** В сцене (подключён к родителю). */
  live: boolean;
}

/** Описание элемента — то, что получилось из JSX: тип, ключ, пропсы, args, дети. */
interface El {
  type: 'mesh' | 'boxGeometry' | 'sphereGeometry' | 'meshStandardMaterial';
  key: string;
  props: Record<string, unknown>;
  args?: number[];
  children: El[];
}

/** Смонтированный экземпляр: элемент + объект three. */
interface Inst {
  el: El;
  obj: number;
}

export interface World {
  objects: Obj[];
  /** Дети сцены по ключам; у каждого меша — его дети по ключам. */
  tree: { inst: Inst; children: Inst[] }[];
  /** Позиция куба по x, выставленная мутацией из useFrame (не через пропсы). */
  mutatedX: number | null;
}

const CLASS: Record<El['type'], string> = {
  mesh: 'Mesh',
  boxGeometry: 'BoxGeometry',
  sphereGeometry: 'SphereGeometry',
  meshStandardMaterial: 'MeshStandardMaterial',
};

/** JSX → описание элементов (то, что вернул бы компонент Scene). */
export function describe(c: Controls): El[] {
  const els: El[] = [];
  if (c.box) {
    els.push({
      type: 'mesh',
      key: 'box',
      props: { name: 'box', position: [0, c.y, 0], ...(c.scale !== 1 ? { scale: c.scale } : {}), ...(c.keep ? { dispose: null } : {}) },
      children: [
        { type: 'boxGeometry', key: 'g', props: {}, args: [c.width, 1, 1], children: [] },
        { type: 'meshStandardMaterial', key: 'm', props: { color: c.color }, children: [] },
      ],
    });
  }
  if (c.ball) {
    els.push({
      type: 'mesh',
      key: 'ball',
      props: { name: 'ball', position: [2, 0, 0] },
      children: [
        { type: 'sphereGeometry', key: 'g', props: {}, args: [0.5, 16, 16], children: [] },
        { type: 'meshStandardMaterial', key: 'm', props: { color: 'gold' }, children: [] },
      ],
    });
  }
  return els;
}

/** Текст JSX по строкам; `id` строки — чтобы подсветить изменившиеся. */
export function jsxLines(c: Controls): { id: string; text: string }[] {
  const lines: { id: string; text: string }[] = [{ id: 'open', text: '<>' }];
  if (c.box) {
    const scale = c.scale === 1 ? '' : ` scale={${c.scale}}`;
    lines.push({ id: 'box', text: `  <mesh name="box" position={[0, ${c.y}, 0]}${scale}${c.keep ? ' dispose={null}' : ''}>` });
    lines.push({ id: 'box-g', text: `    <boxGeometry args={[${c.width}, 1, 1]} />` });
    lines.push({ id: 'box-m', text: `    <meshStandardMaterial color="${c.color}" />` });
    lines.push({ id: 'box-end', text: '  </mesh>' });
  }
  if (c.ball) {
    lines.push({ id: 'ball', text: '  <mesh name="ball" position={[2, 0, 0]}>' });
    lines.push({ id: 'ball-g', text: '    <sphereGeometry args={[0.5, 16, 16]} />' });
    lines.push({ id: 'ball-m', text: '    <meshStandardMaterial color="gold" />' });
    lines.push({ id: 'ball-end', text: '  </mesh>' });
  }
  lines.push({ id: 'close', text: '</>' });
  return lines;
}

const fmt = (v: unknown): string => (Array.isArray(v) ? `[${v.join(', ')}]` : typeof v === 'string' ? `'${v}'` : String(v));

/** Поэлементное сравнение, как is.equ в R3F (массивы — shallow, объекты — по ссылке). */
const equal = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b;

const RESERVED = ['args', 'dispose', 'attach'];

class Committer {
  ops: Op[] = [];
  objects: Obj[];
  mutatedX: number | null;
  constructor(world: World) {
    this.objects = world.objects.map((o) => ({ ...o, position: o.position && ([...o.position] as Obj['position']) }));
    this.mutatedX = world.mutatedX;
  }
  obj(id: number) {
    return this.objects.find((o) => o.id === id)!;
  }
  /** new Class(...args) — объект создаётся, только когда его ветка подключается к сцене. */
  create(el: El, label: string): number {
    const id = (this.objects.reduce((m, o) => Math.max(m, o.id), 0) || 0) + 1;
    const o: Obj = { id, cls: CLASS[el.type], label, args: el.args ?? [], disposed: false, live: true };
    if (el.type === 'mesh') {
      o.position = [0, 0, 0];
      o.scale = 1;
    }
    this.objects.push(o);
    const args = el.args ? el.args.join(', ') : '';
    this.ops.push({
      kind: 'create',
      code: el.type === 'mesh' ? `const ${label} = new THREE.Mesh()   // #${id}` : `new THREE.${CLASS[el.type]}(${args})   // #${id}`,
      note: el.args ? `args — аргументы конструктора: new ${CLASS[el.type]}(${args}).` : `Имя элемента <${el.type}> → класс THREE.${CLASS[el.type]}.`,
    });
    return id;
  }
  /** applyProps для набора изменившихся пропсов. */
  apply(id: number, label: string, props: Record<string, unknown>, mount: boolean) {
    const o = this.obj(id);
    for (const [k, v] of Object.entries(props)) {
      if (RESERVED.includes(k)) continue;
      const name = label;
      if (k === 'name') {
        this.ops.push({ kind: 'set', code: `${name}.name = ${fmt(v)}`, note: 'Строка, у поля нет метода set → обычное присваивание.' });
      } else if (k === 'position') {
        const arr = v as [number, number, number];
        const lost = this.mutatedX !== null && o.label === 'box' && !mount;
        o.position = [...arr];
        this.ops.push({
          kind: 'set',
          code: `${name}.position.fromArray(${fmt(arr)})`,
          note: 'Массив + у цели есть fromArray → fromArray (все три координаты сразу).',
        });
        if (lost) {
          this.ops.push({
            kind: 'lost',
            code: `// position.x = ${this.mutatedX} из useFrame → ${arr[0]}`,
            note: 'Пропс изменился и записал весь массив: мутация из useFrame пропала.',
          });
          this.mutatedX = null;
        }
      } else if (k === 'scale' && v === 'default') {
        o.scale = 1;
        this.ops.push({
          kind: 'set',
          code: `${name}.scale.copy(new THREE.Mesh().scale) // (1, 1, 1)`,
          note: 'Пропс убрали из JSX → R3F вернул значение по умолчанию: взял его у чистого экземпляра того же класса.',
        });
      } else if (k === 'scale') {
        o.scale = v as number;
        this.ops.push({ kind: 'set', code: `${name}.scale.setScalar(${v})`, note: 'Число + у цели есть setScalar → x = y = z = число.' });
      } else if (k === 'color') {
        o.color = v as Color;
        this.ops.push({ kind: 'set', code: `${name}.color.set(${fmt(v)})`, note: 'Цель — THREE.Color, значение — цвет → color.set(…), объект Color тот же.' });
      }
    }
  }
}

function childLabel(parent: string, el: El) {
  return `${parent}.${el.type.endsWith('Geometry') ? 'geometry' : 'material'}`;
}

/** Подключить ветку: объект, пропсы, attach/add, затем дети (как handleContainerEffects). */
function mountMesh(c: Committer, el: El): { inst: Inst; children: Inst[] } {
  const id = c.create(el, el.key);
  c.apply(id, el.key, el.props, true);
  c.ops.push({ kind: 'add', code: `scene.add(${el.key})`, note: 'Object3D внутри Object3D → add: меш становится ребёнком сцены.' });
  const children = el.children.map((ch) => {
    const label = childLabel(el.key, ch);
    const cid = c.create(ch, label);
    c.apply(cid, label, ch.props, true);
    const slot = label.split('.')[1];
    c.ops.push({
      kind: 'attach',
      code: `${el.key}.${slot} = #${cid}`,
      note: `Геометрия и материал — не Object3D: R3F не добавляет их в дерево, а кладёт в поле родителя (attach="${slot}" по умолчанию).`,
    });
    return { el: ch, obj: cid };
  });
  return { inst: { el, obj: id }, children };
}

function disposeObj(c: Committer, id: number, why: string) {
  const o = c.obj(id);
  if (o.cls === 'Mesh') return; // у Mesh нет dispose — освобождать нечего
  o.disposed = true;
  c.ops.push({ kind: 'dispose', code: `#${o.id}.dispose()   // ${o.cls}(${o.args.join(', ')})`, note: why });
}

/** Удаление ветки (removeChild): из родителя, затем дети с конца, затем dispose. */
function unmountMesh(c: Committer, node: { inst: Inst; children: Inst[] }) {
  const { inst, children } = node;
  const keep = inst.el.props.dispose === null;
  c.ops.push({ kind: 'remove', code: `scene.remove(${inst.el.key})`, note: 'Элемент пропал из JSX → объект убран из графа сцены.' });
  c.obj(inst.obj).live = false;
  for (let i = children.length - 1; i >= 0; i--) {
    const ch = children[i];
    const o = c.obj(ch.obj);
    const slot = o.label.split('.')[1];
    c.ops.push({ kind: 'detach', code: `${inst.el.key}.${slot} = прежнее значение`, note: 'detach: в поле возвращается то, что лежало до attach.' });
    o.live = false;
    if (!keep) disposeObj(c, ch.obj, 'Освободить видеопамять (буферы геометрии, шейдерную программу материала) — R3F делает это сам при удалении.');
  }
  if (keep) c.ops.push({ kind: 'skip', code: `// dispose={null}: dispose() не вызван`, note: 'Объекты остались в памяти: например, их используют в другом месте.' });
  if (inst.el.key === 'box') c.mutatedX = null;
}

/** Коммит: React сравнил прошлый JSX с новым, R3F применил изменения к объектам three. */
export function commit(world: World, next: Controls): { world: World; ops: Op[] } {
  const c = new Committer(world);
  const els = describe(next);
  const nextKeys = els.map((e) => e.key);
  const tree: World['tree'] = [];
  // удалённые ветки
  for (const node of world.tree) if (!nextKeys.includes(node.inst.el.key)) unmountMesh(c, node);
  for (const el of els) {
    const prev = world.tree.find((n) => n.inst.el.key === el.key);
    if (!prev) {
      tree.push(mountMesh(c, el));
      continue;
    }
    // обновление меша: diffProps — только изменившиеся пропсы
    const changed: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(el.props)) {
      if (RESERVED.includes(k)) continue;
      if (!equal(v, prev.inst.el.props[k])) changed[k] = v;
      else if (Array.isArray(v))
        c.ops.push({
          kind: 'skip',
          code: `// ${el.key}.${k}: ${fmt(v)} — новый массив, но равен прошлому`,
          note: 'Массивы сравниваются поэлементно: значения те же — объект не трогаем.',
        });
    }
    for (const k of Object.keys(prev.inst.el.props))
      if (!(k in el.props) && !RESERVED.includes(k)) changed[k] = 'default';
    if (prev.inst.el.props.dispose !== el.props.dispose)
      c.ops.push({ kind: 'skip', code: `// ${el.key}: dispose — служебный пропс`, note: 'dispose, args, attach не записываются в объект — их читает сам R3F.' });
    c.apply(prev.inst.obj, el.key, changed, false);
    const children: Inst[] = [];
    el.children.forEach((ch, i) => {
      const old = prev.children[i];
      const label = childLabel(el.key, ch);
      const argsChanged = (ch.args ?? []).some((a, j) => a !== old.el.args?.[j]);
      if (argsChanged) {
        // swapReconstructedInstances: отцепить и освободить старый, создать новый, применить пропсы, прицепить
        const slot = label.split('.')[1];
        c.ops.push({
          kind: 'detach',
          code: `${el.key}.${slot} = прежнее значение`,
          note: `args изменились (${fmt(old.el.args)} → ${fmt(ch.args)}): у готовой геометрии их не поменять — нужен новый объект.`,
        });
        c.obj(old.obj).live = false;
        disposeObj(c, old.obj, 'Старый объект больше не нужен. Пересоздание освобождает его даже при dispose={null}.');
        const nid = c.create(ch, label);
        c.apply(nid, label, ch.props, true);
        c.ops.push({ kind: 'attach', code: `${el.key}.${slot} = #${nid}`, note: 'Новый объект на месте старого; ref теперь указывает на него.' });
        children.push({ el: ch, obj: nid });
      } else {
        const diff: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(ch.props)) if (!equal(v, old.el.props[k])) diff[k] = v;
        c.apply(old.obj, label, diff, false);
        children.push({ el: ch, obj: old.obj });
      }
    });
    tree.push({ inst: { el, obj: prev.inst.obj }, children });
  }
  if (c.ops.length === 0)
    c.ops.push({ kind: 'skip', code: '// ничего', note: 'React вызвал компонент, но ни один пропс не изменился — R3F ничего не трогает.' });
  return { world: { objects: c.objects, tree, mutatedX: c.mutatedX }, ops: c.ops };
}

export function mount(controls: Controls = INITIAL): { world: World; ops: Op[] } {
  return commit({ objects: [], tree: [], mutatedX: null }, controls);
}

/** Мутация из useFrame: ref.current.position.x = 2 — React об этом не знает. */
export function mutate(world: World): { world: World; ops: Op[] } {
  const box = world.tree.find((n) => n.inst.el.key === 'box');
  if (!box) return { world, ops: [{ kind: 'skip', code: '// куба нет', note: 'Мутировать нечего.' }] };
  const objects = world.objects.map((o) =>
    o.id === box.inst.obj ? { ...o, position: [2, o.position![1], o.position![2]] as [number, number, number] } : o,
  );
  return {
    world: { ...world, objects, mutatedX: 2 },
    ops: [
      {
        kind: 'mutate',
        code: 'ref.current.position.x = 2   // в useFrame',
        note: 'Мутация мимо React: ни рендера, ни коммита. В JSX по-прежнему position={[0, y, 0]}.',
      },
    ],
  };
}
