import { Link, NavLink } from 'react-router-dom';
import { CURRENCIES, useSettings } from '../context/contexts';
import { PHONE, useMediaQuery } from '../hooks/useMediaQuery';

export function Header() {
  const { currency, setCurrency, theme, toggleTheme } = useSettings();
  const phone = useMediaQuery(PHONE);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <header className="header">
      <Link to="/" className="brand">
        <img src="/cryptocurrency.png" alt="" width="28" height="28" />
        CoinTrack
      </Link>
      {!phone && (
        <nav aria-label="Main">
          <NavLink to="/" end>Markets</NavLink>
          <NavLink to="/portfolio">Portfolio</NavLink>
        </nav>
      )}
      <div className="header-actions">
        <label>
          <span className="sr-only">Currency</span>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c.toUpperCase()}</option>
            ))}
          </select>
        </label>
        <button type="button" className="button" onClick={toggleTheme} aria-label={`Switch to ${next} theme`}>
          {theme === 'dark' ? '☀' : '☾'}
        </button>
      </div>
    </header>
  );
}
