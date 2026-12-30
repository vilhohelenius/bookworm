import { json } from '@sveltejs/kit';
import { searchBooks } from '#lib/server/search.ts';

export const GET = async ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	if (q.length < 2) return json([]);
	return json(await searchBooks(q), { headers: { 'cache-control': 'private, max-age=3600' } });
};
