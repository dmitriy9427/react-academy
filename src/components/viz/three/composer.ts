// Модель EffectComposer (three r187) для ComposerBuffersViz. simulateComposer и lintPipeline — решения задач
// composerModel и pipelineLint из урока 40/09; traceComposer добавляет «что лежит в буферах»: куда проход
// рисует на самом деле (RenderPass и UnrealBloomPass — в readBuffer, ShaderPass/OutputPass/FXAAPass — в writeBuffer)
// и что станет с картинкой, если needsSwap не совпадает с этим. Сверено с настоящими проходами в composer.test.ts.

export type Buf = "rt1" | "rt2";
export type Kind =
  | "render"
  | "ssao"
  | "bloom"
  | "effect"
  | "smaa"
  | "fxaa"
  | "output";

export type ComposerPass = {
  name: string;
  needsSwap?: boolean;
  enabled?: boolean;
};
export type Step = {
  pass: string;
  read: Buf;
  write: Buf;
  toScreen: boolean;
  result: Buf | "screen";
};

export function simulateComposer(
  passes: ComposerPass[],
  options: { renderToScreen?: boolean } = {},
): Step[] {
  const renderToScreen = options.renderToScreen !== false;
  let read: Buf = "rt2";
  let write: Buf = "rt1";
  let last = -1;
  passes.forEach((p, i) => {
    if (p.enabled !== false) last = i;
  });
  const steps: Step[] = [];
  passes.forEach((p, i) => {
    if (p.enabled === false) return;
    const swap = p.needsSwap !== false;
    const toScreen = renderToScreen && i === last;
    steps.push({
      pass: p.name,
      read,
      write,
      toScreen,
      result: toScreen ? "screen" : swap ? write : read,
    });
    if (swap) [read, write] = [write, read];
  });
  return steps;
}

export type LintRule =
  | "render-first"
  | "no-output"
  | "two-outputs"
  | "linear-after-output"
  | "fxaa-before-output";
export type Problem = { rule: LintRule; index: number };

export function lintPipeline(
  passes: { kind: Kind; enabled?: boolean }[],
): Problem[] {
  const items = passes
    .map((p, index) => ({ kind: p.kind, index, enabled: p.enabled !== false }))
    .filter((p) => p.enabled);
  if (items.length === 0) return [];
  const problems: Problem[] = [];
  if (items[0].kind !== "render")
    problems.push({ rule: "render-first", index: items[0].index });
  const outputs = items.filter((p) => p.kind === "output");
  if (outputs.length === 0) problems.push({ rule: "no-output", index: -1 });
  outputs
    .slice(1)
    .forEach((p) => problems.push({ rule: "two-outputs", index: p.index }));
  const firstOutput = outputs.length ? outputs[0].index : Infinity;
  const lastOutput = outputs.length ? outputs[outputs.length - 1].index : -1;
  for (const p of items) {
    if (["ssao", "bloom", "smaa"].includes(p.kind) && p.index > firstOutput)
      problems.push({ rule: "linear-after-output", index: p.index });
    if (p.kind === "fxaa" && p.index < lastOutput)
      problems.push({ rule: "fxaa-before-output", index: p.index });
  }
  return problems.sort((a, b) => a.index - b.index);
}

/** Куда проход рисует, если он не последний: в readBuffer (дорисовывает) или в writeBuffer (новая картинка). */
export const DRAWS_INTO: Record<Kind, "read" | "write"> = {
  render: "read",
  bloom: "read",
  ssao: "write",
  effect: "write",
  smaa: "write",
  fxaa: "write",
  output: "write",
};

/** Проход для трассировки: kind задаёт, куда он рисует; adds — что он добавляет к картинке (RenderPass — «сцена»). */
export type TracePass = {
  name: string;
  kind: Kind;
  adds: string;
  needsSwap: boolean;
  enabled: boolean;
};

export type TraceStep = Step & {
  index: number; // место в исходном массиве
  drawnInto: Buf | "screen"; // куда проход нарисовал на самом деле
  input: string[]; // что он прочитал (содержимое read до прохода)
  output: string[]; // что он нарисовал
  buffers: Record<Buf, string[]>; // содержимое буферов ПОСЛЕ прохода
  screen: string[] | null; // что на экране после прохода
  /** needsSwap не совпадает с тем, куда проход рисует: 'lost' — его картинку следующий не прочтёт, 'stale' — следующий прочтёт старый буфер */
  mismatch: null | "lost" | "stale";
};

/**
 * Пошаговый прогон с содержимым буферов. Буферы в начале пусты ([]); RenderPass рисует сцену заново, остальные
 * берут то, что прочитали, и добавляют своё. Обмен — по needsSwap, как в настоящем композере, даже если он неверный.
 */
export function traceComposer(passes: TracePass[]): TraceStep[] {
  const steps = simulateComposer(passes);
  const buffers: Record<Buf, string[]> = { rt1: [], rt2: [] };
  let screen: string[] | null = null;
  const enabled = passes.map((p, i) => ({ p, i })).filter(({ p }) => p.enabled);
  return steps.map((s, k) => {
    const { p, i } = enabled[k];
    const input = buffers[s.read];
    const output = p.kind === "render" ? [p.adds] : [...input, p.adds];
    const into = DRAWS_INTO[p.kind];
    const target: Buf = into === "read" ? s.read : s.write;
    let mismatch: TraceStep["mismatch"] = null;
    if (s.toScreen) screen = output;
    else {
      buffers[target] = output;
      if (into === "write" && !p.needsSwap) mismatch = "lost";
      if (into === "read" && p.needsSwap) mismatch = "stale";
    }
    return {
      ...s,
      index: i,
      drawnInto: s.toScreen ? "screen" : target,
      input,
      output,
      buffers: { rt1: buffers.rt1, rt2: buffers.rt2 },
      screen,
      mismatch,
    };
  });
}
