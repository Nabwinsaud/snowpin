# Snowpin for Raycast

Christmas on your whole Mac: falling snow, twinkling lights, Santa's sleigh, fireworks and snowmen over every app, including full-screen ones. Everything is set from one menu bar item.

## Install

**Available now from GitHub, and coming to the Raycast Store soon.**

**Raycast Store:** coming soon. The submission is in review ([raycast/extensions#34592](https://github.com/raycast/extensions/pull/34592)). Once it's live, search **Snowpin** in the Raycast Store and click **Install**.

**From GitHub, now:** you need a Mac with [Raycast](https://raycast.com) and [Node.js](https://nodejs.org).

```bash
git clone https://github.com/Nabwinsaud/snowpin.git
cd snowpin/raycast
npm install
npm run dev
```

The extension stays in Raycast after you stop `npm run dev` (Ctrl+C). To update: `git pull`, then `npm run dev` once more. Use `git clone` rather than "Download ZIP" (see the note at the end).

When the Store version is live, remove the GitHub copy first (in Raycast: search Snowpin, ⌘K → **Uninstall Extension**), so you don't get two menu bar items.

## Use it

Run **Snowpin** once in Raycast. A ❄ countdown appears in your menu bar. Click it to set everything:

- **Snowpin is on/off**: one click for all effects. Off really stops it: nothing keeps running
- **Quick switches**: falling snow, Christmas lights (top) and the snow pile (bottom), one click each
- **Snow**: 6 styles (classic, fluffy, crystal star, golden, blizzard, rainbow sparkle), intensity, speed, flake size, snow piling up on the Dock, frosty screen edges
- **Christmas lights** under the menu bar, 10 patterns
- **Santa** flies by on his own (rarely / sometimes / often) or on demand, from a random side on a random path: a gentle wave, a dive, a swoop, a zigzag, a diagonal from the top or a loop-the-loop. **Click the sleigh to drop a gift, then click the gift** for a surprise: fireworks, confetti, golden snow, a blizzard, a snowman, a light party or a joke
- **Snowmen** standing on the Dock, each in a different outfit
- **Make a wish**: funny wishes for AI power users, developers, designers, managers, students, gamers, remote workers or everyone. Shown on screen and copied, ready to send to a friend
- **Fireworks, confetti, surprise**, music-box **carols**, and fireworks at New Year midnight

The effects never get in your way. Clicks pass straight through to your apps, except on Santa and his gifts.

Hotkey-friendly commands: **Toggle Desktop Snow**, **Call Santa**, **Fireworks**. Set hotkeys in Raycast Settings → Extensions → Snowpin.

It uses about 1–2% CPU (Core Animation does the work on the GPU), and it comes back after a restart while Snowpin is on.

## How it works

`overlay/SnowpinOverlay.swift` is a tiny native helper: one transparent, click-through window per display, drawn with Core Animation. The Raycast extension starts it, writes your settings to a JSON file and tells it to reload. The prebuilt universal binary lives in `assets/snowpin-overlay`. Rebuild it with:

```bash
npm run build:overlay   # needs Xcode Command Line Tools
```

If you download the repo as a ZIP instead of cloning it, macOS may block the unsigned helper. Rebuild it with the command above, or run `xattr -dr com.apple.quarantine assets/snowpin-overlay`.
