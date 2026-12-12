import { describe, expect, it } from 'vitest';
import { safeUrl, stripHtml } from './text';

describe('stripHtml', () => {
  it('returns readable text without tags', () => {
    expect(stripHtml('Bitcoin is <a href="x">money</a>.')).toBe('Bitcoin is money.');
  });
  it('drops script contents and does not execute markup', () => {
    expect(stripHtml('a<script>alert(1)</script><img src=x onerror=alert(1)>b')).toBe('ab');
  });
  it('handles empty input', () => {
    expect(stripHtml(undefined)).toBe('');
  });
});

describe('safeUrl', () => {
  it('allows http and https only', () => {
    expect(safeUrl('https://bitcoin.org')).toBe('https://bitcoin.org/');
    expect(safeUrl('javascript:alert(1)')).toBeNull();
    expect(safeUrl('')).toBeNull();
    expect(safeUrl('not a url')).toBeNull();
  });
});
