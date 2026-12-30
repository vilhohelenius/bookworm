<script lang="ts">
	import { fmt } from '#lib/app.ts';
	/** Read-only 0–10 rating as ten stars with halves. `compact` shows "★ 8,5". */
	let { value, compact = false }: { value: number | null; compact?: boolean } = $props();
</script>

{#if value != null}
	{#if compact}
		<span class="compact" aria-label="Arvosana {fmt(value)} / 10">★ {fmt(value)}</span>
	{:else}
		<span class="stars" aria-label="Arvosana {fmt(value)} / 10" style:--pct="{value * 10}%">
			<span aria-hidden="true">★★★★★★★★★★</span>
		</span>
		<span class="num">{fmt(value)}/10</span>
	{/if}
{/if}

<style>
	.compact { font-weight: 800; font-size: 0.85rem; color: var(--peach-dark); }
	.stars {
		font-size: 1.1rem;
		letter-spacing: 1px;
		background: linear-gradient(90deg, var(--peach-dark) var(--pct), var(--line) var(--pct));
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
	}
	.num { font-weight: 800; margin-left: 0.4em; }
</style>
