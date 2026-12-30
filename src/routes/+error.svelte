<script lang="ts">
	import { page } from '$app/state';
	import Illustration from '#lib/components/Illustration.svelte';
</script>

<div class="empty">
	<Illustration name="kauhu" size={140} />
	<h1>Hups! {page.status}</h1>
	<p>{page.error?.message ?? 'Jokin meni pieleen.'}</p>
	<a class="btn" href="/">Etusivulle</a>
</div>
