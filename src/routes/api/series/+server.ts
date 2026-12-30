import { json } from '@sveltejs/kit';
import { searchSeries } from '#lib/server/search.ts';

export const GET = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	if (q.length < 2) return json([]);
	return json(await searchSeries(q), { headers: { 'cache-control': 'private, max-age=3600' } });
};
