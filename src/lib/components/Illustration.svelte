<script lang="ts">
	const svgs = import.meta.glob('../illustrations/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

	let { name, size = 96, class: cls = '' }: { name: string; size?: number | string; class?: string } = $props();
	const svg = $derived(svgs[`../illustrations/${name}.svg`] ?? svgs['../illustrations/muu.svg'] ?? '');
</script>

<span class="ill {cls}" style:width={typeof size === 'number' ? `${size}px` : size} aria-hidden="true">{@html svg}</span>

<style>
	.ill { display: inline-block; aspect-ratio: 1; line-height: 0; }
	.ill :global(svg) { width: 100%; height: 100%; }
</style>
