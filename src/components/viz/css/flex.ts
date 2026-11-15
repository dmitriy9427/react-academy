/**
 * Модели раскладки для урока 03/02: распределение места во flex (CSS Flexbox §9.7 «Resolving Flexible Lengths»)
 * и размеры grid-треков с `fr` (CSS Grid §12.7.1 «Find the Size of an fr»). Размеры — border-box, без margin.
 * Сверено с Chromium (playwright) на случайных наборах: расхождение ≤ 1/64 px (единица раскладки Chromium).
 */

export type FlexItem = {
  /** flex-basis в px */
  basis: number;
  grow: number;
  shrink: number;
  /** min-width в px (по умолчанию 0) */
  min?: number;
  /** max-width в px (по умолчанию нет) */
  max?: number;
};

export type FlexRound = {
  /** свободное место в начале раунда (может быть отрицательным) */
  free: number;
  /** незамороженные элементы этого раунда */
  active: number[];
  /** размеры до ограничения min/max */
  raw: number[];
  /** какие элементы заморожены в конце раунда из-за min/max */
  violated: number[];
};

export type FlexResult = {
  mode: 'grow' | 'shrink';
  /** свободное место до распределения: контейнер − базовые размеры − промежутки */
  free: number;
  sizes: number[];
  rounds: FlexRound[];
};

const clamp = (v: number, min = 0, max = Infinity) => Math.max(min, Math.min(v, max));

export function distributeFlex(container: number, items: FlexItem[], gap = 0): FlexResult {
  const n = items.length;
  const gaps = gap * Math.max(0, n - 1);
  const hypo = items.map((it) => clamp(it.basis, it.min, it.max));
  const sumHypo = hypo.reduce((a, b) => a + b, 0);
  const mode: 'grow' | 'shrink' = sumHypo + gaps < container ? 'grow' : 'shrink';
  const factor = (i: number) => (mode === 'grow' ? items[i].grow : items[i].shrink);

  const target = [...hypo];
  const frozen = items.map(
    (it, i) =>
      factor(i) === 0 || (mode === 'grow' && it.basis > hypo[i]) || (mode === 'shrink' && it.basis < hypo[i]),
  );
  const space = () =>
    container - gaps - items.reduce((s, it, i) => s + (frozen[i] ? target[i] : it.basis), 0);
  const initial = space();
  const rounds: FlexRound[] = [];

  while (frozen.some((f) => !f)) {
    const active = items.map((_, i) => i).filter((i) => !frozen[i]);
    let free = space();
    const sumFactors = active.reduce((s, i) => s + factor(i), 0);
    if (sumFactors < 1) {
      const scaled = initial * sumFactors;
      if (Math.abs(scaled) < Math.abs(free)) free = scaled;
    }
    const raw = [...target];
    if (mode === 'grow') {
      for (const i of active) raw[i] = items[i].basis + (sumFactors > 0 ? (free * items[i].grow) / sumFactors : 0);
    } else {
      const scaledSum = active.reduce((s, i) => s + items[i].shrink * items[i].basis, 0);
      for (const i of active)
        raw[i] = items[i].basis + (scaledSum > 0 ? (free * items[i].shrink * items[i].basis) / scaledSum : 0);
    }
    let total = 0;
    const fixed = active.map((i) => {
      const c = clamp(raw[i], items[i].min, items[i].max);
      total += c - raw[i];
      return c;
    });
    const violated: number[] = [];
    active.forEach((i, k) => {
      target[i] = fixed[k];
      const v = fixed[k] - raw[i];
      if (total === 0 || (total > 0 && v > 0) || (total < 0 && v < 0)) {
        frozen[i] = true;
        if (v !== 0) violated.push(i);
      }
    });
    rounds.push({ free, active, raw, violated });
  }
  return { mode, free: initial, sizes: target, rounds };
}

/** Трек: `100px`, `2fr` или `minmax(120px, 1fr)`. Ячейки пустые — минимум `fr`-трека 0, если не задан minmax. */
export type Track = { px: number } | { fr: number; min: number };

export function parseTrack(s: string): Track {
  const t = s.trim();
  let m = /^(\d+(?:\.\d+)?)px$/.exec(t);
  if (m) return { px: Number(m[1]) };
  m = /^(\d+(?:\.\d+)?)fr$/.exec(t);
  if (m) return { fr: Number(m[1]), min: 0 };
  m = /^minmax\(\s*(\d+(?:\.\d+)?)px\s*,\s*(\d+(?:\.\d+)?)fr\s*\)$/.exec(t);
  if (m) return { fr: Number(m[2]), min: Number(m[1]) };
  throw new Error(`Не понимаю трек: ${s}`);
}

export function frTracks(container: number, tracks: string[], gap = 0): number[] {
  const list = tracks.map(parseTrack);
  const sizes = list.map((t) => ('px' in t ? t.px : t.min));
  const flexible = list.map((t, i) => ('fr' in t ? i : -1)).filter((i) => i >= 0);
  const fixedSpace = list.reduce((s, t) => s + ('px' in t ? t.px : 0), 0) + gap * Math.max(0, list.length - 1);
  if (container - fixedSpace - sizes.reduce((s, v, i) => s + (flexible.includes(i) ? v : 0), 0) <= 0) return sizes;
  // «Find the size of an fr»: трек, которому доля меньше минимума, считается негибким, и расчёт повторяется.
  let active = [...flexible];
  let frSize = 0;
  for (;;) {
    const leftover =
      container - fixedSpace - flexible.filter((i) => !active.includes(i)).reduce((s, i) => s + sizes[i], 0);
    const sumFr = active.reduce((s, i) => s + (list[i] as { fr: number }).fr, 0);
    frSize = leftover / Math.max(1, sumFr);
    const tooSmall = active.filter((i) => frSize * (list[i] as { fr: number }).fr < sizes[i]);
    if (tooSmall.length === 0) break;
    active = active.filter((i) => !tooSmall.includes(i));
  }
  return sizes.map((s, i) => (active.includes(i) ? Math.max(s, frSize * (list[i] as { fr: number }).fr) : s));
}
