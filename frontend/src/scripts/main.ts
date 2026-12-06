import { initState, state } from './state';
import { checkFavoriteStatus, getFavoriteIds, initFavoritesClickHandler } from './favorites';
import { loadMore } from './load-more';
import { initDrawer } from './drawer';
import { populateMapCards, setView, showMarkerCarousel, hideMarkerCarousel } from './map-view';
import type { Auction, AuctionResultsChangedDetail, MarkerClickDetail } from '../types/api';
import { createCardHTML } from './card';

let sharedInteractionsInitialized = false;

async function initializeHomePage(): Promise<void> {
  if (!document.getElementById('page-config')) return;

  initState();
  initFavoritesClickHandler();
  initDrawer();

  document.getElementById('load-more-btn')
    ?.addEventListener('click', (e) => loadMore(e.currentTarget as HTMLButtonElement));
  document.getElementById('map-load-more-btn')
    ?.addEventListener('click', (e) => loadMore(e.currentTarget as HTMLButtonElement));

  document.getElementById('view-toggle-btn')
    ?.addEventListener('click', () => setView(!state.isMapView));

  const favoriteIds = await checkFavoriteStatus();
  const grid = document.getElementById('auctions-grid');
  if (grid) {
    if (state.allAuctions.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-search"></i>
          <h2>No auctions available</h2>
          <p>There are currently no auctions listed. Please check back later.</p>
        </div>`;
    } else {
      grid.innerHTML = state.allAuctions
        .map((auction) => createCardHTML(auction, {
          favorited: favoriteIds?.has(auction.id) ?? false,
        }))
        .join('');
    }
  }

  if (state.isMapView) populateMapCards(state.allAuctions, favoriteIds);

  if (!sharedInteractionsInitialized) {
    sharedInteractionsInitialized = true;

    // Card click → fly map to marker.
    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const card = target.closest<HTMLElement>('.map-trigger-card');
      if (!card) return;
      if (target.closest('.favorite-btn, .research-btn')) return;
      const id = parseInt(card.dataset.auctionId ?? '', 10);
      if (isNaN(id)) return;
      document.querySelector('.map-container')?.dispatchEvent(
        new CustomEvent('flytomarker', { bubbles: false, detail: { id } })
      );
    });
  }

  // Marker click → mobile: show carousel; desktop: scroll & highlight sidebar card.
  document.getElementById('split-right')?.addEventListener('markerclick', (e: Event) => {
    const detail = (e as CustomEvent<MarkerClickDetail>).detail;
    const id = detail?.id;
    if (!id) return;

    if (window.innerWidth < 768) {
      if (detail.auction) showMarkerCarousel(detail.auction);
      return;
    }

    const card = document.querySelector<HTMLElement>(
      `.map-trigger-card[data-auction-id="${id}"]`
    );
    if (!card) return;
    setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'center' }), 10);
    card.classList.remove('is-active-highlight');
    void card.offsetWidth;
    card.classList.add('is-active-highlight');
    setTimeout(() => card.classList.remove('is-active-highlight'), 2000);
  });

  // Close carousel via button or map background tap.
  document.getElementById('carousel-close')?.addEventListener('click', hideMarkerCarousel);
  document.getElementById('split-right')?.addEventListener('closemarkercarousel', hideMarkerCarousel);

  // Bbox search results → refresh sidebar cards.
  document.getElementById('split-right')?.addEventListener('auctionresultschange', async (e: Event) => {
    const detail = (e as CustomEvent<AuctionResultsChangedDetail>).detail;
    const newAuctions: Auction[] = detail?.auctions ?? [];
    state.currentMapAuctions = newAuctions;
    const favoriteIds = await getFavoriteIds();
    populateMapCards(newAuctions, favoriteIds);
    const mapBtn = document.getElementById('map-load-more-btn');
    if (mapBtn) mapBtn.style.display = 'none';
  });
}

document.addEventListener('astro:page-load', initializeHomePage);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => void initializeHomePage(), { once: true });
} else {
  void initializeHomePage();
}
