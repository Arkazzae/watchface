# watchface

Free watch faces for Wear OS, built from one face document into both a browser preview
and a Watch Face Format 4 package. See [docs/PLAN.md](docs/PLAN.md) for the plan and
[CONTRIBUTING.md](CONTRIBUTING.md) for how the code is organised.

## Requirements

- Node 26 and pnpm 10 (versions are pinned in `.node-version` and `package.json`)
- Google Chrome, for baking artwork (set `CHROME` if it is not in the usual place)
- Android SDK with build-tools 36.0.0 and platform android-36 (`ANDROID_HOME`, or the default SDK folder)
- adb, for `install` and `compare`
- A signing key in `.keys/` (see below)

`pnpm check` needs none of the Chrome, Android or key requirements.

## Commands

```sh
pnpm install
pnpm check                          # lint, types and tests
pnpm face build tubes               # bake, generate WFF, check, package a signed APK in dist/tubes/
pnpm face install tubes [--serial X]
pnpm face compare tubes [--serial X] [--option layout=date] [--ambient]
pnpm schema                         # regenerate the schema table from third_party/wff-xsd
pnpm format                         # apply Biome formatting and safe fixes
```

`build` writes the Android project to `dist/<face>/src`, preview screenshots to
`dist/<face>/preview` and the APK to `dist/<face>/<face>-<version>.apk`.

`compare` takes a screenshot over adb, composes the preview for the watch's time, 12/24-hour
setting and locale, and reports the mean and maximum difference. Pixels that change while the
screenshot is taken, such as a hand that ticks, are left out. It needs a build first, and the
option the watch shows if it is not the default.

## Layout

```
packages/core     face document types and validation, expressions, WFF output, schema and memory checks
packages/render   canvas primitives, preview compositor, artwork baking (browser)
packages/cli      build, install and compare commands (Chrome via Vite, aapt2, apksigner, adb)
faces/<id>        face.json and art.ts
fonts             bundled fonts with their licenses
third_party       Google's WFF schemas
```

The app ID, `io.github.arkazzae.watchface`, is set only in `config.json`. Each face becomes the
package `<appId>.watchfacepush.<face>`.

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

## License

- Code: Apache-2.0, see [LICENSE](LICENSE).
- Face artwork and face documents (`faces/`): CC BY-SA 4.0, see [faces/LICENSE](faces/LICENSE).
  Artwork is shared on the same terms when modified, which code licenses do not cover well.
- Fonts: SIL Open Font License 1.1, see the `*-OFL.txt` files in `fonts/`.
- WFF schemas in `third_party/wff-xsd`: Apache-2.0, see the license file there.

Copyright watchface contributors.
