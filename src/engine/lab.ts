// Проверка вывода, который ученик вставил из своего терминала. Чистая функция — её же вызывает тест контента.

import type { LabCheck, LabRule } from '../data/types';

type OutputCheck = Extract<LabCheck, { type: 'output' }>;

/** Убрать цвета терминала (ANSI) и возвраты каретки — их приносит копирование из терминала. */
export const cleanTerminalOutput = (text: string) =>
  // eslint-disable-next-line no-control-regex
  text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r/g, '');

const matches = (rule: LabRule, text: string) => new RegExp(rule.re, 'im').test(text);

/** Список проблем; пустой — проверка пройдена. */
export function checkLabOutput(check: OutputCheck, raw: string): string[] {
  const text = cleanTerminalOutput(raw).trim();
  if (!text) return ['Вставь вывод команды из терминала.'];
  const missing = check.rules.filter((r) => !matches(r, text)).map((r) => r.fail);
  const found = (check.reject ?? []).filter((r) => matches(r, text)).map((r) => r.fail);
  return [...found, ...missing];
}
