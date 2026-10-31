import { exercise } from '../../src/data/types';

const ROOT = `
// Рантайм уже готов: он вызывает компонент и выполняет эффекты после рендера.
// current — «текущий рендерящийся компонент»: { root, index }
let current = null;

function createRoot(Component) {
  const root = { hooks: [], props: undefined, output: undefined, renders: 0, scheduled: false, unmounted: false, effects: [] };

  function renderNow() {
    root.scheduled = false;
    if (root.unmounted) return;
    root.effects = [];
    current = { root, index: 0 };
    try {
      root.output = Component(root.props);
    } finally {
      current = null;
    }
    root.renders++;
    // «commit»: эффекты, которым нужно выполниться, — после рендера
    for (const hook of root.effects) {
      if (typeof hook.cleanup === 'function') hook.cleanup();
      const result = hook.effect();
      hook.cleanup = typeof result === 'function' ? result : undefined;
    }
  }

  // батчинг: все setState за одну синхронную задачу → один рендер в микрозадаче
  root.schedule = () => {
    if (root.scheduled) return;
    root.scheduled = true;
    queueMicrotask(renderNow);
  };

  return {
    render(props) {
      root.props = props;
      renderNow();
      return root.output;
    },
    get output() {
      return root.output;
    },
    get renders() {
      return root.renders;
    },
    unmount() {
      root.unmounted = true;
      for (const hook of root.hooks) if (typeof hook.cleanup === 'function') hook.cleanup();
    },
  };
}

// Достаёт ячейку текущего хука; при первом рендере создаёт её через init()
function nextHook(init) {
  const { root } = current;
  const index = current.index++;
  if (!(index in root.hooks)) root.hooks[index] = init();
  return root.hooks[index];
}

const depsChanged = (prev, next) =>
  !prev || !next || prev.length !== next.length || next.some((dep, i) => !Object.is(dep, prev[i]));
`;

export const miniHooks = exercise({
  id: 'mini-hooks',
  title: 'Реализуй useState, useEffect, useRef и useMemo',
  level: 'S+',
  starter: `${ROOT}
// ─── Твоя часть ───

// useState(initial): initial может быть функцией (ленивая инициализация).
// setState(value | fn): fn получает самое свежее значение; если значение не изменилось (Object.is) —
// рендер не планируется. Иначе — current.root.schedule(). Сеттер должен быть стабильным.
function useState(initial) {
  return [typeof initial === 'function' ? initial() : initial, () => {}];
}

// useEffect(effect, deps): если deps изменились (depsChanged) — запомнить effect и deps
// и добавить хук в current.root.effects. Рантайм сам вызовет cleanup и effect.
function useEffect(effect, deps) {}

// useRef(initial): один и тот же объект { current } на всех рендерах
function useRef(initial) {
  return { current: initial };
}

// useMemo(compute, deps): пересчитывать только при изменении deps
function useMemo(compute, deps) {
  return compute();
}
`,
  solution: `${ROOT}
function useState(initial) {
  const root = current.root;
  const hook = nextHook(() => {
    const value = typeof initial === 'function' ? initial() : initial;
    return { value, pending: value, setState: null };
  });
  hook.value = hook.pending; // применяем накопленные обновления
  hook.setState ??= (update) => {
    const next = typeof update === 'function' ? update(hook.pending) : update;
    if (Object.is(next, hook.pending)) return; // ничего не изменилось — рендер не нужен
    hook.pending = next;
    root.schedule();
  };
  return [hook.value, hook.setState];
}

function useEffect(effect, deps) {
  const root = current.root;
  const hook = nextHook(() => ({ deps: undefined, effect: null, cleanup: undefined }));
  if (depsChanged(hook.deps, deps)) {
    hook.effect = effect;
    hook.deps = deps;
    root.effects.push(hook);
  }
}

function useRef(initial) {
  return nextHook(() => ({ current: initial }));
}

function useMemo(compute, deps) {
  const hook = nextHook(() => ({ deps: undefined, value: undefined }));
  if (depsChanged(hook.deps, deps)) {
    hook.value = compute();
    hook.deps = deps;
  }
  return hook.value;
}
`,
  tests: `
const flush = () => Promise.resolve();

describe('useState', () => {
  it('хранит значение между рендерами', async () => {
    let api;
    function Counter() {
      const [count, setCount] = useState(0);
      api = { setCount };
      return count;
    }
    const root = createRoot(Counter);
    expect(root.render()).toBe(0);
    api.setCount(5);
    await flush();
    expect(root.output).toBe(5);
  });
  it('несколько состояний не путаются', async () => {
    let api;
    function Form() {
      const [name, setName] = useState('Анна');
      const [age, setAge] = useState(30);
      api = { setName, setAge };
      return name + ' ' + age;
    }
    const root = createRoot(Form);
    root.render();
    api.setAge(31);
    await flush();
    expect(root.output).toBe('Анна 31');
  });
  it('функциональные обновления и батчинг', async () => {
    let api;
    function Counter() {
      const [count, setCount] = useState(0);
      api = { setCount };
      return count;
    }
    const root = createRoot(Counter);
    root.render();
    api.setCount((c) => c + 1);
    api.setCount((c) => c + 1);
    api.setCount((c) => c + 1);
    await flush();
    expect(root.output).toBe(3);
    expect(root.renders).toBe(2); // начальный + один после трёх обновлений
  });
  it('ленивый инициализатор вызывается один раз', async () => {
    const init = vi.fn(() => 1);
    let api;
    function C() {
      const [v, set] = useState(init);
      api = { set };
      return v;
    }
    const root = createRoot(C);
    root.render();
    api.set(2);
    await flush();
    expect(init).toHaveBeenCalledTimes(1);
  });
  it('то же значение — без рендера', async () => {
    let api;
    function C() {
      const [v, set] = useState('x');
      api = { set };
      return v;
    }
    const root = createRoot(C);
    root.render();
    api.set('x');
    await flush();
    expect(root.renders).toBe(1);
  });
  it('сеттер стабилен', async () => {
    const setters = [];
    let api;
    function C() {
      const [v, set] = useState(0);
      setters.push(set);
      api = { set };
      return v;
    }
    const root = createRoot(C);
    root.render();
    api.set(1);
    await flush();
    expect(setters[0]).toBe(setters[1]);
  });
});

describe('useEffect', () => {
  it('выполняется после рендера и при смене deps, с cleanup', async () => {
    const log = [];
    function Chat({ room }) {
      useEffect(() => {
        log.push('connect ' + room);
        return () => log.push('disconnect ' + room);
      }, [room]);
      return room;
    }
    const root = createRoot(Chat);
    root.render({ room: 'a' });
    root.render({ room: 'a' });
    root.render({ room: 'b' });
    root.unmount();
    expect(log).toEqual(['connect a', 'disconnect a', 'connect b', 'disconnect b']);
  });
  it('без deps — каждый рендер; [] — один раз', () => {
    const always = vi.fn();
    const once = vi.fn();
    function C() {
      useEffect(always);
      useEffect(once, []);
      return null;
    }
    const root = createRoot(C);
    root.render();
    root.render();
    root.render();
    expect(always).toHaveBeenCalledTimes(3);
    expect(once).toHaveBeenCalledTimes(1);
  });
  it('setState в эффекте вызывает ещё один рендер', async () => {
    function Loader() {
      const [data, setData] = useState('загрузка');
      useEffect(() => setData('готово'), []);
      return data;
    }
    const root = createRoot(Loader);
    expect(root.render()).toBe('загрузка');
    await flush();
    expect(root.output).toBe('готово');
  });
});

describe('useRef и useMemo', () => {
  it('useRef — один объект', () => {
    const refs = [];
    function C() {
      refs.push(useRef(0));
      return null;
    }
    const root = createRoot(C);
    root.render();
    root.render();
    expect(refs[0]).toBe(refs[1]);
  });
  it('useMemo пересчитывает только при смене deps', () => {
    const compute = vi.fn((n) => n * 2);
    function C({ n, other }) {
      return useMemo(() => compute(n), [n]);
    }
    const root = createRoot(C);
    root.render({ n: 1, other: 1 });
    root.render({ n: 1, other: 2 });
    expect(root.render({ n: 2, other: 2 })).toBe(4);
    expect(compute).toHaveBeenCalledTimes(2);
  });
});
`,
  hints: [
    'Каждый хук начинается с `nextHook(() => начальная ячейка)` — он вернёт ту же ячейку на следующих рендерах.',
    'useState: храни в ячейке `value` (отдано в рендер) и `pending` (последнее запрошенное). Сеттер считает новое от `pending`, сравнивает через Object.is и вызывает `root.schedule()`. Создай сеттер один раз (`hook.setState ??= …`).',
    'useEffect: сравни deps через `depsChanged(hook.deps, deps)`; если изменились — сохрани effect и deps и положи ячейку в `current.root.effects`.',
    'useRef — это просто `nextHook(() => ({ current: initial }))`.',
  ],
});
