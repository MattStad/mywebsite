// Fetches market data for DepotAnalyzer (https://mattstad.github.io/DepotAnalyzer/),
// because browsers may not call Yahoo Finance directly. Only these three endpoints are allowed.
const ALLOWED = [
  /^\/v8\/finance\/spark$/,
  /^\/v8\/finance\/chart\/[A-Z0-9.^=\-]{1,20}$/i,
  /^\/ws\/fundamentals-timeseries\/v1\/finance\/timeseries\/[A-Z0-9.^=\-]{1,20}$/i,
];
const ORIGINS = ["https://mattstad.github.io", "http://localhost:8765"];

const reply = (status, body, headers = {}) =>
  new Response(body, { status, headers: { "content-type": "application/json", ...headers } });

export default async (request) => {
  const origin = request.headers.get("origin");
  if (!ORIGINS.includes(origin)) return reply(403, '{"error":"origin not allowed"}');
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };

  let path;
  let target;
  try {
    target = new URL(new URL(request.url).searchParams.get("path") ?? "", "https://query1.finance.yahoo.com");
    path = decodeURIComponent(target.pathname);
  } catch {
    return reply(400, '{"error":"bad path"}', cors);
  }
  if (request.method !== "GET" || target.origin !== "https://query1.finance.yahoo.com" || !ALLOWED.some((re) => re.test(path))) {
    return reply(400, '{"error":"path not allowed"}', cors);
  }

  try {
    const res = await fetch(target, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return reply(502, `{"error":"upstream ${res.status}"}`, cors);
    return reply(200, await res.text(), {
      ...cors,
      "cache-control": "public, max-age=300",
      // Shared cache: many visitors cause only one request every five minutes
      "netlify-cdn-cache-control": "public, durable, s-maxage=300, stale-while-revalidate=3600",
      "netlify-vary": "query,header=Origin",
    });
  } catch {
    return reply(502, '{"error":"upstream not reachable"}', cors);
  }
};
