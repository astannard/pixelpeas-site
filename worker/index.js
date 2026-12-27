// Usage counter for pixelpeas.com. Runs on Cloudflare at /api/use, in front of GitHub Pages.
//   POST /api/use             {tool, event}: adds one to today's total
//   GET  /api/use?key=SECRET  shows the totals for the last 30 days
// It stores daily totals only: never an IP address, browser, or anything else about the visitor.

const TOOLS = ['app-icons', 'store-screenshots'];
// open: tool on screen. image: loaded their own image. save: saved a result made from it.
// save-sample: saved the built-in sample, so just trying it out.
const EVENTS = ['open', 'image', 'save', 'save-sample'];
const ORIGIN = 'https://pixelpeas.com';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/use') return new Response('Not found', { status: 404 });
    if (request.method === 'POST') return count(request, env);
    if (request.method === 'GET') return report(url, env);
    return new Response('Method not allowed', { status: 405 });
  }
};

async function count(request, env) {
  if (request.headers.get('Origin') !== ORIGIN) return new Response(null, { status: 403 });
  let body;
  try {
    const text = await request.text();
    if (text.length > 200) throw new Error('too long');
    body = JSON.parse(text);
  } catch (e) {
    return new Response(null, { status: 400 });
  }
  if (!TOOLS.includes(body?.tool) || !EVENTS.includes(body.event)) return new Response(null, { status: 400 });
  await env.DB.prepare(
    `INSERT INTO usage (day, tool, event, total) VALUES (date('now'), ?, ?, 1)
     ON CONFLICT (day, tool, event) DO UPDATE SET total = total + 1`
  ).bind(body.tool, body.event).run();
  return new Response(null, { status: 204 });
}

async function report(url, env) {
  if (!env.STATS_KEY || url.searchParams.get('key') !== env.STATS_KEY) return new Response('Not found', { status: 404 });
  const { results } = await env.DB.prepare(
    `SELECT day, tool, event, total FROM usage WHERE day > date('now', '-30 days') ORDER BY day DESC`
  ).all();

  const days = new Map();
  const sums = new Map(TOOLS.map(t => [t, {}]));
  for (const { day, tool, event, total } of results) {
    const id = `${day}|${tool}`;
    if (!days.has(id)) days.set(id, { label: `${day} ${tool}`, counts: {} });
    days.get(id).counts[event] = total;
    if (!sums.has(tool)) sums.set(tool, {});
    sums.get(tool)[event] = (sums.get(tool)[event] || 0) + total;
  }

  const row = (label, counts) => `<tr><th>${label}</th>${EVENTS.map(e => `<td>${counts[e] || 0}</td>`).join('')}</tr>`;
  const table = (rows) => `<table><tr><th></th><th>Opened</th><th>Loaded own image</th><th>Saved a result</th><th>Saved the sample</th></tr>${rows.join('')}</table>`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PixelPeas usage</title><style>body{font:16px system-ui;margin:2rem;max-width:50rem}table{border-collapse:collapse;margin-bottom:2rem}th,td{padding:.4rem .8rem;border-bottom:1px solid #ccc;text-align:right}th:first-child{text-align:left}</style></head>
<body><h1>PixelPeas usage</h1><p>Visits that did each thing, by UTC day.</p>
<h2>Last 30 days</h2>${table([...sums].map(([t, c]) => row(t, c)))}
<h2>By day</h2>${table([...days.values()].map(d => row(d.label, d.counts)))}</body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex'
    }
  });
}
