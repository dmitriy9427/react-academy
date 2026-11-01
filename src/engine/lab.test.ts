import { describe, expect, it } from 'vitest';
import { checkLabOutput } from './lab';

const check = {
  type: 'output' as const,
  prompt: 'вывод',
  rules: [{ re: '^HTTP/[\\d.]+ 200', fail: 'нет 200' }],
  reject: [{ re: 'error', fail: 'есть ошибка' }],
  sample: 'HTTP/1.1 200 OK',
};

describe('checkLabOutput', () => {
  it('пустой вывод не проходит', () => {
    expect(checkLabOutput(check, '  \n')).toHaveLength(1);
  });
  it('цвета терминала и \\r\\n не мешают якорю ^', () => {
    expect(checkLabOutput(check, 'Date: x\r\n\x1b[1mHTTP/1.1 200\x1b[0m OK\r\n')).toEqual([]);
  });
  it('сначала запрещённое — оно точнее объясняет причину', () => {
    expect(checkLabOutput(check, 'HTTP/1.1 500\nInternal Error')).toEqual(['есть ошибка', 'нет 200']);
  });
});
