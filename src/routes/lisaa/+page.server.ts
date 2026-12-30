import { fail, redirect } from '@sveltejs/kit';
import { createBook, parseBook } from '#lib/server/books.ts';

export const load = ({ url }) => ({ status: url.searchParams.get('status') ?? 'tbr' });

export const actions = {
	default: async ({ request, locals }) => {
		const r = parseBook(await request.formData());
		if ('errors' in r) return fail(400, { errors: r.errors });
		const id = await createBook(locals.user, r.book);
		redirect(303, `/kirja/${id}?uusi=1`);
	}
};
