import { countRead, getGoal, listBooks, stats } from '#lib/server/books.ts';

export const load = async ({ locals }) => {
	const year = new Date().getFullYear();
	const [reading, next, s, goal, done] = await Promise.all([
		listBooks(locals.user, { status: ['reading'], sort: 'added' }),
		listBooks(locals.user, { status: ['tbr'], sort: 'added', limit: 4 }),
		stats(locals.user, year),
		getGoal(locals.user, year),
		countRead(locals.user, year)
	]);
	return { year, reading, next, byMonth: s.byMonth, goal, done };
};
