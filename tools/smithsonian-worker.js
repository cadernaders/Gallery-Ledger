/* Placard: the small private go-between for the Smithsonian search (a Cloudflare Worker).

   Why it exists: the Smithsonian's open collection search needs a free key (from api.data.gov). A key written into the app
   itself could be read and copied by anyone. This worker holds the key privately (as a Cloudflare "secret", never in this file
   or in the repository), takes the search words from the app, asks the Smithsonian, and passes the answer back.

   What it does and does not do:
   - It receives ONE thing: the plain search words (?q=...). Nothing else is read, kept or logged by this code. No photos, notes or places.
   - It stores nothing. It remembers a recent answer for an hour (Cloudflare's own short-lived cache) so repeat searches are not counted again.
   - It answers only web pages from ALLOWED_ORIGIN (the app's address). Anyone else asking from a web page is refused.
     This is a polite lock, not a vault: a determined person can pretend to be the app. The cost of that is limited to the free key's
     hourly allowance running out for a while, after which Smithsonian search quietly stops; nothing else in the app is affected, and no money is involved.
   - It only searches the Smithsonian's art museums (National Portrait Gallery, American Art Museum, Hirshhorn, Freer, African Art).

   To set it up (the owner does this once, in the Cloudflare website, no tools to install):
   1. Cloudflare dashboard > Workers & Pages > Create > Create Worker > name it (for example placard-smithsonian) > Deploy > Edit code.
   2. Replace the sample code with this whole file > Deploy.
   3. Worker > Settings > Variables and Secrets > add a SECRET named SI_KEY with the key from api.data.gov (type: Secret, so it stays hidden).
      Optional: a plain variable ALLOWED_ORIGIN if the app ever moves (default below).
   4. Copy the worker's web address (it ends in workers.dev) and give it to whoever edits Placard: it goes in `SMI_URL` in index.html.
      The address is not a secret; the key is, and it never leaves Cloudflare. */

const DEFAULT_ORIGIN = 'https://cadernaders.github.io';
const ART_UNITS = ['NPG', 'SAAM', 'HMSG', 'FSG', 'NMAfA'];
const SI_SEARCH = 'https://api.si.edu/openaccess/api/v1.0/search';

export default {
  async fetch(request, env, ctx) {
    const allowed = (env && env.ALLOWED_ORIGIN) || DEFAULT_ORIGIN;
    const origin = request.headers.get('Origin');
    const cors = { 'Access-Control-Allow-Origin': allowed, 'Vary': 'Origin' };
    const reply = (status, body, extra) => new Response(body, { status, headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors, extra || {}) });

    if (request.method !== 'GET') return reply(405, '{"error":"GET only"}');
    if (origin && origin !== allowed) return new Response('{"error":"not allowed"}', { status: 403, headers: { 'Content-Type': 'application/json' } });
    if (!env || !env.SI_KEY) return reply(500, '{"error":"not set up"}');

    // Only the plain search words, and nothing that could change what is asked: letters, numbers, spaces and a few quiet marks, lower case
    // (lower case so a word like AND or OR in a title cannot act as a search operator).
    const raw = new URL(request.url).searchParams.get('q') || '';
    const words = raw.replace(/[^\p{L}\p{N} '.,&-]+/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 160);
    if (!words) return reply(400, '{"error":"no search words"}');

    // The same words always give the same address, so an hour-old answer can be reused (and does not use up the free allowance again).
    const cacheKey = new Request('https://placard-cache.invalid/smithsonian?q=' + encodeURIComponent(words));
    const cache = caches.default;
    const hit = await cache.match(cacheKey);
    if (hit) return reply(200, await hit.text(), { 'X-Cache': 'hit', 'Cache-Control': 'public, max-age=3600' });

    const units = ART_UNITS.map((u) => 'unit_code:' + u).join(' OR ');
    async function ask(q) {
      const url = SI_SEARCH + '?q=' + encodeURIComponent(q) + '&rows=30&api_key=' + encodeURIComponent(env.SI_KEY);
      return fetch(url, { headers: { 'Accept': 'application/json' } });
    }
    let r;
    try {
      r = await ask('(' + words + ') AND (' + units + ')');
      if (!r.ok) r = await ask(words); // if the narrowed question is refused, ask plainly (the app then keeps only the art museums itself)
    } catch (e) { return reply(502, '{"error":"could not reach the Smithsonian"}'); }
    if (!r.ok) return reply(502, '{"error":"the Smithsonian did not answer"}');

    const text = await r.text();
    ctx.waitUntil(cache.put(cacheKey, new Response(text, { headers: { 'Cache-Control': 'public, max-age=3600', 'Content-Type': 'application/json' } })));
    return reply(200, text, { 'X-Cache': 'miss', 'Cache-Control': 'public, max-age=3600' });
  }
};
