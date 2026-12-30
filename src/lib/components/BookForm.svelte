<script lang="ts">
	import { enhance } from '$app/forms';
	import { GENRES, STATUSES, type Book, type Status } from '#lib/app.ts';
	import Cover from './Cover.svelte';
	import RatingInput from './RatingInput.svelte';

	type Values = Partial<Omit<Book, 'id' | 'created_at'>>;
	let {
		initial = {},
		errors = {},
		action = '',
		submitLabel = 'Tallenna',
		search = false
	}: { initial?: Values; errors?: Record<string, string>; action?: string; submitLabel?: string; search?: boolean } = $props();

	// The form owns a copy of the values so search hits can fill it in.
	// svelte-ignore state_referenced_locally
	const start = () => ({ status: 'tbr' as Status, ...initial });
	let v = $state<Values>(start());
	// svelte-ignore state_referenced_locally
	let rating = $state<number | null>(initial.rating ?? null);
	// svelte-ignore state_referenced_locally
	let yearOnly = $state(!!initial.read_year && !initial.finished_on);
	let saving = $state(false);

	// --- catalogue search ---
	type Hit = { source: string; title: string; author: string; pages: number | null; cover_url: string | null; isbn: string | null; series: string | null; series_no: number | null };
	let q = $state('');
	let hits = $state<Hit[]>([]);
	let searching = $state(false);
	let searched = $state(false);

	async function runSearch(e: Event) {
		e.preventDefault();
		if (q.trim().length < 2) return;
		searching = true;
		try {
			const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
			hits = res.ok ? await res.json() : [];
		} finally {
			searching = false;
			searched = true;
		}
	}

	function pick(h: Hit) {
		v = { ...v, title: h.title, author: h.author, pages: h.pages, cover_url: h.cover_url, isbn: h.isbn, series: h.series, series_no: h.series_no };
		hits = [];
		document.getElementById('title')?.focus();
	}

	const today = () => new Date().toISOString().slice(0, 10);
	const showDates = $derived(v.status !== 'tbr');
	const showReview = $derived(v.status === 'read' || v.status === 'dnf');
</script>

{#if search}
	<form class="card search" onsubmit={runSearch} role="search">
		<label for="q">Hae kirjaa nimellä, kirjailijalla tai ISBN:llä</label>
		<div class="row">
			<input id="q" bind:value={q} placeholder="esim. Taikurin hattu" autocomplete="off" />
			<button class="btn" disabled={searching}>{searching ? 'Haetaan…' : 'Hae'}</button>
		</div>
		<p class="muted small">Haku käyttää Finnaa (suomalaiset kirjastot) ja Open Librarya. Tiedot voi aina myös kirjoittaa itse.</p>
		{#if hits.length}
			<ul class="hits">
				{#each hits as h, i (i)}
					<li>
						<button type="button" class="hit" onclick={() => pick(h)}>
							<span class="thumb"><Cover book={{ title: h.title, cover_url: h.cover_url, genre: null }} /></span>
							<span class="hit-text">
								<strong>{h.title}</strong>
								<span class="muted">{h.author}{h.pages ? ` · ${h.pages} s.` : ''}</span>
								{#if h.series}<span class="muted">{h.series}{h.series_no != null ? ` #${h.series_no}` : ''}</span>{/if}
								<span class="src">{h.source}</span>
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{:else if searched && !searching}
			<p class="muted">Ei osumia, täytä tiedot alle käsin.</p>
		{/if}
	</form>
{/if}

<form
	method="POST"
	{action}
	class="card book-form"
	{@attach enhance(() => {
		saving = true;
		return async ({ update }) => {
			await update({ reset: false });
			saving = false;
		};
	})}
>
	<div class="top">
		<div class="preview"><Cover book={{ title: v.title ?? '', cover_url: v.cover_url ?? null, genre: v.genre ?? null }} /></div>
		<div class="main">
			<div class="field">
				<label for="title">Kirjan nimi *</label>
				<input id="title" name="title" bind:value={v.title} required maxlength="500" />
				{#if errors.title}<p class="error">{errors.title}</p>{/if}
			</div>
			<div class="field">
				<label for="author">Kirjailija *</label>
				<input id="author" name="author" bind:value={v.author} required maxlength="500" />
				{#if errors.author}<p class="error">{errors.author}</p>{/if}
			</div>
		</div>
	</div>

	<div class="cols">
		<div class="field">
			<label for="genre">Genre</label>
			<select id="genre" name="genre" bind:value={v.genre}>
				<option value={null}>–</option>
				{#each GENRES as g (g.key)}<option value={g.key}>{g.label}</option>{/each}
			</select>
		</div>
		<div class="field">
			<label for="pages">Sivumäärä</label>
			<input id="pages" name="pages" type="number" inputmode="numeric" min="1" bind:value={v.pages} />
			{#if errors.pages}<p class="error">{errors.pages}</p>{/if}
		</div>
		<div class="field">
			<label for="series">Kirjasarja</label>
			<input id="series" name="series" bind:value={v.series} placeholder="esim. Muumit" />
		</div>
		<div class="field">
			<label for="series_no">Osa</label>
			<input id="series_no" name="series_no" type="number" inputmode="decimal" min="0" step="0.5" bind:value={v.series_no} />
			{#if errors.series_no}<p class="error">{errors.series_no}</p>{/if}
		</div>
	</div>

	<fieldset class="status">
		<legend>Tila</legend>
		{#each Object.entries(STATUSES) as [key, label] (key)}
			<label class="pill">
				<input type="radio" name="status" value={key} bind:group={v.status} />
				<span>{label}</span>
			</label>
		{/each}
	</fieldset>

	{#if showDates}
		<div class="dates">
			{#if v.status !== 'reading'}
				<label class="toggle">
					<input type="checkbox" bind:checked={yearOnly} />
					<span>Muistan vain vuoden</span>
				</label>
			{/if}
			{#if yearOnly && v.status !== 'reading'}
				<div class="field">
					<label for="read_year">Lukuvuosi</label>
					<input id="read_year" name="read_year" type="number" inputmode="numeric" min="1900" max="2100" bind:value={v.read_year} />
					{#if errors.read_year}<p class="error">{errors.read_year}</p>{/if}
				</div>
			{:else}
				<div class="cols">
					<div class="field">
						<label for="started_on">Aloitin</label>
						<input id="started_on" name="started_on" type="date" bind:value={v.started_on} />
					</div>
					{#if v.status !== 'reading'}
						<div class="field">
							<label for="finished_on">{v.status === 'dnf' ? 'Lopetin' : 'Luin loppuun'}</label>
							<input id="finished_on" name="finished_on" type="date" bind:value={v.finished_on} />
							{#if errors.finished_on}<p class="error">{errors.finished_on}</p>{/if}
							{#if !v.finished_on}
								<button type="button" class="link" onclick={() => (v.finished_on = today())}>Tänään</button>
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	{/if}

	{#if showReview}
		<div class="field">
			<span class="label">Arvosana</span>
			<RatingInput bind:value={rating} />
			{#if errors.rating}<p class="error">{errors.rating}</p>{/if}
		</div>
		<div class="field">
			<label for="review">Arvio ja kommentit</label>
			<textarea id="review" name="review" bind:value={v.review} placeholder="Mitä jäi mieleen?"></textarea>
		</div>
	{/if}

	<details class="more">
		<summary>Lisätiedot</summary>
		<div class="field">
			<label for="cover_url">Kansikuvan osoite</label>
			<input id="cover_url" name="cover_url" type="url" bind:value={v.cover_url} placeholder="https://…" />
			{#if errors.cover_url}<p class="error">{errors.cover_url}</p>{/if}
		</div>
		<div class="field">
			<label for="isbn">ISBN</label>
			<input id="isbn" name="isbn" bind:value={v.isbn} />
		</div>
	</details>

	<div class="actions">
		<button class="btn" disabled={saving}>{saving ? 'Tallennetaan…' : submitLabel}</button>
	</div>
</form>

<style>
	.search { margin-bottom: 1.2rem; }
	.row { display: flex; gap: 0.5rem; }
	.small { font-size: 0.8rem; margin: 0.4rem 0 0; }
	.hits { list-style: none; padding: 0; margin: 0.8rem 0 0; display: grid; gap: 0.4rem; max-height: 60vh; overflow: auto; }
	.hit {
		display: flex; gap: 0.8rem; width: 100%; padding: 0.5rem; text-align: left;
		border: 2px solid var(--line); border-radius: 12px; background: var(--bg); cursor: pointer; font: inherit; color: inherit;
	}
	.hit:hover { border-color: var(--peach); }
	.thumb { width: 44px; flex: none; }
	.hit-text { display: flex; flex-direction: column; font-size: 0.9rem; }
	.src { font-size: 0.7rem; font-weight: 800; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }

	.top { display: flex; gap: 1rem; }
	.preview { width: 88px; flex: none; }
	.main { flex: 1; min-width: 0; }
	.cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0 1rem; }

	fieldset { border: 0; padding: 0; margin: 0 0 1rem; }
	legend, .label { font-weight: 700; font-size: 0.9rem; margin-bottom: 0.4rem; display: block; }
	.pill { display: inline-block; margin: 0 0.3rem 0.4rem 0; }
	.pill input { position: absolute; opacity: 0; width: 1px; min-height: 0; }
	.pill span {
		display: inline-block; padding: 0.45em 1em; border-radius: 999px; border: 2px solid var(--line);
		background: var(--surface); font-weight: 700; cursor: pointer;
	}
	.pill input:checked + span { background: var(--yellow); border-color: var(--text); color: var(--ink); }
	.pill input:focus-visible + span { outline: 3px solid var(--peach-dark); outline-offset: 2px; }

	.toggle { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; margin-bottom: 0.8rem; cursor: pointer; }
	.toggle input { width: 22px; min-height: 22px; accent-color: var(--peach-dark); }
	.link { background: none; border: 0; padding: 0.2rem 0; color: var(--peach-dark); font: 700 0.85rem var(--font-body); cursor: pointer; text-decoration: underline; }

	.more { margin-bottom: 1rem; }
	.more summary { cursor: pointer; font-weight: 700; color: var(--muted); margin-bottom: 0.8rem; }
	.actions { display: flex; justify-content: flex-end; }
</style>
