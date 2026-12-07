import { Clipboard, Icon, launchCommand, LaunchType, MenuBarExtra, showHUD, Keyboard } from "@raycast/api";
import { useEffect, useState } from "react";
import { CAROLS, playCarol, stopCarols } from "./lib/carols";
import { allNotes, firstLine, Note, saveNote } from "./lib/notes";
import { notify } from "./lib/notify";
import { countdowns, jokeOfTheDay } from "./lib/xmas";

export default function Command() {
  const [notes, setNotes] = useState<Note[]>();

  useEffect(() => {
    (async () => {
      const list = await allNotes();
      // Fire a notification once for each reminder that has come due.
      const now = Date.now();
      for (const n of list) {
        if (n.remind && n.remind <= now && !n.notified) {
          await notify("Snowpin reminder 🎄", firstLine(n.text));
          n.notified = true;
          await saveNote(n);
        }
      }
      setNotes(list);
    })();
  }, []);

  const cd = countdowns();
  const due = (notes ?? []).filter((n) => n.remind && n.remind <= Date.now());
  const upcoming = (notes ?? [])
    .filter((n) => n.remind && n.remind > Date.now())
    .sort((a, b) => (a.remind ?? 0) - (b.remind ?? 0));
  const title = due.length ? `⏰ ${due.length}` : cd.isXmas ? "🎄 Merry Christmas!" : `${cd.toXmas}d`;
  const go = (name: string) => launchCommand({ name, type: LaunchType.UserInitiated });
  const nyLabel =
    cd.toNyMs < 86400000
      ? `${Math.floor(cd.toNyMs / 3600000)}h ${Math.floor((cd.toNyMs % 3600000) / 60000)}m to New Year`
      : `${cd.toNy} days to New Year`;

  return (
    <MenuBarExtra isLoading={!notes} icon={Icon.Snowflake} title={title} tooltip="Snowpin">
      <MenuBarExtra.Section title="Countdown">
        <MenuBarExtra.Item
          icon="🎄"
          title={cd.isXmas ? "It's Christmas Day!" : `${cd.toXmas} day${cd.toXmas === 1 ? "" : "s"} to Christmas`}
        />
        <MenuBarExtra.Item icon="🎆" title={nyLabel} />
      </MenuBarExtra.Section>
      {due.length ? (
        <MenuBarExtra.Section title="Reminders due">
          {due.map((n) => (
            <MenuBarExtra.Item
              key={n.id}
              icon={Icon.Alarm}
              title={firstLine(n.text).slice(0, 60)}
              subtitle="Done"
              tooltip="Click to clear this reminder"
              onAction={async () => {
                await saveNote({ ...n, remind: null, notified: false });
                setNotes(await allNotes());
              }}
            />
          ))}
        </MenuBarExtra.Section>
      ) : null}
      {upcoming.length ? (
        <MenuBarExtra.Section title="Coming up">
          {upcoming.slice(0, 5).map((n) => (
            <MenuBarExtra.Item
              key={n.id}
              icon={Icon.Clock}
              title={firstLine(n.text).slice(0, 60)}
              subtitle={new Date(n.remind ?? 0).toLocaleString([], {
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
              onAction={() => go("search-notes")}
            />
          ))}
        </MenuBarExtra.Section>
      ) : null}
      <MenuBarExtra.Section title="Notes">
        {(notes ?? []).slice(0, 5).map((n) => (
          <MenuBarExtra.Item
            key={n.id}
            icon={Icon.Pin}
            title={firstLine(n.text).slice(0, 60)}
            tooltip="Click to copy"
            onAction={async () => {
              await Clipboard.copy(n.text);
              await showHUD("Copied note");
            }}
          />
        ))}
        <MenuBarExtra.Item
          icon={Icon.Plus}
          title="New Sticky Note…"
          shortcut={Keyboard.Shortcut.Common.New}
          onAction={() => go("new-note")}
        />
        <MenuBarExtra.Item
          icon={Icon.MagnifyingGlass}
          title="Search Notes…"
          shortcut={{ modifiers: ["cmd"], key: "f" }}
          onAction={() => go("search-notes")}
        />
      </MenuBarExtra.Section>
      <MenuBarExtra.Section>
        <MenuBarExtra.Submenu icon={Icon.Music} title="Play a Carol">
          {Object.entries(CAROLS).map(([k, c]) => (
            <MenuBarExtra.Item key={k} title={c.title} onAction={() => playCarol(k)} />
          ))}
          <MenuBarExtra.Item title="Stop" icon={Icon.Stop} onAction={() => stopCarols()} />
        </MenuBarExtra.Submenu>
        <MenuBarExtra.Item
          icon="🎁"
          title="Joke of the day"
          tooltip={jokeOfTheDay()}
          onAction={async () => {
            await showHUD(jokeOfTheDay());
          }}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}
