import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { setTheme, useTheme, type ThemeChoice } from '../state/theme';
import { SearchDialog } from './SearchDialog';
import { Sidebar } from './Sidebar';

const THEME_NEXT: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_LABEL: Record<ThemeChoice, string> = { system: 'Тема: как в системе', light: 'Тема: светлая', dark: 'Тема: тёмная' };
const THEME_ICON: Record<ThemeChoice, string> = { system: '◐', light: '☀', dark: '☾' };

export function Layout() {
  const { choice } = useTheme();
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => setNavOpen(false), [location.pathname]);

  return (
    <div className="app">
      <header className="topbar">
        <button className="icon-btn nav-toggle" aria-label="Меню" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>
          ☰
        </button>
        <Link to="/" className="logo">
          <span className="logo-mark">{'{}'}</span>
          <span className="logo-text">React Academy</span>
        </Link>
        <nav className="topnav">
          <NavLink to="/roadmap">С чего начать</NavLink>
          <NavLink to="/map">Карта курса</NavLink>
          <NavLink to="/trainer">Тренажёр</NavLink>
          <NavLink to="/practice">Практика</NavLink>
          <NavLink to="/backend">Бэкенд</NavLink>
        </nav>
        <button className="search-trigger" onClick={() => setSearchOpen(true)}>
          <span>Поиск по урокам…</span>
          <kbd>⌘K</kbd>
        </button>
        <button className="icon-btn" title={THEME_LABEL[choice]} aria-label={THEME_LABEL[choice]} onClick={() => setTheme(THEME_NEXT[choice])}>
          {THEME_ICON[choice]}
        </button>
      </header>
      <div className="shell">
        <Sidebar open={navOpen} />
        {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
        <main className="main">
          <Outlet />
        </main>
      </div>
      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
