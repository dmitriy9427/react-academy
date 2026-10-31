import { useEffect, useRef, useState } from 'react';

const FIELDS = ['Имя', 'Email', 'Город'];

/** Счётчик коммитов без лишнего рендера: число пишется прямо в DOM. */
function useCommitCounter() {
  const count = useRef(0);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    count.current += 1;
    if (el.current) el.current.textContent = String(count.current);
  });
  return el;
}

function Counter({ label }: { label: string }) {
  const el = useCommitCounter();
  return (
    <span className="fr-counter">
      {label}: <span ref={el}>0</span>
    </span>
  );
}

function ControlledField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const el = useCommitCounter();
  return (
    <label className="fr-field">
      <span>{label}</span>
      <input className="viz-input" value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="fr-badge" ref={el} title="рендеров поля" />
    </label>
  );
}

function ControlledForm() {
  const [values, setValues] = useState<Record<string, string>>({});
  return (
    <div className="fr-form">
      <div className="ma-h">
        контролируемая: useState на каждое поле · <Counter label="рендеров формы" />
      </div>
      {FIELDS.map((f) => (
        <ControlledField key={f} label={f} value={values[f] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [f]: v }))} />
      ))}
      <code className="fr-out">{JSON.stringify(values)}</code>
    </div>
  );
}

function UncontrolledField({ label }: { label: string }) {
  const el = useCommitCounter();
  return (
    <label className="fr-field">
      <span>{label}</span>
      <input className="viz-input" name={label} defaultValue="" />
      <span className="fr-badge" ref={el} title="рендеров поля" />
    </label>
  );
}

function UncontrolledForm() {
  const [submitted, setSubmitted] = useState('{}');
  return (
    <form
      className="fr-form"
      onSubmit={(e) => {
        e.preventDefault();
        setSubmitted(JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))));
      }}
    >
      <div className="ma-h">
        неконтролируемая: значения в DOM · <Counter label="рендеров формы" />
      </div>
      {FIELDS.map((f) => (
        <UncontrolledField key={f} label={f} />
      ))}
      <div className="fr-submit">
        <button className="btn">Отправить</button>
        <code className="fr-out">{submitted}</code>
      </div>
    </form>
  );
}

/** Живое сравнение: сколько рендеров стоит каждое нажатие клавиши. */
export function FormRenders() {
  return (
    <figure className="viz form-renders">
      <figcaption className="viz-title">Печатай в обе формы и следи за счётчиками рендеров</figcaption>
      <div className="fr-grid">
        <ControlledForm />
        <UncontrolledForm />
      </div>
      <div className="viz-note">
        Слева каждая буква — рендер всей формы и всех полей (цифра в кружке). Справа форма не рендерится вовсе: браузер
        хранит значения сам, а мы читаем их через FormData при отправке. Так устроен React Hook Form: поля
        регистрируются через ref, и перерисовываются только те, кто подписался на значение через watch.
      </div>
    </figure>
  );
}
