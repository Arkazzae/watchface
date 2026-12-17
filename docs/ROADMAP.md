# Roadmap

The goal is a catalog of 50 faces. This page shows what exists, what comes next and why it is built this way.

## Now: 0.1.1

Six faces, Cathode, Orbit, Perimeter, Pulsar, Redline and Shelter, and an app that puts them on the watch.

| Check | Result |
| --- | --- |
| Google's validator for Watch Face Push | all six pass |
| Emulator screenshot against the browser preview, every layout | mean difference below 0.5 of 255 |
| Always-on view | thin lines on black, checked on the emulator |
| Bitmap memory, our own estimate | largest is Shelter with 8.0 MB active and 1.0 MB always-on, limits are 100 and 10 |
| Making the token and installing on a Galaxy Watch8 | works, 1.3 to 2 s for the check and 2.5 s to install |

Not checked yet: the always-on view and battery use on a real watch.

Some parts of the designs cannot carry over, because Watch Face Format has no timer, no compass and no list of apps with notifications:

| Face | What changes |
| --- | --- |
| Cathode | no countdown |
| Redline | no countdown, the colored arc stays as decoration |
| Perimeter | one count of unread notifications, without app icons |
| Orbit | the two side arcs show steps and battery |
| Pulsar | the right sub-dial scales temperature from -20 to 40 °C and heart rate up to 180 |
| Shelter | the heart trace moves in three steps and has three speeds, the number is exact |

## Next

1. **More faces.** The catalog should grow to 50.
2. **Website.** Browse the faces, change colors and layouts with a live preview, download the result.
3. **Your own version.** Rework a face in the browser, with your images, hands, digits and text, and send it to your watch. The app already makes the token it needs on the watch itself, so this works without a server.

## The app

It uses Watch Face Push. An app can keep one such face installed at a time, so a new face replaces the last one. An app may make its own face the active one only once. After that, a new face appears right away if the old one was on. Otherwise the person picks it by hand.

## The catalog

The catalog is this repository: face sources on the main branch, packages on the `catalog` branch. The watch app and the website only read from it, so there is no server and there are no accounts. It holds the project's own faces. Versions people make for themselves stay with them.

Small changes should not need a new package at all. Watch Face Format 4 lets a face offer colors, layouts and the wearer's own photo in the watch's editor, and faces here should use that where it suits the design.

## How it is built

- **Watch Face Format 4**, so Wear OS 6 and newer. Faces drawn by app code do not run there.
- **One document, two outputs.** A face is a JSON document plus artwork. The browser preview and the watch package come from the same document and the same images.
- **Artwork is drawn ahead of time.** Canvas drawings become cropped PNG files. Text that changes uses bundled, openly licensed fonts.
- **The core runs anywhere.** It uses neither the DOM nor Node, so the command line, the website and the editor can share it.
- **Everything lives on GitHub,** including the website, on Pages.
