<script lang="ts">
	import { fmt } from '#lib/app.ts';
	/**
	 * 0–10 in 0.5 steps. The native range input sits invisibly on top of the stars,
	 * so tapping a star, dragging and arrow keys all work without custom handlers.
	 */
	let { value = $bindable(null), name = 'rating' }: { value?: number | null; name?: string } = $props();
</script>

<div class="rating">
	<div class="track" style:--pct="{(value ?? 0) * 10}%">
		<span class="stars" aria-hidden="true">★★★★★★★★★★</span>
		<input
			type="range"
			min="0"
			max="10"
			step="0.5"
			aria-label="Arvosana 0–10"
			aria-valuetext={value == null ? 'Ei arvosanaa' : `${fmt(value)} / 10`}
			value={value ?? 0}
			oninput={(e) => (value = Number(e.currentTarget.value))}
		/>
	</div>
	<span class="num">{value == null ? '–' : fmt(value)}/10</span>
	{#if value != null}
		<button type="button" class="btn ghost small" onclick={() => (value = null)}>Tyhjennä</button>
	{/if}
	<input type="hidden" {name} value={value ?? ''} />
</div>

<style>
	.rating { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
	.track { position: relative; display: inline-block; }
	.stars {
		font-size: 1.9rem;
		letter-spacing: 1px;
		line-height: 1;
		background: linear-gradient(90deg, var(--peach-dark) var(--pct), var(--line) var(--pct));
		background-clip: text;
		-webkit-background-clip: text;
		color: transparent;
	}
	input[type='range'] {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		min-height: 0;
		margin: 0;
		padding: 0;
		opacity: 0;
		cursor: pointer;
		-webkit-appearance: none;
		appearance: none;
	}
	input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 1px; height: 40px; }
	input[type='range']::-moz-range-thumb { width: 1px; height: 40px; border: 0; }
	.track:focus-within { outline: 3px solid var(--peach-dark); outline-offset: 3px; border-radius: 6px; }
	.num { font-weight: 800; font-size: 1.1rem; min-width: 3.5em; }
</style>
