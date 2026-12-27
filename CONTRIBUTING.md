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
- `apps/web`: the website, see [Website](#website).
- `scripts/wff-schema.ts`: regenerates the schema table from `third_party/wff-xsd`.
- `brand`: logo, icon and social preview. `docs/images`: pictures used in the README.

TypeScript runs directly in Node 26, so there is no build step. Use only erasable syntax (no enums,
namespaces or parameter properties) and import local files with the `.ts` extension.

## Adding a face

The [project license](LICENSE) covers everything you add here, so only submit material you have the
right to share under it. Name any third-party material and keep its license next to it.

Each face package carries the license as `res/raw/face_license.txt`, and the release workflow checks
it. If you build a face of your own outside this project, put your terms in `faces/<id>/LICENSE` and
they are packed instead.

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

### Optional readings

On a black dial, place up to eight `complications` over active readings. Each entry needs
a stable numeric `slotId`, a localized `name`, a `box` of `[x, y, width, height]` and a text
`color`. See `faces/peleton/face.json`. The built-in reading is visible in previews and on
the watch until the wearer selects a short text provider. Its text replaces the entire
rectangle, including any units and icons. Leave room for the longest value in each language.
Slots at least 80 pixels tall also show the provider's title. Keep slots clear of tap targets.
The always-on view omits provider data.

### Colors and motion

Give each color its own face ID, version, localized name and preview. Use a shared
`variant.family` and distinct `variant.order` numbers starting at zero. The first available
color represents the family. Set `variant.color` to the translated color name and
`variant.swatch` to a six-digit RGB hex value. Use the same color after the middle dot in
the face name, as in `Grań · Midnight`. The app and site group the packages after filtering
the catalog, so they can handle a family with only some of its colors published.

A looping WebP starts with a stationary full-size poster in `active[0]`. The optional
`animation` entry names that artwork and a looping WebP in the same folder as `face.json`.
The builder checks the square canvas size and frame count against the file. The estimate
counts the poster once and reserves four bytes per pixel for every animation frame. Keep
time, date and sensor data in the layers above the poster. Always-on artwork is separate.

The shared painters in `faces/shared` use a 480-unit canvas. For Prąd, sample `liquid` at
`i / 15` seconds for 180 frames at 352 px with WebP quality 0.965. For Grań, sample
`landscape` at `26.8 * i / 240` for 240 frames at 304 px, clipped to a circle on black,
with quality 0.94. Play Grań at 12 fps for a 20-second loop. Both start at frame zero.
For Koi, draw `swim` at frame indices 0 through 239 on a 960 px canvas with a
2× transform, clipped to a circle on black. Downsample to 288 px with high-quality
smoothing and encode WebP at quality 0.94 and 12 fps. Keep the tap ripples separate.
Use full replacement frames and round the cumulative playback time to milliseconds
before subtracting successive timestamps to obtain frame durations.

### Characters and short animations

For a character like Buddy, define an art entry with `frames` and a `draw(frame)` function.
Frames run from zero to `frames - 1`. The builder crops them to one rectangle and stores
identical frames once. Set `pixel: true` to draw pixel art at the native resolution.

A `when` layer uses the first matching case, then falls back to `else`. For example, a
character can celebrate when the wearer reaches their step goal.

```json
{
  "type": "when",
  "cases": [{
    "if": "[STEP_GOAL] > 0 && [STEP_COUNT] >= [STEP_GOAL]",
    "layers": [{ "type": "sequence", "art": "cheer", "fps": 12 }]
  }],
  "else": [{ "type": "image", "art": "rest" }]
}
```

By default, a sequence plays once on waking and holds the last frame. Set `play` to
`"tap"` for a reaction when the wearer touches the character. Use `["visible", "tap"]`
for both triggers. The crop sets the touch area. Only the topmost sequence at the touch
point receives the tap. Keep actions in one sequence when they share the same area.

`delay` and `pause` use seconds. Use `loops` for a fixed number of plays or set it to
`"forever"` to repeat with an optional pause. Set `still` to the thumbnail frame index.
`before` and `after` can show the thumbnail (`still`), use the first frame (`first`) or
hide the layer (`hide`). The default `after` is `last`. Other end states replace the last
frame. Each sequence decodes its own images, even if another sequence shares the files.

In the always-on view, use a still image. An image can also select a frame with an
expression like `"frame": "[MINUTE] % 2"`. For an active preview, pass `moment: { visible, tap }`
to `compose` with elapsed seconds since waking and, optionally, since a tap. Without a
moment it shows the resting pose. Find the first few seconds in `dist/<id>/preview/play_*.png`.

## Signing key

Faces are signed with `.keys/faces.p12`, whose password is in `.keys/password`. The folder is
ignored by git. Keep a backup: an installed face can only be updated with the key that signed it.
The build never creates a key. To create one for a new setup:

```sh
mkdir -m 700 .keys
openssl rand -hex 24 > .keys/password && chmod 600 .keys/password
keytool -genkeypair -keystore .keys/faces.p12 -storetype PKCS12 -storepass:file .keys/password \
  -alias faces -keyalg RSA -keysize 3072 -validity 10950 -dname "CN=Watch Faces"
```

The watch app has its own key, `.keys/app.p12` with the password in `.keys/app-password`. Only
releases use it; local builds of faces do not need it. There are two keys because Google asks that
faces sent with Watch Face Push are signed with a different key than the app that sends them, and
because a copy of the app's key may go to Google Play one day, while the faces' key stays here.
Back it up as well: Android updates an installed app only from a package signed with the same key.

```sh
openssl rand -hex 24 > .keys/app-password && chmod 600 .keys/app-password
keytool -genkeypair -keystore .keys/app.p12 -storetype PKCS12 -storepass:file .keys/app-password \
  -alias app -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=watchface"
keytool -list -v -keystore .keys/app.p12 -storetype PKCS12 -storepass:file .keys/app-password \
  | sed -n 's/^[[:space:]]*SHA256: //p' | tr -d ':' | tr 'A-F' 'a-f'
```

The last command prints the certificate's SHA-256 digest. It goes into `signingCertSha256.app` in
`config.json`; `signingCertSha256.faces` holds the digest of the faces' key.

The app ID is set only in `config.json`. Each face becomes the package
`<appId>.watchfacepush.<face>`. Use your own app ID if you publish your own builds.

## Releases

Pushing a tag such as `v0.1` runs `.github/workflows/release.yml`. The `build` job builds every
face on Linux with a throwaway key, checks the Gradle wrapper against Gradle's published checksum,
builds the unsigned watch app in `apps/watch`, and uploads the APKs and previews. The `sign` job
runs no project code. It signs the faces with the faces' key and the app with the app's key, and
checks that each file is signed only by its own certificate in `signingCertSha256` in
`config.json`. It stops if the `app` digest is empty or the same as `faces`. It also checks that the
app's package is `appId` and its versionName is the tag without `v`, and writes `catalog.json`,
which lists every face with the size and SHA-256 of its signed APK.

The faces do not go into the release. They live on the `catalog` branch, which has its own history
and which the app reads through raw.githubusercontent.com:

- `catalog.json`, whose paths are relative to it (an optional `base`, an https address ending in
  `/`, would move the files elsewhere without an app update)
- `<id>/<Name>-<version>.apk` per face, with `<Name>-<version>.png` (the preview inside the APK)
  and `<Name>-<version>-always-on.png`

The `sign` job commits the new tree on top of the live `catalog` branch and pushes it to
`catalog-<tag>`. A face version that is already live keeps its live files, so the size and hash a
watch has saved stay true; a new build of it with other bytes only gives a warning. Files that the
live catalog names stay for one more release, for watches that still hold it; older ones go. Then
the job creates a draft release with only `watchface.apk`.

Publish the draft by hand. That runs `.github/workflows/catalog.yml`, which fast-forwards `catalog`
to `catalog-<tag>` and deletes `catalog-<tag>`, so new faces go live with the release. If another
release was published in between, it stops: run `release.yml` again for the tag. Running
`release.yml` from the Actions tab only builds.

The release notes come from `CHANGELOG.md`. Every change that someone wearing a face can notice
gets a line under `## Unreleased`. To release, rename that heading to the version and date, such as
`## 0.1 - 2026-12-17`, and tag `v0.1`. The workflow fails if that section is missing or empty.

Both keys live in the `release` environment, which should allow only `v*` tags. Set its secrets
from the local keys:

```sh
base64 < .keys/faces.p12 | gh secret set SIGNING_KEY --env release
gh secret set SIGNING_PASSWORD --env release < .keys/password
base64 < .keys/app.p12 | gh secret set APP_SIGNING_KEY --env release
gh secret set APP_SIGNING_PASSWORD --env release < .keys/app-password
```

## Website

The site lives in `apps/web` and is published on GitHub Pages at
https://arkazzae.github.io/watchface/. The first page shows every face by category, with its colors,
its always-on view and its APK. The pictures are the ones each release stores on the `catalog`
branch, so the build only shrinks them to WebP. Face descriptions come from the lines in
`CHANGELOG.md` that introduced each face, and the guide at `get/` from `docs/INSTALL.md`.

Every published color has live layers baked in headless Chrome from `faces/`, without the Android
SDK. They can be newer than the catalog. Only visible dials run. The gallery and the detail views
use the same `compose()` as the watch previews. The first three available faces from `FEATURED` in
`apps/web/lib/gallery.ts` also appear at the top.

The Upcoming section shows web prototypes defined in `apps/web/lib/upcoming.ts`. Both the browser
and the build draw them with `apps/web/src/analog.ts`. They have no download links and do not count
towards the number of published designs. Once an id appears in the catalog, its preview drops out.

```sh
brew install webp                       # once; on Debian or Ubuntu: apt-get install webp
pnpm face build koi                     # build each face that the site should show
pnpm --filter @watchface/web build      # write apps/web/dist
pnpm --filter @watchface/web preview    # serve it at http://127.0.0.1:4173/watchface/
```

A local build shows the faces whose current version is built in `dist/` and prints how many it left
out. `FACES_DIST` reads them from another folder, and `WEB_OUT` writes the site to another folder.
Finished pictures and baked dials are kept in `apps/web/.bake`.

With `CATALOG_DIR`, a folder with the live `catalog.json` and the pictures it names, the site shows
the published collection with its release pictures, files and sizes alongside any upcoming previews. A broken catalog or a missing
picture stops the build. To get that folder without the APKs:

```sh
git clone --depth 1 --filter=blob:none --no-checkout --single-branch --branch catalog \
  https://github.com/Arkazzae/watchface.git /tmp/catalog
git -C /tmp/catalog sparse-checkout set --no-cone '/catalog.json' '*.png'
git -C /tmp/catalog checkout catalog
CATALOG_DIR=/tmp/catalog pnpm --filter @watchface/web build
```

With `gh` logged in, the guide shows the size of the app from the latest release. Nothing else in
the build reads the network.

An address with a face's id, such as `/watchface/#koi`, opens the details of that face. The older
addresses `faces/<id>/` redirect there.

`.github/workflows/pages.yml` gets the live catalog the same way, builds and deploys the site after
each successful run of the `catalog` workflow, on pushes to `main` that touch the site, faces, renderer, core, fonts,
brand, `docs/INSTALL.md` or `CHANGELOG.md`, and when run by hand.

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
