// Draws shareable PNG cards on a canvas (browser only). Always uses the light palette,
// so shared images look the same whatever theme the phone is in.
import { APP_NAME, MONTHS, fmt, fmtDate, genre, type Book } from '#lib/app.ts';

const svgs = import.meta.glob('./illustrations/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const C = {
	bg: '#fbf6ef',
	surface: '#fffdf9',
	peach: '#f4b99a',
	peachDark: '#e79c7a',
	yellow: '#f6e3a1',
	sage: '#bfd3b8',
	lavender: '#cfc4e3',
	rose: '#e9b8be',
	ink: '#4a3f3a',
	muted: '#7d6f68',
	line: '#eadfd3'
};
const GENRE_BG: Record<string, string> = {
	'var(--peach)': C.peach, 'var(--yellow)': C.yellow, 'var(--sage)': C.sage, 'var(--lavender)': C.lavender, 'var(--rose)': C.rose
};
const HEAD = 'Fraunces, Georgia, serif';
const BODY = 'Nunito, system-ui, sans-serif';

const loadImage = (src: string) =>
	new Promise<HTMLImageElement | null>((resolve) => {
		const img = new Image();
		// Finna's 'no cover' answer is a 1×1 GIF.
		img.onload = () => resolve(img.naturalWidth < 10 ? null : img);
		img.onerror = () => resolve(null);
		img.src = src;
	});

const svgImage = (name: string) => {
	const svg = svgs[`./illustrations/${name}.svg`] ?? svgs['./illustrations/muu.svg'];
	return loadImage(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })));
};

/** Covers go through our own proxy so the canvas stays exportable. */
const coverImage = (url: string | null) => (url ? loadImage(`/api/cover?u=${encodeURIComponent(url)}`) : Promise.resolve(null));

async function fontsReady() {
	await Promise.all([
		document.fonts.load(`600 40px ${HEAD}`),
		document.fonts.load(`700 40px ${BODY}`),
		document.fonts.load(`400 40px ${BODY}`)
	]).catch(() => {});
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}

/** Wraps text into at most `maxLines` lines, ellipsising the last one. Returns the y after the text. */
function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, lineH: number, maxLines = 3) {
	const words = s.split(/\s+/);
	const lines: string[] = [];
	let line = '';
	for (const w of words) {
		const t = line ? `${line} ${w}` : w;
		if (ctx.measureText(t).width > maxW && line) {
			lines.push(line);
			line = w;
		} else line = t;
	}
	if (line) lines.push(line);
	if (lines.length > maxLines) {
		lines.length = maxLines;
		let last = lines[maxLines - 1];
		while (ctx.measureText(`${last}…`).width > maxW && last.length) last = last.slice(0, -1);
		lines[maxLines - 1] = `${last.trimEnd()}…`;
	}
	lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
	return y + lines.length * lineH;
}

/** Ten stars, filled proportionally to a 0–10 rating. */
function stars(ctx: CanvasRenderingContext2D, rating: number, x: number, y: number, size: number) {
	ctx.font = `${size}px ${BODY}`;
	const row = '★★★★★★★★★★';
	const w = ctx.measureText(row).width;
	ctx.fillStyle = C.line;
	ctx.fillText(row, x, y);
	ctx.save();
	ctx.beginPath();
	ctx.rect(x, y - size, (w * rating) / 10, size * 1.4);
	ctx.clip();
	ctx.fillStyle = C.peachDark;
	ctx.fillText(row, x, y);
	ctx.restore();
	return w;
}

async function drawCover(ctx: CanvasRenderingContext2D, b: Pick<Book, 'cover_url' | 'genre'>, x: number, y: number, w: number, h: number, r = 18) {
	const g = genre(b.genre);
	const img = await coverImage(b.cover_url);
	ctx.save();
	roundRect(ctx, x, y, w, h, r);
	ctx.fillStyle = GENRE_BG[g.color] ?? C.peach;
	ctx.fill();
	ctx.clip();
	if (img) {
		// object-fit: cover
		const s = Math.max(w / img.width, h / img.height);
		ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
	} else {
		const ill = await svgImage(g.key);
		const d = w * 0.7;
		if (ill) ctx.drawImage(ill, x + (w - d) / 2, y + (h - d) / 2, d, d);
	}
	ctx.restore();
	ctx.lineWidth = Math.max(3, w / 80);
	ctx.strokeStyle = C.ink;
	roundRect(ctx, x, y, w, h, r);
	ctx.stroke();
}

async function brand(ctx: CanvasRenderingContext2D, W: number, y: number) {
	const logo = await loadImage('/icons/icon.svg');
	ctx.font = `600 38px ${HEAD}`;
	const tw = ctx.measureText(APP_NAME).width;
	const x = (W - (64 + 16 + tw)) / 2;
	if (logo) {
		ctx.save();
		roundRect(ctx, x, y - 48, 64, 64, 16);
		ctx.clip();
		ctx.drawImage(logo, x, y - 48, 64, 64);
		ctx.restore();
	}
	ctx.fillStyle = C.ink;
	ctx.textAlign = 'left';
	ctx.fillText(APP_NAME, x + 80, y);
}

function canvas(w: number, h: number) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const ctx = c.getContext('2d')!;
	ctx.fillStyle = C.bg;
	ctx.fillRect(0, 0, w, h);
	ctx.textBaseline = 'alphabetic';
	return { c, ctx };
}

const blob = (c: HTMLCanvasElement) => new Promise<Blob>((r) => c.toBlob((b) => r(b!), 'image/png'));

/** 1080×1350 (4:5) card for one read book. */
export async function bookCard(b: Book): Promise<Blob> {
	await fontsReady();
	const W = 1080, H = 1350;
	const { c, ctx } = canvas(W, H);

	// soft blobs
	ctx.fillStyle = C.yellow;
	ctx.beginPath(); ctx.arc(980, 120, 220, 0, Math.PI * 2); ctx.fill();
	ctx.fillStyle = C.sage;
	ctx.beginPath(); ctx.arc(-20, 1370, 170, 0, Math.PI * 2); ctx.fill();

	ctx.textAlign = 'center';
	ctx.fillStyle = C.muted;
	ctx.font = `800 34px ${BODY}`;
	ctx.fillText(b.status === 'dnf' ? 'JÄI KESKEN' : 'LUETTU', W / 2, 110);

	// A review needs room, so the cover shrinks a bit when there is one.
	const reviewLen = b.review?.length ?? 0;
	const ch = reviewLen > 140 ? 360 : reviewLen ? 480 : 600, cw = ch / 1.5;
	await drawCover(ctx, b, (W - cw) / 2, 150, cw, ch, 24);

	ctx.fillStyle = C.ink;
	ctx.textAlign = 'center';
	ctx.font = `600 64px ${HEAD}`;
	let y = text(ctx, b.title, W / 2, 150 + ch + 100, 900, 72, 2);
	ctx.font = `700 40px ${BODY}`;
	ctx.fillStyle = C.muted;
	ctx.fillText(b.author, W / 2, y + 10);
	y += 70;

	if (b.rating != null) {
		ctx.font = `52px ${BODY}`;
		const sw = ctx.measureText('★★★★★★★★★★').width;
		ctx.textAlign = 'left';
		const total = sw + 20 + 150;
		const sx = (W - total) / 2;
		stars(ctx, b.rating, sx, y + 30, 52);
		ctx.fillStyle = C.ink;
		ctx.font = `800 52px ${BODY}`;
		ctx.fillText(`${fmt(b.rating)}/10`, sx + sw + 20, y + 30);
		ctx.textAlign = 'center';
		y += 80;
	}

	const when = b.started_on && b.finished_on ? `${fmtDate(b.started_on)} – ${fmtDate(b.finished_on)}` : b.finished_on ? fmtDate(b.finished_on) : b.read_year ? String(b.read_year) : '';
	if (when) {
		ctx.font = `700 30px ${BODY}`;
		ctx.fillStyle = C.muted;
		ctx.fillText(when, W / 2, y + 20);
		y += 60;
	}

	// The review gets whatever lines fit above the logo; text() ellipsises the rest.
	if (b.review) {
		const lineH = 48, first = y + 40, bottom = H - 140;
		const lines = Math.floor((bottom - first) / lineH) + 1;
		if (lines > 0) {
			ctx.font = `italic 400 36px ${BODY}`;
			ctx.fillStyle = C.ink;
			text(ctx, `“${b.review.replace(/\s+/g, ' ').trim()}”`, W / 2, first, 860, lineH, Math.min(lines, 6));
		}
	}

	await brand(ctx, W, H - 50);
	return blob(c);
}

export type Recap = {
	year: number;
	totals: { books: number; pages: number; avg_rating: number | null; avg_days: number | null };
	byMonth: number[];
	genres: { genre: string; n: number }[];
	top: Book[];
};

/** 1080×1920 (story) year recap with the top 5 or 10 books. */
export async function recapCard(r: Recap, n: 5 | 10): Promise<Blob> {
	await fontsReady();
	const W = 1080, H = 1920;
	const { c, ctx } = canvas(W, H);

	ctx.fillStyle = C.peach;
	ctx.beginPath(); ctx.arc(960, 90, 260, 0, Math.PI * 2); ctx.fill();
	ctx.fillStyle = C.lavender;
	ctx.beginPath(); ctx.arc(-10, 1930, 190, 0, Math.PI * 2); ctx.fill();

	const mascot = await svgImage('juhla');
	if (mascot) ctx.drawImage(mascot, 790, 60, 230, 230);

	ctx.textAlign = 'left';
	ctx.fillStyle = C.ink;
	ctx.font = `800 34px ${BODY}`;
	ctx.fillText('MINUN LUKUVUOTENI', 70, 130);
	ctx.font = `600 150px ${HEAD}`;
	ctx.fillText(String(r.year), 64, 270);

	// stat tiles
	const tiles: [string, string, string][] = [
		[String(r.totals.books), r.totals.books === 1 ? 'kirja' : 'kirjaa', C.peach],
		[fmt(r.totals.pages, 0), 'sivua', C.yellow],
		[fmt(r.totals.avg_rating), 'keskiarvo', C.sage]
	];
	const tw = (W - 140 - 40) / 3;
	tiles.forEach(([v, l, col], i) => {
		const x = 70 + i * (tw + 20);
		roundRect(ctx, x, 330, tw, 170, 28);
		ctx.fillStyle = col;
		ctx.fill();
		ctx.lineWidth = 4;
		ctx.strokeStyle = C.ink;
		ctx.stroke();
		ctx.fillStyle = C.ink;
		ctx.font = `600 64px ${HEAD}`;
		ctx.fillText(v, x + 28, 420);
		ctx.font = `700 30px ${BODY}`;
		ctx.fillText(l, x + 28, 470);
	});

	// small month bars + favourite genre
	const max = Math.max(1, ...r.byMonth);
	const bx = 70, by = 700, bw = 50, gap = (W - 140 - 12 * bw) / 11;
	r.byMonth.forEach((v, i) => {
		const h = (v / max) * 130;
		const x = bx + i * (bw + gap);
		ctx.fillStyle = v ? C.peach : C.line;
		roundRect(ctx, x, by - Math.max(h, 6), bw, Math.max(h, 6), 10);
		ctx.fill();
		if (v) { ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(); }
		ctx.fillStyle = C.muted;
		ctx.font = `700 22px ${BODY}`;
		ctx.textAlign = 'center';
		ctx.fillText(MONTHS[i].slice(0, 3), x + bw / 2, by + 34);
	});
	ctx.textAlign = 'left';
	const fav = r.genres[0];
	if (fav) {
		ctx.fillStyle = C.ink;
		ctx.font = `700 32px ${BODY}`;
		ctx.fillText(`Lempigenre: ${genre(fav.genre).label} (${fav.n})`, 70, 810);
	}

	// top list
	ctx.font = `600 56px ${HEAD}`;
	ctx.fillStyle = C.ink;
	ctx.fillText(`Top ${n}`, 70, 910);

	const books = r.top.slice(0, n);
	const area = H - 950 - 160;
	if (n === 5) {
		const rowH = area / 5, cw = rowH * 0.62 * 1.1, chh = rowH - 24;
		for (const [i, b] of books.entries()) {
			const y = 950 + i * rowH;
			ctx.fillStyle = C.ink;
			ctx.font = `600 52px ${HEAD}`;
			ctx.fillText(String(i + 1), 70, y + chh / 2 + 18);
			await drawCover(ctx, b, 130, y, cw, chh, 12);
			const tx = 130 + cw + 30, maxW = W - tx - 70;
			ctx.font = `800 38px ${BODY}`;
			ctx.fillStyle = C.ink;
			const ty = text(ctx, b.title, tx, y + 50, maxW, 44, 2);
			ctx.font = `400 30px ${BODY}`;
			ctx.fillStyle = C.muted;
			ctx.fillText(b.author, tx, ty + 4);
			if (b.rating != null) {
				ctx.font = `800 34px ${BODY}`;
				ctx.fillStyle = C.peachDark;
				ctx.fillText(`★ ${fmt(b.rating)}`, tx, ty + 52);
			}
		}
	} else {
		// two columns of five
		const colW = (W - 140 - 30) / 2, rowH = area / 5, cw = 92, chh = 138;
		for (const [i, b] of books.entries()) {
			const x = 70 + Math.floor(i / 5) * (colW + 30), y = 950 + (i % 5) * rowH;
			await drawCover(ctx, b, x, y, cw, chh, 10);
			const tx = x + cw + 20, maxW = colW - cw - 20;
			ctx.fillStyle = C.ink;
			ctx.font = `800 28px ${BODY}`;
			const ty = text(ctx, `${i + 1}. ${b.title}`, tx, y + 34, maxW, 34, 2);
			ctx.font = `400 24px ${BODY}`;
			ctx.fillStyle = C.muted;
			text(ctx, b.author, tx, ty + 2, maxW, 28, 1);
			if (b.rating != null) {
				ctx.font = `800 26px ${BODY}`;
				ctx.fillStyle = C.peachDark;
				ctx.fillText(`★ ${fmt(b.rating)}`, tx, ty + 40);
			}
		}
	}
	if (!books.length) {
		ctx.font = `400 34px ${BODY}`;
		ctx.fillStyle = C.muted;
		ctx.fillText('Ei arvioituja kirjoja vielä.', 70, 1000);
	}

	await brand(ctx, W, H - 70);
	return blob(c);
}

/** Opens the phone's share sheet with the image, or downloads it where sharing files isn't supported. */
export async function shareImage(b: Blob, filename: string, title: string) {
	const file = new File([b], filename, { type: 'image/png' });
	if (navigator.canShare?.({ files: [file] })) {
		try {
			await navigator.share({ files: [file], title });
			return;
		} catch (e) {
			if ((e as Error).name === 'AbortError') return;
		}
	}
	const a = document.createElement('a');
	a.href = URL.createObjectURL(b);
	a.download = filename;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
