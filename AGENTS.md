# AGENTS.md — Agent Guidelines & Project Architecture

## 1. Project Overview & Identity
- **Owner**: Jose Raphael Dichoso (Computer Engineering student, Networks major)
- **Purpose**: Modern developer portfolio showcasing software, hardware/electronics, and leadership background.
- **Current State**: Two versions exist. `main` is production and runs Next.js. This branch, `blood`, is a finished Blood rewrite kept in parallel, with no switch scheduled. The steps for switching are in `docs/TBD.md`.

## 2. Agent Operating Principles
- **Inform, Don't Block**: If a user request conflicts with stack choices, conventions, or architectural decisions in this document, briefly note the discrepancy and any relevant trade-offs, then follow the user's lead. The user's directive always overrides this document.
- **Verification First**: Before claiming work is done, verify behavior with the relevant build or focused runtime check.
- **Keep It Lean**: Prefer minimal, focused solutions over speculative abstractions or unnecessary dependencies.

## 3. Tech Stack & Environment
- **Site generator**: Blood 0.0.26 with `blood-web` and Tailwind CSS 4.3.5; Blood generates the pages, markup, styles and runtime output.
- **Interactive behavior**: WASM islands for the mobile menu and contact form. Hand-written browser JavaScript is allowed only for behavior Blood cannot provide, in `site/site.js` and the inline head script.
- **Typography**: Self-hosted DotGothic16 and Space Mono.
- **Analytics**: Vercel Analytics and Speed Insights scripts.
- **Contribution data**: Fetched at build time, with committed `data/contributions.json` as the fallback. No database is used by the Blood site.
- **Tools**: clang, wasm-ld, curl, git and jq; Bun only for the local preview server; ImageMagick only to regenerate images.

## 4. Directory Layout & Key Locations
- `site/`: Blood page, shell, head, styles, browser script, portfolio data and site tests.
- `islands/`: Blood WASM UI islands and their tests.
- `data/contributions.json`: committed fallback snapshot for GitHub contribution data.
- `media/originals/`: source images; generated optimized images are in `public/img/`.
- `scripts/`: pinned tool setup, build, image conversion and Vercel output packaging.
- `public/`: deployed static assets, fonts, images, profile image and resume.
- `.blood-web/`: pinned upstream web library; never patch it.
- `.tools/`: locally installed pinned Blood and Tailwind executables.

## 5. Common Commands
- `bash scripts/setup.sh` — install pinned local tools and fetch the pinned `blood-web` source.
- `bash scripts/build.sh` — check, lint, test and build the site into `dist/`.
- `bun .blood-web/js/serve.mjs dist 4173` — preview `dist/` at `http://localhost:4173`.
- `bash scripts/images.sh` — regenerate optimized public images (requires ImageMagick).
- `bash scripts/vercel-output.sh` — package an existing `dist/` as Vercel Build Output.

## 6. Coding & Architecture Conventions
- Blood generates everything. Implement pages, markup and styling in Blood/CSS rather than hand-authored browser code.
- Keep any necessary hand-written browser JavaScript in `site/site.js` or the inline head script; do not add a bundler or runtime dependency.
- Use semantic colour tokens and the `light:` variant. Do not replace tokenized colors with raw neutral or hex utilities.
- Site content belongs only in `site/data.blood`; keep rendering components separate from portfolio copy/data.
- Put source images in `media/originals/` and generate deployed derivatives through `scripts/images.sh`.
- Blood tests use the `*_tests.blood` naming convention.
- Tool dependencies and versions are pinned in `scripts/setup.sh`; do not patch `.blood-web`.

## 7. Guardrails & Safety
- **Environment Secrets**: `CONTRIBUTIONS_URL` is the only environment variable used by the site build. It may override the contribution API URL; do not commit credentials or secret values.
- **Git Hygiene**: Keep commits focused and atomic with descriptive prefixes (`feat:`, `fix:`, `refactor:`).
- **Production**: Do not treat the `blood` preview as production. Do not merge `blood` into `main`, or change production settings or database resources, unless the user asks for the switch. Fixes for the live site are made in the Next.js code on `main`; content changes there must be repeated in `site/data.blood` to keep the two in step.

## Blood implementation notes
- Interpolated strings used for `id:` or `class:` can fail with `view_escapes`; bind them to a local variable first.
- Elements with no visible children still need a body, and text should be emitted with `v.text`.
- Dialog centring needs the `.modal` style because Tailwind reset removes native centring; keep dialogs outside wrappers applying `space-y-*`.
- Keep the marquee markup contract in sync with `site/site.js`; reduced-motion overrides need matching specificity.
