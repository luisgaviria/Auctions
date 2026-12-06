import { createCardHTML } from './card';
import { createAuctionSkeletonHTML } from './utils';
import { fetchFavoritesList, initFavoritesClickHandler } from './favorites';

/** Reads apiUrl from the hidden #favorites-config element. */
function getApiUrl(): string {
  const el = document.getElementById('favorites-config') as HTMLElement | null;
  return el?.dataset.apiUrl ?? '';
}

function renderEmptyState(container: HTMLElement): void {
  container.innerHTML = `
    <div class="empty-state">
      <svg class="icon" aria-hidden="true"><use href="#icon-heart-o"></use></svg>
      <h2>No favorites yet</h2>
      <p>Mark auctions as favorites to track them here.</p>
      <a href="/" class="btn btn-primary">Browse Auctions</a>
    </div>`;
}

async function loadFavorites(): Promise<void> {
  if (!localStorage.getItem('jwt_token')) {
    window.location.href = '/login';
    return;
  }

  const container = document.getElementById('favorites-container');
  if (!container) return;

  container.innerHTML = `
    ${createAuctionSkeletonHTML(6)}`;

  try {
    const data = await fetchFavoritesList(getApiUrl());

    if (data.auctions.length === 0) {
      renderEmptyState(container);
      return;
    }

    container.innerHTML = data.auctions
      .map((auction) => createCardHTML(auction, { mapTrigger: false, favorited: true }))
      .join('');
  } catch {
    container.innerHTML = `
      <div class="error-state">
        <svg class="icon" aria-hidden="true"><use href="#icon-exclamation-circle"></use></svg>
        <h2>Error loading favorites</h2>
        <p>Something went wrong. Please try again.</p>
        <button id="favorites-retry-btn" class="btn btn-primary">Try Again</button>
      </div>`;
    document
      .getElementById('favorites-retry-btn')
      ?.addEventListener('click', () => window.location.reload());
  }
}

function initializeFavoritesPage(): void {
  const container = document.getElementById('favorites-container');
  if (!container || container.dataset.initialized === 'true') return;
  container.dataset.initialized = 'true';

  initFavoritesClickHandler({
    getApiUrl,
    onToggleSuccess: (button, wasFavorited) => {
      if (!wasFavorited) return;
      button.closest('.auction-card')?.remove();
      const container = document.getElementById('favorites-container');
      if (container && container.querySelectorAll('.auction-card').length === 0) {
        renderEmptyState(container);
      }
    },
  });
  loadFavorites();
}

document.addEventListener('astro:page-load', initializeFavoritesPage);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeFavoritesPage, { once: true });
} else {
  initializeFavoritesPage();
}
