import { LocalStorage } from "@raycast/api";

// Same shape as the Chrome extension's notes, so a future sync can share them.
export type Note = {
  id: string;
  text: string;
  color: NoteColor;
  created: number;
  updated: number;
  remind: number | null;
  notified?: boolean;
  source?: string;
};

export type NoteColor = "yellow" | "pink" | "mint" | "sky" | "lavender" | "peach" | "holly" | "berry" | "snow";

export const COLORS: Record<NoteColor, { title: string; hex: string }> = {
  yellow: { title: "Yellow", hex: "#F5D90A" },
  pink: { title: "Pink", hex: "#F78DA7" },
  mint: { title: "Mint", hex: "#5BD69A" },
  sky: { title: "Sky", hex: "#5BB0F7" },
  lavender: { title: "Lavender", hex: "#A98BF7" },
  peach: { title: "Peach", hex: "#F7A66B" },
  holly: { title: "Holly", hex: "#1F6B45" },
  berry: { title: "Berry", hex: "#A3203A" },
  snow: { title: "Snow", hex: "#DDEAF6" },
};

const KEY = "note:";

export async function allNotes(): Promise<Note[]> {
  const items = await LocalStorage.allItems<Record<string, string>>();
  const notes: Note[] = [];
  for (const [k, v] of Object.entries(items)) {
    if (!k.startsWith(KEY)) continue;
    try {
      notes.push(JSON.parse(v) as Note);
    } catch {
      // skip a corrupt entry rather than losing every note
    }
  }
  return notes.sort((a, b) => b.updated - a.updated);
}

export async function saveNote(n: Note): Promise<void> {
  await LocalStorage.setItem(KEY + n.id, JSON.stringify({ ...n, updated: Date.now() }));
}

export async function deleteNote(id: string): Promise<void> {
  await LocalStorage.removeItem(KEY + id);
}

export function newNote(text: string, extra: Partial<Note> = {}): Note {
  const now = Date.now();
  return {
    id: "r" + now.toString(36) + Math.random().toString(36).slice(2, 6),
    text,
    color: "yellow",
    created: now,
    updated: now,
    remind: null,
    ...extra,
  };
}

export const firstLine = (t: string) =>
  t
    .split("\n")
    .find((l) => l.trim())
    ?.trim() || "(empty note)";

// "[ ] milk" / "[x] cocoa" lines, like in the browser.
export const CHECK = /^(\s*)\[( |x|X)\]\s?(.*)$/;
export function checklist(t: string) {
  const lines = t.split("\n").filter((l) => CHECK.test(l));
  return { total: lines.length, done: lines.filter((l) => !/\[ \]/.test(l)).length };
}
export function toggleLine(t: string, index: number): string {
  const lines = t.split("\n");
  const m = CHECK.exec(lines[index] ?? "");
  if (m) lines[index] = `${m[1]}[${m[2] === " " ? "x" : " "}] ${m[3]}`;
  return lines.join("\n");
}
export function toMarkdown(t: string): string {
  return t
    .split("\n")
    .map((l) => {
      const m = CHECK.exec(l);
      return m ? `- [${m[2] === " " ? " " : "x"}] ${m[3]}` : l;
    })
    .join("  \n");
}
