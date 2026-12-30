import { GENRES, STATUSES, type Book, type Status } from '#lib/app.ts';

export type BookInput = Omit<Book, 'id' | 'created_at'>;

/** Parses and validates a book form. Returns field errors (Finnish) or the clean input. */
export function parseBook(form: FormData): { errors: Record<string, string> } | { book: BookInput } {
	const errors: Record<string, string> = {};
	const str = (k: string, max = 500) => {
		const v = String(form.get(k) ?? '').trim();
		if (v.length > max) errors[k] = `Enintään ${max} merkkiä.`;
		return v || null;
	};
	const num = (k: string, min: number, max: number, step = 1) => {
		const raw = String(form.get(k) ?? '').trim().replace(',', '.');
		if (!raw) return null;
		const n = Number(raw);
		if (!Number.isFinite(n) || n < min || n > max || Math.round(n / step) * step !== n) {
			errors[k] = `Arvon pitää olla ${min}–${max}.`;
			return null;
		}
		return n;
	};
	const date = (k: string) => {
		const v = str(k, 10);
		if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors[k] = 'Virheellinen päivämäärä.';
		return v;
	};

	const title = str('title');
	const author = str('author');
	if (!title) errors.title = 'Kirjan nimi puuttuu.';
	if (!author) errors.author = 'Kirjailija puuttuu.';

	const genre = str('genre', 40);
	if (genre && !GENRES.some((g) => g.key === genre)) errors.genre = 'Tuntematon genre.';

	const status = (str('status', 10) ?? 'tbr') as Status;
	if (!(status in STATUSES)) errors.status = 'Tuntematon tila.';

	const cover_url = str('cover_url', 1000);
	if (cover_url && !/^https:\/\//.test(cover_url)) errors.cover_url = 'Kansikuvan osoitteen pitää alkaa https://';

	const started_on = date('started_on');
	const finished_on = date('finished_on');
	if (started_on && finished_on && finished_on < started_on) errors.finished_on = 'Lopetus ei voi olla ennen aloitusta.';

	const thisYear = new Date().getFullYear();
	let read_year = num('read_year', 1900, thisYear + 1);
	if (finished_on) read_year = Number(finished_on.slice(0, 4));

	const book: BookInput = {
		title: title ?? '',
		author: author ?? '',
		genre,
		pages: num('pages', 1, 20000),
		cover_url,
		isbn: str('isbn', 20),
		series: str('series', 200),
		series_no: num('series_no', 0, 1000, 0.5),
		status,
		started_on,
		finished_on,
		read_year,
		rating: num('rating', 0, 10, 0.5),
		review: str('review', 10000)
	};
	return Object.keys(errors).length ? { errors } : { book };
}
