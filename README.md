# manhaj-web - منهاج frontend (Next.js 14, static export)

Frontend for منهاج, the multi-tenant Egyptian EdTech platform. Rebuilt as a real Next.js 14
App Router source project; the original frontend existed only as compiled output.

- **Live site (this repo, GitHub Pages):** https://omarabdelaziz2.github.io/manhaj-web/
- **API it talks to:** https://manhaj-eta.vercel.app (separate project, repo `manhaj-api`)

## Layout

- `docs/` - the built static site that GitHub Pages serves (basePath `/manhaj-web`, `.nojekyll` included).
- `web-src/` - the source: `app/` (12 routes), `components/`, `lib/`, configs.

## Routes

`/` landing, `/auth`, `/dashboard`, `/dashboard/courses`, `/dashboard/course`,
`/dashboard/exams`, `/dashboard/exam`, `/dashboard/students`, `/dashboard/students/detail`,
`/course`, `/learn`, plus a 404.

## Build

```bash
cd web-src
npm ci
NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app NEXT_PUBLIC_BASE_PATH=/manhaj-web npx next build
rm -rf ../docs && cp -r out ../docs && touch ../docs/.nojekyll
```

Both env values are build-time: rebuild whenever either changes.

## CORS requirement

The API only answers allowlisted origins. For this site to make API calls, `CORS_ORIGINS` on the
Vercel API project must include `https://omarabdelaziz2.github.io`. Without it the pages render
but every API call is refused by CORS.

## Pages

Settings - Pages - Deploy from a branch - `main` / `/docs`.
