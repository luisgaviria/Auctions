import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkFavoriteStatus } from '../../src/scripts/favorites';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('checkFavoriteStatus', () => {
  it('shows loading indicators until favorite status has loaded', async () => {
    const icon = { setAttribute: vi.fn() };
    const button = {
      dataset: { auctionId: '42', loading: 'false' },
      querySelector: vi.fn().mockReturnValue(icon),
      setAttribute: vi.fn(),
    };
    let resolveResponse!: (response: Response) => void;

    vi.stubGlobal('localStorage', { getItem: vi.fn().mockReturnValue('token') });
    vi.stubGlobal('document', {
      querySelectorAll: vi.fn().mockReturnValue([button]),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveResponse = resolve;
          })
      )
    );

    const request = checkFavoriteStatus('https://api.example.test');
    expect(button.dataset.loading).toBe('true');

    resolveResponse({
      ok: true,
      json: async () => ({ auctions: [{ id: 42 }] }),
    } as Response);
    await request;

    expect(button.dataset.loading).toBe('false');
    expect(icon.setAttribute).toHaveBeenCalledWith('href', '#icon-heart');
    expect(button.setAttribute).toHaveBeenCalledWith('aria-pressed', 'true');
  });
});
