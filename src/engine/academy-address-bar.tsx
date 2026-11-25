// «Адресная строка» для превью роутеров (импорт в песочнице: `import { AddressBar } from '@academy/address-bar'`).
// В песочнице роутер живёт на истории в памяти (createMemoryRouter / createMemoryHistory): адреса браузера нет, и без
// полоски не видно, куда он перешёл. Полоска показывает путь, search и hash, умеет «назад», «вперёд» и переход по
// введённому адресу. Работает с обоими роутерами — передай объект роутера:
//   <AddressBar router={router} />  — React Router (createMemoryRouter) или TanStack Router (createRouter).

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';

interface Loc { pathname: string; search: string; hash: string }

/** React Router: router.state.location, router.subscribe, router.navigate(to | delta). */
interface RRRouter {
  state: { location: Loc };
  subscribe(fn: () => void): () => void;
  navigate(to: string | number): unknown;
}
/** TanStack Router: router.history — location, subscribe, back, forward, push. */
interface TSRouter {
  history: {
    location: Loc;
    subscribe(fn: () => void): () => void;
    back(): void;
    forward(): void;
    canGoBack?(): boolean;
  };
  navigate(opts: { to: string; href?: string }): unknown;
}

function adapt(router: unknown) {
  const r = router as Partial<RRRouter & TSRouter> | null;
  if (r?.history && typeof r.history.subscribe === 'function') {
    const h = r.history;
    return {
      subscribe: (fn: () => void) => h.subscribe(fn),
      location: () => h.location,
      back: () => h.back(),
      forward: () => h.forward(),
      go: (href: string) => (r as TSRouter).navigate({ to: href, href } as { to: string; href: string }),
    };
  }
  if (r?.state && typeof r.subscribe === 'function' && typeof r.navigate === 'function') {
    const rr = r as RRRouter;
    return {
      subscribe: (fn: () => void) => rr.subscribe(fn),
      location: () => rr.state.location,
      back: () => rr.navigate(-1),
      forward: () => rr.navigate(1),
      go: (href: string) => rr.navigate(href),
    };
  }
  throw new Error('AddressBar: передай router — результат createMemoryRouter (React Router) или createRouter (TanStack Router)');
}

const bar: CSSProperties = {
  display: 'flex',
  gap: 6,
  alignItems: 'center',
  padding: 6,
  marginBottom: 12,
  border: '1px solid var(--border, #d0d0dc)',
  borderRadius: 10,
  background: 'color-mix(in srgb, var(--text, #000) 4%, transparent)',
};
const btn: CSSProperties = { padding: '2px 10px', minWidth: 32, lineHeight: 1.4 };
const input: CSSProperties = {
  flex: 1,
  minWidth: 0,
  font: '13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace',
  padding: '4px 8px',
  border: '1px solid var(--border, #d0d0dc)',
  borderRadius: 6,
  background: 'var(--bg, #fff)',
  color: 'var(--text, #1b1b25)',
};

export function AddressBar({ router }: { router: unknown }) {
  const [a] = useState(() => adapt(router));
  const loc = useSyncExternalStore(a.subscribe, a.location, a.location);
  const href = `${loc.pathname}${loc.search}${loc.hash}`;
  const [draft, setDraft] = useState(href);
  useEffect(() => setDraft(href), [href]);
  return (
    <form
      role="navigation"
      aria-label="Адресная строка"
      style={bar}
      onSubmit={(e) => {
        e.preventDefault();
        a.go(draft.trim() || '/');
      }}
    >
      <button type="button" style={btn} onClick={a.back} aria-label="Назад" title="Назад">
        ←
      </button>
      <button type="button" style={btn} onClick={a.forward} aria-label="Вперёд" title="Вперёд">
        →
      </button>
      <input style={input} aria-label="Адрес" data-testid="address" value={draft} onChange={(e) => setDraft(e.target.value)} spellCheck={false} />
    </form>
  );
}

export default AddressBar;
