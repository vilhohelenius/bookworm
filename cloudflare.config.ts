import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'lukumato',
		compatibilityDate: '2026-12-01',
		workersDev: true,
		// Preview URLs are separate hostnames; keep them off so nothing bypasses Access.
		previewUrls: false,
		env: {
			DB: bindings.d1({ id: 'beecf996-945d-4c64-b7a1-b539fa2679df', name: 'lukumato' }),
			// Cloudflare Access: team domain (https://<team>.cloudflareaccess.com) and the application's AUD tag.
			// Not secret, but account-specific, so they live in Cloudflare rather than in this public repo.
			ACCESS_TEAM_DOMAIN: bindings.secret(),
			ACCESS_AUD: bindings.secret()
		}
	}
});
