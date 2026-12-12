import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../context/contexts';

/** Thumb-reachable navigation for phones. */
export function BottomNav() {
  const { pathname, search } = useLocation();
  const { watchlist } = useSettings();
  const watching = pathname === '/' && new URLSearchParams(search).get('tab') === 'watchlist';
  const items = [
    ['/', '◉', 'Markets', pathname === '/' && !watching],
    ['/?tab=watchlist', '★', `Watchlist${watchlist.length ? ` (${watchlist.length})` : ''}`, watching],
    ['/portfolio', '▣', 'Portfolio', pathname === '/portfolio'],
  ];
  return (
    <nav className="bottom-nav" aria-label="Main">
      {items.map(([to, icon, label, active]) => (
        <Link key={to} to={to} aria-current={active ? 'page' : undefined}>
          <span aria-hidden="true">{icon}</span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
