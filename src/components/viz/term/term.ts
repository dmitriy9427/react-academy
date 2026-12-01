// Модель TerminalReplay: кадры «команда → вывод» из шагов лабы, подсветка строк, которые проверяет лаба,
// и сколько символов команды и строк вывода уже видно через `ms` после начала кадра.

import type { LabDef, LabRule } from '../../../data/types';

export interface TermLine {
  text: string;
  /** Строка совпала с правилом проверки лабы — её подсвечиваем. */
  mark: boolean;
}

export interface TermFrame {
  /** Номер шага лабы (с единицы) — чтобы в записи было видно, к какому шагу она относится. */
  step: number;
  title: string;
  /** Файл, который шаг создаёт до команд. */
  file?: string;
  /** Команды без комментариев и пустых строк. */
  commands: string[];
  /** Вывод из эталона лабы (`check.sample`); пусто, если у шага нет эталона. */
  out: TermLine[];
  /** Словесное описание результата (`expected`), когда эталона вывода нет. */
  note?: string;
}

const HEREDOC = /<<-?\s*['"]?(\w+)['"]?/;

/**
 * Команды шага: по одной на строку, без комментариев `#` и пустых строк. Тело heredoc (`cat > f <<'EOF'` … `EOF`)
 * — содержимое файла, его оставляем целиком, вместе с пустыми строками и `#`.
 */
export function splitCommands(code: string | undefined): string[] {
  const out: string[] = [];
  let until: string | null = null;
  for (const raw of (code ?? '').split('\n')) {
    const line = raw.trimEnd();
    if (until !== null) {
      out.push(line);
      if (line.trim() === until) until = null;
      continue;
    }
    if (!line.trim() || line.trim().startsWith('#')) continue;
    out.push(line);
    until = HEREDOC.exec(line)?.[1] ?? null;
  }
  return out;
}

/**
 * Приглашение перед каждой строкой, как в настоящем терминале: `$` — новая команда, `>` — продолжение
 * (тело heredoc или строка после `\` в конце).
 */
export function prompts(commands: string[]): ('$' | '>')[] {
  let until: string | null = null;
  let cont = false;
  return commands.map((line) => {
    const p = until !== null || cont ? '>' : '$';
    if (until !== null) {
      if (line.trim() === until) until = null;
    } else {
      until = HEREDOC.exec(line)?.[1] ?? null;
    }
    cont = until === null && line.endsWith('\\');
    return p;
  });
}

/**
 * Разметить вывод: подсвечены строки, которые накрывает совпадение правила проверки. Правило ищется во всём выводе
 * с теми же флагами, что в проверке лабы (`im`), поэтому многострочное правило (`^1\s+1$`) подсвечивает обе строки.
 */
export function markLines(sample: string, rules: LabRule[] = []): TermLine[] {
  const text = sample.replace(/^\n+|\s+$/g, '');
  const lines = text.split('\n');
  const starts = lines.map((_, i) => lines.slice(0, i).reduce((sum, l) => sum + l.length + 1, 0));
  const lineAt = (offset: number) => starts.findLastIndex((s) => s <= offset);
  const marked = new Set<number>();
  for (const rule of rules) {
    const re = new RegExp(rule.re, 'gim');
    for (const m of text.matchAll(re)) {
      if (!m[0].length) continue;
      const from = lineAt(m.index);
      // Совпадение может захватить перевод строки в конце (`\s+`) — последнюю строку берём по последнему символу
      const to = lineAt(m.index + m[0].replace(/\n+$/, '').length - 1);
      for (let i = from; i <= Math.max(from, to); i++) marked.add(i);
    }
  }
  return lines.map((t, i) => ({ text: t, mark: marked.has(i) }));
}

/**
 * Кадры записи из лабы. Шаги без команд (вопросы) пропускаются: запись показывает терминал, а не ответы.
 * `only` — номера шагов (с единицы), если в уроке нужна часть лабы.
 */
export function framesFromLab(lab: LabDef, only?: number[]): TermFrame[] {
  return lab.steps.flatMap((step, i): TermFrame[] => {
    const n = i + 1;
    if (only && !only.includes(n)) return [];
    const commands = splitCommands(step.commands);
    if (!commands.length) return [];
    const check = step.check?.type === 'output' ? step.check : undefined;
    return [
      {
        step: n,
        title: step.title,
        file: step.file?.path,
        commands,
        out: check ? markLines(check.sample, check.rules) : [],
        note: check ? undefined : step.expected,
      },
    ];
  });
}

/** Скорость «печати»: команда набирается по символу, вывод приходит по строке — как в настоящем терминале. */
export const CHAR_MS = 18;
export const LINE_MS = 45;
/** Пауза между набранной командой и первой строкой вывода. */
export const ENTER_MS = 250;
/** Длинную команду или длинный вывод не тянем дольше этого — ученик ждёт картинку, а не кино. */
export const MAX_TYPE_MS = 900;
export const MAX_OUT_MS = 1200;

export interface Reveal {
  /** Сколько символов команд уже набрано (по всем командам кадра подряд). */
  chars: number;
  /** Сколько строк вывода видно. */
  lines: number;
  done: boolean;
}

/** Длина набора всех команд кадра в символах. */
export const typedLength = (frame: TermFrame) => frame.commands.reduce((sum, c) => sum + c.length, 0);

/** Что видно через `ms` после начала кадра. `ms = Infinity` — кадр целиком. */
export function revealAt(frame: TermFrame, ms: number): Reveal {
  const total = typedLength(frame);
  const charMs = total ? Math.min(CHAR_MS, MAX_TYPE_MS / total) : 0;
  const typeEnd = total * charMs;
  const chars = ms >= typeEnd ? total : Math.floor(ms / charMs);
  const lineMs = frame.out.length ? Math.min(LINE_MS, MAX_OUT_MS / frame.out.length) : 0;
  const outStart = typeEnd + ENTER_MS;
  const lines = ms < outStart ? 0 : Math.min(frame.out.length, 1 + Math.floor((ms - outStart) / (lineMs || 1)));
  return { chars, lines, done: chars === total && lines === frame.out.length };
}

/** Разложить набранные символы по командам: [видимый текст каждой команды]. */
export function typedCommands(frame: TermFrame, chars: number): string[] {
  let left = chars;
  return frame.commands.map((c) => {
    const part = c.slice(0, Math.max(0, left));
    left -= c.length;
    return part;
  });
}
