import { LaunchProps, showHUD } from "@raycast/api";
import { newNote, saveNote } from "./lib/notes";

export default async function Command(props: LaunchProps<{ arguments: { text: string } }>) {
  const text = props.arguments.text.trim();
  if (!text) return;
  await saveNote(newNote(text));
  await showHUD("📌 Note pinned");
}
