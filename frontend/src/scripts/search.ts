import { state } from './state';
import { createCardHTML } from './card';
import { getFavoriteIds } from './favorites';
import { appendMapCards, clearMapCards } from './map-view';
import { showToast } from './toast';
import { createAuctionSkeletonHTML, escapeHtml, filterPastAuctions } from './utils';
import type { AuctionsResponse } from '../types/api';

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let activeSearchController: AbortController | null = null;

async function runSearch(query: string): Promise<void> {
  activeSearchController?.abort();
  const controller = new AbortController();
  activeSearchController = controller;

  state.loading = true;
  state.search = query.trim();

  const grid = document.getElementById('auctions-grid');
  const loadMoreBtns = ['load-more-btn', 'map-load-more-btn', 'drawer-load-more-btn'].map((id) =>
    document.getElementById(id) as HTMLButtonElement | null
  );

  if (grid) grid.innerHTML = createAuctionSkeletonHTML(state.LIMIT >= 3 ? 6 : state.LIMIT);

  try {
    const url = state.search
      ? `${state.apiUrl}/auctions?limit=${state.LIMIT}&offset=0&search=${encodeURIComponent(state.search)}`
      : `${state.apiUrl}/auctions?limit=${state.LIMIT}&offset=0`;

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('Server error');
    const data = (await res.json()) as AuctionsResponse;
    if (activeSearchController !== controller) return;

    const auctions = filterPastAuctions(data.auctions);
    const favoriteIds = await getFavoriteIds();

    if (grid) {
      grid.innerHTML = '';
      if (auctions.length === 0) {
        const searchLabel = state.search ? ` for "${escapeHtml(state.search)}"` : '';
        grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
          <p class="text-secondary">No auctions found${searchLabel}.</p>
        </div>`;
      } else {
        auctions.forEach((a) => {
          const tmp = document.createElement('div');
          tmp.innerHTML = createCardHTML(a, {
            favorited: favoriteIds?.has(a.id) ?? false,
          }).trim();
          if (tmp.firstElementChild) grid.appendChild(tmp.firstElementChild);
        });
      }
    }

    state.allAuctions = auctions;
    state.offset = data.auctions.length;
    state.hasMore = auctions.length === state.LIMIT;

    loadMoreBtns.forEach((btn) => {
      if (btn) btn.style.display = state.hasMore ? '' : 'none';
    });

    if (state.mapViewInitialised) {
      clearMapCards();
      appendMapCards(auctions, favoriteIds);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (grid) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <p class="text-secondary">Failed to load auctions. Please try again.</p>
      </div>`;
    }
    showToast('Search failed — please try again', 'error');
  } finally {
    if (activeSearchController === controller) {
      activeSearchController = null;
      state.loading = false;
      if (grid) grid.style.opacity = '';
    }
  }
}

export function initSearch(): void {
  const input = document.getElementById('auction-search') as HTMLInputElement | null;
  if (!input) return;

  const clearBtn = document.getElementById('search-clear-btn');

  input.addEventListener('input', () => {
    if (clearBtn) clearBtn.style.display = input.value ? '' : 'none';
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runSearch(input.value), 380);
  });

  clearBtn?.addEventListener('click', () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    input.value = '';
    clearBtn.style.display = 'none';
    input.focus();
    runSearch('');
  });
}
