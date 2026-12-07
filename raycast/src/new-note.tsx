import { popToRoot } from "@raycast/api";
import { NoteForm } from "./note-form";

export default function Command() {
  return <NoteForm onSaved={() => popToRoot()} />;
}
