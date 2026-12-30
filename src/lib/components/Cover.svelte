<script lang="ts">
	import { coverSrc, genre, type Book } from '#lib/app.ts';
	import Illustration from './Illustration.svelte';

	let { book }: { book: Pick<Book, 'title' | 'cover_url' | 'genre'> } = $props();
	let broken = $state(false);
	// A new cover URL (e.g. picked from search) gets a fresh chance to load.
	$effect(() => {
		book.cover_url;
		broken = false;
	});
	const g = $derived(genre(book.genre));
</script>

<div class="cover" style:background={g.color}>
	{#if book.cover_url && !broken}
		<img src={coverSrc(book.cover_url)} alt="" loading="lazy" referrerpolicy="no-referrer" onerror={() => (broken = true)} onload={(e) => (e.currentTarget as HTMLImageElement).naturalWidth < 10 && (broken = true)} />
	{:else}
		<Illustration name={g.key} size="70%" />
	{/if}
</div>

<style>
	.cover {
		aspect-ratio: 2 / 3;
		border-radius: 10px 14px 14px 10px;
		overflow: hidden;
		display: grid;
		place-items: center;
		box-shadow: inset 6px 0 0 rgb(0 0 0 / 0.06), 0 3px 0 var(--line);
	}
	img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>
