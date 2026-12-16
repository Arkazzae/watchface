# Roadmap

The goal is a catalog of 50 faces. This page shows what exists, what comes next and why it is built this way.

## Now: Tubes

Tubes builds into a signed package and runs on a Wear OS 6 emulator.

| Check on the emulator | Result |
| --- | --- |
| Installs over ADB, shows up in the face picker, can be set active | yes |
| Watch screenshot against the browser preview, inside the dial | mean difference 0.02 of 255, largest 2 |
| Always-on display | works, about 2.5% of pixels lit |
| All three bottom panels | reachable in the watch's own editor |
| 12-hour time, 438×438 screen, no heart rate reading | work |
| Bitmap memory, our own estimate | 2.2 MB active and 0.9 MB always-on, limits are 100 and 10 |

Not checked yet: a physical watch, and Google's own validator.

## Next

1. **A real watch.** Tubes on a Galaxy Watch8, to judge color, legibility and the always-on view on the wrist. It comes before the other faces because it may change how artwork is prepared.
2. **First release.** A signed download and an install guide for a computer.
3. **The other six faces:** Orbit, Pulsar, Cathode, Redline, Perimeter and Survey. Each has to pass the same checks as Tubes.

Some parts of the designs cannot carry over, because Watch Face Format has no timer, no compass and no list of apps with notifications:

| Face | What changes |
| --- | --- |
| Cathode | no countdown |
| Redline | no countdown, the colored arc stays as decoration |
| Perimeter | one count of unread notifications, without app icons |
| Survey | the arcs show battery and steps, without a compass heading |

## Later

1. **Watch app.** Browse the catalog on the watch and put a face on with one tap, without a computer. It uses Watch Face Push, which needs a token from Google's validator for every face. On Wear OS 6 an app can keep one such face installed at a time, so a new face replaces the last one.
2. **Website.** Browse the faces, change colors and layouts with a live preview, download the result.
3. **Your own version.** Rework a face in the browser, with your images, hands, digits and text, and put it on your watch. Over ADB this needs nothing more. Through the watch app it needs a token made on the device; Google ships the validator as an Android library, and whether it runs on a watch still has to be tested.

## The catalog

The catalog is this repository: face sources here, packages under Releases. The watch app and the website only read from it, so there is no server and there are no accounts. It holds the project's own faces. Versions people make for themselves stay with them.

Small changes should not need a new package at all. Watch Face Format 4 lets a face offer colors, layouts and the wearer's own photo in the watch's editor, and faces here should use that where it suits the design.

## How it is built

- **Watch Face Format 4**, so Wear OS 6 and newer. Faces drawn by app code do not run there.
- **One document, two outputs.** A face is a JSON document plus artwork. The browser preview and the watch package come from the same document and the same images.
- **Artwork is drawn ahead of time.** Canvas drawings become cropped PNG files. Text that changes uses bundled, openly licensed fonts.
- **The core runs anywhere.** It uses neither the DOM nor Node, so the command line, the website and the editor can share it.
- **Everything lives on GitHub,** including the website, on Pages.
