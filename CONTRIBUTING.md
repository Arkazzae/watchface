# Contributing

## Setup

Node 26 and pnpm 10, then `pnpm install`. Building a face also needs Chrome, the Android SDK and
a signing key (see README.md). `pnpm check` needs none of them.

## Layout

- `packages/core`: face document types and validation, the expression parser, WFF and manifest
  output, the structural check against `wff-schema.json`, the memory estimate. It must run in a
  browser, in Node and in a worker, so it uses neither DOM nor Node APIs. Its tsconfig has no DOM
  or Node types, and Biome rejects `node:` imports and DOM or Node globals there. Tests may use Node.
- `packages/render`: browser code. Canvas primitives (`paint.ts`), the compositor that draws a face
  from its baked PNGs (`compose.ts`), baking (`bake.ts`) and the page the CLI opens (`page.ts`).
- `packages/cli`: `pnpm face build|install|compare`. Serves the render page through Vite, drives
  headless Chrome, and packages with aapt2, zipalign and apksigner.
- `faces/<id>`: `face.json` and `art.ts`.
- `scripts/wff-schema.ts`: regenerates the schema table from `third_party/wff-xsd`.

TypeScript runs directly in Node 26, so there is no build step. Use only erasable syntax (no enums,
namespaces or parameter properties) and import local files with the `.ts` extension.

## Adding a face

1. Create `faces/<id>/face.json`. The id is lowercase letters, digits and underscores; it becomes
   part of the Android package name, so do not change it later.
2. Create `faces/<id>/art.ts` exporting `art` (one entry per image or hand layer) and `fonts`
   (bitmap fonts for clock digits), drawn with the helpers from `@watchface/render/paint`.
3. Run `pnpm face build <id>` and look at `dist/<id>/preview/`.

Layers are drawn in document order. WFF cannot clip, so cover parts instead: Tubes lays
`meterLip` over the needle. Artwork is drawn at twice the size and scaled down, and each layer is
cropped to its visible pixels.

## Checks

`pnpm check` runs Biome, tsc for every package and Vitest. It must pass on every commit.
`pnpm format` applies formatting.

Baking is deterministic. After changing `core` or `render`, build a face before and after the
change and compare `dist/<id>/src` and `dist/<id>/preview` byte for byte.

## Rules

- English everywhere, except Polish translations in face documents and lettering that is part of
  the artwork.
- Comments only where the reason is not obvious from the code.
- Keep dependencies few.
- Never commit `.keys/`, `dist/` or APKs.

## Commits

Small commits in Conventional Commits style (`feat(core): ...`, `fix(cli): ...`), imperative
subject under 72 characters, a body only when the reason is not obvious.
