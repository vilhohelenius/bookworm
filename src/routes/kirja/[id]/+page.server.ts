import { error, fail, redirect } from '@sveltejs/kit';
import { now } from '#lib/app.ts';
import { deleteBook, getBook, listBooks, parseBook, updateBook } from '#lib/server/books.ts';

const id = (s: string) => {
	const n = Number(s);
	if (!Number.isInteger(n) || n < 1) error(404, 'Kirjaa ei löytynyt.');
	return n;
};

export const load = async ({ locals, params }) => {
	const book = await getBook(locals.user, id(params.id));
	if (!book) error(404, 'Kirjaa ei löytynyt.');
	const siblings = book.series ? await listBooks(locals.user, { series: book.series, sort: 'series' }) : [];
	return { book, siblings: siblings.filter((b) => b.id !== book.id) };
};

const today = () => now().date;

export const actions = {
	save: async ({ request, locals, params }) => {
		const r = parseBook(await request.formData());
		if ('errors' in r) return fail(400, { errors: r.errors });
		await updateBook(locals.user, id(params.id), r.book);
		return { saved: true };
	},
	start: async ({ locals, params }) => {
		await updateBook(locals.user, id(params.id), { status: 'reading', started_on: today() });
	},
	delete: async ({ locals, params }) => {
		await deleteBook(locals.user, id(params.id));
		redirect(303, '/');
	}
};
