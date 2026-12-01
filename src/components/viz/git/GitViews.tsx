import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Inline } from '../../Inline';
import {
  BISECT_CULPRIT,
  BISECT_GIT_PICKS,
  BISECT_HISTORY,
  GIT_OBJECTS,
  GIT_SCENARIOS,
  OBJECT_COMMANDS,
  SUPPORTED,
  areasSteps,
  bisectState,
  estimateSteps,
  isBad,
  layout,
  refsAt,
  run,
  scenarioFrames,
  statusXY,
  type GRepo,
  type GitScenarioName,
  type RunResult,
} from './git';

const COL = 62;
const ROW = 74;
const PAD_X = 30;
const PAD_TOP = 58;
const R = 15;

/** Граф коммитов: кружок — коммит, линия — ссылка на родителя, плашки — ветки и теги */
function CommitGraph({ repo, created }: { repo: GRepo; created: string[] }) {
  const g = layout(repo);
  const headBranch = 'branch' in repo.head ? repo.head.branch : null;
  const pos = (n: { x: number; y: number }) => ({ cx: PAD_X + n.x * COL, cy: PAD_TOP + n.y * ROW });
  const labelsOf = (n: (typeof g.nodes)[number]) => {
    const labels = n.labels.map((l) => (l === headBranch ? `HEAD → ${l}` : l));
    if (n.head && !headBranch) labels.unshift('HEAD (отсоединён)');
    return labels;
  };
  // Границы рисунка с учётом плашек: длинное имя ветки у крайнего коммита не должно обрезаться
  let minX = 0;
  let maxX = PAD_X * 2 + (Math.max(g.nodes.length, 4) - 1) * COL;
  let minY = 0;
  for (const n of g.nodes) {
    const { cx, cy } = pos(n);
    const ls = labelsOf(n);
    const half = Math.max(R, ...ls.map((l) => l.length * 3.3 + 6));
    minX = Math.min(minX, cx - half - 4);
    maxX = Math.max(maxX, cx + half + 4);
    if (ls.length) minY = Math.min(minY, cy - R - 26 - (ls.length - 1) * 19);
  }
  const width = maxX - minX;
  const height = PAD_TOP + (Math.max(g.lanes, 1) - 1) * ROW + 34 - minY;
  return (
    <div className="viz-scroll">
      <svg viewBox={`${minX} ${minY} ${width} ${height}`} width={width} height={height} style={{ width, maxWidth: 'none' }} role="img" aria-label={`Граф коммитов: ${g.nodes.map((n) => n.id).join(', ')}`}>
        {g.edges.map(({ from, to }) => {
          const a = pos(from);
          const b = pos(to);
          const d = a.cy === b.cy ? `M${a.cx},${a.cy} L${b.cx},${b.cy}` : `M${a.cx},${a.cy} C${(a.cx + b.cx) / 2},${a.cy} ${(a.cx + b.cx) / 2},${b.cy} ${b.cx},${b.cy}`;
          return <path key={`${from.id}-${to.id}`} d={d} className={`git-edge ${to.live ? '' : 'git-dead'}`} />;
        })}
        {g.nodes.map((n) => {
          const { cx, cy } = pos(n);
          const labels = labelsOf(n);
          return (
            <g key={n.id} className={`git-node git-lane-${repo.commits[n.id].lane % 5} ${n.live ? '' : 'git-dead'} ${created.includes(n.id) ? 'git-new' : ''} ${n.head ? 'git-head' : ''}`}>
              <circle cx={cx} cy={cy} r={R} />
              <text x={cx} y={cy + 4} className="git-node-id">
                {n.id}
              </text>
              {labels.map((l, i) => (
                <g key={l} className={`git-ref ${l.startsWith('HEAD') ? 'git-ref-head' : ''} ${l.startsWith('🏷') ? 'git-ref-tag' : ''}`}>
                  <rect x={cx - l.length * 3.3 - 6} y={cy - R - 22 - i * 19} width={l.length * 6.6 + 12} height={17} rx={8} />
                  <text x={cx} y={cy - R - 10 - i * 19}>
                    {l}
                  </text>
                </g>
              ))}
              {!n.live && (
                <text x={cx} y={cy + R + 14} className="git-dead-note">
                  нет ссылок
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function TermLines({ cmd, res }: { cmd: string; res: RunResult }) {
  return (
    <>
      <div className="term-cmd">
        <span className="term-prompt">$ </span>
        {cmd}
      </div>
      {res.out.map((l, i) => (
        <div key={i} className={`term-out ${res.error ? 'git-term-error' : ''}`}>
          {l}
        </div>
      ))}
    </>
  );
}

/**
 * Граф коммитов по шагам сценария урока и песочница: после любого шага можно ввести свою команду.
 * Файлы не моделируются — только коммиты, ветки, HEAD и reflog.
 */
export function GitGraphViz({ scenarios, title }: { scenarios: GitScenarioName[]; title?: string }) {
  const [name, setName] = useState<GitScenarioName>(scenarios[0]);
  const scenario = GIT_SCENARIOS[name];
  const frames = useMemo(() => scenarioFrames(scenario), [scenario]);
  const [cur, setCur] = useState(0);
  const [extra, setExtra] = useState<{ cmd: string; res: RunResult }[]>([]);
  const [input, setInput] = useState('');

  const frame = frames[cur];
  const shown = extra.at(-1) ?? { cmd: frame.cmd, res: frame.res };
  const repo = shown.res.repo;
  const last = frames.length - 1;

  const go = (i: number) => {
    setCur(i);
    setExtra([]);
  };
  const pick = (n: GitScenarioName) => {
    setName(n);
    setCur(0);
    setExtra([]);
  };
  const submit = () => {
    const cmd = input.trim();
    if (!cmd) return;
    const res = run(repo, cmd.startsWith('git ') ? cmd : `git ${cmd}`);
    setExtra((e) => [...e, { cmd: cmd.startsWith('git ') ? cmd : `git ${cmd}`, res }]);
    setInput('');
  };

  const termRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = termRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [cur, extra.length, name]);

  const history = [...frames.slice(1, cur + 1).map((f) => ({ cmd: f.cmd, res: f.res })), ...extra];

  return (
    <figure className="viz git-viz">
      <figcaption className="viz-title">{title ?? `Граф коммитов: ${scenario.title}`}</figcaption>
      {scenarios.length > 1 && (
        <div className="git-chips" role="group" aria-label="Сценарий">
          {scenarios.map((s) => (
            <button key={s} className={`chip ${s === name ? 'active' : ''}`} aria-pressed={s === name} onClick={() => pick(s)}>
              {GIT_SCENARIOS[s].title}
            </button>
          ))}
        </div>
      )}
      <div className="term-controls">
        <button className="btn" onClick={() => go(cur - 1)} disabled={cur === 0 && !extra.length} aria-label="Предыдущий шаг">
          ◀
        </button>
        {cur < last ? (
          <button className="btn btn-primary" onClick={() => go(cur + 1)}>
            ▶ {frames[cur + 1].cmd}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => go(0)}>
            ↺ Сначала
          </button>
        )}
        <span className="term-progress" aria-live="polite">
          шаг {cur} из {last}
          {extra.length ? ` + ваши команды: ${extra.length}` : ''}
        </span>
      </div>
      <CommitGraph repo={repo} created={shown.res.created} />
      <div className="term-window git-term">
        <div className="term-body" ref={termRef} tabIndex={0} aria-label="Команды и вывод">
          {cur === 0 && !extra.length && <div className="term-comment"># подготовка: {scenario.setup.join(' && ')}</div>}
          {history.map((h, i) => (
            <TermLines key={i} cmd={h.cmd} res={h.res} />
          ))}
        </div>
      </div>
      <form
        className="git-input"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input className="viz-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="своя команда, например git commit -m X" aria-label="Своя команда git" spellCheck={false} autoCapitalize="off" />
        <button className="btn" type="submit">
          Выполнить
        </button>
      </form>
      <p className="viz-note">
        {extra.length ? 'Вы ведёте историю сами. «◀» или «Сначала» вернут сценарий урока.' : <Inline text={frame.note} />}
      </p>
      <details className="git-help">
        <summary>Что понимает песочница</summary>
        <p>
          {SUPPORTED.map((s) => (
            <code key={s}>{s}</code>
          ))}
        </p>
        <p>
          Ревизии: имя ветки, тега или коммита, <code>HEAD</code>, <code>ORIG_HEAD</code>, <code>HEAD~2</code>, <code>HEAD@{'{1}'}</code>. Это схема, а не настоящий git: имена коммитов — буквы
          вместо хешей, копии получают штрих (<code>F1′</code>), файлов и конфликтов нет. Пунктир — коммит, на который не указывает ни одна ветка: в <code>git log</code> его нет, но он
          лежит в хранилище и виден в <code>git reflog</code>.
        </p>
      </details>
    </figure>
  );
}

/** Подозреваемые bisect на истории из лабы 25/04: вес, расстояние, вердикты */
export function BisectViz() {
  const [checks, setChecks] = useState<{ id: string; bad: boolean; left: number }[]>([]);
  const bad = [...checks].reverse().find((c) => c.bad)?.id ?? '962ed67';
  const goods = ['3f6ccc0', ...checks.filter((c) => !c.bad).map((c) => c.id)];
  const state = bisectState(BISECT_HISTORY, bad, goods);
  const all = state.suspects.length;
  const done = all === 1;
  const suspect = new Set(state.suspects.map((s) => s.id));
  const byId = new Map(state.suspects.map((s) => [s.id, s]));
  const gitPick = state.best.includes(BISECT_GIT_PICKS[checks.length]) ? BISECT_GIT_PICKS[checks.length] : state.best[0];

  const test = (id: string) => {
    if (done || !suspect.has(id) || checks.some((k) => k.id === id)) return;
    const verdict = isBad(BISECT_HISTORY, id);
    const next = bisectState(BISECT_HISTORY, verdict ? id : bad, verdict ? goods : [...goods, id]).suspects.length;
    setChecks((c) => [...c, { id, bad: verdict, left: next }]);
  };

  const W = 60;
  const pos = (i: number, lane: number) => ({ x: 28 + i * W, y: 46 + lane * 70 });
  const index = new Map(BISECT_HISTORY.map((c, i) => [c.id, i]));
  const width = 56 + (BISECT_HISTORY.length - 1) * W;
  const msg = (id: string) => BISECT_HISTORY.find((c) => c.id === id)!.msg;

  return (
    <figure className="viz git-viz">
      <figcaption className="viz-title">git bisect на истории из лабы: кто остаётся под подозрением</figcaption>
      <div className="term-controls">
        <button className="btn btn-primary" onClick={() => test(gitPick)} disabled={done}>
          ▶ Проверить, что предложил бы git{!done && `: ${gitPick}`}
        </button>
        <button className="btn" onClick={() => setChecks((c) => c.slice(0, -1))} disabled={!checks.length}>
          ◀ Отменить
        </button>
        <button className="btn" onClick={() => setChecks([])} disabled={!checks.length}>
          ↺ Сначала
        </button>
        <span className="term-progress" aria-live="polite">
          подозреваемых {all} · проверок {checks.length}
          {!done && ` · git: roughly ${estimateSteps(all)} step${estimateSteps(all) === 1 ? '' : 's'}`}
        </span>
      </div>
      <div className="viz-scroll">
        <svg viewBox={`0 0 ${width} 170`} width={width} height={170} style={{ width, maxWidth: 'none' }} role="img" aria-label="История с веткой cache и слиянием">
          {BISECT_HISTORY.flatMap((c, i) =>
            c.parents.map((p) => {
              const a = pos(index.get(p)!, BISECT_HISTORY[index.get(p)!].lane);
              const b = pos(i, c.lane);
              const d = a.y === b.y ? `M${a.x},${a.y} L${b.x},${b.y}` : `M${a.x},${a.y} C${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`;
              return <path key={`${p}-${c.id}`} d={d} className="git-edge" />;
            }),
          )}
          {BISECT_HISTORY.map((c, i) => {
            const { x, y } = pos(i, c.lane);
            const s = byId.get(c.id);
            const check = checks.find((k) => k.id === c.id);
            const cls = done && c.id === bad ? 'bis-answer' : check ? (check.bad ? 'bis-bad' : 'bis-good') : s ? (state.best.includes(c.id) ? 'bis-best' : 'bis-suspect') : 'bis-out';
            return (
              <g key={c.id} className={`bis-node ${cls}`} onClick={() => test(c.id)} role={s && !done ? 'button' : undefined} aria-label={`${c.id} ${c.msg}`}>
                <title>{`${c.id} ${c.msg}`}</title>
                <circle cx={x} cy={y} r={13} />
                <text x={x} y={y + 4} className="bis-mark">
                  {check ? (check.bad ? '✗' : '✓') : s && !done ? s.weight : ''}
                </text>
                <text x={x} y={y + 28} className="bis-hash">
                  {c.id}
                </text>
                {c.id === '962ed67' && (
                  <text x={x} y={y - 20} className="bis-tag">
                    main
                  </text>
                )}
                {c.id === '3f6ccc0' && (
                  <text x={x} y={y - 20} className="bis-tag">
                    v1.0.0
                  </text>
                )}
              </g>
            );
          })}
          <text x={pos(5, 1).x - 14} y={pos(5, 1).y + 46} className="bis-lane">
            ветка cache
          </text>
        </svg>
      </div>
      {done ? (
        <p className="viz-note">
          <b>
            {bad} is the first bad commit
          </b>{' '}
          — {msg(bad)}. Проверок: {checks.length}, в худшем случае для десяти подозреваемых нужно ⌈log₂ 10⌉ = 4.
          {bad !== BISECT_CULPRIT && ' (Странно: ответ не совпал с виновником. Сообщите об ошибке.)'}
        </p>
      ) : (
        <table className="bis-table">
          <thead>
            <tr>
              <th>коммит</th>
              <th>вес</th>
              <th>{all} − вес</th>
              <th>расстояние</th>
            </tr>
          </thead>
          <tbody>
            {state.suspects.map((s) => (
              <tr key={s.id} className={state.best.includes(s.id) ? 'bis-row-best' : ''}>
                <td>
                  <button className="bis-row-btn" onClick={() => test(s.id)}>
                    <code>{s.id}</code> {msg(s.id)}
                  </button>
                </td>
                <td>{s.weight}</td>
                <td>{all - s.weight}</td>
                <td>
                  <b>{s.distance}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {checks.length > 0 && (
        <ol className="bis-log">
          {checks.map((k) => (
            <li key={k.id}>
              <code>{k.id}</code> {msg(k.id)} — {k.bad ? <span className="bis-bad-text">плохой</span> : <span className="bis-good-text">хороший</span>}, осталось {k.left}
            </li>
          ))}
        </ol>
      )}
      <p className="viz-note">
        Цифра в кружке — вес (сколько подозреваемых достижимо от коммита). Обведённые — с наибольшим расстоянием: их проверка отсеет больше всего в худшем исходе. Нажмите на любого
        подозреваемого, чтобы проверить его вместо git: баг сидит в <code>3be55a7</code> и во всех его потомках, вердикт определяется этим. Серые — уже вне подозрений.
      </p>
    </figure>
  );
}

const showFile = (v: string | null) => (v === null ? 'файла нет' : v);

/** Содержимое app.js в рабочей папке, индексе и последнем коммите по шагам CodeSteps урока 25/01 */
export function GitAreasViz() {
  const steps = useMemo(() => areasSteps(), []);
  const [cur, setCur] = useState(0);
  const s = steps[cur];
  const status = statusXY(s.head, s.index, s.work);
  const last = steps.length - 1;
  const areas = [
    { key: 'work' as const, title: 'Рабочая папка', sub: 'файл на диске', value: s.work },
    { key: 'index' as const, title: 'Индекс', sub: 'войдёт в следующий коммит', value: s.index },
    { key: 'head' as const, title: 'Репозиторий (HEAD)', sub: 'последний коммит', value: s.head },
  ];
  return (
    <figure className="viz git-viz">
      <figcaption className="viz-title">Три версии app.js: папка, индекс, коммит</figcaption>
      <div className="term-controls">
        <button className="btn" onClick={() => setCur(cur - 1)} disabled={cur === 0} aria-label="Предыдущий шаг">
          ◀
        </button>
        {cur < last ? (
          <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
            ▶ {steps[cur + 1].cmd}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => setCur(0)}>
            ↺ Сначала
          </button>
        )}
        <span className="term-progress">
          шаг {cur} из {last}
        </span>
      </div>
      <div className="git-areas">
        {areas.map((a, i) => (
          <div key={a.key} className={`git-area ${s.changed.includes(a.key) ? 'git-area-changed' : ''}`}>
            <div className="git-area-title">
              {a.title}
              <span>{a.sub}</span>
            </div>
            <pre className={a.value === null ? 'git-area-empty' : ''}>{showFile(a.value)}</pre>
            {i < 2 && (
              <div className="git-area-cmp" title={i === 0 ? 'второй столбец статуса: папка против индекса' : 'первый столбец статуса: индекс против HEAD'}>
                {i === 0 ? 'Y' : 'X'}: {(i === 0 ? status[1] : status[0])?.trim() || '·'}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="git-status-line">
        <code>git status --short</code> → <code className="git-status">{status ? `${status} app.js` : '(пусто)'}</code>
      </div>
      <p className="viz-note">
        <Inline text={s.note} /> Буква X сравнивает индекс с коммитом, Y — папку с индексом; «·» — различий нет (в выводе git это пробел).
      </p>
    </figure>
  );
}

// Координаты объектов: столбцы ссылок, коммитов, корневых деревьев, деревьев src и blob-ов
const OBJ_POS: Record<string, { x: number; y: number }> = {
  f1387f3: { x: 180, y: 50 },
  '83e78f3': { x: 180, y: 220 },
  '96b5765': { x: 320, y: 50 },
  '4ddcf30': { x: 320, y: 220 },
  '465e6a4': { x: 460, y: 50 },
  '6bf39f8': { x: 460, y: 220 },
  '32926e2': { x: 600, y: 50 },
  ce01362: { x: 600, y: 135 },
  e14c4f2: { x: 600, y: 220 },
};
const OW = 112;
const OH = 44;

/** Объекты .git после каждой команды CodeSteps урока 25/02; клик по объекту — что напечатает git cat-file -p */
export function GitObjectsViz() {
  const [cur, setCur] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const step = cur; // 0 — ничего не выполнено, n — выполнены первые n команд
  const present = GIT_OBJECTS.filter((o) => o.step <= step);
  const refs = refsAt(step);
  const ids = new Set(present.map((o) => o.id));
  const selected = open && ids.has(open) ? GIT_OBJECTS.find((o) => o.id === open)! : null;
  const counts = (['blob', 'tree', 'commit'] as const).map((t) => `${present.filter((o) => o.type === t).length} ${t}`).join(' · ');
  const refY: Record<string, number> = { HEAD: 30, main: 110, dev: 190 };
  const edge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const x1 = a.x + OW / 2;
    const x2 = b.x - OW / 2;
    if (a.x === b.x) return `M${a.x},${a.y + OH / 2} L${b.x},${b.y - OH / 2 - 4}`;
    return `M${x1},${a.y} C${(x1 + x2) / 2},${a.y} ${(x1 + x2) / 2},${b.y} ${x2 - 4},${b.y}`;
  };
  return (
    <figure className="viz git-viz">
      <figcaption className="viz-title">Объекты в .git/objects после каждой команды</figcaption>
      <div className="term-controls">
        <button className="btn" onClick={() => setCur(cur - 1)} disabled={cur === 0} aria-label="Предыдущий шаг">
          ◀
        </button>
        {cur < OBJECT_COMMANDS.length ? (
          <button className="btn btn-primary" onClick={() => setCur(cur + 1)}>
            ▶ {OBJECT_COMMANDS[cur]}
          </button>
        ) : (
          <button className="btn btn-primary" onClick={() => setCur(0)}>
            ↺ Сначала
          </button>
        )}
        <span className="term-progress" aria-live="polite">
          {present.length ? counts : 'объектов нет'}
        </span>
      </div>
      <div className="viz-scroll">
        <svg viewBox="0 0 670 260" width={670} height={260} style={{ width: 670, maxWidth: 'none' }} role="img" aria-label="Граф объектов git">
          <defs>
            <marker id="git-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" className="git-arrow" />
            </marker>
          </defs>
          {['ссылки', 'commit', 'tree (корень)', 'tree src', 'blob'].map((t, i) => (
            <text key={t} x={i === 0 ? 40 : 180 + (i - 1) * 140} y={14} className="obj-col">
              {t}
            </text>
          ))}
          {present.flatMap((o) => o.links.map((l) => <path key={`${o.id}-${l}`} d={edge(OBJ_POS[o.id], OBJ_POS[l])} className="obj-edge" markerEnd="url(#git-arrow)" />))}
          {step >= 5 && (
            <>
              <path d={`M40,${refY.HEAD + 12} L40,${refY.main - 16}`} className="obj-edge" markerEnd="url(#git-arrow)" />
              {refs.map((r) => (
                <path key={r.name} d={`M74,${refY[r.name]} C120,${refY[r.name]} 90,${OBJ_POS[r.target].y} ${180 - OW / 2 - 4},${OBJ_POS[r.target].y}`} className="obj-edge obj-ref-edge" markerEnd="url(#git-arrow)" />
              ))}
            </>
          )}
          {(
            <g className="obj-ref">
              <rect x={6} y={refY.HEAD - 12} width={68} height={24} rx={6} />
              <text x={40} y={refY.HEAD + 4}>
                HEAD
              </text>
            </g>
          )}
          {refs.map((r) => (
            <g key={r.name} className="obj-ref">
              <rect x={6} y={refY[r.name] - 14} width={68} height={28} rx={6} />
              <text x={40} y={refY[r.name] + 4}>
                {r.name}
              </text>
            </g>
          ))}
          {present.map((o) => {
            const p = OBJ_POS[o.id];
            return (
              <g
                key={o.id}
                className={`obj-node obj-${o.type} ${o.step === step ? 'obj-new' : ''} ${open === o.id ? 'obj-open' : ''}`}
                onClick={() => setOpen(open === o.id ? null : o.id)}
                role="button"
                tabIndex={0}
                aria-label={`${o.type} ${o.id}: ${o.label}`}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpen(open === o.id ? null : o.id)}
              >
                <rect x={p.x - OW / 2} y={p.y - OH / 2} width={OW} height={OH} rx={7} />
                <text x={p.x} y={p.y - 4} className="obj-id">
                  {o.type} {o.id}
                </text>
                <text x={p.x} y={p.y + 13} className="obj-label">
                  {o.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {selected ? (
        <div className="term-window git-term">
          <div className="term-body">
            <div className="term-cmd">
              <span className="term-prompt">$ </span>git cat-file -p {selected.id}
            </div>
            {selected.body.map((l, i) => (
              <div key={i} className="term-out">
                {l || ' '}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <p className="viz-note">
        {step === 0 && 'Пустой репозиторий. Нажимайте «▶» — команды те же, что в разборе выше.'}
        {step > 0 && ['Файл только в папке: в хранилище ничего не записано.', 'git add записал blob с содержимым hello.', 'Опять только рабочая папка.', 'Второй blob. Деревьев ещё нет: их строят при коммите.', 'Коммит: дерево src, корневое дерево и сам коммит. HEAD указывает на ветку main, main — на коммит.', 'Правка только в папке.', 'Четыре новых объекта. README.md не менялся — оба корня ссылаются на один blob ce01362.', 'Ни одного нового объекта: ветка dev — это файл со ссылкой на тот же коммит.'][step - 1]}{' '}
        Нажмите на объект — внизу появится то, что печатает <code>git cat-file -p</code>. Хеши настоящие, сокращены до 7 знаков. Подсвечены объекты, созданные последней командой.
      </p>
    </figure>
  );
}
