import { fail } from '@sveltejs/kit';
import { now as nowFi } from '#lib/app.ts';
import { getGoal, setGoal, stats } from '#lib/server/books.ts';

export const load = async ({ locals, url }) => {
	const now = nowFi().year;
	const y = url.searchParams.get('v');
	const year = y === 'kaikki' ? null : Number(y) || now;
	const [s, goal] = await Promise.all([stats(locals.user, year), year ? getGoal(locals.user, year) : null]);
	return { year, now, goal, ...s };
};

export const actions = {
	goal: async ({ request, locals }) => {
		const f = await request.formData();
		const year = Number(f.get('year'));
		const raw = String(f.get('target') ?? '').trim();
		const target = raw ? Number(raw) : null;
		if (!Number.isInteger(year) || year < 1900 || year > 2100) return fail(400, { goalError: 'Virheellinen vuosi.' });
		if (target != null && (!Number.isInteger(target) || target < 1 || target > 1000))
			return fail(400, { goalError: 'Tavoitteen pitää olla 1–1000 kirjaa.' });
		await setGoal(locals.user, year, target);
	}
};
