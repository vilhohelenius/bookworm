export type Hit = {
	/** Every ISBN the source knows for the work (used to match Finna and Open Library hits). */
	isbns?: string[];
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

async function finna(q: string): Promise<Hit[]> {
	const u = new URL('https://api.finna.fi/api/v1/search');
	u.searchParams.set('lookfor', q);
	u.searchParams.append('filter[]', 'format:"1/Book/Book/"');
	for (const f of ['title', 'nonPresenterAuthors', 'images', 'physicalDescriptions', 'series', 'isbns'])
		u.searchParams.append('field[]', f);
	u.searchParams.set('limit', '10');
	const res = await fetch(u, { headers: UA });
	if (!res.ok) return [];
	const data = (await res.json()) as { records?: any[] };
	return (data.records ?? []).map((r) => {
		const s = r.series?.[0];
		const no = s?.additional ? parseFloat(String(s.additional).replace(',', '.')) : NaN;
		const pages = String(r.physicalDescriptions?.[0] ?? '').match(/(\d+)\s*(?:\[\d+\]\s*)?(?:sivua|s\.|pages|p\.)/);
		const isbn = (r.isbns ?? []).map((i: string) => i.replace(/[^\dX]/gi, '')).find((i: string) => i.length >= 10);
		return {
			source: 'Finna' as const,
			title: String(r.title ?? '').replace(/\s*[/:]\s*$/, ''),
			author: r.nonPresenterAuthors?.[0]?.name ? flipName(r.nonPresenterAuthors[0].name) : '',
			pages: pages ? Number(pages[1]) : null,
			cover_url: r.images?.[0] ? `https://api.finna.fi${r.images[0]}` : null,
			isbn: isbn ?? null,
			isbns: isbn ? [isbn] : [],
			series: s?.name ?? null,
			series_no: Number.isFinite(no) ? no : null
		};
	});
}

async function openLibrary(q: string): Promise<Hit[]> {
	const u = new URL('https://openlibrary.org/search.json');
	u.searchParams.set('q', q);
	u.searchParams.set('fields', 'title,author_name,number_of_pages_median,cover_i,isbn');
	u.searchParams.set('limit', '10');
	const res = await fetch(u, { headers: UA });
	if (!res.ok) return [];
	const data = (await res.json()) as { docs?: any[] };
	return (data.docs ?? []).map((d) => ({
		source: 'Open Library' as const,
		title: d.title ?? '',
		author: d.author_name?.[0] ?? '',
		pages: d.number_of_pages_median ?? null,
		cover_url: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : null,
		isbn: d.isbn?.find((i: string) => i.length === 13) ?? d.isbn?.[0] ?? null,
		isbns: d.isbn ?? [],
		series: null,
		series_no: null
	}));
}

const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Merges hits for the same book: same ISBN, or same title + author after normalising.
 * Fields are combined (Finna's series and pages, Open Library's cover), so neither source's
 * gaps hide the other's data. Only a book with no real cover anywhere gets the ISBN cover guess.
 */
export function mergeHits(hits: Hit[]): Hit[] {
	const groups: Hit[] = [];
	const byKey = new Map<string, Hit>();
	for (const h of hits) {
		if (!h.title) continue;
		const keys = [`t:${norm(h.title)}|${norm(h.author)}`, ...(h.isbns ?? []).map((i) => `i:${i}`)];
		const prev = keys.map((k) => byKey.get(k)).find(Boolean);
		if (prev) {
			for (const f of ['pages', 'cover_url', 'isbn', 'series', 'series_no'] as const)
				if (prev[f] == null) (prev as any)[f] = h[f];
			prev.isbns = [...new Set([...(prev.isbns ?? []), ...(h.isbns ?? [])])];
		} else groups.push({ ...h });
		const target = prev ?? groups[groups.length - 1];
		for (const k of keys) byKey.set(k, target);
	}
	return groups.map(({ isbns, ...h }) => ({
		...h,
		cover_url: h.cover_url ?? (h.isbn ? `https://covers.openlibrary.org/b/isbn/${h.isbn}-M.jpg?default=false` : null)
	}));
}

/** Searches both catalogues in parallel; a failing source just contributes nothing. */
export async function searchBooks(q: string): Promise<Hit[]> {
	const results = await Promise.allSettled([finna(q), openLibrary(q)]);
	return mergeHits(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))).slice(0, 12);
}
