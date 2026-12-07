import { execFile } from "child_process";

// macOS notification via AppleScript. Text goes in argv, so nothing needs escaping.
export function notify(title: string, text: string): Promise<void> {
  return new Promise((resolve) => {
    execFile(
      "/usr/bin/osascript",
      [
        "-e",
        "on run argv",
        "-e",
        'display notification (item 2 of argv) with title (item 1 of argv) sound name "Glass"',
        "-e",
        "end run",
        title,
        text,
      ],
      () => resolve(),
    );
  });
}
