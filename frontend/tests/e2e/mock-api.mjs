import http from 'node:http';

const PORT = Number(process.env.MOCK_API_PORT ?? 18080);

// Tiny transparent 1x1 PNG for offline MapLibre tile requests during E2E runs.
const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

// 25 geocoded Massachusetts auctions (spanning multiple grid pages since LIMIT=20)
// plus 1 auction without coordinates to verify the map renders every geocoded marker.
const CITIES = [
  { city: 'Boston', lat: 42.3601, lng: -71.0589 },
  { city: 'Worcester', lat: 42.2626, lng: -71.8023 },
  { city: 'Springfield', lat: 42.1015, lng: -72.5898 },
  { city: 'Cambridge', lat: 42.3736, lng: -71.1097 },
  { city: 'Lowell', lat: 42.6334, lng: -71.3162 },
  { city: 'Brockton', lat: 42.0834, lng: -71.0184 },
  { city: 'Quincy', lat: 42.2529, lng: -71.0023 },
  { city: 'Lynn', lat: 42.4668, lng: -70.9495 },
  { city: 'New Bedford', lat: 41.6362, lng: -70.9342 },
  { city: 'Pittsfield', lat: 42.4501, lng: -73.2454 },
];

const MOCK_AUCTIONS = Array.from({ length: 26 }, (_, i) => {
  const id = 1001 + i;
  const hasCoords = i < 25;
  const loc = CITIES[i % CITIES.length];
  const jitter = Math.floor(i / CITIES.length) * 0.04;
  const day = String(1 + (i % 28)).padStart(2, '0');

  return {
    id,
    address: `${100 + i} Main Street`,
    city: loc.city,
    state: 'Massachusetts',
    time: '11:00 AM',
    logo: '',
    site_name: i % 2 === 0 ? 'baystate' : 'patriot',
    status: 'On Schedule',
    link: `https://example.com/auctions/${id}`,
    date: `Jun ${day}, 2027`,
    deposit: `$${(5 + (i % 5)) * 1000}`,
    lat: hasCoords ? (loc.lat + jitter).toFixed(6) : '0',
    lng: hasCoords ? (loc.lng - jitter).toFixed(6) : '0',
    zillow_url: `https://www.zillow.com/homes/${id}`,
    street_view_url: `https://www.google.com/maps/search/?api=1&query=${id}`,
    registry_url: 'https://www.masslandrecords.com',
  };
});

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    });
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);

  if (url.pathname === '/health') {
    sendJson(res, 200, { status: 'ok' });
    return;
  }

  if (url.pathname === '/tile.png') {
    res.writeHead(200, {
      'Content-Type': 'image/png',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(TRANSPARENT_PNG);
    return;
  }

  if (url.pathname === '/auctions') {
    const north = url.searchParams.get('north');
    const south = url.searchParams.get('south');
    const east = url.searchParams.get('east');
    const west = url.searchParams.get('west');

    if (north !== null && south !== null && east !== null && west !== null) {
      const n = Number(north);
      const s = Number(south);
      const e = Number(east);
      const w = Number(west);

      const inBounds = MOCK_AUCTIONS.filter((a) => {
        const lat = Number(a.lat);
        const lng = Number(a.lng);
        return lat !== 0 && lng !== 0 && lat >= s && lat <= n && lng >= w && lng <= e;
      });
      sendJson(res, 200, { message: 'Successfully fetched auctions', auctions: inBounds });
      return;
    }

    const limit = Number(url.searchParams.get('limit') ?? 20);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();

    const filtered = search
      ? MOCK_AUCTIONS.filter(
          (a) =>
            a.address.toLowerCase().includes(search) ||
            a.city.toLowerCase().includes(search),
        )
      : MOCK_AUCTIONS;

    sendJson(res, 200, {
      message: 'Successfully fetched auctions',
      auctions: filtered.slice(offset, offset + limit),
    });
    return;
  }

  if (url.pathname === '/me' || url.pathname === '/favorites') {
    sendJson(res, 401, { message: 'Unauthorized' });
    return;
  }

  sendJson(res, 404, { message: 'Not found' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[mock-api] listening on http://127.0.0.1:${PORT}`);
});
