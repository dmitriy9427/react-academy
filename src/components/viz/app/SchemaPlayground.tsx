import { useState } from 'react';

interface Issue {
  path: string;
  message: string;
}

type Check = (value: unknown, path: string, issues: Issue[]) => unknown;

// Маленькая схема для демонстрации: тот же принцип, что в zod — каждый узел проверяет свою часть и собирает ошибки по пути.
const str =
  (min = 0, email = false): Check =>
  (v, path, issues) => {
    if (typeof v !== 'string') return void issues.push({ path, message: `ожидалась строка, получено ${v === null ? 'null' : typeof v}` });
    if (v.length < min) issues.push({ path, message: `минимум ${min} символа` });
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) issues.push({ path, message: 'неверный email' });
    return v.trim();
  };
const num =
  (min: number): Check =>
  (v, path, issues) => {
    const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; // z.coerce.number()
    if (typeof n !== 'number' || Number.isNaN(n)) return void issues.push({ path, message: 'ожидалось число' });
    if (!Number.isInteger(n)) issues.push({ path, message: 'нужно целое' });
    if (n < min) issues.push({ path, message: `не меньше ${min}` });
    return n;
  };
const optional =
  (inner: Check): Check =>
  (v, path, issues) =>
    v === undefined ? undefined : inner(v, path, issues);
const arr =
  (inner: Check): Check =>
  (v, path, issues) => {
    if (!Array.isArray(v)) return void issues.push({ path, message: 'ожидался массив' });
    return v.map((x, i) => inner(x, `${path}[${i}]`, issues));
  };
const obj =
  (shape: Record<string, Check>): Check =>
  (v, path, issues) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return void issues.push({ path: path || '(корень)', message: 'ожидался объект' });
    const out: Record<string, unknown> = {};
    for (const [k, check] of Object.entries(shape)) {
      const r = check((v as Record<string, unknown>)[k], path ? `${path}.${k}` : k, issues);
      if (r !== undefined) out[k] = r;
    }
    return out; // лишние ключи отброшены, как в z.object по умолчанию
  };

const schema = obj({
  name: str(2),
  email: str(0, true),
  age: optional(num(18)),
  tags: arr(str(1)),
});

const SCHEMA_TEXT = `const User = z.object({
  name:  z.string().min(2).trim(),
  email: z.string().email(),
  age:   z.coerce.number().int().min(18).optional(),
  tags:  z.array(z.string().min(1)),
});
type User = z.infer<typeof User>;
// { name: string; email: string;
//   age?: number | undefined; tags: string[] }`;

const SAMPLES: Record<string, string> = {
  валидный: '{\n  "name": "  Анна ",\n  "email": "anna@mail.ru",\n  "age": "21",\n  "tags": ["react"],\n  "admin": true\n}',
  ошибки: '{\n  "name": "А",\n  "email": "anna@",\n  "age": 16.5,\n  "tags": ["react", ""]\n}',
  'не тот тип': '{\n  "name": 42,\n  "tags": "react"\n}',
};

/** Разбор данных схемой в реальном времени: ошибки с путями и очищенный результат. */
export function SchemaPlayground() {
  const [text, setText] = useState(SAMPLES['ошибки']);
  let parsed: unknown;
  let jsonError = '';
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    jsonError = (e as Error).message;
  }
  const issues: Issue[] = [];
  const data = jsonError ? undefined : schema(parsed, '', issues);
  const ok = !jsonError && issues.length === 0;

  return (
    <figure className="viz schema-playground">
      <figcaption className="viz-title">safeParse в реальном времени — редактируй JSON</figcaption>
      <div className="viz-controls sr-tabs">
        {Object.keys(SAMPLES).map((k) => (
          <button key={k} className="chip" onClick={() => setText(SAMPLES[k])}>
            {k}
          </button>
        ))}
      </div>
      <div className="sch-grid">
        <div>
          <div className="ma-h">схема</div>
          <pre className="sm-pre">{SCHEMA_TEXT}</pre>
        </div>
        <div>
          <div className="ma-h">входные данные (unknown)</div>
          <textarea className="viz-input sch-input" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={8} />
        </div>
        <div>
          <div className="ma-h">результат safeParse</div>
          {jsonError ? (
            <div className="smv-verdict bad">не JSON: {jsonError}</div>
          ) : ok ? (
            <>
              <div className="smv-verdict ok">success: true</div>
              <pre className="sm-pre ok">{JSON.stringify(data, null, 2)}</pre>
            </>
          ) : (
            <>
              <div className="smv-verdict bad">success: false · ошибок: {issues.length}</div>
              <ul className="sch-issues">
                {issues.map((i, n) => (
                  <li key={n}>
                    <code>{i.path}</code> {i.message}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
      <div className="viz-note">
        Обрати внимание на успешный разбор: имя обрезано (<code>trim</code>), строка «21» стала числом (<code>coerce</code>), лишнее
        поле <code>admin</code> исчезло. Схема не только проверяет, но и <strong>преобразует</strong> данные — и ошибки собирает все
        сразу, с путём до каждой.
      </div>
    </figure>
  );
}
