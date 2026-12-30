<script lang="ts">
	import { MONTHS } from '#lib/app.ts';
	import BookCard from '#lib/components/BookCard.svelte';
	import Cover from '#lib/components/Cover.svelte';
	import Illustration from '#lib/components/Illustration.svelte';
	import Bars from '#lib/components/Bars.svelte';

	let { data } = $props();

	const hour = new Date().getHours();
	const greeting = hour < 10 ? 'Hyvää huomenta!' : hour < 17 ? 'Hei!' : hour < 22 ? 'Hyvää iltaa!' : 'Vielä yksi luku?';
	const month = new Date().getMonth();
	const season = month < 2 || month === 11 ? 'kahvi' : month < 5 ? 'lamppu' : month < 8 ? 'kissa' : 'kahvi';
</script>

<header class="hero">
	<div>
		<h1>{greeting}</h1>
		<p class="muted">
			Olet lukenut vuonna {data.year} <strong class="big">{data.done}</strong>
			{data.done === 1 ? 'kirjan' : 'kirjaa'}{data.goal ? ` tavoitteesta ${data.goal}` : ''}.
		</p>
		{#if data.goal}
			<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax={data.goal} aria-valuenow={data.done}>
				<span style:width="{Math.min(100, (data.done / data.goal) * 100)}%"></span>
			</div>
		{/if}
	</div>
	<Illustration name={data.goal && data.done >= data.goal ? 'juhla' : season} size={120} />
</header>

<section>
	<h2>Luen nyt</h2>
	{#if data.reading.length}
		<div class="reading">
			{#each data.reading as b (b.id)}
				<a class="card now" href="/kirja/{b.id}?valmis=1">
					<span class="c"><Cover book={b} /></span>
					<span class="t">
						<strong>{b.title}</strong>
						<span class="muted">{b.author}</span>
						<span class="btn small">Merkitse luetuksi</span>
					</span>
				</a>
			{/each}
		</div>
	{:else}
		<div class="card empty-row">
			<Illustration name="pino" size={72} />
			<p>Ei kesken olevia kirjoja. Valitse seuraava <a href="/lukulista">lukulistalta</a>.</p>
		</div>
	{/if}
</section>

<section class="card">
	<h2>Vuosi {data.year} kuukausittain</h2>
	<Bars values={data.byMonth} labels={MONTHS.map((m) => m.slice(0, 3))} />
</section>

<section>
	<div class="head"><h2>Lukulistalla seuraavaksi</h2><a href="/lukulista">Kaikki →</a></div>
	{#if data.next.length}
		<div class="grid">{#each data.next as b (b.id)}<BookCard book={b} />{/each}</div>
	{:else}
		<p class="muted">Lukulista on tyhjä. <a href="/lisaa">Lisää kirja</a></p>
	{/if}
</section>

<style>
	section { margin-top: 1.8rem; }
	.hero { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
	.big { font: 600 1.5rem var(--font-head); color: var(--text); }
	.progress { height: 14px; background: var(--line); border-radius: 999px; overflow: hidden; max-width: 320px; margin-top: 0.5rem; }
	.progress span { display: block; height: 100%; background: var(--sage); border-radius: 999px; }
	.reading { display: grid; gap: 0.8rem; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
	.now { display: flex; gap: 1rem; text-decoration: none; align-items: center; }
	.now .c { width: 70px; flex: none; }
	.now .t { display: flex; flex-direction: column; gap: 0.2rem; align-items: flex-start; }
	.now .btn { margin-top: 0.4rem; }
	.empty-row { display: flex; align-items: center; gap: 1rem; }
	.empty-row p { margin: 0; }
	.head { display: flex; justify-content: space-between; align-items: baseline; }
	.head a { font-weight: 700; color: var(--peach-dark); }
</style>
