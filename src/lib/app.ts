export const APP_NAME = 'Lukumato';

export const GENRES = [
	{ key: 'romaani', label: 'Romaani', color: 'var(--peach)' },
	{ key: 'dekkari', label: 'Dekkari & jännitys', color: 'var(--lavender)' },
	{ key: 'fantasia', label: 'Fantasia', color: 'var(--sage)' },
	{ key: 'scifi', label: 'Scifi', color: 'var(--lavender)' },
	{ key: 'romantiikka', label: 'Romantiikka', color: 'var(--rose)' },
	{ key: 'kauhu', label: 'Kauhu', color: 'var(--lavender)' },
	{ key: 'historia', label: 'Historiallinen', color: 'var(--yellow)' },
	{ key: 'elamakerta', label: 'Elämäkerta & muistelmat', color: 'var(--peach)' },
	{ key: 'tietokirja', label: 'Tietokirja', color: 'var(--yellow)' },
	{ key: 'selfhelp', label: 'Self-help', color: 'var(--sage)' },
	{ key: 'runous', label: 'Runous', color: 'var(--rose)' },
	{ key: 'sarjakuva', label: 'Sarjakuva', color: 'var(--yellow)' },
	{ key: 'nuoret', label: 'Nuoret & lapset', color: 'var(--sage)' },
	{ key: 'muu', label: 'Muu', color: 'var(--peach)' }
] as const;

export type GenreKey = (typeof GENRES)[number]['key'];

export const genre = (key: string | null | undefined) =>
	GENRES.find((g) => g.key === key) ?? GENRES[GENRES.length - 1];

export const STATUSES = {
	tbr: 'Lukulistalla',
	reading: 'Luen nyt',
	read: 'Luettu',
	dnf: 'Jäi kesken'
} as const;

export type Status = keyof typeof STATUSES;

export type Book = {
	id: number;
	title: string;
	author: string;
	genre: string | null;
	pages: number | null;
	cover_url: string | null;
	isbn: string | null;
	series: string | null;
	series_no: number | null;
	status: Status;
	started_on: string | null;
	finished_on: string | null;
	read_year: number | null;
	rating: number | null;
	review: string | null;
	created_at: string;
};

export const MONTHS = ['tammi', 'helmi', 'maalis', 'huhti', 'touko', 'kesä', 'heinä', 'elo', 'syys', 'loka', 'marras', 'joulu'];

/** 7.5 → "7,5" */
export const fmt = (n: number | null | undefined, digits = 1) =>
	n == null ? '–' : n.toLocaleString('fi-FI', { maximumFractionDigits: digits });

/** "2026-03-04" → "4.3.2026" */
export const fmtDate = (d: string | null) => {
	if (!d) return '';
	const [y, m, day] = d.split('-').map(Number);
	return `${day}.${m}.${y}`;
};

/**
 * Finna's cover service rate-limits pages that load many covers at once, so its covers go through our
 * proxy (retries, edge cache). Other hosts are loaded directly.
 */
export const coverSrc = (url: string) =>
	/^https:\/\/(api\.|www\.)?finna\.fi\//.test(url) ? `/api/cover?u=${encodeURIComponent(url)}` : url;
