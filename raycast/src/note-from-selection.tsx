import { getFrontmostApplication, getSelectedText, showHUD } from "@raycast/api";
import { newNote, saveNote } from "./lib/notes";

export default async function Command() {
  let text = "";
  try {
    text = (await getSelectedText()).trim();
  } catch {
    // no selection, or the app doesn't expose it
  }
  if (!text) {
    await showHUD("Select some text first ❄");
    return;
  }
  const app = await getFrontmostApplication().catch(() => undefined);
  await saveNote(newNote(`"${text.slice(0, 4000)}"${app ? `\n— from ${app.name}` : ""}\n\n`, { source: app?.name }));
  await showHUD("📌 Saved as a sticky note");
}
