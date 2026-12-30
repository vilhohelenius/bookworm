<script lang="ts">
	import type { Status } from '#lib/app.ts';
	import BookForm from '#lib/components/BookForm.svelte';
	let { data, form } = $props();
</script>

<h1>Lisää kirja</h1>
<BookForm search initial={{ status: data.status as Status }} errors={form?.errors} submitLabel="Lisää kirja" />
