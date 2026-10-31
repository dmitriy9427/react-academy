import { useActionState, useOptimistic, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

interface State {
  error: string | null;
  text: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function SubmitButton() {
  // useFormStatus читает состояние ближайшей родительской <form>
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-primary" disabled={pending}>
      {pending ? 'Сохраняю…' : 'Добавить'}
    </button>
  );
}

/** Настоящие useActionState + useOptimistic + useFormStatus с «сервером», который можно уронить. */
export function ActionTimeline() {
  const [items, setItems] = useState(['Купить молоко']);
  const [fail, setFail] = useState(false);
  const [useOpt, setUseOpt] = useState(true);
  const [log, setLog] = useState<string[]>([]);
  const settings = useRef({ fail, useOpt });
  settings.current = { fail, useOpt };
  const t0 = useRef(0);

  // Журнал пишем вне перехода (setTimeout): обновления внутри action иначе показались бы только в конце
  const push = (line: string) => {
    const entry = `${((performance.now() - t0.current) / 1000).toFixed(1)}с  ${line}`;
    setTimeout(() => setLog((l) => [...l, entry].slice(-6)));
  };

  const [optimisticItems, addOptimistic] = useOptimistic(items, (current: string[], text: string) => [...current, text]);

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (_prev, formData) => {
      const text = String(formData.get('text') ?? '').trim();
      t0.current = performance.now();
      setTimeout(() => setLog([]));
      if (!text) return { error: 'Пустой пункт', text };
      push('submit → action в переходе, isPending = true');
      if (settings.current.useOpt) {
        addOptimistic(text);
        push(`useOptimistic: «${text}» уже в списке (серый)`);
      }
      await sleep(1500);
      if (settings.current.fail) {
        push('сервер: 500 → переход закончился, оптимистичное значение исчезло само');
        return { error: 'Сервер недоступен, попробуй ещё раз', text };
      }
      setItems((xs) => [...xs, text]);
      push('сервер: ok → setItems, форма сброшена');
      return { error: null, text: '' };
    },
    { error: null, text: '' },
  );

  const shown = useOpt ? optimisticItems : items;

  return (
    <figure className="viz action-timeline">
      <figcaption className="viz-title">Form action: useActionState + useOptimistic + useFormStatus</figcaption>
      <div className="viz-controls sr-tabs">
        <label className="cm-check">
          <input type="checkbox" checked={useOpt} onChange={(e) => setUseOpt(e.target.checked)} /> useOptimistic
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> сервер падает
        </label>
      </div>
      <div className="at-grid">
        <form action={formAction} className="at-form">
          <input className="viz-input" name="text" defaultValue={state.text} placeholder="Новый пункт" aria-label="Новый пункт" />
          <SubmitButton />
          {state.error && (
            <p className="at-error" role="alert">
              {state.error}
            </p>
          )}
          <ul className="at-list">
            {shown.map((item, i) => (
              <li key={i} className={i >= items.length ? 'pending' : ''}>
                {item}
                {i >= items.length && <span className="muted small"> · отправляется</span>}
              </li>
            ))}
          </ul>
        </form>
        <div>
          <div className="ma-h">
            isPending: <strong className={isPending ? 'at-on' : ''}>{String(isPending)}</strong>
          </div>
          <div className="cm-log">{log.length ? log.map((l, i) => <div key={i}>{l}</div>) : <span className="muted">Добавь пункт.</span>}</div>
        </div>
      </div>
      <div className="viz-note">
        Включи «сервер падает»: введённый текст остался в поле. Форма после action сбрасывается к defaultValue, а мы
        вернули текст в state и подставили его как defaultValue — иначе пользователь потерял бы ввод.
      </div>
    </figure>
  );
}
