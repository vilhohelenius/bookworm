// Run: npm test  (plain node, no framework)
import assert from 'node:assert/strict';
import { parseBook } from './validate.ts';

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

// Valid read book: read_year comes from the finish date, comma decimals accepted.
let r = parseBook(form({ title: ' Hobitti ', author: 'Tolkien', status: 'read', finished_on: '2025-03-02', rating: '8,5' }));
assert.ok('book' in r);
assert.equal(r.book.title, 'Hobitti');
assert.equal(r.book.read_year, 2025);
assert.equal(r.book.rating, 8.5);

// Year only, for old books.
r = parseBook(form({ title: 'A', author: 'B', status: 'read', read_year: '2012' }));
assert.ok('book' in r && r.book.read_year === 2012 && r.book.finished_on === null);

// Rejections.
const errs = (o: Record<string, string>) => {
	const x = parseBook(form({ title: 'A', author: 'B', ...o }));
	return 'errors' in x ? Object.keys(x.errors) : [];
};
assert.deepEqual(errs({ title: '' }), ['title']);
assert.deepEqual(errs({ rating: '10.5' }), ['rating']);
assert.deepEqual(errs({ rating: '7.3' }), ['rating']);
assert.deepEqual(errs({ status: 'hacked' }), ['status']);
assert.deepEqual(errs({ genre: 'nope' }), ['genre']);
assert.deepEqual(errs({ cover_url: 'javascript:alert(1)' }), ['cover_url']);
assert.deepEqual(errs({ started_on: '2025-02-01', finished_on: '2025-01-01' }), ['finished_on']);
assert.deepEqual(errs({ finished_on: '1.1.2025' }), ['finished_on']);

console.log('validate: ok');

// Finnish time, whatever the machine's zone: 23:40 UTC on 31 Dec is already 01:40 on 1 Jan in Helsinki.
import { greeting, now } from '#lib/app.ts';
assert.deepEqual(now(new Date('2026-12-31T23:40:00Z')), { year: 2027, month: 1, hour: 1, date: '2027-01-01' });
const g = (h: number, d = '2027-01-01') => greeting(h, d);
assert.ok(['Vielä yksi luku?', 'Yökyöpeli lukee!', 'Sivuja kuunvalossa?'].includes(g(1)));
assert.ok(['Vielä yksi luku?', 'Yökyöpeli lukee!', 'Sivuja kuunvalossa?'].includes(g(23)));
assert.ok(g(7).length && g(12).length && g(19).length);
assert.equal(g(12), g(12)); // same day, same greeting
assert.equal(new Set(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => g(12, d))).size, 3); // varies by day
console.log('time: ok');
