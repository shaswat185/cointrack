const MESSAGES = {
  // CoinGecko's rate-limit replies can lack CORS headers, which looks like a network error.
  0: 'Could not reach CoinGecko. Check your connection, or wait a minute if you refreshed often.',
  401: 'Invalid or missing CoinGecko API key.',
  403: 'CoinGecko has blocked this request.',
  404: 'Cryptocurrency not found.',
  429: 'Too many requests for the free CoinGecko API. Retrying automatically.',
};

const describeError = (error) => MESSAGES[error?.status] ?? 'Something went wrong while loading data.';

export function ErrorState({ error, onRetry }) {
  return (
    <div className="state" role="alert">
      <p>{describeError(error)}</p>
      {onRetry && (
        <button type="button" className="button primary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Shown above data we already have when a refresh did not succeed. */
export function StaleNotice({ error }) {
  if (!error) return null;
  return (
    <p className="notice" role="status">
      {describeError(error)} Showing the last saved data.
    </p>
  );
}

export function Skeleton({ rows = 8, label = 'Loading' }) {
  return (
    <div className="skeleton" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}
