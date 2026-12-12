import { describe, expect, it } from 'vitest';
import { findUnlock, validateVaada } from './vaada';

const HOUR = 3_600_000;

describe('validateVaada', () => {
  it('accepts a note with a target away from the current price', () => {
    expect(validateVaada({ note: 'Stay calm', target: '90', price: 100 })).toEqual({});
  });
  it('rejects empty notes and bad or equal targets', () => {
    expect(Object.keys(validateVaada({ note: '  ', target: 'x', price: 100 })).sort()).toEqual(['note', 'target']);
    expect(validateVaada({ note: 'a', target: '100', price: 100 }).target).toMatch(/different/i);
    expect(validateVaada({ note: 'a', target: '-1', price: 100 }).target).toBeTruthy();
  });
  it('limits the note length and needs a known price', () => {
    expect(validateVaada({ note: 'a'.repeat(501), target: '1', price: 2 }).note).toBeTruthy();
    expect(validateVaada({ note: 'a', target: '1', price: undefined }).target).toBeTruthy();
  });
});

describe('findUnlock', () => {
  const below = { target: 90, direction: 'below', createdAt: 10 * HOUR };

  it('opens when the current price reaches the level', () => {
    expect(findUnlock(below, { price: 90, updatedAt: 11 * HOUR })).toEqual({ price: 90, at: 11 * HOUR });
    expect(findUnlock(below, { price: 91, updatedAt: 11 * HOUR })).toBeNull();
    expect(findUnlock({ ...below, direction: 'above' }, { price: 95, updatedAt: 11 * HOUR })).toBeTruthy();
  });
  it('catches a move that happened while the app was closed', () => {
    const seen = { price: 100, updatedAt: 12 * HOUR, sparkline: [100, 80, 100] };
    expect(findUnlock(below, seen)).toEqual({ price: 80, at: 11 * HOUR });
  });
  it('ignores prices from before the note was sealed', () => {
    expect(findUnlock(below, { price: 80, updatedAt: 9 * HOUR })).toBeNull();
    expect(findUnlock(below, { price: 100, updatedAt: 11 * HOUR, sparkline: [80, 100, 100] })).toBeNull();
  });
});
