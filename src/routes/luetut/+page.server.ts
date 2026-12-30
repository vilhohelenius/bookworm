import type { Status } from '#lib/app.ts';
import { filterOptions, listBooks } from '#lib/server/books.ts';

export const load = async ({ locals, url }) => {
	const p = url.searchParams;
	const show = p.get('show') ?? 'read';
	const status: Status[] = show === 'dnf' ? ['dnf'] : show === 'all' ? ['read', 'dnf'] : ['read'];
	const f = {
		genre: p.get('genre') ?? '',
		author: p.get('author') ?? '',
		series: p.get('series') ?? '',
		year: Number(p.get('year')) || undefined,
		minRating: p.get('min') ? Number(p.get('min')) : undefined,
		q: (p.get('q') ?? '').trim(),
		sort: p.get('sort') ?? 'date'
	};
	const [books, options] = await Promise.all([
		listBooks(locals.user, { ...f, status }),
		filterOptions(locals.user, ['read', 'dnf'])
	]);
	return { books, options, f, show };
};
