import { env } from 'cloudflare:workers';
import type { Book, Status } from '#lib/app.ts';
import type { BookInput } from './validate.ts';

export { parseBook } from './validate.ts';

const db = () => env.DB;

const COLS =
	'id, title, author, genre, pages, cover_url, isbn, series, series_no, status, started_on, finished_on, read_year, rating, review, created_at';

const FIELDS = [
	'title', 'author', 'genre', 'pages', 'cover_url', 'isbn', 'series', 'series_no',
	'status', 'started_on', 'finished_on', 'read_year', 'rating', 'review'
] as const;

export async function createBook(user: string, b: BookInput) {
	const row = await db()
		.prepare(
			`INSERT INTO books (user_email, ${FIELDS.join(', ')}) VALUES (?, ${FIELDS.map(() => '?').join(', ')}) RETURNING id`
		)
		.bind(user, ...FIELDS.map((f) => b[f]))
		.first<{ id: number }>();
	return row!.id;
}

/** Inserts many books in one D1 batch (atomic). */
export async function createBooks(user: string, books: BookInput[]) {
	const stmt = db().prepare(
		`INSERT INTO books (user_email, ${FIELDS.join(', ')}) VALUES (?, ${FIELDS.map(() => '?').join(', ')})`
	);
	await db().batch(books.map((b) => stmt.bind(user, ...FIELDS.map((f) => b[f]))));
}

export async function updateBook(user: string, id: number, b: Partial<BookInput>) {
	const keys = FIELDS.filter((f) => f in b);
	if (!keys.length) return;
	await db()
		.prepare(
			`UPDATE books SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ? AND user_email = ?`
		)
		.bind(...keys.map((k) => b[k] ?? null), id, user)
		.run();
}

export const deleteBook = (user: string, id: number) =>
	db().prepare('DELETE FROM books WHERE id = ? AND user_email = ?').bind(id, user).run();

export const getBook = (user: string, id: number) =>
	db().prepare(`SELECT ${COLS} FROM books WHERE id = ? AND user_email = ?`).bind(id, user).first<Book>();

export type BookFilter = {
	status?: Status[];
	genre?: string;
	author?: string;
	year?: number;
	minRating?: number;
	series?: string;
	q?: string;
	sort?: string;
	limit?: number;
};

const SORTS: Record<string, string> = {
	// Books with only a year sort by that year; exact dates win inside a year.
	date: "read_year DESC NULLS LAST, finished_on DESC NULLS LAST, series COLLATE NOCASE, series_no, created_at DESC",
	rating: 'rating DESC NULLS LAST, title',
	title: 'title COLLATE NOCASE',
	author: 'author COLLATE NOCASE, series, series_no, title',
	pages: 'pages DESC NULLS LAST',
	added: 'created_at DESC',
	series: "COALESCE(series, title) COLLATE NOCASE, series_no, title"
};

export async function listBooks(user: string, f: BookFilter = {}) {
	const where = ['user_email = ?'];
	const args: unknown[] = [user];
	if (f.status?.length) {
		where.push(`status IN (${f.status.map(() => '?').join(', ')})`);
		args.push(...f.status);
	}
	const eq = (sql: string, v: unknown) => {
		if (v == null || v === '') return;
		where.push(sql);
		args.push(v);
	};
	eq('genre = ?', f.genre);
	eq('author = ?', f.author);
	eq('series = ?', f.series);
	eq('read_year = ?', f.year);
	eq('rating >= ?', f.minRating);
	if (f.q) {
		where.push("(title LIKE ? ESCAPE '\\' OR author LIKE ? ESCAPE '\\' OR series LIKE ? ESCAPE '\\')");
		const like = `%${f.q.replace(/[\\%_]/g, '\\$&')}%`;
		args.push(like, like, like);
	}
	const order = SORTS[f.sort ?? ''] ?? SORTS.date;
	const { results } = await db()
		.prepare(`SELECT ${COLS} FROM books WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ?`)
		.bind(...args, f.limit ?? 5000)
		.all<Book>();
	return results;
}

/** Distinct values for filter dropdowns. */
export async function filterOptions(user: string, statuses: Status[]) {
	const inList = statuses.map(() => '?').join(', ');
	const q = (col: string) =>
		db()
			.prepare(
				`SELECT DISTINCT ${col} AS v FROM books WHERE user_email = ? AND status IN (${inList}) AND ${col} IS NOT NULL ORDER BY ${col} ${col === 'read_year' ? 'DESC' : 'COLLATE NOCASE'}`
			)
			.bind(user, ...statuses);
	const [authors, years, series] = await db().batch<{ v: string | number }>([
		q('author'),
		q('read_year'),
		q('series')
	]);
	return {
		authors: authors.results.map((r) => String(r.v)),
		years: years.results.map((r) => Number(r.v)),
		series: series.results.map((r) => String(r.v))
	};
}

export async function stats(user: string, year: number | null) {
	const yw = year ? ' AND read_year = ?' : '';
	const ya = year ? [year] : [];
	const read = `user_email = ? AND status = 'read'${yw}`;
	const p = (sql: string) => db().prepare(sql).bind(user, ...ya);
	const [totals, months, genres, authors, top, longest, shortest] = await db().batch([
		p(`SELECT COUNT(*) AS books, COALESCE(SUM(pages), 0) AS pages, AVG(rating) AS avg_rating,
			AVG(CASE WHEN started_on IS NOT NULL AND finished_on IS NOT NULL
				THEN julianday(finished_on) - julianday(started_on) + 1 END) AS avg_days
			FROM books WHERE ${read}`),
		p(`SELECT CAST(strftime('%m', finished_on) AS INTEGER) AS m, COUNT(*) AS n
			FROM books WHERE ${read} AND finished_on IS NOT NULL GROUP BY m`),
		p(`SELECT COALESCE(genre, 'muu') AS genre, COUNT(*) AS n FROM books WHERE ${read} GROUP BY 1 ORDER BY n DESC`),
		p(`SELECT author, COUNT(*) AS n, AVG(rating) AS avg FROM books WHERE ${read}
			GROUP BY author ORDER BY n DESC, avg DESC LIMIT 5`),
		p(`SELECT ${COLS} FROM books WHERE ${read} AND rating IS NOT NULL ORDER BY rating DESC, finished_on DESC LIMIT 10`),
		p(`SELECT ${COLS} FROM books WHERE ${read} AND pages IS NOT NULL ORDER BY pages DESC LIMIT 1`),
		p(`SELECT ${COLS} FROM books WHERE ${read} AND pages IS NOT NULL ORDER BY pages ASC LIMIT 1`)
	]);
	const { results: years } = await db()
		.prepare(
			`SELECT read_year AS y, COUNT(*) AS n FROM books WHERE user_email = ? AND status = 'read' AND read_year IS NOT NULL GROUP BY y ORDER BY y`
		)
		.bind(user)
		.all<{ y: number; n: number }>();

	const byMonth = Array<number>(12).fill(0);
	for (const r of months.results as { m: number; n: number }[]) byMonth[r.m - 1] = r.n;

	return {
		totals: totals.results[0] as { books: number; pages: number; avg_rating: number | null; avg_days: number | null },
		byMonth,
		byYear: years,
		genres: genres.results as { genre: string; n: number }[],
		authors: authors.results as { author: string; n: number; avg: number | null }[],
		top: top.results as Book[],
		longest: (longest.results[0] as Book | undefined) ?? null,
		shortest: (shortest.results[0] as Book | undefined) ?? null
	};
}

export const getGoal = async (user: string, year: number) =>
	(
		await db()
			.prepare('SELECT target FROM goals WHERE user_email = ? AND year = ?')
			.bind(user, year)
			.first<{ target: number }>()
	)?.target ?? null;

export const setGoal = (user: string, year: number, target: number | null) =>
	target
		? db()
				.prepare(
					'INSERT INTO goals (user_email, year, target) VALUES (?, ?, ?) ON CONFLICT (user_email, year) DO UPDATE SET target = excluded.target'
				)
				.bind(user, year, target)
				.run()
		: db().prepare('DELETE FROM goals WHERE user_email = ? AND year = ?').bind(user, year).run();

export const countRead = async (user: string, year: number) =>
	(
		await db()
			.prepare("SELECT COUNT(*) AS n FROM books WHERE user_email = ? AND status = 'read' AND read_year = ?")
			.bind(user, year)
			.first<{ n: number }>()
	)!.n;
