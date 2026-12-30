// Run: npm test
import assert from 'node:assert/strict';
import { mergeHits, type Hit } from './search.ts';

const hit = (o: Partial<Hit>): Hit => ({
	source: 'Finna', title: 'Releasing 10', author: 'Chloe Walsh', pages: null,
	cover_url: null, isbn: null, series: null, series_no: null, isbns: [], ...o
});

// Finna hit first without a cover; Open Library has the real cover under a shared ISBN.
let m = mergeHits([
	hit({ isbn: '9780349439341', isbns: ['9780349439341'], series: 'Boys of Tommen' }),
	hit({ source: 'Open Library', title: 'Releasing 10.', cover_url: 'https://covers.openlibrary.org/b/id/15100966-M.jpg', isbns: ['0349439346', '9780349439341'], pages: 600 })
]);
assert.equal(m.length, 1);
assert.equal(m[0].cover_url, 'https://covers.openlibrary.org/b/id/15100966-M.jpg');
assert.equal(m[0].series, 'Boys of Tommen');
assert.equal(m[0].pages, 600);

// No real cover anywhere: fall back to the ISBN guess.
m = mergeHits([hit({ isbn: '123', isbns: ['123'] })]);
assert.match(m[0].cover_url!, /isbn\/123-M/);

// Different books stay separate.
assert.equal(mergeHits([hit({}), hit({ title: 'Saving 6' })]).length, 2);

// Junk and author-less hits are dropped; popular books rank first.
m = mergeHits([
	hit({ title: 'Harry Potter -kokkauskirja', author: 'Joanna Farrow' }),
	hit({ title: 'Harry Potter : Värityskirja', author: '' }),
	hit({ title: 'Harry Potter', author: 'J. K. Rowling', junk: true }),
	hit({ title: 'Exploring Harry Potter', author: 'Elizabeth Schafer', weight: 1 }),
	hit({ source: 'Open Library', title: "Harry Potter and the Philosopher's Stone", author: 'J. K. Rowling', weight: 16 })
]);
assert.deepEqual(m.map((h) => h.title), ["Harry Potter and the Philosopher's Stone", 'Exploring Harry Potter']);

console.log('search: ok');
