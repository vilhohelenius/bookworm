<script lang="ts">
	import { GENRES, type Book } from '#lib/app.ts';
	import BookCard from '#lib/components/BookCard.svelte';
	import FilterForm from '#lib/components/FilterForm.svelte';
	import Illustration from '#lib/components/Illustration.svelte';

	let { data } = $props();
	const f = $derived(data.f);
	const activeCount = $derived([f.genre, f.author, f.series, f.year, f.minRating != null, data.show !== 'read'].filter(Boolean).length);
	const filtered = $derived(!!(f.genre || f.author || f.series || f.year || f.minRating != null || f.q || data.show !== 'read'));

	// When sorted by date, group under year headings.
	const byYear = $derived.by(() => {
		if (f.sort !== 'date') return null;
		const m = new Map<string, Book[]>();
		for (const b of data.books) {
			const k = b.read_year ? String(b.read_year) : 'Vuosi ei tiedossa';
			m.set(k, [...(m.get(k) ?? []), b]);
		}
		return [...m];
	});
</script>

<header class="head">
	<div>
		<h1>Luetut</h1>
		<p class="muted">{data.books.length} {data.books.length === 1 ? 'kirja' : 'kirjaa'}{filtered ? ' valituilla suodattimilla' : ''}.</p>
	</div>
	<Illustration name="romaani" size={90} />
</header>

<FilterForm>
	<div class="q">
		<label for="q">Hae</label>
		<input id="q" name="q" type="search" value={f.q} placeholder="Nimi, kirjailija tai sarja" />
	</div>
	<details class="more" open={filtered || undefined}>
		<summary class="btn ghost small">Suodattimet{activeCount ? ` (${activeCount})` : ''}</summary>
		<div class="more-body">
	<div>
		<label for="author">Kirjailija</label>
		<select id="author" name="author" value={f.author}>
			<option value="">Kaikki</option>
			{#each data.options.authors as a (a)}<option>{a}</option>{/each}
		</select>
	</div>
	<div>
		<label for="genre">Genre</label>
		<select id="genre" name="genre" value={f.genre}>
			<option value="">Kaikki</option>
			{#each GENRES as g (g.key)}<option value={g.key}>{g.label}</option>{/each}
		</select>
	</div>
	<div>
		<label for="year">Vuosi</label>
		<select id="year" name="year" value={f.year ? String(f.year) : ''}>
			<option value="">Kaikki</option>
			{#each data.options.years as y (y)}<option>{y}</option>{/each}
		</select>
	</div>
	<div>
		<label for="min">Arvosana</label>
		<select id="min" name="min" value={f.minRating != null ? String(f.minRating) : ''}>
			<option value="">Kaikki</option>
			{#each [9, 8, 7, 6, 5] as n (n)}<option value={String(n)}>vähintään {n}</option>{/each}
		</select>
	</div>
	{#if data.options.series.length}
		<div>
			<label for="series">Sarja</label>
			<select id="series" name="series" value={f.series}>
				<option value="">Kaikki</option>
				{#each data.options.series as s (s)}<option>{s}</option>{/each}
			</select>
		</div>
	{/if}
	<div>
		<label for="show">Näytä</label>
		<select id="show" name="show" value={data.show}>
			<option value="read">Luetut</option>
			<option value="dnf">Kesken jääneet</option>
			<option value="all">Molemmat</option>
		</select>
	</div>
	<div>
		<label for="sort">Järjestys</label>
		<select id="sort" name="sort" value={f.sort}>
			<option value="date">Lukupäivä</option>
			<option value="rating">Arvosana</option>
			<option value="title">Nimi</option>
			<option value="author">Kirjailija</option>
			<option value="pages">Sivumäärä</option>
		</select>
	</div>
		</div>
	</details>
	{#if filtered}<div class="reset"><a class="btn ghost small" href="/luetut">Tyhjennä</a></div>{/if}
</FilterForm>

{#if !data.books.length}
	<div class="empty">
		<Illustration name="kissa" size={140} />
		<p>{filtered ? 'Ei kirjoja näillä suodattimilla.' : 'Et ole vielä merkinnyt yhtään kirjaa luetuksi.'}</p>
		{#if !filtered}<a class="btn" href="/lisaa">Lisää luettu kirja</a>{/if}
	</div>
{:else if byYear}
	{#each byYear as [year, books] (year)}
		<section>
			<h2>{year} <span class="chip">{books.length}</span></h2>
			<div class="grid">{#each books as b (b.id)}<BookCard book={b} badge={b.status === 'dnf' ? 'Jäi kesken' : undefined} />{/each}</div>
		</section>
	{/each}
{:else}
	<div class="grid">{#each data.books as b (b.id)}<BookCard book={b} badge={b.status === 'dnf' ? 'Jäi kesken' : undefined} />{/each}</div>
{/if}

<style>
	.head { display: flex; justify-content: space-between; align-items: center; }
	section { margin-bottom: 1.8rem; }
	.q { flex-basis: 100% !important; max-width: none !important; }
	.reset { flex: 0 0 auto !important; }
	.more { flex-basis: 100% !important; max-width: none !important; }
	.more summary { list-style: none; width: max-content; }
	.more summary::-webkit-details-marker { display: none; }
	.more-body { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.6rem 0.8rem; margin-top: 0.8rem; }
</style>
