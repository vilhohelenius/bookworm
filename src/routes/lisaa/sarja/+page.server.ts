import { fail, redirect } from '@sveltejs/kit';
import { createBooks, listBooks, parseBook } from '#lib/server/books.ts';
import type { BookInput } from '#lib/server/validate.ts';

export const load = async ({ locals }) => {
	// Lets the page mark volumes that are already in the library.
	const books = await listBooks(locals.user, {});
	return { owned: books.map((b) => ({ title: b.title, series: b.series, series_no: b.series_no })) };
};

const COMMON = ['author', 'series', 'genre', 'status', 'read_year', 'rating'] as const;

export const actions = {
	default: async ({ request, locals }) => {
		const form = await request.formData();
		let items: { title?: unknown; series_no?: unknown; pages?: unknown; cover_url?: unknown; isbn?: unknown }[];
		try {
			items = JSON.parse(String(form.get('books') ?? '[]'));
		} catch {
			return fail(400, { error: 'Virheellinen kirjalista.' });
		}
		if (!Array.isArray(items) || !items.length) return fail(400, { error: 'Valitse ainakin yksi kirja.' });
		if (items.length > 100) return fail(400, { error: 'Enintään 100 kirjaa kerralla.' });

		// Every book goes through the same validation as a single book.
		const books: BookInput[] = [];
		for (const [i, it] of items.entries()) {
			const f = new FormData();
			for (const k of COMMON) f.set(k, String(form.get(k) ?? ''));
			for (const k of ['title', 'series_no', 'pages', 'cover_url', 'isbn'] as const) f.set(k, it?.[k] == null ? '' : String(it[k]));
			const r = parseBook(f);
			if ('errors' in r) {
				const [field, msg] = Object.entries(r.errors)[0];
				return fail(400, { error: `Kirja ${i + 1} (${String(it?.title ?? '') || 'nimetön'}): ${field}: ${msg}` });
			}
			books.push(r.book);
		}
		await createBooks(locals.user, books);
		const status = String(form.get('status'));
		redirect(303, `${status === 'tbr' ? '/lukulista' : '/luetut'}?${status === 'tbr' ? '' : `series=${encodeURIComponent(books[0].series ?? '')}&show=all`}`);
	}
};
