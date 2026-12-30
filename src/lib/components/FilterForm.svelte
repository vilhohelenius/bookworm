<script lang="ts">
	import type { Snippet } from 'svelte';
	/** GET form: filters live in the URL, so back button, reload and links all work. Submits on change. */
	let { children }: { children: Snippet } = $props();
</script>

<form class="filters" method="GET" data-sveltekit-keepfocus data-sveltekit-noscroll onchange={(e) => e.currentTarget.requestSubmit()}>
	{@render children()}
	<noscript><button class="btn small">Suodata</button></noscript>
</form>

<style>
	.filters { display: flex; flex-wrap: wrap; gap: 0.6rem 0.8rem; margin: 1rem 0 1.4rem; align-items: flex-end; }
	.filters :global(> div) { flex: 1 1 140px; max-width: 240px; }
	.filters :global(label) { font-size: 0.78rem; color: var(--muted); }
	.filters :global(select), .filters :global(input) { min-height: 40px; padding: 0.35em 0.7em; }
</style>
