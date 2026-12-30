<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { STATUSES, fmtDate, genre } from '#lib/app.ts';
	import BookCard from '#lib/components/BookCard.svelte';
	import BookForm from '#lib/components/BookForm.svelte';
	import Confetti from '#lib/components/Confetti.svelte';
	import Cover from '#lib/components/Cover.svelte';
	import Illustration from '#lib/components/Illustration.svelte';
	import Stars from '#lib/components/Stars.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import { bookCard } from '#lib/share.ts';

	let { data, form } = $props();
	const b = $derived(data.book);
	let editing = $state(false);
	let finishing = $state(page.url.searchParams.has('valmis'));
	let celebrate = $state(false);
	let prevStatus: string | undefined;

	$effect(() => {
		if (form?.saved) {
			editing = false;
			finishing = false;
		}
		if (prevStatus && prevStatus !== 'read' && b.status === 'read') celebrate = true;
		prevStatus = b.status;
	});

	const today = new Date().toISOString().slice(0, 10);
	const dates = $derived(
		b.started_on && b.finished_on
			? `${fmtDate(b.started_on)} – ${fmtDate(b.finished_on)}`
			: b.finished_on
				? fmtDate(b.finished_on)
				: b.started_on
					? `Aloitettu ${fmtDate(b.started_on)}`
					: b.read_year
						? String(b.read_year)
						: ''
	);
	const days = $derived(
		b.started_on && b.finished_on
			? Math.round((Date.parse(b.finished_on) - Date.parse(b.started_on)) / 864e5) + 1
			: null
	);
</script>

{#if celebrate}<Confetti />{/if}

{#if page.url.searchParams.has('uusi') && !editing}
	<p class="card added"><Illustration name="mato" size={44} /> Kirja lisätty!</p>
{/if}

{#if editing || finishing}
	<div class="edit-head">
		<h1>{finishing ? 'Luin loppuun' : 'Muokkaa kirjaa'}</h1>
		<button class="btn ghost small" onclick={() => ((editing = false), (finishing = false))}>Peruuta</button>
	</div>
	<BookForm
		action="?/save"
		initial={finishing ? { ...b, status: 'read', finished_on: b.finished_on ?? today } : b}
		errors={form?.errors}
	/>
{:else}
	<article class="book">
		<div class="cover"><Cover book={b} /></div>
		<div class="info">
			<span class="chip" style:background={genre(b.genre).color}>{STATUSES[b.status]}</span>
			<h1>{b.title}</h1>
			<p class="author">{b.author}</p>
			{#if b.series}<p class="muted">{b.series}{b.series_no != null ? `, osa ${b.series_no}` : ''}</p>{/if}
			<p class="muted">{[b.genre && genre(b.genre).label, b.pages && `${b.pages} sivua`].filter(Boolean).join(' · ')}</p>
			{#if dates}<p class="muted">{dates}{days ? ` (${days} pv)` : ''}</p>{/if}
			{#if b.rating != null}<p><Stars value={b.rating} /></p>{/if}

			<div class="actions">
				{#if b.status === 'tbr'}
					<form method="POST" action="?/start" {@attach enhance()}><button class="btn">Aloita lukeminen</button></form>
				{/if}
				{#if b.status === 'reading'}
					<button class="btn" onclick={() => (finishing = true)}>Merkitse luetuksi</button>
				{/if}
				<button class="btn ghost" onclick={() => (editing = true)}>Muokkaa</button>
				{#if b.status === 'read' || b.status === 'dnf'}
					<ShareDialog make={() => bookCard(b)} filename="lukumato-{b.id}.png" title={b.title} />
				{/if}
			</div>
		</div>
	</article>

	{#if b.review}
		<section class="card review">
			<h2>Arvio</h2>
			<p>{b.review}</p>
		</section>
	{/if}

	{#if data.siblings.length}
		<section>
			<h2>Muut kirjat sarjassa {b.series}</h2>
			<div class="grid">{#each data.siblings as s (s.id)}<BookCard book={s} badge={STATUSES[s.status]} />{/each}</div>
		</section>
	{/if}

	<form
		class="delete"
		method="POST"
		action="?/delete"
		{@attach enhance(({ cancel }) => {
			if (!confirm(`Poistetaanko "${b.title}"?`)) cancel();
		})}
	>
		<button class="btn danger small">Poista kirja</button>
	</form>
{/if}

<style>
	.added { color: var(--ink); display: flex; align-items: center; gap: 0.6rem; font-weight: 800; background: var(--sage); }
	.book { display: grid; grid-template-columns: minmax(110px, 200px) 1fr; gap: 1.4rem; align-items: start; }
	.info p { margin: 0.2rem 0; }
	.info h1 { margin-top: 0.5rem; }
	.author { font-size: 1.15rem; font-weight: 700; }
	.actions { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 1rem; }
	.review { margin-top: 1.6rem; }
	.review p { white-space: pre-wrap; margin: 0; }
	section { margin-top: 1.8rem; }
	.delete { margin-top: 3rem; text-align: center; }
	.edit-head { display: flex; justify-content: space-between; align-items: center; }
	@media (max-width: 520px) {
		.book { grid-template-columns: 110px 1fr; gap: 1rem; }
		.info h1 { font-size: 1.4rem; }
	}
</style>
