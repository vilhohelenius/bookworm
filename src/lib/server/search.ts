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

// Merchandise and companion books that match a series name but aren't the books themselves.
// ponytail: keyword list, extend when new kinds of junk show up in results.
const JUNK_TITLE =
	/värityskirja|paperinukke|kokkauskirja|keittokirja|elokuvaopas|kirjakuutio|puuhakirja|tehtäväkirja|vieraskirja|muistikirja|tarrakirja|kalenteri|juliste|poster|calendar|colou?ring|sticker|cookbook|activity book|annual \d{4}|-kumppani|companion|guide to|unofficial|sourcebook|trivia|quiz/i;
const JUNK_GENRE = /^(oppaat|keittokirjat|ruokaohjeet|värityskirjat|puuhakirjat|tietokilpailut|näyttelyjulkaisut)$/;

async function finna(q: string): Promise<Hit[]> {
	const u = new URL('https://api.finna.fi/api/v1/search');
	u.searchParams.set('lookfor', q);
	u.searchParams.append('filter[]', 'format:"1/Book/Book/"');
	// Finnish or English editions only (the ~ makes the two an OR).
	u.searchParams.append('filter[]', '~language:"fin"');
	u.searchParams.append('filter[]', '~language:"eng"');
	for (const f of ['title', 'nonPresenterAuthors', 'images', 'physicalDescriptions', 'series', 'isbns', 'genres'])
		u.searchParams.append('field[]', f);
	u.searchParams.set('limit', '40');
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
			series_no: Number.isFinite(no) ? no : null,
			weight: 1,
			junk: (r.genres ?? []).some((g: string) => JUNK_GENRE.test(g))
		};
	});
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
		cover_url: h.cover_url ?? (h.isbn ? `https://covers.openlibrary.org/b/isbn/${h.isbn}-M.jpg?default=false` : null)
	}));
}

/** Searches both catalogues in parallel; a failing source just contributes nothing. */
export async function searchBooks(q: string): Promise<Hit[]> {
	const results = await Promise.allSettled([finna(q), openLibrary(q)]);
	return mergeHits(results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))).slice(0, 12);
}
