<script lang="ts">
	import { enhance } from '$app/forms';
	import { MONTHS, fmt, genre } from '#lib/app.ts';
	import Bars from '#lib/components/Bars.svelte';
	import BookCard from '#lib/components/BookCard.svelte';
	import FilterForm from '#lib/components/FilterForm.svelte';
	import Illustration from '#lib/components/Illustration.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import { recapCard } from '#lib/share.ts';

	let { data, form } = $props();
	const t = $derived(data.totals);
	const years = $derived.by(() => {
		const ys = new Set([data.now, ...data.byYear.map((r) => r.y)]);
		return [...ys].sort((a, b) => b - a);
	});
	const genreMax = $derived(Math.max(1, ...data.genres.map((g) => g.n)));
	const reached = $derived(data.goal != null && t.books >= data.goal);
	let editingGoal = $state(false);
	let topN = $state<5 | 10>(5);
	const recap = $derived(() => recapCard({ year: data.year!, totals: data.totals, byMonth: data.byMonth, genres: data.genres, top: data.top }, topN));
</script>

<header class="head">
	<h1>Tilastot</h1>
	<FilterForm>
		<div>
			<label for="v" class="sr-only">Vuosi</label>
			<select id="v" name="v" value={data.year ? String(data.year) : 'kaikki'}>
				{#each years as y (y)}<option value={String(y)}>{y}</option>{/each}
				<option value="kaikki">Kaikki ajat</option>
			</select>
		</div>
	</FilterForm>
</header>

{#if data.year && t.books}
	<div class="recap">
		<ShareDialog make={recap} filename="lukumato-{data.year}.png" title="Lukuvuoteni {data.year}" label="Vuoden {data.year} recap">
			<div class="seg" role="radiogroup" aria-label="Top-lista">
				{#each [5, 10] as const as n (n)}
					<label><input type="radio" name="topn" value={n} bind:group={topN} /><span>Top {n}</span></label>
				{/each}
			</div>
		</ShareDialog>
	</div>
{/if}

<div class="tiles">
	<div class="tile" style:background="var(--peach)"><span class="n">{t.books}</span><span>kirjaa</span></div>
	<div class="tile" style:background="var(--yellow)"><span class="n">{fmt(t.pages, 0)}</span><span>sivua</span></div>
	<div class="tile" style:background="var(--sage)"><span class="n">{fmt(t.avg_rating)}</span><span>keskiarvosana</span></div>
	<div class="tile" style:background="var(--lavender)"><span class="n">{t.avg_days ? fmt(t.avg_days, 0) : '–'}</span><span>päivää / kirja</span></div>
</div>

{#if data.year}
	<section class="card goal">
		<Illustration name={reached ? 'juhla' : 'mato'} size={84} />
		<div class="goal-body">
			{#if data.goal && !editingGoal}
				<h2>{reached ? 'Tavoite saavutettu!' : `Tavoite ${data.goal} kirjaa`}</h2>
				<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax={data.goal} aria-valuenow={t.books}>
					<span style:width="{Math.min(100, (t.books / data.goal) * 100)}%"></span>
				</div>
				<p class="muted">{t.books} / {data.goal} {reached ? '🎉' : `· vielä ${data.goal - t.books}`}</p>
				<button class="btn ghost small" onclick={() => (editingGoal = true)}>Muuta tavoitetta</button>
			{:else}
				<h2>Vuositavoite {data.year}</h2>
				<form method="POST" action="?/goal" class="goal-form" {@attach enhance(() => async ({ update }) => { await update(); editingGoal = false; })}>
					<input type="hidden" name="year" value={data.year} />
					<label for="target" class="sr-only">Kirjoja</label>
					<input id="target" name="target" type="number" inputmode="numeric" min="1" max="1000" value={data.goal ?? ''} placeholder="esim. 25" />
					<button class="btn small">Tallenna</button>
				</form>
				{#if form?.goalError}<p class="error">{form.goalError}</p>{/if}
			{/if}
		</div>
	</section>
{/if}

{#if !t.books}
	<div class="empty">
		<Illustration name="lamppu" size={140} />
		<p>Ei luettuja kirjoja {data.year ? `vuonna ${data.year}` : 'vielä'}.</p>
	</div>
{:else}
	{#if data.year}
		<section class="card">
			<h2>Kuukausittain</h2>
			<Bars values={data.byMonth} labels={MONTHS.map((m) => m.slice(0, 3))} />
			<p class="muted small">Vain kirjat, joille on merkitty lopetuspäivä.</p>
		</section>
	{/if}

	{#if data.byYear.length > 1}
		<section class="card">
			<h2>Vuosittain</h2>
			<Bars values={data.byYear.map((r) => r.n)} labels={data.byYear.map((r) => `'${String(r.y).slice(2)}`)} color="var(--sage)" />
		</section>
	{/if}

	<div class="two">
		<section class="card">
			<h2>Genret</h2>
			<ul class="genres">
				{#each data.genres as g (g.genre)}
					<li>
						<Illustration name={genre(g.genre).key} size={36} />
						<span class="g-label">{genre(g.genre).label}</span>
						<span class="g-bar"><span style:width="{(g.n / genreMax) * 100}%" style:background={genre(g.genre).color}></span></span>
						<strong>{g.n}</strong>
					</li>
				{/each}
			</ul>
		</section>

		<section class="card">
			<h2>Eniten luetut kirjailijat</h2>
			<ol class="authors">
				{#each data.authors as a (a.author)}
					<li>
						<a href="/luetut?author={encodeURIComponent(a.author)}">{a.author}</a>
						<span class="muted">{a.n} {a.n === 1 ? 'kirja' : 'kirjaa'}{a.avg != null ? ` · ★ ${fmt(a.avg)}` : ''}</span>
					</li>
				{/each}
			</ol>
		</section>
	</div>

	{#if data.top.length}
		<section>
			<h2>Parhaiksi arvioidut</h2>
			<div class="grid">{#each data.top.slice(0, 5) as b (b.id)}<BookCard book={b} />{/each}</div>
		</section>
	{/if}

	{#if data.longest && data.shortest && data.longest.id !== data.shortest.id}
		<section class="card extremes">
			<div><span class="muted">Pisin</span><a href="/kirja/{data.longest.id}">{data.longest.title}</a><strong>{data.longest.pages} s.</strong></div>
			<div><span class="muted">Lyhyin</span><a href="/kirja/{data.shortest.id}">{data.shortest.title}</a><strong>{data.shortest.pages} s.</strong></div>
		</section>
	{/if}
{/if}

<style>
	.head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; }
	.head :global(.filters) { margin: 0; }
	section { margin-top: 1.4rem; }
	.recap { margin-top: 0.8rem; }
	.seg { display: flex; gap: 0.4rem; }
	.seg input { position: absolute; opacity: 0; width: 1px; min-height: 0; }
	.seg span { display: inline-block; padding: 0.35em 1em; border-radius: 999px; border: 2px solid var(--line); font-weight: 700; cursor: pointer; }
	.seg input:checked + span { background: var(--yellow); border-color: var(--text); color: var(--ink); }
	.seg input:focus-visible + span { outline: 3px solid var(--peach-dark); }
	.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 0.8rem; margin-top: 1rem; }
	.tile { color: var(--ink); border-radius: var(--radius); padding: 1rem; display: flex; flex-direction: column; border: 2px solid var(--text); box-shadow: 0 3px 0 var(--text); font-weight: 700; }
	.n { font: 600 2rem var(--font-head); }
	.goal { display: flex; gap: 1rem; align-items: center; }
	.goal-body { flex: 1; }
	.goal-form { display: flex; gap: 0.5rem; max-width: 280px; }
	.progress { height: 14px; background: var(--line); border-radius: 999px; overflow: hidden; }
	.progress span { display: block; height: 100%; background: var(--sage); border-radius: 999px; }
	.small { font-size: 0.8rem; margin-bottom: 0; }
	.two { display: grid; gap: 0 1.2rem; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); }
	.genres, .authors { margin: 0; padding: 0; }
	.genres { list-style: none; display: grid; gap: 0.4rem; }
	.genres li { display: grid; grid-template-columns: 36px 8.5em 1fr 2em; align-items: center; gap: 0.5rem; font-size: 0.9rem; }
	.g-bar { height: 12px; background: var(--bg); border-radius: 999px; overflow: hidden; }
	.g-bar span { display: block; height: 100%; border-radius: 999px; }
	.authors { padding-left: 1.4rem; }
	.authors li { margin-bottom: 0.4rem; }
	.authors a { font-weight: 700; display: block; }
	.extremes { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
	.extremes div { display: flex; flex-direction: column; }
	.extremes a { font-weight: 700; }
</style>
