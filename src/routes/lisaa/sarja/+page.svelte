<script lang="ts">
	import { enhance } from '$app/forms';
	import { GENRES } from '#lib/app.ts';
	import Cover from '#lib/components/Cover.svelte';
	import Illustration from '#lib/components/Illustration.svelte';
	import RatingInput from '#lib/components/RatingInput.svelte';

	let { data, form } = $props();

	type Row = { pick: boolean; owned: boolean; series_no: number | null; title: string; pages: number | null; cover_url: string | null; isbn: string | null };
	type Result = { name: string; author: string; languages: { lang: string; books: Omit<Row, 'pick' | 'owned'>[] }[] };

	let q = $state('');
	let searching = $state(false);
	let results = $state<Result[] | null>(null);
	let which = $state(0);
	let lang = $state(0);

	let series = $state('');
	let author = $state('');
	let genre = $state('');
	let status = $state<'read' | 'tbr'>('read');
	let readYear = $state<number | null>(null);
	let rating = $state<number | null>(null);
	let rows = $state<Row[]>([]);
	let saving = $state(false);

	const norm = (s: string | null) => (s ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
	const isOwned = (title: string, no: number | null) =>
		data.owned.some(
			(b) => norm(b.title) === norm(title) || (no != null && b.series_no === no && norm(b.series) === norm(series))
		);

	function choose(i: number, l = 0) {
		which = i;
		lang = l;
		const r = results![i];
		series = r.name;
		author = r.author;
		rows = (r.languages[l]?.books ?? []).map((b) => {
			const owned = isOwned(b.title, b.series_no);
			return { ...b, owned, pick: !owned };
		});
	}

	async function search(e: Event) {
		e.preventDefault();
		if (q.trim().length < 2) return;
		searching = true;
		try {
			const res = await fetch(`/api/series?q=${encodeURIComponent(q.trim())}`);
			results = res.ok ? await res.json() : [];
			if (results!.length) choose(0);
			else rows = [];
		} finally {
			searching = false;
		}
	}

	function addRow() {
		const last = Math.max(0, ...rows.map((r) => r.series_no ?? 0));
		rows.push({ pick: true, owned: false, series_no: last + 1, title: '', pages: null, cover_url: null, isbn: null });
	}

	const picked = $derived(rows.filter((r) => r.pick && r.title.trim()));
	const allPicked = $derived(rows.length > 0 && rows.every((r) => r.pick));
	const LANG: Record<string, string> = { fin: 'Suomeksi', eng: 'Englanniksi' };
	const books = $derived(
		JSON.stringify(picked.map(({ title, series_no, pages, cover_url, isbn }) => ({ title: title.trim(), series_no, pages, cover_url, isbn })))
	);
</script>

<header class="head">
	<div>
		<h1>Lisää kirjasarja</h1>
		<p class="muted">Hae sarja nimellä, valitse luetut osat ja tallenna ne kerralla.</p>
	</div>
	<Illustration name="pino" size={90} />
</header>

<form class="card search" onsubmit={search} role="search">
	<label for="q">Sarjan nimi</label>
	<div class="row">
		<input id="q" bind:value={q} placeholder="esim. Harry Potter" autocomplete="off" />
		<button class="btn" disabled={searching}>{searching ? 'Haetaan…' : 'Hae'}</button>
	</div>
	<p class="muted small">Sarjatiedot tulevat Finnasta (suomalaiset kirjastot). Puuttuvat osat voit lisätä listaan itse.</p>
</form>

{#if results && !results.length}
	<div class="card empty-row">
		<p>Sarjaa ei löytynyt. Kokeile toista kirjoitusasua tai rakenna lista itse.</p>
		<button type="button" class="btn ghost small" onclick={() => ((results = []), addRow())}>Lisää kirja käsin</button>
	</div>
{/if}

{#if results && (results.length || rows.length)}
	{#if results.length > 1}
		<fieldset class="pick-series">
			<legend>Löytyi useampi sarja</legend>
			{#each results as r, i (i)}
				<label class="pill"><input type="radio" name="which" checked={which === i} onchange={() => choose(i)} /><span>{r.name} · {r.author}</span></label>
			{/each}
		</fieldset>
	{/if}
	{#if results[which]?.languages.length > 1}
		<fieldset class="pick-series">
			<legend>Painos</legend>
			{#each results[which].languages as l, i (l.lang)}
				<label class="pill"><input type="radio" name="lang" checked={lang === i} onchange={() => choose(which, i)} /><span>{LANG[l.lang] ?? l.lang} ({l.books.length})</span></label>
			{/each}
		</fieldset>
	{/if}

	<form
		method="POST"
		class="card"
		{@attach enhance(() => {
			saving = true;
			return async ({ update }) => {
				await update();
				saving = false;
			};
		})}
	>
		<div class="cols">
			<div class="field">
				<label for="series">Sarja</label>
				<input id="series" name="series" bind:value={series} required />
			</div>
			<div class="field">
				<label for="author">Kirjailija</label>
				<input id="author" name="author" bind:value={author} required />
			</div>
			<div class="field">
				<label for="genre">Genre</label>
				<select id="genre" name="genre" bind:value={genre}>
					<option value="">–</option>
					{#each GENRES as g (g.key)}<option value={g.key}>{g.label}</option>{/each}
				</select>
			</div>
		</div>

		<fieldset class="status">
			<legend>Lisää</legend>
			<label class="pill"><input type="radio" name="status" value="read" bind:group={status} /><span>Luettuihin</span></label>
			<label class="pill"><input type="radio" name="status" value="tbr" bind:group={status} /><span>Lukulistalle</span></label>
		</fieldset>

		{#if status === 'read'}
			<div class="cols">
				<div class="field">
					<label for="read_year">Lukuvuosi <span class="muted">(jos muistat)</span></label>
					<input id="read_year" name="read_year" type="number" inputmode="numeric" min="1900" max="2100" bind:value={readYear} placeholder="esim. 2015" />
				</div>
				<div class="field">
					<span class="label">Arvosana kaikille <span class="muted">(valinnainen)</span></span>
					<RatingInput bind:value={rating} />
				</div>
			</div>
		{/if}

		<div class="list-head">
			<label class="toggle">
				<input type="checkbox" checked={allPicked} onchange={(e) => rows.forEach((r) => (r.pick = e.currentTarget.checked))} />
				<span>Valitse kaikki</span>
			</label>
			<span class="muted">{picked.length} / {rows.length} valittu</span>
		</div>

		<ol class="vols">
			{#each rows as r, i (i)}
				<li class={{ off: !r.pick }}>
					<input type="checkbox" bind:checked={r.pick} aria-label="Valitse {r.title || 'kirja'}" />
					<span class="thumb"><Cover book={{ title: r.title, cover_url: r.cover_url, genre: genre || null }} /></span>
					<input class="no" type="number" min="0" step="0.5" bind:value={r.series_no} aria-label="Osa" />
					<span class="t">
						<input bind:value={r.title} placeholder="Kirjan nimi" aria-label="Kirjan nimi" />
						<span class="muted small">
							{r.pages ? `${r.pages} s.` : ''}
							{#if r.owned}<span class="chip">Jo kirjastossa</span>{/if}
						</span>
					</span>
				</li>
			{/each}
		</ol>
		<button type="button" class="btn ghost small" onclick={addRow}>+ Lisää kirja listaan</button>

		<input type="hidden" name="books" value={books} />
		{#if form?.error}<p class="error">{form.error}</p>{/if}
		<div class="actions">
			<button class="btn" disabled={saving || !picked.length}>
				{saving ? 'Tallennetaan…' : `Lisää ${picked.length} ${picked.length === 1 ? 'kirja' : 'kirjaa'}`}
			</button>
		</div>
	</form>
{/if}

<style>
	.head { display: flex; justify-content: space-between; align-items: center; }
	.search { margin-bottom: 1.2rem; }
	.row { display: flex; gap: 0.5rem; }
	.small { font-size: 0.8rem; margin: 0.3rem 0 0; }
	.empty-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
	.empty-row p { margin: 0; }
	.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0 1rem; }
	fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
	legend, .label { font-weight: 700; font-size: 0.9rem; margin-bottom: 0.4rem; display: block; }
	.pill { display: inline-block; margin: 0 0.3rem 0.4rem 0; }
	.pill input { position: absolute; opacity: 0; width: 1px; min-height: 0; }
	.pill span { display: inline-block; padding: 0.45em 1em; border-radius: 999px; border: 2px solid var(--line); background: var(--surface); font-weight: 700; cursor: pointer; }
	.pill input:checked + span { background: var(--yellow); border-color: var(--text); color: var(--ink); }
	.pill input:focus-visible + span { outline: 3px solid var(--peach-dark); outline-offset: 2px; }
	.list-head { display: flex; justify-content: space-between; align-items: center; margin: 0.5rem 0; }
	.toggle { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; cursor: pointer; margin: 0; }
	input[type='checkbox'] { width: 22px; min-height: 22px; accent-color: var(--peach-dark); flex: none; }
	.vols { list-style: none; padding: 0; margin: 0 0 0.8rem; display: grid; gap: 0.4rem; }
	.vols li { display: flex; align-items: center; gap: 0.6rem; padding: 0.4rem 0.5rem; border-radius: 12px; background: var(--bg); }
	.vols li.off { opacity: 0.55; }
	.thumb { width: 36px; flex: none; }
	.no { width: 4.2em; flex: none; text-align: center; padding: 0.3em; min-height: 38px; }
	.t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.15rem; }
	.t input { min-height: 38px; padding: 0.3em 0.6em; }
	.actions { display: flex; justify-content: flex-end; margin-top: 1rem; }
</style>
