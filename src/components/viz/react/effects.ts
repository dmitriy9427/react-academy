// Модель порядка эффектов для EffectTimelineViz (урок 06/02).
// Порядок сверен запуском React 19.3.1 + react-dom/client: дерево Parent > (A, B),
// у каждого узла useEffect (и useLayoutEffect, если включено) с одной зависимостью v.

export type NodeId = 'P' | 'A' | 'B';
export type Phase = 'render' | 'commit' | 'layout' | 'paint' | 'effect' | 'strict';
export type Kind = 'render' | 'setup' | 'cleanup' | 'dom' | 'paint' | 'note';

export interface Step {
  phase: Phase;
  kind: Kind;
  node?: NodeId;
  /** Строка «консоли». */
  text: string;
  note: string;
}

export type ScenarioId = 'mount' | 'update' | 'hide' | 'unmount' | 'strict';

export const SCENARIOS: { id: ScenarioId; label: string; intro: string }[] = [
  { id: 'mount', label: 'Монтирование', intro: 'Компоненты появились впервые: `<Parent>` с детьми `<A>` и `<B>`.' },
  { id: 'update', label: 'Смена зависимости', intro: 'Родитель получил новый `roomId` и передал его детям: зависимость изменилась у всех троих.' },
  { id: 'hide', label: 'Ребёнок A исчез', intro: 'Родитель перестал рендерить `<A>` (`show && <A />`), `roomId` прежний.' },
  { id: 'unmount', label: 'Размонтирование', intro: 'Всё дерево убрали с экрана.' },
  { id: 'strict', label: 'StrictMode (dev)', intro: 'Первое монтирование внутри `<StrictMode>` в режиме разработки.' },
];

export const NAMES: Record<NodeId, string> = { P: 'Parent', A: 'A', B: 'B' };
const PRE: NodeId[] = ['P', 'A', 'B']; // сверху вниз: так React вызывает компоненты
const POST: NodeId[] = ['A', 'B', 'P']; // снизу вверх: дети раньше родителя

const render = (n: NodeId, extra = ''): Step => ({
  phase: 'render',
  kind: 'render',
  node: n,
  text: `render ${NAMES[n]}${extra}`,
  note:
    n === 'P'
      ? 'Фаза render: React вызывает функцию компонента сверху вниз. Эффекты пока только **запомнены**, не запущены.'
      : `Ребёнок ${NAMES[n]} рендерится после родителя. Его эффект тоже только запомнен.`,
});

const commit = (what: string): Step => ({
  phase: 'commit',
  kind: 'dom',
  text: `commit: ${what}`,
  note: 'Commit: React применяет изменения к DOM. Это синхронно, браузер в это время ничего не рисует.',
});

const paint: Step = {
  phase: 'paint',
  kind: 'paint',
  text: '🖌 браузер рисует кадр',
  note: 'Браузер рисует новый кадр — пользователь уже видит результат. `useEffect` ещё не запускался: он не задерживает отрисовку.',
};

function eff(kind: 'setup' | 'cleanup', n: NodeId, layout: boolean, why: string): Step {
  const hook = layout ? 'useLayoutEffect' : 'useEffect';
  return {
    phase: layout ? 'layout' : 'effect',
    kind,
    node: n,
    text: `${layout ? 'layout ' : ''}${kind} ${NAMES[n]}`,
    note: `${hook}, ${kind === 'setup' ? 'setup' : 'cleanup'} у ${NAMES[n]}: ${why}`,
  };
}

const setups = (layout: boolean, why: string) => POST.map((n) => eff('setup', n, layout, why));
const cleanupsPost = (layout: boolean, why: string) => POST.map((n) => eff('cleanup', n, layout, why));
const cleanupsPre = (layout: boolean, why: string) => PRE.map((n) => eff('cleanup', n, layout, why));

const SETUP_WHY = 'дети раньше родителя — к моменту запуска эффекта родителя всё его поддерево уже готово.';
const UPD_CLEAN_WHY = 'сначала отменяются **все** старые эффекты (со старыми значениями из прошлого рендера), снизу вверх.';
const UPD_SETUP_WHY = 'потом запускаются все новые, тоже снизу вверх.';
const DEL_WHY = 'при удалении React обходит поддерево сверху вниз: родитель раньше детей.';

export function buildSteps(id: ScenarioId, layout: boolean): Step[] {
  const L = (steps: Step[]) => (layout ? steps : []);
  switch (id) {
    case 'mount':
      return [
        ...PRE.map((n) => render(n)),
        commit('DOM создан'),
        ...L(setups(true, 'до отрисовки, синхронно. ' + SETUP_WHY)),
        paint,
        ...setups(false, SETUP_WHY),
      ];
    case 'update':
      return [
        ...PRE.map((n) => render(n)),
        commit('DOM обновлён'),
        ...L(cleanupsPost(true, UPD_CLEAN_WHY)),
        ...L(setups(true, UPD_SETUP_WHY + ' До отрисовки.')),
        paint,
        ...cleanupsPost(false, UPD_CLEAN_WHY),
        ...setups(false, UPD_SETUP_WHY),
      ];
    case 'hide':
      return [
        render('P'),
        render('B'),
        commit('DOM узла A удалён'),
        ...L([eff('cleanup', 'A', true, 'A удалён из дерева, его layout-эффект отменяется до отрисовки.')]),
        paint,
        {
          ...eff('cleanup', 'A', false, 'последний cleanup удалённого компонента. У Parent и B зависимости не изменились — их эффекты не трогаются.'),
        },
      ];
    case 'unmount':
      return [
        commit('DOM удалён'),
        ...L(cleanupsPre(true, DEL_WHY)),
        paint,
        ...cleanupsPre(false, DEL_WHY),
      ];
    case 'strict':
      return [
        ...PRE.flatMap((n) => [render(n), render(n, ' (повтор StrictMode)')]),
        commit('DOM создан'),
        ...L(setups(true, SETUP_WHY)),
        paint,
        ...setups(false, SETUP_WHY),
        {
          phase: 'strict',
          kind: 'note',
          text: '⚠ StrictMode: имитация размонтирования',
          note: 'Только в разработке: React делает вид, что компоненты удалили и вернули. Так он проверяет, что cleanup отменяет всё, что сделал setup.',
        },
        ...L(cleanupsPre(true, 'имитация удаления — сверху вниз, как при настоящем.')),
        ...cleanupsPre(false, 'имитация удаления — сверху вниз, как при настоящем.'),
        ...L(setups(true, 'повторный настоящий запуск.')),
        ...setups(false, 'повторный запуск. В продакшене было бы ровно по одному setup.'),
      ];
  }
}

/** Какие эффекты «подключены» после первых `upTo` шагов (для подсветки дерева). */
export function aliveAfter(id: ScenarioId, steps: Step[], upTo: number): Record<NodeId, boolean> {
  const alive: Record<NodeId, boolean> = { P: id !== 'mount' && id !== 'strict', A: id !== 'mount' && id !== 'strict', B: id !== 'mount' && id !== 'strict' };
  for (const s of steps.slice(0, upTo)) {
    if (!s.node || s.phase !== 'effect') continue;
    if (s.kind === 'setup') alive[s.node] = true;
    if (s.kind === 'cleanup') alive[s.node] = false;
  }
  return alive;
}

/** Есть ли узел в дереве после этого сценария (для вычёркивания). */
export function present(id: ScenarioId, n: NodeId): boolean {
  if (id === 'unmount') return false;
  if (id === 'hide') return n !== 'A';
  return true;
}
