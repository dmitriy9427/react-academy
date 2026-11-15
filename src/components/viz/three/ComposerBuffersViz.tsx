import { useId, useMemo, useState } from "react";
import {
  DRAWS_INTO,
  lintPipeline,
  traceComposer,
  type Buf,
  type Kind,
  type Problem,
  type TraceStep,
} from "./composer";

// EffectComposer по шагам: слева список проходов (порядок, enabled, needsSwap), справа два буфера rt1/rt2, текущий
// проход и экран. Стрелки — откуда проход читает и куда рисует; слева — обмен буферов. Модель — composer.ts, сверена
// с настоящим EffectComposer r187 (composer.test.ts), включая неверный needsSwap.

type VizPass = {
  id: number;
  kind: Kind;
  note: string;
  adds: string;
  needsSwap: boolean;
  enabled: boolean;
};
type Preset = "bloom" | "grain" | "full" | "broken";

const CLS: Partial<Record<Kind, string>> = {
  render: "RenderPass",
  bloom: "UnrealBloomPass",
  effect: "ShaderPass",
  output: "OutputPass",
  fxaa: "FXAAPass",
};
const ADDS: Partial<Record<Kind, string>> = {
  render: "сцена",
  bloom: "свечение",
  output: "sRGB",
  fxaa: "FXAA",
};

let nextId = 1;
function mk(kind: Kind, note = ""): VizPass {
  return {
    id: nextId++,
    kind,
    note,
    adds: kind === "effect" ? note : ADDS[kind]!,
    needsSwap: DRAWS_INTO[kind] === "write",
    enabled: true,
  };
}
const PRESETS: { id: Preset; label: string; make: () => VizPass[] }[] = [
  {
    id: "bloom",
    label: "Render, Bloom, Output",
    make: () => [mk("render"), mk("bloom"), mk("output")],
  },
  {
    id: "grain",
    label: "Render, зерно, виньетка, Output",
    make: () => [
      mk("render"),
      mk("effect", "зерно"),
      mk("effect", "виньетка"),
      mk("output"),
    ],
  },
  {
    id: "full",
    label: "Всё вместе",
    make: () => [
      mk("render"),
      mk("bloom"),
      mk("effect", "зерно"),
      mk("output"),
      mk("fxaa"),
    ],
  },
  {
    id: "broken",
    label: "С ошибками",
    make: () => [mk("render"), mk("fxaa"), mk("output"), mk("bloom")],
  },
];

const name = (p: VizPass) =>
  CLS[p.kind]! + (p.kind === "effect" ? ` · ${p.note}` : "");
const show = (c: string[] | null) => (c && c.length ? c.join(" + ") : "пусто");

function lintText(pr: Problem, passes: VizPass[]) {
  const at = pr.index >= 0 ? `проход ${pr.index + 1}: ` : "";
  const p = passes[pr.index];
  switch (pr.rule) {
    case "render-first":
      return `${at}первым должен идти RenderPass, иначе ${name(p)} обрабатывает пустой буфер.`;
    case "no-output":
      return "Нет включённого OutputPass: на экран уходят линейные числа без тон-маппинга и sRGB — картинка темнее и пересвечена.";
    case "two-outputs":
      return `${at}второй OutputPass — тон-маппинг и перевод в sRGB применятся дважды.`;
    case "linear-after-output":
      return `${at}${name(p)} после OutputPass: он работает с линейными HDR-числами, а после тон-маппинга ничего ярче 1 уже нет.`;
    case "fxaa-before-output":
      return `${at}FXAAPass до OutputPass: FXAA считают по готовой sRGB-картинке, его место — после вывода.`;
  }
}

function explain(s: TraceStep, p: VizPass, next: TraceStep | undefined) {
  const head = `${name(p)} получил read = ${s.read}, write = ${s.write}. `;
  if (s.toScreen)
    return (
      head +
      `Это последний включённый проход: композер ставит ему renderToScreen = true, и он рисует прямо в холст: «${show(s.screen)}».`
    );
  const into = DRAWS_INTO[p.kind];
  const after = next
    ? `Следующий проход прочтёт ${next.read}: «${show(next.input)}».`
    : "";
  if (into === "read") {
    const base = `Он рисует прямо в readBuffer (${s.read}), не в writeBuffer: «${show(s.output)}». `;
    return p.needsSwap
      ? head +
          base +
          `Но needsSwap = true: буферы меняются местами, и картинка осталась в буфере, который больше не читают. ` +
          after
      : head + base + `needsSwap = false: обмена нет. ` + after;
  }
  const base = `Он рисует новую картинку в writeBuffer (${s.write}): «${show(s.output)}». `;
  return p.needsSwap
    ? head +
        base +
        `needsSwap = true: после прохода буферы меняются местами. ` +
        after
    : head +
        base +
        `Но needsSwap = false: обмена нет, и его работа пропала. ` +
        after;
}

// геометрия схемы
const VB_W = 600;
const VB_H = 240;
const BX = 44;
const BW = 180;
const BH = 84;
const BY: Record<Buf, number> = { rt1: 14, rt2: 146 };
const PX = 290;
const PW = 130;
const PY = 88;
const PH = 68;
const SX = 476;
const SW = 118;

/** Перенос текста по словам: не длиннее max символов в строке. */
function wrap(text: string, max: number) {
  const lines: string[] = [];
  let cur = "";
  for (const w of text.split(" ")) {
    if (cur && (cur + " " + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + " " + w : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function ComposerBuffersViz({ title }: { title?: string }) {
  const [preset, setPreset] = useState<Preset>("bloom");
  const [passes, setPasses] = useState<VizPass[]>(() => PRESETS[0].make());
  const [step, setStep] = useState(0); // 0 — до первого прохода, k — после k-го включённого
  const uid = useId().replace(/:/g, "");

  const trace = useMemo(
    () =>
      traceComposer(
        passes.map((p) => ({
          name: name(p),
          kind: p.kind,
          adds: p.adds,
          needsSwap: p.needsSwap,
          enabled: p.enabled,
        })),
      ),
    [passes],
  );
  const problems = useMemo(() => lintPipeline(passes), [passes]);
  const n = trace.length;
  const k = Math.min(step, n);
  const cur = k > 0 ? trace[k - 1] : null;
  const curPass = cur ? passes[cur.index] : null;

  const update = (next: VizPass[]) => {
    setPasses(next);
    setStep((s) => Math.min(s, next.filter((p) => p.enabled).length));
  };
  const loadPreset = (id: Preset) => {
    setPreset(id);
    setPasses(PRESETS.find((p) => p.id === id)!.make());
    setStep(0);
  };
  const patch = (i: number, ch: Partial<VizPass>) =>
    update(passes.map((p, j) => (j === i ? { ...p, ...ch } : p)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= passes.length) return;
    const next = passes.slice();
    [next[i], next[j]] = [next[j], next[i]];
    update(next);
  };

  // состояние буферов, которое показываем: после шага k (или пустое до начала)
  const buffers: Record<Buf, string[]> = cur
    ? cur.buffers
    : { rt1: [], rt2: [] };
  const screen = cur ? cur.screen : null;
  const role = (b: Buf) =>
    cur ? (cur.read === b ? "read" : "write") : b === "rt2" ? "read" : "write";
  const swapNow = !!(cur && curPass && curPass.needsSwap && !cur.toScreen);

  const mismatches = trace.filter((t) => t.mismatch);

  // стрелки текущего шага
  const bufMid = (b: Buf) => BY[b] + BH / 2;
  const arrows: {
    d: string;
    cls: string;
    label: string;
    lx: number;
    ly: number;
  }[] = [];
  if (cur) {
    const ry = bufMid(cur.read);
    arrows.push({
      d: `M ${BX + BW} ${ry - 8} L ${PX} ${PY + 22}`,
      cls: "cb-arrow-read",
      label: "читает",
      lx: (BX + BW + PX) / 2,
      ly: Math.min(ry - 8, PY + 22) - 6 + (cur.read === "rt2" ? 30 : 0),
    });
    if (cur.drawnInto === "screen") {
      arrows.push({
        d: `M ${PX + PW} ${PY + PH / 2} L ${SX} ${PY + PH / 2}`,
        cls: "cb-arrow-write",
        label: "на экран",
        lx: (PX + PW + SX) / 2,
        ly: PY + PH / 2 - 8,
      });
    } else {
      const wy = bufMid(cur.drawnInto);
      arrows.push({
        d: `M ${PX} ${PY + PH - 18} L ${BX + BW} ${wy + 10}`,
        cls: cur.mismatch ? "cb-arrow-bad" : "cb-arrow-write",
        label: cur.drawnInto === cur.read ? "дорисовывает" : "пишет",
        lx: (BX + BW + PX) / 2,
        ly:
          Math.max(PY + PH - 18, wy + 10) +
          14 -
          (cur.drawnInto === "rt1" ? 40 : 0),
      });
    }
  }

  return (
    <figure className="viz composer-buffers-viz">
      <figcaption className="viz-title">
        {title ?? "EffectComposer по шагам: два буфера и обмен"}
      </figcaption>
      <div className="mp-tabs" role="tablist">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={preset === p.id}
            className={`btn btn-ghost ${preset === p.id ? "active" : ""}`}
            onClick={() => loadPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="cb-body">
        <ol className="cb-list" aria-label="Проходы композера по порядку">
          {passes.map((p, i) => {
            const active = cur?.index === i;
            const stepNo = trace.findIndex((t) => t.index === i) + 1;
            return (
              <li
                key={p.id}
                className={`cb-row ${active ? "active" : ""} ${p.enabled ? "" : "off"}`}
              >
                <span className="cb-num">{i + 1}</span>
                <span className="cb-move">
                  <button
                    className="btn btn-ghost"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label={`Поднять ${name(p)}`}
                  >
                    ↑
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={() => move(i, 1)}
                    disabled={i === passes.length - 1}
                    aria-label={`Опустить ${name(p)}`}
                  >
                    ↓
                  </button>
                </span>
                <label className="cb-check">
                  <input
                    type="checkbox"
                    checked={p.enabled}
                    onChange={(e) => patch(i, { enabled: e.target.checked })}
                    aria-label={`enabled у ${name(p)}`}
                  />
                  <button
                    className="cb-name"
                    onClick={() => stepNo > 0 && setStep(stepNo)}
                    disabled={stepNo === 0}
                    title="Показать этот шаг"
                  >
                    {name(p)}
                  </button>
                </label>
                <button
                  className={`cb-swap ${p.needsSwap !== (DRAWS_INTO[p.kind] === "write") ? "bad" : ""}`}
                  onClick={() => patch(i, { needsSwap: !p.needsSwap })}
                  aria-label={`needsSwap у ${name(p)}: ${p.needsSwap}. Переключить`}
                >
                  needsSwap: {String(p.needsSwap)}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="cb-scheme">
          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            className="cb-svg"
            role="img"
            aria-label="Буферы rt1 и rt2, текущий проход и экран"
          >
            <defs>
              {["read", "write", "bad", "swap"].map((c) => (
                <marker
                  key={c}
                  id={`${uid}-${c}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                  className={`cb-mk-${c}`}
                >
                  <path d="M0 0 L10 5 L0 10 z" />
                </marker>
              ))}
            </defs>

            {(["rt1", "rt2"] as Buf[]).map((b) => {
              const lines = wrap(show(buffers[b]), 24);
              const r = role(b);
              const hit = cur && cur.drawnInto === b;
              return (
                <g
                  key={b}
                  className={`cb-buf ${hit ? (cur.mismatch ? "bad" : "hit") : ""}`}
                >
                  <rect x={BX} y={BY[b]} width={BW} height={BH} rx={8} />
                  <text x={BX + 10} y={BY[b] + 20} className="cb-buf-name">
                    {b}
                  </text>
                  <text
                    x={BX + BW - 10}
                    y={BY[b] + 20}
                    textAnchor="end"
                    className={`cb-role cb-role-${r}`}
                  >
                    {r === "read" ? "readBuffer" : "writeBuffer"}
                  </text>
                  {lines.map((l, j) => (
                    <text
                      key={j}
                      x={BX + 10}
                      y={BY[b] + 44 + j * 16}
                      className={`cb-content ${buffers[b].length ? "" : "empty"}`}
                    >
                      {l}
                    </text>
                  ))}
                </g>
              );
            })}

            <g className={`cb-swapline ${swapNow ? "on" : ""}`}>
              <line
                x1={30}
                y1={BY.rt1 + BH - 6}
                x2={30}
                y2={BY.rt2 + 6}
                markerStart={`url(#${uid}-swap)`}
                markerEnd={`url(#${uid}-swap)`}
              />
              <text x={40} y={(BY.rt1 + BH + BY.rt2) / 2 + 4}>
                {cur
                  ? cur.toScreen
                    ? ""
                    : swapNow
                      ? "обмен"
                      : "без обмена"
                  : ""}
              </text>
            </g>

            <g className={`cb-pass ${cur ? "" : "idle"}`}>
              <rect x={PX} y={PY} width={PW} height={PH} rx={8} />
              <text
                x={PX + PW / 2}
                y={PY + 28}
                textAnchor="middle"
                className="cb-pass-name"
              >
                {curPass ? CLS[curPass.kind] : "ещё не начали"}
              </text>
              <text
                x={PX + PW / 2}
                y={PY + 48}
                textAnchor="middle"
                className="cb-pass-sub"
              >
                {curPass
                  ? curPass.kind === "effect"
                    ? curPass.note
                    : `needsSwap ${curPass.needsSwap}`
                  : `${n} ${n === 1 ? "проход" : n < 5 && n > 0 ? "прохода" : "проходов"}`}
              </text>
            </g>

            <g className={`cb-screen ${cur?.toScreen ? "hit" : ""}`}>
              <rect x={SX} y={PY - 10} width={SW} height={PH + 20} rx={8} />
              <text
                x={SX + SW / 2}
                y={PY + 10}
                textAnchor="middle"
                className="cb-buf-name"
              >
                экран (холст)
              </text>
              {wrap(show(screen), 14).map((l, j) => (
                <text
                  key={j}
                  x={SX + SW / 2}
                  y={PY + 32 + j * 15}
                  textAnchor="middle"
                  className={`cb-content ${screen ? "" : "empty"}`}
                >
                  {l}
                </text>
              ))}
            </g>

            {arrows.map((a, j) => (
              <g key={j} className={a.cls}>
                <path
                  d={a.d}
                  markerEnd={`url(#${uid}-${a.cls.replace("cb-arrow-", "")})`}
                />
                <text x={a.lx} y={a.ly} textAnchor="middle">
                  {a.label}
                </text>
              </g>
            ))}
          </svg>

          <div className="cb-steps">
            <button
              className="btn btn-ghost"
              onClick={() => setStep(0)}
              disabled={k === 0}
              aria-label="В начало"
            >
              ⏮
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setStep(k - 1)}
              disabled={k === 0}
              aria-label="Шаг назад"
            >
              ◀
            </button>
            <span className="cb-stepno">
              шаг {k} из {n}
            </span>
            <button
              className="btn"
              onClick={() => setStep(k + 1)}
              disabled={k >= n}
              aria-label="Шаг вперёд"
            >
              ▶
            </button>
            <button
              className="btn btn-ghost"
              onClick={() => setStep(n)}
              disabled={k >= n}
              aria-label="В конец"
            >
              ⏭
            </button>
          </div>
        </div>
      </div>

      <p className="viz-note cb-explain" aria-live="polite">
        {cur && curPass
          ? explain(cur, curPass, trace[k])
          : n === 0
            ? "Нет включённых проходов: композер ничего не рисует."
            : "До первого прохода: writeBuffer = rt1, readBuffer = rt2, оба пусты. Нажми ▶ — композер пойдёт по включённым проходам по порядку."}
      </p>

      <div className="viz-scroll">
        <table className="cb-table">
          <thead>
            <tr>
              <th>шаг</th>
              <th>проход</th>
              <th>needsSwap</th>
              <th>читает</th>
              <th>пишет</th>
              <th>результат</th>
            </tr>
          </thead>
          <tbody>
            {trace.map((t, j) => {
              const p = passes[t.index];
              return (
                <tr
                  key={p.id}
                  className={j + 1 === k ? "active" : ""}
                  onClick={() => setStep(j + 1)}
                >
                  <td>{j + 1}</td>
                  <td>{name(p)}</td>
                  <td>{String(p.needsSwap)}</td>
                  <td>{t.read}</td>
                  <td>{t.write}</td>
                  <td
                    className={t.mismatch ? "bad" : t.toScreen ? "screen" : ""}
                  >
                    {t.toScreen ? "экран" : t.drawnInto}
                    {t.mismatch === "lost"
                      ? " — потерян"
                      : t.mismatch === "stale"
                        ? " — буфер больше не читают"
                        : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul
        className={`cb-lint ${problems.length || mismatches.length ? "warn" : "ok"}`}
        aria-label="Проверка порядка проходов"
      >
        {problems.length === 0 && mismatches.length === 0 && (
          <li>
            ✓ Порядок проходов правильный (правила — как в задаче lintPipeline).
          </li>
        )}
        {problems.map((pr, j) => (
          <li key={`p${j}`}>⚠ {lintText(pr, passes)}</li>
        ))}
        {mismatches.map((t) => (
          <li key={`m${t.index}`}>
            ⚠ проход {t.index + 1}: {name(passes[t.index])} рисует в{" "}
            {DRAWS_INTO[passes[t.index].kind] === "read"
              ? "readBuffer"
              : "writeBuffer"}
            , а needsSwap = {String(passes[t.index].needsSwap)} —{" "}
            {t.mismatch === "lost"
              ? "его картинку следующий проход не прочтёт"
              : "следующий проход прочтёт не тот буфер"}
            .
          </li>
        ))}
      </ul>
      <p className="cb-caption">
        Схема по исходнику EffectComposer r187, не снимок экрана: вместо
        пикселей в буферах подписано, что в них нарисовано.
      </p>
    </figure>
  );
}
