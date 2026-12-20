<script lang="ts">
  import '../styles/map.css';
  import { onMount, onDestroy } from 'svelte';
  import { escapeHtml, formatSiteName, sanitizeUrl } from '../scripts/utils';
  import type { Auction, AuctionsResponse } from '../types/api';
  import type { Map as MapLibreMap, Marker, Popup } from 'maplibre-gl';
  // `?url` tells Vite to copy the file to the build output and give us the hashed
  // URL as a string — without injecting the CSS into the page automatically.
  // We inject the <link> tag lazily in onMount so it never blocks the initial load.
  import maplibreCssUrl from 'maplibre-gl/dist/maplibre-gl.css?url';

  export let auctions: Auction[] = [];
  export let apiUrl: string = '';

  let mapContainer: HTMLDivElement;
  let map: MapLibreMap | null = null;
  // Populated by the dynamic import inside onMount — null until first activation.
  let maplibregl: typeof import('maplibre-gl').default | null = null;
  // Each entry: { id, marker, lngLat, popup }
  let markers: { id: number; marker: Marker; lngLat: [number, number]; popup: Popup }[] = [];
  let activePopup: Popup | null = null;

  function validCoord(a: Auction): boolean {
    const lat = parseFloat(a.lat), lng = parseFloat(a.lng);
    return !isNaN(lat) && !isNaN(lng) && lat !== 0 && lng !== 0;
  }

  function clearMarkers(): void {
    markers.forEach(({ marker }) => marker.remove());
    markers = [];
    if (activePopup) { activePopup.remove(); activePopup = null; }
  }

  function renderMarkers(auctionList: Auction[]): void {
    if (!map || !maplibregl) return;
    const mapInstance = map;
    const mapLibrary = maplibregl;
    clearMarkers();

    auctionList.filter(validCoord).forEach(auction => {
      const lat = parseFloat(auction.lat);
      const lng = parseFloat(auction.lng);
      const lngLat: [number, number] = [lng, lat];

      const el = document.createElement('div');
      el.className = 'map-marker';

      const popupLink = (rawUrl: string | undefined, cls: string, label: string) => {
        const safe = sanitizeUrl(rawUrl);
        return safe
          ? `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer" class="popup-btn ${cls}">${label}</a>`
          : '';
      };

      const popupBtns = [
        popupLink(auction.link, 'popup-btn--listing', 'Listing'),
        popupLink(auction.zillow_url, 'popup-btn--zillow', 'Zillow'),
        popupLink(auction.street_view_url, 'popup-btn--maps', 'Maps'),
        popupLink(auction.registry_deep_link || auction.registry_url, 'popup-btn--registry', 'Registry'),
      ].filter(Boolean).join('');

      const safeAddress = escapeHtml(auction.address || 'Address unavailable');
      const safeCity = escapeHtml(auction.city);
      const safeState = escapeHtml(auction.state);
      const safeDate = escapeHtml(auction.date);
      const safeDeposit = escapeHtml(auction.deposit);
      const safeSiteName = escapeHtml(formatSiteName(auction.site_name));

      const popup = new mapLibrary.Popup({
        offset: 18,
        closeButton: false,
        maxWidth: '280px',
        className: 'auction-popup',
      }).setHTML(`
        <div class="popup-inner">
          <p class="popup-address">${safeAddress}</p>
          ${safeCity && safeState ? `<p class="popup-location">${safeCity}, ${safeState}</p>` : ''}
          <div class="popup-meta">
            ${safeDate ? `<span class="popup-chip">${safeDate}</span>` : ''}
            ${safeDeposit ? `<span class="popup-chip">${safeDeposit}</span>` : ''}
          </div>
          ${safeSiteName ? `<p class="popup-source">${safeSiteName}</p>` : ''}
          ${popupBtns ? `<div class="popup-actions">${popupBtns}</div>` : ''}
        </div>
      `);

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        // Always fly to the tapped marker so it's centred on screen.
        mapInstance.flyTo({ center: lngLat, zoom: Math.max(mapInstance.getZoom(), 14), duration: 500 });

        // Always show the beautiful MapLibre popup regardless of screen size
        if (activePopup) activePopup.remove();
        popup.setLngLat(lngLat).addTo(mapInstance);
        activePopup = popup;

        // Notify the sidebar/sheet — include the full auction object so the
        // mobile sheet can render a complete card without a second fetch.
        mapContainer.dispatchEvent(new CustomEvent('markerclick', {
          bubbles: true,
          detail: { id: auction.id, auction },
        }));
      });

      const marker = new mapLibrary.Marker({ element: el, anchor: 'center' })
        .setLngLat(lngLat)
        .addTo(mapInstance);

      markers.push({ id: auction.id, marker, lngLat, popup });
    });
  }

  let destroyed = false;

  async function fetchAllMapAuctions(): Promise<Auction[]> {
    const url = `${apiUrl}/auctions?north=90&south=-90&east=180&west=-180`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as AuctionsResponse;
      return data.auctions;
    } catch (err) {
      console.error('[Map] failed to load all auctions:', err);
      return auctions;
    }
  }

  onMount(async () => {
    // Guard against HMR double-initialisation.
    if (map) return;

    // ── Lazy activation ────────────────────────────────────────────────────────
    // Don't load the 286 KiB MapLibre library until the user opens map view.
    // 'resizemap' is dispatched by setView() in index.astro after the container
    // is made visible (display:flex).  We block here so MapLibre is never
    // downloaded on a page load where the user stays in grid view.
    await new Promise(resolve => {
      mapContainer.addEventListener('resizemap', resolve, { once: true });
    });

    // Fetch all geocoded auctions in parallel with loading MapLibre so the
    // sidebar and markers populate immediately once ready.
    const allAuctionsPromise = fetchAllMapAuctions().then((allAuctions) => {
      if (!destroyed && mapContainer) {
        mapContainer.dispatchEvent(new CustomEvent('auctionresultschange', {
          bubbles: true,
          detail: { auctions: allAuctions },
        }));
      }
      return allAuctions;
    });

    // ── Dynamic import (separate Vite chunk, only fetched on demand) ───────────
    const mapLibrary = (await import('maplibre-gl')).default;
    if (destroyed) return;
    maplibregl = mapLibrary;

    // ── Inject MapLibre CSS lazily ─────────────────────────────────────────────
    // maplibreCssUrl is a Vite ?url import: the file is in the build output but
    // the <link> tag is only added now, not on the initial page load.
    if (!document.getElementById('maplibre-gl-css')) {
      const link = document.createElement('link');
      link.id   = 'maplibre-gl-css';
      link.rel  = 'stylesheet';
      link.href = maplibreCssUrl;
      document.head.appendChild(link);
    }

    // ── Initialise map ─────────────────────────────────────────────────────────
    const maptilerKey = import.meta.env.VITE_MAPTILER_KEY || import.meta.env.VITE_MAPTILER_API_KEY;
    const mapStyle = maptilerKey 
      ? `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${maptilerKey}`
      : {
          version: 8,
          sources: {
            'osm-tiles': {
              type: 'raster',
              tiles: ['https://a.tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              attribution: '© OpenStreetMap contributors'
            }
          },
          layers: [{
            id: 'osm-tiles-layer',
            type: 'raster',
            source: 'osm-tiles',
            minzoom: 0,
            maxzoom: 19
          }]
        };

    const mapInstance = new mapLibrary.Map({
      container: mapContainer,
      style: mapStyle,
      center: [-71.75, 42.15],
      zoom: 7.5,
      attributionControl: false
    });
    map = mapInstance;
    mapInstance.addControl(new mapLibrary.NavigationControl(), 'top-right');

    mapInstance.on('load', async () => {
      const allAuctions = await allAuctionsPromise;
      if (destroyed || !map) return;

      renderMarkers(allAuctions);

      const valid = allAuctions.filter(validCoord);
      if (valid.length === 1) {
        mapInstance.flyTo({ center: [parseFloat(valid[0].lng), parseFloat(valid[0].lat)], zoom: 12 });
      } else if (valid.length > 1) {
        const bounds = new mapLibrary.LngLatBounds();
        valid.forEach(a => bounds.extend([parseFloat(a.lng), parseFloat(a.lat)]));
        mapInstance.fitBounds(bounds, { padding: 60, maxZoom: 12 });
      }
    });

    mapInstance.on('click', (e) => {
      if (!(e.originalEvent.target as Element | null)?.closest('.map-marker')) {
        if (activePopup) { activePopup.remove(); activePopup = null; }
        // On mobile, dismiss the carousel when tapping the map background.
        if (window.innerWidth < 768) {
          mapContainer.dispatchEvent(new CustomEvent('closemarkercarousel', { bubbles: true }));
        }
      }
    });

    // Subsequent resizemap events (user toggles back to map view after closing it).
    mapContainer.addEventListener('resizemap', () => mapInstance.resize());

    // 'flytomarker' is dispatched by the sidebar card click handler in index.astro.
    mapContainer.addEventListener('flytomarker', (event) => {
      const { id } = (event as CustomEvent<{ id: number }>).detail;
      const entry = markers.find(m => m.id === id);
      if (!entry) return;

      if (activePopup) { activePopup.remove(); activePopup = null; }

      mapInstance.flyTo({ center: entry.lngLat, zoom: 15, duration: 700 });
      mapInstance.once('moveend', () => {
        entry.popup.setLngLat(entry.lngLat).addTo(mapInstance);
        activePopup = entry.popup;
      });
    });

    // 'pantomarker' is dispatched by the carousel scroll handler — pan the map
    // to centre a marker without opening its popup (no flyTo zoom change).
    mapContainer.addEventListener('pantomarker', (event) => {
      const { id } = (event as CustomEvent<{ id: number }>).detail;
      const entry = markers.find(m => m.id === id);
      if (!entry) return;
      mapInstance.easeTo({ center: entry.lngLat, duration: 300 });
    });
  });

  onDestroy(() => {
    destroyed = true;
    clearMarkers();
    if (map) {
      map.remove();
      map = null; // prevent HMR 'container already initialized' on re-mount
    }
  });
</script>

<div bind:this={mapContainer} class="map-container"></div>
