# Lukumato 🐛📚

A cosy little app for keeping track of the books you've read and the ones you want to read.
The UI is in Finnish (*lukumato* = bookworm).

- **Reading list** (to be read), grouped by series so the next book in a series is easy to spot
- **Read books** with filters (author, genre, rating, year, series, text search) and sorting, all kept in the URL
- **Ratings 0–10** in half steps, plus a free-form review
- **Dates or just a year:** add old books when you only remember roughly when you read them
- **Stats:** books, pages, average rating, days per book, books per month and year, genres, top authors, a yearly goal
- **Book search** from [Finna](https://finna.fi) (Finnish libraries) and [Open Library](https://openlibrary.org) to fill in author, pages, series and cover
- Hand-drawn pastel illustrations, and it can be added to the iPhone home screen as an app

## Stack

- [SvelteKit 3](https://svelte.dev/docs/kit) on **Cloudflare Workers** (static assets + server routes)
- **Cloudflare D1** (SQLite) database, schema in [`migrations/`](migrations)
- **Cloudflare Access** for sign-in: one-time email code or Google login, so the app itself stores no passwords.
  Every request's Access JWT is verified ([`src/lib/server/auth.ts`](src/lib/server/auth.ts)) and every query is scoped to the signed-in email, so each person gets their own library.
- Plain CSS, no UI or chart libraries

## Develop

```sh
npm install
npm run db:migrate:local   # create the local D1 database
npm run dev                # http://localhost:5173, signed in as dev@localhost
npm test                   # input validation checks
npm run check              # type check
```

## Deploy your own

1. `npx cf auth login`
2. `npx wrangler d1 create lukumato` and put the database id in [`cloudflare.config.ts`](cloudflare.config.ts) and in the `db:migrate` scripts in `package.json`.
3. `npm run deploy` (applies migrations, builds and deploys the Worker).
4. In the Cloudflare dashboard, open the Worker → **Settings → Domains & Routes** and turn on **Cloudflare Access** for the `workers.dev` domain. Then go to **Zero Trust → Access → Applications**, open the policy and allow the email addresses that should get in.
5. Copy the team domain (`https://<team>.cloudflareaccess.com`) and the application's **AUD tag**, and save them as Worker secrets:
   ```sh
   npx wrangler secret put ACCESS_TEAM_DOMAIN --name lukumato
   npx wrangler secret put ACCESS_AUD --name lukumato
   ```
   Until both are set, the app answers 503 instead of letting anyone in.
6. Optional: connect the GitHub repo under the Worker's **Settings → Build** so that every push to `main` deploys (deploy command `npm run deploy`).

## License

MIT
