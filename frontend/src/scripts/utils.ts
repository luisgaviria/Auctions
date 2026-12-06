export type StatusCategory = 'active' | 'postponed' | 'muted';

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/**
 * Allows only http(s) URLs and safe root-relative paths; rejects javascript:, data:, etc.
 */
export function sanitizeUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function getStatusCategory(s: string): StatusCategory {
  const lower = (s || '').toLowerCase();
  if (lower.includes('postponed')) return 'postponed';
  if (!s || lower === 'date tbd' || lower === 'tbd') return 'muted';
  return 'active';
}

export function formatSiteName(s: string): string {
  if (!s) return '';
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[\s_-]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

export function titleCase(s: string): string {
  return (s || '').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function toISODate(str: string): string {
  if (!str) return '';
  const trimmed = str.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayET(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}

export function isPastAuctionDate(dateStr?: string): boolean {
  if (!dateStr) return false;
  const iso = toISODate(dateStr);
  if (!iso) return false;
  return iso < todayET();
}

export function filterPastAuctions<T extends { date?: string }>(list: T[]): T[] {
  const today = todayET();
  return list.filter((a) => {
    if (!a.date) return true;
    const iso = toISODate(a.date);
    if (!iso) return true;
    return iso >= today;
  });
}

export function purgeStaleCardsInDOM(root: ParentNode = document): void {
  const today = todayET();
  root.querySelectorAll<HTMLElement>('.auction-card[data-date]').forEach((card) => {
    const d = card.dataset.date;
    if (d && d < today) {
      card.remove();
    }
  });
}

export function createAuctionSkeletonHTML(count = 3): string {
  return Array.from({ length: count }, () => `
    <div class="auction-card auction-card-skeleton" data-auction-skeleton aria-hidden="true">
      <div class="card-inner">
        <div class="card-header">
          <span class="skeleton skeleton-status"></span>
          <span class="skeleton skeleton-site"></span>
        </div>
        <div class="card-address-block">
          <span class="skeleton skeleton-address"></span>
          <span class="skeleton skeleton-location"></span>
        </div>
        <div class="card-data-row">
          <div class="data-cell">
            <span class="skeleton skeleton-data"></span>
            <span class="skeleton skeleton-label"></span>
          </div>
          <div class="data-cell">
            <span class="skeleton skeleton-data"></span>
            <span class="skeleton skeleton-label"></span>
          </div>
          <div class="data-cell">
            <span class="skeleton skeleton-data"></span>
            <span class="skeleton skeleton-label"></span>
          </div>
        </div>
      </div>
      <div class="card-research">
        ${'<span class="skeleton skeleton-research"></span>'.repeat(4)}
      </div>
    </div>`).join('');
}
