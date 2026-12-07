import { Action, ActionPanel, Alert, Color, confirmAlert, Icon, List, Keyboard } from "@raycast/api";
import { useEffect, useState } from "react";
import { NoteForm } from "./note-form";
import {
  CHECK,
  checklist,
  COLORS,
  deleteNote,
  firstLine,
  Note,
  allNotes,
  saveNote,
  toggleLine,
  toMarkdown,
} from "./lib/notes";

export default function Command() {
  const [notes, setNotes] = useState<Note[]>();
  const reload = () => allNotes().then(setNotes);
  useEffect(() => {
    reload();
  }, []);

  return (
    <List isLoading={!notes} isShowingDetail={!!notes?.length} searchBarPlaceholder="Search your sticky notes…">
      <List.EmptyView
        icon="icon.png"
        title="No notes yet"
        description="Create one with ⌘N"
        actions={
          <ActionPanel>
            <Action.Push title="New Note" icon={Icon.Plus} target={<NoteForm onSaved={reload} />} />
          </ActionPanel>
        }
      />
      {notes?.map((n) => {
        const c = checklist(n.text);
        const lines = n.text.split("\n");
        return (
          <List.Item
            key={n.id}
            title={firstLine(n.text)}
            keywords={[n.text]}
            icon={{ source: Icon.Pin, tintColor: COLORS[n.color]?.hex ?? Color.Yellow }}
            accessories={[
              ...(c.total ? [{ tag: `${c.done}/${c.total}` }] : []),
              ...(n.remind ? [{ icon: Icon.Alarm, tooltip: new Date(n.remind).toLocaleString() }] : []),
            ]}
            detail={
              <List.Item.Detail
                markdown={toMarkdown(n.text)}
                metadata={
                  <List.Item.Detail.Metadata>
                    {n.remind ? (
                      <List.Item.Detail.Metadata.Label
                        title="Reminder"
                        text={new Date(n.remind).toLocaleString()}
                        icon={Icon.Alarm}
                      />
                    ) : null}
                    <List.Item.Detail.Metadata.Label title="Updated" text={new Date(n.updated).toLocaleString()} />
                    {n.source ? <List.Item.Detail.Metadata.Label title="From" text={n.source} /> : null}
                  </List.Item.Detail.Metadata>
                }
              />
            }
            actions={
              <ActionPanel>
                <Action.Push title="Edit Note" icon={Icon.Pencil} target={<NoteForm note={n} onSaved={reload} />} />
                <Action.CopyToClipboard content={n.text} />
                {c.total ? (
                  <ActionPanel.Submenu
                    title="Tick Checklist Item"
                    icon={Icon.CheckCircle}
                    shortcut={{ modifiers: ["cmd"], key: "t" }}
                  >
                    {lines.map((l, i) => {
                      const m = CHECK.exec(l);
                      return m ? (
                        <Action
                          key={i}
                          title={m[3] || "(blank)"}
                          icon={m[2] === " " ? Icon.Circle : Icon.CheckCircle}
                          onAction={async () => {
                            await saveNote({ ...n, text: toggleLine(n.text, i) });
                            reload();
                          }}
                        />
                      ) : null;
                    })}
                  </ActionPanel.Submenu>
                ) : null}
                <Action.Push
                  title="New Note"
                  icon={Icon.Plus}
                  shortcut={Keyboard.Shortcut.Common.New}
                  target={<NoteForm onSaved={reload} />}
                />
                <Action
                  title="Delete Note"
                  icon={Icon.Trash}
                  style={Action.Style.Destructive}
                  shortcut={{ modifiers: ["ctrl"], key: "x" }}
                  onAction={async () => {
                    if (
                      await confirmAlert({
                        title: "Delete this note?",
                        primaryAction: { title: "Delete", style: Alert.ActionStyle.Destructive },
                      })
                    ) {
                      await deleteNote(n.id);
                      reload();
                    }
                  }}
                />
              </ActionPanel>
            }
          />
        );
      })}
    </List>
  );
}
