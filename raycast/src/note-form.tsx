import { Action, ActionPanel, Form, showToast, Toast, useNavigation } from "@raycast/api";
import { COLORS, Note, NoteColor, newNote, saveNote } from "./lib/notes";

type Values = { text: string; color: string; remind: Date | null };

export function NoteForm({ note, onSaved }: { note?: Note; onSaved?: () => void }) {
  const { pop } = useNavigation();
  async function submit(v: Values) {
    if (!v.text.trim()) {
      showToast({ style: Toast.Style.Failure, title: "Write something first" });
      return;
    }
    const remind = v.remind ? v.remind.getTime() : null;
    if (remind && remind < Date.now()) {
      showToast({ style: Toast.Style.Failure, title: "Pick a reminder time in the future" });
      return;
    }
    const base = note ?? newNote("");
    await saveNote({
      ...base,
      text: v.text,
      color: v.color as NoteColor,
      remind,
      notified: remind === base.remind ? base.notified : false,
    });
    await showToast({
      title: note ? "Note updated" : "Note pinned 📌",
      message: remind ? `Reminder ${new Date(remind).toLocaleString()}` : undefined,
    });
    onSaved?.();
    if (note) pop();
  }
  return (
    <Form
      navigationTitle={note ? "Edit Note" : "New Sticky Note"}
      actions={
        <ActionPanel>
          <Action.SubmitForm title={note ? "Save Note" : "Pin Note"} onSubmit={submit} />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="text"
        title="Note"
        placeholder={"Buy marshmallows\n[ ] milk\n[ ] cocoa"}
        defaultValue={note?.text}
        info='Lines starting with "[ ]" become a checklist.'
      />
      <Form.Dropdown id="color" title="Colour" defaultValue={note?.color ?? "yellow"}>
        {Object.entries(COLORS).map(([k, c]) => (
          <Form.Dropdown.Item key={k} value={k} title={c.title} icon={{ source: "dot.png", tintColor: c.hex }} />
        ))}
      </Form.Dropdown>
      <Form.DatePicker
        id="remind"
        title="Remind me"
        defaultValue={note?.remind ? new Date(note.remind) : null}
        info="You'll get a macOS notification, and it shows in the Snowpin menu bar."
      />
    </Form>
  );
}
