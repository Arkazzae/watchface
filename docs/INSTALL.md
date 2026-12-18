# Put watchface on your watch

You need a computer for the first installation. After that you choose and change faces on the watch itself.

Before you start, check that you have:

- a watch with Wear OS 6 or newer,
- a computer with Windows, macOS or Linux,
- the watch and the computer on the same Wi-Fi.

## 1. Get two files

1. Download **watchface.apk** from the [latest release](https://github.com/Arkazzae/watchface/releases/latest).
2. Download [SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) for your computer. This is Google's own tool for connecting to Android devices.
3. Unzip Platform-Tools and move `watchface.apk` into the `platform-tools` folder.

## 2. Open the watch for installing

1. On a Galaxy Watch, open **Settings > About watch > Software information** and tap **Software version** again and again until the watch says that developer mode is on. On a Pixel Watch, do the same with **Settings > System > About > Versions > Build number**.
2. Open **Settings > Developer options** and turn on **ADB debugging**.
3. In the same place, turn on **Wireless debugging** and allow it on your Wi-Fi network.

## 3. Pair the watch with the computer

On the watch, open **Wireless debugging > Pair new device**. It shows a code, an address and a port. Leave that screen open.

On the computer, open a terminal in the `platform-tools` folder. On Windows, right-click inside the folder and choose **Open in Terminal**. On a Mac, right-click the folder and choose **New Terminal at Folder**.

Type the command for your computer, with the address and port from your watch, and then the code when it asks:

| Windows | macOS and Linux |
| --- | --- |
| `.\adb pair 192.168.1.20:37123` | `./adb pair 192.168.1.20:37123` |

You pair only once per computer.

## 4. Connect and install

Go back one screen on the watch, to **Wireless debugging**. The address is the same, but **the port is a different one**. Use the new port here:

| Windows | macOS and Linux |
| --- | --- |
| `.\adb connect 192.168.1.20:41555` | `./adb connect 192.168.1.20:41555` |
| `.\adb install -r watchface.apk` | `./adb install -r watchface.apk` |

When the computer says `Success`, the app is in the watch's app menu under the name **watchface**.

## 5. Close the watch again

Turn off **Wireless debugging** and **ADB debugging** in **Settings > Developer options**. The app and your face work without them.

## If something goes wrong

- **The computer cannot connect.** Put the watch on its charger and keep its screen on, because the watch turns Wi-Fi off to save power. Then look at the port again: it changes every time you turn on Wireless debugging.
- **The computer says `unauthorized`.** Look at the watch and allow the connection.
- **On a Mac, adb is blocked.** Open **System Settings > Privacy & Security** and allow it there.

## Good to know

- **A new version of the app** goes on the same way, with the same commands. You do not have to pair again.
- **Changing colors.** On Prąd, Azymut and Grań, tap the colored ring on the right. When the color you want appears, tap **Put on**. The app remembers your choice for each face.
- **One face without the app.** Choose a face and color on the [website](https://arkazzae.github.io/watchface/) and download its APK. The [catalog branch](https://github.com/Arkazzae/watchface/tree/catalog) also lists the files by face. Install the APK with the same commands, then touch and hold the face on your watch and swipe to the new one. If you later put that same face on with the app, the app takes it over, and it goes away when you choose another face there.
- **Removing the app** also removes the face it put on.
