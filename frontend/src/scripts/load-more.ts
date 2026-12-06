import { state } from './state';
import { createCardHTML } from './card';
import { getFavoriteIds } from './favorites';
import { appendMapCards } from './map-view';
import { showToast } from './toast';
import { createAuctionSkeletonHTML, filterPastAuctions } from './utils';
import type { AuctionsResponse } from '../types/api';

export async function loadMore(triggerBtn: HTMLButtonElement): Promise<void> {
  if (state.loading || !state.hasMore) return;
  state.loading = true;

  const origText = triggerBtn.textContent ?? 'Load More';
  triggerBtn.textContent = 'Loading…';
  triggerBtn.disabled    = true;

  const grid = document.getElementById('auctions-grid');
  if (grid) grid.insertAdjacentHTML('beforeend', createAuctionSkeletonHTML(3));

  const topLoader = document.getElementById('top-loader');
  if (topLoader) {
    topLoader.classList.remove('done');
    topLoader.classList.add('loading');
  }

  try {
    const searchParam = state.search ? `&search=${encodeURIComponent(state.search)}` : '';
    const response = await fetch(`${state.apiUrl}/auctions?limit=${state.LIMIT}&offset=${state.offset}${searchParam}`);
    if (!response.ok) throw new Error('Server error');
    const data        = await response.json() as AuctionsResponse;
    const responseAuctions = data.auctions;
    const newAuctions = filterPastAuctions(responseAuctions);
    const favoriteIds = await getFavoriteIds();

    if (grid) {
      grid.querySelectorAll('[data-auction-skeleton]').forEach((skeleton) => skeleton.remove());
    }

    const newElements: HTMLElement[] = [];

    newAuctions.forEach((a) => {
      const temp = document.createElement('div');
      temp.innerHTML = createCardHTML(a, {
        favorited: favoriteIds?.has(a.id) ?? false,
      }).trim();
      const el = temp.firstElementChild as HTMLElement | null;
      if (el && grid) {
        el.style.opacity = '0';
        el.style.transform = 'translateX(40px)';
        el.style.transition = 'none';
        grid.appendChild(el);
        newElements.push(el);
      }
    });

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        newElements.forEach((el, i) => {
          el.style.transition = `opacity 0.5s cubic-bezier(0.16,1,0.3,1) ${i * 70}ms, transform 0.5s cubic-bezier(0.16,1,0.3,1) ${i * 70}ms`;
          el.style.opacity = '1';
          el.style.transform = 'translateX(0)';
          el.classList.add('revealed');
        });
      });
    });

    document.dispatchEvent(new CustomEvent('auctioncardsadded'));

    if (state.mapViewInitialised) appendMapCards(newAuctions, favoriteIds);

    state.allAuctions = [...state.allAuctions, ...newAuctions];
    state.offset     += responseAuctions.length;

    if (newAuctions.length < state.LIMIT) {
      state.hasMore = false;
      ['load-more-btn', 'map-load-more-btn', 'drawer-load-more-btn'].forEach(id => {
        const b = document.getElementById(id);
        if (b) b.style.display = 'none';
      });
    }

  } catch {
    showToast('Failed to load more auctions', 'error');
  } finally {
    state.loading = false;
    grid?.querySelectorAll('[data-auction-skeleton]').forEach((skeleton) => skeleton.remove());
    if (state.hasMore) {
      triggerBtn.textContent = origText;
      triggerBtn.disabled    = false;
    }
    if (topLoader) {
      topLoader.classList.add('done');
      setTimeout(() => topLoader.classList.remove('loading', 'done'), 400);
    }
  }
}
