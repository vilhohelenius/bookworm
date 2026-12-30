<script lang="ts">
	import { GENRES, type Book } from '#lib/app.ts';
	import BookCard from '#lib/components/BookCard.svelte';
	import Illustration from '#lib/components/Illustration.svelte';
	import FilterForm from '#lib/components/FilterForm.svelte';

	let { data } = $props();

	// Series books become one group (in reading order); the lowest number is "next in series".
	const groups = $derived.by(() => {
		const out: { series: string | null; books: Book[] }[] = [];
		const bySeries = new Map<string, Book[]>();
		for (const b of data.books) {
			if (!b.series) out.push({ series: null, books: [b] });
			else if (bySeries.has(b.series)) bySeries.get(b.series)!.push(b);
			else {
				const list = [b];
				bySeries.set(b.series, list);
				out.push({ series: b.series, books: list });
			}
		}
		for (const list of bySeries.values()) list.sort((a, b) => (a.series_no ?? 999) - (b.series_no ?? 999));
		return out;
	});
	const singles = $derived(groups.filter((g) => g.series === null || g.books.length === 1));
	const series = $derived(groups.filter((g) => g.series !== null && g.books.length > 1));
</script>

<header class="head">
	<div>
		<h1>Lukulista</h1>
		<p class="muted">{data.books.length} {data.books.length === 1 ? 'kirja' : 'kirjaa'} odottaa lukijaansa.</p>
	</div>
	<Illustration name="pino" size={90} />
</header>

<FilterForm>
	<div>
		<label for="genre">Genre</label>
		<select id="genre" name="genre" value={data.genre}>
			<option value="">Kaikki</option>
			{#each GENRES as g (g.key)}<option value={g.key}>{g.label}</option>{/each}
		</select>
	</div>
	<div>
		<label for="sort">Järjestys</label>
		<select id="sort" name="sort" value={data.sort}>
			<option value="series">Sarjat ensin</option>
			<option value="added">Viimeksi lisätty</option>
			<option value="author">Kirjailija</option>
			<option value="title">Nimi</option>
			<option value="pages">Sivumäärä</option>
		</select>
	</div>
</FilterForm>

{#if !data.books.length}
	<div class="empty">
		<Illustration name="pino" size={140} />
		<p>Lukulista on tyhjä.</p>
		<a class="btn" href="/lisaa">Lisää kirja</a>
	</div>
{/if}

{#each series as g (g.series)}
	<section class="card series">
		<h2>{g.series} <span class="muted small">{g.books.length} kirjaa</span></h2>
		<div class="grid">
			{#each g.books as b, i (b.id)}<BookCard book={b} badge={i === 0 ? 'Seuraava sarjassa' : undefined} />{/each}
		</div>
	</section>
{/each}

{#if singles.length}
	<div class="grid">
		{#each singles as g (g.books[0].id)}<BookCard book={g.books[0]} />{/each}
	</div>
{/if}

<style>
	.head { display: flex; justify-content: space-between; align-items: center; }
	.series { margin-bottom: 1.2rem; }
	.small { font: 700 0.85rem var(--font-body); }
</style>
