import { state } from './state';
import { showToast } from './toast';
import type { AuctionsResponse } from '../types/api';

export interface FavoritesHandlerOptions {
  getApiUrl?: () => string;
  onToggleSuccess?: (button: HTMLButtonElement, wasFavorited: boolean, auctionId: number) => void;
}

export async function fetchFavoritesList(apiUrl: string): Promise<AuctionsResponse> {
  const token = localStorage.getItem('jwt_token');
  const response = await fetch(`${apiUrl}/favorites`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'include',
  });
  if (!response.ok) throw new Error('Failed to load favorites');
  return (await response.json()) as AuctionsResponse;
}

export async function checkFavoriteStatus(apiUrl: string = state.apiUrl): Promise<void> {
  if (!localStorage.getItem('jwt_token')) return;
  try {
    const data = await fetchFavoritesList(apiUrl);
    const favoriteIds = new Set<number>(data.auctions.map((auction) => auction.id));
    document.querySelectorAll<HTMLElement>('.favorite-btn').forEach((btn) => {
      const id = parseInt(btn.dataset.auctionId ?? '', 10);
      const useEl = btn.querySelector('use');
      if (!useEl) return;
      const isFav = favoriteIds.has(id);
      useEl.setAttribute('href', isFav ? '#icon-heart' : '#icon-heart-o');
      btn.setAttribute('aria-pressed', String(isFav));
    });
  } catch {
    /* silently ignore */
  }
}

export function initFavoritesClickHandler(options: FavoritesHandlerOptions = {}): void {
  const resolveApiUrl = options.getApiUrl ?? (() => state.apiUrl);

  document.addEventListener('click', async (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('.favorite-btn');
    if (!button) return;
    e.preventDefault();
    e.stopPropagation();

    const token = localStorage.getItem('jwt_token');
    if (!token) {
      window.location.href = '/login';
      return;
    }
    if (button.dataset.loading === 'true') return;

    const auctionId = parseInt(button.dataset.auctionId ?? '', 10);
    if (isNaN(auctionId)) return;

    const useEl = button.querySelector('use');
    if (!useEl) return;
    const isFavorited = useEl.getAttribute('href') === '#icon-heart';

    try {
      button.dataset.loading = 'true';
      const endpoint = isFavorited ? 'remove' : 'add';
      const response = await fetch(`${resolveApiUrl()}/favorites/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ auction_id: auctionId }),
        credentials: 'include',
      });
      if (response.ok) {
        document.querySelectorAll(`.favorite-btn[data-auction-id="${auctionId}"]`).forEach((btn) => {
          const u = btn.querySelector('use');
          if (!u) return;
          u.setAttribute('href', isFavorited ? '#icon-heart-o' : '#icon-heart');
          btn.setAttribute('aria-pressed', String(!isFavorited));
        });
        options.onToggleSuccess?.(button, isFavorited, auctionId);
        showToast(
          isFavorited ? 'Removed from favorites' : 'Added to favorites',
          isFavorited ? 'info' : 'success'
        );
      } else {
        showToast('Error updating favorites', 'error');
      }
    } catch {
      showToast('Network error occurred', 'error');
    } finally {
      button.dataset.loading = 'false';
    }
  });
}
