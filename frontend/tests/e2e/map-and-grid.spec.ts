import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('https://*.tile.openstreetmap.org/**', async (route) => {
    const response = await route.fetch({ url: 'http://127.0.0.1:18080/tile.png' });
    await route.fulfill({ response });
  });
  await page.route('https://api.maptiler.com/**', (route) => route.abort());
});

test('grid view renders SSR auctions, supports search, and loads remaining pages', async ({ page }) => {
  await page.goto('/');

  const gridCards = page.locator('#auctions-grid .auction-card');
  await expect(gridCards).toHaveCount(20);

  // Load More appends the remaining 6 mock auctions (26 total) and hides itself.
  const loadMoreBtn = page.locator('#load-more-btn');
  await expect(loadMoreBtn).toBeVisible();
  await loadMoreBtn.click();
  await expect(gridCards).toHaveCount(26);
  await expect(loadMoreBtn).toBeHidden();

  // Search filters by city and clear button restores results.
  const searchInput = page.locator('#auction-search');
  await searchInput.fill('Worcester');
  await expect(gridCards).toHaveCount(3);
  await expect(gridCards.first()).toContainText('Worcester');

  await page.locator('#search-clear-btn').click();
  await expect(gridCards).toHaveCount(20);
});

test('Show Map lazily mounts MapLibre, loads all geocoded markers immediately, and omits map pagination/area-search buttons', async ({
  page,
}) => {
  await page.goto('/');

  // Lazy-loading invariant: MapLibre container does not exist before toggling map view.
  await expect(page.locator('.map-container')).toHaveCount(0);

  await page.locator('#view-toggle-btn').click();
  await expect(page.locator('#map-split')).toBeVisible();
  await expect(page.locator('#toggle-label')).toHaveText('Grid View');

  // All 25 geocoded auctions across pages must render immediately (not truncated to page 1 or 3).
  const markers = page.locator('.map-marker');
  await expect(markers).toHaveCount(25, { timeout: 15_000 });

  const sidebarCards = page.locator('#map-card-list .auction-card');
  await expect(sidebarCards).toHaveCount(25);

  // Removed buttons must stay absent in map view.
  await expect(page.locator('#map-load-more-btn')).toHaveCount(0);
  await expect(page.locator('#drawer-load-more-btn')).toHaveCount(0);
  await expect(page.locator('.search-area-btn')).toHaveCount(0);

  // Clicking a marker opens its MapLibre popup and highlights the matching sidebar card.
  await markers.first().click({ force: true });
  await expect(page.locator('.auction-popup .popup-address')).toHaveText('100 Main Street');
  await expect(
    page.locator('#map-card-list .map-trigger-card[data-auction-id="1001"]'),
  ).toHaveClass(/is-active-highlight/);

  // Clicking a different sidebar card flies to that marker and opens its popup.
  await page.locator('#map-card-list .map-trigger-card[data-auction-id="1005"]').click();
  await expect(page.locator('.auction-popup .popup-address')).toHaveText('104 Main Street', {
    timeout: 10_000,
  });

  // Toggling back restores grid view.
  await page.locator('#view-toggle-btn').click();
  await expect(page.locator('#map-split')).toBeHidden();
  await expect(page.locator('#auctions-page')).toBeVisible();
});
