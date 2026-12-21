# manhaj-web - منهاج frontend (Next.js 14, static export)

Frontend for منهاج, the multi-tenant Egyptian EdTech platform, rebuilt as a real
Next.js 14 App Router source project. The original frontend existed only as compiled output.

- **Live site:** https://omarabdelaziz2.github.io/manhaj-web/
- **API it talks to:** https://manhaj-eta.vercel.app (repo `manhaj-api`)

## Layout

- `docs/` - the built static site GitHub Pages serves (basePath `/manhaj-web`, `.nojekyll` included).
- `web-src/` - the source: `app/`, `components/`, `lib/`, configs.
- `DEPLOY-PAGES.md` - the deploy notes for this bundle.

## Routes (18)

`/`, `/auth`, `/course`, `/learn`, `/parent`, `/teacher`, `/dashboard`, `/dashboard/builder`,
`/dashboard/contests`, `/dashboard/course`, `/dashboard/courses`, `/dashboard/exam`,
`/dashboard/exams`, `/dashboard/money`, `/dashboard/settings`, `/dashboard/students`,
`/dashboard/students/detail`, `/dashboard/themes`.

## Build

```bash
cd web-src
npm ci
NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app NEXT_PUBLIC_BASE_PATH=/manhaj-web npx next build
rm -rf ../docs && cp -r out ../docs && touch ../docs/.nojekyll
```

Both env values are build-time: rebuild whenever either changes.

## CORS requirement

The API only answers allowlisted origins once the hardened build is deployed. `CORS_ORIGINS` on
the Vercel API project must then include `https://omarabdelaziz2.github.io`, or the pages render
but every API call is refused.

## Pages

Settings - Pages - Deploy from a branch - `main` / `/docs`.
