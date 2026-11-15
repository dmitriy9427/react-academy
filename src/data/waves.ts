// Волны этапа 5 (docs/SONNET-TASKS.md, «Этап 5»): по ним тренажёр фильтрует вопросы.
// Ключ — модуль целиком («00-web») или урок («10-state/02-redux»); урок важнее модуля.

function lessons(wave: number, mod: string, ...slugs: string[]): Record<string, number> {
  return Object.fromEntries(slugs.map((slug) => [`${mod}/${slug}`, wave]));
}

const WAVES: Record<string, number> = {
  '00-web': 1,
  ...lessons(1, '01-js', '01-types', '02-closures', '03-this', '04-prototypes', '05-references', '06-event-loop'),
  ...lessons(1, '01-js', '07-promises', '08-async-await', '16-event-loop-puzzles', '17-polyfills'),
  ...lessons(1, '52-interviews', '07-about-experience'),
  ...lessons(2, '04-react-basics', '02-state', '03-lists-keys'),
  ...lessons(2, '05-rendering', '01-render-commit', '02-reconciliation', '03-batching-strict'),
  ...lessons(2, '06-hooks', '01-state-reducer', '02-effects', '03-refs', '04-memo', '05-context'),
  ...lessons(2, '07-hooks-internals', '01-linked-list', '03-stale-closures'),
  ...lessons(2, '10-state', '02-redux', '04-server-state'),
  ...lessons(2, '14-ssr', '01-modes-hydration'),
  ...lessons(3, '44-algorithms', '07-strings-arrays', '08-frontend-algorithms'),
  ...lessons(3, '52-interviews', '05-live-coding-react'),
  ...lessons(4, '02-ts', '01-narrowing', '02-generics'),
  ...lessons(4, '03-css', '01-cascade', '02-layout'),
  ...lessons(4, '13-performance', '01-measure-memo', '03-web-vitals-assets'),
  ...lessons(5, '52-interviews', '06-system-design-interview'),
};

export const WAVE_TITLE: Record<number, string> = {
  1: 'Волна 1 — JavaScript и веб',
  2: 'Волна 2 — React',
  3: 'Волна 3 — лайвкодинг',
  4: 'Волна 4 — TypeScript, CSS, производительность',
  5: 'Волна 5 — тренировка ответов',
};

/** Номер волны урока «модуль/урок» или undefined, если урок вне этапа 5. */
export const waveOf = (lessonId: string): number | undefined => WAVES[lessonId] ?? WAVES[lessonId.split('/')[0]];
