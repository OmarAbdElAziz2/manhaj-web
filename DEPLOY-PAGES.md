# Deploy to GitHub Pages - منهاج rebuilt UI

Target URL: **https://omarabdelaziz2.github.io/manhaj-web/**

This folder is ready to push as-is. Nothing needs to be built first.

## What is here

| path | what |
|---|---|
| `docs/` | the **built static site**, ready to serve. Already built with `basePath=/manhaj-web` and `NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app`, so it talks to the existing live API. |
| `web-src/` | the frontend source (Next.js 14 App Router, TypeScript, `output: "export"`). 12 routes. |
| `api/` | the hardened API source. Pages does not serve it; it belongs on Vercel. |
| `VERIFICATION.md` | what was changed, what was verified, what was not. |
| `reference/live-styles.css` | the live site's stylesheet the rebuild matched. |

## Steps (5 minutes, no card, free tier)

1. Create a **public** repo `manhaj-web` under `OmarAbdElAziz2`.
2. Push the **contents of this folder** to `main` (`docs/` must land at the repo root, not inside another folder).
3. Repo **Settings -> Pages -> Build and deployment -> Source: Deploy from a branch -> Branch: `main`, Folder: `/docs` -> Save**.
4. Wait for the first Pages build (about a minute), then open
   **https://omarabdelaziz2.github.io/manhaj-web/**.

`.nojekyll` is already inside `docs/` so the `_next` folder is served.

## One thing that will block the API calls until it is done

The hardened API refuses an empty CORS allowlist and reflects only listed origins. On the Vercel
project for the API, set:

```
CORS_ORIGINS=https://omarabdelaziz2.github.io,https://manhaj-eta.vercel.app
```

Until that is set, the new site loads but its API calls are refused. The old live site keeps
working throughout; nothing here touches it.

## Rebuilding later

```
cd web-src
NEXT_PUBLIC_BASE_PATH=/manhaj-web NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app npm ci
NEXT_PUBLIC_BASE_PATH=/manhaj-web NEXT_PUBLIC_API_BASE=https://manhaj-eta.vercel.app npm run build
rm -rf ../docs && cp -r out ../docs && touch ../docs/.nojekyll
```
