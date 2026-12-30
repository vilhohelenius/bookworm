import { listBooks } from '#lib/server/books.ts';

export const load = async ({ locals, url }) => {
	const genre = url.searchParams.get('genre') ?? '';
	const sort = url.searchParams.get('sort') ?? 'series';
	const books = await listBooks(locals.user, { status: ['tbr'], genre, sort });
	return { books, genre, sort };
};
