import { NavLink, Link, Outlet, useLocation } from 'react-router-dom';
import { useEffect, useRef } from 'react';
import { useStore } from '../store';
import { IconDashboard, IconData, IconJournal, IconLibrary, IconPlus } from './Icons';

const NAV = [
  { to: '/', label: 'Dashboard', icon: <IconDashboard />, end: true },
  { to: '/library', label: 'My Library', icon: <IconLibrary />, end: false },
  { to: '/journal', label: 'Founder Journal', icon: <IconJournal />, end: false },
];

export function Layout() {
  const { storageProblem, dismissProblem, storageKind } = useStore();
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  // Move focus to the page on route change so keyboard/screen-reader users start at the content.
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="Founder Intelligence home">
          <span className="brand-mark" aria-hidden="true">
            FI
          </span>
          <span className="brand-name">Founder Intelligence</span>
        </Link>
        <Link to="/books/new" className="btn btn-primary btn-add">
          <IconPlus /> Add book
        </Link>
        <nav aria-label="Main">
          <ul className="nav-list">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="nav-link">
                  {n.icon}
                  <span>{n.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <NavLink to="/data" className="nav-link nav-link-quiet">
          <IconData />
          <span>Backup &amp; data</span>
        </NavLink>
      </aside>

      <div className="content">
        <header className="topbar">
          <Link to="/" className="brand" aria-label="Founder Intelligence home">
            <span className="brand-mark" aria-hidden="true">
              FI
            </span>
            <span className="brand-name">Founder Intelligence</span>
          </Link>
          <Link to="/books/new" className="btn btn-primary btn-sm">
            <IconPlus /> Add book
          </Link>
        </header>

        {storageProblem && (
          <div className="banner banner-warn" role="alert">
            <p>{storageProblem}</p>
            <div className="banner-actions">
              {storageKind === 'memory' && (
                <Link to="/data" className="btn btn-sm">
                  Export backup
                </Link>
              )}
              <button type="button" className="btn btn-sm" onClick={dismissProblem}>
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main id="main" ref={mainRef} tabIndex={-1} className="main">
          <Outlet />
        </main>
      </div>

      <nav className="tabbar" aria-label="Main">
        <ul>
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink to={n.to} end={n.end} className="tab-link">
                {n.icon}
                <span>{n.label.replace('My ', '').replace('Founder ', '')}</span>
              </NavLink>
            </li>
          ))}
          <li>
            <NavLink to="/data" className="tab-link">
              <IconData />
              <span>Data</span>
            </NavLink>
          </li>
        </ul>
      </nav>
    </div>
  );
}
