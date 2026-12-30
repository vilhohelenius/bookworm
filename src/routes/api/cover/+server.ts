import { error } from '@sveltejs/kit';

// Same-origin cover proxy so share images can draw covers on a canvas without tainting it.
// Only known cover hosts, so this can't be used to fetch arbitrary URLs.
const ALLOWED = new Set(['covers.openlibrary.org', 'api.finna.fi', 'finna.fi', 'www.finna.fi']);

export const GET = async ({ url }) => {
	let target: URL;
	try {
		target = new URL(url.searchParams.get('u') ?? '');
	} catch {
		error(400, 'Bad url');
	}
	if (target.protocol !== 'https:' || !ALLOWED.has(target.hostname)) error(400, 'Host not allowed');
	const res = await fetch(target, { headers: { 'User-Agent': 'lukumato (book tracker)' } });
	const type = res.headers.get('content-type') ?? '';
	if (!res.ok || !type.startsWith('image/')) error(404, 'No cover');
	return new Response(res.body, {
		headers: { 'content-type': type, 'cache-control': 'private, max-age=604800' }
	});
};
