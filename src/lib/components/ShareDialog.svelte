<script lang="ts">
	import type { Snippet } from 'svelte';
	import { shareImage } from '#lib/share.ts';

	/** Button that opens a preview of a generated image with share/download. `make` re-runs when it changes. */
	let {
		make,
		filename,
		title,
		label = 'Jaa kuvana',
		children
	}: { make: () => Promise<Blob>; filename: string; title: string; label?: string; children?: Snippet } = $props();

	let dialog: HTMLDialogElement;
	let open = $state(false);
	let blob = $state<Blob | null>(null);
	let src = $state('');

	$effect(() => {
		if (!open) return;
		const run = make;
		blob = null;
		let cancelled = false;
		run().then((b) => {
			if (cancelled) return;
			blob = b;
			URL.revokeObjectURL(src);
			src = URL.createObjectURL(b);
		});
		return () => (cancelled = true);
	});

	const show = () => {
		open = true;
		dialog.showModal();
	};
</script>

<button type="button" class="btn ghost" onclick={show}>{label}</button>

<dialog bind:this={dialog} onclose={() => (open = false)} onclick={(e) => e.target === dialog && dialog.close()}>
	<div class="inner">
		{@render children?.()}
		<div class="preview">
			{#if blob}<img {src} alt="Jaettava kuva" />{:else}<p class="muted">Piirretään…</p>{/if}
		</div>
		<div class="actions">
			<button class="btn ghost small" onclick={() => dialog.close()}>Sulje</button>
			<button class="btn" disabled={!blob} onclick={() => blob && shareImage(blob, filename, title)}>Jaa / tallenna</button>
		</div>
	</div>
</dialog>

<style>
	dialog {
		border: 0; padding: 0; border-radius: var(--radius); background: var(--surface); color: var(--text);
		width: min(440px, 94vw); max-height: 94dvh; box-shadow: 0 20px 60px rgb(0 0 0 / 0.3);
	}
	dialog::backdrop { background: rgb(40 30 25 / 0.5); }
	.inner { padding: 1rem; display: flex; flex-direction: column; gap: 0.8rem; max-height: 94dvh; }
	.preview { flex: 1; min-height: 200px; display: grid; place-items: center; overflow: hidden; }
	img { max-width: 100%; max-height: 68dvh; border-radius: 12px; box-shadow: var(--shadow); }
	.actions { display: flex; justify-content: space-between; gap: 0.5rem; }
</style>
