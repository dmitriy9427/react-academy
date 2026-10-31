import { exercise, quiz } from '../../src/data/types';

export const statusQuiz = quiz({
  id: 'status-union',
  question: 'Почему лучше хранить `status: "idle" | "loading" | "success" | "error"`, а не флаги `isLoading`, `isError`?',
  options: [
    { text: 'Флаги допускают невозможные комбинации (isLoading и isError одновременно), а статус — ровно одно состояние', correct: true, explain: 'Это discriminated union из модуля TypeScript: `{ status: "success"; data } | { status: "error"; error }`. Невозможные состояния непредставимы.' },
    { text: 'Строки занимают меньше памяти', explain: 'Дело в корректности, а не в памяти.' },
  ],
});

export const useFetch = exercise({
  id: 'use-fetch',
  title: 'useQuery своими руками',
  env: 'react',
  level: 'S',
  starter: `
import { useCallback, useEffect, useState } from 'react';

// useQuery(key, fetcher) → { status, data, error, refetch }
// - fetcher(key, signal) возвращает промис
// - status: 'loading' → 'success' | 'error'
// - при смене key — новый запрос, старый отменяется (signal), его результат игнорируется
// - при размонтировании запрос отменяется
// - refetch() повторяет запрос для текущего key
// - при повторной загрузке старые data остаются видимыми (status 'loading', data — прежние)
function useQuery(key, fetcher) {
  const [data, setData] = useState();
  useEffect(() => {
    fetcher(key).then(setData);
  }, [key]);
  return { status: 'success', data, error: null, refetch() {} };
}
`,
  solution: `
import { useCallback, useEffect, useRef, useState } from 'react';

function useQuery(key, fetcher) {
  const [state, setState] = useState({ status: 'loading', data: undefined, error: null });
  const [attempt, setAttempt] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    setState((s) => ({ ...s, status: 'loading', error: null }));

    fetcherRef.current(key, controller.signal).then(
      (data) => {
        if (!ignore) setState({ status: 'success', data, error: null });
      },
      (error) => {
        if (!ignore && error?.name !== 'AbortError') setState((s) => ({ ...s, status: 'error', error }));
      },
    );

    return () => {
      ignore = true;
      controller.abort();
    };
  }, [key, attempt]);

  const refetch = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, refetch };
}
`,
  tests: `
function server() {
  const pending = new Map();
  const fetcher = vi.fn(
    (key, signal) =>
      new Promise((resolve, reject) => {
        pending.set(key, { resolve, reject });
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
  );
  return {
    fetcher,
    resolve: (key, value) => act(async () => pending.get(key).resolve(value)),
    reject: (key, error) => act(async () => pending.get(key).reject(error)),
  };
}

it('loading → success', async () => {
  const s = server();
  const { result } = renderHook(() => useQuery('/user', s.fetcher));
  expect(result.current.status).toBe('loading');
  await s.resolve('/user', { name: 'Анна' });
  expect(result.current).toMatchObject({ status: 'success', data: { name: 'Анна' } });
});
it('ошибка', async () => {
  const s = server();
  const { result } = renderHook(() => useQuery('/user', s.fetcher));
  await s.reject('/user', new Error('500'));
  expect(result.current.status).toBe('error');
  expect(result.current.error.message).toBe('500');
});
it('гонка: старый ответ игнорируется', async () => {
  const s = server();
  const { result, rerender } = renderHook(({ k }) => useQuery(k, s.fetcher), { initialProps: { k: '/a' } });
  rerender({ k: '/b' });
  await s.resolve('/b', 'B');
  await s.resolve('/a', 'A');
  expect(result.current.data).toBe('B');
});
it('отмена при смене key и размонтировании', () => {
  const s = server();
  const { rerender, unmount } = renderHook(({ k }) => useQuery(k, s.fetcher), { initialProps: { k: '/a' } });
  const firstSignal = s.fetcher.mock.calls[0][1];
  rerender({ k: '/b' });
  expect(firstSignal?.aborted).toBe(true);
  const secondSignal = s.fetcher.mock.calls[1][1];
  unmount();
  expect(secondSignal?.aborted).toBe(true);
});
it('refetch сохраняет старые данные на время загрузки', async () => {
  const s = server();
  const { result } = renderHook(() => useQuery('/list', s.fetcher));
  await s.resolve('/list', [1]);
  act(() => result.current.refetch());
  expect(result.current.status).toBe('loading');
  expect(result.current.data).toEqual([1]);
  expect(s.fetcher).toHaveBeenCalledTimes(2);
  await s.resolve('/list', [1, 2]);
  expect(result.current.data).toEqual([1, 2]);
});
`,
  hints: [
    'Одно состояние-объект `{ status, data, error }`; при старте запроса меняй только status, оставляя data.',
    'Гонки и отмена — как в уроке про эффекты: `ignore` + `AbortController` в cleanup.',
    'refetch — это просто смена «счётчика попыток», от которого зависит эффект. fetcher держи в ref, чтобы он не был зависимостью.',
  ],
});
