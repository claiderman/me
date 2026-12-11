# AGENTS.md — Astro i18n Portfolio

Static ES/EN portfolio built with Astro 5 + `astro-i18next`, deployed to GitHub Pages at `https://claiderman.github.io/me`. No backend, database, env vars, or test suite.

## Commands

```bash
npm ci                # lockfile is committed; CI uses Node 20
npm run start         # astro dev on :4321, site under http://localhost:4321/me/es/
npm run lint          # biome check: lint + formatting + import order (fails on format drift)
npm run lint:fix      # biome check --write (safe fixes, formatting, import order)
npm run format        # biome format --write only
npm run typecheck     # astro check
npm run build         # astro check && astro build (typecheck is included)
npm run preview       # serve dist/
```

- Dev is `npm run start`; there is **no** `dev` or `test` script and no test runner. Do not invent one. Verify with `npm run lint && npm run build` (CI also runs `typecheck` separately).
- CI (`.github/workflows/ci.yml`) runs, in order: JSON-parse `public/locales/{es,en}/{common,cv,sections}.json` → `npm run lint` → `npm run typecheck` → `npm run build`. A malformed locale JSON fails before lint.
- `.github/workflows/deploy.yml` deploys on push to `main` (same lint/typecheck/build steps).

## Architecture

- One static page per locale: `src/pages/[locale]/index.astro` with `getStaticPaths` returning `es`/`en`. `src/pages/index.astro` is a standalone HTML redirector to `/me/{locale}/`, not an Astro layout.
- `src/layouts/Layout.astro` owns `<head>`/SEO/JSON-LD, `<ClientRouter />`, the outer `<main>`, and `Footer`. `[locale]/index.astro` composes the sections and renders its own `<main>` inside that slot (yes, nested — don't add another wrapper without checking).
- Base path `/me` is hardcoded beyond `astro.config.mjs`: redirector, canonical/OG URLs, favicon/preload links in `Layout.astro`, language switching, and CV download in `FloatingButtons.astro`. Grep `/me` before changing the deploy path.
- CV/resume content that actually renders comes from `src/data/cv.json` (ES) and `src/data/cv.en.json` (EN), loaded synchronously by `getCVData(locale)` in `src/utils/cv.ts` and typed by `src/types/cv.ts`. Every section calls it.
- `public/locales/*/cv.json` and `src/i18n/locales/*/cv.json` are duplicate copies of CV data; no component reads the `cv` namespace (`t('cv.*')` appears nowhere). Editing them does not change the site.
- CV PDFs: `public/locales/{es,en}/cv.pdf`, served at `/me/locales/{locale}/cv.pdf`. Replacing them needs no code change; keep `src/data/cv*.json` in sync so text matches.

## i18n

- UI strings live in `public/locales/{es,en}/{common,cv,sections}.json`, imported statically by `src/i18n/config.ts`. `loadTranslations(locale)` awaits init and returns a fixed `t`; `t` is passed down as a prop, not re-loaded in every component.
- Fallback locale is `es`. Add every new key to both languages.
- `src/i18n/locales/` mirrors `public/locales/` and is imported only by `src/components/client/I18nClient.astro`, which is exported but never mounted. Treat `public/locales/` as the source of truth.
- Routes include the default locale (`showDefaultLocale: true`), so use `/me/es/` and `/me/en/`; `/me/` is only the redirector.
- Adding a locale means editing several hardcoded lists: `locales`/`localeNames`/`localeFlags` in `src/i18n/config.ts`, `astro-i18next.config.mjs`, `getStaticPaths` in `src/pages/[locale]/index.astro`, `supported` in `src/pages/index.astro`, and the `['es','en']` checks in `FloatingButtons.astro`.

## Client-side quirks

- These are plain `.astro` components. Put browser APIs in a normal `<script>` (or `is:inline` when it must run before paint); `client:load`/`client:*` applies only to framework components and is not used here. Never touch `document`/`window` in frontmatter or template expressions.
- `Layout.astro` mounts `<ClientRouter />` (View Transitions), so `DOMContentLoaded` does not fire on client navigations. Init code must also listen to `astro:page-load` and guard against double init. Existing markers: `main[data-client-init]` (`src/components/client/scripts/client.ts`) and `.floating-buttons[data-fb-init]` (`FloatingButtons.astro`).
- Language switching uses `navigate()` from `astro:transitions/client` and preserves scroll via `sessionStorage['lang-scroll-y']`.
- Theme defaults to `dark`, is stored in `localStorage.theme` (`light`/`dark`), and is applied as `.light`/`.dark` on `<html>`; an inline `<head>` script re-applies it before paint to avoid a flash.
- Accent color is stored in `localStorage.primaryColor` and applied as inline CSS variables (`--primary`, `--border-color`, `--accent`, `--primary-dark`) on `document.documentElement`. Persisted keys: `locale`, `theme`, `primaryColor`.
- Theme tokens are CSS variables in `src/styles/global.css` (`:root` light, `:root.dark`); use them instead of hard-coded colors. Shared component styles are `@import`ed there via `@card/*`, `@accordion/*`, `@modal/*`, `@yearBadge/*`.

## Conventions

- Path aliases are declared twice: `tsconfig.json` `paths` **and** `astro.config.mjs` `vite.resolve.alias`. Update both. Some declared aliases point at non-existent dirs (`@lists`, `@navbar`, `@icons`, `@scripts`); the real dir is `src/components/list` (singular). `@globalStyles/*` maps to a file, not a directory.
- Sections live in `src/components/sections/`, are barrel-exported from `src/components/sections/index.ts`, and are wired into `src/pages/[locale]/index.astro` (nav array + `<section id>` order). Adding a section touches both.
- Biome: double quotes, 2-space indent, organize imports on; unused vars/imports are disabled for `.astro` files. Prefer `npm run lint:fix` over hand-formatting.
- Commits follow conventional prefixes (`feat:`, `fix:`, `chore:`, `docs:`, ...).

## Deeper docs

- `CLAUDE.md` — short duplicate of the core commands/rules.
- `README-ES.md` / `README-EN.md` — site behavior and CV update flow.
- `.github/agents/{instructions,context}/*.md` — longer architecture/i18n notes. Some predate the current setup (they still say `client:load` and "no linter"); trust `package.json`, the configs, and this file over them.
