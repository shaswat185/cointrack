import { useSettings } from '../context/contexts';

export function WatchButton({ id, name }) {
  const { watchlist, toggleWatch } = useSettings();
  const watched = watchlist.includes(id);
  return (
    <button
      type="button"
      className={`star${watched ? ' on' : ''}`}
      aria-label={watched ? `Remove ${name} from watchlist` : `Add ${name} to watchlist`}
      onClick={() => toggleWatch(id)}
    >
      {watched ? '★' : '☆'}
    </button>
  );
}
