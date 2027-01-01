# Cloudflare Pages deploy (dadmor.com)

Production runs on the Cloudflare Pages project `dadmor-test`
(dadmor.com + www.dadmor.com), direct upload, production branch `main`.
The contact form writes to D1 database `dadmor-db` (binding `DB`) from
`public/_worker.js`, which also serves `/api/health` and the `/admin`
inbox. `public/_redirects` and `public/_headers` ship with every build.

## Automatic deploy

`.github/workflows/cloudflare-pages.yml` (to be added: the Muse GitHub App
lacks the Workflows permission, so this one file must be committed by the
repo owner, content prepared by Jackie) runs on pushes to `main` only
(plus manual dispatch from `main`). It builds with Node 24
(`npm ci`, `npm run build:all`) and deploys `dist/` with
`scripts/deploy-cloudflare-pages.py`. Pull requests and the `updates`
branch never build or deploy.

69 cover/img files exist only in the Pages deployment, not in git. Their
asset hashes live in `scripts/preserved-assets.json` and are merged into
every deploy manifest, so those URLs keep working. If Cloudflare ever
drops those hashes from its asset store, the deploy fails loudly and
lists the files to re-upload instead of silently losing them.

## One-time secret setup (required before the first workflow run)

The workflow needs two GitHub Actions repository secrets
(GitHub repo Settings, Secrets and variables, Actions):

1. `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account id
   `f284f8d1d214a2641f59795214b3a0b3`.
2. `CLOUDFLARE_API_TOKEN`: a narrow Cloudflare API token with only
   Account, Cloudflare Pages, Edit permission, scoped to that one
   account. Create it in the Cloudflare dashboard under My Profile,
   API Tokens, Create Token, Custom token. Do not reuse a broad token.

Until both secrets exist, the workflow fails at the deploy step with a
clear message and the live site is untouched.

## Admin inbox login

`/admin` returns 503 until login secrets are set on the Pages project
(Cloudflare dashboard, Workers and Pages, dadmor-test, Settings,
Variables and Secrets, Production). Add as secrets:

- `DM_ADMIN_USER`: chosen admin username.
- `DM_ADMIN_PASSWORD`: chosen admin password.
- `DM_ADMIN_SESSION_SECRET`: optional long random string; when absent
  the password signs sessions, so changing the password logs everyone out.
- `ADMIN_API_SECRET`: optional, enables `GET /admin/api/submissions`
  with header `x-admin-secret`.

Secrets apply to new deployments, so redeploy after adding them
(push to main or run the workflow manually from main).
