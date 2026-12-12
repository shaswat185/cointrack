import { describe, expect, it } from 'vitest';
import { safeUrl, stripHtml, thumbnail } from './text';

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

describe('thumbnail', () => {
  it('asks CoinGecko for the small image instead of the large one', () => {
    expect(thumbnail('https://coin-images.coingecko.com/coins/images/1/large/bitcoin.png?1'))
      .toBe('https://coin-images.coingecko.com/coins/images/1/small/bitcoin.png?1');
  });
  it('leaves other addresses and empty values alone', () => {
    expect(thumbnail('https://img.test/large.png')).toBe('https://img.test/large.png');
    expect(thumbnail(undefined)).toBeUndefined();
  });
});
