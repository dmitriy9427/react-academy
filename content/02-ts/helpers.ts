/** Утилиты для тестов на типы (как в type-challenges). Ставятся в конец тестов, чтобы номера строк совпадали с видимым кодом. */
export const TYPE_HELPERS = `

// ── служебные типы для проверок ──
type Expect<T extends true> = T;
type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
type NotEqual<X, Y> = true extends Equal<X, Y> ? false : true;
`;
