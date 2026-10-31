// Задачи «напиши тест»: тест ученика — функция, принимающая реализацию. Проверка запускает её
// на правильных реализациях (должна пройти) и на мутантах с багами (должна упасть) —
// мутационное тестирование в миниатюре.

export interface Variant {
  name: string;
  /** Выражение, дающее реализацию: имя функции или стрелка. */
  impl: string;
}

export interface MutationSpec {
  /** Имя функции-теста ученика: `async function testX(impl) { … }`. */
  fn: string;
  /** Код с определениями реализаций — вставляется перед проверками. */
  setup: string;
  correct: Variant[];
  mutants: Variant[];
  /** React-задача: после каждого прогона размонтировать отрисованное. */
  react?: boolean;
}

export function mutationTests({ fn, setup, correct, mutants, react }: MutationSpec): string {
  const run = `
const __attempt = async (impl) => {
  try {
    await ${fn}(impl);
    return null;
  } catch (error) {
    return error;
  } finally {
    vi.useRealTimers();${react ? '\n    cleanup();' : ''}
  }
};`;
  const ok = correct.map(
    (v) => `
it('проходит на правильной реализации: ${v.name}', async () => {
  const error = await __attempt(${v.impl});
  if (error) throw error;
});`,
  );
  const bad = mutants.map(
    (v) => `
it('ловит баг: ${v.name}', async () => {
  const error = await __attempt(${v.impl});
  if (!error) throw new Error('Тест остался зелёным на реализации с багом «${v.name}». Добавь проверку, которая это заметит.');
});`,
  );
  return [setup.trim(), run, ...ok, ...bad].join('\n');
}
