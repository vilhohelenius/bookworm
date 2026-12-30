<script lang="ts">
	// Plain CSS confetti that falls once and disappears; skipped with reduced motion (see app.css).
	const colors = ['var(--peach)', 'var(--yellow)', 'var(--sage)', 'var(--lavender)', 'var(--rose)'];
	const bits = Array.from({ length: 40 }, (_, i) => ({
		left: Math.random() * 100,
		delay: Math.random() * 0.6,
		dur: 1.8 + Math.random() * 1.4,
		rot: Math.random() * 360,
		color: colors[i % colors.length]
	}));
</script>

<div class="confetti" aria-hidden="true">
	{#each bits as b, i (i)}
		<span
			style:left="{b.left}%"
			style:background={b.color}
			style:animation-delay="{b.delay}s"
			style:animation-duration="{b.dur}s"
			style:rotate="{b.rot}deg"
		></span>
	{/each}
</div>

<style>
	.confetti { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 50; }
	span {
		position: absolute; top: -20px; width: 10px; height: 14px; border-radius: 3px;
		border: 1.5px solid var(--text); opacity: 0;
		animation: fall linear forwards;
	}
	@keyframes fall {
		0% { transform: translateY(0) rotate(0); opacity: 1; }
		100% { transform: translateY(105vh) rotate(540deg); opacity: 0.8; }
	}
</style>
