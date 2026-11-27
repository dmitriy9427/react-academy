// Импортируется первым в рантайме песочницы, до библиотек.
//
// Часть библиотек включает dev-проверки не по `process.env.NODE_ENV` (его Vite подставляет при сборке), а по
// `typeof process !== 'undefined'` — эта проверка остаётся в коде, и в браузере `process` нет. Так устроены
// Motion (`invariant`/`warning`: ошибка `LazyMotion strict`, «Invalid easing type») и Redux Toolkit (предупреждения
// `createSlice`, RTK Query). В Node-тестах (vitest) `process` есть, и задачи на эти проверки проходили только там.
// Песочница — среда разработки, поэтому даём библиотекам минимальный `process`, как в Node.
// `versions` без `node`: Testing Library по нему решает, раскрашивать ли вывод ANSI-кодами, — в браузере не надо.

const g = globalThis as { process?: unknown };
if (typeof g.process === 'undefined') {
  g.process = { env: { NODE_ENV: 'development' }, versions: {} };
}

export {};
