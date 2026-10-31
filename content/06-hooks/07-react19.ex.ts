import { exercise, quiz } from '../../src/data/types';

export const useQuiz = quiz({
  id: 'use-hook',
  question: 'Чем `use(promise)` отличается от остальных хуков?',
  options: [
    { text: 'Его можно вызывать условно и в циклах; пока промис не выполнен, компонент «приостанавливается» и показывается ближайший Suspense fallback', correct: true, explain: '`use` читает ресурс: промис или контекст. Промис должен быть стабильным (создан вне рендера — в кэше, загрузчике или серверном компоненте), иначе на каждый рендер будет новый промис.' },
    { text: '`use` — это переименованный useEffect', explain: 'Нет, он ничего не запускает — он читает значение.' },
    { text: 'Его можно вызывать вне компонентов', explain: 'Нет, только в компонентах и хуках.' },
  ],
});

export const subscribeForm = exercise({
  id: 'action-state',
  title: 'Форма на useActionState',
  env: 'react',
  level: 'S',
  starter: `
import { useActionState } from 'react';

// SubscribeForm({ subscribe }): поле с label «Email» (name="email") и кнопка «Подписаться».
// subscribe(email) — асинхронная функция; бросает ошибку, если email уже есть.
// Используй <form action={...}> и useActionState:
// - пока идёт отправка — кнопка disabled и текст «Отправка…»
// - успех — сообщение «Готово: <email>» (role="status")
// - ошибка — текст ошибки (role="alert")
export default function SubscribeForm({ subscribe }) {
  return (
    <form>
      <label>
        Email <input name="email" />
      </label>
      <button>Подписаться</button>
    </form>
  );
}
`,
  solution: `
import { useActionState } from 'react';

export default function SubscribeForm({ subscribe }) {
  const [state, formAction, isPending] = useActionState(async (prevState, formData) => {
    const email = String(formData.get('email') ?? '');
    try {
      await subscribe(email);
      return { ok: true, message: 'Готово: ' + email };
    } catch (error) {
      return { ok: false, message: error.message };
    }
  }, null);

  return (
    <form action={formAction}>
      <label>
        Email <input name="email" />
      </label>
      <button disabled={isPending}>{isPending ? 'Отправка…' : 'Подписаться'}</button>
      {state && <p role={state.ok ? 'status' : 'alert'}>{state.message}</p>}
    </form>
  );
}
`,
  tests: `
it('успешная подписка и состояние отправки', async () => {
  const user = userEvent.setup();
  let finish;
  const subscribe = vi.fn(() => new Promise((r) => (finish = r)));
  render(<SubscribeForm subscribe={subscribe} />);
  await user.type(screen.getByLabelText('Email'), 'ann@mail.ru');
  await user.click(screen.getByRole('button'));
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('Отправка…'));
  expect(screen.getByRole('button').disabled).toBe(true);
  await act(async () => finish());
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Готово: ann@mail.ru'));
  expect(subscribe).toHaveBeenCalledWith('ann@mail.ru');
});
it('ошибка', async () => {
  const user = userEvent.setup();
  const subscribe = vi.fn(async () => {
    throw new Error('Такой email уже подписан');
  });
  render(<SubscribeForm subscribe={subscribe} />);
  await user.type(screen.getByLabelText('Email'), 'dup@mail.ru');
  await user.click(screen.getByRole('button'));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Такой email уже подписан'));
});
`,
  hints: [
    '`const [state, formAction, isPending] = useActionState(action, initialState)`; action получает `(prevState, formData)`.',
    'Передай `formAction` в `<form action={formAction}>` — React сам соберёт FormData и запустит действие в transition.',
    'Ошибку поймай внутри действия и верни её текст как часть state.',
  ],
});

export const optimistic = exercise({
  id: 'optimistic-like',
  title: 'Оптимистичный лайк',
  env: 'react',
  level: 'S',
  starter: `
import { useOptimistic, useState, useTransition } from 'react';

// LikeButton({ initialLikes, sendLike }):
// - кнопка «♥ N»; по клику число растёт СРАЗУ, не дожидаясь сервера
// - sendLike() — промис; если он отклонён, число возвращается и появляется role="alert" «Не удалось поставить лайк»
// - после успеха число остаётся увеличенным
export default function LikeButton({ initialLikes, sendLike }) {
  const [likes, setLikes] = useState(initialLikes);
  async function like() {
    await sendLike();
    setLikes(likes + 1);
  }
  return <button onClick={like}>♥ {likes}</button>;
}
`,
  solution: `
import { useOptimistic, useState, useTransition } from 'react';

export default function LikeButton({ initialLikes, sendLike }) {
  const [likes, setLikes] = useState(initialLikes);
  const [optimisticLikes, addOptimistic] = useOptimistic(likes, (current, delta) => current + delta);
  const [error, setError] = useState(null);
  const [, startTransition] = useTransition();

  function like() {
    setError(null);
    startTransition(async () => {
      addOptimistic(1); // показываем сразу; откатится сам, когда transition закончится
      try {
        await sendLike();
        startTransition(() => setLikes((l) => l + 1));
      } catch {
        setError('Не удалось поставить лайк');
      }
    });
  }

  return (
    <div>
      <button onClick={like}>♥ {optimisticLikes}</button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
`,
  tests: `
function controllable() {
  let resolve, reject;
  const fn = vi.fn(() => new Promise((res, rej) => ((resolve = res), (reject = rej))));
  return { fn, resolve: () => resolve(), reject: () => reject(new Error('500')) };
}

it('растёт сразу и остаётся после успеха', async () => {
  const user = userEvent.setup();
  const server = controllable();
  render(<LikeButton initialLikes={10} sendLike={server.fn} />);
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('♥ 11');
  await act(async () => server.resolve());
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('♥ 11'));
  expect(screen.queryByRole('alert')).toBeNull();
});
it('откатывается при ошибке', async () => {
  const user = userEvent.setup();
  const server = controllable();
  render(<LikeButton initialLikes={10} sendLike={server.fn} />);
  await user.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('♥ 11');
  await act(async () => server.reject());
  await waitFor(() => expect(screen.getByRole('button').textContent).toBe('♥ 10'));
  expect(screen.getByRole('alert').textContent).toBe('Не удалось поставить лайк');
});
`,
  hints: [
    '`const [optimistic, addOptimistic] = useOptimistic(state, (current, delta) => current + delta)`.',
    'Оптимистичное обновление вызывается внутри `startTransition(async () => …)`. Пока transition идёт, показывается оптимистичное значение; когда закончится — React вернётся к настоящему state.',
    'При успехе обнови настоящий state, при ошибке — просто покажи сообщение: откат произойдёт сам.',
  ],
});

export const effectEvent = exercise({
  id: 'effect-event',
  title: 'useEffectEvent: не переподключаться из-за темы',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useEffectEvent } from 'react';

// ChatRoom подключается к комнате и показывает уведомления в текущей теме.
// Баг: смена темы разрывает соединение и подключается заново.
// Почини: переподключение — только при смене roomId, а уведомления всё равно в актуальной теме.
export default function ChatRoom({ roomId, theme, connect, notify }) {
  useEffect(() => {
    const disconnect = connect(roomId, (message) => notify(message, theme));
    return disconnect;
  }, [roomId, theme, connect, notify]);
  return <h3>Комната {roomId}</h3>;
}
`,
  solution: `
import { useEffect, useEffectEvent } from 'react';

export default function ChatRoom({ roomId, theme, connect, notify }) {
  // событие видит свежие props, но не является зависимостью эффекта
  const onMessage = useEffectEvent((message) => notify(message, theme));

  useEffect(() => {
    const disconnect = connect(roomId, (message) => onMessage(message));
    return disconnect;
  }, [roomId, connect]);

  return <h3>Комната {roomId}</h3>;
}
`,
  tests: `
function setup() {
  let deliver;
  const disconnect = vi.fn();
  const connect = vi.fn((room, onMessage) => {
    deliver = onMessage;
    return disconnect;
  });
  const notify = vi.fn();
  return { connect, notify, disconnect, send: (m) => act(() => deliver(m)) };
}

it('смена темы не переподключает', () => {
  const s = setup();
  const { rerender } = render(<ChatRoom roomId="general" theme="light" connect={s.connect} notify={s.notify} />);
  rerender(<ChatRoom roomId="general" theme="dark" connect={s.connect} notify={s.notify} />);
  expect(s.connect).toHaveBeenCalledTimes(1);
  expect(s.disconnect).not.toHaveBeenCalled();
});
it('уведомление в актуальной теме', () => {
  const s = setup();
  const { rerender } = render(<ChatRoom roomId="general" theme="light" connect={s.connect} notify={s.notify} />);
  rerender(<ChatRoom roomId="general" theme="dark" connect={s.connect} notify={s.notify} />);
  s.send('привет');
  expect(s.notify).toHaveBeenLastCalledWith('привет', 'dark');
});
it('смена комнаты переподключает', () => {
  const s = setup();
  const { rerender } = render(<ChatRoom roomId="general" theme="light" connect={s.connect} notify={s.notify} />);
  rerender(<ChatRoom roomId="react" theme="light" connect={s.connect} notify={s.notify} />);
  expect(s.disconnect).toHaveBeenCalledTimes(1);
  expect(s.connect).toHaveBeenLastCalledWith('react', expect.any(Function));
});
`,
  hints: [
    'Тема нужна только **в момент события** «пришло сообщение», а не для подключения.',
    'Оберни обработку сообщения в `useEffectEvent` и убери `theme` и `notify` из зависимостей.',
  ],
});
