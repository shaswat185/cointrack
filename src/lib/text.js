// DOMParser builds an inert document: scripts do not run and images do not load.
export function stripHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style').forEach((node) => node.remove());
  return doc.body.textContent.trim();
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

/** List rows show 28px icons, so fetch CoinGecko's small variant rather than the 250px one. */
export function thumbnail(url) {
  return url?.replace(/^(https:\/\/(?:coin-images|assets)\.coingecko\.com\/coins\/images\/\d+)\/large\//, '$1/small/');
}
