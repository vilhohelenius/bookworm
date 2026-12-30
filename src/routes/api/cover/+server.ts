import { error } from '@sveltejs/kit';

// Same-origin cover proxy: lets share images draw covers on a canvas, and smooths over Finna's
// cover service, which answers bursts of requests with non-images and "no cover" with a 1×1 GIF.
// Only known cover hosts, so this can't be used to fetch arbitrary URLs.
const ALLOWED = new Set(['covers.openlibrary.org', 'api.finna.fi', 'finna.fi', 'www.finna.fi']);
const UA = { 'User-Agent': 'lukumato (book tracker)' };

async function fetchImage(target: URL) {
	for (let attempt = 0; attempt < 3; attempt++) {
		if (attempt) await new Promise((r) => setTimeout(r, 400 * attempt));
		const res = await fetch(target, { headers: UA });
		const type = res.headers.get('content-type') ?? '';
		if (res.status === 404) return null;
		if (!res.ok || !type.startsWith('image/')) continue; // rate limited or a hiccup: try again
		const body = await res.arrayBuffer();
		return body.byteLength < 200 ? null : { body, type }; // tiny = placeholder, i.e. no cover
	}
	return null;
}

export const GET = async ({ url }) => {
	let target: URL;
	try {
		target = new URL(url.searchParams.get('u') ?? '');
	} catch {
		error(400, 'Bad url');
	}
	if (target.protocol !== 'https:' || !ALLOWED.has(target.hostname)) error(400, 'Host not allowed');

	// Shared edge cache keyed by the cover URL only (covers are public, not per-user).
	const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
	const key = new Request(`https://cover-cache.lukumato/${encodeURIComponent(target.href)}`);
	const hit = await cache?.match(key);
	if (hit) return new Response(hit.body, { headers: { 'content-type': hit.headers.get('content-type') ?? 'image/jpeg', 'cache-control': 'private, max-age=604800' } });

	const img = await fetchImage(target);
	if (!img) error(404, 'No cover');
	await cache?.put(key, new Response(img.body, { headers: { 'content-type': img.type, 'cache-control': 'public, max-age=2592000' } }));
	return new Response(img.body, { headers: { 'content-type': img.type, 'cache-control': 'private, max-age=604800' } });
};
