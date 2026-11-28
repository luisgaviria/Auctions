import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  escapeHtml,
  filterPastAuctions,
  sanitizeUrl,
  titleCase,
  toISODate,
} from '../../src/scripts/utils';

afterEach(() => {
  vi.useRealTimers();
});

describe('escapeHtml', () => {
  it('escapes special HTML characters', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;'
    );
  });
});

describe('sanitizeUrl', () => {
  it('allows http, https, and single-slash relative URLs', () => {
    expect(sanitizeUrl('https://example.com/path?a=1')).toBe('https://example.com/path?a=1');
    expect(sanitizeUrl('http://example.com')).toBe('http://example.com/');
    expect(sanitizeUrl('/report/12-main-st')).toBe('/report/12-main-st');
  });

  it('rejects javascript:, data:, and protocol-relative URLs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeUrl('//evil.example/phish')).toBe('');
  });
});

describe('toISODate and filterPastAuctions', () => {
  it('normalizes display dates without timezone drift and filters past ET dates', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T14:00:00Z')); // 2026-06-15 in ET

    expect(toISODate('Jun 15, 2026')).toBe('2026-06-15');
    expect(toISODate('2026-06-15')).toBe('2026-06-15');

    const kept = filterPastAuctions([
      { id: 1, date: 'Jun 14, 2026' },
      { id: 2, date: 'Jun 15, 2026' },
      { id: 3, date: '2026-06-16' },
      { id: 4, date: '' },
    ]);
    expect(kept.map((a) => a.id)).toEqual([2, 3, 4]);
  });

  it('titleCases uppercase city names', () => {
    expect(titleCase('NEW BEDFORD')).toBe('New Bedford');
  });
});
