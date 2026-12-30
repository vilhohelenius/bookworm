export type Hit = {
	/** Every ISBN the source knows for the work (used to match Finna and Open Library hits). */
	isbns?: string[];
	/** Popularity signal: Finna records count 1 each, Open Library by edition count. Internal. */
	weight?: number;
	/** Junk marker from the source (guide, cookbook, colouring book…). Internal. */
	junk?: boolean;
	source: 'Finna' | 'Open Library';
	title: string;
	author: string;
	pages: number | null;
	cover_url: string | null;
	isbn: string | null;
	series: string | null;
	series_no: number | null;
};

const UA = { 'User-Agent': 'lukumato (book tracker)' };

/** "Jansson, Tove" → "Tove Jansson" */
const flipName = (n: string) => n.replace(/^([^,]+),\s*(.+)$/, '$2 $1').trim();

/**
 * Finna's cover service finds covers by ISBN from several Finnish and international providers.
 * When it has none it returns a tiny transparent GIF, which Cover.svelte and the share images treat as missing.
 */
export const isbnCover = (isbn: string) => `https://finna.fi/Cover/Show?isbn=${encodeURIComponent(isbn)}&size=medium`;

const pagesOf = (r: any) => {
	const m = String(r.physicalDescriptions?.[0] ?? '').match(/(\d+)\s*(?:\[\d+\]\s*)?(?:sivua|s\.|pages|p\.)/);
	return m ? Number(m[1]) : null;
};
const isbnsOf = (r: any): string[] =>
	(r.isbns ?? []).map((i: string) => i.replace(/[^\dX]/gi, '')).filter((i: string) => i.length >= 10);
const imageOf = (r: any) => (r.images?.[0] ? `https://api.finna.fi${r.images[0]}` : null);
const authorOf = (r: any) => (r.nonPresenterAuthors?.[0]?.name ? flipName(r.nonPresenterAuthors[0].name) : '');
const cleanTitle = (t: unknown) => String(t ?? '').replace(/\s*[/:]\s*$/, '');

function finnaUrl(q: string, fields: string[], extra: Record<string, string> = {}) {
	const u = new URL('https://api.finna.fi/api/v1/search');
	u.searchParams.set('lookfor', q);
	u.searchParams.append('filter[]', 'format:"1/Book/Book/"');
	// Finnish or English editions only (the ~ makes the two an OR).
	u.searchParams.append('filter[]', '~language:"fin"');
	u.searchParams.append('filter[]', '~language:"eng"');
	for (const f of fields) u.searchParams.append('field[]', f);
	for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
	return u;
}

// Merchandise and companion books that match a series name but aren't the books themselves.
// ponytail: keyword list, extend when new kinds of junk show up in results.
const JUNK_TITLE =
	/värityskirja|paperinukke|kokkauskirja|keittokirja|elokuvaopas|kirjakuutio|puuhakirja|tehtäväkirja|vieraskirja|muistikirja|tarrakirja|kalenteri|juliste|poster|calendar|colou?ring|sticker|cookbook|activity book|annual \d{4}|-kumppani|companion|guide to|unofficial|sourcebook|trivia|quiz/i;
const JUNK_GENRE = /^(oppaat|keittokirjat|ruokaohjeet|värityskirjat|puuhakirjat|tietokilpailut|näyttelyjulkaisut)$/;

async function finna(q: string): Promise<Hit[]> {
	const u = finnaUrl(q, ['title', 'nonPresenterAuthors', 'images', 'physicalDescriptions', 'series', 'isbns', 'genres'], { limit: '40' });
	const res = await fetch(u, { headers: UA });
	if (!res.ok) return [];
	const data = (await res.json()) as { records?: any[] };
	return (data.records ?? []).map((r) => {
		const s = r.series?.[0];
		const isbns = isbnsOf(r);
		return {
			source: 'Finna' as const,
			title: cleanTitle(r.title),
			author: authorOf(r),
			pages: pagesOf(r),
			cover_url: imageOf(r),
			isbn: isbns[0] ?? null,
			isbns: isbns.slice(0, 1),
			series: s?.name ?? null,
			series_no: seriesNo(s?.additional),
			weight: 1,
			junk: (r.genres ?? []).some((g: string) => JUNK_GENRE.test(g))
		};
	});
}

/** "1.", "[8]", "12, suomi.", "2,5" → 1, 8, 12, 2.5 */
export function seriesNo(additional: unknown): number | null {
	const m = String(additional ?? '').match(/(\d+)(?:[.,](\d+))?/);
	if (!m) return null;
	return Number(m[2] ? `${m[1]}.${m[2]}` : m[1]);
}

async function openLibrary(q: string): Promise<Hit[]> {
	const u = new URL('https://openlibrary.org/search.json');
	u.searchParams.set('q', q);
	u.searchParams.set('fields', 'title,author_name,number_of_pages_median,cover_i,isbn,edition_count,language');
	u.searchParams.set('limit', '20');
	const res = await fetch(u, { headers: UA });
	if (!res.ok) return [];
	const data = (await res.json()) as { docs?: any[] };
	return (data.docs ?? [])
		// Works with no Finnish or English edition are translations we don't want.
		.filter((d) => !d.language || d.language.includes('eng') || d.language.includes('fin'))
		.map((d) => ({
		source: 'Open Library' as const,
		title: d.title ?? '',
		author: d.author_name?.[0] ?? '',
		pages: d.number_of_pages_median ?? null,
		cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
		isbn: d.isbn?.find((i: string) => i.length === 13) ?? d.isbn?.[0] ?? null,
		isbns: d.isbn ?? [],
		series: null,
		series_no: null,
		weight: Math.log2((d.edition_count ?? 1) + 1) * 2
	}));
}

const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Merges hits for the same book: same ISBN, or same title + author after normalising.
 * Fields are combined (Finna's series and pages, Open Library's cover), so neither source's
 * gaps hide the other's data. Only a book with no real cover anywhere gets the ISBN cover guess.
 */
export function mergeHits(hits: Hit[]): Hit[] {
	type Group = Hit & { sources: Set<string>; order: number };
	const groups: Group[] = [];
	const byKey = new Map<string, Group>();
	for (const [order, h] of hits.entries()) {
		if (!h.title || !h.author || h.junk || JUNK_TITLE.test(h.title)) continue;
		const keys = [`t:${norm(h.title)}|${norm(h.author)}`, ...(h.isbns ?? []).map((i) => `i:${i}`)];
		const prev = keys.map((k) => byKey.get(k)).find(Boolean);
		if (prev) {
			for (const f of ['pages', 'cover_url', 'isbn', 'series', 'series_no'] as const)
				if (prev[f] == null) (prev as any)[f] = h[f];
			prev.isbns = [...new Set([...(prev.isbns ?? []), ...(h.isbns ?? [])])];
			prev.weight = (prev.weight ?? 1) + (h.weight ?? 1);
			prev.sources.add(h.source);
		} else groups.push({ ...h, sources: new Set([h.source]), order });
		const target = prev ?? groups[groups.length - 1];
		for (const k of keys) byKey.set(k, target);
	}
	// More editions/library records = more likely the book people mean. Being in both catalogues
	// and having a cover are strong hints too. Source order breaks ties.
	const score = (g: Group) => (g.weight ?? 1) + (g.sources.size > 1 ? 3 : 0) + (g.cover_url ? 1 : 0) - g.order * 0.02;
	groups.sort((a, b) => score(b) - score(a));
	return groups.map(({ isbns, weight, junk, sources, order, ...h }) => ({
		...h,
		cover_url: h.cover_url ?? (h.isbn ? isbnCover(h.isbn) : null)
	}));
}

/** Searches both catalogues in parallel; a failing source just contributes nothing. */
export async function searchBooks(q: string): Promise<Hit[]> {
	const results = await Promise.allSettled([finna(q), openLibrary(q)]);
	return mergeHits(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))).slice(0, 12);
}

export type SeriesBook = { series_no: number; title: string; pages: number | null; cover_url: string | null; isbn: string | null };
export type SeriesResult = { name: string; author: string; languages: { lang: string; books: SeriesBook[] }[] };

const mostCommon = <T>(xs: T[]) => {
	const c = new Map<T, number>();
	for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
	return [...c].sort((a, b) => b[1] - a[1])[0]?.[0];
};

/**
 * Turns Finna records into series volumes: one entry per (author, language, volume number), using the
 * most common title among that volume's editions. Records whose series name doesn't contain the query,
 * or that have no volume number, are skipped (other series like "Bon" pocket books, unnumbered editions).
 */
export function seriesFromRecords(q: string, records: any[]): SeriesResult[] {
	const nq = norm(q);
	type Vol = { titles: string[]; pages: number[]; isbns: string[]; images: string[] };
	const byAuthor = new Map<string, { author: string[]; names: string[]; langs: Map<string, Map<number, Vol>> }>();
	for (const r of records) {
		const s = (r.series ?? []).find((x: any) => norm(x.name ?? '').includes(nq) && seriesNo(x.additional) != null);
		if (!s) continue;
		const no = seriesNo(s.additional)!;
		const author = authorOf(r);
		const key = norm(author);
		const a = byAuthor.get(key) ?? { author: [] as string[], names: [] as string[], langs: new Map<string, Map<number, Vol>>() };
		byAuthor.set(key, a);
		a.author.push(author);
		a.names.push(String(s.name).replace(/^.*\.\s*/, ''));
		const lang = r.languages?.[0] ?? 'fin';
		if (lang !== 'fin' && lang !== 'eng') continue;
		const vols = a.langs.get(lang) ?? new Map<number, Vol>();
		a.langs.set(lang, vols);
		const v = vols.get(no) ?? { titles: [], pages: [], isbns: [], images: [] };
		vols.set(no, v);
		v.titles.push(cleanTitle(r.title));
		const p = pagesOf(r);
		if (p) v.pages.push(p);
		v.isbns.push(...isbnsOf(r));
		const img = imageOf(r);
		if (img) v.images.push(img);
	}
	const order = (l: string) => (l === 'fin' ? 0 : l === 'eng' ? 1 : 2);
	return [...byAuthor.values()]
		.map((a) => ({
			count: a.author.length,
			name: mostCommon(a.names)!,
			author: mostCommon(a.author)!,
			languages: [...a.langs]
				.sort((x, y) => order(x[0]) - order(y[0]))
				.map(([lang, vols]) => ({
					lang,
					books: [...vols]
						.sort((x, y) => x[0] - y[0])
						.map(([series_no, v]) => ({
							series_no,
							title: mostCommon(v.titles)!,
							pages: mostCommon(v.pages) ?? null,
							isbn: v.isbns[0] ?? null,
							cover_url: v.images[0] ?? (v.isbns[0] ? isbnCover(v.isbns[0]) : null)
						}))
				}))
		}))
		.sort((x, y) => y.count - x.count)
		.map(({ count, ...r }) => r);
}

export async function searchSeries(q: string): Promise<SeriesResult[]> {
	const fields = ['title', 'nonPresenterAuthors', 'series', 'languages', 'isbns', 'images', 'physicalDescriptions'];
	const page = async (n: number) => {
		const res = await fetch(finnaUrl(q, fields, { type: 'Series', limit: '100', page: String(n) }), { headers: UA });
		if (!res.ok) return { records: [], resultCount: 0 };
		return JSON.parse(await res.text()) as { records?: any[]; resultCount?: number };
	};
	const first = await page(1);
	const records: any[] = [...(first.records ?? [])];
	// ponytail: at most 300 records; long series with many editions may lose a rare volume, add pages if so.
	const more = Math.min(3, Math.ceil((first.resultCount ?? 0) / 100));
	for (const r of await Promise.all(Array.from({ length: more - 1 }, (_, i) => page(i + 2)))) records.push(...(r.records ?? []));
	return seriesFromRecords(q, records);
}
