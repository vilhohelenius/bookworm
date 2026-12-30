<script lang="ts">
	/** Tiny CSS bar chart; one bar per value, label under each, value on top. */
	let { values, labels, color = 'var(--peach)' }: { values: number[]; labels: (string | number)[]; color?: string } = $props();
	const max = $derived(Math.max(1, ...values));
</script>

<div class="bars" role="img" aria-label={labels.map((l, i) => `${l}: ${values[i]}`).join(', ')}>
	{#each values as v, i (i)}
		<div class="col">
			<span class="v">{v || ''}</span>
			<span class={["bar", { zero: !v }]} style:height="{(v / max) * 100}%" style:background={color}></span>
			<span class="l">{labels[i]}</span>
		</div>
	{/each}
</div>

<style>
	.bars { display: flex; align-items: stretch; gap: 4px; height: 150px; }
	.col { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; min-width: 0; }
	.bar { width: 100%; max-width: 34px; min-height: 2px; border-radius: 8px 8px 3px 3px; border: 2px solid var(--text); border-bottom-width: 2px; }
	.bar.zero { border: 0; background: var(--line) !important; }
	.v { font-size: 0.75rem; font-weight: 800; }
	.l { font-size: 0.7rem; color: var(--muted); margin-top: 4px; white-space: nowrap; }
</style>
