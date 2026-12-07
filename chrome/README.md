# Snowpin – Christmas Snow & Sticky Notes

A free Chrome extension (Manifest V3, plain JavaScript, no build step, works offline, no analytics, no network calls).

- Snow on every site: 6 styles, intensity/size/speed/colour, mouse wind, piles at the bottom, settles on headings and images, frosty edges
- Christmas lights with 10 patterns (click a bulb to change its colour)
- Santa's sleigh: flies a different path each time; click it to drop a gift with a random surprise
- Snowball play mode: stack 3 balls to build a snowman; full snowman wardrobe
- Fireworks, "fog the glass", candy-cane cursor, New Year midnight fireworks
- Sticky notes on any page/site/everywhere, with checklists, colours, reminders (Santa delivers them)
- ❄ Snowpin button on the right edge of every page: opens all the settings right there (can be hidden in settings)
- Make a wish: funny wishes for different crowds (New Tab, popup), plus a rare shooting star on pages, at most once every 2 hours, that gives a wish and a little gift
- New Tab: 5 animated scenes, clock, search, countdowns, snowman garden, advent calendar, postcard maker, music box, make a wish, notes board. It opens by itself right after you install

## Try it (load unpacked)

1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the `chrome` folder (the one that contains `manifest.json`).
4. Pin Snowpin from the puzzle-piece menu, open any website, and click the snowflake icon.

Chrome asks whether to keep the New Tab page the first time you open a new tab. Choose **Keep it** to see the scenes.

After you edit files, click the reload icon on the Snowpin card in `chrome://extensions` and reload your open tabs.

### Shortcuts

| Keys | Action |
|---|---|
| Alt+Shift+X | Snow on/off for this site |
| Alt+Shift+N | New sticky note (quotes the selected text) |
| Alt+Shift+S | Call Santa |
| Alt+Shift+F | Fireworks |
| (unset) | Fog the glass, Play mode. Set them at `chrome://extensions/shortcuts` |

Esc leaves play mode and removes the fog.

## Files

```
manifest.json      background.js (commands, context menu, reminder alarms)
shared/            defaults.js, audio.js (Web Audio synth + carols), snowman.js, fx.js, scenes.js, wishes.js
content/           content.js (page effects), notes.js (sticky notes, Shadow DOM), content.css
popup/             toolbar popup
newtab/            New Tab page
icons/             icon.svg source + 16/32/48/128 PNGs
```

Storage: settings live in `chrome.storage.sync`; notes (`note:<id>`), snowmen (`snowmen:<host>`), the garden and advent progress live in `chrome.storage.local`.

## Known limitations

- Chrome blocks extensions on `chrome://` pages, the Chrome Web Store and the built-in PDF viewer, so no effects there (the popup says so).
- Effects run in the top frame only, not inside iframes.
- A reminder that fires while every tab is on a restricted page waits until you visit a normal site.
- Notes are positioned relative to the viewport (they stay put while you scroll).
- "Site exclusion" hides everything on that site, notes included.
