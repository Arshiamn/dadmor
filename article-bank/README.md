# Article bank (scheduled publishing)

Inert queue of finished articles. Nothing here is built or served until
`scripts/publish-due-articles.mjs` publishes a due entry, run daily at
06:30 UTC (10:00 Tehran) by `.github/workflows/article-bank-publish.yml`,
or manually via workflow_dispatch.

## Add an article

1. Create `article-bank/articles/<slug>/` with:
   - `fa.json` and `en.json`: full page data, same shape as
     `src/data/pages/articles__<slug>__index.json` and its `en__` twin.
   - `card.json`: `{ "fa": {...}, "en": {...} }` article cards for
     `src/data/articlesIndex.ts` (href, cover, alt, category, title,
     excerpt, date, read). The date is rewritten to the publish date.
   - `covers/*.b64`: cover files base64-encoded, named exactly as they
     will land in `assets-b64/public/covers/`.
2. Append to `queue.json`: `{ "slug": "<slug>", "publishDate": "YYYY-MM-DD", "status": "queued" }`.

On the publish date the script copies the page JSON into
`src/data/pages/`, the covers into `assets-b64/public/covers/`, registers
both pages in `src/data/site.json`, puts both cards at the top of
`src/data/articlesIndex.ts`, sets the JSON-LD dates to the publish date,
and marks the queue entry `published`. The workflow then builds
(`npm run build:all`), commits to `main`, and deploys `dist/` to
Cloudflare Pages when the `CLOUDFLARE_API_TOKEN` and
`CLOUDFLARE_ACCOUNT_ID` Actions secrets exist.

Dry run locally: `node scripts/publish-due-articles.mjs --dry-run --date YYYY-MM-DD`
