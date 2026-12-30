import { createRemoteJWKSet, jwtVerify } from 'jose';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

/**
 * Returns the signed-in user's email from the Cloudflare Access JWT, or null.
 * The JWT is verified against the team's public keys and the application's AUD tag,
 * so a forged `Cf-Access-*` header gets nobody in.
 */
export async function accessEmail(request: Request, teamDomain: string, aud: string) {
	const token = request.headers.get('cf-access-jwt-assertion');
	if (!token) return null;
	const issuer = teamDomain.replace(/\/$/, '');
	let jwks = jwksCache.get(issuer);
	if (!jwks) {
		jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
		jwksCache.set(issuer, jwks);
	}
	try {
		const { payload } = await jwtVerify(token, jwks, { issuer, audience: aud });
		return typeof payload.email === 'string' ? payload.email.toLowerCase() : null;
	} catch {
		return null;
	}
}
