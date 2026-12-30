<script lang="ts">
	import type { Status } from '#lib/app.ts';
	import BookForm from '#lib/components/BookForm.svelte';
	let { data, form } = $props();
</script>

<div class="head">
	<h1>Lisää kirja</h1>
	<a class="btn ghost small" href="/lisaa/sarja">+ Kokonainen sarja</a>
</div>
<BookForm search initial={{ status: data.status as Status }} errors={form?.errors} submitLabel="Lisää kirja" />

<style>
	.head { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.6rem; }
	.head h1 { margin: 0; }
</style>
