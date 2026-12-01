import { useMemo, useState, type ReactNode } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import {
  ParseError,
  applyFixes,
  arrowsToFunctions,
  children,
  deepestAt,
  fixPasses,
  flatten,
  generate,
  label,
  matchSelector,
  parse,
  plainFields,
  renameImport,
  replaceCalls,
  tokens,
  walkEvents,
  type AstNode,
  type Comment,
  type Fix,
  type Item,
  type Role,
  type Token,
} from './ast';

/* ---------------- общее: код по символам ---------------- */

type Mark = { range: [number, number]; cls: string; title?: string };

const RULER_MAX = 44;

/** Код, где каждый символ можно подсветить и щёлкнуть. Короткую строку рисуем с номерами символов, как таблицы урока */
function CodeView({ code, marks = [], onPick, label: aria, ruler = true }: { code: string; marks?: Mark[]; onPick?: (pos: number) => void; label: string; ruler?: boolean }) {
  const clsAt = (i: number) =>
    marks
      .filter((m) => (m.range[0] === m.range[1] ? i === m.range[0] : m.range[0] <= i && i < m.range[1]))
      .map((m) => m.cls)
      .join(' ');
  const titleAt = (i: number) => marks.find((m) => m.title && m.range[0] <= i && i < m.range[1])?.title;
  const chars = [...code];
  const withRuler = ruler && !code.includes('\n') && chars.length <= RULER_MAX;
  if (withRuler) {
    return (
      <div className="ast-ruler" aria-label={aria} role="group">
        {chars.map((ch, i) => (
          <span key={i} className={`ast-cell ${clsAt(i)}`} title={titleAt(i)} onClick={onPick ? () => onPick(i) : undefined}>
            <b>{ch === ' ' ? ' ' : ch}</b>
            <i>{i}</i>
          </span>
        ))}
      </div>
    );
  }
  return (
    <pre className="ast-code" tabIndex={0} aria-label={aria}>
      {chars.map((ch, i) =>
        ch === '\n' ? (
          <span key={i} className={clsAt(i)}>
            {'\n'}
          </span>
        ) : (
          <span key={i} className={clsAt(i) || undefined} title={titleAt(i)} onClick={onPick ? () => onPick(i) : undefined}>
            {ch}
          </span>
        ),
      )}
    </pre>
  );
}

/** Дерево отступами, как печатает скрипт урока: «поле: Тип [от,до]». Каждая строка — кнопка */
function TreeView({
  items,
  sel,
  onSel,
  marks = {},
  ranges = true,
  label: aria,
}: {
  items: Item[];
  sel?: number | null;
  onSel?: (id: number) => void;
  marks?: Record<number, string>;
  ranges?: boolean;
  label: string;
}) {
  return (
    <div className="ast-tree" role="tree" aria-label={aria}>
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          role="treeitem"
          aria-selected={sel === it.id}
          className={`ast-tree-row ${sel === it.id ? 'ast-sel' : ''} ${marks[it.id] ?? ''} ${it.isNew ? 'ast-new' : ''}`}
          style={{ paddingLeft: 6 + it.depth * 14 }}
          onClick={onSel ? () => onSel(it.id) : undefined}
        >
          {it.field && <span className="ast-field">{it.field}: </span>}
          <span className="ast-type">{label(it.node)}</span>
          {ranges && it.node.range && <span className="ast-range"> [{it.node.range.join(',')}]</span>}
        </button>
      ))}
    </div>
  );
}

function Presets({ items, value, onPick, label: aria, names }: { items: string[]; value: string; onPick: (v: string) => void; label: string; names?: string[] }) {
  return (
    <div className="mg-chips" role="group" aria-label={aria}>
      <span className="mg-chips-label">из урока:</span>
      {items.map((c) => (
        <button key={c} type="button" className={`chip ${c === value ? 'active' : ''}`} aria-pressed={c === value} onClick={() => onPick(c)}>
          {names ? names[items.indexOf(c)] : <code>{c.length > 40 ? c.slice(0, 38).replace(/\n/g, ' ') + '…' : c.replace(/\n/g, ' ⏎ ')}</code>}
        </button>
      ))}
    </div>
  );
}

function CodeInput({ value, onChange, label: aria }: { value: string; onChange: (v: string) => void; label: string }) {
  const rows = Math.min(8, value.split('\n').length);
  return <textarea className="ast-input" value={value} rows={rows} spellCheck={false} aria-label={aria} onChange={(e) => onChange(e.target.value)} />;
}

type Parsed = { ast: AstNode; comments: Comment[]; items: Item[]; error?: undefined } | { error: ParseError; ast?: undefined; comments?: undefined; items?: undefined };

function useParsed(code: string): Parsed {
  return useMemo(() => {
    try {
      const { ast, comments } = parse(code);
      return { ast, comments, items: flatten(ast) };
    } catch (e) {
      if (e instanceof ParseError) return { error: e };
      throw e;
    }
  }, [code]);
}

function ErrorLine({ error }: { error: ParseError }) {
  return (
    <p className="mg-verdict mg-bad ast-error">
      Parsing error: {error.message} ({error.line}:{error.column + 1}) — дерева нет, правила не запустятся.
    </p>
  );
}

const slice = (code: string, r: [number, number]) => code.slice(r[0], r[1]);
const show = (s: string) => (s === '' ? '(пусто)' : s.replace(/\n/g, '⏎'));

function StepButtons({ cur, last, setCur, nextLabel }: { cur: number; last: number; setCur: (n: number) => void; nextLabel: string }) {
  return (
    <div className="term-controls">
      <button className="btn" onClick={() => setCur(Math.max(0, cur - 1))} disabled={cur === 0} aria-label="Предыдущий шаг">
        ◀
      </button>
      {cur < last ? (
        <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
          ▶ {nextLabel}
        </button>
      ) : (
        <button className="btn btn-primary" onClick={() => setCur(0)}>
          ↺ Сначала
        </button>
      )}
      <span className="term-progress" aria-live="polite">
        шаг {cur} из {last}
      </span>
    </div>
  );
}

/* ---------------- режим «дерево»: код ↔ AST, токены ---------------- */

const TREE_PRESETS = [
  'console.log(1);',
  'const total = price * 2;',
  "console['log'](x);",
  'console?.log(x);',
  'console[name](x);',
  '1 + 2 * 3;',
  '// console.log(1)\nconst msg = "console.log(1)";',
  'if (a == b) { return; }',
];

function NodeDetails({ node, code }: { node: AstNode; code: string }) {
  const kids = children(node);
  const fields = plainFields(node);
  return (
    <div className="ast-details">
      <div className="mg-out-row">
        <span className="mg-out-label">type:</span>
        <code>'{node.type}'</code>
      </div>
      <div className="mg-out-row">
        <span className="mg-out-label">range:</span>
        <code>
          [{node.range.join(', ')}] → text.slice({node.range.join(', ')}) = {JSON.stringify(slice(code, node.range))}
        </code>
      </div>
      {fields.length > 0 && (
        <div className="mg-out-row">
          <span className="mg-out-label">свои поля:</span>
          <code>{fields.map(([k, v]) => `${k}: ${v}`).join(', ')}</code>
        </div>
      )}
      <div className="mg-out-row">
        <span className="mg-out-label">дети:</span>
        <code>{kids.length ? [...new Set(kids.map(([f]) => f))].map((f) => `${f} (${kids.filter(([k]) => k === f).length})`).join(', ') : 'нет — это лист'}</code>
      </div>
    </div>
  );
}

function TreeMode() {
  const [code, setCode] = useState('const total = price * 2;');
  const [sel, setSel] = useState<number | null>(null);
  const [tok, setTok] = useState<number | null>(null);
  const parsed = useParsed(code);
  let toks: Token[] = [];
  try {
    toks = tokens(code);
  } catch {
    toks = [];
  }
  const change = (c: string) => {
    setCode(c);
    setSel(null);
    setTok(null);
  };
  const selNode = parsed.items && sel !== null ? parsed.items[sel]?.node : undefined;
  const marks: Mark[] = [];
  if (parsed.error) marks.push({ range: [parsed.error.pos, parsed.error.pos + 1], cls: 'ast-m-err' });
  parsed.comments?.forEach((c) => marks.push({ range: c.range, cls: 'ast-m-comment', title: 'комментарий — не узел дерева' }));
  if (selNode) marks.push({ range: selNode.range, cls: 'ast-m-sel' });
  if (tok !== null && toks[tok]) marks.push({ range: toks[tok].range, cls: 'ast-m-tok' });
  const pick = (pos: number) => {
    if (!parsed.items) return;
    setSel(deepestAt(parsed.items, pos));
    setTok(toks.findIndex((t) => t.range[0] <= pos && pos < t.range[1]));
  };
  return (
    <>
      <Presets items={TREE_PRESETS} value={code} onPick={change} label="Примеры кода" />
      <CodeInput value={code} onChange={change} label="Код для разбора" />
      <CodeView code={code} marks={marks} onPick={pick} label="Код: щелчок по символу выбирает самый глубокий узел, который его накрывает" />
      <div className="ast-step-title">Шаг 1. Токены — {toks.length}</div>
      <div className="ast-tokens" role="group" aria-label="Токены">
        {toks.map((t, i) => (
          <button key={i} type="button" className={`ast-token ${tok === i ? 'active' : ''}`} onClick={() => setTok(tok === i ? null : i)} title={`${t.type} [${t.range.join(', ')}]`}>
            <code>{t.value}</code>
            <small>{t.type}</small>
          </button>
        ))}
        {toks.length === 0 && <span className="dt-dim">{parsed.error ? 'лексер тоже споткнулся' : 'только пробелы и комментарии — токенов нет'}</span>}
      </div>
      {parsed.comments && parsed.comments.length > 0 && (
        <p className="viz-note">Комментарии в токены и в дерево не попали: парсер сложил их отдельным списком ({parsed.comments.map((c) => `${c.type} [${c.range.join(',')}]`).join(', ')}). Строка в кавычках — один токен String и один узел Literal: её содержимое не код.</p>
      )}
      <div className="ast-step-title">Шаг 2. Дерево {parsed.items ? `— ${parsed.items.length} узлов` : ''}</div>
      {parsed.error ? (
        <ErrorLine error={parsed.error} />
      ) : (
        <div className="ast-cols">
          <TreeView items={parsed.items} sel={sel} onSel={setSel} label="Дерево: щелчок по узлу подсвечивает его диапазон в коде" />
          <div>{selNode ? <NodeDetails node={selNode} code={code} /> : <p className="viz-note">Щёлкните по узлу дерева или по символу кода. Дети лежат внутри родителя по диапазону; пробелы, «=» и «*» не принадлежат ни одному ребёнку.</p>}</div>
        </div>
      )}
      <Legend items={[['ast-key-sel', 'выбранный узел и его range'], ['ast-key-tok', 'токен'], ['ast-key-comment', 'комментарий']]} />
    </>
  );
}

/* ---------------- режим «обход»: вход и выход ---------------- */

const WALK_PRESETS = ['a(b(1));', 'console.log(1);', 'f(g(h(1)));'];

function WalkMode() {
  const [code, setCode] = useState('a(b(1));');
  const [cur, setCur] = useState(0);
  const parsed = useParsed(code);
  const events = useMemo(() => (parsed.items ? walkEvents(parsed.items) : []), [parsed]);
  const change = (c: string) => {
    setCode(c);
    setCur(0);
  };
  if (parsed.error) {
    return (
      <>
        <Presets items={WALK_PRESETS} value={code} onPick={change} label="Примеры кода" />
        <CodeInput value={code} onChange={change} label="Код для обхода" />
        <ErrorLine error={parsed.error} />
      </>
    );
  }
  const items = parsed.items;
  const shown = events.slice(0, cur);
  const now = shown[shown.length - 1];
  const entered = new Set(shown.filter((e) => e.kind === 'enter').map((e) => e.id));
  const exited = new Set(shown.filter((e) => e.kind === 'exit').map((e) => e.id));
  const marks: Record<number, string> = {};
  for (const id of entered) marks[id] = exited.has(id) ? 'ast-done' : 'ast-open';
  if (now) marks[now.id] += now.kind === 'enter' ? ' ast-now-enter' : ' ast-now-exit';
  // счётчик правила «глубина вызовов»: +1 на входе в CallExpression, −1 на выходе
  let depth = 0;
  let maxDepth = 0;
  for (const e of shown) {
    if (items[e.id].node.type !== 'CallExpression') continue;
    depth += e.kind === 'enter' ? 1 : -1;
    maxDepth = Math.max(maxDepth, depth);
  }
  return (
    <>
      <Presets items={WALK_PRESETS} value={code} onPick={change} label="Примеры кода" />
      <CodeInput value={code} onChange={change} label="Код для обхода" />
      <CodeView code={code} marks={now ? [{ range: items[now.id].node.range, cls: now.kind === 'enter' ? 'ast-m-sel' : 'ast-m-exit' }] : []} label="Код: подсвечен текущий узел" />
      <StepButtons cur={cur} last={events.length} setCur={setCur} nextLabel={cur === 0 ? 'Начать обход' : 'Следующее событие'} />
      <div className="ast-cols">
        <TreeView items={items} marks={marks} label="Дерево: открытые и закрытые узлы" />
        <div>
          <div className="term-window mg-term">
            <div className="term-body ast-log" tabIndex={0} aria-label="Журнал обхода">
              {shown.length === 0 && <div className="term-comment">// нажмите ▶ — обход начнётся с корня</div>}
              {shown.map((e, i) => (
                <div key={i} className={`term-out ${i === shown.length - 1 ? 'ast-log-now' : ''} ${e.kind === 'exit' ? 'ast-log-exit' : ''}`}>
                  {'  '.repeat(items[e.id].depth)}
                  {e.kind === 'enter' ? 'вход ' : 'выход '}
                  {label(items[e.id].node)}
                </div>
              ))}
            </div>
          </div>
          <div className="mg-out-row">
            <span className="mg-out-label">счётчик вызовов:</span>
            <code>
              сейчас {depth}, наибольший {maxDepth}
            </code>
          </div>
        </div>
      </div>
      <p className="viz-note">
        {!now
          ? 'Обход в глубину: зашли в узел, обошли всех его детей по порядку полей, вышли. Каждый узел даёт два события.'
          : now.kind === 'enter'
            ? `Вход в ${label(items[now.id].node)}: детей ещё не смотрели. Сюда приходит подписка ${items[now.id].node.type}.`
            : `Выход из ${label(items[now.id].node)}: все дети обработаны. Сюда приходит подписка '${items[now.id].node.type}:exit'.`}{' '}
        Счётчик — правило «не больше N вложенных вызовов»: +1 на входе в CallExpression, −1 на выходе.
      </p>
      <Legend items={[['ast-key-open', 'вошли, ещё не вышли'], ['ast-key-done', 'вышли'], ['ast-key-sel', 'текущее событие']]} />
    </>
  );
}

/* ---------------- режим «селектор» ---------------- */

const SELECTOR_PRESETS: [string, string][] = [
  ['Identifier[name=/^_/]', 'const _a = _b + c;'],
  ['FunctionDeclaration > Identifier', 'function f(x) { return y; }'],
  ['CallExpression > Identifier.callee', 'f(g(1)); h.i();'],
  ['ImportDeclaration[source.value="lodash"]', "import _ from 'lodash';\nimport React from 'react';"],
  ['FunctionDeclaration Identifier', 'function f(x) { return y; }'],
];

function SelectorMode() {
  const [selector, setSelector] = useState(SELECTOR_PRESETS[0][0]);
  const [code, setCode] = useState(SELECTOR_PRESETS[0][1]);
  const parsed = useParsed(code);
  let found: number[] = [];
  let selError = '';
  if (parsed.items) {
    try {
      found = matchSelector(parsed.items, selector);
    } catch (e) {
      selError = (e as Error).message;
    }
  }
  const marks: Record<number, string> = {};
  for (const id of found) marks[id] = 'ast-match';
  return (
    <>
      <div className="mg-chips" role="group" aria-label="Селекторы из урока">
        <span className="mg-chips-label">из урока:</span>
        {SELECTOR_PRESETS.map(([s, c]) => (
          <button
            key={s}
            type="button"
            className={`chip ${s === selector && c === code ? 'active' : ''}`}
            aria-pressed={s === selector && c === code}
            onClick={() => {
              setSelector(s);
              setCode(c);
            }}
          >
            <code>{s}</code>
          </button>
        ))}
      </div>
      <label className="dt-range ast-selector">
        <span>селектор:</span>
        <input value={selector} onChange={(e) => setSelector(e.target.value)} spellCheck={false} aria-label="Селектор" />
      </label>
      <CodeInput value={code} onChange={setCode} label="Код" />
      {parsed.error ? (
        <ErrorLine error={parsed.error} />
      ) : (
        <>
          <CodeView code={code} marks={found.map((id) => ({ range: parsed.items[id].node.range, cls: 'ast-m-match' }))} label="Код: подсвечены найденные узлы" />
          {selError ? (
            <p className="mg-verdict mg-bad">{selError}</p>
          ) : (
            <p className="mg-verdict mg-good">
              нашёл {found.length}: {found.map((id) => slice(code, parsed.items[id].node.range)).join(', ') || '—'}
            </p>
          )}
          <TreeView items={parsed.items} marks={marks} label="Дерево: найденные узлы подсвечены" />
          <p className="viz-note">
            Как читать: <code>A &gt; B</code> — B прямой ребёнок A; <code>A B</code> — B где-то внутри A; <code>[поле=значение]</code> — проверка поля
            (через точку — вглубь: <code>source.value</code>); <code>/…/</code> — регулярное выражение; <code>.callee</code> — узел лежит в поле <code>callee</code>
            родителя. ESLint сверяет селектор справа налево: сначала сам узел, потом его родителей.
          </p>
        </>
      )}
      <Legend items={[['ast-key-match', 'узел подходит под селектор']]} />
    </>
  );
}

/* ---------------- режим «автоисправление»: правки и проходы ---------------- */

const FIX_PRESETS = ["console['log'](x);", "g['h']['i'];", "user['name']; a?.['b']; a['b-c']; console[name](x);"];

function FixTable({ code, steps }: { code: string; steps: ReturnType<typeof applyFixes>['steps'] }) {
  return (
    <table className="mg-table">
      <thead>
        <tr>
          <th>правка</th>
          <th>вырезает</th>
          <th>lastPos до</th>
          <th>решение</th>
        </tr>
      </thead>
      <tbody>
        {steps.map((s, i) => (
          <tr key={i}>
            <td>
              <code>
                [{s.fix.range.join(', ')}] → '{s.fix.text}'
              </code>
            </td>
            <td>
              <code>{show(slice(code, s.fix.range))}</code>
            </td>
            <td>{s.lastPosBefore === -Infinity ? '−∞' : s.lastPosBefore}</td>
            <td className={s.applied ? 'ast-ok' : 'ast-skip'}>{s.applied ? 'применить' : `пропустить: ${s.lastPosBefore} ≥ ${s.fix.range[0]}, правки ${s.lastPosBefore === s.fix.range[0] ? 'касаются' : 'налезают'}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function FixMode() {
  const [code, setCode] = useState("g['h']['i'];");
  const [cur, setCur] = useState(0);
  let passes: ReturnType<typeof fixPasses> = [];
  let error: ParseError | null = null;
  try {
    passes = fixPasses(code);
  } catch (e) {
    if (e instanceof ParseError) error = e;
    else throw e;
  }
  const change = (c: string) => {
    setCode(c);
    setCur(0);
  };
  const shown = passes.slice(0, cur);
  const done = cur === passes.length && passes.length > 0;
  return (
    <>
      <Presets items={FIX_PRESETS} value={code} onPick={change} label="Примеры кода" />
      <CodeInput value={code} onChange={change} label="Код для eslint --fix" />
      {error ? (
        <ErrorLine error={error} />
      ) : (
        <>
          <StepButtons cur={cur} last={passes.length} setCur={setCur} nextLabel={`Проход ${cur + 1}`} />
          {cur === 0 && <CodeView code={code} label="Исходный код" />}
          {shown.map((p, k) => (
            <div key={k} className="ast-pass">
              <div className="ast-step-title">
                Проход {k + 1}: разобрать «{show(p.text)}», правило preferDot дало {p.fixes.length} {p.fixes.length === 1 ? 'правку' : p.fixes.length >= 2 && p.fixes.length <= 4 ? 'правки' : 'правок'}
              </div>
              <CodeView
                code={p.text}
                marks={p.steps.map((s) => ({ range: s.fix.range, cls: s.applied ? 'ast-m-yes' : 'ast-m-no', title: `[${s.fix.range.join(', ')}] → '${s.fix.text}'` }))}
                label={`Код прохода ${k + 1}: зелёным — применённые правки, жёлтым — отложенные`}
              />
              {p.fixes.length > 0 ? (
                <>
                  <FixTable code={p.text} steps={p.steps} />
                  <div className="mg-out-row">
                    <span className="mg-out-label">результат:</span>
                    <code>{show(p.output)}</code>
                  </div>
                </>
              ) : (
                <p className="mg-verdict mg-good">Правок нет — цикл закончен.</p>
              )}
            </div>
          ))}
          <p className="viz-note">
            {cur === 0
              ? 'eslint --fix: разобрать текст, собрать правки всех правил, применить за один проход. Если хоть одна применилась — разобрать новый текст и повторить (не больше 10 проходов).'
              : done
                ? `Итог за ${passes.length} ${passes.length === 1 ? 'проход' : passes.length < 5 ? 'прохода' : 'проходов'}: ${show(passes[passes.length - 1].text)}.${passes[passes.length - 1].text.includes('[') ? " Что осталось в скобках, правило не трогает намеренно: a?.['b'] (пропала бы защита от undefined), a['b-c'] (не имя), a[name] (что внутри — неизвестно)." : ''}`
                : shown[cur - 1].steps.some((s) => !s.applied)
                  ? 'Отложенная правка касается применённой: ESLint не рискует и оставляет её на следующий проход — там позиции будут посчитаны по новому тексту.'
                  : 'Все правки прохода применены. ESLint всё равно разберёт результат ещё раз — вдруг правила найдут что-то новое.'}
          </p>
          <Legend items={[['ast-key-yes', 'правка применена'], ['ast-key-no', 'правка отложена']]} />
        </>
      )}
    </>
  );
}

/* ---------------- режим codemod: роли имени, правки, дерево до и после ---------------- */

type Migration = 'rename' | 'calls';
const CODEMOD_PRESETS: Record<Migration, string[]> = {
  rename: [
    "import { Btn, Icon } from 'ui-kit';\nconst a = Btn;\nfoo({ Btn });",
    "import { Btn, Icon } from 'ui-kit';\nimport { Btn as Other } from 'other';\nconst a = Btn;\nfoo(Btn, obj.Btn, { Btn: 1 }, { Btn });",
    "import { Btn as B } from 'ui-kit';\nconst Btn = 1;\nuse(B, Btn);",
  ],
  calls: ['oldApi(x, 2);', 'oldApi(a, b);\noldApi(b, a);\noldApi(1);\noldApi();', 'oldApi(1, 2, 3);\noldApi(...xs);\napi.oldApi(1, 2);\nconst keep = oldApi;'],
};
const CODEMOD_NAMES: Record<Migration, string[]> = {
  rename: ['три правки', 'все роли Btn', 'алиас Btn as B'],
  calls: ['oldApi(x, 2)', 'короткие ключи и пустые', 'что не меняется'],
};

/** Где в новом тексте оказался текст применённых правок */
function insertedRanges(code: string, fixes: Fix[]): [number, number][] {
  const { steps } = applyFixes(code, fixes);
  const out: [number, number][] = [];
  let shift = 0;
  for (const s of steps) {
    if (!s.applied) continue;
    const start = s.fix.range[0] + shift;
    out.push([start, start + s.fix.text.length]);
    shift += s.fix.text.length - (s.fix.range[1] - s.fix.range[0]);
  }
  return out;
}

const lineCol = (code: string, pos: number) => {
  const before = code.slice(0, pos).split('\n');
  return `${before.length}:${before[before.length - 1].length + 1}`;
};

function CodemodMode({ start = 'rename' }: { start?: Migration }) {
  const [mig, setMig] = useState<Migration>(start);
  const [code, setCode] = useState(CODEMOD_PRESETS[start][0]);
  const parsed = useParsed(code);
  const res = useMemo(() => {
    if (!parsed.ast) return null;
    const r = mig === 'rename' ? renameImport(parsed.ast, { source: 'ui-kit', from: 'Btn', to: 'Button' }) : replaceCalls(parsed.ast, code, { callee: 'oldApi', to: 'newApi', keys: ['a', 'b'] });
    const { output } = applyFixes(code, r.fixes);
    const ins = insertedRanges(code, r.fixes);
    const after = parse(output);
    const afterItems = flatten(after.ast);
    const afterMarks: Record<number, string> = {};
    for (const it of afterItems) if (it.id > 0 && ins.some(([a, b]) => a <= it.node.range[0] && it.node.range[1] <= b)) afterMarks[it.id] = 'ast-match';
    const beforeMarks: Record<number, string> = {};
    for (const it of parsed.items) {
      const role = r.roles.find((x: Role) => x.range.join() === it.node.range.join());
      if (role && it.id > 0) beforeMarks[it.id] = role.change ? 'ast-match' : 'ast-skipped';
    }
    return { ...r, output, ins, afterItems, afterMarks, beforeMarks };
  }, [parsed, code, mig]);
  const switchMig = (m: Migration) => {
    setMig(m);
    setCode(CODEMOD_PRESETS[m][0]);
  };
  return (
    <>
      <Chips<Migration>
        value={mig}
        onChange={switchMig}
        label="миграция"
        options={[
          ['rename', <code key="r">Btn → Button из 'ui-kit'</code>],
          ['calls', <code key="c">oldApi(a, b) → newApi({'{ a, b }'})</code>],
        ]}
      />
      <Presets items={CODEMOD_PRESETS[mig]} names={CODEMOD_NAMES[mig]} value={code} onPick={setCode} label="Файлы из урока" />
      <CodeInput value={code} onChange={setCode} label="Исходный файл" />
      {parsed.error || !res ? (
        parsed.error && <ErrorLine error={parsed.error} />
      ) : (
        <>
          <div className="ast-step-title">Что нашёл codemod в дереве</div>
          <CodeView code={code} ruler={false} marks={res.roles.map((r) => ({ range: r.range, cls: r.change ? 'ast-m-yes' : 'ast-m-no', title: r.why }))} label="Исходный файл: зелёным — что меняем, жёлтым — что оставляем" />
          <table className="mg-table">
            <thead>
              <tr>
                <th>где</th>
                <th>что</th>
                <th>менять?</th>
                <th>почему</th>
              </tr>
            </thead>
            <tbody>
              {res.roles.map((r, i) => (
                <tr key={i}>
                  <td>{lineCol(code, r.range[0])}</td>
                  <td>
                    <code>{show(slice(code, r.range))}</code>
                  </td>
                  <td className={r.change ? 'ast-ok' : 'ast-skip'}>{r.change ? 'да' : 'нет'}</td>
                  <td>{r.why}</td>
                </tr>
              ))}
              {res.roles.length === 0 && (
                <tr>
                  <td colSpan={4}>{mig === 'rename' ? 'имени Btn в файле нет' : 'вызовов oldApi нет'} — codemod ничего не меняет</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="ast-step-title">Правки «диапазон + текст»</div>
          <table className="mg-table">
            <thead>
              <tr>
                <th>диапазон</th>
                <th>вырезает</th>
                <th>на что меняем</th>
              </tr>
            </thead>
            <tbody>
              {res.fixes.map((f, i) => (
                <tr key={i}>
                  <td>
                    <code>[{f.range.join(', ')}]</code>
                  </td>
                  <td>
                    <code>{show(slice(code, f.range))}</code>
                  </td>
                  <td>
                    <code>{f.text}</code>
                  </td>
                </tr>
              ))}
              {res.fixes.length === 0 && (
                <tr>
                  <td colSpan={3}>правок нет — файл не изменится (а второй запуск на результате тоже ничего не найдёт: это идемпотентность)</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="ast-step-title">Результат: всё вне правок — буква в букву</div>
          <CodeView code={res.output} ruler={false} marks={res.ins.map((r) => ({ range: r, cls: 'ast-m-yes' }))} label="Файл после codemod: новый текст подсвечен" />
          <div className="ast-cols">
            <div>
              <div className="ast-col-title">Дерево до</div>
              <TreeView items={parsed.items} marks={res.beforeMarks} label="Дерево исходного файла" />
            </div>
            <div>
              <div className="ast-col-title">Дерево после (разобрано заново)</div>
              <TreeView items={res.afterItems} marks={res.afterMarks} label="Дерево результата" />
            </div>
          </div>
        </>
      )}
      <Legend items={[['ast-key-yes', 'меняем / новый текст'], ['ast-key-no', 'оставляем']]} />
    </>
  );
}

/* ---------------- режим «транспайлер»: стрелка → function ---------------- */

const TRANSPILE_PRESETS = [
  'const f = x => x + 1;',
  'const add = (a, b) => a + b;',
  'const curry = a => b => a + b;',
  'call(x => x + 1, 5);',
  'const o = { n: 5, later() { return [1, 2].map(x => x + this.n); } };',
];

function TranspileMode() {
  const [code, setCode] = useState('const curry = a => b => a + b;');
  const [cur, setCur] = useState(0);
  const parsed = useParsed(code);
  const total = useMemo(() => (parsed.ast ? arrowsToFunctions(parsed.ast, code).steps.filter((s) => !s.skipped).length : 0), [parsed, code]);
  const now = useMemo(() => (parsed.ast ? arrowsToFunctions(parsed.ast, code, cur) : null), [parsed, code, cur]);
  const change = (c: string) => {
    setCode(c);
    setCur(0);
  };
  if (!now || parsed.error) {
    return (
      <>
        <Presets items={TRANSPILE_PRESETS} value={code} onPick={change} label="Примеры кода" />
        <CodeInput value={code} onChange={change} label="Исходный код" />
        {parsed.error && <ErrorLine error={parsed.error} />}
      </>
    );
  }
  const items = flatten(now.ast);
  const out = generate(now.ast as never, code);
  const steps = arrowsToFunctions(parsed.ast!, code).steps;
  const last = steps.filter((s) => !s.skipped)[cur - 1];
  return (
    <>
      <Presets items={TRANSPILE_PRESETS} value={code} onPick={change} label="Примеры кода" />
      <CodeInput value={code} onChange={change} label="Исходный код" />
      <StepButtons cur={cur} last={total} setCur={setCur} nextLabel={total === 0 ? 'нечего переводить' : 'Перевести следующую стрелку'} />
      <div className="ast-cols">
        <div>
          <div className="ast-col-title">{cur === 0 ? 'Дерево после парсера' : `Дерево после ${cur} из ${total} замен`}</div>
          <TreeView items={items} ranges={cur === 0} label="Дерево; новые узлы подсвечены" />
        </div>
        <div>
          <div className="ast-col-title">Замены (обход снизу вверх)</div>
          <ol className="ast-steps">
            {steps.map((s, i) => (
              <li key={i} className={s.skipped ? 'ast-skip' : i < cur ? 'ast-ok' : ''}>
                <code>{s.before}</code>
                {s.skipped ? ` — ${s.skipped}` : (
                  <>
                    {' '}
                    → <code>{s.after}</code>
                    {s.bind && <em> (в теле есть this — оборачиваем .bind(this))</em>}
                  </>
                )}
              </li>
            ))}
            {steps.length === 0 && <li>Стрелок нет — трансформации нечего делать, генератор напечатает то же самое.</li>}
          </ol>
          <div className="ast-col-title">Генератор: дерево → текст</div>
          <CodeView code={out} ruler={false} label="Код, напечатанный генератором по текущему дереву" />
        </div>
      </div>
      <p className="viz-note">
        {cur === 0
          ? 'Обход идёт «сначала дети, потом узел», поэтому первой переводится самая вложенная стрелка. Генератор печатает дерево целиком — пробелы и переносы исходника он не помнит.'
          : last?.bind
            ? 'Стрелка брала this снаружи, у function он свой — без .bind(this) внутри map получилось бы NaN. Babel решает так же, только кладёт this в переменную _this.'
            : 'Узел ArrowFunctionExpression заменён новым объектом FunctionExpression: params переложены как есть, тело-выражение обёрнуто в BlockStatement с ReturnStatement. Новые узлы подсвечены.'}
      </p>
      <Legend items={[['ast-key-new', 'новый узел, созданный трансформацией']]} />
    </>
  );
}

/* ---------------- обёртка ---------------- */

export type AstMode = 'tree' | 'walk' | 'selector' | 'fix' | 'codemod' | 'transpile';

const TITLES: Record<AstMode, string> = {
  tree: 'Код → токены → дерево: щёлкните по символу или по узлу',
  walk: 'Обход в глубину: вход и выход каждого узла',
  selector: 'Селекторы ESLint: какие узлы отберёт запись',
  fix: 'eslint --fix: правки, lastPos и повторные проходы',
  codemod: 'Codemod: роли имени в дереве, правки и результат',
  transpile: 'Транспайлер: стрелка → function на дереве',
};

const NOTES: Partial<Record<AstMode, ReactNode>> = {
  transpile: 'Узлы названы по стандарту ESTree (Literal), у Babel то же число называется NumericLiteral — устройство одинаковое.',
};

export function AstViz({ mode, title, migration }: { mode: AstMode; title?: string; migration?: Migration }) {
  return (
    <figure className="viz mg-viz ast-viz">
      <figcaption className="viz-title">{title ?? TITLES[mode]}</figcaption>
      {mode === 'tree' && <TreeMode />}
      {mode === 'walk' && <WalkMode />}
      {mode === 'selector' && <SelectorMode />}
      {mode === 'fix' && <FixMode />}
      {mode === 'codemod' && <CodemodMode start={migration} />}
      {mode === 'transpile' && <TranspileMode />}
      <p className="mg-small">
        Схема, а не снимок экрана: дерево строит настоящий парсер acorn (на нём основан espree внутри ESLint), код можно править. {NOTES[mode]}
      </p>
    </figure>
  );
}
