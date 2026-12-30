<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { APP_NAME } from '#lib/app.ts';
	import Illustration from '#lib/components/Illustration.svelte';

	let { children } = $props();

	const nav = [
		{ href: '/', label: 'Koti', icon: '⌂' },
		{ href: '/lukulista', label: 'Lukulista', icon: '☰' },
		{ href: '/lisaa', label: 'Lisää', icon: '+' },
		{ href: '/luetut', label: 'Luetut', icon: '✓' },
		{ href: '/tilastot', label: 'Tilastot', icon: '▥' }
	];
	const active = (href: string) => (href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href));
</script>

<svelte:head><title>{APP_NAME}</title></svelte:head>

<div class="shell">
	<nav aria-label="Päävalikko">
		<a class="brand" href="/"><img src="/icons/icon.svg" alt="" width="40" height="40" class="logo" /> <span>{APP_NAME}</span></a>
		<ul>
			{#each nav as n (n.href)}
				<li>
					<a href={n.href} class={{ add: n.href === '/lisaa' }} aria-current={active(n.href) ? 'page' : undefined}>
						<span class="icon" aria-hidden="true">{n.icon}</span>
						<span class="label">{n.label}</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>
	<main>{@render children()}</main>
</div>

<style>
	.shell { min-height: 100dvh; }
	main { max-width: 1000px; margin: 0 auto; padding: 1.2rem 1rem calc(96px + env(safe-area-inset-bottom)); }

	nav {
		position: fixed; inset: auto 0 0 0; z-index: 10;
		background: var(--surface); border-top: 2px solid var(--line);
		padding-bottom: env(safe-area-inset-bottom);
	}
	.brand { display: none; }
	.logo { border-radius: 10px; }
	ul { list-style: none; margin: 0; padding: 0; display: flex; justify-content: space-around; }
	li { flex: 1; }
	ul a {
		display: flex; flex-direction: column; align-items: center; gap: 2px;
		padding: 0.5rem 0 0.4rem; text-decoration: none; font-size: 0.72rem; font-weight: 800; color: var(--muted);
	}
	.icon { font-size: 1.25rem; line-height: 1.2; width: 2.2rem; text-align: center; border-radius: 999px; }
	a[aria-current='page'] { color: var(--text); }
	a[aria-current='page'] .icon { background: var(--yellow); color: var(--ink); }
	a.add .icon { background: var(--peach); color: var(--ink); border: 2px solid var(--text); font-weight: 800; }

	@media (min-width: 800px) {
		.shell { display: grid; grid-template-columns: 220px 1fr; }
		nav { position: sticky; top: 0; height: 100dvh; border-top: 0; border-right: 2px solid var(--line); padding: 1.2rem 0.8rem; }
		.brand { display: flex; align-items: center; gap: 0.5rem; font: 600 1.4rem var(--font-head); text-decoration: none; margin-bottom: 1.5rem; padding: 0 0.4rem; }
		ul { flex-direction: column; gap: 0.3rem; }
		ul a { flex-direction: row; gap: 0.7rem; font-size: 1rem; padding: 0.5rem; border-radius: 12px; }
		a[aria-current='page'] { background: var(--bg); }
		main { padding: 2rem 2rem 3rem; margin: 0; }
	}
</style>
