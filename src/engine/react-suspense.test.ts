// @vitest-environment happy-dom
// Suspense через use(promise) в задачах env: 'react'. Без перехвата rescueDroppedActWork (react-env.ts) компонент,
// приостановленный через use() внутри render Testing Library, навсегда оставался на fallback.
import { it, expect } from 'vitest';
import { runReactTests } from './react-env';

async function check(code: string, tests: string) {
  const res = await runReactTests(code, tests);
  const failed = res.tests?.filter((t) => !t.passed) ?? [];
  if (res.error || failed.length) console.log(res.error, JSON.stringify(failed));
  expect(res.error).toBeFalsy();
  expect(failed).toEqual([]);
  expect(res.tests?.length).toBeGreaterThan(0);
}

it('use(promise): render + findBy, готовый промис, смена ключа, ошибка, useTransition', async () => {
  await check(
    `import { use, Suspense, useState, useTransition, Component } from 'react';
const cache = new Map();
export const load = (n) => {
  if (!cache.has(n)) cache.set(n, new Promise((ok, fail) => setTimeout(() => (n === 3 ? fail(new Error('сбой')) : ok('стр ' + n)), 15)));
  return cache.get(n);
};
export const reset = () => cache.clear();
function Page({ n }) { return <p>{use(load(n))}</p>; }
class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() { return this.state.error ? <p>ошибка: {this.state.error.message}</p> : this.props.children; }
}
export function App({ transition = false }) {
  const [n, setN] = useState(1);
  const [pending, start] = useTransition();
  const next = () => (transition ? start(() => setN(n + 1)) : setN(n + 1));
  return (
    <div>
      <button onClick={next}>{pending ? 'грузим' : 'далее'}</button>
      <Boundary><Suspense fallback={<p>жду</p>}><Page n={n} /></Suspense></Boundary>
    </div>
  );
}
export function Ready() {
  const p = Promise.resolve('сразу');
  return <Suspense fallback={<p>жду</p>}><Echo p={p} /></Suspense>;
}
function Echo({ p }) { return <p>{use(p)}</p>; }`,
    `beforeEach(() => reset());
it('fallback, затем данные', async () => {
  render(<App />);
  expect(screen.getByText('жду')).toBeTruthy();
  expect(await screen.findByText('стр 1')).toBeTruthy();
});
it('новый промис по клику, отклонённый — в границу ошибок', async () => {
  render(<App />);
  await screen.findByText('стр 1');
  fireEvent.click(screen.getByText('далее'));
  await screen.findByText('стр 2');
  fireEvent.click(screen.getByText('далее'));
  await screen.findByText('ошибка: сбой');
});
it('useTransition держит старый экран', async () => {
  render(<App transition />);
  await screen.findByText('стр 1');
  fireEvent.click(screen.getByText('далее'));
  expect(screen.getByText('стр 1')).toBeTruthy();
  expect(screen.getByText('грузим')).toBeTruthy();
  await screen.findByText('стр 2');
  expect(screen.queryByText('жду')).toBeNull();
});
it('уже выполненный промис', async () => {
  render(<Ready />);
  expect(await screen.findByText('сразу')).toBeTruthy();
});
it('userEvent', async () => {
  render(<App />);
  await screen.findByText('стр 1');
  await userEvent.click(screen.getByText('далее'));
  expect(await screen.findByText('стр 2')).toBeTruthy();
});`,
  );
});

it('Jotai: useAtomValue на асинхронном атоме внутри Suspense', async () => {
  await check(
    `import { Suspense } from 'react';
import { atom, Provider, useAtomValue, useSetAtom } from 'jotai';
export const idAtom = atom(1);
export const userAtom = atom(async (get, { signal }) => {
  const id = get(idAtom);
  await new Promise((r) => setTimeout(r, 15));
  return 'пользователь ' + id;
});
function Name() { return <p>{useAtomValue(userAtom)}</p>; }
function Next() { const set = useSetAtom(idAtom); return <button onClick={() => set((n) => n + 1)}>далее</button>; }
export function App() {
  return <Provider><Next /><Suspense fallback={<p>жду</p>}><Name /></Suspense></Provider>;
}`,
    `it('загрузка и перезагрузка при смене зависимости', async () => {
  render(<App />);
  expect(screen.getByText('жду')).toBeTruthy();
  expect(await screen.findByText('пользователь 1')).toBeTruthy();
  fireEvent.click(screen.getByText('далее'));
  expect(await screen.findByText('пользователь 2')).toBeTruthy();
});`,
  );
});
