# Snowpin for Raycast

Christmas sticky notes that work everywhere on your Mac, not just in the browser.

| Command | What it does |
|---|---|
| **Snowpin Menu Bar** | Days to Christmas in the menu bar. Shows reminders, recent notes, carols and a joke of the day. Checks reminders every minute in the background and sends a macOS notification when one is due. |
| **New Sticky Note** | Write a note with a colour and an optional reminder. `[ ]` lines become a checklist. |
| **Quick Note** | Type the note straight into Raycast's search bar and press Enter. |
| **Note from Selection** | Select text in any app, run it, and the text becomes a note (with the app's name). |
| **Search Sticky Notes** | Search, edit, tick checklist items (⌘T), copy and delete notes. |
| **Play a Carol** | Four public-domain carols on a synthesized music box (keeps playing after Raycast closes; ⌘. stops). |

Everything stays on your Mac (Raycast local storage). No network, no accounts.

## Run it locally

```bash
cd raycast
npm install
npm run dev        # opens the extension in Raycast in development mode
```

The commands show up in Raycast right away and stay installed after you stop `npm run dev`.

1. Open Raycast, run **Snowpin Menu Bar** once to put the countdown in your menu bar.
2. Give **Note from Selection** a hotkey: Raycast Settings → Extensions → Snowpin → Note from Selection → Record Hotkey (for example ⌥⇧N).
3. The first time you use **Note from Selection**, macOS may ask to allow Raycast accessibility access.

## Scripts

- `npm run build`: production build (type-checks too)
- `npm run lint` / `npm run fix-lint`: ESLint + Prettier

## Notes vs the Chrome extension

Notes use the same shape as the Chrome extension's notes but are stored separately for now. Syncing the two needs a small bridge (Chrome native messaging) and is planned for v1.1.
