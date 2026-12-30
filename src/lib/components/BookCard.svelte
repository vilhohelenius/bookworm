<script lang="ts">
	import type { Book } from '#lib/app.ts';
	import Cover from './Cover.svelte';
	import Stars from './Stars.svelte';

	let { book, badge }: { book: Book; badge?: string } = $props();
</script>

<a class="book" href="/kirja/{book.id}">
	<Cover {book} />
	<div class="meta">
		{#if badge}<span class="chip">{badge}</span>{/if}
		<strong class="title">{book.title}</strong>
		<span class="author muted">{book.author}</span>
		{#if book.series}<span class="series muted">{book.series}{book.series_no != null ? ` #${book.series_no}` : ''}</span>{/if}
		<Stars value={book.rating} compact />
	</div>
</a>

<style>
	.book { text-decoration: none; display: flex; flex-direction: column; gap: 0.5rem; }
	.book:hover .title { text-decoration: underline; text-decoration-color: var(--peach); text-decoration-thickness: 3px; }
	.meta { display: flex; flex-direction: column; gap: 0.1rem; align-items: flex-start; }
	.title { line-height: 1.25; }
	.author, .series { font-size: 0.85rem; }
</style>
