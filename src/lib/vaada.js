import { hourlySeries } from './chart';

export const NOTE_LIMIT = 500;

export function validateVaada({ note, target, price }) {
  const errors = {};
  const level = Number(target);
  if (!note.trim()) errors.note = 'Write a message first.';
  else if (note.length > NOTE_LIMIT) errors.note = `Keep it under ${NOTE_LIMIT} characters.`;
  if (!price) errors.target = 'Wait for the current price to load.';
  else if (!(level > 0) || !Number.isFinite(level)) errors.target = 'Enter a price greater than 0.';
  else if (level === price) errors.target = 'Pick a price different from the current one.';
  return errors;
}

/** Returns when and at what price the level was reached after sealing, or null. */
export function findUnlock({ target, direction, createdAt }, { price, updatedAt, sparkline }) {
  if (price == null || updatedAt < createdAt) return null;
  const reached = (value) => (direction === 'above' ? value >= target : value <= target);
  const history = sparkline ? hourlySeries(sparkline, updatedAt, price) : [];
  const hit = history.find(([time, value]) => time >= createdAt && reached(value));
  if (hit) return { price: hit[1], at: hit[0] };
  return reached(price) ? { price, at: updatedAt } : null;
}
