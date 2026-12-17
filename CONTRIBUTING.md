# Contributing

Plans and the reasons behind the design are in the [roadmap](docs/ROADMAP.md).

## Setup

- Node 26 and pnpm 10 (versions are pinned in `.node-version` and `package.json`)
- Google Chrome, for baking artwork (set `CHROME` if it is not in the usual place)
- Android SDK with build-tools 36.0.0 and platform android-36 (`ANDROID_HOME`, or the default SDK folder)
- adb, for `install` and `compare`
- A signing key in `.keys/`, see [Signing key](#signing-key)

`pnpm check` needs only Node and pnpm.

## Commands

```sh
pnpm install
pnpm check                          # lint, types and tests
pnpm face build redline             # bake, generate WFF, check, package a signed APK in dist/redline/
pnpm face install redline [--serial X]
pnpm face compare redline [--serial X] [--option layout=body] [--set STEP_COUNT=0] [--ambient]
pnpm schema                         # regenerate the schema table from third_party/wff-xsd
pnpm format                         # apply Biome formatting and safe fixes
```

`build` writes the Android project to `dist/<face>/src`, preview screenshots to
`dist/<face>/preview` and the APK to `dist/<face>/<face>-<version>.apk`.

`compare` takes a screenshot over adb, composes the preview for the watch's time, 12/24-hour
setting and locale, and reports the mean and maximum difference. Pixels that change while the
screenshot is taken, such as a hand that ticks, are left out. It needs a build first, the face on
the screen, and the option the watch shows if it is not the default. The outermost pixels always
differ a little, because the watch clips the face to a circle.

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
- `brand`: logo, icon and social preview. `docs/images`: pictures used in the README.

TypeScript runs directly in Node 26, so there is no build step. Use only erasable syntax (no enums,
namespaces or parameter properties) and import local files with the `.ts` extension.

## Adding a face

1. Create `faces/<id>/face.json`. The id is lowercase letters, digits and underscores; it becomes
   part of the Android package name, so do not change it later. `category` is one of `gaming`,
   `sci-fi`, `fantasy`, `useful`, `sport` or `classic`; the watch app and the release group faces
   by it. It is not written into the watch package.
2. Create `faces/<id>/art.ts` exporting `art` (one entry per image or hand layer) and `fonts`
   (bitmap fonts for clock digits), drawn with the helpers from `@watchface/render/paint`.
3. Run `pnpm face build <id>` and look at `dist/<id>/preview/`.

Layers are drawn in document order. WFF cannot clip, so cover parts instead: Shelter draws its
step bar as a plain rectangle and lays a picture of the screen over it, with a hole in the shape of
the bar. Artwork is drawn at twice the size and scaled down, and each layer is cropped to its
visible pixels.

## Signing key

APKs are signed with `.keys/faces.p12`, whose password is in `.keys/password`. The folder is
ignored by git. Keep a backup: an installed face can only be updated with the key that signed it.
The build never creates a key. To create one for a new setup:

```sh
mkdir -m 700 .keys
openssl rand -hex 24 > .keys/password && chmod 600 .keys/password
keytool -genkeypair -keystore .keys/faces.p12 -storetype PKCS12 -storepass:file .keys/password \
  -alias faces -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Watch Faces"
```

The app ID is set only in `config.json`. Each face becomes the package
`<appId>.watchfacepush.<face>`. Use your own app ID if you publish your own builds.

## Releases

Pushing a tag such as `v0.1` runs `.github/workflows/release.yml`. The `build` job builds every
face on macOS with a throwaway key, checks the Gradle wrapper against Gradle's published checksum,
builds the unsigned watch app in `apps/watch`, and uploads the APKs and previews. The `sign` job
runs no project code. It signs the faces and the app with the release key and checks that each is
signed only by the certificate in `signingCertSha256` in `config.json`. It also checks that the
app's package is `appId` and its versionName is the tag without `v`, and writes `catalog.json`,
which lists every face with the size and SHA-256 of its signed APK. Then it creates a draft
release with:

- `watchface.apk`, the watch app
- `<Name>.apk` per face, with `<Name>.png` (the preview inside the APK) and `<Name>-always-on.png`
- `catalog.json`, and `SHA256SUMS.txt` for all of the above

Publish the draft by hand. Running the workflow from the Actions tab only builds.

The release notes come from `CHANGELOG.md`. Every change that someone wearing a face can notice
gets a line under `## Unreleased`. To release, rename that heading to the version and date, such as
`## 0.1 - 2026-12-17`, and tag `v0.1`. The workflow fails if that section is missing or empty.

The key lives in the `release` environment, which should allow only `v*` tags. Set its secrets
from the local key:

```sh
base64 < .keys/faces.p12 | gh secret set SIGNING_KEY --env release
gh secret set SIGNING_PASSWORD --env release < .keys/password
```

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
