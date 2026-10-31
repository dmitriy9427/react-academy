export type DiffLine = { type: 'same' | 'add' | 'del'; text: string };

/** Построчный diff через наибольшую общую подпоследовательность. */
export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.replace(/\s+$/, '').split('\n');
  const b = after.replace(/\s+$/, '').split('\n');
  const lcs: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lcs[i][j] = a[i].trimEnd() === b[j].trimEnd() ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i].trimEnd() === b[j].trimEnd()) {
      out.push({ type: 'same', text: b[j] });
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      out.push({ type: 'del', text: a[i++] });
    } else {
      out.push({ type: 'add', text: b[j++] });
    }
  }
  while (i < a.length) out.push({ type: 'del', text: a[i++] });
  while (j < b.length) out.push({ type: 'add', text: b[j++] });
  return out;
}

/** Нормализация строки вывода для сравнения ответа «предскажи вывод». */
export function normalizeOutputLine(line: string): string {
  return line.replace(/\s+/g, '').replace(/"/g, "'");
}
