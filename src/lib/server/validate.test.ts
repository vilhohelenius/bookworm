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
