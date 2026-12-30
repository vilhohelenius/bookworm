import { dev } from '$app/env';
import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { accessEmail } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
	if (dev) {
		event.locals.user = 'dev@localhost';
	} else {
		if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
			error(503, 'Kirjautumista ei ole vielä määritetty (Cloudflare Access).');
		}
		const email = await accessEmail(event.request, env.ACCESS_TEAM_DOMAIN, env.ACCESS_AUD);
		if (!email) error(401, 'Kirjaudu sisään.');
		event.locals.user = email;
	}
	return resolve(event);
};
