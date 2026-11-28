import type { AuctionCardData } from '../types/api';
import { escapeHtml, formatSiteName, getStatusCategory, sanitizeUrl, toISODate } from './utils';

export { formatSiteName, getStatusCategory };

export interface CardRenderOptions {
  mapTrigger?: boolean;
  favorited?: boolean;
  showResearchToolbar?: boolean;
}

function renderResearchLink(
  rawUrl: string | undefined,
  modifier: string,
  title: string,
  label: string,
  iconId: string
): string {
  const safeUrl = sanitizeUrl(rawUrl);
  if (!safeUrl) return '';
  const escapedUrl = escapeHtml(safeUrl);
  const escapedTitle = escapeHtml(title);
  return `<a href="${escapedUrl}" target="_blank" rel="noopener noreferrer" class="research-btn research-btn--${modifier}" title="${escapedTitle}" aria-label="${escapedTitle}"><svg aria-hidden="true" width="14" height="14"><use href="#${iconId}"></use></svg><span>${label}</span></a>`;
}

export function createCardHTML(auction: AuctionCardData, options: CardRenderOptions = {}): string {
  const {
    mapTrigger = true,
    favorited = false,
    showResearchToolbar = true,
  } = options;

  const date = escapeHtml(auction.date || '—');
  const isoDate = escapeHtml(toISODate(auction.date || ''));
  const time = escapeHtml(auction.time || '');
  const deposit = escapeHtml(auction.deposit || '—');
  const address = escapeHtml(auction.address || 'Address not available');
  const status = escapeHtml(auction.status || 'On Schedule');
  const safeLink = escapeHtml(sanitizeUrl(auction.link) || '#');
  const statusCat = getStatusCategory(auction.status || '');
  const siteName = escapeHtml(formatSiteName(auction.site_name || ''));

  const locationLine =
    auction.city && auction.state
      ? `<p class="location-line">${escapeHtml(auction.city)}, ${escapeHtml(auction.state)}</p>`
      : '';
  const auctioneerHtml = siteName ? `<span class="auctioneer-label">${siteName}</span>` : '';

  const registryTarget = auction.registry_deep_link || auction.registry_url;
  const registryLabel = auction.registry_book
    ? `Registry · Bk ${escapeHtml(auction.registry_book)}`
    : 'Registry';
  const registryTitle = auction.registry_book
    ? `Registry of Deeds — Book ${auction.registry_book}, Page ${auction.registry_page ?? ''}`
    : 'View Registry of Deeds';

  const toolbarHtml = showResearchToolbar
    ? `<div class="card-research">${[
        renderResearchLink(auction.link, 'auction', 'View auction listing', 'Listing', 'icon-listing'),
        renderResearchLink(auction.zillow_url, 'zillow', 'View on Zillow', 'Zillow', 'icon-zillow'),
        renderResearchLink(auction.street_view_url, 'streetview', 'View on Google Maps', 'Maps', 'icon-maps'),
        renderResearchLink(registryTarget, 'registry', registryTitle, registryLabel, 'icon-registry'),
      ].join('')}</div>`
    : '';

  const cardClass = mapTrigger ? 'auction-card map-trigger-card' : 'auction-card';
  const favTitle = favorited ? 'Remove from favorites' : 'Add to favorites';
  const favIcon = favorited ? '#icon-heart' : '#icon-heart-o';
  const safeId = escapeHtml(auction.id);

  return `
    <div class="${cardClass}"
         data-auction-id="${safeId}"
         ${isoDate ? `data-date="${isoDate}"` : ''}
         data-link="${safeLink}"
         aria-label="Auction: ${address}">
      <div class="card-spotlight" aria-hidden="true"></div>
      <div class="card-inner">
        <div class="card-header">
          <div class="status-indicator" data-status="${statusCat}">
            <span class="status-dot"></span>
            <span class="status-text">${status}</span>
          </div>
          ${auctioneerHtml}
        </div>
        <div class="card-address-block">
          <div class="property-address">${address}</div>
          ${locationLine}
        </div>
        <div class="card-data-row">
          <div class="data-cell">
            <span class="data-value">${date}</span>
            <span class="data-label">Date</span>
          </div>
          <div class="data-cell">
            <span class="data-value${time ? '' : ' data-value--tbd'}">${time || 'TBD'}</span>
            <span class="data-label">Time</span>
          </div>
          <div class="data-cell">
            <span class="data-value">${deposit}</span>
            <span class="data-label">Deposit</span>
          </div>
        </div>
        <div class="card-footer">
          <button class="favorite-btn"
            data-auction-id="${safeId}"
            data-loading="false"
            title="${favTitle}"
            aria-pressed="${String(favorited)}"
            aria-label="${favTitle}">
            <svg class="icon" aria-hidden="true"><use href="${favIcon}"></use></svg>
            <div class="fav-spinner"></div>
          </button>
        </div>
      </div>
      ${toolbarHtml}
    </div>`;
}
